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

console.log('Running migration...');

// 1. Add new columns to time_sessions
await conn.execute(`ALTER TABLE time_sessions 
  ADD COLUMN IF NOT EXISTS idle_seconds INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_seconds INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS notes TEXT
`).catch(e => console.log('time_sessions columns may already exist:', e.message));

// 2. Create time_project_logs table
await conn.execute(`CREATE TABLE IF NOT EXISTS time_project_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  session_id INT,
  user_id INT NOT NULL,
  project_id INT NOT NULL,
  log_date DATE NOT NULL,
  hours DECIMAL(5,2) NOT NULL,
  task_name VARCHAR(255),
  description TEXT,
  is_billable TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES time_users(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES time_projects(id) ON DELETE CASCADE,
  FOREIGN KEY (session_id) REFERENCES time_sessions(id) ON DELETE SET NULL
)`);
console.log('✅ time_project_logs table ready');

// 3. Create time_timesheets table
await conn.execute(`CREATE TABLE IF NOT EXISTS time_timesheets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  week_start DATE NOT NULL,
  total_seconds INT DEFAULT 0,
  status ENUM('draft','submitted','approved','rejected') DEFAULT 'submitted',
  review_note TEXT,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_week (user_id, week_start),
  FOREIGN KEY (user_id) REFERENCES time_users(id) ON DELETE CASCADE
)`);
console.log('✅ time_timesheets table ready');

console.log('Migration complete!');
await conn.end();
