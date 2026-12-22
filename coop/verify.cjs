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
const {surface,mesh}=require('./structure');
const square=(x,y,r)=>[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]];
const notched=[[0,0],[10,0],[10,10],[6,10],[6,8],[4,8],[4,10],[0,10]],diamond=[[3,5],[5,6],[7,5],[5,4]];
const slot=[[1,1],[1,8],[2,8],[2,1]];
const area=(a,b,c)=>Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2;
for(const rings of [[notched,diamond,slot],[notched,diamond.slice().reverse(),slot.slice().reverse()]]){
 let sum=0;surface(rings,(a,b,c)=>{sum+=area(a,b,c)});assert(Math.abs(sum-85)<1e-8);
}
let open=0;surface([square(0,0,5),square(0,0,4)],(a,b,c)=>{open+=area(a,b,c)});assert.equal(open,36);
for(const e of examples){
 const x=run(e),z={floor:1.6,seatHeight:3,wallHeight:8,pinHeight:2.6};
 const saved=JSON.stringify(x.candidates[0].r);
 for(const mode of ['case','join','split'])for(const wall of [true,false]){
  const tris=mesh(x,x.candidates[0],z,mode,wall);assert(tris.length>100);
  assert(tris.flat(2).every(Number.isFinite));assert.equal(tris.some(q=>q[4][0]===34),mode!=='case');
 }
 assert.equal(saved,JSON.stringify(x.candidates[0].r));
}
console.log('OK: slot, reversed diamond, notch, shell opening and 12 preview variants');
