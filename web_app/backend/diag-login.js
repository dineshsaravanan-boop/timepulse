const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: './.env' });

async function run() {
  const config = {
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  };
  console.log('Connecting with config:', { ...config, password: '***' });
  
  try {
    const db = await mysql.createConnection(config);
    const email = 'admin@example.com';
    const password = 'password123';
    
    console.log('Querying for:', email);
    const [rows] = await db.query('SELECT * FROM time_users WHERE email = ?', [email]);
    
    if (rows.length === 0) {
      console.log('USER NOT FOUND');
    } else {
      const user = rows[0];
      console.log('User found. Hash length:', user.password_hash?.length);
      console.log('Hash start:', user.password_hash?.substring(0, 10));
      
      const isValid = await bcrypt.compare(password, user.password_hash);
      console.log('Bcrypt.compare result:', isValid);
      
      const manualHash = await bcrypt.hash(password, 10);
      console.log('Generated new hash for password123:', manualHash);
      const isManualValid = await bcrypt.compare(password, manualHash);
      console.log('Sanity check (password, manualHash):', isManualValid);
    }
    await db.end();
  } catch (err) {
    console.error('Error:', err);
  }
}

run();
