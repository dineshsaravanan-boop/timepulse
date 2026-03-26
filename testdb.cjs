const mysql = require('mysql2/promise');
require('dotenv').config();
async function run() {
  const pool = mysql.createPool({ 
    host: process.env.DB_HOST, port: process.env.DB_PORT, 
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, 
    database: process.env.DB_NAME 
  });
  try {
    const [rows] = await pool.query(`SELECT ie.id AS ie_id, u.id AS u_id, ts.id AS ts_id
       FROM idle_events ie
       LEFT JOIN time_users u ON ie.user_id = u.id
       LEFT JOIN time_sessions ts ON ie.session_id = ts.id
       WHERE ie.exception_status != 'none'`);
    console.log("Admin Query Result:");
    console.log(rows);
  } catch(e) { console.error(e); }
  process.exit(0);
}
run();
