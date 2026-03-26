const router = require('express').Router();
const db = require('../db');
const { auth } = require('../middleware/auth');

function todayIST() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

// GET /api/reports/team
router.get('/team', auth('manager'), async (req, res) => {
  const end   = req.query.end   || todayIST();
  const start = req.query.start || new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);

  try {
    const [rows] = await db.query(
      `SELECT u.id, u.name, u.avatar, u.department,
              COALESCE(ws_agg.total_seconds, 0) AS total_seconds,
              COALESCE(ws_agg.idle_seconds, 0) AS idle_seconds,
              COALESCE(ws_agg.days_worked, 0) AS days_worked,
              COALESCE(ptl_agg.logged_hours, 0) AS logged_hours
       FROM time_users u
       LEFT JOIN (
           SELECT user_id, 
                  SUM(TIMESTAMPDIFF(SECOND, clock_in, clock_out)) AS total_seconds, 
                  SUM(idle_seconds) AS idle_seconds,
                  COUNT(DISTINCT work_date) AS days_worked
           FROM time_sessions
           WHERE work_date BETWEEN ? AND ? AND clock_out IS NOT NULL
           GROUP BY user_id
       ) ws_agg ON u.id = ws_agg.user_id
       LEFT JOIN (
           SELECT user_id, SUM(hours) AS logged_hours
           FROM time_project_logs
           WHERE log_date BETWEEN ? AND ?
           GROUP BY user_id
       ) ptl_agg ON u.id = ptl_agg.user_id
       WHERE u.is_active = 1 AND u.role = 'employee'
       ORDER BY total_seconds DESC`,
      [start, end, start, end]
    );
    res.json({ start, end, data: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reports/idle
router.get('/idle', auth('manager'), async (req, res) => {
  const end   = req.query.end   || todayIST();
  const start = req.query.start || new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);

  try {
    const [rows] = await db.query(
      `SELECT u.id, u.name, u.avatar,
              ie.action, COUNT(*) AS event_count,
              SUM(ie.idle_seconds) AS total_idle_seconds,
              ws.work_date
       FROM idle_events ie
       JOIN time_sessions ws ON ie.session_id = ws.id
       JOIN time_users u ON ie.user_id = u.id
       WHERE ws.work_date BETWEEN ? AND ?
       GROUP BY u.id, ws.work_date, ie.action
       ORDER BY ws.work_date DESC, total_idle_seconds DESC`,
      [start, end]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reports/projects
router.get('/projects', auth('manager'), async (req, res) => {
  const end   = req.query.end   || todayIST();
  const start = req.query.start || new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);

  try {
    const [rows] = await db.query(
      `SELECT p.id, p.name, p.code, p.color, p.status, p.priority, p.budget_hours,
              COALESCE(SUM(ptl.hours), 0) AS logged_hours,
              COUNT(DISTINCT ptl.user_id) AS active_members,
              COUNT(DISTINCT ptl.log_date) AS active_days
       FROM time_projects p
       LEFT JOIN time_project_logs ptl ON ptl.project_id = p.id
           AND ptl.log_date BETWEEN ? AND ?
       GROUP BY p.id
       ORDER BY logged_hours DESC`,
      [start, end]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reports/dashboard
router.get('/dashboard', auth('manager'), async (req, res) => {
  const today = todayIST();
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - (weekStart.getDay() === 0 ? 6 : weekStart.getDay() - 1));
  const weekStartStr = weekStart.toISOString().slice(0, 10);

  try {
    const [[activeToday]] = await db.query(
      `SELECT COUNT(DISTINCT user_id) AS count
       FROM time_sessions WHERE work_date = ? AND clock_out IS NULL`, [today]);

    const [[weekHours]] = await db.query(
      `SELECT COALESCE(SUM(TIMESTAMPDIFF(SECOND, clock_in, clock_out)), 0) AS total
       FROM time_sessions WHERE work_date >= ? AND clock_out IS NOT NULL`, [weekStartStr]);

    const [[totalEmp]] = await db.query(
      `SELECT COUNT(*) AS count FROM time_users u
       WHERE u.role='employee' AND u.is_active=1`);

    const [[pendingTS]] = await db.query(
      `SELECT COUNT(*) AS count FROM time_timesheets WHERE status='submitted'`);

    const [[activeProjects]] = await db.query(
      `SELECT COUNT(*) AS count FROM time_projects WHERE status='active'`);

    const [topEmployees] = await db.query(
      `SELECT u.id, u.name, u.avatar, SUM(TIMESTAMPDIFF(SECOND, ws.clock_in, ws.clock_out)) AS week_seconds
       FROM time_sessions ws JOIN time_users u ON ws.user_id=u.id
       WHERE ws.work_date >= ? AND ws.clock_out IS NOT NULL
       GROUP BY u.id ORDER BY week_seconds DESC LIMIT 5`, [weekStartStr]);
    
    // Dept stats from time_users.department (string) since departments table might be sparse
    const [deptStats] = await db.query(
      `SELECT u.department AS name, COUNT(DISTINCT u.id) AS emp_count, 
              COALESCE(SUM(TIMESTAMPDIFF(SECOND, ws.clock_in, ws.clock_out)), 0) AS total_seconds
       FROM time_users u
       LEFT JOIN time_sessions ws ON ws.user_id = u.id AND ws.work_date >= ? AND ws.clock_out IS NOT NULL
       WHERE u.is_active = 1 AND u.department IS NOT NULL
       GROUP BY u.department`, [weekStartStr]);

    res.json({
      activeToday: activeToday.count,
      weekHours: weekHours.total,
      totalEmployees: totalEmp.count,
      pendingTimesheets: pendingTS.count,
      activeProjects: activeProjects.count,
      topEmployees,
      deptStats,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
