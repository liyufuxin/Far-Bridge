'use strict';
// Check the seven recorded JSON proposals against the original files, offline.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {verify, steps} = require('./verify-response.cjs');
const {A, b, mate, cad} = require('./cases.cjs');
const ref = require('./docs/FB20-CASE-A-r2.json');
const digest = value => createHash('sha256').update(value).digest('hex');
for (const [key, value] of Object.entries(steps)) assert.equal(ref[key], value, key);
assert.equal(digest(fs.readFileSync(path.join(__dirname, `Far-Bridge-${steps.version}.html`))), ref.workbenchSHA256);
assert.deepEqual(ref.rows.map(row => row.id), ['deepseek','glm','kimi','hy','minimax','qwen','openai']);
let passed = 0;
for (const row of ref.rows) {
  const report = verify(row.raw);
  assert.equal(report.answerSHA256, row.answerSHA256, row.id);
  assert.equal(report.passed, true, row.id);
  const {text} = mate.candidate(A, row.raw);
  assert.equal(digest(text), row.dxfSHA256, row.id);
  const again = mate.solve(b, cad.read(text)).results;
  assert.deepEqual(again, report.results, row.id);
  assert.deepEqual(Object.values(again).map(r => r.ok), [true,true,true,true]);
  assert.equal(again.xy.value, row.edge);
  assert.equal(again.rib.lines.min.value, row.line);
  assert.equal(again.rib.vias.min.value, row.via);
  assert.equal(again.seat.items[0].lift, 0);
  assert.deepEqual(again.rib.keys.map(k => k.in), [true,true,true]);
  assert.deepEqual(again.limit.groups.map(g => [g.low, g.high]), [[0.1,0.3],[0.1,0.3]]);
  assert.equal(row.checks, 4);
  passed += row.checks;
  console.log(row.id, '4/4', row.dxfSHA256.slice(0,12));
}
console.log(steps.version, steps.suite, `${passed}/28 checks, 7/7 DXF round trips`);
