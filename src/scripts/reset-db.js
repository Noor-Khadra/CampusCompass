// Rebuild the database from db/schema.sql + db/seed.sql — Person 2
// Usage:  npm run db:reset
// Works without the mysql command-line client (handy on hosted databases)
// and understands the DELIMITER blocks used for the triggers.
//
// Two modes:
//   - normal (DB_NAME=campus_compass): drops and recreates the database.
//   - in place (any other DB_NAME, or DB_RESET_IN_PLACE=1): for hosted
//     databases where you get one existing database and can't create new
//     ones. Empties that database and rebuilds the tables inside it.
// WARNING: both modes delete all existing data in that database.
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const mysql = require('mysql2/promise');

function splitSql(text) {
  const statements = [];
  let delimiter = ';';
  let buffer = '';
  for (const line of text.split(/\r?\n/)) {
    const d = line.match(/^\s*DELIMITER\s+(\S+)\s*$/i);
    if (d) { delimiter = d[1]; continue; }
    if (!buffer && /^\s*(--.*)?$/.test(line)) continue; // skip comments/blank lines between statements
    // drop a trailing "-- comment" so "...);   -- note" still ends the statement
    buffer += line.replace(/\s+--\s.*$/, '') + '\n';
    if (buffer.trimEnd().endsWith(delimiter)) {
      const stmt = buffer.trimEnd().slice(0, -delimiter.length).trim();
      if (stmt) statements.push(stmt);
      buffer = '';
    }
  }
  if (buffer.trim()) statements.push(buffer.trim());
  return statements;
}

const DB_LEVEL = /^(DROP|CREATE)\s+DATABASE\b|^USE\s/i;

async function run(conn, file, inPlace) {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'db', file), 'utf8');
  for (const stmt of splitSql(sql)) {
    if (inPlace && DB_LEVEL.test(stmt)) continue; // we're already inside the right database
    try {
      await conn.query(stmt);
    } catch (err) {
      // Some hosted MySQL users may not create triggers (binary logging +
      // no SUPER privilege). The API enforces the same rules in code, so the
      // app still works; the triggers are only a second line of defence.
      if (/^CREATE\s+TRIGGER/i.test(stmt) && ['ER_BINLOG_CREATE_ROUTINE_NEED_SUPER', 'ER_SPECIFIC_ACCESS_DENIED_ERROR', 'ER_TABLEACCESS_DENIED_ERROR'].includes(err.code)) {
        console.warn(`! skipped a trigger (${err.code}); the API still enforces this rule`);
        continue;
      }
      throw err;
    }
  }
  console.log(`✓ ${file}`);
}

// Drop every view and table in the current database (in-place mode).
async function emptyDatabase(conn) {
  const [rows] = await conn.query(
    `SELECT table_name AS name, table_type AS type FROM information_schema.tables
     WHERE table_schema = DATABASE()`);
  await conn.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const r of rows.filter(r => r.type === 'VIEW')) await conn.query('DROP VIEW IF EXISTS ??', [r.name]);
  for (const r of rows.filter(r => r.type !== 'VIEW')) await conn.query('DROP TABLE IF EXISTS ??', [r.name]);
  await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  console.log(`✓ emptied database ${process.env.DB_NAME} (${rows.length} objects)`);
}

async function main() {
  const inPlace = process.env.DB_RESET_IN_PLACE === '1' ||
    (process.env.DB_NAME && process.env.DB_NAME !== 'campus_compass');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: inPlace ? process.env.DB_NAME : undefined,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  });
  try {
    if (inPlace) await emptyDatabase(conn);
    await run(conn, 'schema.sql', inPlace);
    await run(conn, 'seed.sql', inPlace);
    console.log('Database ready.');
  } finally {
    await conn.end();
  }
}

if (require.main === module) {
  main().catch(err => { console.error('Reset failed:', err.message); process.exit(1); });
}

module.exports = { splitSql, main };
