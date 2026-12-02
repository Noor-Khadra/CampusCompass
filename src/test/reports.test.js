// Report validation, freshness and expiry (spec #5, #7, #14) — Person 2
// Run:  npm test      (resets the database from schema.sql + seed.sql first)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, client } = require('./helpers');
const { estimateStatus } = require('../services/status');

let app;
let lina, karim, guest;

before(async () => {
  app = await startApp();
  [lina, karim, guest] = [client(app.base), client(app.base), client(app.base)];
  await lina.login('lina@mail.aub.edu', 'Student@278');
  await karim.login('karim@mail.aub.edu', 'Student@278');
});

after(() => app.stop());

test('unauthorized posting: a visitor cannot submit a report', async () => {
  const res = await guest.post('/api/resources/9/reports', { conditionId: 8 });
  assert.equal(res.status, 401);
});

test('invalid condition: a cafeteria condition is rejected on a printer', async () => {
  const res = await lina.post('/api/resources/9/reports', { conditionId: 14 }); // Long wait → printer
  assert.equal(res.status, 400);
  assert.match(res.data.error, /not valid/);
});

test('a valid report is stored, a duplicate within 10 minutes is rejected', async () => {
  const first = await karim.post('/api/resources/11/reports', { conditionId: 8, comment: '  Working again  ' });
  assert.equal(first.status, 201);
  const second = await karim.post('/api/resources/11/reports', { conditionId: 11 });
  assert.equal(second.status, 429);
  assert.match(second.data.error, /wait/i);
  // a different user may still report the same resource
  const other = await lina.post('/api/resources/11/reports', { conditionId: 8 });
  assert.equal(other.status, 201); // Lina's seeded report on #11 is 35 min old → allowed
});

test('freshness: a 5-minute "Quiet" outweighs an 80-minute "Crowded"', async () => {
  const res = await guest.get('/api/resources/1');
  assert.equal(res.data.status.label, 'Quiet');
  assert.equal(res.data.status.level, 'favorable');
  // same rule as a pure function, no votes involved
  const s = estimateStatus([
    { condition_code: 'quiet', condition_label: 'Quiet', condition_score: 1, age_minutes: 5, confirms: 0, disputes: 0 },
    { condition_code: 'crowded', condition_label: 'Crowded', condition_score: 0.25, age_minutes: 80, confirms: 0, disputes: 0 },
  ]);
  assert.equal(s.label, 'Quiet');
});

test('report expiration: a 125-minute report stays in history but the status is Unknown', async () => {
  const res = await guest.get('/api/resources/5/reports');
  assert.equal(res.data.status.label, 'Unknown');
  assert.equal(res.data.active.length, 0);
  assert.ok(res.data.history.some(r => r.ageMinutes >= 120 && r.active === false));
});

test('expired reports are excluded from the current score after 121 minutes', async () => {
  const [result] = await app.db.query(
    `INSERT INTO reports (user_id, resource_id, category_id, condition_id, created_at)
     VALUES (5, 3, 1, 1, NOW() - INTERVAL 121 MINUTE)`);
  const res = await guest.get('/api/resources/3/reports');
  assert.equal(res.data.status.label, 'Unknown');
  assert.ok(res.data.history.some(r => r.id === result.insertId && !r.active));
});

test('resources with no reports show Unknown, and Unknown is never favorable', async () => {
  const res = await guest.get('/api/resources?category=computer_lab');
  const nicelyLab = res.data.find(r => r.id === 7);
  assert.equal(nicelyLab.status.label, 'Unknown');
  assert.equal(nicelyLab.status.level, 'unknown');
});

test('comments are stored as plain text (rendered with textContent)', async () => {
  const res = await lina.post('/api/resources/15/reports', {
    conditionId: 12, comment: '<img src=x onerror=alert(1)>',
  });
  assert.equal(res.status, 201);
  const list = await guest.get('/api/resources/15/reports');
  assert.equal(list.data.active[0].comment, '<img src=x onerror=alert(1)>');
});

test('a comment longer than 500 characters is rejected', async () => {
  const res = await karim.post('/api/resources/16/reports', { conditionId: 12, comment: 'x'.repeat(501) });
  assert.equal(res.status, 400);
});

test('a missing or malformed condition is rejected', async () => {
  assert.equal((await karim.post('/api/resources/16/reports', {})).status, 400);
  assert.equal((await karim.post('/api/resources/16/reports', { conditionId: 'abc' })).status, 400);
});

test('a deactivated resource does not accept reports', async () => {
  const res = await karim.post('/api/resources/12/reports', { conditionId: 8 }); // West Hall Printer
  assert.equal(res.status, 404);
});
