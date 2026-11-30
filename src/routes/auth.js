const express = require('express');
const bcrypt = require('bcrypt');
const db = require('campus_compass/db');
const router = express.Router();

router.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).send('All fields are required');
  if (password.length < 8) return res.status(400).send('Password must be at least 8 characters');

  try {
    const hash = await bcrypt.hash(password, 10);
    await db.query(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [name, email.toLowerCase(), hash]
    );
    res.redirect('/login.html');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).send('Email already registered');
    console.error(err);
    res.status(500).send('Server error');
  }
});
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).send('Email and password required');

  try {
    const [rows] = await db.query(
      'SELECT user_id, password_hash, role FROM users WHERE email = ?',
      [email.toLowerCase()]
    );
    const user = rows[0];
    const ok = user && await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).send('Invalid email or password'); // same message either way

    req.session.regenerate(err => {   // new session id after login
      if (err) return res.status(500).send('Server error');
      req.session.userId = user.user_id;
      req.session.role = user.role;
      res.redirect('/');
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

module.exports = router;
