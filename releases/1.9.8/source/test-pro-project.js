'use strict';
// Small, synthetic Pro stream. No design data from a user's archive is needed.
const a=require('node:assert/strict'),pro=require('./pro-project'),z=require('./bundle'),fmt=require('./formats'),q=require('./question'),stack=require('./stack');
const record=(type,id,data)=>JSON.stringify({type,id})+'||'+(data?JSON.stringify(data):'')+'|';
const start=(docType,uuid)=>record('DOCHEAD',undefined,{docType,uuid});
const pad={layerId:1,num:'3',centerX:10,centerY:20,padAngle:10,defaultPad:{padType:'RECT',width:14,height:8},padOffsetX:.001};
const lib=[start('FOOTPRINT','pkg'),record('PAD','p1',pad),record('PAD','obsolete',pad),record('PAD','obsolete')];
function pcb(title,layerId,netName){return [start('PCB',title),record('META','m',{title}),record('CANVAS','c',{originX:0,originY:0}),record('LAYER','t',{layerId:1,layerType:'TOP'}),record('LAYER','b',{layerId:2,layerType:'BOTTOM'}),record('POLY','edge',{layerId:11,path:['CIRCLE',0,0,400]}),record('LINE','l',{layerId,netName,startX:0,startY:0,endX:30,endY:80,width:10}),record('COMPONENT','u',{x:50,y:70,angle:90,layerId}),record('ATTR','d',{parentId:'u',key:'Device',value:'dev'}),record('ATTR','a',{parentId:'u',key:'Footprint',value:'pkg'}),record('ATTR','b',{parentId:'u',key:'Designator',value:'U7'}),record('PAD_NET',JSON.stringify(['PAD_NET','u','3','p1']),{padNet:'stale'}),record('PAD_NET',JSON.stringify(['PAD_NET','u','3','p1']),{padNet:netName}),record('PAD','sp',{...pad,layerId:12,centerX:-100,centerY:-20,plated:true,netName:'GND',relativeAngle:90,hole:{holeType:'SLOT',width:35,height:16},defaultPad:{padType:'OVAL',width:30,height:50}}),record('POUR','g',{netName:'GND',layerId})]}
const first=pcb('测试 A',1,'BAT'),second=pcb('测试 B',2,'$1N123');
const device=[start('DEVICE','dev'),record('META','meta',{attributes:{Footprint:'pkg','3D Model Title':'SOP-8_L4.9-W3.9-H1.45','3D Model Transform':'236.22,189.751,0,0,0,0,0,0,0'}})];
const sch=[start('SCH_PAGE','s'),record('LINE','l',{netName:'original drawing'})],after=[start('CONFIG','config'),record('META','m',{title:'wrong'})];
const stream=['\uFEFF'+sch[0],sch[1],...first,...lib,...device,...second,...after].join('\r\n');
const idx=pro.index(stream);a.deepEqual(idx.boards.map(b=>b.title),['测试 A','测试 B']);
const read=doc=>fmt.read('board.epcb2',doc.source,doc),top=read(idx.select(idx.boards[0])),bottom=read(idx.select(idx.boards[1]));
for(const [board,name,layer,x,angle] of [[top,'BAT',1,30,100],[bottom,'$1N123',2,70,80]]){
 a.equal(board.lines.length,1);a.equal(board.pads.length,2);a.equal(board.componentModels.length,1);a.equal(board.componentModels[0].ref,'U7');a.equal(board.componentModels[0].w,4.9);a.equal(board.componentModels[0].height,1.45);a.equal(board.mounting.length,0);a.equal(board.pads.filter(p=>p.drill?.slot).length,1);a.equal(board.pours.length,1);a.equal(board.circle,true);
 const p=board.pads.find(p=>p.id==='U7.3');a.equal(p.net,name);a.equal(p.layer,layer);a.equal(p.angle,angle);a.equal(p.x,+(x*.0254).toFixed(5));a.equal(p.y,2.032);a.deepEqual(q.parse('查 '+name,board,[]).net,[name]);a.equal(q.stats(board,name).pads,1);a.deepEqual(q.stats(board,'GND').layers,['顶层','底层']);a.equal(stack.positions(board,board.componentModels).length,layer===1?1:0);
}
a.throws(()=>pro.index(sch.join('\n')),/没有 PCB/);a.throws(()=>pro.index('bogus'),/不完整/);a.throws(()=>pro.index('notjson||{}|'),/文档头/);
const noLib=pro.index(first.join('\n'));a.equal(noLib.select(noLib.boards[0]).unknown,1);
const removed=pro.index([...first,record('PAD_NET',JSON.stringify(['PAD_NET','u','3','p1'])),...lib].join('\n'));a.equal(removed.select(removed.boards[0]).pads[0].netName,'');
const file=(lines,name='design.epru')=>new File([lines.join('\n')],name);
async function test(){
 const entry=file([...first,...lib,...after]),meta=file(['{}'],'project2.json');
 const pkg=await z.resolve({name:'folder',folder:[meta,entry]});a.equal(pkg.entry,'design.epru');a.equal(pkg.placement.pads.length,1);a.equal(pkg.placement.title,'测试 A');a.equal((await pkg.file.text()).includes('wrong'),false);
 a.equal((await z.resolve(entry)).placement.pads[0].netName,'BAT');await a.rejects(z.resolve({name:'folder',folder:[meta]}),/没有可读板图/);await a.rejects(z.resolve(file(sch)),/没有 PCB/);
 a.equal(top.componentModels[0].heightSource,'器件型号标称值');a.equal(q.parse('检查 U7 上盖，内腔 10 mm，支柱 2 mm',top,stack.positions(top,top.componentModels)).ref,'U7');
 console.log('PASS Pro V3 board isolation, deleted pads, footprint/device metadata, nominal height, net mapping, plated slots and missing PCB');
}
if(require.main===module)test().catch(e=>{console.error(e);process.exitCode=1});
module.exports={stream,first,lib,sch};
