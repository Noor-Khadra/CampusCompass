// Acceptance cases from spec #14 — Person 3 (final testing)
// Accounts, roles, voting, recommendations, dashboard, trends, admin.
// The report/expiry cases are in reports.test.js (Person 2).
// Run:  npm test      (resets the database from schema.sql + seed.sql first)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, client } = require('./helpers');

let app;
let lina, karim, admin, guest;

before(async () => {
  app = await startApp();
  [lina, karim, admin, guest] = [client(app.base), client(app.base), client(app.base), client(app.base)];
  await lina.login('lina@mail.aub.edu', 'Student@278');
  await karim.login('karim@mail.aub.edu', 'Student@278');
  await admin.login('admin@campuscompass.test', 'Admin@278');
});

after(() => app.stop());

test('invalid login is rejected with a message', async () => {
  const res = await guest.login('lina@mail.aub.edu', 'wrong-password');
  assert.equal(res.status, 302);
  assert.match(res.location, /login\.html\?error=Invalid/);
  const me = await guest.get('/auth/me');
  assert.equal(me.data.loggedIn, false);
});

test('valid login creates a session with the right role', async () => {
  assert.equal((await lina.get('/auth/me')).data.role, 'user');
  assert.equal((await admin.get('/auth/me')).data.role, 'admin');
});

test('unauthorized posting: a regular user cannot add a resource', async () => {
  const res = await lina.post('/api/resources', {
    name: 'Hack', categoryId: 1, buildingId: 1, description: 'x',
  });
  assert.equal(res.status, 403);
});

test('self-voting is rejected', async () => {
  // report 1 belongs to Lina
  const res = await lina.put('/api/reports/1/vote', { vote: 'confirm' });
  assert.equal(res.status, 403);
});

test('vote change: Confirm → Dispute updates the totals immediately', async () => {
  // report 4 (Omar, Jafet printer) starts with 1 confirm (Lina)
  const a = await karim.put('/api/reports/4/vote', { vote: 'confirm' });
  assert.deepEqual([a.data.confirms, a.data.disputes, a.data.myVote], [2, 0, 'confirm']);
  const b = await karim.put('/api/reports/4/vote', { vote: 'dispute' });
  assert.deepEqual([b.data.confirms, b.data.disputes, b.data.myVote], [1, 1, 'dispute']);
  const c = await karim.del('/api/reports/4/vote');
  assert.deepEqual([c.data.confirms, c.data.disputes, c.data.myVote], [1, 0, null]);
});

test('directory: search by name + category filter', async () => {
  const res = await guest.get('/api/resources?q=reading&category=study_area');
  assert.deepEqual(res.data.map(r => r.name), ['Main Reading Hall']);
  const inactive = await guest.get('/api/resources?q=West%20Hall%20Printer');
  assert.equal(inactive.data.length, 0); // deactivated resource is hidden
});

test('recommendations: quiet study areas, ranked and explained, Unknown not favorable', async () => {
  const res = await guest.get('/api/recommendations?category=study_area&building=any&condition=quiet');
  assert.equal(res.status, 200);
  const results = res.data.results;
  assert.equal(results[0].name, 'Main Reading Hall');
  assert.equal(results[0].recommendation.match, 'recommended');
  assert.ok(results[0].recommendation.explanation.length >= 4);
  const unknown = results.filter(r => r.status.level === 'unknown');
  assert.ok(unknown.length > 0);
  for (const r of unknown) {
    assert.equal(r.recommendation.score, null);
    assert.notEqual(r.recommendation.match, 'recommended');
  }
  // scores are in descending order among scored results
  const scores = results.map(r => r.recommendation.score).filter(s => s !== null);
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
});

test('recommendations reject a preference from another category', async () => {
  const res = await guest.get('/api/recommendations?category=printer&condition=quiet');
  assert.equal(res.status, 400);
});

test('dashboard: a new report changes the summary', async () => {
  const before = (await guest.get('/api/dashboard')).data;
  const res = await lina.post('/api/resources/7/reports', { conditionId: 5 }); // Nicely lab: Many seats free
  assert.equal(res.status, 201);
  const afterData = (await guest.get('/api/dashboard')).data;
  assert.equal(afterData.activeReports, before.activeReports + 1);
  assert.equal(afterData.recentlyReportedResources, before.recentlyReportedResources + 1);
  assert.equal(afterData.conditions.unknown, before.conditions.unknown - 1);
});

test('trends: history includes past days for the trend graphs', async () => {
  const res = await guest.get('/api/dashboard/trends?days=7&category=cafeteria&tzOffset=-120');
  assert.equal(res.status, 200);
  assert.ok(res.data.daily.length >= 7);
  assert.ok(res.data.hourly.length >= 5);
});

test('admin: add, edit and deactivate a resource; moderate a report', async () => {
  const created = await admin.post('/api/resources', {
    name: 'Test Lounge', categoryId: 1, buildingId: 2, description: 'Temporary test space', capacity: 12, featureIds: [1],
  });
  assert.equal(created.status, 201);
  const id = created.data.id;
  const edited = await admin.put(`/api/resources/${id}`, {
    name: 'Test Lounge 2', categoryId: 1, buildingId: 2, description: 'Edited', capacity: 10, featureIds: [1, 2],
  });
  assert.equal(edited.status, 200);
  const off = await admin.patch(`/api/resources/${id}/active`, { isActive: false });
  assert.equal(off.status, 200);
  assert.equal((await guest.get(`/api/resources/${id}`)).status, 404);

  const hidden = await admin.patch('/api/admin/reports/6', { action: 'hide', reason: 'Script in comment' });
  assert.equal(hidden.data.status, 'hidden');
  const history = await guest.get('/api/resources/13/reports');
  assert.ok(!history.data.history.some(r => r.id === 6));
  assert.equal((await lina.get('/api/admin/reports')).status, 403);
});

