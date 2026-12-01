const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);

const app = express();

app.use(express.urlencoded({ extended: false })); // reads HTML form data
app.use(express.json());                          // reads JSON bodies (fetch)

// Sessions are stored in the `sessions` table created by db/schema.sql,
// so logins survive server restarts.
const sessionStore = new MySQLStore({
  host: process.env.DB_HOST,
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
    httpOnly: true,                 // page JavaScript can't read the cookie
    sameSite: 'lax',                // blocks most cross-site form submissions (CSRF)
    maxAge: 2 * 60 * 60 * 1000,     // 2 hours
  },
}));

app.use(express.static(path.join(__dirname, 'public')));

app.use('/auth', require('./routes/auth'));

// Temporary route for testing roles; remove once the admin panel exists.
const { requireAdmin } = require('./middleware/auth');
app.get('/admin-test', requireAdmin, (req, res) => res.send('Welcome, admin'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Running on http://localhost:${PORT}`));
