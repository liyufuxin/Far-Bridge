const {compare,base,goal,samples}=require('./check'),assert=require('node:assert/strict');
for(const [i,key] of ['','D1.pin:K','R1.value','R1.package'].entries()){
 const r=compare(base,samples[i],goal);assert.equal(r.pass,!key);if(key)assert.equal(r.rows.find(x=>x.判定!=='符合').字段,key)
}
assert.throws(()=>compare(base,samples[4],goal));assert.throws(()=>compare(base,'ref,value\nR1,1k',goal));
assert.equal(compare(base,samples[0].replace('1k','10k'),goal).pass,false);
assert.equal(compare(base,samples[0].replace('A=LED|K=GND','K=GND|A=LED'),goal).pass,true);
console.log('8 checks passed');
const fit=require('./fit');
assert.ok(fit(0,0,0).pass);
assert.ok(!fit(.15,.15,0).pass);
assert.ok(fit(.12,.16,-1).pass);
assert.ok(!fit(0,0,-1.4).pass);
assert.ok(!fit(0,0,1.4).pass);
assert.throws(()=>fit(NaN,0,0));
console.log('6 geometry checks passed');
