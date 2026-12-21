'use strict';
const assert=require('node:assert/strict'),{solve,positions,delta}=require('./stack'),{assess}=require('./tolerance');
const fan=require('./fan-sample');
const stack=[7.6,3,1.6,3.25],a=solve(stack),b=solve([8.10,...stack.slice(1)]);
assert.deepEqual([a.total,a.gap,a.status,b.gap,b.status,delta(a,b)],[7.85,-.25,'上盖干涉',.25,'名义有间隙',.5]);
assert.equal(solve([7.85,3,1.6,3.25]).status,'临界接触');
assert.equal(solve(['8.1','3','1.6','3.25'],[.05,.05,.05,.05]).worst,.05);
assert.equal(solve([8.1,3,1.6,3.25],[.1,.05,.05,.05]).status,'极限接触');
assert.equal(solve([8.1,3,1.6,3.25],[.1,.1,.05,.05]).status,'极限干涉风险');
assert.equal(solve([5,0,1.6,3.25]).gap,.15);
for(const v of [null,undefined,NaN,Infinity,'',0,-1,'NaN','3.11mm','0x10','2,1','1e3',' ',.01231,9999999,true])assert.throws(()=>solve([7.6,3,1.6,v]));
for(const v of [0,[],['',0,0,0],[.1,.1,.1,3.25],[0,-1,0,0],[0,3.01,0,0]])assert.throws(()=>solve(stack,v));
const main=positions(fan.copper,fan.models);assert.equal(main.length,20);assert.equal(main.filter(q=>q.height).length,19);
assert.equal(main[0].id,'J1');assert.equal(main[0].height,3.25);assert.equal(main.find(a=>a.id==='J2').height,null);
assert.ok(positions({...fan.copper,skipped:1},fan.models).every(x=>x.height===null));
assert.deepEqual(positions(null),[]);assert.deepEqual(positions({pads:[{id:'U1.1',layer:2},{id:'A-1.5',layer:1},{id:'A-1.6',layer:1},{id:'<b>.1',layer:1}]}).map(a=>a.id),['A-1']);
for(let i=0;i<5000;i++){
 const data=[.5+i%41/10, 1+i%17/100, .6+i%16/10, .2+i%27/10].map(a=>+a.toFixed(3)),t=[.01,.03,.04,.05];
 const one=solve(data,t),two=assess('lid',[...data,...t]);assert.ok(Math.abs(one.gap-two.nominal)<1e-8);assert.ok(Math.abs(one.worst-two.worst)<1e-8);
}
console.log('Assembly, unknown sources, limits, tolerance and 5000 cross-checks passed.');
