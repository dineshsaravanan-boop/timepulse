const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { auth } = require('../middleware/auth');

// GET /api/users  (admin/manager: all; employee: self only)
router.get('/', auth(), async (req, res) => {
  try {
    let query = `
      SELECT u.id, u.name, u.email, u.phone, u.avatar, u.join_date, u.working_role, u.is_active,
             u.manager_id, u.role, u.department AS department_name,
             (SELECT SUM(TIMESTAMPDIFF(SECOND, clock_in, clock_out)) / 3600 FROM time_sessions WHERE user_id = u.id AND work_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)) AS recent_hours
      FROM time_users u
    `;
    const params = [];

    if (req.user.role === 'employee') {
      query += ' WHERE u.id = ?';
      params.push(req.user.id);
    }
    query += ' ORDER BY u.role ASC, u.name ASC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/:id
router.get('/:id', auth(), async (req, res) => {
  const targetId = parseInt(req.params.id);
  // employees can only see themselves
  if (req.user.role === 'employee' && req.user.id !== targetId)
    return res.status(403).json({ error: 'Forbidden' });

  try {
    const [rows] = await db.query(
      `SELECT u.id, u.name, u.email, u.phone, u.avatar, u.join_date, u.working_role, u.is_active,
              u.manager_id, u.role, u.department AS department_name
       FROM time_users u
       WHERE u.id = ?`,
      [targetId]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/users  (admin+)
router.post('/', auth('admin'), async (req, res) => {
  const { name, email, password, role, department, role_id, department_id, phone, join_date, manager_id, working_role } = req.body;
  if (!name || !email || !password || !role)
    return res.status(400).json({ error: 'name, email, password, role required' });

  // super_admin role can only be set by super_admin
  if (role === 'super_admin' && req.user.role !== 'super_admin')
    return res.status(403).json({ error: 'Only super_admin can create another super_admin' });

  try {
    const hash = await bcrypt.hash(password, 10);
    const avatar = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    const [result] = await db.query(
      `INSERT INTO time_users (name, email, password_hash, role, department, role_id, department_id, phone, join_date, manager_id, avatar, working_role, must_change_password)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [name, email, hash, role, department || null, role_id || 4, department_id || null, phone || null,
       join_date || new Date().toISOString().slice(0, 10), manager_id || null, avatar, working_role || null]
    );
    res.status(201).json({ id: result.insertId, message: 'User created successfully' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Email already exists' });
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/:id  (admin+ or self for limited fields)
router.put('/:id', auth(), async (req, res) => {
  const targetId = parseInt(req.params.id);
  const isAdmin = ['admin', 'super_admin'].includes(req.user.role);
  const isSelf = req.user.id === targetId;

  if (!isAdmin && !isSelf) return res.status(403).json({ error: 'Forbidden' });

  try {
    const { name, phone, department_id, role_id, manager_id, is_active, password, join_date, working_role, role, department } = req.body;
    const updates = [];
    const vals = [];

    if (name)         { updates.push('name = ?');          vals.push(name); }
    if (phone !== undefined) { updates.push('phone = ?');  vals.push(phone); }
    if (isAdmin && department !== undefined) { updates.push('department = ?'); vals.push(department); }
    if (isAdmin && department_id !== undefined) { updates.push('department_id = ?'); vals.push(department_id); }
    if (isAdmin && role_id !== undefined) { updates.push('role_id = ?'); vals.push(role_id); }
    if (isAdmin && manager_id !== undefined)    { updates.push('manager_id = ?');    vals.push(manager_id); }
    if (isAdmin && is_active !== undefined)     { updates.push('is_active = ?');     vals.push(is_active ? 1 : 0); }
    if (isAdmin && join_date)  { updates.push('join_date = ?');  vals.push(join_date); }
    if (isAdmin && working_role !== undefined) { updates.push('working_role = ?'); vals.push(working_role); }
    if (isAdmin && role) {
      if (role === 'super_admin' && req.user.role !== 'super_admin')
        return res.status(403).json({ error: 'Only super_admin can assign super_admin role' });
      updates.push('role = ?'); vals.push(role);
    }
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      updates.push('password_hash = ?'); vals.push(hash);
    }

    if (!updates.length) return res.status(400).json({ error: 'No fields to update' });

    vals.push(targetId);
    await db.query(`UPDATE time_users SET ${updates.join(', ')} WHERE id = ?`, vals);

    // update avatar if name changed
    if (name) {
      const av = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
      await db.query('UPDATE time_users SET avatar = ? WHERE id = ?', [av, targetId]);
    }

    res.json({ message: 'User updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/users/:id (Actually deactivate)
router.patch('/:id/deactivate', auth('admin'), async (req, res) => {
  const targetId = parseInt(req.params.id);
  if (targetId === req.user.id) return res.status(400).json({ error: 'Cannot deactivate yourself' });
  try {
    await db.query('UPDATE time_users SET is_active = 0 WHERE id = ?', [targetId]);
    res.json({ message: 'User deactivated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// meta routes
router.get('/meta/roles', auth(), async (req, res) => {
  const [rows] = await db.query('SELECT * FROM roles ORDER BY id');
  res.json(rows);
});

router.get('/meta/departments', auth(), async (req, res) => {
  const [rows] = await db.query('SELECT * FROM departments ORDER BY name');
  res.json(rows);
});

module.exports = router;
