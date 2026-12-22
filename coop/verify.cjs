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
// Check the actual image buffer, including a hole through the front face and
// a rear object visible through that hole. Repeat from the opposite direction.
const raster=require('./raster'),section=require('./section');
function frameAt(scene,x=[1,0,0],y=[0,1,0],eye=[0,0,1],zoom=1){
 const w=220,h=220,pixels=new Uint32Array(w*h),depth=new Float32Array(w*h);
 raster.paint(scene,{w,h,pixels,depth},x,y,eye,zoom,0,0);
 return {pixels,depth,at:(a,b)=>depth[b*w+a],count:pixels.reduce((n,c)=>n+!!c,0)};
}
const solids=[];
for(const side of [1,-1]){
 surface([notched,diamond,slot],(a,b,c)=>solids.push([[...a,side],[...b,side],[...c,side],[0,0,side],[38,50,80]]));
}
const cut=raster.prepare(solids);
for(const sign of [1,-1]){
 const mask=frameAt(cut,[sign,0,0],[0,1,0],[0,0,sign]);
 assert.equal(mask.at(110,110),-Infinity);assert.equal(mask.at(110,25),-Infinity);
 assert.equal(mask.at(110-70*sign,110),-Infinity);assert.equal(mask.at(110+70*sign,110),1);
 assert(Math.abs(mask.count/200.2**2-.85)<.012);
}
const back=[];
surface([square(5,5,5)],(a,b,c)=>back.push([[...a,-3],[...b,-3],[...c,-3],[0,0,1],[100,150,180]]));
for(const tris of [[...solids,...back],[...back,...solids]]){
 const mask=frameAt(raster.prepare(tris));assert.equal(mask.at(110,110),-3);assert.equal(mask.at(180,110),1);
}
for(const e of examples){
 const x=run(e),scene=raster.prepare(mesh(x,x.candidates[0],{floor:1.6,seatHeight:3,wallHeight:8,pinHeight:2.6},'split',true));
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12,cs=Math.cos(a),sn=Math.sin(a);
  const v=frameAt(scene,[1,0,0],[0,cs,sn],[0,-sn,cs]);assert(v.count>1000);
  assert(!v.depth.some(Number.isNaN));
 }
 const tol=x.s.rules.STOP_TOL;
 for(const plan of [x.baseline,...x.candidates]){
  const l=plan.r.limit;
  for(const g of l.groups){
   const hi=section.ranges(l,g.from,tol).find(q=>q.stop===g.stop);
   const lo=section.ranges(l,g.to,tol).find(q=>q.stop===g.stop);
   assert.equal(hi.high,g.high);assert.equal(lo.low,g.low);assert.equal(hi.ok&&lo.ok,g.ok);
  }
  assert.equal(section.ranges(l,1.6,tol).length,l.groups.length);
  assert.deepEqual(section.ranges(l,999,tol),[]);
 }
}
assert.deepEqual(section.ranges({ok:null,groups:[]},1.6,.05),[]);
console.log('OK: flipped notch and holes, occlusion, 48 rotation frames, thickness limits and both sides of split');

// Slow-device fallback is deterministic with a synthetic clock. A single slow
// frame is ignored, and the idle frame always restores full sampling density.
const vm=require('node:vm');
let now=0;
const sim={module:{exports:{}},window:{devicePixelRatio:1},performance:{now:()=>now}};
vm.runInNewContext(require('node:fs').readFileSync(require('node:path').join(__dirname,'raster.js'),'utf8'),sim);
const tiny={clientWidth:110,clientHeight:110},widths=[];
const runFrame=sim.module.exports.renderer(tiny,{
 createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
 putImageData:()=>{widths.push(tiny.width);now+=13}
});
for(const moving of [true,true,true,true,false])runFrame(cut,moving,[1,0,0],[0,1,0],[0,0,1],1,0,0);
assert.deepEqual(widths,[220,220,110,110,220]);
console.log('OK: slow-device adaptation and final full-resolution frame');
