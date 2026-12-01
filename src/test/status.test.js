// Unit tests for the status estimator (no database needed) — Person 2
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { estimateStatus, recencyWeight, voteWeight } = require('../services/status');

const report = (code, score, age, confirms = 0, disputes = 0) => ({
  condition_code: code, condition_label: code[0].toUpperCase() + code.slice(1),
  condition_score: score, age_minutes: age, confirms, disputes,
});

test('no active reports → Unknown, never favorable', () => {
  const s = estimateStatus([]);
  assert.equal(s.label, 'Unknown');
  assert.equal(s.level, 'unknown');
  assert.equal(s.score, null);
});

test('reports older than 120 minutes are ignored', () => {
  const s = estimateStatus([report('quiet', 1, 121)]);
  assert.equal(s.label, 'Unknown');
});

test('recency weight is linear from 1 (new) to 0 (120 min)', () => {
  assert.equal(recencyWeight(0), 1);
  assert.equal(recencyWeight(60), 0.5);
  assert.equal(recencyWeight(120), 0);
  assert.equal(recencyWeight(200), 0);
});

test('spec example: 5-min Quiet beats 80-min Crowded', () => {
  const s = estimateStatus([report('quiet', 1, 5), report('crowded', 0.25, 80)]);
  assert.equal(s.label, 'Quiet');
  assert.equal(s.level, 'favorable');
});

test('votes change how much a report counts', () => {
  assert.equal(voteWeight(0, 0), 1);
  assert.equal(voteWeight(2, 0), 3);
  assert.equal(voteWeight(0, 3), 0.25);
  // two equally old reports: the disputed one loses
  const s = estimateStatus([report('working', 1, 30, 0, 2), report('out', 0, 30, 1, 0)]);
  assert.equal(s.label, 'Out');
  assert.equal(s.level, 'unfavorable');
});

test('conflicting reports: breakdown shares add up to 1', () => {
  const s = estimateStatus([report('quiet', 1, 10), report('crowded', 0.25, 10), report('moderate', 0.6, 50)]);
  const total = s.breakdown.reduce((a, b) => a + b.share, 0);
  assert.ok(Math.abs(total - 1) < 0.01);
  assert.equal(s.activeReports, 3);
  assert.equal(s.newestAgeMinutes, 10);
});
