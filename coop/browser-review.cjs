'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const D=require('../case-dxf'),{sha}=require('./fixtures.cjs');
module.exports=async function testReview({p,click,wait,dl,noOverflow,frame,file,channel}){
 const at=i=>p.waitForFunction(i=>example?.twin===i&&state&&selected,i);
 const read=()=>p.evaluate(()=>reviewNow());
 const focus=ref=>p.click(`[data-window="${ref}"]`);
 const board=i=>file(`双接口改版/FB-02C-${i}-仅机械测试.epcb2`);
 const lock=async()=>{await p.click('#pcbBrief summary');await p.click('#reviewStart');await p.waitForSelector('#reviewPanel:visible')};
 const confirm=async ref=>{await focus(ref);await p.click('#portEdit');assert(!await p.isChecked('#portConfirm'));await p.check('#portConfirm');await click('#portKeep')};
 const swap=async letter=>{
  const hash=sha(fs.readFileSync(board(letter)));
  await p.click(await p.isVisible('#reviewSwap')?'#reviewSwap':'#changePCB');await p.waitForSelector('#revisionGoal:visible');
  await p.setInputFiles('#newPCB',board(letter));await p.waitForFunction(hash=>example?.hash===hash&&state&&selected&&!!reviewNow()?.board,hash);
 };
 const set=async width=>{await p.setViewportSize({width,height:1150});await noOverflow()};
 const screenshot=async label=>{
  if(!process.env.FB_SCREEN)return;
  if(!await p.isVisible('#reviewChecks'))await p.click('#reviewDetail summary');
  await p.evaluate(()=>document.getElementById('reviewPanel').scrollIntoView({block:'start'}));await frame();
  const dest=path.join(process.env.FB_SCREEN,channel+'-review-'+label);
  await p.locator('#reviewPanel').screenshot({path:dest+'.png'});
  const clip=await p.evaluate(()=>{
   const a=document.getElementById('reviewPanel').getBoundingClientRect(),b=document.getElementById('portResult').getBoundingClientRect();
   return {x:Math.max(0,a.x-10),y:Math.max(0,a.y-10),width:Math.min(innerWidth,a.width+20),height:b.bottom-a.top+20};
  });
  if(clip.height+clip.y<1150)await p.screenshot({path:dest+'-full.png',clip});
 };
 const obj=(name,buffer)=>({name,mimeType:'application/octet-stream',buffer});
 const importTask=async (letter,task,fail)=>{
  await p.setInputFiles('#pair',[obj('PCB-'+letter+'.epcb2',fs.readFileSync(board(letter))),obj('改版任务.json',task)]);
  if(fail){await p.waitForSelector('#alert:visible');assert.match(await p.innerText('#alert'),fail);assert(!await p.isVisible('#reviewPanel'));return}
  await wait();await p.waitForSelector('#reviewSwap:visible');assert.equal((await read()).board,null);
 };
 await set(1340);await p.click('#twinDemo');await at(0);await p.click('#twinNext');await at(1);await click('#twinNext');
 await p.click('#twinWrong');await at(3);assert.equal((await read()).mechanicalPass,false);await click('#twinNext');
 const wrong=await read();assert(wrong.mechanicalPass&&!wrong.accepted);assert.equal(wrong.board.pitch,10.7);assert.deepEqual(wrong.board.checks.map(q=>q.dx),[0,.2]);
 assert.match(await p.innerText('#reviewName'),/移动了应保留的 J3/);assert.match(await p.innerText('#verdict'),/局部装配通过，原改版要求尚未满足/);
 assert(await p.isDisabled('#download'));const fail=JSON.parse(await dl('report')).pcbReview;assert.equal(fail.accepted,false);assert.equal(fail.board.pitch,10.7);assert(fail.mechanicalPass);assert.equal(fail.originalWindows.length,2);assert.match(await p.innerText('#reviewHelp'),/恢复原位/);
 await screenshot('D');for(const width of [320,390,768,1340]){await set(width);if(width===390)await screenshot('phone')}
 await click('#twinNext');await at(1);assert(!await p.isVisible('#reviewPanel'));await lock();
 assert.equal((await read()).target.move,'J1');const task=await dl('reviewSave');assert.deepEqual(task,fs.readFileSync(file('双接口改版/改版任务-J1.json')));
 await focus('J3');assert(!await p.isVisible('#pcbBrief'));assert.match(await p.innerText('#webAdvice'),/锁定移动 J1/);
 await p.click('#tour');await p.waitForSelector('#guide:visible');await click('#skip');assert.equal((await read()).target.move,'J1');
 await p.click('#twinNext');await at(2);assert.equal((await read()).accepted,false);assert((await read()).board.ok);assert(await p.isDisabled('#download'));
 await click('#twinNext');const good=await read();assert(good.accepted);assert.equal(good.board.pitch,wrong.board.pitch);assert.deepEqual(good.board.checks.map(q=>q.dx),[-.2,0]);
 assert(!await p.isDisabled('#download'));await screenshot('C');const pass=JSON.parse(await dl('report')).pcbReview;
 assert(pass.accepted&&pass.mechanicalPass);assert.equal(pass.after,sha(fs.readFileSync(board('C'))));assert.deepEqual(pass.source,fail.source);
 await p.fill('#minWall','0.9');await wait();assert((await read()).mechanicalPass);assert(!(await read()).accepted);assert(await p.isDisabled('#download'));assert.match(await p.innerText('#reviewHelp'),/复核下限降低/);
 await p.fill('#minWall','1');await wait();assert((await read()).accepted);
 await p.click('#reviewStop');assert(!await p.isVisible('#reviewPanel'));assert.equal(JSON.parse(await dl('report')).pcbReview,null);
 await importTask('C',task,/原 PCB/);await importTask('B',Buffer.from(task.toString().replace('J1','J4')),/已变/);
 await importTask('B',task);assert.match(await p.innerText('#reviewAction'),/查看 J1 开孔/);await p.click('#reviewAction');assert.equal(await p.evaluate(()=>activePort().ref),'J1');await swap('C');await p.click('#reviewAction');assert.equal(await p.evaluate(()=>activePort().ref),'J1');await click('#portAlign');assert((await read()).accepted);
 await swap('D');assert.deepEqual((await read()).board.checks.map(q=>q.dx),[0,.2]);assert(!(await read()).accepted);
 await click('#goBack');assert((await read()).accepted);await click('#goBack');assert.equal((await read()).board,null);
 await p.click('#reviewStop');await focus('J3');await lock();assert.equal((await read()).target.move,'J3');
 await swap('D');await click('#portAlign');assert((await read()).accepted);assert(!await p.isDisabled('#download'));
 // User-defined windows require a fresh, independent confirmation on both boards.
 const drawing=D.read(JSON.parse(task).data.caseDXF);for(const q of D.windows(drawing))q.mode='user';
 await p.setInputFiles('#pair',[obj('B.epcb2',fs.readFileSync(board('B'))),obj('checked.dxf',Buffer.from(D.write(drawing)))]);await wait();
 await confirm('J3');await confirm('J1');await lock();const user=await dl('reviewSave');await importTask('B',user);
 assert(await p.isDisabled('#changePCB')&&await p.isDisabled('#reviewSwap'));await p.click('#reviewAction');assert.equal(await p.inputValue('#portRef'),'J1');await p.click('#portCancel');await confirm('J3');assert(await p.isDisabled('#changePCB'));await confirm('J1');
 assert(!await p.isDisabled('#reviewSwap'));await swap('C');await click('#portAlign');assert(!(await read()).accepted);assert(await p.isDisabled('#download'));
 await confirm('J3');assert(!(await read()).accepted);await confirm('J1');assert((await read()).accepted);
 console.log(channel,'C/D contrast, blocked export, reports, limits, undo, new session, wrong PCB, changed task, reverse lock, original and revised user checks OK');
};
