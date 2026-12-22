'use strict';
const assert=require('node:assert/strict'),{examples,read,cfg,run}=require('./fixtures.cjs');
const D=require('../case-dxf'),S=require('./check'),P=require('./ports'),Draft=require('./draft'),{mesh}=require('./structure');
const {demo,shiftedFan}=require('./port-fixtures.cjs');
const test=(pcb,src,opts)=>S.run(pcb,src,opts,cfg.strategies),esp=examples[0];
for(const [i,e] of examples.entries()){
 const x=demo(e),plan=x.candidates[0],src=plan.dxf,port=x.s.port,sh=D.read(src),q=plan.r.port;
 assert.equal(port.ref,'J1');assert.equal(port.source,i?'pads':'origin');assert.equal(port.mode,'trial');assert.deepEqual(sh.port,port);
 assert.equal(plan.pass,true);assert.deepEqual([q.along,q.vertical,q.reach],[.2,.2,i?1.3125:.889]);
 assert.deepEqual(x.reread(src).r,plan.r);assert.equal(x.reread(src).pass,true);
 assert.equal(test(e.pcb,src,{inset:0,net:.18,minWall:1,ref:e.ref}).baseline.pass,true);
 for(const update of [{mode:'user'},{box:port.box.map((n,k)=>k<2?n+1:n)},{side:'T'},{w:2}]){
  const changed=D.write({...sh,port:{...port,...update}});assert.throws(()=>x.reread(changed),/回读不符/);
 }
 assert.throws(()=>x.proposal('{"port":null}'),/禁止/);
 assert.throws(()=>D.read(src.replace('HAS_PORT=1','HAS_PORT=0')),/FB_PORT/);
 assert.throws(()=>D.read(src.replace('FBP1|','FBP0|')),/版本/);
 assert.throws(()=>D.read(src.replace('FB_PORT\r\n100\r\nAcDbPolyline','FB_NOTE\r\n100\r\nAcDbPolyline')),/FB_PORT/);
 assert.throws(()=>D.read(src.replace('FB_PORT\r\n100\r\nAcDbText','FB_NOTE\r\n100\r\nAcDbText')),/FB_PORT/);
 for(const invalid of [{seat:12},{web:0},{h:-1},{gap:NaN},{depth:Infinity},{ref:'|bad'},{side:'Z'},{mode:'verified'}])assert.throws(()=>D.portTag({...port,...invalid}));
 const check=diff=>P.inspect(e.pcb,{...sh,port:{...port,...diff}});
 assert(check({depth:2}).reach<0&&!check({depth:2}).ok);assert(!check({web:2}).ok);
 assert.equal(check({source:i?'origin':'pads'}).ok,null);assert.equal(check({ref:'ZZ99'}).ok,null);
 assert.equal(check({box:[-1,1,1,2]}).cut,false);assert.equal(check({box:[20,30,1,11]}).cut,false);
 const high=check({box:port.box.map((v,k)=>k<2?v:v+.4)});assert.equal(high.vertical,-.2);assert(!high.ok);
 const noWindow=test(e.pcb,src,{inset:0,net:.18,minWall:1,ref:e.ref,port:null});assert(!noWindow.s.port&&!noWindow.s.rules.HAS_PORT);
 assert.equal(noWindow.baseline.r.port,undefined);assert.equal(noWindow.input,run(e).candidates[0].dxf);
}
// Sample the two vertical skins at the opening, its jambs and the four reveals.
// For a closed interval the triangle cross products must all have the same sign.
function covered(tris,k,v,x,y){
 return tris.some(tr=>{
  const pts=tr.slice(0,3);if(!pts.every(q=>Math.abs(q[1-k]-v)<1e-6))return false;
  const c=pts.map((a,i)=>{const b=pts[(i+1)%3];return (b[k]-a[k])*(y-a[2])-(b[2]-a[2])*(x-a[k])});
  return c.every(n=>n>=-1e-7)||c.every(n=>n<=1e-7);
 });
}
for(const [i,side] of [...'BLTR'].entries()){
 const pcb=structuredClone(esp.pcb),q=pcb.mountingRefs.find(q=>q.ref==='J1');
 const [l,r,b,t]=require('../outline').contour.bounds(pcb.outline);
 [q.x,q.y]=[[(l+r)/2,b+4],[l+4,(b+t)/2],[(l+r)/2,t-4],[r-4,(b+t)/2]][i];
 const a={...P.defaults,mode:'user',side,ref:'J1',source:'origin'},base=run(esp),port=P.align(pcb,base.s,a);
 const x=test(pcb,esp.src,{...base.opts,port}),p=x.candidates[0],v=p.r.port;assert.equal(p.pass,true);assert.equal(v.mode,'user');assert.equal(v.side,side);
 const tris=mesh(x,p,{floor:1.6,seatHeight:4,wallHeight:13,pinHeight:2.6},'case',true);
 const [A,B,C,E]=v.box,center=(A+B)/2,z=(C+E)/2;
 for(const plane of [v.outside,v.inside]){
  for(const [u,h] of [[center,z],[A+.01,C+.01],[B-.01,E-.01]])assert(!covered(tris,v.axisId,plane,u,h),side+' blocked');
  for(const [u,h] of [[A-.1,z],[B+.1,z],[center,C-.1],[center,E+.1]])assert(covered(tris,v.axisId,plane,u,h),side+' missing jamb');
 }
 assert.equal(tris.filter(t=>t[4][0]===56).length,8);
}
const fan=demo(examples[1]),{pcb:newBoard}=shiftedFan(),src=fan.candidates[0].dxf,opts={inset:0,net:.18,minWall:1,ref:'RV1'};
const changed=test(newBoard,src,opts);assert.equal(changed.baseline.r.port.du,2);assert.equal(changed.baseline.r.port.along,-1.8);
assert(!changed.baseline.pass&&!changed.candidates.some(p=>p.pass));assert.deepEqual(changed.s.port,fan.s.port);
const aligned=test(newBoard,src,{...opts,port:P.align(newBoard,changed.s,changed.s.port)});assert.equal(aligned.baseline.r.port.along,.2);assert(aligned.baseline.pass);
const missing=structuredClone(newBoard);missing.pads=missing.pads.filter(p=>!p.id.startsWith('J1.'));
assert.equal(test(missing,src,opts).baseline.r.port.ok,null);
const duplicate=structuredClone(esp.pcb);duplicate.mountingRefs.push(duplicate.mountingRefs.find(q=>q.ref==='J1'));assert(!P.anchors(duplicate).some(q=>q.ref==='J1'));
const smd=require('../formats').read('SMD.epcb2',read('../samples/SMD.epcb2'));
const single={inset:0,net:.18,minWall:1,ref:'D1',draft:true},d=Draft.generate(smd,{...Draft.defaults(smd),ref:'D1'}),confirmed={...single,confirmTopOnly:true};
assert(S.topOnly(smd));assert(!test(smd,d.src,single).candidates.some(p=>p.pass));const clean=test(smd,d.src,confirmed);
assert(clean.candidates[0].r.rib.noCopper);assert(clean.candidates.every(p=>p.pass));assert(clean.reread(clean.candidates[0].dxf).pass);
for(const bad of [{skipped:undefined},{skipped:1},{omitted:{arc:1}},{layers:[{id:1},{id:2}]},{vias:[{}]},{pads:[{layer:1,drill:1}]},{lines:[{layer:2}]},{filled:[{layer:2}]}]){
 assert.throws(()=>test({...smd,...bad},d.src,confirmed),/空底面/);
}
const hole={x:43,y:15,r:1,id:'TEST'},broken=test({...smd,mounting:[...smd.mounting,hole]},d.src,confirmed);
assert.equal(broken.baseline.r.rib.supported,false);assert(!broken.candidates.some(q=>q.pass));
console.log('OK: 4 real mesh openings, port constraints, DXF edits, changed PCB, missing and ambiguous references, confirmed top-only board and obstructed support');

