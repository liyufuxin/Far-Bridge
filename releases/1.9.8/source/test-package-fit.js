'use strict';
const a=require('node:assert/strict'),fs=require('node:fs');
const fit=require('./package-fit'),stack=require('./stack'),questions=require('./question'),range=require('./range');
const text=fs.readFileSync('samples/Tall.epru','utf8');
function parse(s){const p=require('./pro-project').index(s),d=p.select(p.boards[0]);return require('./formats').read('Tall.epcb2',d.source,d)}
const board=parse(text),models=board.componentModels,top=stack.positions(board),bottom=stack.positions(board,[],'bottom'),parts=top.concat(bottom);
const ask=q=>questions.parse(q,board,parts);
const cap=top.find(m=>m.id==='C1'),jack=top.find(m=>m.id==='J1');
a.equal(cap.height,35);a.equal(cap.diameter,16);a.match(cap.origin,/标称/);a.equal(fit.style(cap),'cap');a.equal(fit.style(jack),'port');a.equal(board.thickness,1.6);
const pos=fit.locate(board,models,'C1','top');a.ok(Math.abs(pos.x-13)<1e-5&&Math.abs(pos.y-14)<1e-5);a.equal(fit.locate(board,models,'C1','bottom'),null);
a.equal(fit.locate(board,models.concat(models),'C1','top'),null);a.equal(fit.locate(board,models,'D99','top'),null);
const stripped=parse(text.replace('CAP-SMD_D16-H35','CAP-SMD_D16'));a.equal(stack.positions(stripped).find(m=>m.id==='C1').height,null);
for(const transform of ['600,600,0,0,90,0,0,0,0','600,600,0,0,0,0,0,0,-25','not a placement','600,600,0,0,0,90,0,0,0']){
 const x=parse(text.replace(/(.*"parentId":"cC1","key":"Designator".*)/,'$1\n'+JSON.stringify({type:'ATTR',id:'pose'})+'||'+JSON.stringify({parentId:'cC1',key:'3D Model Transform',value:transform})+'|'));
 const c=stack.positions(x).find(m=>m.id==='C1');a.equal(c.height,null);a.equal(c.nominal,35);a.match(c.heightSource,/待核对/);
}
for(const title of ['CAP-SMD_D16-H35-H40','CAP-SMD_D16-H0','HEADER-H2X10','CAP-SMD_D16-P2.54'])a.equal(stack.positions(parse(text.replace('CAP-SMD_D16-H35',title))).find(m=>m.id==='C1').height,null);
const r=stack.solve([36,3,1.6,35]),input={x:13,y:14,diameter:16,reserve:2,lead:1};
const cyl=(o={},result=r,ps=parts)=>fit.cylinder({...input,...o},board,ps,'C1',result);
const data=cyl();a.equal(data.edge,5);a.equal(data.above,-5.6);a.equal(data.leadGap,2);a.equal(data.neighbors.length,2);a.equal(data.neighbors[0].ref,'R1');a.ok(Math.abs(data.neighbors[0].gap-1.12414)<.0001);
a.equal(cyl({x:8}).edge,0);a.equal(cyl({x:7}).edge,-1);a.equal(cyl({y:16,diameter:18}).neighbors[0].gap,0);a.ok(cyl({diameter:19}).neighbors[0].gap<0);a.equal(cyl({reserve:''}).above,null);a.equal(cyl({lead:''}).leadGap,null);
a.equal(cyl({lead:3}).leadGap,0);a.equal(cyl({lead:4}).leadGap,-1);a.equal(cyl({},null).above,null);
const rt=stack.solve([36,3,1.6,35],[.05,.1,.05,.2]);a.equal(cyl({},rt).leadGap,null);a.equal(cyl({leadTol:.2},rt).leadGap,1.7);a.equal(cyl({leadTol:.2},rt).above,-6);
a.deepEqual(cyl({},r,[...top,{id:'F1'}]).missing,['F1']);a.throws(()=>cyl({},r,[{id:'C1',duplicate:true}]));
for(const o of [{diameter:0},{x:''},{y:NaN},{reserve:-2},{lead:1,leadTol:2}])a.throws(()=>cyl(o));
const v={windowX:12,windowY:6,plugX:11,plugY:5,offsetX:.2,offsetY:.1,wall:1.5,face:8,reach:1,free:22,needed:28};
const port=(o={},ref={side:'top',lid:13,board:1.6,post:3})=>fit.port({...v,...o},ref);
const p=port();a.deepEqual([p.x,p.y,p.recess,p.engagement,p.outside],[.3,.4,1.9,-.9,-6]);a.deepEqual(p.missing,[]);
a.equal(port({offsetX:.5}).x,0);a.equal(port({offsetY:.6}).y,-.1);a.equal(port({free:0}).outside,-28);a.equal(port({free:28}).outside,0);
a.equal(port({reach:1.9}).engagement,0);a.equal(port({wall:0}).engagement,.6);a.equal(port({face:10}).recess,-.1);a.equal(port({},null).engagement,null);a.equal(port({},null).x,.3);
a.equal(port({face:2},{side:'bottom',post:3}).recess,2.5);a.equal(port({},{side:'top',lid:2,board:1.6,post:3}).engagement,null);
for(const k of Object.keys(v))a.deepEqual(port({[k]:''}).missing,[k]);for(const k of ['windowX','plugY','offsetX','wall','reach','face','free'])a.throws(()=>port({[k]:-.1}));
a.equal(ask('查看 J1 尺寸').sizeOnly,true);a.equal(ask('哪些元件缺高度').missingHeights,true);a.equal(ask('检查 J1 立式 Type-C 开窗，内腔13，支柱3').special,'port');a.equal(ask('检查 J1 开窗').confirmDirection,true);a.equal(ask('检查 C1 大电容').special,'cap');a.equal(ask('哪个元件导致外壳装不上？内腔36，支柱3').locate,true);
for(const q of ['检查 C1 大电容外径19','检查 J1 卧式接口开窗','检查 J99 开窗','检查立式接口开窗'])a.throws(()=>ask(q));
const solve=o=>range.evaluate({top,bottom,board:1.6,lid:36,candidate:3,...o});
const fail=solve({});a.equal(fail.state,'infeasible');a.equal(fail.minLid,37.202);a.equal(fail.increase,1.202);a.equal(fail.trial.top.nominal,-3.6);a.equal(fit.targets(fail)[0].ref,'C1');a.equal(fit.targets(fail)[0].risk,true);
a.equal(fit.targets(solve({lid:40}))[0].risk,false);a.equal(fit.targets(solve({candidate:null}))[0].gap,null);a.deepEqual(fit.targets(solve({top:stack.positions(stripped)})),[]);
const modified=solve({top:top.map(m=>m.id==='C1'?{...m,height:32,origin:'手动输入',original:35}:m)});a.equal(fit.targets(modified)[0].source,'手动输入');a.equal(cap.height,35);
console.log('PASS size metadata, ambiguous transform, 35 mm capacitor, overlap, tolerance, cable, opening, two faces, unknown heights, fit and manual sources');
