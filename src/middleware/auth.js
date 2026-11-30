function requireLogin(req, res, next) {
  if (!req.session.userId) return res.status(401).send('Please log in');
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.userId) return res.status(401).send('Please log in');
  if (req.session.role !== 'admin') return res.status(403).send('Admins only');
  next();
}

module.exports = { requireLogin, requireAdmin };