// GET /api/recommendations?category=study_area&building=any&condition=quiet&feature=outlets
// (spec #9) — Person 3
const express = require('express');
const db = require('../db');
const { getStatuses } = require('../services/status');
const { rank } = require('../services/recommend');
const { str, parseId } = require('../middleware/validate');

const router = express.Router();

router.get('/', async (req, res) => {
  const categoryCode = str(req.query.category);
  const buildingParam = str(req.query.building) || 'any';
  const conditionCode = str(req.query.condition);
  const featureCode = str(req.query.feature);

  if (!categoryCode) return res.status(400).json({ error: 'Please choose a resource category' });

  try {
    const [[category]] = await db.query('SELECT id, code, name FROM categories WHERE code = ?', [categoryCode]);
    if (!category) return res.status(400).json({ error: 'Unknown category' });

    let building = null;
    if (buildingParam !== 'any') {
      const id = parseId(buildingParam);
      if (!id) return res.status(400).json({ error: 'Invalid location' });
      [[building]] = await db.query('SELECT id, name FROM buildings WHERE id = ?', [id]);
      if (!building) return res.status(400).json({ error: 'Unknown location' });
    }

    // Preferences must be relevant to the chosen category.
    let condition = null;
    if (conditionCode && conditionCode !== 'any') {
      [[condition]] = await db.query(
        'SELECT code, label, score FROM condition_options WHERE category_id = ? AND code = ?',
        [category.id, conditionCode]);
      if (!condition) return res.status(400).json({ error: `"${conditionCode}" is not a condition for ${category.name}` });
      condition.score = Number(condition.score);
    }
    let feature = null;
    if (featureCode && featureCode !== 'any') {
      [[feature]] = await db.query(
        'SELECT code, label FROM features WHERE category_id = ? AND code = ?', [category.id, featureCode]);
      if (!feature) return res.status(400).json({ error: `"${featureCode}" is not a feature for ${category.name}` });
    }

    const [resources] = await db.query(
      `SELECT r.id, r.name, r.capacity, r.location_note AS locationNote,
              b.id AS buildingId, b.name AS buildingName
       FROM resources r JOIN buildings b ON b.id = r.building_id
       WHERE r.is_active = TRUE AND r.category_id = ? ${building ? 'AND r.building_id = ?' : ''}
       ORDER BY r.name`,
      building ? [category.id, building.id] : [category.id]);

    if (resources.length) {
      const [feats] = await db.query(
        `SELECT rf.resource_id, f.code, f.label FROM resource_features rf
         JOIN features f ON f.id = rf.feature_id WHERE rf.resource_id IN (?)`, [resources.map(r => r.id)]);
      for (const r of resources) {
        r.features = feats.filter(f => f.resource_id === r.id).map(({ code, label }) => ({ code, label }));
      }
    }
    const statuses = await getStatuses(db, resources.map(r => r.id));
    for (const r of resources) r.status = statuses.get(r.id);

    res.json({
      category,
      location: building || { id: 'any', name: 'Any location' },
      preferences: { condition, feature },
      results: rank(resources, { condition, feature }),
    });
  } catch (err) {
    console.error('Recommendations error:', err);
    res.status(500).json({ error: 'Could not load recommendations' });
  }
});

module.exports = router;
