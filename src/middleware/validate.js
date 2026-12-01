// Shared server-side validation helpers — Person 2
// Every route reads user input through these, so ids, text and limits are
// checked the same way everywhere (never trust what the browser sends).

/** Positive integer id that fits in an INT UNSIGNED column, otherwise null. */
function parseId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n < 2 ** 31 ? n : null;
}

/** Trimmed string, or '' when the value is missing or not a string. */
function str(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** Integer query parameter clamped to [min, max], with a default. */
function intParam(value, { min, max, fallback }) {
  const n = Number.parseInt(value, 10);
  if (!Number.isInteger(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * Express middleware: reject requests whose :id parameter is not a valid id.
 * Usage: router.get('/resources/:id', requireId('id', 'resource'), handler)
 */
function requireId(param = 'id', what = 'resource') {
  return (req, res, next) => {
    const id = parseId(req.params[param]);
    if (!id) return res.status(400).json({ error: `Invalid ${what} id` });
    req.params[param] = id;
    next();
  };
}

module.exports = { parseId, str, intParam, requireId };
