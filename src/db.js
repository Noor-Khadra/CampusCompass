const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const mysql = require('mysql2/promise');

// One shared connection pool for the whole app.
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  timezone: 'Z',          // schema stores UTC; keeps JS Dates and NOW() in agreement
  connectionLimit: 10,
});

module.exports = pool;
