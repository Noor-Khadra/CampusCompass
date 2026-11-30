require('dotenv').config();
const express = require('express');
const session = require('express-session');

const app = express();
app.use(express.urlencoded({ extended: false })); // reads HTML form data
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 2 * 60 * 60 * 1000 }, // 2 hours
}));
app.use(express.static('public'));

app.use('/auth', require('./routes/auth'));

const { requireLogin, requireAdmin } = require('./middleware/auth');

app.get('/me', requireLogin, (req, res) => res.json({ userId: req.session.userId, role: req.session.role }));
app.get('/admin-test', requireAdmin, (req, res) => res.send('Welcome, admin'));

app.listen(3000, () => console.log('Running on http://localhost:3000'));