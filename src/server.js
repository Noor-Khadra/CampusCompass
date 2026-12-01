const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', 1); // behind Render/Railway/nginx

app.use(express.urlencoded({ extended: false, limit: '20kb' })); // HTML form data
app.use(express.json({ limit: '20kb' }));                         // fetch() JSON bodies

// Sessions are stored in the `sessions` table created by db/schema.sql,
// so logins survive server restarts.
const sessionStore = new MySQLStore({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  createDatabaseTable: false,
});

app.use(session({
  secret: process.env.SESSION_SECRET,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,                                  // page JavaScript can't read the cookie
    sameSite: 'lax',                                 // blocks most cross-site form posts (CSRF)
    secure: process.env.COOKIE_SECURE === 'true',    // true when served over HTTPS
    maxAge: 2 * 60 * 60 * 1000,                      // 2 hours
  },
}));

// Admin page: only admins get the HTML (the API is protected separately).
const { requireAdmin } = require('./middleware/auth');
app.get('/admin.html', requireAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.use(express.static(path.join(__dirname, 'public')));

// ---- Routes -----------------------------------------------------------
app.use('/auth', require('./routes/auth'));                         // Person 1
app.use('/api', require('./routes/resources'));                     // Person 1
app.use('/api', require('./routes/votes'));                         // Person 1
app.use('/api/admin', require('./routes/admin'));                   // Person 1
app.use('/api', require('./routes/reports'));                       // Person 2
app.use('/api/dashboard', require('./routes/dashboard'));           // Person 3
app.use('/api/recommendations', require('./routes/recommendations')); // Person 3

// Unknown API path → JSON 404 (pages get the normal 404).
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Malformed JSON bodies and anything unexpected → JSON error, no stack trace.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`CampusCompass running on http://localhost:${PORT}`));
}

module.exports = app;
