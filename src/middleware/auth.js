// API calls (/api/...) and fetch() calls that ask for JSON get a JSON error;
// normal page visits get redirected to the login page.
function wantsJson(req) {
  return req.originalUrl.startsWith('/api/') ||
    (req.get('accept') || '').includes('application/json');
}

function requireLogin(req, res, next) {
  if (req.session.userId) return next();
  if (wantsJson(req)) return res.status(401).json({ error: 'Please log in first' });
  const nextUrl = encodeURIComponent(req.originalUrl);
  return res.redirect('/login.html?error=' + encodeURIComponent('Please log in first') + '&next=' + nextUrl);
}

function requireAdmin(req, res, next) {
  if (!req.session.userId) return requireLogin(req, res, next);
  if (req.session.role === 'admin') return next();
  if (wantsJson(req)) return res.status(403).json({ error: 'Administrators only' });
  return res.status(403).send('Administrators only');
}

module.exports = { requireLogin, requireAdmin };
