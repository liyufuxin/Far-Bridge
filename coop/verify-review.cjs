'use strict';
const assert=require('node:assert/strict');
const R=require('./board-review'),D=require('../case-dxf'),P=require('./ports'),S=require('./check');
const {cfg,sha}=require('./fixtures.cjs'),twin=require('./port-fixtures.cjs').twins();
const cards=twin.cards.map(c=>({...c,pcb:require('../formats').read(c.boardFile,c.data)}));
const [,b,c,d]=cards,[,b0,s,c0,c1]=twin.steps;
const [u,v]=D.windows(s.s),lock=R.begin(b,s,s.baseline,'J1','J3');
const against=(p,cur=c1,task=lock)=>R.assess(task,R.compare(task,p),cur,cur.baseline);
assert.equal(lock.target.minimum,.1);assert.equal(lock.target.goal,10.6);
assert.throws(()=>R.begin(b,b0,b0.baseline,'J1','J3'));
assert.throws(()=>R.begin(b,s,s.baseline,'J1','J1'));
assert.throws(()=>R.begin(c,c1,c1.baseline,'J1','J3'));
assert.equal(against(c.pcb).accepted,true);assert.equal(against(c.pcb,c0).accepted,false);
const bad=against(d.pcb,twin.counter[1]);assert(bad.board.pitchOK&&bad.mechanicalPass&&!bad.accepted);
assert.deepEqual(bad.board.checks.map(q=>q.travel),[0,.2]);
const other=R.begin(b,s,s.baseline,'J3','J1');assert.equal(other.target.sign,1);
assert(against(d.pcb,twin.counter[1],other).accepted);assert(!against(c.pcb,c1,other).accepted);
const edit=(p,fn)=>{const x=structuredClone(p);fn(x);return x};
const move=(pcb,ref,x,y)=>{for(const a of pcb.pads)if(a.id.startsWith(ref+'.')){a.x+=x;a.y+=y}};
const ref=(p,q='J1')=>p.pads.find(o=>o.id.startsWith(q+'.'));
const shifted=edit(c.pcb,p=>{
 p.outline=p.outline.slice(3).concat(p.outline.slice(0,3)).reverse().map(([x,y])=>[x-23.4,y+12.8]);
 for(const h of [...p.mounting.reverse(),...p.pads.reverse()]){h.x-=23.4;h.y+=12.8}
});assert(against(shifted).accepted);
for(const fn of [p=>p.outline[0][0]+=.1,p=>p.cutouts=[[[1,2],[1,3],[3,2]]],p=>p.mounting[1].r+=.02,p=>p.mounting[2].x+=.03,p=>p.mounting.pop(),p=>p.thickness+=.01]){
 const q=against(edit(c.pcb,fn));assert(!q.board.profileOK&&!q.accepted);
}
const two=[[[1,2],[1,3],[3,2]],[[5,2],[5,3],[7,2]]];
const slots={...lock,pcb:{...b.pcb,cutouts:two}};
assert(against({...c.pcb,cutouts:two.slice().reverse()},c1,slots).accepted);
assert(!against({...c.pcb,cutouts:[two[0],two[0]]},c1,slots).accepted);
for(const fn of [p=>move(p,'J1',0,.01),p=>move(p,'J3',.02,0),p=>ref(p).x+=.01,p=>ref(p).net='different',p=>ref(p).w+=.1,p=>ref(p,'J3').angle=90,p=>p.pads.push({...ref(p)}),p=>p.pads.splice(p.pads.indexOf(ref(p)),1)]){
 const q=against(edit(c.pcb,fn));assert.equal(q.board.ok,false);assert(!q.accepted);
}
for(const fn of [p=>p.pads=p.pads.filter(o=>!o.id.startsWith('J1.')),p=>p.mountingRefs=[{ref:'J1',layer:1,x:32,y:5}]]){
 const q=against(edit(c.pcb,fn));assert.equal(q.board.ok,null);assert.equal(q.board.pitchOK,null);assert(!q.accepted);
}
for(const [x,ok] of [[-.1,true],[-.09999,false],[.2,false],[0,false],[11,false]]){
 const check=R.compare(lock,edit(b.pcb,p=>move(p,'J1',x,0)));assert.equal(check.ok,ok);
}
for(const opts of [{net:.17},{minWall:.99},{ref:''}])assert(!against(c.pcb,{...c1,opts:{...c1.opts,...opts}}).accepted);
for(const fn of [q=>q[1].web=.3,q=>q[0].tol=0,q=>q[0].box[0]=D.round(q[0].box[0]-.1),q=>q[1].box[2]=D.round(q[1].box[2]-.01),q=>q.pop()]){
 const cur=S.run(c.pcb,c1.input,{...twin.opts,port:edit(D.windows(c1.s),fn)},cfg.strategies);
 assert(!against(c.pcb,cur).accepted);
}
const third={...u,ref:'J2',side:'T'};
const t3=S.run(b.pcb,s.input,{...twin.opts,port:[u,v,third]},cfg.strategies);
const lk=R.begin(b,t3,t3.baseline,'J1','J3');assert(R.compare(lk,c.pcb).ok);
assert(!R.compare(lk,edit(c.pcb,p=>move(p,'J2',.01,0))).ok);
// A real origin plus a changed pad set must not be mistaken for a rigid move.
const orig=(x,board)=>({...board,mountingRefs:[{ref:'J1',x,y:4.0875,layer:1,title:'Demo'}]});
const bO=orig(32,b.pcb),cO=orig(31.8,c.pcb),sO=S.run(bO,s.input,{...twin.opts,port:[{...u,source:'origin'},v]},cfg.strategies);
const lo=R.begin({...b,pcb:bO},sO,sO.baseline,'J1','J3');assert(R.compare(lo,cO).ok);assert(!R.compare(lo,orig(31.8,b.pcb)).ok);
assert.equal(R.compare({...lo,pcb:{...bO,pads:bO.pads.filter(p=>!p.id.startsWith('J1.'))}},{...cO,pads:cO.pads.filter(p=>!p.id.startsWith('J1.'))}).ok,null);
// Rotate the controlled example by exchanging X/Y. Side-wall displacements must follow Y.
const turn=p=>({...p,outline:p.outline.map(([x,y])=>[y,x]),mounting:p.mounting.map(a=>({...a,x:a.y,y:a.x})),pads:p.pads.map(a=>({...a,x:a.y,y:a.x-14}))});
const left=turn(b.pcb),wall=D.windows(s.s).map(q=>P.align(left,s.s,{...q,side:'L'}));
const shell=P.apply(structuredClone(s.s),wall),result=P.inspect(left,shell);
const vertical=R.request(wall,result,'J1','J3');assert.equal(vertical.axis,'Y');
assert(R.compare({...lock,target:vertical,ports:wall,pcb:left},turn(c.pcb)).ok);
assert(!R.compare({...lock,target:vertical,ports:wall,pcb:left},turn(d.pcb)).ok);
(async()=>{
 const raw=await R.encode(lock,cfg.version,sha),restored=await R.resume(raw,b,cfg,sha);
 assert.deepEqual(restored.lock.target,lock.target);assert(against(c.pcb,c1,restored.lock).accepted);
 await assert.rejects(()=>R.resume(raw,c,cfg,sha),/原 PCB/);
 await assert.rejects(()=>R.resume(raw,{...b,document:{number:2}},cfg,sha),/原 PCB/);
 const archive={...b,document:{number:1,entry:'pcb/a.epcb2',memberHash:b.hash}},packed=R.begin(archive,s,s.baseline,'J1','J3');
 const otherEntry=await R.encode(packed,cfg.version,sha);
 await R.resume(otherEntry,archive,cfg,sha);
 for(const overrides of [{entry:'pcb/b.epcb2'},{memberHash:c.hash}])await assert.rejects(()=>R.resume(otherEntry,{...archive,document:{...archive.document,...overrides}},cfg,sha),/原 PCB/);
 await assert.rejects(()=>R.resume(raw.replace('J1','J4'),b,cfg,sha),/已变/);
 await assert.rejects(()=>R.resume('{}',b,cfg,sha),/本版本/);
 const saved=JSON.parse(raw);saved.data.move='J3';saved.checksum=sha(JSON.stringify(saved.data));
 await assert.rejects(()=>R.resume(JSON.stringify(saved),b,cfg,sha),/对齐/);
 console.log('OK: revision contract, correct vs wrong port, original identity, slots/holes, origins, rigid pad groups, direction on both axes, strict limits, saved task and replay');
})().catch(e=>{console.error(e);process.exitCode=1});
