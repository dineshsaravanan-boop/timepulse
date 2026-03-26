require('dotenv').config();
const mysql = require('mysql2/promise');
async function test() {
  const pool = mysql.createPool({ host: '127.0.0.1', port: 3307, user: 'root', password: 'password', database: 'timepulse' });
  try {
    const [rows] = await pool.query(`SELECT ie.*, u.name AS user_name, u.email AS user_email, ts.work_date
       FROM idle_events ie
       JOIN time_users u ON ie.user_id = u.id
       JOIN time_sessions ts ON ie.session_id = ts.id
       WHERE ie.exception_status != 'none'
       ORDER BY ie.exception_at DESC`);
    console.log(rows);
  } catch(e) { console.error(e); }
  process.exit(0);
}
test();
