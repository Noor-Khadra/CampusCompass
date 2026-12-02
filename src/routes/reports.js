// Crowdsourced reports (spec #5, #7) — Person 2
//   GET  /api/resources/:id/conditions  → the conditions allowed for this resource
//   GET  /api/resources/:id/reports     → status + active reports + history
//   POST /api/resources/:id/reports     → submit a report (signed-in users)
const express = require('express');
const db = require('../db');
const { requireLogin } = require('../middleware/auth');
const { getStatus, recencyWeight, voteWeight, WINDOW_MINUTES } = require('../services/status');
const { parseId, intParam } = require('../middleware/validate');
const rules = require('../services/reportRules');

const router = express.Router();

// Returns the resource row, or sends 400/404 and returns null.
async function loadResource(req, res) {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: 'Invalid resource id' }); return null; }
  const [[resource]] = await db.query(
    'SELECT id, name, category_id, is_active FROM resources WHERE id = ?', [id]);
  if (!resource || (!resource.is_active && req.session.role !== 'admin')) {
    res.status(404).json({ error: 'Resource not found' });
    return null;
  }
  return resource;
}

// GET /api/resources/:id/conditions
router.get('/resources/:id/conditions', async (req, res) => {
  try {
    const resource = await loadResource(req, res);
    if (!resource) return;
    const [rows] = await db.query(
      'SELECT id, code, label, score FROM condition_options WHERE category_id = ? ORDER BY sort_order',
      [resource.category_id]);
    res.json(rows.map(r => ({ ...r, score: Number(r.score) })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load conditions' });
  }
});

// GET /api/resources/:id/reports?history=50
router.get('/resources/:id/reports', async (req, res) => {
  const historyLimit = intParam(req.query.history, { min: 1, max: 200, fallback: 50 });
  const userId = req.session.userId || 0;
  try {
    const resource = await loadResource(req, res);
    if (!resource) return;

    const [rows] = await db.query(
      `SELECT r.id, r.user_id, r.comment, r.created_at AS createdAt,
              TIMESTAMPDIFF(SECOND, r.created_at, NOW()) / 60 AS ageMinutes,
              co.code AS conditionCode, co.label AS conditionLabel, co.score AS conditionScore,
              u.full_name AS authorName,
              rv.confirms, rv.disputes,
              (SELECT vote FROM votes WHERE report_id = r.id AND user_id = ?) AS myVote
       FROM reports r
       JOIN condition_options co ON co.id = r.condition_id
       JOIN users u              ON u.id = r.user_id
       JOIN v_report_votes rv    ON rv.report_id = r.id
       WHERE r.resource_id = ? AND r.status = 'visible'
       ORDER BY r.created_at DESC
       LIMIT ?`,
      [userId, resource.id, historyLimit]);

    const reports = rows.map(r => {
      const age = Number(r.ageMinutes);
      const confirms = Number(r.confirms);
      const disputes = Number(r.disputes);
      const active = age <= WINDOW_MINUTES && Boolean(resource.is_active);
      return {
        id: r.id,
        conditionCode: r.conditionCode,
        conditionLabel: r.conditionLabel,
        conditionScore: Number(r.conditionScore),
        comment: r.comment,
        createdAt: r.createdAt,
        ageMinutes: Math.floor(age),
        authorName: r.authorName.split(' ')[0],   // first name only
        isMine: r.user_id === userId,
        confirms,
        disputes,
        myVote: r.myVote || null,
        active,
        // how much this report counts right now (0 once expired)
        weight: active ? Math.round(recencyWeight(age) * voteWeight(confirms, disputes) * 100) / 100 : 0,
      };
    });

    res.json({
      resourceId: resource.id,
      status: await getStatus(db, resource.id),
      active: reports.filter(r => r.active),
      history: reports,
      windowMinutes: WINDOW_MINUTES,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load reports' });
  }
});

// POST /api/resources/:id/reports   { "conditionId": 1, "comment": "optional" }
router.post('/resources/:id/reports', requireLogin, async (req, res) => {
  const conditionId = parseId(req.body?.conditionId);
  if (!conditionId) return res.status(400).json({ error: 'Please choose a condition' });
  const comment = rules.cleanComment(req.body?.comment);
  if (comment.error) return res.status(400).json({ error: comment.error });

  const resource = await loadResource(req, res).catch(err => { console.error(err); return undefined; });
  if (resource === undefined) return res.status(500).json({ error: 'Server error' });
  if (!resource) return;
  if (!resource.is_active) return res.status(409).json({ error: 'This resource is not accepting reports' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // The condition must belong to this resource's category
    // (no "Long wait" on a printer).
    if (!(await rules.conditionBelongsToCategory(conn, conditionId, resource.category_id))) {
      await conn.rollback();
      return res.status(400).json({ error: 'That condition is not valid for this resource' });
    }

    // One report per user per resource every 10 minutes.
    const waitMinutes = await rules.cooldownMinutesLeft(conn, req.session.userId, resource.id);
    if (waitMinutes > 0) {
      await conn.rollback();
      return res.status(429).json({
        error: `You already reported this resource recently. Please wait ${waitMinutes} more minute${waitMinutes === 1 ? '' : 's'}.`,
        retryAfterMinutes: waitMinutes,
      });
    }

    const [result] = await conn.query(
      `INSERT INTO reports (user_id, resource_id, category_id, condition_id, comment)
       VALUES (?, ?, ?, ?, ?)`,
      [req.session.userId, resource.id, resource.category_id, conditionId, comment.value]);
    await conn.commit();

    res.status(201).json({
      id: result.insertId,
      status: await getStatus(db, resource.id),
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    // database triggers are the last line of defence
    const known = rules.triggerError(err);
    if (known) return res.status(known.status).json({ error: known.error });
    console.error(err);
    res.status(500).json({ error: 'Could not save report' });
  } finally {
    conn.release();
  }
});

module.exports = router;
