const {resolveDrawing,inspectView}=require('./view'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const eda=require('./fb01.json');
const samples=[1,2,3].map(i=>resolveDrawing(eda,fs.readFileSync(path.join(process.argv[2],`PCB_V${i}.dxf`),'utf8')));
for(const [i,d] of samples.entries()){
 assert.ok(d.edges.every(e=>!e.changed));
 const rows=inspectView(d,3).rows;
 assert.deepEqual(rows.map(r=>+r.gap.toFixed(4)),[.2,i===2?-.1:.2,i===1?-.3:.2,.2]);
 assert.deepEqual(rows.filter(r=>r.changes.length).map(r=>r.id),[[],['H3'],['H2']][i]);
}
assert.equal(inspectView(samples[1],2.4).rows[2].state,'相切');
assert.equal(inspectView(samples[1],2).rows[2].state,'有间隙');
assert.throws(()=>inspectView(samples[1],0));
assert.equal(resolveDrawing(eda,fs.readFileSync('wide.dxf','utf8')).edges[1].changed,true);
if(process.argv[3])fs.writeFileSync(process.argv[3],`const drawings=${JSON.stringify(samples)};\n`);
console.log('Three AutoCAD revisions, contact, clearance, zero diameter and wide board passed');
