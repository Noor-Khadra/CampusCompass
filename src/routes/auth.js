const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../db');
const router = express.Router();

// Send the user back to a page with a message shown above the form.
function back(res, page, message, nextUrl) {
  const extra = nextUrl ? `&next=${encodeURIComponent(nextUrl)}` : '';
  return res.redirect(`/${page}?error=${encodeURIComponent(message)}${extra}`);
}

// Only allow redirects to our own pages ("/resource.html?id=3"), never
// to another site ("//evil.com" or "https://evil.com").
function safeNext(value) {
  return typeof value === 'string' && /^\/(?![\/\\])/.test(value) ? value : '';
}

// POST /auth/register
router.post('/register', async (req, res) => {
  const str = v => (typeof v === 'string' ? v : '');
  const name = str(req.body?.name).trim();
  const email = str(req.body?.email).trim().toLowerCase();
  const password = str(req.body?.password);

  if (!name || !email || !password) return back(res, 'register.html', 'All fields are required');
  if (name.length > 100) return back(res, 'register.html', 'Name must be at most 100 characters');
  if (email.length > 255) return back(res, 'register.html', 'Email is too long');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return back(res, 'register.html', 'Please enter a valid email');
  if (password.length < 8) return back(res, 'register.html', 'Password must be at least 8 characters');
  if (password.length > 72) return back(res, 'register.html', 'Password must be at most 72 characters'); // bcrypt limit

  try {
    const hash = await bcrypt.hash(password, 10);
    // role is never taken from the form: the DB default makes every new account 'user'
    await db.query(
      'INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)',
      [name, email, hash]
    );
    return res.redirect('/login.html?success=' + encodeURIComponent('Account created, you can log in now'));
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return back(res, 'register.html', 'Email already registered');
    if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') return back(res, 'register.html', 'Please enter a valid email');
    console.error(err);
    return back(res, 'register.html', 'Server error, please try again');
  }
});

// POST /auth/login
router.post('/login', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const nextUrl = safeNext(req.body?.next);
  if (!email || !password) return back(res, 'login.html', 'Email and password are required', nextUrl);

  try {
    const [rows] = await db.query(
      'SELECT id, password_hash, role FROM users WHERE email = ?',
      [email]
    );
    const user = rows[0];
    const ok = user && await bcrypt.compare(password, user.password_hash);
    // same message whether the email or the password is wrong
    if (!ok) return back(res, 'login.html', 'Invalid email or password', nextUrl);

    // new session id after login (prevents session fixation)
    req.session.regenerate(err => {
      if (err) return back(res, 'login.html', 'Server error, please try again');
      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.save(() => res.redirect(nextUrl || '/'));
    });
  } catch (err) {
    console.error(err);
    return back(res, 'login.html', 'Server error, please try again');
  }
});

// POST /auth/logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.redirect('/login.html?success=' + encodeURIComponent('You have been logged out'));
  });
});

// GET /auth/me: lets any page know who is logged in (used by the nav bar)
router.get('/me', async (req, res) => {
  if (!req.session.userId) return res.json({ loggedIn: false });
  try {
    const [rows] = await db.query('SELECT id, full_name, email, role FROM users WHERE id = ?', [req.session.userId]);
    if (!rows[0]) {
      // the account was deleted while logged in
      return req.session.destroy(() => res.json({ loggedIn: false }));
    }
    const u = rows[0];
    req.session.role = u.role; // pick up role changes without logging out again
    res.json({ loggedIn: true, userId: u.id, name: u.full_name, email: u.email, role: u.role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
