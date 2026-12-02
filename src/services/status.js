// =====================================================================
// Resource status estimation (spec #7 and #8) — Person 2
//
// Every visible report on an active resource that is at most 120 minutes
// old is "active". Each active report gets a weight:
//
//   weight = recencyWeight × voteWeight
//
//   recencyWeight = (120 − age) / 120          linear: 1.0 when brand new,
//                                               0.0 at 120 minutes
//   voteWeight    = (1 + confirms) / (1 + disputes), clamped to [0.25, 3]
//
// The displayed status is the condition with the largest total weight.
// The weighted average of the conditions' scores (0 = worst, 1 = best)
// decides whether the resource is favorable (>= 0.5) or unfavorable.
// No active reports → "Unknown", which is never favorable.
//
// Example (spec #7): a 5-minute "Quiet" (weight 0.96) outweighs an
// 80-minute "Crowded" (weight 0.33), so the status is "Quiet".
// =====================================================================

const WINDOW_MINUTES = 120;
const FAVORABLE_THRESHOLD = 0.5;

function recencyWeight(ageMinutes) {
  if (ageMinutes < 0) ageMinutes = 0;
  if (ageMinutes >= WINDOW_MINUTES) return 0;
  return (WINDOW_MINUTES - ageMinutes) / WINDOW_MINUTES;
}

function voteWeight(confirms, disputes) {
  const w = (1 + Number(confirms || 0)) / (1 + Number(disputes || 0));
  return Math.min(3, Math.max(0.25, w));
}

function round(n, digits = 2) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

const UNKNOWN = Object.freeze({
  label: 'Unknown',
  code: null,
  level: 'unknown',
  score: null,
  activeReports: 0,
  newestAgeMinutes: null,
  totalWeight: 0,
  breakdown: [],
});

/**
 * Pure function: estimate one resource's status from its active reports.
 * Each report: { condition_code, condition_label, condition_score,
 *                age_minutes, confirms, disputes }
 */
function estimateStatus(reports) {
  const counted = (reports || [])
    .map(r => ({
      ...r,
      age: Number(r.age_minutes),
      weight: recencyWeight(Number(r.age_minutes)) * voteWeight(r.confirms, r.disputes),
    }))
    .filter(r => r.weight > 0);

  if (counted.length === 0) return { ...UNKNOWN };

  const byCondition = new Map();
  let totalWeight = 0;
  let weightedScore = 0;
  for (const r of counted) {
    totalWeight += r.weight;
    weightedScore += r.weight * Number(r.condition_score);
    const entry = byCondition.get(r.condition_code) ||
      { code: r.condition_code, label: r.condition_label, weight: 0, reports: 0 };
    entry.weight += r.weight;
    entry.reports += 1;
    byCondition.set(r.condition_code, entry);
  }

  const breakdown = [...byCondition.values()]
    .sort((a, b) => b.weight - a.weight)
    .map(e => ({ ...e, weight: round(e.weight, 3), share: round(e.weight / totalWeight, 3) }));
  const winner = breakdown[0];
  const score = weightedScore / totalWeight;

  return {
    label: winner.label,
    code: winner.code,
    level: score >= FAVORABLE_THRESHOLD ? 'favorable' : 'unfavorable',
    score: round(score, 3),
    activeReports: counted.length,
    newestAgeMinutes: Math.floor(Math.min(...counted.map(r => r.age))),
    totalWeight: round(totalWeight, 3),
    breakdown,
  };
}

/**
 * Load active reports and return Map(resourceId → status) for the given
 * resource ids (or every resource when ids is omitted).
 */
async function getStatuses(db, resourceIds) {
  const result = new Map();
  if (Array.isArray(resourceIds) && resourceIds.length === 0) return result;

  let sql = `SELECT resource_id, condition_code, condition_label, condition_score,
                    age_minutes, confirms, disputes
             FROM v_active_reports`;
  const params = [];
  if (Array.isArray(resourceIds)) {
    sql += ' WHERE resource_id IN (?)';
    params.push(resourceIds);
  }
  const [rows] = await db.query(sql, params);

  const grouped = new Map();
  for (const row of rows) {
    if (!grouped.has(row.resource_id)) grouped.set(row.resource_id, []);
    grouped.get(row.resource_id).push(row);
  }
  const ids = Array.isArray(resourceIds) ? resourceIds : [...grouped.keys()];
  for (const id of ids) result.set(Number(id), estimateStatus(grouped.get(Number(id)) || []));
  return result;
}

async function getStatus(db, resourceId) {
  return (await getStatuses(db, [resourceId])).get(Number(resourceId));
}

module.exports = {
  WINDOW_MINUTES,
  FAVORABLE_THRESHOLD,
  recencyWeight,
  voteWeight,
  estimateStatus,
  getStatuses,
  getStatus,
  UNKNOWN,
};
