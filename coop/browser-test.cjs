'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {examples,run,sha,cfg}=require('./fixtures.cjs'),D=require('../case-dxf');
const {chromium}=require(process.env.FB_PLAYWRIGHT||'playwright');
const dest=path.resolve(process.argv[2]||'dist'),file=n=>path.join(dest,n),url=pathToFileURL(file(`Far-Bridge-${cfg.version}.html`)).href;
async function test(channel){
 const z=await chromium.launch({channel,headless:true});
 try{
  const p=await z.newPage({offline:true,acceptDownloads:true,viewport:{width:1340,height:970}}),errors=[];
  p.setDefaultTimeout(9000);p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  const wait=()=>p.waitForSelector('#results:not([hidden]) #compare table');
  const click=async sel=>{await p.click(sel);await wait()};
  const load=async files=>{await p.setInputFiles('#pair',files.map(file));await wait()};
  const dl=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);return fs.readFileSync(await d.path())};
  const upload=async bytes=>{await p.setInputFiles('#readFile',{name:'回读.dxf',mimeType:'application/dxf',buffer:bytes});await p.waitForFunction(()=>/回读.dxf|拒绝回读/.test(document.getElementById('message').textContent))};
  await p.goto(url);await wait();let n=0;
  for(const [i,e] of examples.entries()){
   await click(`[data-board="${i}"]`);const target=run(e);
   assert.equal(await p.locator('#compare tbody tr').count(),3);
   assert.equal(await p.locator('#history').isVisible(),i===0);
   for(const v of ['corner','rib','plan']){await p.click(`[data-view="${v}"]`);assert(!/NaN|Infinity/.test(await p.locator('#diagram').innerHTML()))}
   const input=await dl('orig');assert.equal(input.toString(),target.input);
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
   await click('[data-mode="0"]');if(!i)assert.match(await p.innerText('#historicalTitle'),/7 \/ 7/);
   await click('[data-mode="1"]');await p.click('#ai summary');
   await p.fill('#raw',JSON.stringify(target.candidates[0].proposal));await p.click('#apply');assert.equal(await p.isDisabled('#download'),false);
   await p.fill('#raw',JSON.stringify({...target.candidates[0].proposal,limit:[1.75,1.6,2.2]}));await p.click('#apply');assert(await p.isDisabled('#download'));assert.match(await p.innerText('#answer'),/限位/);
   await p.fill('#raw','{"ok":true}');await p.click('#apply');assert.match(await p.innerText('#answer'),/未接收/);assert(await p.isDisabled('#download'));
   await load([e.boardFile,e.shellFile]);assert.equal(await p.inputValue('#ref'),e.ref);assert(!await p.locator('#history').isVisible());assert.equal(await p.inputValue('#raw'),'');
   await p.fill('#inset','0.20');await p.fill('#net','0.18');await p.fill('#minWall','1.00');await wait();
   const raw=await dl('download');assert.equal(raw.toString(),target.candidates[0].dxf);await upload(raw);assert.match(await p.innerText('#message'),/与选中方案的尺寸和复核结果一致/);
   console.log(channel,e.id,'download vs report, roundtrip, wall, space, AI and independent input OK');
  }
  await p.setInputFiles('#pair',[file('Case-A.dxf')]);await p.waitForSelector('#alert:visible');assert(!await p.isVisible('#results'));assert(await p.isDisabled('#download'));
  await click('[data-board="0"]');assert.equal(await p.inputValue('#ref'),'');await p.setViewportSize({width:390,height:865});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.FB_SCREEN){await p.screenshot({path:path.join(process.env.FB_SCREEN,channel+'-mobile.png'),fullPage:true});await p.setViewportSize({width:1340,height:1000});await p.screenshot({path:path.join(process.env.FB_SCREEN,channel+'-wide.png'),fullPage:true})}
  assert.deepEqual(errors,[]);console.log(channel,z.version(),n,'candidate downloads OK. No page errors');
 }finally{await Promise.race([z.close(),new Promise(resolve=>setTimeout(resolve,1500))])}
}
(async()=>{for(const c of process.argv.slice(3).length?process.argv.slice(3):['msedge','chrome'])await test(c)})().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
