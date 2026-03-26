import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 5000,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'syntax@12',
  database: process.env.DB_NAME || 'timepulse',
});

async function reset() {
  console.log('--- Cleaning Database ---');
  try {
    const [results] = await pool.execute('DELETE FROM time_logs');
    console.log('✅ Deleted time_logs');
    await pool.execute('DELETE FROM time_sessions');
    console.log('✅ Deleted time_sessions');
    console.log('--- Done. Please restart the app. ---');
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
  }
}

reset();
