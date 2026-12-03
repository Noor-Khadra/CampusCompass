// Report moderation (spec #10) — Person 1
// Every route here is admin-only; the check runs on the server, so a
// regular user calling the API directly gets 403.
const express = require('express');
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');

const { parseId, intParam } = require('../middleware/validate');

const router = express.Router();
router.use(requireAdmin);


// GET /api/admin/reports?status=all|visible|hidden&limit=50
router.get('/reports', async (req, res) => {
  const status = ['visible', 'hidden'].includes(req.query.status) ? req.query.status : 'all';
  const limit = intParam(req.query.limit, { min: 1, max: 200, fallback: 50 });
  try {
    const [rows] = await db.query(
      `SELECT r.id, r.comment, r.created_at AS createdAt, r.status,
              r.moderation_reason AS moderationReason, r.moderated_at AS moderatedAt,
              TIMESTAMPDIFF(MINUTE, r.created_at, NOW()) AS ageMinutes,
              res.id AS resourceId, res.name AS resourceName,
              co.label AS conditionLabel, u.full_name AS authorName, u.email AS authorEmail,
              m.full_name AS moderatorName,
              rv.confirms, rv.disputes
       FROM reports r
       JOIN resources res        ON res.id = r.resource_id
       JOIN condition_options co ON co.id = r.condition_id
       JOIN users u              ON u.id = r.user_id
       LEFT JOIN users m         ON m.id = r.moderated_by
       JOIN v_report_votes rv    ON rv.report_id = r.id
       ${status === 'all' ? '' : 'WHERE r.status = ?'}
       ORDER BY r.created_at DESC
       LIMIT ?`,
      status === 'all' ? [limit] : [status, limit]);
    res.json(rows.map(r => ({ ...r, confirms: Number(r.confirms), disputes: Number(r.disputes) })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load reports' });
  }
});

// PATCH /api/admin/reports/:id   { "action": "hide" | "restore", "reason": "Spam" }
router.patch('/reports/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid report id' });
  const action = req.body?.action;
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 255) : '';
  if (!['hide', 'restore'].includes(action)) return res.status(400).json({ error: 'Action must be "hide" or "restore"' });
  if (action === 'hide' && !reason) return res.status(400).json({ error: 'Please give a reason for hiding the report' });

  try {
    const [result] = action === 'hide'
      ? await db.query(
          `UPDATE reports SET status = 'hidden', moderated_by = ?, moderated_at = NOW(), moderation_reason = ?
           WHERE id = ?`, [req.session.userId, reason, id])
      : await db.query(
          `UPDATE reports SET status = 'visible', moderated_by = ?, moderated_at = NOW(), moderation_reason = NULL
           WHERE id = ?`, [req.session.userId, id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Report not found' });
    res.json({ id, status: action === 'hide' ? 'hidden' : 'visible' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not update report' });
  }
});

module.exports = router;
