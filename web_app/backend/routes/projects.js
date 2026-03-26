const router = require('express').Router();
const db = require('../db');
const { auth } = require('../middleware/auth');

// GET /api/projects
router.get('/', auth(), async (req, res) => {
  try {
    const [rows] = await db.pool.query(
      `SELECT p.*, 
              (SELECT COUNT(*) FROM time_user_projects WHERE project_id = p.id) AS member_count,
              (SELECT SUM(hours) FROM time_project_logs WHERE project_id = p.id) AS logged_hours
       FROM time_projects p
       ORDER BY p.name ASC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/projects
router.post('/', auth('admin'), async (req, res) => {
  const { name, code, description, client_name, status, priority, budget_hours, start_date, end_date, color } = req.body;
  if (!name || !client_name || !status || !start_date)
    return res.status(400).json({ error: 'name, client_name, status, and start_date are required' });

  try {
    const clean = (val) => (val === '' || val === undefined || val === null || String(val).trim() === '') ? null : val;

    const [result] = await db.pool.query(
      `INSERT INTO time_projects (name, code, description, client_name, status, priority, budget_hours, start_date, end_date, color)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name, 
        clean(code), 
        clean(description), 
        client_name, 
        status || 'active', 
        priority || 'medium', 
        clean(budget_hours), 
        clean(start_date), 
        clean(end_date), 
        color || '#3b9eff'
      ]
    );
    res.status(201).json({ id: result.insertId, message: 'Project created' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/projects/:id
router.get('/:id', auth(), async (req, res) => {
  try {
    const [rows] = await db.pool.query('SELECT * FROM time_projects WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Project not found' });
    const project = rows[0];

    // members
     const [members] = await db.pool.query(
       `SELECT u.id, u.name, u.avatar, u.role AS project_role
        FROM time_user_projects up
        JOIN time_users u ON up.user_id = u.id
        WHERE up.project_id = ?`,
       [project.id]
     );
    project.members = members;
    res.json(project);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/projects/:id
router.put('/:id', auth('admin'), async (req, res) => {
  const { name, code, description, client_name, status, priority, budget_hours, start_date, end_date, color } = req.body;
  if (!name || !client_name || !status || !start_date)
    return res.status(400).json({ error: 'name, client_name, status, and start_date are required' });

  try {
    const clean = (val) => (val === '' || val === undefined || val === null || String(val).trim() === '') ? null : val;

    await db.pool.query(
      `UPDATE time_projects SET name=?, code=?, description=?, client_name=?, status=?, priority=?, budget_hours=?, start_date=?, end_date=?, color=?
       WHERE id=?`,
      [
        name, 
        clean(code), 
        clean(description), 
        client_name, 
        status, 
        priority, 
        clean(budget_hours), 
        clean(start_date), 
        clean(end_date), 
        color, 
        req.params.id
      ]
    );
    res.json({ message: 'Project updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/projects/:id/members
router.post('/:id/members', auth('admin'), async (req, res) => {
  const { user_id } = req.body;
  try {
    await db.pool.query('INSERT IGNORE INTO time_user_projects (project_id, user_id) VALUES (?, ?)', [req.params.id, user_id]);
    res.json({ message: 'Member added' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/projects/:id/members/:userId
router.delete('/:id/members/:userId', auth('admin'), async (req, res) => {
  try {
    await db.pool.query('DELETE FROM time_user_projects WHERE project_id = ? AND user_id = ?', [req.params.id, req.params.userId]);
    res.json({ message: 'Member removed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
