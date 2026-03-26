require('dotenv').config();
const mysql = require('mysql2/promise');

const dbConfig = {
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 5000,
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME     || 'timepulse',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+05:30',
  dateStrings: true,
};

const pool = mysql.createPool(dbConfig);

const query = async (sql, params) => {
  console.log('SQL EXEC:', sql.trim().replace(/\s+/g, ' '));
  if (params && params.length > 0) console.log('SQL PARAMS:', JSON.stringify(params));
  try {
    return await pool.query(sql, params);
  } catch (err) {
    console.error('SQL ERROR:', err.message);
    throw err;
  }
};

module.exports = {
  pool,
  query,
  execute: (...args) => pool.execute(...args),
  end: () => pool.end(),
};
