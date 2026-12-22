'use strict';
const assert = require('node:assert/strict');
const {examples,run,ref,sha} = require('./fixtures.cjs');
const D = require('../case-dxf');
const P = require('./engine');
let presets=0, checked=0, historic=0;
for (const e of examples) {
  const fan = e.id==='fan', tightened = fan ? 1.8 : 1.5;
  const cases = [[0,fan?.15:.1,0,2],[.2,.18,1,2],[.2,.18,tightened,1],[fan?.55:.4,.18,1,0]];
  for (const [inset,net,wall,n] of cases) {
    const x=run(e,inset,net,wall);
    assert.deepEqual(x.candidates.filter(q=>q.pass).map(q=>q.id),['area','gap'].slice(0,n));
    assert.equal(x.previous.length,fan ? 0 : 7);
    if(!inset) for (const p of x.previous) {
      assert.equal(p.pass,true);assert.equal(sha(p.dxf),ref.rows.find(q=>q.id===p.id).dxfSHA256);historic++;
    }
    if (inset) assert(!x.previous.some(p=>p.pass));
    if (!n) assert(x.issues.every(s=>s.includes('直边')) && x.issues.length===2);
    if (n===1) assert(x.issues.some(s=>s.includes('最薄')));
    for(const c of x.candidates) {
      const copy=x.reread(c.dxf);assert.deepEqual(copy.r,c.r);assert.deepEqual(copy.proposal,c.proposal);
      const bad=D.read(c.dxf);bad.rules.STOP_TOL+=.01;assert.throws(()=>x.reread(D.write(bad)),/回读不符/);
      checked++;
    }
    presets++;
  }
  const a=run(e),strict=run(e,.2,.18,tightened);
  const [area,gap]=a.candidates;
  assert.equal(strict.reread(gap.dxf).pass,false);
  assert.equal(strict.reread(area.dxf).pass,true);
  assert.throws(()=>a.proposal('{"ok":true}'));
  assert.equal(a.proposal(JSON.stringify({...area.proposal,limit:[1.75,1.6,2.2]})).r.limit.ok,false);
  assert.equal(a.points.length,fan?1:3);
  if(fan) assert.deepEqual(a.points.map(q=>[q.ref,q.x,q.y]),[['RV1',35.6,33.05]]);
  assert.equal(area.proposal.relief,fan?.204:.2);
  assert.deepEqual(area.proposal.limit,fan?[1.77,1.6,1.85]:[1.75,1.6,1.85]);
  assert.deepEqual([area.area,gap.area],fan?[44.49,44.09]:[44.75,44.35]);
  assert.throws(()=>P.limit(1.6,{...a.s.rules,GAP_MAX:.12}),/限位/);
}
assert.equal(historic,7);assert.equal(presets,8);assert.equal(checked,10);
console.log('OK',{presets,checked,historic});
