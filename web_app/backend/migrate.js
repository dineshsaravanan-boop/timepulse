const db = require('./db');

async function migrate() {
  console.log('🚀 Starting migration for TimePulse compatibility...');

  const statements = [
    // Roles table
    `CREATE TABLE IF NOT EXISTS roles (
      id INT PRIMARY KEY AUTO_INCREMENT,
      name VARCHAR(50) UNIQUE NOT NULL
    )`,
    `INSERT IGNORE INTO roles (id, name) VALUES (1, 'super_admin'), (2, 'admin'), (3, 'manager'), (4, 'employee')`,

    // Departments table
    `CREATE TABLE IF NOT EXISTS departments (
      id INT PRIMARY KEY AUTO_INCREMENT,
      name VARCHAR(100) UNIQUE NOT NULL
    )`,
    `INSERT IGNORE INTO departments (name) VALUES ('Engineering'), ('Design'), ('Management'), ('Operations')`,

    // Update time_users
    `ALTER TABLE time_users ADD COLUMN phone VARCHAR(20) AFTER email`,
    `ALTER TABLE time_users ADD COLUMN avatar VARCHAR(10) AFTER phone`,
    `ALTER TABLE time_users ADD COLUMN role_id INT DEFAULT 4 AFTER avatar`,
    `ALTER TABLE time_users ADD COLUMN department_id INT AFTER role_id`,
    `ALTER TABLE time_users ADD COLUMN working_role VARCHAR(100) AFTER department_id`,
    `ALTER TABLE time_users ADD COLUMN manager_id INT AFTER working_role`,
    `ALTER TABLE time_users ADD COLUMN is_active TINYINT(1) DEFAULT 1 AFTER manager_id`,
    `ALTER TABLE time_users ADD COLUMN join_date DATE AFTER is_active`,
    `ALTER TABLE time_users ADD COLUMN must_change_password TINYINT(1) DEFAULT 0 AFTER join_date`,
    `ALTER TABLE time_users MODIFY COLUMN password VARCHAR(255) NULL`,
    `ALTER TABLE time_users ADD COLUMN password_hash VARCHAR(255) AFTER password`,

    // Sync roles
    `UPDATE time_users SET role_id = 2 WHERE role = 'admin' AND (role_id IS NULL OR role_id = 4)`,
    `UPDATE time_users SET role_id = 4 WHERE role = 'employee' AND (role_id IS NULL OR role_id = 4)`,
    `UPDATE time_users SET password_hash = password WHERE password_hash IS NULL OR password_hash = ''`,

    // Projects table updates
    `ALTER TABLE time_projects ADD COLUMN code VARCHAR(20) AFTER id`,
    `ALTER TABLE time_projects ADD COLUMN color VARCHAR(20) DEFAULT '#3b9eff' AFTER name`,
    `ALTER TABLE time_projects ADD COLUMN client_name VARCHAR(100) AFTER color`,
    `ALTER TABLE time_projects ADD COLUMN status ENUM('active', 'on_hold', 'completed', 'cancelled') DEFAULT 'active' AFTER description`,
    `ALTER TABLE time_projects ADD COLUMN priority ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium' AFTER status`,
    `ALTER TABLE time_projects ADD COLUMN budget_hours INT AFTER priority`,
    `ALTER TABLE time_projects ADD COLUMN start_date DATE AFTER budget_hours`,
    `ALTER TABLE time_projects ADD COLUMN end_date DATE AFTER start_date`,

    // Sessions table updates (time_sessions)
    `ALTER TABLE time_sessions ADD COLUMN ip_address VARCHAR(45) AFTER user_id`,
    `ALTER TABLE time_sessions ADD COLUMN status ENUM('active', 'completed') DEFAULT 'active' AFTER clock_out`,
    `ALTER TABLE time_sessions ADD COLUMN total_seconds INT DEFAULT 0 AFTER status`,
    `ALTER TABLE time_sessions ADD COLUMN idle_seconds INT DEFAULT 0 AFTER total_seconds`,
    `ALTER TABLE time_sessions ADD COLUMN notes TEXT AFTER idle_seconds`,
    `ALTER TABLE time_sessions ADD COLUMN last_heartbeat DATETIME AFTER notes`,
    `ALTER TABLE time_sessions ADD COLUMN heartbeat_status VARCHAR(50) AFTER last_heartbeat`,
    `ALTER TABLE time_sessions ADD COLUMN heartbeat_idle_seconds INT DEFAULT 0 AFTER heartbeat_status`,
    
    // Rename columns if they still use old names (using IF EXISTS equivalent logic)
    // Add columns to existing idle_events if they don't exist
    `ALTER TABLE idle_events ADD COLUMN exception_status ENUM('none', 'pending', 'approved', 'rejected') DEFAULT 'none'`,
    `ALTER TABLE idle_events ADD COLUMN exception_reason TEXT`,
    `ALTER TABLE idle_events ADD COLUMN exception_at DATETIME`,
    `ALTER TABLE idle_events ADD COLUMN processed BOOLEAN DEFAULT FALSE`,
  ];

  for (const sql of statements) {
    try {
      await db.pool.query(sql);
      // console.log('✅ Executed:', sql.substring(0, 50) + '...');
    } catch (err) {
      if (!err.message.includes('Duplicate column name') && !err.message.includes('Duplicate key name')) {
        console.warn('⚠️ Warning:', err.message, 'for statement:', sql.substring(0, 50));
      }
    }
  }

  // Handle column renames separately to avoid errors
  const renames = [
    ['time_sessions', 'start_time', 'clock_in', 'DATETIME'],
    ['time_sessions', 'end_time', 'clock_out', 'DATETIME'],
    ['time_sessions', 'date', 'work_date', 'DATE']
  ];

  for (const [table, oldCol, newCol, type] of renames) {
    try {
      await db.pool.query(`ALTER TABLE ${table} CHANGE COLUMN ${oldCol} ${newCol} ${type}`);
    } catch (_) {} 
  }

  // Create new tables
  const newTables = [
    `CREATE TABLE IF NOT EXISTS idle_events (
      id INT PRIMARY KEY AUTO_INCREMENT,
      session_id INT,
      user_id INT,
      idle_start DATETIME,
      idle_end DATETIME,
      idle_seconds INT,
      action VARCHAR(50),
      type VARCHAR(50),
      reason TEXT,
      exception_status ENUM('none', 'pending', 'approved', 'rejected') DEFAULT 'none',
      exception_reason TEXT,
      exception_at DATETIME,
      processed BOOLEAN DEFAULT FALSE,
      FOREIGN KEY (session_id) REFERENCES time_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES time_users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS project_time_logs (
      id INT PRIMARY KEY AUTO_INCREMENT,
      project_id INT,
      user_id INT,
      log_date DATE,
      hours DECIMAL(10,2),
      description TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES time_projects(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES time_users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS timesheets (
      id INT PRIMARY KEY AUTO_INCREMENT,
      user_id INT,
      week_start DATE,
      week_end DATE,
      total_seconds INT DEFAULT 0,
      status ENUM('draft', 'submitted', 'approved', 'rejected') DEFAULT 'draft',
      review_note TEXT,
      submitted_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES time_users(id) ON DELETE CASCADE
    )`
  ];

  for (const sql of newTables) {
    try {
      await db.pool.query(sql);
    } catch (err) {
       console.error('❌ Table creation failed:', err.message);
    }
  }

  console.log('✅ Migration attempt completed.');
  await db.pool.end();
}

migrate();
