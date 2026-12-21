'use strict';
const a=require('node:assert/strict'),s=require('./stack'),q=require('./question');
const solve=(post,part=1.45,tol=null)=>s.solve([post,part],tol,'bottom');
const test=solve(3,1.45,[.05,.05]);a.equal(test.gap,1.55);a.equal(test.worst,1.45);a.equal(test.loss,.1);a.deepEqual(test.toleranceOrder,['post','part']);a.equal(test.board,undefined);a.equal(test.lid,undefined);
a.equal(solve(1.45).status,'临界接触');a.equal(solve(1.4).gap,-.05);a.equal(solve(1.4).status,'底壳干涉');a.equal(solve(0).gap,-1.45);a.equal(solve(1.5,1.45,[.05,.05]).status,'极限干涉风险');a.equal(solve(1.55,1.45,[.05,.05]).status,'极限接触');
for(const args of [[-1],[3,0],[3,null],[3,' '],[3,2,[.05]],[3,2,[4,.05]],[3,2,[.05,2]],[3,2,[.05,.05,.05,.05]]])a.throws(()=>solve(...args));
for(let i=0;i<2000;i++){
 const post=100+i%101*32,part=50+(i*13)%1500,dp=i%50,dh=i%41;
 const r=solve(post/1000,part/1000,[dp/1000,dh/1000]);a.equal(r.gap,(post-part)/1000);a.equal(r.worst,(post-dp-part-dh)/1000);
}
const board={pads:[{layer:2,id:'R2.1'},{layer:12,id:'H1.1',drill:{}},{layer:1,id:'U7.3'}],lines:[],vias:[],external:true,componentModels:[{ref:'U7',layer:2,height:1.45,outline:[[[0,0],[3,0],[3,2],[0,2]]]},{ref:'#e1',layer:1,height:2.5}]};
const down=s.positions(board,[],'bottom'),up=s.positions(board),parts=up.concat(down);
a.deepEqual(down.map(p=>p.id),['U7','R2']);a.deepEqual(up.map(p=>p.id),['#e1']);a.equal(down[1].height,null);
const batch=s.batch(parts,'bottom',[1.5],[.05,.05]);a.equal(batch.total,2);a.equal(batch.rows.length,1);a.equal(batch.critical.worst,-.05);a.deepEqual(batch.missing,['R2']);a.equal(s.batch(parts,'bottom',[1.5],[.05,1.45]).invalid.length,1);
for(const [x,y,d,status] of [[1,1,1,'重叠'],[-.1,1,1,'重叠'],[-.5,1,1,'相切'],[-.501,1,1,undefined],[-.5,-.5,1,undefined],[10,1,1,undefined]]){
 const r=s.projection(parts,x,y,d);a.deepEqual(r.checked,['U7']);a.equal(r.hits[0]?.status,status);a.deepEqual(r.missing,['R2']);
}
for(const f of [['',2,1],[1,'',2],[1,1,0],[0,0,''],['1e2',0,1]])a.throws(()=>s.projection(parts,...f));
const ask=text=>q.parse(text,board,parts),request='检查 U7 与底壳的间隙，支柱 3 mm，各项公差 ±0.05 mm';
a.equal(ask(request).side,'bottom');a.deepEqual(ask(request).dimensions,{post:3,tol:.05});a.equal(ask('检查U7，支柱3毫米').side,'bottom');a.equal(ask('检查 #e1 上盖').side,'top');a.equal(ask('检查全部底面元件，支柱 1.5 mm').batch,true);a.equal(ask('检查全部顶面元件，内腔10，支柱3').batch,true);a.equal(ask('查 U7 高度').heightOnly,true);a.equal(ask('检查 R2 底壳，下凸高度 2.1 mm，支柱 3 mm').dimensions.part,2.1);
for(const text of ['检查 U7 上盖','检查 #e1 底壳','检查底面元件和顶面元件','检查全部底面元件，元件高2','检查U7支柱位置','检查全部元件，支柱3'])a.throws(()=>ask(text),text);
const relay=(text,extra={})=>q.external(JSON.stringify({ticket:'A',assembly:true,net:null,ref:'U7',...extra}),'A',board,parts,text);a.equal(relay(request).side,'bottom');a.equal(relay('检查全部底面元件，支柱 3',{ref:null}).batch,true);
for(const extra of [{ref:'#e1'},{ref:'R2'},{ref:null},{ref:'R8'},{assembly:false},{gap:22},{side:'top'}])a.throws(()=>relay(request,extra));a.throws(()=>relay('检查 U7 上盖'));a.throws(()=>relay('检查全部底面元件，支柱 3'));
console.log('PASS dual-side arithmetic, 2000 limit combinations, side matching, batch coverage, conservative post projection and model reply checks');
const fixture=require('./pro-project').index(require('fs').readFileSync('samples/Dual.epru','utf8'));
const doc=fixture.select(fixture.boards[0]),dual=require('./formats').read('Dual.epcb2',doc.source,doc);
const partsB=s.positions(dual,[],'bottom'),partsT=s.positions(dual);
a.equal(dual.thickness,1.6);a.equal(dual.pads.length,10);a.equal(partsB.length,3);a.equal(partsT.length,2);a.equal(partsB[0].id,'C7');
const result=s.batch(partsB,'bottom',[1.85],[.05,.05]);a.equal(result.critical.gap,.05);a.equal(result.critical.worst,-.05);a.deepEqual(result.missing,['J8']);a.deepEqual(s.projection(partsB,10,7,2).hits,[{ref:'C7',status:'重叠'}]);a.deepEqual(s.projection(partsB,5,5,2).hits,[]);

const repeated=s.positions({...board,componentModels:board.componentModels.concat(board.componentModels[0])},[],'bottom');
a.equal(repeated.find(m=>m.id==='U7').height,null);a.throws(()=>q.parse('检查U7，支柱3',board,repeated),/重复/);
