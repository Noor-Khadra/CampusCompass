// Resource directory, details and admin resource management — Person 1
const express = require('express');
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');
const { getStatuses, getStatus } = require('../services/status');

const { parseId, str } = require('../middleware/validate');

const router = express.Router();

const isAdmin = req => req.session.role === 'admin';


// Attach feature lists to a list of resource rows.
async function attachFeatures(resources) {
  if (resources.length === 0) return resources;
  const [rows] = await db.query(
    `SELECT rf.resource_id, f.id, f.code, f.label
     FROM resource_features rf JOIN features f ON f.id = rf.feature_id
     WHERE rf.resource_id IN (?) ORDER BY f.label`,
    [resources.map(r => r.id)]
  );
  const byResource = new Map();
  for (const row of rows) {
    if (!byResource.has(row.resource_id)) byResource.set(row.resource_id, []);
    byResource.get(row.resource_id).push({ id: row.id, code: row.code, label: row.label });
  }
  for (const r of resources) r.features = byResource.get(r.id) || [];
  return resources;
}

const RESOURCE_SELECT = `
  SELECT r.id, r.name, r.description, r.location_note AS locationNote, r.capacity,
         r.is_active AS isActive, r.updated_at AS updatedAt,
         c.id AS categoryId, c.code AS categoryCode, c.name AS categoryName,
         b.id AS buildingId, b.name AS buildingName
  FROM resources r
  JOIN categories c ON c.id = r.category_id
  JOIN buildings  b ON b.id = r.building_id`;

function shape(row, status) {
  return { ...row, isActive: Boolean(row.isActive), status };
}

// ---------------------------------------------------------------------
// GET /api/categories → categories with their conditions and features
// ---------------------------------------------------------------------
router.get('/categories', async (req, res) => {
  try {
    const [cats] = await db.query('SELECT id, code, name FROM categories ORDER BY id');
    const [conds] = await db.query(
      'SELECT id, category_id, code, label, score FROM condition_options ORDER BY category_id, sort_order');
    const [feats] = await db.query(
      'SELECT id, category_id, code, label FROM features ORDER BY category_id, label');
    res.json(cats.map(c => ({
      ...c,
      conditions: conds.filter(x => x.category_id === c.id)
        .map(({ id, code, label, score }) => ({ id, code, label, score: Number(score) })),
      features: feats.filter(x => x.category_id === c.id)
        .map(({ id, code, label }) => ({ id, code, label })),
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load categories' });
  }
});

// GET /api/buildings
router.get('/buildings', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, name, map_x AS mapX, map_y AS mapY FROM buildings ORDER BY name');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load buildings' });
  }
});

// ---------------------------------------------------------------------
// GET /api/resources?q=library&category=study_area&building=1
// Search by name, filter by category and building. Inactive resources
// are only listed for admins who ask for them (?includeInactive=1).
// ---------------------------------------------------------------------
router.get('/resources', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const building = req.query.building && req.query.building !== 'any' ? parseId(req.query.building) : null;
  if (req.query.building && req.query.building !== 'any' && !building) {
    return res.status(400).json({ error: 'Invalid building' });
  }
  const includeInactive = isAdmin(req) && req.query.includeInactive === '1';

  const where = [];
  const params = [];
  if (!includeInactive) where.push('r.is_active = TRUE');
  if (q) {
    // escape LIKE wildcards so "100%" searches literally
    where.push("r.name LIKE ? ESCAPE '\\\\'");
    params.push('%' + q.replace(/[\\%_]/g, m => '\\' + m) + '%');
  }
  if (category) { where.push('c.code = ?'); params.push(category); }
  if (building) { where.push('b.id = ?'); params.push(building); }

  try {
    const [rows] = await db.query(
      `${RESOURCE_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY c.id, r.name`, params);
    await attachFeatures(rows);
    const statuses = await getStatuses(db, rows.map(r => r.id));
    res.json(rows.map(r => shape(r, statuses.get(r.id))));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load resources' });
  }
});

// GET /api/resources/:id → details + current status
router.get('/resources/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid resource id' });
  try {
    const [rows] = await db.query(`${RESOURCE_SELECT} WHERE r.id = ?`, [id]);
    const row = rows[0];
    if (!row || (!row.isActive && !isAdmin(req))) return res.status(404).json({ error: 'Resource not found' });
    await attachFeatures([row]);
    res.json(shape(row, await getStatus(db, id)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load resource' });
  }
});

