'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async function({p,frame,channel,tourReady,wait,file}){
 // Open the bundled professional-project sample with real, four-layer PCB and
 // component-model data. These interactions must not reach the mechanical solve.
 await p.click('#tour');await tourReady(1);await p.click('#skip');await wait();
 await p.click('[data-board="0"]');await wait();
 await p.waitForFunction(()=>example?.id==='esp'&&state?.pcb?.componentModels?.length>0);
 await p.click('[data-view="plan"]');
 const counts=await p.evaluate(()=>({layers:state.pcb.layers.map(x=>x.id),models:state.pcb.componentModels.length,tracks:state.pcb.lines.length,pads:state.pcb.pads.length,vias:state.pcb.vias.length,fills:state.pcb.filled.length,dxf:selected.dxf,results:JSON.stringify(selected.r)}));
 assert.deepEqual(counts.layers,[1,15,16,2]);assert(counts.models>0&&counts.tracks>0&&counts.pads>0&&counts.vias>0&&counts.fills>0);
 for(const view of ['corner','rib','section']){
  await p.click(`[data-view="${view}"]`);assert.equal(await p.innerText('#partsToggle'),'查看元件');
  await p.click('#partsToggle');assert.equal(await p.getAttribute('[data-view=plan]','aria-pressed'),'true');
  assert.equal(await p.locator('[data-component]').count(),counts.models);
 }
 await p.click('#partsToggle');await p.click('[data-view=solid]');assert.equal(await p.innerText('#partsToggle'),'显示元件');
 await p.click('[data-pose=case]');assert.equal(await p.innerText('#partsToggle'),'查看元件');
 await p.click('#partsToggle');assert.equal(await p.getAttribute('[data-pose=join]','aria-pressed'),'true');
 assert.equal(await p.innerText('#partsToggle'),'隐藏元件');await p.click('[data-pose=split]');await p.click('[data-view=plan]');
 assert(await p.isVisible('#pcbTools'));assert.equal(await p.locator('[data-component]').count(),counts.models);
 const componentBoxes=await p.locator('[data-component]').evaluateAll(nodes=>nodes.map(n=>{const b=n.getBBox();return {x:b.x,y:b.y,right:b.x+b.width,bottom:b.y+b.height,d:n.getAttribute('d')}}));
 assert.equal(componentBoxes.length,counts.models);assert(componentBoxes.every(b=>b.x>=0&&b.y>=0&&b.right<=700&&b.bottom<=308),'2D component outlines stay inside the SVG canvas');
 assert(componentBoxes.every(b=>b.d.startsWith('M')&&b.d.includes('L')&&b.d.endsWith('Z')),'each component polygon has explicit SVG line separators');
 if(process.env.FB_VIEW_SCREEN)await p.locator('#diagram').screenshot({path:path.join(process.env.FB_VIEW_SCREEN,channel+'-components-fixed.png')});
 assert(await p.locator('[data-copper]').count()>0);assert(await p.locator('[data-copperpad]').count()>0);
 assert(await p.locator('[data-coppervia]').count()>0);assert(await p.locator('[data-copper-fill]').count()>0);
 assert(await p.isVisible('#xrayToggle')&&await p.isDisabled('#xrayToggle'));assert.match(await p.innerText('#xrayToggle'),/先选一层/);
 assert.match(await p.locator('[data-copperpad][data-pad-layer="12"] title').first().textContent(),/多层通孔/);
 const through=await p.locator('[data-copperpad][data-through="true"]').count();assert(through>0,'through-hole pads remain visible in every copper-layer view');
 await p.click('#partsToggle');assert.equal(await p.locator('[data-component]').count(),0);await p.click('#partsToggle');assert.equal(await p.locator('[data-component]').count(),counts.models);
 await p.selectOption('#copperLayer','16');assert.equal(await p.locator('[data-component]').count(),counts.models);
 assert.match(await p.innerText('#componentLegend'),/背景/);assert((await p.locator('[data-component]').evaluateAll(nodes=>nodes.every(n=>n.getAttribute('opacity')==='0.45'))));
 assert(await p.isVisible('#xrayToggle'));assert.equal(await p.locator('[data-copper="16"]').count(),68);
 assert.equal(await p.locator('[data-copper="1"]').count(),0);assert.equal(await p.locator('[data-copper-fill="16"]').count(),1);
 assert.equal(await p.locator('[data-copperpad][data-through="true"]').count(),through);
 await p.click('#xrayToggle');assert((await p.locator('[data-component]').evaluateAll(nodes=>nodes.every(n=>n.getAttribute('opacity')==='0.2'))));assert.equal(await p.locator('[data-copper="1"]').first().getAttribute('opacity'),'0.2');
 assert.equal(await p.locator('[data-copper="16"]').first().getAttribute('opacity'),'1');
 assert.equal(await p.locator('[data-copper-fill="1"]').first().getAttribute('opacity'),'0.2');
 await p.selectOption('#copperLayer','1');assert.equal(await p.locator('[data-copper-fill="1"]').count(),4);
 await p.selectOption('#copperLayer','0');assert.equal(await p.locator('[data-copper]').count(),counts.tracks);
 await p.click('[data-view="solid"]');await p.waitForFunction(()=>document.getElementById('drawingTitle').textContent==='装配示意');
 const visible=await frame();assert(visible.length>10000);await p.click('#partsToggle');const hidden=await frame();assert.notEqual(hidden,visible,'3D component visibility must change pixels');
 assert.match(await p.innerText('#caption'),/元件已隐藏/);await p.click('#partsToggle');assert.equal(await frame(),visible);
 await p.click('[data-view="plan"]');
 const unchanged=await p.evaluate(()=>({dxf:selected.dxf,results:JSON.stringify(selected.r)}));assert.equal(unchanged.dxf,counts.dxf);assert.equal(unchanged.results,counts.results);
 // Restore and re-enter the tour to confirm view controls are part of its snapshot.
 await p.selectOption('#copperLayer','15');await p.click('#xrayToggle');await p.click('#partsToggle');
 await p.click('#tour');await tourReady(1);await p.click('#skip');await wait();await p.click('[data-view="plan"]');
 assert.equal(await p.inputValue('#copperLayer'),'15');assert(await p.isVisible('#xrayToggle'));assert.equal(await p.locator('[data-component]').count(),0);
 await p.click('#load');await p.setInputFiles('#pcbPick',file('双PCB工程-导入测试.epro2'));await p.click('#switchDraft');await p.waitForSelector('#fbChoose:visible');
 const boardNames=await p.locator('#fbPickBoard option').allTextContents();assert.equal(boardNames.length,2);assert(boardNames.some(x=>x.endsWith('pcb/B.epcb2')));assert(boardNames.some(x=>x.endsWith('pcb/C.epcb2')));
 const boardIndex=boardNames.findIndex(x=>x.endsWith('pcb/B.epcb2'));assert(boardIndex>=0);await p.selectOption('#fbPickBoard',{index:boardIndex});await p.click('#fbChoose button[value=ok]');await p.waitForSelector('#draftParams:visible');assert.match(await p.innerText('#draftStatus'),/双PCB工程-导入测试\.epro2/);
 console.log(channel,'real multi-layer routing, pads, vias, saved pours, 2D/3D component visibility, report invariance, tour persistence and packaged EPRO2 board choice OK');
 await p.click('#closeDraft');await p.click('[data-board="1"]');await wait();
 await p.waitForFunction(()=>document.getElementById('partsToggle').textContent.trim()==='无元件外形');
 assert(await p.isVisible('#partsToggle'));assert(await p.isDisabled('#partsToggle'));
};
