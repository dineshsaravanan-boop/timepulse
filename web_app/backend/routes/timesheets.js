const router = require('express').Router();
const db = require('../db');
const { auth } = require('../middleware/auth');

// GET /api/timesheets
router.get('/', auth(), async (req, res) => {
  const { user_id, status } = req.query;
  let targetId = user_id ? parseInt(user_id) : req.user.id;
  if (req.user.role === 'employee') targetId = req.user.id;

  try {
    let q = `
      SELECT t.*, u.name AS user_name, u.avatar, u.department_id,
             u.department AS department, rv.name AS reviewer_name
      FROM time_timesheets t
      JOIN time_users u ON t.user_id = u.id
      LEFT JOIN time_users rv ON t.reviewed_by = rv.id
      WHERE 1=1
    `;
    const params = [];

    if (req.user.role === 'employee') {
      q += ' AND t.user_id = ?'; params.push(req.user.id);
    } else if (user_id) {
      q += ' AND t.user_id = ?'; params.push(targetId);
    }
    if (status) { q += ' AND t.status = ?'; params.push(status); }
    q += ' ORDER BY t.week_start DESC LIMIT 52';

    const [rows] = await db.query(q, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/timesheets
router.post('/', auth(), async (req, res) => {
  const { week_start } = req.body;
  if (!week_start) return res.status(400).json({ error: 'week_start required (YYYY-MM-DD, Monday)' });

  const weekEnd = new Date(week_start);
  weekEnd.setDate(weekEnd.getDate() + 6);
  const week_end = weekEnd.toISOString().slice(0, 10);

  try {
    const [sessions] = await db.query(
      `SELECT SUM(TIMESTAMPDIFF(SECOND, clock_in, clock_out)) AS total
       FROM time_sessions
       WHERE user_id = ? AND work_date BETWEEN ? AND ? AND clock_out IS NOT NULL`,
      [req.user.id, week_start, week_end]
    );
    const total = sessions[0]?.total || 0;

    await db.query(
      `INSERT INTO time_timesheets (user_id, week_start, week_end, total_seconds, status, submitted_at)
       VALUES (?, ?, ?, ?, 'submitted', NOW())
       ON DUPLICATE KEY UPDATE
         total_seconds = VALUES(total_seconds), status = 'submitted', submitted_at = NOW()`,
      [req.user.id, week_start, week_end, total]
    );
    res.json({ message: 'Timesheet submitted', total_seconds: total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/timesheets/:id/approve
router.put('/:id/approve', auth('manager'), async (req, res) => {
  const { note } = req.body;
  try {
    await db.query(
      `UPDATE time_timesheets SET status='approved', reviewed_by=?, reviewed_at=NOW(), review_note=?
       WHERE id = ?`,
      [req.user.id, note || null, req.params.id]
    );
    res.json({ message: 'Timesheet approved' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/timesheets/approve-all
router.put('/approve-all', auth('manager'), async (req, res) => {
  try {
    const [result] = await db.query(
      `UPDATE time_timesheets SET status='approved', reviewed_by=?, reviewed_at=NOW(), review_note='Batch approved'
       WHERE status = 'submitted'`,
      [req.user.id]
    );
    res.json({ message: `Successfully approved ${result.affectedRows} timesheets` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/timesheets/:id/reject
router.put('/:id/reject', auth('manager'), async (req, res) => {
  const { note } = req.body;
  if (!note) return res.status(400).json({ error: 'Rejection note required' });
  try {
    await db.query(
      `UPDATE time_timesheets SET status='rejected', reviewed_by=?, reviewed_at=NOW(), review_note=?
       WHERE id = ?`,
      [req.user.id, note, req.params.id]
    );
    res.json({ message: 'Timesheet rejected' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
