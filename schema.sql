CREATE DATABASE IF NOT EXISTS timepulse;
USE timepulse;

-- Users table
CREATE TABLE IF NOT EXISTS time_users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NULL,
    role ENUM('admin', 'employee') DEFAULT 'employee',
    department VARCHAR(100),
    working_role VARCHAR(100) DEFAULT NULL,
    daily_goal_ms BIGINT DEFAULT 28800000, -- 8 hours in ms
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Projects table
CREATE TABLE IF NOT EXISTS time_projects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User Projects mapping
CREATE TABLE IF NOT EXISTS time_user_projects (
    user_id INT,
    project_id INT,
    PRIMARY KEY (user_id, project_id),
    FOREIGN KEY (user_id) REFERENCES time_users(id) ON DELETE CASCADE,
    FOREIGN KEY (project_id) REFERENCES time_projects(id) ON DELETE CASCADE
);

-- Sessions table
CREATE TABLE IF NOT EXISTS time_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    project_id INT,
    clock_in DATETIME NOT NULL,
    clock_out DATETIME,
    work_date DATE NOT NULL,
    FOREIGN KEY (user_id) REFERENCES time_users(id) ON DELETE CASCADE,
    FOREIGN KEY (project_id) REFERENCES time_projects(id) ON DELETE SET NULL
);

-- Time Logs table
CREATE TABLE IF NOT EXISTS time_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    type ENUM('Work', 'Lunch', 'Break', 'Meeting', 'Others', 'Idle') DEFAULT 'Work',
    start_time DATETIME NOT NULL,
    end_time DATETIME,
    duration_ms BIGINT DEFAULT 0,
    FOREIGN KEY (session_id) REFERENCES time_sessions(id) ON DELETE CASCADE
);

-- Seed Sample Data
INSERT IGNORE INTO time_users (name, email, password, role, department, daily_goal_ms) 
VALUES ('Admin', 'admin@example.com', '$2b$10$NmB8gizn1ibnKJB.qADK7uSOm0cQ1RABja/mDUs8nJfFCNyC1vJYu', 'admin', 'Management', 28800000);

INSERT IGNORE INTO time_users (name, email, password, role, department, daily_goal_ms) 
VALUES ('Priya', 'priya@example.com', '$2b$10$WbNFAEfNM9R8FrSkZHACD.YqDTga.qe1f/60xhF/pRwm2GoVq68lm', 'employee', 'Engineering', 28800000);

INSERT IGNORE INTO time_projects (name, description) VALUES ('Engineering', 'Core engineering projects');
INSERT IGNORE INTO time_user_projects (user_id, project_id) VALUES (1, 1);

-- Project Logs table
CREATE TABLE IF NOT EXISTS time_project_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT,
    user_id INT NOT NULL,
    project_id INT NOT NULL,
    log_date DATE NOT NULL,
    hours DECIMAL(5,2) NOT NULL,
    task_name VARCHAR(255),
    description TEXT,
    is_billable TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES time_sessions(id) ON DELETE SET NULL,
    FOREIGN KEY (user_id) REFERENCES time_users(id) ON DELETE CASCADE,
    FOREIGN KEY (project_id) REFERENCES time_projects(id) ON DELETE CASCADE
);

-- Timesheets table
CREATE TABLE IF NOT EXISTS time_timesheets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    week_start DATE NOT NULL,
    total_seconds INT NOT NULL DEFAULT 0,
    status ENUM('draft', 'submitted', 'approved', 'rejected') DEFAULT 'draft',
    submitted_at DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY user_week (user_id, week_start),
    FOREIGN KEY (user_id) REFERENCES time_users(id) ON DELETE CASCADE
);

-- Migrations for existing databases
/* IGNORE */ ALTER TABLE time_sessions CHANGE start_time clock_in DATETIME NOT NULL;
/* IGNORE */ ALTER TABLE time_sessions CHANGE end_time clock_out DATETIME;
/* IGNORE */ ALTER TABLE time_sessions CHANGE date work_date DATE NOT NULL;
