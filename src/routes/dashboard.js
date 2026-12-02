// Dashboard statistics and historical trends (spec #6, #11) — Person 3
//   GET /api/dashboard          → summary numbers, condition split, lists
//   GET /api/dashboard/trends   → creative extension: historic trend graphs
const express = require('express');
const db = require('../db');
const { getStatuses } = require('../services/status');
const { intParam } = require('../middleware/validate');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const [resources] = await db.query(
      `SELECT r.id, r.name, c.code AS categoryCode, c.name AS categoryName, b.name AS buildingName
       FROM resources r
       JOIN categories c ON c.id = r.category_id
       JOIN buildings b  ON b.id = r.building_id
       WHERE r.is_active = TRUE
       ORDER BY c.id, r.name`);

    // v_active_reports = visible, on an active resource, ≤ 120 minutes old
    const [[counts]] = await db.query(
      `SELECT COUNT(*) AS activeReports, COUNT(DISTINCT resource_id) AS recentlyReported
       FROM v_active_reports`);

    const [latest] = await db.query(
      `SELECT a.report_id AS id, a.resource_id AS resourceId, res.name AS resourceName,
              a.condition_label AS conditionLabel, a.condition_score AS conditionScore,
              FLOOR(a.age_minutes) AS ageMinutes
       FROM v_active_reports a JOIN resources res ON res.id = a.resource_id
       ORDER BY a.created_at DESC LIMIT 6`);

    const statuses = await getStatuses(db, resources.map(r => r.id));
    const withStatus = resources.map(r => ({ ...r, status: statuses.get(r.id) }));

    const split = { favorable: 0, unfavorable: 0, unknown: 0 };
    const byCategory = new Map();
    for (const r of withStatus) {
      split[r.status.level] += 1;
      if (!byCategory.has(r.categoryCode)) {
        byCategory.set(r.categoryCode, { code: r.categoryCode, name: r.categoryName, favorable: 0, unfavorable: 0, unknown: 0 });
      }
      byCategory.get(r.categoryCode)[r.status.level] += 1;
    }

    const summary = r => ({
      id: r.id, name: r.name, categoryName: r.categoryName, buildingName: r.buildingName,
      statusLabel: r.status.label, score: r.status.score, newestAgeMinutes: r.status.newestAgeMinutes,
    });

    res.json({
      generatedAt: new Date().toISOString(),
      activeResources: resources.length,
      activeReports: Number(counts.activeReports),
      recentlyReportedResources: Number(counts.recentlyReported),
      conditions: split,
      byCategory: [...byCategory.values()],
      favorable: withStatus.filter(r => r.status.level === 'favorable')
        .sort((a, b) => b.status.score - a.status.score).slice(0, 5).map(summary),
      unfavorable: withStatus.filter(r => r.status.level === 'unfavorable')
        .sort((a, b) => a.status.score - b.status.score).slice(0, 5).map(summary),
      latestReports: latest.map(r => ({ ...r, conditionScore: Number(r.conditionScore), ageMinutes: Number(r.ageMinutes) })),
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Failed to load dashboard statistics' });
  }
});

// ---------------------------------------------------------------------
// GET /api/dashboard/trends?days=7&category=study_area&tzOffset=-120
//   daily : per day and category → number of reports, average condition score
//   hourly: per hour of day (for the chosen category) → reports, average score
// Uses ALL visible reports, including expired ones (history is kept).
// tzOffset is the browser's getTimezoneOffset() so hours are local time.
// ---------------------------------------------------------------------
router.get('/trends', async (req, res) => {
  const days = intParam(req.query.days, { min: 1, max: 30, fallback: 7 });
  const tz = Number.parseInt(req.query.tzOffset, 10);
  const offsetMinutes = Number.isInteger(tz) && Math.abs(tz) <= 840 ? -tz : 0; // minutes to ADD to UTC
  const category = typeof req.query.category === 'string' && req.query.category !== 'all'
    ? req.query.category : null;

  try {
    if (category) {
      const [[cat]] = await db.query('SELECT id FROM categories WHERE code = ?', [category]);
      if (!cat) return res.status(400).json({ error: 'Unknown category' });
    }

    const [daily] = await db.query(
      `SELECT DATE_FORMAT(r.created_at + INTERVAL ? MINUTE, '%Y-%m-%d') AS day,
              c.code AS categoryCode, c.name AS categoryName,
              COUNT(*) AS reports, AVG(co.score) AS avgScore
       FROM reports r
       JOIN categories c         ON c.id = r.category_id
       JOIN condition_options co ON co.id = r.condition_id
       WHERE r.status = 'visible'
         AND r.created_at >= (DATE(NOW() + INTERVAL ? MINUTE) - INTERVAL ? DAY) - INTERVAL ? MINUTE
       GROUP BY day, c.id
       ORDER BY day, c.id`,
      [offsetMinutes, offsetMinutes, days - 1, offsetMinutes]);

    const [hourly] = await db.query(
      `SELECT HOUR(r.created_at + INTERVAL ? MINUTE) AS hour,
              COUNT(*) AS reports, AVG(co.score) AS avgScore
       FROM reports r
       JOIN condition_options co ON co.id = r.condition_id
       JOIN categories c         ON c.id = r.category_id
       WHERE r.status = 'visible'
         AND r.created_at >= NOW() - INTERVAL ? DAY
         ${category ? 'AND c.code = ?' : ''}
       GROUP BY hour ORDER BY hour`,
      category ? [offsetMinutes, days, category] : [offsetMinutes, days]);

    res.json({
      days,
      category: category || 'all',
      daily: daily.map(d => ({ ...d, reports: Number(d.reports), avgScore: Math.round(Number(d.avgScore) * 100) / 100 })),
      hourly: hourly.map(h => ({ hour: Number(h.hour), reports: Number(h.reports), avgScore: Math.round(Number(h.avgScore) * 100) / 100 })),
    });
  } catch (err) {
    console.error('Trends error:', err);
    res.status(500).json({ error: 'Failed to load trends' });
  }
});

module.exports = router;
