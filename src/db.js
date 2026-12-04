const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });
const mysql = require('mysql2/promise');

// One shared connection pool for the whole app.
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  timezone: 'Z',          // JS Dates are read/written as UTC
  // free hosted databases allow only a few connections: set DB_CONNECTION_LIMIT=3 there
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  // some hosts require TLS: set DB_SSL=true
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
});

// Every connection runs in UTC so NOW(), the 10-minute cooldown and the
// 120-minute expiry window agree with the stored TIMESTAMPs, whatever the
// MySQL server's own time zone is.
pool.pool.on('connection', conn => {
  conn.query("SET time_zone = '+00:00'");
});

module.exports = pool;