// Multi-window mech-only fixture and review lock.
const twin=require('./port-fixtures.cjs').twins(),[a0,b0,b1,c0,c1]=twin.steps;
const checks=twin.steps.map(s=>s.baseline.r.port);
assert.deepEqual(twin.steps.map(x=>x.baseline.pass),[true,false,false,false,true]);
assert.deepEqual(checks.map(p=>p.items[0].du),[0,2,0,-.2,0]);
assert.deepEqual(checks.map(p=>p.pairs[0].worst),[2.5,2.5,.5,.5,.7]);
assert.deepEqual(checks.map(p=>p.pairs[0].shortfall),[0,0,.1,.1,0]);
assert.equal(b1.baseline.r.port.items.filter(a=>a.along===.2).length,2);
assert(b1.candidates.every(p=>!p.pass));assert.equal(b1.proposal(JSON.stringify(b1.baseline.proposal)).pass,false);
for(const x of twin.steps){
 assert.deepEqual(x.reread(x.input).r,x.baseline.r);assert.deepEqual(x.s.extraPorts,a0.s.extraPorts);
 assert.equal(x.s.rules.HAS_PORT,2);assert.equal(x.s.entities.FB_PORT_02.length,2);
}
for(const [before,after] of [['HAS_PORT=2','HAS_PORT=1'],['HAS_PORT=2','HAS_PORT=2.1'],['FBP1|J3','FBP1|j1'],['FB_PORT_02\r\n100\r\nAcDbText','FB_NOTE\r\n100\r\nAcDbText'],['FB_PORT_02\r\n100\r\nAcDbPolyline','FB_PORT\r\n100\r\nAcDbPolyline']]){
 assert.throws(()=>D.read(twin.src.replaceAll(before,after)),/FB_PORT|重复/);
}
const ent=twin.src.split(/(?=  0\r\n(?:TEXT|LWPOLYLINE)\r\n)/),idx=ent.findIndex(q=>q.includes('FBP1|J3|')),other=ent.findIndex(q=>q.includes('FBP1|J1|'));
assert(idx>0&&idx!==other);[ent[idx],ent[other]]=[ent[other],ent[idx]];
assert.deepEqual(D.windows(D.read(ent.join(''))),D.windows(a0.s));
for(const edit of [p=>p.box[1]+=.01,p=>p.mode='user',p=>p.web+=.1,p=>p.ref='X1']){
 const shell=D.read(twin.src);edit(shell.extraPorts[0]);assert.throws(()=>a0.reread(D.write(shell)),/回读不符/);
}
const [p1,p3]=D.windows(a0.s);
for(const delta of [{seat:2.5},{wall:9},{ref:'J1'}])assert.throws(()=>P.apply(structuredClone(a0.s),[p1,{...p3,...delta}]));
const close=(x,z,over={})=>P.separation({...p1,box:[2,4,2,4]},{...p3,box:[x,x+2,z,z+2],...over});
assert.equal(close(4,3).why,'开孔相切');assert.equal(close(4,4).why,'开孔相切');assert.equal(close(3,3).why,'开孔重叠');
assert(!close(4.2,2).ok);assert(close(4.8,2).ok);assert(close(2,4.8).ok);assert.equal(close(4.5,4.6).worst,.5);
assert.equal(close(4.8,2,{web:.9}).shortfall,.3);assert.equal(close(4.8,2,{tol:.2}).worst,.5);
assert.throws(()=>close(4,4,{side:'L'}));
const demoA=require('../formats').read(twin.cards[0].boardFile,twin.cards[0].data);
const user=[p1,p3].map(a=>({...a,mode:'user'}));
for(const pending of [true,['J1'],['J3'],false]){
 const s=test(demoA,twin.src,{...twin.opts,port:user,reviewWindow:pending});
 assert.equal(s.baseline.r.port.ok,pending?null:true);assert.deepEqual(s.baseline.r.port.items.filter(v=>v.pending).map(v=>v.ref),pending===true?['J1','J3']:pending||[]);
}
const clone=structuredClone(examples[1].pcb),sh=structuredClone(a0.s);
const missingPort=P.inspect(clone,sh);assert.equal(missingPort.items[1].ok,null);assert.equal(missingPort.ok,null);
const piled=[{...p1,box:[24,30,1,3]},{...p3,box:[26,32,5,7]},{...p1,ref:'J8',side:'R',box:[10,16,3,6]}];
const fmesh=ports=>{
 const x=test(clone,twin.src,{...twin.opts,port:ports});assert.deepEqual(D.windows(D.read(x.input)),ports);
 const tris=mesh(x,x.baseline,{floor:1.6,seatHeight:3,wallHeight:10,pinHeight:2.6},'case',true);
 const view=x.baseline.r.port;
 assert.equal(tris.filter(q=>q[4][0]===56).length,view.items.filter(w=>w.cut).length*8);
 for(const w of view.items)for(const skin of [w.inside,w.outside]){
  const [l,r,b,t]=w.box;
  for(const u of [l+.05,(l+r)/2,r-.05])for(const z of [b+.05,(b+t)/2,t-.05])assert.equal(covered(tris,w.axisId,skin,u,z),!w.cut);
 }
 return {tris,view};
};
const stack=fmesh(piled);assert.equal(stack.view.pairs.length,1);assert.equal(stack.view.pairs[0].worst,1.8);
for(const z of [.9,3.5,4.9,7.1])assert(covered(stack.tris,0,stack.view.items[0].inside,28,z));
for(const start of [30,29])assert(fmesh([piled[0],{...p3,box:[start,35,2,6]}]).view.items.every(v=>!v.cut&&!v.ok));
fmesh([p1,p3]);fmesh(D.windows(b1.s));
const layers=Array.from({length:16},(_,i)=>({...p1,ref:'K'+i,side:'BTLR'[i%4]}));
assert.deepEqual(D.windows(D.read(D.write(P.apply(sh,layers)))),layers);assert.throws(()=>P.apply(sh,layers.concat(p1)),/16/);
console.log('OK: twin revisions, DXF ordering and missing tags, two-axis tolerances, locks, 16 layers, stacked and overlapping windows, 3D skins and independent reviews');
