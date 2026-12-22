'use strict';
// Measure actual mouse drags with one fixed path in a visible, offline canvas.
// Durations include the renderer JS and its canvas write, not GPU presentation.
const {chromium}=require(process.env.FB_PLAYWRIGHT||'playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs'),assert=require('node:assert/strict');
const [file,channel='chrome',output]=process.argv.slice(2);
const quantile=(a,q)=>+a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*q)].toFixed(2);
async function measure(){
 const browser=await chromium.launch({channel,headless:true});
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1340,height:970},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   const raf=window.requestAnimationFrame.bind(window);
   window.samples=[];
   window.requestAnimationFrame=cb=>cb.name!=='draw'?raf(cb):raf(t=>{
    const start=performance.now();cb(t);window.samples.push([start,performance.now()-start,document.getElementById('model').width]);
   });
  });
  await page.goto(pathToFileURL(path.resolve(file)).href);
  await page.waitForSelector('#guide:visible');const stats=[];
  for(const i of [0,1,2]){
   if(i===2){await page.click('#twinDemo');await page.waitForSelector('#twinBar:visible')}
   if(i===1){await page.click('#tour');await page.waitForSelector('#guide:visible');await page.click('[data-board="1"]');await page.waitForSelector('#guide:visible')}
   if(i!==2){await page.click('#next');await page.click('#next')}await page.waitForSelector('#model:visible');
   for(const [pose,enlarge] of i===2?[['case',0]]:[['split',0],['join',3],['case',0]]){
    if(i===2)assert(await page.evaluate(()=>selected.r.port.items.filter(a=>a.cut).length===2));
    else if(pose==='case'){
     await page.click('#portOpen');await page.click('#portApply');await page.waitForSelector('#portResult:visible');
     assert(await page.evaluate(()=>selected.r.port.cut&&selected.r.port.ok));
    }
    await page.click('#home');await page.click(`[data-pose="${pose}"]`);
    for(let n=0;n<enlarge;n++)await page.click('#plus');
    await page.waitForTimeout(200);
    const box=await page.locator('#model').boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2;
    await page.mouse.move(cx-208,cy);await page.mouse.down();
    await page.evaluate(()=>window.samples=[]);
    const N=64;
    for(let j=1;j<=N;j++)await page.mouse.move(cx-208+j*416/N,cy+96*Math.sin(j*2*Math.PI/N));
    const timings=await page.evaluate(()=>window.samples.slice());await page.mouse.up();
    assert(timings.length>20);const sample=timings.slice(6),cost=sample.map(q=>q[1]),dt=sample.slice(1).map(([t],j)=>t-sample[j][0]);
    const item={board:['esp','fan','twin'][i],pose,zoom:1.25**enlarge,canvas:[box.width,box.height],frames:cost.length,bufferWidths:[...new Set(sample.map(q=>q[2]))],medianMs:quantile(cost,.5),p95Ms:quantile(cost,.95),over16ms:cost.filter(t=>t>16.67).length,intervalMedianMs:quantile(dt,.5),intervalP95Ms:quantile(dt,.95)};
    console.log(channel,item);stats.push(item);
   }
  }
  assert.deepEqual(errors,[]);
  if(output)fs.writeFileSync(output,JSON.stringify({channel,version:browser.version(),file:path.basename(file),stats},null,2)+'\n');
 }finally{await Promise.race([browser.close(),new Promise(done=>setTimeout(done,1800))])}
}
measure().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
