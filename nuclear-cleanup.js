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

console.log('--- NUCLEAR CLEANUP ---');
await conn.execute('SET FOREIGN_KEY_CHECKS = 0');
await conn.execute('TRUNCATE TABLE time_logs');
await conn.execute('TRUNCATE TABLE time_sessions');
await conn.execute('SET FOREIGN_KEY_CHECKS = 1');
console.log('Database cleared and IDs reset to 1.');
await conn.end();
