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
const {inspectPair,fixture}=require('./pair'),readDXF=n=>require('fs').readFileSync(__dirname+'/'+n+'.dxf','utf8'),pins=readDXF('pins');
assert.ok(inspectPair(pins,readDXF('fixed')).every(r=>r.status==='有间隙'));
assert.ok(Math.abs(inspectPair(pins,readDXF('offset'))[2].g+.3)<1e-8);
assert.equal(inspectPair(pins,fixture(1.7,.2))[2].status,'相切');
assert.equal(inspectPair(pins,pins.replace('H3','OTHER'))[2].status,'缺孔');
assert.throws(()=>inspectPair(pins,pins.replace('H3','H1')));
assert.throws(()=>inspectPair(pins,'bad'));
console.log('6 DXF checks passed');
