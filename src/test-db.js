require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const db = require('./db');

console.log('Connecting as', process.env.DB_USER, 'to', process.env.DB_NAME, 'on', process.env.DB_HOST);

db.query('SELECT 1')
  .then(() => { console.log('DB OK'); process.exit(0); })
  .catch(err => { console.error('DB FAILED:', err.code, '-', err.message); process.exit(1); });

  