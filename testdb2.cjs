const mysql = require('mysql2/promise');
require('dotenv').config();
async function run() {
  const pool = mysql.createPool({ 
    host: process.env.DB_HOST, port: process.env.DB_PORT, 
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, 
    database: process.env.DB_NAME 
  });
  try {
    const [raw] = await pool.query(`SELECT id, idle_start, idle_end, idle_seconds, exception_status FROM idle_events WHERE exception_status != 'none'`);
    console.log(raw);
  } catch(e) { console.error(e); }
  process.exit(0);
}
run();
