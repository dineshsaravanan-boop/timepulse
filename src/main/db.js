import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { app } from 'electron';

// In packaged app, load .env from the app's resource path
// In development, load from the project root (default dotenv behaviour)
if (app && app.isPackaged) {
  dotenv.config({ path: path.join(process.resourcesPath, '.env') });
} else {
  dotenv.config();
}

const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'e2e-121-129.ssdcloudindia.net',
  port:     parseInt(process.env.DB_PORT) || 3306,
  user:     process.env.DB_USER     || 'timepulse',
  password: process.env.DB_PASSWORD || 'GhSJu88%x4eZ5GKgZCW',
  database: process.env.DB_NAME     || 'timepulse',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+00:00',    // store/read all DATETIME as UTC
  dateStrings: true,     // return DATETIME as strings not JS Date objects
});

export async function query(sql, params) {
  const [results] = await pool.execute(sql, params);
  return results;
}

export default pool;
