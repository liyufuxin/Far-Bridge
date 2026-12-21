'use strict';
const assert=require('node:assert/strict'),ink=require('./net-ink'),sample=require('./fan-sample');
const {drawing:d,copper:b}=sample,{contour}=require('./outline');
const colors=ink.colors(b),names=[...colors.keys()].sort();
assert.equal(colors.size,12);assert.equal(new Set(colors.values()).size,12);
assert.deepEqual(ink.colors({...b,lines:[...b.lines].reverse()}),colors);
assert.equal(ink.describe(b,'SENSE'),'温度采样');assert.equal(ink.describe({...b},'SENSE'),'');
assert.equal(ink.dash(1),'');assert(ink.dash(2));assert.notEqual(ink.dash(15),ink.dash(2));
function place(scale,opt={}){return ink.labels({board:b,xray:true,layer:0,net:'',...opt},d.outline,d.views,scale)}
for(const scale of [8.4,10.4,13.6,20]){
 const labels=place(scale);assert.deepEqual(labels.map(q=>q.name).sort(),names);
 for(const q of labels){
  assert(b.lines.some(l=>l.net===q.name&&l.layer===q.layer&&contour.pointSeg([q.ax,q.ay],[l.x,l.y],[l.u,l.v])<1e-6));
  for(const p of labels)if(q!==p)assert(Math.abs(q.x-p.x)>(q.width+p.width)/2||Math.abs(q.y-p.y)>(q.height+p.height)/2);
  for(const a of [-1,1])for(const c of [-1,1])assert(contour.signed(d.outline,[q.x+a*q.width/2,q.y+c*q.height/2])>0);
 }
 assert.deepEqual(place(scale,{layer:2}).map(o=>o.name).sort(),['GND','VBUS5']);
 assert.deepEqual(place(scale,{net:'SENSE'}).map(o=>o.name),['SENSE']);
 assert.equal(place(scale,{net:'SENSE',layer:2}).length,0);
}
console.log('12 net labels, correct trace anchors, 4 scales, no label overlaps, layers, stable colours, selection and imported board isolation passed');
