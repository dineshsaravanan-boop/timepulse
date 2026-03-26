const router = require('express').Router();
const db = require('../db');
const { auth } = require('../middleware/auth');

function todayIST() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

// GET /api/timelogs
router.get('/', auth(), async (req, res) => {
  const { user_id, project_id, start, end } = req.query;
  const targetId = user_id ? parseInt(user_id) : req.user.id;

  if (req.user.role === 'employee' && targetId !== req.user.id)
    return res.status(403).json({ error: 'Forbidden' });

  const startDate = start || new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const endDate   = end   || todayIST();

  try {
    let query = `
      SELECT ptl.*, u.name AS user_name, u.avatar,
             p.name AS project_name, p.code AS project_code, p.color AS project_color
      FROM time_project_logs ptl
      JOIN time_users u ON ptl.user_id = u.id
      JOIN time_projects p ON ptl.project_id = p.id
      WHERE ptl.user_id = ? AND ptl.log_date BETWEEN ? AND ?
    `;
    const params = [targetId, startDate, endDate];

    if (project_id) { query += ' AND ptl.project_id = ?'; params.push(project_id); }
    query += ' ORDER BY ptl.log_date DESC, ptl.created_at DESC';

    const [rows] = await db.pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/timelogs
router.post('/', auth(), async (req, res) => {
  const { project_id, log_date, hours, description, task_name, session_id } = req.body;
  if (!project_id || !hours) return res.status(400).json({ error: 'project_id and hours required' });

  try {
    const [result] = await db.pool.query(
      `INSERT INTO time_project_logs
       (session_id, user_id, project_id, log_date, hours, description)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [session_id || null, req.user.id, project_id,
       log_date || todayIST(), parseFloat(hours),
       description || null]
    );
    res.status(201).json({ id: result.insertId, message: 'Time logged' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/timelogs/summary/by-project
router.get('/summary/by-project', auth(), async (req, res) => {
  const { user_id, days = 30 } = req.query;
  const targetId = user_id ? parseInt(user_id) : req.user.id;
  const startDate = new Date(Date.now() - parseInt(days) * 864e5).toISOString().slice(0, 10);

  try {
    const [rows] = await db.pool.query(
      `SELECT p.id, p.name, p.code, p.color,
              SUM(ptl.hours) AS total_hours,
              COUNT(*) AS entries
       FROM time_project_logs ptl
       JOIN time_projects p ON ptl.project_id = p.id
       WHERE ptl.user_id = ? AND ptl.log_date >= ?
       GROUP BY p.id ORDER BY total_hours DESC`,
      [targetId, startDate]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
