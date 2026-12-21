const {scenarios,assess,boardPins}=require('./tolerance'),assert=require('node:assert/strict');
const data=require('./fb01.json');
for(const [k,n,w] of [['pin',.12,-.04],['port',.2,-.15],['lid',.4,-.2]]){
 const s=scenarios[k],r=assess(k,s.risk);
 assert.ok(Math.abs(r.nominal-n)<1e-9&&Math.abs(r.worst-w)<1e-9);
 assert.equal(assess(k,s.base).status,'有正余量');
 assert.throws(()=>assess(k,[]));assert.throws(()=>assess(k,[...s.base.slice(0,-1),-1]));
}
assert.equal(assess('pin',[3.4,3,0,0,.12,.16,0,0]).status,'临界接触');
assert.equal(assess('port',[11,9,0,0,-1.5,0]).status,'名义干涉');
assert.equal(assess('lid',[16,3,1.6,11.4,0,0,0,0]).status,'临界接触');
const rows=boardPins(data,scenarios.pin.base);
assert.ok(rows.every(r=>r.worst>.038&&r.worst<.04));
const changed=structuredClone(data);changed.value.holes[2].x+=.5/.0254;
assert.equal(boardPins(changed,scenarios.pin.base)[2].status,'名义干涉');
changed.value.holes[2].id='H1';assert.throws(()=>boardPins(changed,scenarios.pin.base));
console.log('Tolerance tests passed',rows.map(r=>r.worst));
