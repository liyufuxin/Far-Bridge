'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {parse,lesson,models}=require('./copper'),base=require('./reference-board');
const before=JSON.stringify(base);
assert.equal(base.thickness,1.6);
assert.deepEqual([base.lines.length,base.pads.length,base.vias.length,base.skipped],[25,18,0,0]);
assert.deepEqual(base.layers,[{id:1,name:'顶层'}]);
assert.deepEqual(models(base,base).map(m=>m.id),['J1','R1','R2','R3','D1']);
const other=structuredClone(base);other.pads[0].x+=1;assert.equal(models(other,base).length,0);
const demo=lesson(base);
assert.equal(JSON.stringify(base),before);
assert.equal(new Set(demo.lines.filter(p=>p.net==='VBUS5').map(p=>p.layer)).size,4);
assert.equal(demo.vias.filter(p=>p.net==='VBUS5').length,4);
// A visual crossing alone never connects nodes on different layers.
for(const data of [demo,base])for(const net of ['CC1','CC2','VBUS5','GND','LED_A']){
 const pads=data.pads.filter(p=>p.net===net),vias=data.vias.filter(p=>p.net===net);
 const key=(layer,x,y)=>[layer,x.toFixed(4),y.toFixed(4)].join(',');
 const edges=data.lines.filter(p=>p.net===net).map(p=>[key(p.layer,p.x,p.y),key(p.layer,p.u,p.v)]);
 for(const via of vias){
  const stack=data.layers.map(o=>key(o.id,via.x,via.y)).filter(k=>edges.flat().includes(k));
  assert.equal(stack.length,2);edges.push(stack);
 }
 const ends=pads.map(o=>key(o.layer,o.x,o.y)),reached=new Set([ends[0]]);
 for(let n=0;n<edges.length;n++)for(const [a,b] of edges){if(reached.has(a))reached.add(b);if(reached.has(b))reached.add(a)}
 assert.ok([...edges.flat(),...ends].every(k=>reached.has(k)),net);
}
const record=(type,id,value)=>JSON.stringify({type,id})+'||'+(value?JSON.stringify(value):'')+'|';
const copper=(id,layerId,netName='DEMO')=>record('LINE',id,{netName,layerId,startX:100,startY:100,endX:150,endY:150,width:10});
const shape=record('POLY','frame',{layerId:11,path:[0,0,'L',0,40/.0254,60/.0254,40/.0254,60/.0254,0,0,0]});
const via={centerX:150,centerY:150,netName:'DEMO',viaDiameter:25,holeDiameter:12,viaType:'NORMAL'};
const input=[record('DOCHEAD','doc',{docType:'PCB'}),record('CANVAS','cfg',{originX:0,originY:0}),shape,
 ...['TOP','BOTTOM','SIGNAL','SIGNAL'].map((layerType,i)=>record('LAYER',i,{layerId:[1,2,15,16][i],layerType,use:true})),
 copper('tmp',2),record('LINE','tmp'),copper('a',1,'old'),copper('a',1),copper('b',2),copper('c',15),copper('d',16),record('VIA','v',via),
 record('VIA','other',{...via,viaType:'BLIND'}),record('VIA','legacy',{...via,viaType:0}),record('ARC','arc',{layerId:1})].join('\n');
const test=parse(input);
assert.deepEqual(test.layers.map(l=>l.id),[1,15,16,2]);assert.equal(test.lines.length,4);
assert.ok(test.lines.every(l=>l.net==='DEMO'&&l.x===2.54));assert.equal(test.thickness,null);
assert.deepEqual(test.vias.map(v=>v.through),[true,false]);assert.equal(test.skipped,2);
assert.throws(()=>parse(input,[0,60.5,0,40]),/板框/);
assert.throws(()=>parse(input.replace('"originX":0','"originX":4')),/零原点/);
assert.throws(()=>parse(input+'\n'+record('VIA','v',{...via,holeDiameter:30})),/通孔/);
assert.throws(()=>parse(input.replace(shape,'')),/板框/);assert.throws(()=>parse('hello'));
if(process.argv[2])assert.deepEqual(parse(fs.readFileSync(process.argv[2],'utf8')),base);
console.log('PCB snapshot, isolated lesson, net paths, four-layer parsing, vias, deletions and malformed boards passed');
