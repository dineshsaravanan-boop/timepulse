import mysql from 'mysql2/promise';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

async function initDB() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 5000,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'syntax@12'
  });

  console.log('Dropping existing database...');
  await connection.query('DROP DATABASE IF EXISTS timepulse');
  
  const schema = fs.readFileSync('schema.sql', 'utf8');
  const commands = schema.split(';').filter(cmd => cmd.trim());

  for (let cmd of commands) {
    try {
      await connection.query(cmd);
    } catch (err) {
      if (!cmd.includes('IGNORE')) {
        console.error('Error executing query:', cmd, err.message);
      }
    }
  }

  console.log('Database initialized successfully');
  await connection.end();
}

initDB().catch(console.error);
