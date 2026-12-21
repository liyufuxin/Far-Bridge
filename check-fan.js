'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const c=require('./copper'),f=require('./fan-layout'),{contour}=require('./outline'),{resolveDrawing}=require('./view');
const list={VBUS5:'J1.A9 J1.B9 C1.1 C2.1 R1.1 U1.5 R4.2 J2.1 D2.K R9.2',GND:'J1.A12 J1.B12 J1.S1 J1.S2 J1.S3 J1.S4 R2.1 R3.2 RT1.1 C1.2 C2.2 C3.2 U1.2 R5.1 R8.1 Q1.2',CC1:'J1.A5 R2.2',CC2:'J1.B5 R3.1',SENSE:'U1.4 RT1.2 R1.2 C3.1',SET:'RV1.2 R6.1 U1.3',ADJ_H:'RV1.1 R4.1',ADJ_L:'RV1.3 R5.2',CTRL:'U1.1 R6.2 R7.1',GATE:'R7.2 R8.2 Q1.1','FAN-':'J2.2 D2.A Q1.3 D1.K',LED_A:'D1.A R9.1'};
function verify(b){
 assert.deepEqual([b.skipped,b.layers.map(a=>a.id),b.vias.length,b.lines.length,b.pads.length],[0,[1,2],11,93,53]);
 assert.deepEqual([...new Set([...b.pads,...b.lines,...b.vias].map(o=>o.net))].sort(),Object.keys(list).sort());
 for(const [net,pins] of Object.entries(list)){
  const wires=b.lines.filter(o=>o.net===net),pads=b.pads.filter(o=>o.net===net),vias=b.vias.filter(o=>o.net===net);
  assert.deepEqual(pads.map(o=>o.id).sort(),pins.split(' ').sort());
  const point=(layer,x,y)=>[layer,x.toFixed(4),y.toFixed(4)].join('/');const all=wires.map(o=>[point(o.layer,o.x,o.y),point(o.layer,o.u,o.v)]);
  const keys=new Set(all.flat());
  for(const v of vias){const ends=[1,2].map(i=>point(i,v.x,v.y));assert(v.through&&ends.every(k=>keys.has(k)),net+' via');all.push(ends)}
  const node=p=>point(p.layer,p.x,p.y),seen=new Set([node(pads[0])]);for(let k=0;k<all.length;k++)for(const [a,b] of all){if(seen.has(a))seen.add(b);if(seen.has(b))seen.add(a)}
  assert([...all.flat(),...pads.map(node)].every(k=>seen.has(k)),net+' open circuit');
  console.log(net,pads.length+' pads',wires.length+' traces',vias.length+' vias',pins);
 }
 for(const p of b.pads){const ref=f.pads.find(o=>o.id===p.id);for(const k of ['x','y','w','h'])assert(Math.abs(p[k]-ref[k])<.002,p.id+' '+k);assert.equal(p.layer,1)}
}
if(process.argv[2]){
 const read=file=>fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'');
 const eda=JSON.parse(read(process.argv[4]));assert.equal(eda.ok,true);
 const drawing=resolveDrawing(eda,read(process.argv[3]));assert(drawing.edges.every(r=>!r.changed)&&drawing.views.every(o=>!o.changes.length&&o.wall>0));assert(contour.same(drawing.outline,f.outline));
 const copper=c.parse(read(process.argv[2]),drawing.edges.map(e=>e.cad),drawing.outline);verify(copper);
 const data={copper,models:f.bodies,eda,drawing};
 if(process.argv[5]==='write')fs.writeFileSync(path.join(__dirname,'fan-sample.js'),'// Read back from the saved FB-02C PCB. Models are illustrative.\nconst fanSample='+JSON.stringify(data).replaceAll('<','\\u003c')+';\nif(typeof module!=="undefined")module.exports=fanSample;\n');
}else verify(require('./fan-sample').copper);
