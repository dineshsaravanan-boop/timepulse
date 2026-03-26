import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
dotenv.config();

const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

const hash = bcrypt.hashSync('password123', 10);
console.log('Generated hash:', hash);
await conn.execute("UPDATE time_users SET password=? WHERE email='priya@example.com'", [hash]);
console.log('Password updated successfully!');
await conn.end();
