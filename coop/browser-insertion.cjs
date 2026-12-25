'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {sha}=require('./fixtures.cjs');
module.exports=async function({p,channel,dl,wait,noOverflow,tourReady}){
 const snap=async label=>{if(process.env.FB_TRIAL_SCREEN)await p.locator('#trialDialog').screenshot({path:path.join(process.env.FB_TRIAL_SCREEN,channel+'-'+label+'.png')})};
 const trialFrame=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(document.getElementById('trialCanvas').toDataURL()))))); const redComponents=()=>p.evaluate(()=>{
  const c=document.getElementById('trialCanvas'),{data,width:w,height:h}=c.getContext('2d').getImageData(0,0,c.width,c.height),seen=new Uint8Array(w*h),out=[];
  const red=i=>{const r=data[i*4],g=data[i*4+1],b=data[i*4+2];return r>85&&r>g*1.8&&r>b*1.8&&g<105};
  for(let i=0;i<w*h;i++){if(seen[i]||!red(i))continue;const q=[i];seen[i]=1;let sumX=0,sumY=0,n=0;for(let k=0;k<q.length;k++){const z=q[k],x=z%w,y=(z/w)|0;sumX+=x;sumY+=y;n++;for(const j of [x?z-1:-1,x+1<w?z+1:-1,y?z-w:-1,y+1<h?z+w:-1])if(j>=0&&!seen[j]&&red(j)){seen[j]=1;q.push(j)}}if(n>12)out.push({x:sumX/n,y:sumY/n,n})}
  return out.sort((a,b)=>b.n-a.n).slice(0,12);
 });
 const exportTrial=async()=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click('#trialExport')]);return {name:d.suggestedFilename(),data:JSON.parse(fs.readFileSync(await d.path(),'utf8'))}};
 const status=()=>p.getAttribute('#trialStatus','data-status');
 const phase=async t=>p.waitForFunction(t=>document.getElementById('trialPhase').textContent.includes(t),t);
 const sample=key=>p.click(`[data-trial="${key}"]`);
 const apply=async value=>{await p.fill('#trialHeight',value);await p.click('#trialApply')};
 await p.setViewportSize({width:1360,height:950});await p.reload();await tourReady(1);await p.click('#trialOpen');assert.equal(await status(),'blocked');assert.match(await p.innerText('#trialPair'),/PCB.*内圆角/);
 await sample('long');await phase('起始');const initial=await trialFrame();assert(initial.length>10000);assert.equal(await status(),'blocked');assert.match(await p.innerText('#trialStatic'),/六项静态检查通过/);
 await p.click('#trialPlay');await p.waitForFunction(()=>document.getElementById('trialSlider').valueAsNumber>25);await p.click('#trialPlay');await phase('暂停');const paused=await trialFrame();assert.notEqual(paused,initial);assert.equal(await trialFrame(),paused);
 await p.press('#trialSlider','Home');await phase('起始');await p.press('#trialSlider','ArrowRight');await phase('暂停');await p.click('#trialPlay');await phase('首次接触');
 assert.equal(await p.innerText('#trialDistance'),'5.400 mm');assert.equal(await p.inputValue('#trialSlider'),'1000');assert(!await p.isVisible('#trialFailure'));await snap('long');
 const centerOfMarker=async()=>{const a=await redComponents(),m=a.find(x=>x.n>40&&x.n<1000);assert(m,channel+' contact marker must be identifiable in the 3D canvas');return m};
 const box=await p.locator('#trialCanvas').boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2;
 const dragCanvas=async(dx,dy)=>{await p.mouse.move(cx,cy);await p.mouse.down();await p.mouse.move(cx+dx,cy+dy,{steps:8});await p.mouse.up();await trialFrame()};
 let marker=await centerOfMarker();await dragCanvas(40,0);let moved=await centerOfMarker();assert(moved.x>marker.x+8,channel+' right drag should move the near-side contact marker right');
 await p.click('#trialHome');await trialFrame();marker=await centerOfMarker();await dragCanvas(0,40);moved=await centerOfMarker();assert(moved.y>marker.y+8,channel+' down drag should move the near-side contact marker down');
 await p.click('#trialHome');await trialFrame();console.log(channel,'mouse drag follows pointer on both axes',marker,moved);
 const stopped=await trialFrame();assert.notEqual(stopped,paused);await p.click('#trialEnd');await phase('跳过');assert.equal(await p.innerText('#trialDistance'),'0.000 mm');assert.equal(await p.innerText('#trialDistanceLabel'),'终位（已跳过路径）');assert.equal(await status(),'blocked');assert.notEqual(await trialFrame(),stopped);await snap('terminal');
 await p.click('#trialEnd');await phase('首次接触');assert.equal(await p.innerText('#trialDistanceLabel'),'距落座');assert.equal(await trialFrame(),stopped);await p.press('#trialCanvas','ArrowRight');assert.notEqual(await trialFrame(),stopped);await p.click('#trialHome');assert.equal(await trialFrame(),stopped);
 const long=await exportTrial();assert.match(long.name,/FB-02C-演示-长母座/);assert.equal(long.data.scenario,'long');assert.equal(long.data.first.window,'J1');assert.equal(long.data.first.boardZ,8.4);assert.equal(long.data.first.overlap,1);assert(long.data.staticPass);
 // Wheel anchoring is checked against the actual contact marker, not just the percentage label.
 const zoomText=()=>p.innerText('#trialZoom');
 const expectZoom=rate=>p.waitForFunction(rate=>document.getElementById('trialZoom').textContent===rate,rate,{timeout:3000});
 const wheel=async delta=>{await p.mouse.wheel(0,delta);await p.waitForTimeout(190);await trialFrame()};
 const baseMark=await centerOfMarker(),size=await p.locator('#trialCanvas').evaluate(c=>[c.width,c.height]);
 await p.mouse.move(box.x+baseMark.x*box.width/size[0],box.y+baseMark.y*box.height/size[1]);
 await wheel(-300);assert(parseInt(await zoomText())>100);
 const enlarged=await centerOfMarker();assert(Math.hypot(enlarged.x-baseMark.x,enlarged.y-baseMark.y)<5);
 assert.notEqual(await trialFrame(),stopped);await snap('zoom');
 await wheel(300);assert.equal(await zoomText(),'100%');
 await p.click('#trialPlus');await expectZoom('125%');
 await p.click('#trialMinus');await expectZoom('100%');
 await p.keyboard.down('Shift');await dragCanvas(36,12);await p.keyboard.up('Shift');
 assert((await centerOfMarker()).x>baseMark.x+25);
 await p.click('#trialZoom');assert.equal(await trialFrame(),stopped);
 const poses=new Set();
 for(const [key,label] of Object.entries({front:'正面',back:'背面',left:'左侧',right:'右侧',top:'板顶',bottom:'壳底'})){
  await p.selectOption('#trialDirection',key);const image=await trialFrame();assert(image.length>8000);poses.add(sha(image));
  assert((await p.innerText('#trialFacing')).includes(label));assert.equal(await p.innerText('#trialDistance'),'5.400 mm');
 }
 assert.equal(poses.size,6);await p.press('#trialCanvas','=');await expectZoom('125%');
 await p.dblclick('#trialCanvas');assert.equal(await trialFrame(),stopped);assert.equal(await zoomText(),'100%');
 assert.deepEqual((await exportTrial()).data,long.data);
 console.log(channel,'six directions, anchored zoom, pan, double-click reset and report invariance OK');
 for(const width of [320,375,768,920,1360]){
  await p.setViewportSize({width,height:950});await noOverflow();assert(await p.locator('#trialDialog').evaluate(d=>d.scrollWidth<=d.clientWidth));
  const aligned=await p.locator('#trialDirection').evaluate(menu=>{
   const label=menu.parentElement.getBoundingClientRect(),hit=menu.getBoundingClientRect();
   const coversLabel=['top','bottom','left','right'].every(edge=>Math.abs(label[edge]-hit[edge])<=1.1);
   const center=rect=>rect.top+rect.height/2;
   return coversLabel&&['trialHome','trialZoom'].every(id=>Math.abs(center(hit)-center(document.getElementById(id).getBoundingClientRect()))<2);
  });
  assert(aligned,channel+' camera controls and direction hit area at width '+width);
  if(width===375)await snap('mobile');
 }
 await sample('short');assert.equal(await status(),'clear');await p.click('#trialPlay');await phase('已落座');assert.equal(await p.innerText('#trialDistance'),'0.000 mm');assert(await p.isHidden('#trialEnd'));await snap('short');
 const short=await exportTrial();assert(short.data.staticPass);assert.equal(short.data.first,null);assert.deepEqual(short.data.windowGeometry[0].box,long.data.windowGeometry[0].box);assert.equal(short.data.boardSHA256,long.data.boardSHA256);assert.notEqual(long.name,short.name);
 await p.click('#trialClose');await p.click('#skip');await wait();await p.click('[data-choice=area]');await p.click('[data-view=plan]');
 const dxf=await dl('download'),original=JSON.parse(await dl('report'));assert.equal(original.verticalInsertion.status,'pending');assert.equal(original.verticalInsertion.checked,15);assert.equal(original.verticalInsertion.missing.length,16);assert.equal(original.verticalInsertion.schemeSHA256,sha(dxf));
 await p.click('#partsToggle');await p.selectOption('#copperLayer','16');await p.click('#xrayToggle');assert.deepEqual(JSON.parse(await dl('report')),original);
 await p.click('#trialSummary');assert.equal(await status(),'pending');await p.click('#trialEditor summary');const index=await p.locator('#trialRef option').evaluateAll(a=>a.find(o=>o.textContent.startsWith('J1 ·')).value);await p.selectOption('#trialRef',index);await apply('101');assert.equal(await status(),'pending');await apply('3.6');assert.equal(await status(),'blocked');await p.click('#trialStop');await phase('首次接触');await snap('manual');
 const now=await exportTrial();assert.equal(now.data.first.ref,'J1');assert.equal(now.data.checked,16);assert.equal(now.data.missing.length,15);assert.equal(now.data.stop,3.4);assert.equal(now.data.manual[0].height,3.6);assert.equal(now.data.schemeSHA256,sha(dxf));
 await sample('short');assert.deepEqual((await exportTrial()).data.manual,[]);await sample('current');assert.equal(await p.inputValue('#trialHeight'),'3.6');await p.click('#trialClose');assert.match(await p.innerText('#trialRisk'),/受阻/);assert.deepEqual(await dl('download'),dxf);
 const updated=JSON.parse(await dl('report'));assert.deepEqual(updated.alternatives,original.alternatives);const {warning,...trial}=now.data;assert.deepEqual(updated.verticalInsertion,trial);
 await p.click('#trialOpen');await p.click('#trialEditor summary');await p.selectOption('#trialRef',index);await apply('');assert.equal(await status(),'pending');await p.click('#trialClose');assert.deepEqual(JSON.parse(await dl('report')),original);
 await p.click('#trialOpen');await p.click('#trialEditor summary');await p.selectOption('#trialRef',index);await apply('3.6');await p.press('#trialHeight','Escape');await p.waitForSelector('#trialDialog',{state:'hidden'});
 await p.click('[data-view=solid]');await p.click('#heights summary');await p.fill('#z-wallHeight','9');await p.press('#z-wallHeight','Tab');assert.match(await p.innerText('#trialRisk'),/4.400/);await p.click('#defaultZ');assert.match(await p.innerText('#trialRisk'),/3.400/);
 await p.click('[data-board="1"]');await wait();await p.click('#trialOpen');assert.equal(await status(),'pending');assert(await p.isHidden('#trialEditor'));assert.match(await p.innerText('#trialNotes'),/只能检查板体/);await p.click('#trialClose');
 await p.click('[data-board="0"]');await wait();assert.deepEqual((JSON.parse(await dl('report'))).verticalInsertion.manual,[]);
 console.log(channel,'vertical insertion, scrub/pause/replay, hit and terminal frames, five widths, missing data, isolated height edits, reports, DXF and 3D controls OK');
};
