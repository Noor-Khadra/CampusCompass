// Confirm / Dispute voting (spec #8) — Person 1
// One vote per user per report (PRIMARY KEY (user_id, report_id)).
// Voting again with a different value changes the vote; DELETE removes it.
const express = require('express');
const db = require('../db');
const { requireLogin } = require('../middleware/auth');

const { parseId } = require('../middleware/validate');

const router = express.Router();
const VOTES = ['confirm', 'dispute'];


async function totals(reportId, userId) {
  const [[row]] = await db.query(
    `SELECT COALESCE(SUM(vote = 'confirm'), 0) AS confirms,
            COALESCE(SUM(vote = 'dispute'), 0) AS disputes,
            MAX(CASE WHEN user_id = ? THEN vote END) AS myVote
     FROM votes WHERE report_id = ?`, [userId, reportId]);
  return { reportId, confirms: Number(row.confirms), disputes: Number(row.disputes), myVote: row.myVote || null };
}

// Load the report and check the user is allowed to vote on it.
async function checkReport(req, res) {
  const reportId = parseId(req.params.id);
  if (!reportId) { res.status(400).json({ error: 'Invalid report id' }); return null; }
  const [[report]] = await db.query(
    `SELECT r.id, r.user_id, r.status, res.is_active
     FROM reports r JOIN resources res ON res.id = r.resource_id WHERE r.id = ?`, [reportId]);
  if (!report || report.status !== 'visible' || !report.is_active) {
    res.status(404).json({ error: 'Report not found' });
    return null;
  }
  if (report.user_id === req.session.userId) {
    res.status(403).json({ error: 'You cannot vote on your own report' });
    return null;
  }
  return reportId;
}

// PUT /api/reports/:id/vote   { "vote": "confirm" | "dispute" }
router.put('/reports/:id/vote', requireLogin, async (req, res) => {
  const vote = req.body?.vote;
  if (!VOTES.includes(vote)) return res.status(400).json({ error: 'Vote must be "confirm" or "dispute"' });
  try {
    const reportId = await checkReport(req, res);
    if (!reportId) return;
    await db.query(
      `INSERT INTO votes (user_id, report_id, vote) VALUES (?, ?, ?) AS new
       ON DUPLICATE KEY UPDATE vote = new.vote`,
      [req.session.userId, reportId, vote]);
    res.json(await totals(reportId, req.session.userId));
  } catch (err) {
    // the database trigger is a second line of defence against self-votes
    if (err.sqlState === '45000' && /SELF_VOTE/.test(err.message)) {
      return res.status(403).json({ error: 'You cannot vote on your own report' });
    }
    console.error(err);
    res.status(500).json({ error: 'Could not save vote' });
  }
});

// DELETE /api/reports/:id/vote → remove my vote
router.delete('/reports/:id/vote', requireLogin, async (req, res) => {
  try {
    const reportId = await checkReport(req, res);
    if (!reportId) return;
    await db.query('DELETE FROM votes WHERE user_id = ? AND report_id = ?', [req.session.userId, reportId]);
    res.json(await totals(reportId, req.session.userId));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not remove vote' });
  }
});

module.exports = router;
