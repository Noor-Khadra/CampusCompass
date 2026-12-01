// Report validation rules (spec #5) — Person 2
//   - the condition must belong to the resource's category
//   - optional comment: plain text, at most 500 characters
//   - one report per user per resource every 10 minutes
// Used by routes/reports.js inside the insert transaction.

const COOLDOWN_MINUTES = 10;
const MAX_COMMENT = 500;

/**
 * Clean an optional comment. Returns { value } or { error }.
 * The text is stored as-is (minus control characters) and ALWAYS rendered
 * with textContent on the page, so "<script>" shows up as text.
 */
function cleanComment(value) {
  if (value === undefined || value === null) return { value: null };
  if (typeof value !== 'string') return { error: 'Comment must be text' };
  // eslint-disable-next-line no-control-regex
  const text = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (text.length > MAX_COMMENT) return { error: `Comment must be at most ${MAX_COMMENT} characters` };
  return { value: text || null };
}

/** True when the condition id is one of the category's allowed conditions. */
async function conditionBelongsToCategory(conn, conditionId, categoryId) {
  const [[row]] = await conn.query(
    'SELECT id FROM condition_options WHERE id = ? AND category_id = ?',
    [conditionId, categoryId]);
  return Boolean(row);
}

/**
 * How many more minutes the user must wait before reporting this resource
 * again (0 = allowed). Locks the user's row first so two simultaneous
 * submissions are handled one after the other. Call inside a transaction.
 */
async function cooldownMinutesLeft(conn, userId, resourceId) {
  await conn.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [userId]);
  const [[recent]] = await conn.query(
    `SELECT TIMESTAMPDIFF(SECOND, created_at, NOW()) AS secondsAgo
     FROM reports
     WHERE user_id = ? AND resource_id = ? AND created_at > NOW() - INTERVAL ? MINUTE
     ORDER BY created_at DESC LIMIT 1`,
    [userId, resourceId, COOLDOWN_MINUTES]);
  if (!recent) return 0;
  return Math.max(1, Math.ceil((COOLDOWN_MINUTES * 60 - recent.secondsAgo) / 60));
}

/** Map errors raised by the database triggers to friendly HTTP answers. */
function triggerError(err) {
  if (err.sqlState === '45000' && /DUPLICATE_REPORT/.test(err.message)) {
    return { status: 429, error: `You already reported this resource in the last ${COOLDOWN_MINUTES} minutes` };
  }
  if (err.sqlState === '45000' && /INACTIVE_RESOURCE/.test(err.message)) {
    return { status: 409, error: 'This resource is not accepting reports' };
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    return { status: 400, error: 'That condition is not valid for this resource' };
  }
  return null;
}

module.exports = {
  COOLDOWN_MINUTES,
  MAX_COMMENT,
  cleanComment,
  conditionBelongsToCategory,
  cooldownMinutesLeft,
  triggerError,
};
