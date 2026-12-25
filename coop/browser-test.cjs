'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {examples,historical,run,sha,cfg}=require('./fixtures.cjs'),D=require('../case-dxf');
const {chromium}=require(process.env.FB_PLAYWRIGHT||'playwright');
const dest=path.resolve(process.argv[2]||'dist'),file=n=>path.join(dest,n),url=pathToFileURL(file(`Far-Bridge-${cfg.version}.html`)).href;
async function test(channel){
 const z=await chromium.launch({channel,headless:true});
 try{
  const p=await z.newPage({offline:true,acceptDownloads:true,viewport:{width:1340,height:970}}),errors=[];
  p.setDefaultTimeout(9000);p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  const wait=()=>p.waitForSelector('#results:not([hidden]) #compare table',{state:'attached'});
  const click=async sel=>{await p.click(sel);await wait()};
  const load=async files=>{await p.setInputFiles('#pair',files.map(file));await wait()};
  const dl=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);return fs.readFileSync(await d.path())};
  const upload=async bytes=>{await p.setInputFiles('#readFile',{name:'回读.dxf',mimeType:'application/dxf',buffer:bytes});await p.waitForFunction(()=>/回读.dxf|拒绝回读/.test(document.getElementById('message').textContent))};
  const tourReady=async n=>{await p.waitForSelector('#guide:visible');await p.waitForFunction(n=>document.getElementById('stepCount').innerText.includes(n+' / 4'),n)};
  const noOverflow=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const frame=async()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(document.getElementById('model').toDataURL().slice(50))))));
  const screenshot=async label=>{if(process.env.FB_SCREEN)await p.screenshot({path:path.join(process.env.FB_SCREEN,channel+'-guide-'+label+'.png'),fullPage:true})};
  await p.goto(url);await tourReady(1);let n=0;
  assert(!await p.isVisible('#detailsArea'));assert(await p.isDisabled('#download'));assert.match(await p.innerText('#measure'),/0.9642/);
  await screenshot('start');await p.click('#more');await wait();await p.click('#more');
  await p.click('#next');await tourReady(2);assert.match(await p.innerText('#measure'),/0.1623/);
  await p.click('[data-choice="area"]');assert.match(await p.innerText('#measure'),/0.1127/);
  await p.click('#prev');await tourReady(1);await p.click('#next');await p.click('#next');await tourReady(3);
  assert.match(await p.innerText('#lead'),/1.4562/);assert.match(await p.innerText('#measure'),/1.5059/);
  const initial=await frame();assert(initial.length>16000);await screenshot('3d');
  await p.click('[data-pose="case"]');const shell=await frame();assert(shell!==initial);
  await p.click('[data-choice="base"]');assert(await frame()!==shell);assert.match(await p.innerText('#measure'),/重叠/);
  await p.click('[data-choice="area"]');assert(await frame()===shell);
  await p.click('#wallToggle');assert(await frame()!==shell);await p.click('#wallToggle');
  await p.click('[data-pose="join"]');assert(await frame()!==initial);await p.click('[data-pose="split"]');
  assert(await frame()===initial);await p.click('#plus');assert(await frame()!==initial);await p.click('#home');
  const box=await p.locator('#model').boundingBox();await p.mouse.move(box.x+90,box.y+125);await p.mouse.down();await p.mouse.move(box.x+200,box.y+205,{steps:5});await p.mouse.up();
  const rotated=await frame();assert(rotated!==initial);await p.mouse.wheel(0,-110);await p.waitForTimeout(100);assert(rotated!==await frame());
  await p.click('#home');assert(initial===await frame());
  await p.click('#heights summary');await p.fill('#z-wallHeight','13');await p.press('#z-wallHeight','Tab');assert(initial!==await frame());
  await p.click('#more');const report=JSON.parse(await dl('report'));assert.equal(report.previewOnly.wallHeight,13);assert.equal(report.conditions.minWall,1.5);
  await p.click('#more');await p.click('#defaultZ');await p.click('#heights summary');assert(initial===await frame());
  for(const width of [320,390,768,900]){await p.setViewportSize({width,height:850});await noOverflow();if(width===390)await screenshot('phone')}
  await p.setViewportSize({width:1340,height:970});
  await p.click('[data-view=section]');assert.match(await p.innerText('#seatDims'),/0.1002/);await screenshot('seat');
  await p.click('[data-choice=base]');await p.click('[data-offset=\"0.15\"]');assert.match(await p.innerText('#seatResult'),/干涉/);assert.match(await p.innerText('#seatChart'),/0.0498/);assert.match(await p.innerText('#quick'),/净距 0.1002/);await screenshot('interference');await p.click('[data-offset=\"0.05\"]');assert.match(await p.innerText('#seatChart'),/0.0502/);await p.click('#restoreFit');assert.match(await p.innerText('#seatChart'),/0.1002/);
  await p.click('[data-section=limit]');await p.click('#thin');assert.match(await p.innerText('#gapBars'),/0.300 – 0.400/);assert.match(await p.innerText('#limitHint'),/超限 0.100/);
  await p.click('[data-choice=area]');assert.match(await p.innerText('#gapBars'),/0.200 – 0.300/);
  await p.click('#atSplit');assert.equal(await p.locator('.gapSample').count(),2);await screenshot('limits');
  await p.click('#thick');assert.match(await p.innerText('#gapBars'),/0.100 – 0.200/);
  await p.locator('#thickness').evaluate(e=>{e.value='1.526';e.dispatchEvent(new Event('input'))});
  assert.match(await p.innerText('#thicknessValue'),/1.526/);assert.match(await p.innerText('#gapBars'),/0.174 – 0.274/);
  await p.click('#more');assert.equal((await dl('download')).toString(),run(examples[0],.2,.18,1.5).candidates[0].dxf);
  for(const jump of ['seat','limit','rib','corner']){await p.click(`[data-jump="${jump}"]`);assert(await p.isVisible(jump==='seat'?'#seatSection':jump==='limit'?'#limitSection':'#diagram'))}
  await p.click('#more');await p.click('[data-view=section]');
  for(const w of [320,390,900]){await p.setViewportSize({width:w,height:865});await p.click('[data-section=limit]');await noOverflow();await p.click('[data-section=seat]');await noOverflow()}
  await p.click('[data-view=solid]');await p.setViewportSize({width:1340,height:970});await p.click('#home');assert.equal(initial,await frame());
  const width=await p.locator('#model').evaluate(c=>c.width);
  await p.mouse.move(box.x+250,box.y+155);await p.keyboard.down('Shift');await p.mouse.down();await p.mouse.move(box.x+300,box.y+176,{steps:4});await p.mouse.up();await p.keyboard.up('Shift');
  assert(await frame()!==initial);assert.equal(width,await p.locator('#model').evaluate(c=>c.width));await p.click('#home');assert.equal(initial,await frame());
  console.log(channel,'Z section, matching both stops, exports, pan and high quality restore OK');
  await p.setViewportSize({width:1340,height:970});await p.click('#prev');await tourReady(2);assert.match(await p.innerText('#measure'),/0.1623/);
  await p.click('#next');await tourReady(3);await p.click('#next');await tourReady(4);
  const sample=await dl('next');assert.equal(sample.toString(),run(examples[0],.2,.18,1.5).candidates[0].dxf);
  const readTour=async (buf,expect)=>{const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.click('#guideRead')]);await chooser.setFiles({name:'回读.dxf',mimeType:'application/dxf',buffer:buf});await p.waitForFunction(expect=>document.getElementById('readStatus').innerText.includes(expect),expect)};
  await readTour(Buffer.from(run(examples[0]).candidates[1].dxf),'未匹配');await readTour(sample,'复核完成');assert.equal(JSON.parse(await dl('guideReport')).selected,'area');await readTour(Buffer.from('broken'),'无法复核');assert(!/通过/.test(await p.innerText('#guideTitle')));
  await p.click('[data-board="1"]');await tourReady(1);assert.match(await p.innerText('#measure'),/0.5180/);await p.click('#next');await p.click('#next');await tourReady(3);
  assert.match(await p.innerText('#lead'),/1.7260/);assert.match(await p.innerText('#measure'),/1.8047/);assert(await frame()!==initial);
  await p.click('[data-view=section]');assert.equal(await p.locator('#seatPin option').count(),2);
  await p.selectOption('#seatPin',{index:1});const pin=await p.inputValue('#seatPin');await p.click('[data-choice=base]');
  assert.equal(pin,await p.inputValue('#seatPin'));assert.match(await p.innerText('#seatDims'),/0.1500/);
  await p.click('[data-choice=area]');await p.click('[data-section=limit]');await p.click('#atSplit');assert.equal(await p.locator('.gapSample').count(),2);
  await p.click('#next');await tourReady(4);await readTour(await dl('next'),'复核完成');
  await p.click('#skip');await wait();await p.click('#tour');await tourReady(1);await p.click('#edit');await wait();
  await p.click('#load');assert.equal((await dl('template')).toString(),examples[0].src);
  // One PCB must keep its identity when switching from review to a draft.
  const fanReady=async()=>{
   await p.waitForSelector('#draftParams:visible');
   assert.match(await p.innerText('#draftStatus'),/Fan.epcb2.*60 × 40 mm/);
   assert.equal(await p.locator('#draftHoles input').count(),4);
   assert.equal(await p.inputValue('#draftRef'),'RV1');
   await p.click('#closeDraft');await p.click('#load');
   assert.equal(await p.inputValue('#pcbPick'),'');assert(await p.isHidden('#switchDraft'));
  };
  for(const entry of ['#switchDraft','#newDraft']){
   await p.setInputFiles('#pcbPick',file('Fan.epcb2'));assert(await p.isVisible('#switchDraft'));
   assert(await p.isHidden('#startImport'));await p.click(entry);await fanReady();
  }
  await p.setInputFiles('#pair',[file('Fan.epcb2')]);await fanReady();
  await p.setInputFiles('#pcbPick',file('Fan.epcb2'));await p.setInputFiles('#casePick',file('双接口改版/改版任务-J1.json'));
  assert.equal(await p.innerText('#startImport'),'恢复改版任务');assert(await p.isHidden('#switchDraft'));
  await p.setInputFiles('#casePick',[]);assert(await p.isVisible('#switchDraft'));
  await p.setInputFiles('#casePick',file('Fan-straight.dxf'));assert(await p.isHidden('#switchDraft'));
  assert.equal(await p.innerText('#startImport'),'检查已选文件');
  console.log(channel,'one PCB from all three entry points and paired action selection OK');
  await click('#startImport');assert.equal(await p.inputValue('#ref'),'RV1');await p.fill('#ref','');await wait();assert.match(await p.innerText('#advice'),/位号/);assert(await p.isDisabled('#download'));
  await p.fill('#ref','RV1');await wait();await p.fill('#minWall','1.22');await wait();await p.click('#tour');await tourReady(1);await click('#skip');
  assert.equal(await p.inputValue('#minWall'),'1.22');assert.equal(await p.inputValue('#ref'),'RV1');assert.match(await p.innerText('#meta'),/Fan.epcb2/);
  console.log(channel,'tour, 3D interactions, report, split import, restore, narrow layouts OK');
  for(const [i,e] of examples.entries()){
   await click(`[data-board="${i}"]`);const target=run(e);
   assert.equal(await p.locator('#compare tbody tr').count(),3);
   assert.equal(await p.locator('#history').isVisible(),false);
   for(const v of ['corner','rib','plan']){await p.click(`[data-view="${v}"]`);assert(!/NaN|Infinity/.test(await p.locator('#diagram').innerHTML()))}
   const input=await dl('orig');assert.equal(input.toString(),target.input);
   assert(!await p.isVisible('#compare'));await p.click('#compareDetail summary');assert(await p.isVisible('#compare'));
   for(const q of target.candidates){
    await p.click(`[data-id="${q.id}"]`);const buf=await dl('download'),rep=JSON.parse(await dl('report'));
    assert.equal(rep.version,cfg.version);assert.equal(rep.selected,q.id);assert.equal(rep.alternatives.find(t=>t.id===q.id).dxfSHA256,sha(buf));assert.equal(rep.source.boardSHA256,e.hash);
    const r=target.reread(buf.toString());assert.deepEqual(r.r,q.r);assert.equal(r.pass,true);assert.deepEqual(rep.alternatives.find(t=>t.id===q.id).r,r.r);
    await upload(buf);assert.match(await p.innerText('#message'),/与选中方案的尺寸和复核结果一致/);n++;
    if(i===0&&q.id==='area'){
     const bad=D.read(buf.toString());bad.rules.STOP_TOL+=.01;await p.click('[data-id="area"]');await upload(Buffer.from(D.write(bad)));assert.match(await p.innerText('#message'),/拒绝回读/);assert(await p.isDisabled('#download'));
    }
   }
   await click('[data-mode="2"]');assert.equal(await p.locator('#compare tbody tr').count(),2);assert.match(await p.innerText('#issues'),/最薄/);
   await upload(Buffer.from(target.candidates[1].dxf));assert(await p.isDisabled('#download'));assert.match(await p.innerText('#why'),/薄壁/);
   await click('[data-mode="3"]');assert(await p.isDisabled('#download'));assert.match(await p.innerText('#issues'),/直边/);
   await click('[data-mode="0"]');assert(!await p.isVisible('#history'));
   await click('[data-mode="1"]');await p.click('#ai summary');
   await p.fill('#raw',JSON.stringify(target.candidates[0].proposal));await p.click('#apply');assert.equal(await p.isDisabled('#download'),false);
   await p.fill('#raw',JSON.stringify({...target.candidates[0].proposal,limit:[1.75,1.6,2.2]}));await p.click('#apply');assert(await p.isDisabled('#download'));assert.match(await p.innerText('#answer'),/限位/);
   await p.fill('#raw','{"ok":true}');await p.click('#apply');assert.match(await p.innerText('#answer'),/未接收/);assert(await p.isDisabled('#download'));
   await load([e.boardFile,e.shellFile]);await p.click('[data-view=section]');assert(await p.isVisible('#seatSection'));assert(!/NaN|Infinity/.test(await p.innerText('#profile')));await p.click('[data-view=plan]');assert.equal(await p.inputValue('#ref'),e.ref);assert(!await p.locator('#history').isVisible());assert.equal(await p.inputValue('#raw'),'');
   await p.fill('#inset','0.20');await p.fill('#net','0.18');await p.fill('#minWall','1.00');await wait();
   const raw=await dl('download');assert.equal(raw.toString(),target.candidates[0].dxf);await upload(raw);assert.match(await p.innerText('#message'),/与选中方案的尺寸和复核结果一致/);
   await load([e.boardFile,`复核样例/${e.id}-area.dxf`]);assert.deepEqual(JSON.parse(await dl('report')).conditions.pads,e.pads);
   console.log(channel,e.id,'download vs report, roundtrip, wall, space, AI and independent input OK');
  }
  for(const [i,e] of historical.entries()){
   await p.click('#load');await p.click('#importer details summary');await click(`[data-archive="${i}"]`);
   assert.match(await p.innerText('#seatTab'),/台肩/);assert(!await p.isVisible('#fitTrial'));
   if(!i){assert.match(await p.innerText('#historicalTitle'),/7 \/ 7/);assert.match(await p.innerText('#seatWhy'),/0.00026648/)}
   await p.click('[data-choice="base"]');assert.match(await p.innerText('#seatResult'),i?/0.2031/:/0.1997/);
   await p.click('#load');await p.click('#importer details summary');await p.click('#closeImport');
  }
  for(const [i,e] of examples.entries()){
   await p.click('#newDraft');await p.click(`[data-seed="${i}"]`);await p.waitForSelector('#draftParams:visible');
   assert.equal(await p.locator('#draftHoles input:checked').count(),1);
   assert.equal(await p.inputValue('#draftRef'),e.ref);assert.match(await p.innerText('#pinAdvice'),/不能单独防转/);
   assert(await p.isChecked('#draftFeet'));assert(!await p.isVisible('#workbench'));await p.click('#moreDraft summary');await screenshot('draft'+i);
   for(const width of [320,390,768,900]){await p.setViewportSize({width,height:860});await noOverflow()}
   await p.setViewportSize({width:1340,height:970});await p.fill('#draft-fit','2');await p.click('#makeDraft');assert.match(await p.innerText('#draftError'),/孔半径/);
   await p.fill('#draft-fit','0.1');await p.check('#draftHoles label:last-child input');await click('#makeDraft');
   assert(await p.isVisible('#model'));assert(await p.isDisabled('#download'));assert.match(await p.innerText('#selection'),/底壳初稿/);
   await frame();await screenshot('draft-solid'+i);const src=await dl('orig'),base=D.read(src.toString());assert.equal(base.fillet,0);assert.equal(base.pins.length,2);
   assert.equal(base.ribs.length,i?5:7);assert(await p.isHidden('#draftPane'));assert.equal(base.bounds[1],i?61:81.01);
   await p.click('#suggest');assert(!await p.isDisabled('#download'));const candidate=await dl('download');
   const report=JSON.parse(await dl('report'));assert.equal(report.draft.parameters.fit,.1);assert.equal(report.draft.pads.length,4);assert.equal(report.pinProfile,'straight');assert.equal(report.draft.selectedHoles.length,2);
   assert.equal(report.source.caseSHA256,sha(src));assert.equal(report.draft.outerSize[0],i?65:85.01);
   await upload(candidate);assert.match(await p.innerText('#message'),/与选中方案的尺寸和复核结果一致/);
   await p.click('#tour');await tourReady(1);await click('#skip');assert(await p.isVisible('#editDraft'));
   await p.click('#editDraft');assert.equal(await p.locator('#draftHoles input:checked').count(),2);
   await p.fill('#draft-clearance','0.8');await click('#makeDraft');assert.equal(D.read((await dl('orig')).toString()).bounds[1],i?61.6:81.61);
   await p.click('#newDraft');await p.setInputFiles('#draftFile',file(e.boardFile));await p.waitForSelector('#draftParams:visible');await click('#makeDraft');
   assert.match(await p.innerText('#coverage'),/不能单独防转/);assert.equal((await dl('report')).length>1000,true);await p.click('#editDraft');await p.uncheck('#draftHoles input:checked');
   if(i)await p.fill('#draftRef','');await click('#makeDraft');assert(await p.isDisabled('#download'));assert.match(await p.innerText('#why'),/未指定定位孔/);
   await p.click('[data-view=section]');assert(!await p.isVisible('#fitTrial'));await p.click('[data-view=rib]');assert(!/NaN|Infinity/.test(await p.locator('#diagram').innerHTML()));
   await p.click('#newDraft');await p.setInputFiles('#draftFile',{name:'bad.epcb2',mimeType:'application/octet-stream',buffer:Buffer.from('broken')});
   await p.waitForFunction(()=>document.getElementById('draftError').textContent.length>0);assert(!await p.isVisible('#makeDraft'));await p.click('#closeDraft');
  }
  console.log(channel,'archive, straight pin offsets, both single-board drafts, editing, downloads, incomplete inputs and return from tour OK');
  const missing= D.read(examples[0].src);missing.datum=null;
  await p.setInputFiles('#pair',[{name:'demo.epru',mimeType:'application/octet-stream',buffer:fs.readFileSync(file('demo.epru'))},{name:'no-base.dxf',mimeType:'application/dxf',buffer:Buffer.from(D.write(missing))}]);
  await p.waitForSelector('#alert:visible');assert.match(await p.innerText('#alert'),/FB_DATUM/);assert(!await p.isVisible('#results'));
  await p.setInputFiles('#pair',[file('ESP-straight.dxf')]);await p.waitForSelector('#alert:visible');assert(!await p.isVisible('#results'));assert(await p.isDisabled('#download'));
  await click('[data-board="0"]');assert.equal(await p.inputValue('#ref'),'');await p.setViewportSize({width:390,height:865});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.FB_SCREEN){await p.screenshot({path:path.join(process.env.FB_SCREEN,channel+'-mobile.png'),fullPage:true});await p.setViewportSize({width:1340,height:1000});await p.screenshot({path:path.join(process.env.FB_SCREEN,channel+'-wide.png'),fullPage:true})}
  await require('./browser-ports.cjs')({p,click,wait,dl,upload,noOverflow,screenshot,frame,file,channel});
  await require('./browser-twins.cjs')({p,click,wait,dl,upload,noOverflow,frame,file,channel});
  await require('./browser-review.cjs')({p,click,wait,dl,upload,noOverflow,frame,file,channel});
  await require('./browser-insertion.cjs')({p,channel,dl,wait,noOverflow,tourReady});
  await require('./browser-view.cjs')({p,frame,channel,tourReady,wait,file});
  assert.deepEqual(errors,[]);console.log(channel,z.version(),n,'candidate downloads OK. No page errors');
 }finally{await Promise.race([z.close(),new Promise(resolve=>setTimeout(resolve,1500))])}
}
(async()=>{for(const c of process.argv.slice(3).length?process.argv.slice(3):['msedge','chrome'])await test(c)})().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
