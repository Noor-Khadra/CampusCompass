// fetch() calls that ask for JSON get a JSON error; normal page visits get redirected.
function wantsJson(req) {
  return (req.get('accept') || '').includes('application/json');
}

function requireLogin(req, res, next) {
  if (req.session.userId) return next();
  if (wantsJson(req)) return res.status(401).json({ error: 'Please log in' });
  return res.redirect('/login.html?error=' + encodeURIComponent('Please log in first'));
}

function requireAdmin(req, res, next) {
  if (!req.session.userId) return requireLogin(req, res, next);
  if (req.session.role === 'admin') return next();
  if (wantsJson(req)) return res.status(403).json({ error: 'Admins only' });
  return res.status(403).send('Admins only');
}

module.exports = { requireLogin, requireAdmin };
