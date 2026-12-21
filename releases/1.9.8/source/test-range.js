'use strict';
const a=require('node:assert/strict'),stack=require('./stack'),range=require('./range'),question=require('./question');
const part=(id,height)=>({id,height,origin:'测试尺寸'}),tol=Object.fromEntries(range.keys.map(k=>[k,.05]));
const options={lid:8,board:1.6,clearance:.2,tolerances:tol,top:[part('D8',2.2),part('R8',.6)],bottom:[part('C7',1.8),part('R7',.6),part('J8',2)]};
const calc=changes=>range.evaluate({...options,...changes});
const one=calc();a.equal(one.state,'feasible');a.deepEqual([one.min,one.max,one.minLid,one.increase,one.balanced.post],[2.3,3.8,6.5,0,3.05]);a.deepEqual(one.top.refs,['D8']);a.deepEqual(one.bottom.refs,['J8']);a.equal(one.balanced.top.worst,.95);a.equal(one.balanced.bottom.worst,.95);
a.equal(calc({candidate:3}).trial.top.worst,1);a.equal(calc({candidate:3}).trial.bottom.worst,.9);a.equal(calc({candidate:3.801}).trial.fits,false);
const near=calc({lid:6.5});a.equal(near.min,near.max);a.equal(near.balanced.post,2.3);a.equal(near.balanced.top.worst,.2);a.equal(near.balanced.bottom.worst,.2);
const none=calc({lid:6});a.equal(none.state,'infeasible');a.equal(none.increase,.5);a.equal(none.balanced,null);
a.equal(calc({clearance:0,tolerances:null,lid:5.8}).increase,.002);a.equal(calc({clearance:0,tolerances:null,lid:5.802}).min,2.001);
const unknown=calc({top:[part('A',null)],bottom:[part('B',null)]});a.equal(unknown.state,'pending');a.equal(unknown.missing.length,2);a.equal(unknown.min,undefined);a.equal(unknown.balanced,undefined);
a.equal(calc({top:[part('D',2),part('D2',2)]}).top.refs.length,2);
a.equal(calc({bottom:[part('R',0)]}).state,'pending');a.equal(calc({top:[part('D',.05)]}).state,'pending');
a.equal(calc({bottom:[{id:'底面',height:0,envelope:true}]}).min,.25);
for(const v of [{board:0},{lid:null},{clearance:-1},{tolerances:{...tol,post:''}},{tolerances:{...tol,lid:8}},{candidate:.04},{top:[]}])a.throws(()=>calc(v));
// Independent check with the single-side solver including the first inadmissible micrometre.
for(let i=0;i<2500;i++){
 const value=n=>n/1000,at=value(100+(i*73)%3000),ab=value(100+(i*97)%3000),board=value(300+i%2000),lid=value(2500+(i*157)%8000),clearance=value(i%123),tolerances=Object.fromEntries(range.keys.map((k,j)=>[k,value((i*7+j*19)%89)]));
 const input={top:[part('T',at)],bottom:[part('B',ab)],lid,board,clearance,tolerances};const r=range.evaluate(input),t=tolerances;
 const passes=(p,h)=>{const tg=stack.solve([h,p,board,at],[t.lid,t.post,t.board,t.top]).worst,bg=stack.solve([p,ab],[t.post,t.bottom],'bottom').worst;return Math.min(tg,bg)>0&&Math.min(tg,bg)>=clearance};
 if(r.state==='feasible'){
  a.ok(passes(r.min,lid)&&passes(r.max,lid)&&passes(r.balanced.post,lid));a.ok(!passes(r.min-.001,lid)&&!passes(r.max+.001,lid));
 }else{a.ok(!passes(r.min,lid));a.equal(r.balanced,null);a.ok(r.increase>0)}
 a.ok(passes(r.min,r.minLid));a.ok(!passes(r.min,r.minLid-.001));
}
const board={pads:[],lines:[],vias:[]},parts=[{id:'C7',side:'bottom'}];
const ask=q=>question.parse(q,board,parts),prompt='我的外壳内腔高度只有 8 mm，帮我算算应该选多高的支柱，才能保证上下两面的元件都不会发生干涉。';
a.equal(ask(prompt).range,true);a.equal(ask(prompt).dimensions.lid,8);a.equal(ask('内腔8，支柱3，检查 C7').range,undefined);
a.deepEqual(ask('反求支柱，内腔 8 mm，板厚1.6，每面预留0.2，各项公差±0.05').dimensions,{lid:8,board:1.6,clearance:.2,tol:.05});
for(const q of ['反求支柱，C7高2','反求支柱，内腔8cm','支柱选多高，内腔8，顶面留0.4，底面留0.1'])a.throws(()=>ask(q));
const relay=changes=>question.external(JSON.stringify({ticket:'Q',net:null,ref:null,assembly:true,...changes}),'Q',board,parts,prompt);
a.equal(relay().range,true);for(const obj of [{ref:'C7'},{assembly:false},{post:2.3}])a.throws(()=>relay(obj));
const mounting={...board,external:true,mountingRefs:[{ref:'R1',layer:1},{ref:'U8',layer:2}],componentModels:[{ref:'R1',layer:1,height:1}]};
const face=(pcb,side='top')=>range.parts(pcb,[],side);
a.equal(face(mounting)[0].height,1);a.equal(face(mounting,'bottom')[0].height,null);
a.equal(face(board,'bottom')[0].envelope,true);a.equal(calc({bottom:face(board,'bottom')}).state,'pending');
const same={...mounting,mountingRefs:[...mounting.mountingRefs,...mounting.mountingRefs]};
for(const side of ['top','bottom']){const rows=face(same,side);a.equal(rows.length,1);a.equal(rows[0].duplicate,true);a.equal(rows[0].height,null);a.equal(calc({[side]:rows}).state,'pending')}
a.equal(calc({lid:1}).max,-3.2);a.equal(calc({lid:6.499}).increase,.001);
for(const text of ['帮我算算支柱3mm时C7的间隙','算算 C7 的底壳间隙，支柱 3 mm','支柱 3 mm 底壳间隙有多少']){const p=ask(text);a.equal(p.side,'bottom');a.equal(p.range,undefined);a.equal(p.dimensions.post,3)}
for(const text of ['内腔8，支柱高度建议选几毫米？','内腔8，支柱3，两面能装下吗','内腔8，支柱3，顶面和底面同时会发生干涉吗？'])a.equal(ask(text).range,true);
for(const text of ['反求支柱，内腔8，底面留隙0.5','反求支柱，内腔8，顶面间隙为0.2','反求支柱，内腔8，底面公差0.1'])a.throws(()=>ask(text));
console.log('PASS range, 2500 forward comparisons, edge contacts, missing data, tolerance, natural questions and relay');
