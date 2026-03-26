const router = require('express').Router();
const db = require('../db');
const { auth } = require('../middleware/auth');

function todayIST() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}
function nowDB() {
  return new Date();
}

// POST /api/time/clock-in
router.post('/clock-in', auth(), async (req, res) => {
  const userId = req.user.id;
  const today = todayIST();
  try {
    const [active] = await db.pool.query(
      `SELECT id FROM time_sessions WHERE user_id = ? AND work_date = ? AND clock_out IS NULL`,
      [userId, today]
    );
    if (active.length) return res.status(409).json({ error: 'Already clocked in' });

    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const [result] = await db.pool.query(
      `INSERT INTO time_sessions (user_id, clock_in, work_date, ip_address, last_heartbeat)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, nowDB(), today, ip, nowDB()]
    );
    res.status(201).json({ session_id: result.insertId, clock_in: nowDB(), message: 'Clocked in' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/time/clock-out
router.post('/clock-out', auth(), async (req, res) => {
  const userId = req.user.id;
  const today = todayIST();
  const { idle_seconds = 0, notes } = req.body;
  try {
    const [rows] = await db.pool.query(
      `SELECT id, clock_in FROM time_sessions WHERE user_id = ? AND work_date = ? AND clock_out IS NULL`,
      [userId, today]
    );
    if (!rows.length) return res.status(404).json({ error: 'No active session found' });

    const session = rows[0];
    const totalMs = new Date() - new Date(session.clock_in);
    const totalSecondsValue = Math.max(0, Math.floor(totalMs / 1000) - idle_seconds);

    await db.pool.query(
      `UPDATE time_sessions
       SET clock_out = ?, notes = ?
       WHERE id = ?`,
      [nowDB(), notes || null, session.id]
    );

    res.json({ session_id: session.id, total_seconds: totalSecondsValue, clock_out: nowDB() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/time/status
router.get('/status', auth(), async (req, res) => {
  const userId = req.user.id;
  const today = todayIST();
  try {
    const [rows] = await db.pool.query(
      `SELECT id, clock_in, clock_out, 
              TIMESTAMPDIFF(SECOND, clock_in, IFNULL(clock_out, NOW())) AS total_seconds,
              last_heartbeat, heartbeat_status, heartbeat_idle_seconds
       FROM time_sessions WHERE user_id = ? AND work_date = ? ORDER BY id DESC`,
      [userId, today]
    );
    const session = rows[0] || null;
    const isActive = session && !session.clock_out;

    let elapsedSeconds = rows.reduce((sum, r) => sum + (r.total_seconds || 0), 0);
    // Actually total_seconds calculated above already includes current session's elapsed time if it was active
    
    res.json({ 
      session, isActive, elapsedSeconds,
      today, serverTime: Date.now()
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/time/idle/my-events
router.get('/idle/my-events', auth(), async (req, res) => {
  const userId = req.user.id;
  const { date } = req.query; // date in YYYY-MM-DD format
  try {
    let queryArgs = [userId];
    let sql = `
      SELECT ie.*, ts.work_date
      FROM idle_events ie
      JOIN time_sessions ts ON ie.session_id = ts.id
      WHERE ie.user_id = ?
    `;
    
    if (date) {
      sql += ` AND ts.work_date = ?`;
      queryArgs.push(date);
    }
    
    sql += ` ORDER BY ie.idle_start DESC`;
    
    const [rows] = await db.pool.query(sql, queryArgs);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/time/idle/exception
router.post('/idle/exception', auth(), async (req, res) => {
  const { idle_event_id, reason } = req.body;
  const userId = req.user.id;
  try {
    const [result] = await db.pool.query(
      `UPDATE idle_events SET exception_status = 'pending', exception_reason = ?, exception_at = NOW()
       WHERE id = ? AND user_id = ?`,
      [reason, idle_event_id, userId]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Idle event not found or unauthorized' });
    res.json({ message: 'Exception raised successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/time/idle/exceptions (admin)
router.get('/idle/exceptions', auth('manager'), async (req, res) => {
  try {
    const [rows] = await db.pool.query(
      `SELECT ie.*, u.name AS user_name, u.email AS user_email, ts.work_date
       FROM idle_events ie
       JOIN time_users u ON ie.user_id = u.id
       JOIN time_sessions ts ON ie.session_id = ts.id
       WHERE ie.exception_status != 'none'
       ORDER BY ie.exception_at DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/time/idle/exception/approve (admin)
router.post('/idle/exception/approve', auth('manager'), async (req, res) => {
  const { idle_event_id, status } = req.body; // status: 'approved' or 'rejected'
  try {
    await db.pool.query(
      `UPDATE idle_events SET exception_status = ? WHERE id = ?`,
      [status, idle_event_id]
    );
    
    // If approved, we don't automatically recalculate session total_seconds here 
    // because total_seconds is usually calculated on the fly in status/overview 
    // or updated during clock-out.
    // However, we should ensure the "total_seconds" logic in status/overview accounts for this.
    
    res.json({ message: `Exception ${status}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/time/idle
router.post('/idle', auth(), async (req, res) => {
  const userId = req.user.id;
  const { session_id, idle_start, idle_end, idle_seconds, action, type, reason } = req.body;
  try {
    await db.pool.query(
      `INSERT INTO idle_events (session_id, user_id, idle_start, idle_end, idle_seconds, action, type, reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [session_id, userId, idle_start, idle_end || null, idle_seconds || null, action || 'resumed', type || 'idle', reason || null]
    );
    res.json({ message: 'Idle event recorded' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/time/sessions
router.get('/sessions', auth(), async (req, res) => {
  const { user_id, start, end } = req.query;
  const targetId = user_id ? parseInt(user_id) : req.user.id;
  if (req.user.role === 'employee' && targetId !== req.user.id)
    return res.status(403).json({ error: 'Forbidden' });

  const startDate = start || new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const endDate   = end   || todayIST();

  try {
    const [rows] = await db.pool.query(
      `SELECT ws.*, u.name AS user_name, u.avatar,
              TIMESTAMPDIFF(SECOND, ws.clock_in, ws.clock_out) AS total_seconds
       FROM time_sessions ws
       JOIN time_users u ON ws.user_id = u.id
       WHERE ws.user_id = ? AND ws.work_date BETWEEN ? AND ?
       ORDER BY ws.work_date DESC, ws.clock_in DESC`,
      [targetId, startDate, endDate]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/time/summary/daily
router.get('/summary/daily', auth(), async (req, res) => {
  const { user_id, days = 30 } = req.query;
  const targetId = user_id ? parseInt(user_id) : req.user.id;
  if (req.user.role === 'employee' && targetId !== req.user.id)
    return res.status(403).json({ error: 'Forbidden' });

  const startDate = new Date(Date.now() - parseInt(days) * 864e5).toISOString().slice(0, 10);
  try {
    const [rows] = await db.pool.query(
      `SELECT work_date, 
              CAST(SUM(TIMESTAMPDIFF(SECOND, clock_in, clock_out)) AS UNSIGNED) AS total_seconds,
              COUNT(*) AS sessions
       FROM time_sessions
       WHERE user_id = ? AND work_date >= ? AND clock_out IS NOT NULL
       GROUP BY work_date
       ORDER BY work_date ASC`,
      [targetId, startDate]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/time/overview (admin)
router.get('/overview', auth('manager'), async (req, res) => {
  const today = todayIST();
  try {
    const [rows] = await db.pool.query(
      `SELECT u.id, u.name, u.avatar, u.department AS department, u.working_role,
              ws.latest_session_id AS session_id, ws.clock_in, ws.clock_out,
              TIMESTAMPDIFF(SECOND, ws.clock_in, ws.clock_out) AS total_seconds,
              (SELECT SUM(ie.idle_seconds) FROM idle_events ie 
               JOIN time_sessions ws2 ON ie.session_id = ws2.id 
               WHERE ws2.user_id = u.id AND ws2.work_date = ? AND ie.type = 'pause' AND ie.exception_status != 'approved') AS pause_time,
              (SELECT SUM(ie.idle_seconds) FROM idle_events ie 
               JOIN time_sessions ws2 ON ie.session_id = ws2.id 
               WHERE ws2.user_id = u.id AND ws2.work_date = ? AND ie.type = 'idle' AND ie.exception_status != 'approved') AS auto_idle_time
       FROM time_users u
       LEFT JOIN (
         SELECT user_id, 
                MAX(id) AS latest_session_id,
                SUM(TIMESTAMPDIFF(SECOND, clock_in, clock_out)) AS total_seconds,
                MIN(clock_in) AS clock_in,
                MAX(clock_out) AS clock_out
         FROM time_sessions
         WHERE work_date = ?
         GROUP BY user_id
       ) ws ON u.id = ws.user_id
       WHERE u.is_active = 1 AND u.role = 'employee'
       ORDER BY (ws.clock_out IS NULL) DESC, u.name ASC`,
      [today, today, today]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
