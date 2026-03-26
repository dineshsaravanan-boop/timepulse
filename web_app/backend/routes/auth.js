const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { auth } = require('../middleware/auth');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Email and password required' });

  try {
    console.log('Login attempt:', email);
    const [rows] = await db.query(
      `SELECT * FROM time_users WHERE email = ? AND is_active = 1`,
      [email]
    );
    console.log('Query result rows:', rows?.length);
    if (!rows.length) {
      console.log('User not found or inactive');
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = rows[0];
    console.log(`DEBUG: User found: ${user.email}, ID: ${user.id}, Role: ${user.role}`);
    console.log(`DEBUG: Password from req.body length: ${password?.length}`);
    console.log(`DEBUG: Password starts with: ${password?.substring(0, 3)}...`);
    console.log(`DEBUG: Hash in DB length: ${user.password_hash?.length}`);
    console.log(`DEBUG: Hash starts with: ${user.password_hash?.substring(0, 10)}...`);
    console.log(`DEBUG: Hash Hex (first 10 chars): ${Buffer.from(user.password_hash?.substring(0, 10) || '').toString('hex')}`);
    
    const hash = user.password_hash || user.password;
    if (!hash) return res.status(401).json({ error: 'User has no password set' });

    const valid = await bcrypt.compare(password, hash);
    console.log('DEBUG: Bcrypt valid result:', valid);
    if (!valid) {
      console.log('DEBUG: Password mismatch');
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: (user.role || '').toLowerCase(), name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    const { password_hash, password: pw, ...safeUser } = user;
    res.json({ token, user: safeUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/me
router.get('/me', auth(), async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, name, email, phone, avatar, join_date, is_active,
              role, department AS department_name, manager_id, must_change_password
       FROM time_users
       WHERE id = ?`,
      [req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/change-password
router.post('/change-password', auth(), async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!new_password || new_password.length < 6)
    return res.status(400).json({ error: 'New password must be at least 6 chars' });
  try {
    const [rows] = await db.query('SELECT password_hash FROM time_users WHERE id = ?', [req.user.id]);
    const valid = await bcrypt.compare(current_password, rows[0].password_hash);
    if (!valid) return res.status(401).json({ error: 'Current password incorrect' });
    const hash = await bcrypt.hash(new_password, 10);
    await db.query('UPDATE time_users SET password_hash = ?, must_change_password = 0 WHERE id = ?', [hash, req.user.id]);
    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
