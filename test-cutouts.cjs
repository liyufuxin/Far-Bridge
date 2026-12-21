'use strict';
const assert=require('node:assert/strict');
const {standalone}=require('./copper'),{contour:C}=require('./outline');
const {solve}=require('./case-mate'),cad=require('./case-dxf');
const row=(type,id,body)=>JSON.stringify({type,id})+'||'+(body?JSON.stringify(body):'')+'|';
const diamond=[400,300,'L',500,200,600,300,500,400,400,300];
const slot=[100,200,'L',100,600,'ARC',-180,200,600,'L',200,200,'ARC',-180,100,200];
const fill=(id,path,custom={})=>row('FILL',id,{layerId:12,netName:'',fillStyle:'SOLID',path:[path],...custom});
function read(extra=[],layer='MULTI',outer=[0,0,'L',1000,0,1000,1000,0,1000,0,0]){
 return standalone([row('DOCHEAD','d',{docType:'PCB'}),row('CANVAS','c',{originX:0,originY:0}),
  row('LAYER','top',{layerId:1,layerType:'TOP'}),row('LAYER','all',{layerId:12,layerType:layer}),
  row('POLY','frame',{layerId:11,path:outer}),row('LINE','t',{layerId:1,netName:'N',startX:10,startY:10,endX:90,endY:10,width:4}),...extra].join('\n'));
}
const b=read([fill('a',slot),fill('b',diamond)]);
assert.deepEqual(b.outline,read().outline);assert.equal(b.cutouts.length,2);assert.equal(b.skipped,0);
assert.equal(b.mounting.length,0);assert.equal(b.cutouts[1].length,4);assert(b.cutouts[0].length>20);
assert(b.cutouts.every(ring=>C.area(ring)>0));assert(C.signed(b.cutouts[0],[3.81,10])>1);
assert.equal(C.facePath(b.outline,b.cutouts).split('M').length,4);
const shell=cad.read(cad.write({bounds:[0,35,0,35],datum:[2,3],radius:1,pins:[],rules:{EDGE_MIN:.1}}));
const joint=solve(b,shell);assert.deepEqual(joint.g.cutouts[1][0],b.cutouts[1][0].map((v,i)=>v+i+2));
assert.equal(joint.board.cutoutCount,2);assert.equal(joint.g.holes.length,0);assert.equal(joint.results.xy.ok,true);
for(const patch of [{layerId:1},{layerId:3},{netName:'GND'},{isBridgingCopper:true},{fillStyle:'HATCH'},{networkList:['GND']},{networkList:{net:'N'}},{preNet:'N'}]){
 const other=read([fill('q',slot,patch)]);assert(!other.cutouts);assert.equal(other.skipped,1);
}
assert(!read([fill('q',slot)],'SIGNAL').cutouts);
assert(!read([fill('q',slot),row('LAYER','all')]).cutouts);
assert(!read([fill('q',slot),row('LAYER','another',{layerId:12,layerType:'SIGNAL'})]).cutouts);
assert(!read([fill('a',slot),row('FILL','a')]).cutouts);
assert.deepEqual(read([fill('a',slot),fill('a',diamond)]).cutouts,[b.cutouts[1]]);
assert.equal(read([fill('a',slot),fill('b',slot)]).cutouts.length,1);
for(const bad of [[0,1,'L',50,1,50,20,0,1],[-30,5,'L',-10,5,-10,50,-30,5],[20,20,'L',50,50,20,50,50,20,20,20],diamond.slice(0,-2)]){
 const q=read([fill('q',bad)]);assert(!q.cutouts);assert.equal(q.skipped,1);
}
const notch=[0,0,'L',1000,0,1000,1000,520,1000,520,100,480,100,480,1000,0,1000,0,0];
assert(!read([fill('q',[300,300,'L',700,300,700,400,300,400,300,300])],'MULTI',notch).cutouts);
assert.equal(read([fill('a',diamond),fill('b',['CIRCLE',500,300,10])]).cutouts.length,1);
assert(!read([fill('q',slot,{path:[slot,diamond]})]).cutouts);
assert.equal(read([fill('q',['CIRCLE',350,510,40])]).cutouts.length,1);
console.log('Routed slots, closed cutouts, board registration, layer filters and malformed geometry passed');
