'use strict';
const assert=require('node:assert/strict'),D=require('../case-dxf'),{sha}=require('./fixtures.cjs');
module.exports=async function testTwins({p,click,wait,dl,upload,noOverflow,frame,file,channel}){
 const fs=require('node:fs'),path=require('node:path');
 const at=async stage=>p.waitForFunction(stage=>state&&selected&&example.twin===stage,stage);
 const get=()=>p.evaluate(()=>({windows:portsNow(),port:selected.r.port,pass:selected.pass,active:activePort().ref,pending:state.opts.reviewWindow,change:example.change?.moves}));
 const save=async tag=>{
  await frame();if(process.env.FB_SCREEN)await p.locator('#portResult').screenshot({path:path.join(process.env.FB_SCREEN,channel+'-twins-'+tag+'.png')});
 };
 const set=async width=>{await p.setViewportSize({width,height:1040});await noOverflow()};
 const focus=ref=>p.click(`[data-window="${ref}"]`);
 const edit=async()=>{await p.click('#portEdit');assert(!await p.isChecked('#portConfirm'));await p.check('#portConfirm');await click('#portKeep')};
 const filename=async()=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click('#report')]);return d.suggestedFilename()};
 const aFile=file('双接口改版/FB-02C-A-仅机械测试.epcb2');
 const load=async bytes=>{await p.setInputFiles('#pair',[{name:'A.epcb2',mimeType:'application/octet-stream',buffer:fs.readFileSync(aFile)},{name:'A.dxf',mimeType:'application/dxf',buffer:bytes}]);await wait()};
 await set(1340);await p.click('#twinDemo');await at(0);const a=await get();assert(a.pass);assert.equal(a.port.pairs[0].worst,2.5);
 assert.match(await p.inputValue('#task'),/J1、J3/);assert.match(await p.innerText('#facts'),/2 \/ 2/);
 const original=await dl('download');assert.deepEqual(original,fs.readFileSync(file('双接口改版/双接口-A.dxf')));assert.deepEqual(D.windows(D.read(original.toString())),a.windows);await save('A');
 await p.click('[data-view=plan]');assert.match(await p.innerText('#diagram'),/J3/);await p.click('[data-view=solid]');
 await p.click('#twinNext');await at(1);let b=await get();assert(!b.pass);assert.deepEqual(b.windows,a.windows);assert.equal(b.port.items[0].along,-1.8);assert(b.port.items[1].ok);
 assert.deepEqual(b.change.map(q=>q.delta),[2,0]);assert.match(await p.innerText('#changeNote'),/J3 原位/);
 await click('#twinNext');b=await get();assert(!b.pass);assert.equal(b.port.items[0].du,0);assert.equal(b.port.pairs[0].shortfall,.1);assert.deepEqual(a.windows[1],b.windows[1]);
 assert.match(await p.innerText('#webAdvice'),/10.600/);assert.match(await p.innerText('#webTitle'),/还差 0.100/);assert(await p.isDisabled('#download'));assert.match(await p.innerText('#caseDiff'),/原壳未通过.*J1 改孔.*J3 孔位尺寸保留/);
 assert.match(await p.inputValue('#pcbTask'),/J1 整个封装沿 −X 移动至少 0.1 mm/);await focus('J3');assert.match(await p.inputValue('#pcbTask'),/J3 整个封装沿 \+X/);await focus('J1');
 assert.match(await filename(),/B版.*改孔后.*2孔复核中/);await save('B');
 await p.evaluate(()=>document.getElementById('portResult').scrollIntoView({block:'end'}));
 await p.setViewportSize({width:1340,height:1550});await p.evaluate(()=>document.getElementById('workbench').scrollIntoView({block:'start'}));await frame();
 if(process.env.FB_SCREEN)await p.screenshot({path:path.join(process.env.FB_SCREEN,channel+'-twins-workbench.png')});
 for(const w of [320,390,768,900]){await set(w);if(w===390)await save('phone')}
 await set(1340);await p.click('#pcbBrief summary');assert(await p.isVisible('#pcbTask'));await p.click('#copyPCB');await p.waitForFunction(()=>document.getElementById('copyStatus').textContent.length);await focus('J3');await p.click('#tour');await p.waitForSelector('#guide:visible');await click('#skip');assert.equal((await get()).active,'J3');
 await p.click('#twinNext');await at(2);assert.match(await filename(),/C版.*沿用原孔/);assert.equal((await get()).port.items[0].du,-.2);await click('#twinNext');const c=await get();assert(c.pass);assert.equal(c.port.pairs[0].worst,.7);assert.deepEqual(c.windows[1],a.windows[1]);assert.match(await p.innerText('#caseDiff'),/原壳未通过.*当前方案通过/);assert(!await p.isVisible('#pcbBrief'));await save('C');
 assert.match(await filename(),/C版.*改孔后.*2孔通过/);const proof=JSON.parse(await dl('report')),bytes=await dl('download');assert.deepEqual(bytes,fs.readFileSync(file('双接口改版/双接口-C-对齐后.dxf')));assert.deepEqual(proof.windows,c.windows);assert.deepEqual(proof.revision.current.unchanged,['J3']);assert.deepEqual(proof.revision.fixedWindows,b.windows);
 assert.equal(proof.revision.priorResults.port.pairs[0].worst,.5);assert.equal(proof.revision.initialResults.port.items[0].du,-.2);
 assert.equal(proof.alternatives.find(q=>q.id===proof.selected).dxfSHA256,sha(bytes));await upload(bytes);assert.match(await p.innerText('#message'),/六项通过/);
 const wrong=D.read(bytes.toString());wrong.extraPorts[0].box[0]+=.1;await upload(Buffer.from(D.write(wrong)));assert.match(await p.innerText('#message'),/拒绝回读/);
 await click('#goBack');assert.equal((await get()).active,'J3');await click('#goBack');assert.deepEqual((await get()).windows,a.windows);
 // Delete/re-create J3. The copied reference is excluded, all other anchors remain available.
 await focus('J3');await p.click('#portEdit');await click('#portRemove');assert.deepEqual((await get()).windows,[a.windows[0]]);
 await p.click('#portAdd');assert.equal(await p.locator('#portRef option[value="J1"]').count(),0);await p.selectOption('#portRef','J3');await p.click('#portTrial');assert(await p.isDisabled('#port-wall'));await click('#portApply');assert.deepEqual((await get()).windows,a.windows);
 await click('#portOffset');assert.deepEqual((await get()).windows[0],a.windows[0]);await click('#portAlign');assert.deepEqual((await get()).windows,a.windows);
 // Both marked user: independent reviews, shared elevations, switching side and removal.
 const user=D.read(original.toString());for(const o of D.windows(user))o.mode='user';const userDXF=Buffer.from(D.write(user));
 await load(userDXF);assert.deepEqual((await get()).pending,['J1','J3']);await edit();assert.deepEqual((await get()).pending,['J3']);assert(await p.isDisabled('#orig'));assert(await p.isDisabled('#download'));
 await click('#portAlign');assert.deepEqual((await get()).pending,['J3']);await focus('J3');await edit();assert(!(await get()).pending);assert((await get()).pass);assert(!await p.isDisabled('#orig'));
 await p.click('#portEdit');await p.click('#portMore summary');await p.check('#editShared');await p.fill('#port-wall','11');await p.check('#portConfirm');await click('#portKeep');assert.deepEqual((await get()).windows.map(q=>q.wall),[11,11]);assert.deepEqual((await get()).pending,['J1']);
 await p.click('#portEdit');await click('#portRemove');assert.deepEqual((await get()).pending,['J1']);assert(await p.isDisabled('#orig'));await edit();assert((await get()).pass);
 await load(userDXF);await p.click('#portEdit');await click('#portRemove');assert.deepEqual((await get()).pending,['J3']);assert.equal((await get()).active,'J3');await edit();assert((await get()).pass);
 await p.click('#portAdd');await p.selectOption('#portRef','J1');await p.click('#portTrial');await p.selectOption('#portSide','L');await click('#portApply');assert(!(await p.isVisible('#webPanel')));assert(!(await get()).pass);
 await focus('J3');const front=await frame();await focus('J1');assert.notEqual(await frame(),front);
 const many=D.read(original.toString());const list=Array.from({length:16},(_,i)=>({...many.port,ref:'P'+String(i).padStart(30,'0'),box:[10+2*i,11+2*i,4,7]}));
 await load(Buffer.from(D.write(require('./ports').apply(many,list))));assert(await p.isDisabled('#portAdd'));assert.equal(await p.locator('#portTabs button').count(),16);await set(320);await set(1340);
 console.log(channel,'twin A → B → C, partial repair, independent user checks, shared height, report, tamper, undo, 16 openings and narrow screens OK');
};
