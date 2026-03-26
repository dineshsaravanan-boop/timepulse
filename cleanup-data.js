import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

console.log('Cleaning up test data...');
await conn.execute('DELETE FROM time_logs');
await conn.execute('DELETE FROM time_sessions');
console.log('Done! All sessions and logs cleared. Fresh start ready.');
await conn.end();