// ---------------------------------------------------------------------
// Admin: add / edit / activate-deactivate (spec #10)
// ---------------------------------------------------------------------
async function validateResourceBody(body) {
  const errors = [];
  const name = str(body?.name);
  const description = str(body?.description);
  const locationNote = str(body?.locationNote) || null;
  const categoryId = parseId(body?.categoryId);
  const buildingId = parseId(body?.buildingId);
  let capacity = body?.capacity;
  capacity = capacity === '' || capacity === null || capacity === undefined ? null : Number(capacity);
  const featureIds = Array.isArray(body?.featureIds) ? body.featureIds.map(parseId) : [];
  const isActive = body?.isActive === undefined ? true : body.isActive === true || body.isActive === 'true';

  if (!name) errors.push('Name is required');
  if (name.length > 120) errors.push('Name must be at most 120 characters');
  if (!description) errors.push('Description is required');
  if (description.length > 2000) errors.push('Description must be at most 2000 characters');
  if (locationNote && locationNote.length > 120) errors.push('Location note must be at most 120 characters');
  if (!categoryId) errors.push('Category is required');
  if (!buildingId) errors.push('Building is required');
  if (capacity !== null && (!Number.isInteger(capacity) || capacity < 0 || capacity > 65535)) {
    errors.push('Capacity must be a whole number between 0 and 65535');
  }
  if (featureIds.some(f => !f)) errors.push('Invalid feature');

  if (!errors.length) {
    const [[cat]] = await db.query('SELECT id FROM categories WHERE id = ?', [categoryId]);
    if (!cat) errors.push('Unknown category');
    const [[bld]] = await db.query('SELECT id FROM buildings WHERE id = ?', [buildingId]);
    if (!bld) errors.push('Unknown building');
    if (featureIds.length) {
      const [feats] = await db.query('SELECT id FROM features WHERE id IN (?) AND category_id = ?', [featureIds, categoryId]);
      if (feats.length !== new Set(featureIds).size) errors.push('Features must belong to the selected category');
    }
  }
  return { errors, value: { name, description, locationNote, categoryId, buildingId, capacity, featureIds: [...new Set(featureIds)], isActive } };
}

async function saveFeatures(conn, resourceId, featureIds) {
  await conn.query('DELETE FROM resource_features WHERE resource_id = ?', [resourceId]);
  if (featureIds.length) {
    await conn.query('INSERT INTO resource_features (resource_id, feature_id) VALUES ?',
      [featureIds.map(f => [resourceId, f])]);
  }
}

// POST /api/resources
router.post('/resources', requireAdmin, async (req, res) => {
  const { errors, value: v } = await validateResourceBody(req.body);
  if (errors.length) return res.status(400).json({ error: errors.join('. '), errors });
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO resources (name, category_id, building_id, location_note, description, capacity, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [v.name, v.categoryId, v.buildingId, v.locationNote, v.description, v.capacity, v.isActive]);
    await saveFeatures(conn, result.insertId, v.featureIds);
    await conn.commit();
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'A resource with this name already exists in that building' });
    console.error(err);
    res.status(500).json({ error: 'Could not create resource' });
  } finally {
    conn.release();
  }
});

// PUT /api/resources/:id
router.put('/resources/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid resource id' });
  const { errors, value: v } = await validateResourceBody(req.body);
  if (errors.length) return res.status(400).json({ error: errors.join('. '), errors });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[existing]] = await conn.query('SELECT category_id FROM resources WHERE id = ? FOR UPDATE', [id]);
    if (!existing) { await conn.rollback(); return res.status(404).json({ error: 'Resource not found' }); }
    if (existing.category_id !== v.categoryId) {
      const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM reports WHERE resource_id = ?', [id]);
      if (n > 0) {
        await conn.rollback();
        return res.status(409).json({ error: 'The category cannot change once a resource has reports. Create a new resource instead.' });
      }
    }
    await conn.query(
      `UPDATE resources SET name = ?, category_id = ?, building_id = ?, location_note = ?,
              description = ?, capacity = ?, is_active = ? WHERE id = ?`,
      [v.name, v.categoryId, v.buildingId, v.locationNote, v.description, v.capacity, v.isActive, id]);
    await saveFeatures(conn, id, v.featureIds);
    await conn.commit();
    res.json({ id });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'A resource with this name already exists in that building' });
    console.error(err);
    res.status(500).json({ error: 'Could not update resource' });
  } finally {
    conn.release();
  }
});

// PATCH /api/resources/:id/active  { isActive: false } → deactivate
router.patch('/resources/:id/active', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid resource id' });
  if (typeof req.body?.isActive !== 'boolean') return res.status(400).json({ error: 'isActive must be true or false' });
  try {
    const [result] = await db.query('UPDATE resources SET is_active = ? WHERE id = ?', [req.body.isActive, id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Resource not found' });
    res.json({ id, isActive: req.body.isActive });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not update resource' });
  }
});

module.exports = router;
