// Rebuild the database from db/schema.sql + db/seed.sql — Person 3
// Usage:  npm run db:reset
// Works without the mysql command-line client (handy on hosted databases)
// and understands the DELIMITER blocks used for the triggers.
// WARNING: drops and recreates the database named in schema.sql.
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

async function run(conn, file) {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'db', file), 'utf8');
  for (const stmt of splitSql(sql)) await conn.query(stmt);
  console.log(`✓ ${file}`);
}

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });
  try {
    await run(conn, 'schema.sql');
    await run(conn, 'seed.sql');
    console.log('Database ready.');
  } finally {
    await conn.end();
  }
}

if (require.main === module) {
  main().catch(err => { console.error('Reset failed:', err.message); process.exit(1); });
}

module.exports = { splitSql, main };
