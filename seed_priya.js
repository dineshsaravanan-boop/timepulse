import db from './src/main/db.js';

async function run() {
  try {
    const defaultHash = '$2b$10$Tf9R/O/1n.yNqUfLzJ846OnA.Z0Hj9V.gR4.W0m1w5.vFv2.5X5c.';
    await db.query("INSERT IGNORE INTO departments (id, name) VALUES (1, 'Engineering')");
    await db.query("INSERT IGNORE INTO time_projects (id, name, code, status, priority, color) VALUES (1, 'Engineering', 'ENG', 'active', 'medium', '#3b9eff')");
    await db.query("INSERT IGNORE INTO time_users (id, name, email, password, password_hash, role_id, department_id, is_active, avatar) VALUES (1, 'Priya Sharma', 'priya@example.com', 'password123', ?, 4, 1, 1, 'PS')", [defaultHash]);
    await db.query("INSERT IGNORE INTO time_user_projects (project_id, user_id) VALUES (1, 1)");
    console.log('Seeded Priya successfully');
  } catch (err) {
    console.error(err);
  }
  process.exit(0);
}
run();
