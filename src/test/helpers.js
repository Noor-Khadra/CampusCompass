// Shared test harness — Person 2
// startApp(): resets the database (schema.sql + seed.sql), starts the
// Express app on a random port and returns { base, db, stop }.
// client(base): a tiny cookie-aware HTTP client, one per test user.
const { main: resetDb } = require('../scripts/reset-db');

async function startApp() {
  await resetDb();
  const app = require('../server');
  const db = require('../db');
  const server = await new Promise(resolve => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    db,
    async stop() {
      server.close();
      await db.end();
      setTimeout(() => process.exit(0), 100); // also closes the session store's pool
    },
  };
}

function client(base) {
  let cookie = '';
  async function request(method, url, body, { form = false } = {}) {
    const headers = { Accept: 'application/json' };
    if (cookie) headers.Cookie = cookie;
    let payload;
    if (body !== undefined) {
      headers['Content-Type'] = form ? 'application/x-www-form-urlencoded' : 'application/json';
      payload = form ? new URLSearchParams(body).toString() : JSON.stringify(body);
    }
    const res = await fetch(base + url, { method, headers, body: payload, redirect: 'manual' });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : await res.text();
    return { status: res.status, data, location: res.headers.get('location') };
  }
  return {
    get: url => request('GET', url),
    post: (url, body) => request('POST', url, body),
    put: (url, body) => request('PUT', url, body),
    patch: (url, body) => request('PATCH', url, body),
    del: url => request('DELETE', url),
    login: (email, password) => request('POST', '/auth/login', { email, password }, { form: true }),
  };
}

module.exports = { startApp, client };
