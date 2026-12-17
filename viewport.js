'use strict';
const bridgeView=(()=>{
 const el=id=>document.getElementById(id),board=el('board'),canvas=el('solid'),area=el('modelArea'),root=document.body;
 const press=(id,value)=>el(id).setAttribute('aria-pressed',String(value));
 const example=bridgeCopper.lesson(FB01D),overlays=new Map();
 const defaultCamera=()=>({zoom:1,dx:0,dy:0,yaw:-.40,tilt:.78});
 const cameras=[defaultCamera(),defaultCamera()];
 const state={space:false,parts:true,xray:false,example:false,layer:0,net:'',dim:.23};
 let current,source,modelKey,liveTicket=0,hits=[],queued=0;
 const camera=()=>cameras[Number(current?.space||false)];
 const activeKey=()=>preview&&mode!==2?0:rev;
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 function selectedBoard(){
  const key=activeKey();
  return overlays.has(key)?overlays.get(key):key===3?null:{data:FB01D,name:'FB-01D'};
 }
 function layerColor(id){return ({1:'#ff997b',2:'#76b9ff',15:'#6be1bf',16:'#e0a4ff'})[id]||`hsl(${(id*137)%360} 70% 72%)`}
 function art(v,x,y,s){
  v.origin={x,y,s};
  const {board:b,xray,layer,dim,net}=v;
  let glyph=`<g id="copperArt" transform="translate(${x} ${y}) scale(${s} ${-s})" stroke-linecap="round" stroke-linejoin="round">`;
  const rect=(x,y,w,h,c,r=.06)=>`<rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const label=(x,y,size,t,c)=>`<text transform="translate(${x} ${y}) scale(1 -1)" font-size="${size*1.3}" font-weight="600" fill="${c}" font-family="Consolas,monospace">${esc(t)}</text>`;
  const ring=(x,y,o,i)=>`<circle cx="${x}" cy="${y}" r="${o/2}" fill="#ecd596"/><circle cx="${x}" cy="${y}" r="${i/2}" fill="#191919"/>`;
  if(!xray){
   for(const p of b.silk)glyph+=`<polyline points="${p.points.join(' ')}" fill="none" stroke="#b5d7ca" stroke-width="${p.w}"/>`;
   for(const o of b.letters)if(!/^H[1-4]$/.test(o.text))glyph+=label(o.x,o.y,o.h,o.text,'#c8e1d7');
  }
  const opacity=o=>(net&&o.net!==net) ? .15 : 1;
  const meta=o=>xray?`data-net="${esc(o.net)}" opacity="${opacity(o)}"` : '';
  const tooltip=o=>xray?`<title>${esc(o.net||'无网络')} · ${esc(b.layers.find(q=>o.layer===q.id)?.name||'过孔')}</title>`:'';
  const layers=[...b.layers].reverse().sort((a,b)=>Number(a.id===layer)-Number(b.id===layer));
  for(const {id} of layers){
   if(!xray&&id!==1)continue;
   const alpha=xray&&layer&&layer!==id?dim:1;
   const ink=xray?layerColor(id):'#4d9883';
   glyph+=`<g data-layer="${id}" opacity="${alpha}" ${!alpha?'pointer-events="none"':''}>`;
   for(const p of b.lines)if(p.layer===id){
    const sw=p.w+((xray&&net&&net===p.net) ? .13 : 0);
    glyph+=`<path ${meta(p)} d="M${p.x} ${p.y}L${p.u} ${p.v}" stroke="${ink}" stroke-width="${sw}">${tooltip(p)}</path>`;
   }
   for(const o of b.pads)if(o.layer===id){
    const c=xray?layerColor(id):'#e2b976';
    glyph+=`<g ${meta(o)} transform="translate(${o.x} ${o.y}) rotate(${o.angle})">${tooltip(o)}`+(o.round?`<ellipse rx="${o.w/2}" ry="${o.h/2}" fill="${c}"/>`:rect(0,0,o.w,o.h,c))+`</g>`;
   }
   glyph+='</g>';
  }
  for(const p of b.vias)glyph+=`<g ${meta(p)}>${tooltip(p)}${ring(p.x,p.y,p.w,p.d)}</g>`;
  if(v.parts)for(const {x,y,id,kind} of v.models){
   glyph+=`<g transform="translate(${x} ${y})" data-part="${id}" opacity="${xray ? .22 : 1}" pointer-events="none">`;
   if(kind==='J'){
    glyph+=rect(0,0,8.94,6.48,'#abbcc4',.42)+rect(0,-2.86,8.68,.48,'#e1e9e9',.13);
    for(const d of [-1,1])glyph+=rect(d*1.85,-1.14,.78,1.04,'#536771',.1)+rect(d*4.84,-.45,.8,1.02,'#d2dadd');
    glyph+=label(-1.07,.52,1.22,'J1','#203c45');
   }else{
    glyph+=rect(0,0,2,1.25,kind==='D'?'#ffd5aa':'#16191b');
    for(const d of [-1,1])glyph+=rect(.9*d,0,.4,1.25,'#cbd5d7');
    glyph+=kind==='D'?rect(0,0,1.16,1,'#f3785f',.18):label(-.54,-.16,.42,id==='R1'?'102':'512','#edefee');
   }
   glyph+='</g>';
  }
  return glyph+'</g>';
 }
 function buildLayers(b){
  const layers=el('layerList'),select=el('netPick');layers.replaceChildren();select.replaceChildren(new Option('全部网络',''));
  state.layer=0;state.net='';if(!b)return;
  for(const {id,name} of [{id:0,name:'全部层'},...b.layers]){
   const item=document.createElement('button');item.dataset.layer=id;item.textContent=name;
   if(id)item.style.setProperty('--wire',layerColor(id));
   item.onclick=()=>{state.layer=id;redraw()};layers.append(item);
  }
  for(const net of [...new Set([...b.lines,...b.pads,...b.vias].map(p=>p.net).filter(Boolean))].sort())select.add(new Option(net,net));
 }
 // While X is down, show the copper underneath the pointer at twice the
 // current scale. Reuse the same board-to-pixel transform as the main SVG.
 const lens=el('lens'),glass=el('lensGraphic');let cursor=null;
 function hideLens(){lens.hidden=true;glass.replaceChildren()}
 function moveLens(){
  if(lens.hidden||!current||!current.origin)return;
  const m=board.getScreenCTM(),rect=area.getBoundingClientRect();if(!m||m.a<=0)return;
  const inside=cursor&&cursor[0]>=rect.left&&cursor[0]<=rect.right&&cursor[1]>=rect.top&&cursor[1]<=rect.bottom;
  const [x,y]=inside?cursor:[rect.left+rect.width/2,rect.top+rect.height/2];
  const p=new DOMPoint(x,y).matrixTransform(m.inverse()),size=glass.clientWidth/(2*m.a);
  glass.setAttribute('viewBox',[p.x-size/2,p.y-size/2,size,size].join(' '));
  const outer=el('viewport').getBoundingClientRect(),r=lens.offsetWidth/2+4;
  lens.style.left=(Math.max(r,Math.min(innerWidth-r,x))-outer.left)+'px';
  lens.style.top=(Math.max(r,Math.min(innerHeight-r,y))-outer.top)+'px';
 }
 function showLens(){
  if(!current?.board||current.space||current.tour||!current.origin||!lens.hidden)return;
  const {x,y,s}=current.origin,[l,r,b,t]=report.edges.map(e=>e.cad);
  const fill='<rect x="'+(x+s*l)+'" y="'+(y-s*t)+'" width="'+s*(r-l)+'" height="'+s*(t-b)+'" fill="#162c28" stroke="#a0beaf"/>';
  const drill=report.rows.map(p=>circle(x+p.x*s,y-p.y*s,p.r*s,'#191919','#779286')).join('');
  const wires=art({...current,xray:true,parts:false,net:current.xray?state.net:'',layer:current.xray?state.layer:0},x,y,s);
  glass.innerHTML=fill+wires.replace('id="copperArt"','')+drill;
  lens.hidden=false;moveLens();
 }
 area.addEventListener('pointermove',e=>{cursor=[e.clientX,e.clientY];moveLens()});
 area.addEventListener('pointerleave',()=>{cursor=null;hideLens()});
 document.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='x')hideLens()});
 window.addEventListener('blur',hideLens);
 function update(){
  hideLens();
  const tour=root.classList.contains('tour'),key=activeKey(),overlay=selectedBoard(),data=overlay?.data;
  if(!tour&&modelKey!==key){modelKey=key;state.example=false;state.layer=0;state.net='';source=undefined;put('loadNotice','');put('overlayWarning','');Object.assign(cameras[0],defaultCamera());Object.assign(cameras[1],defaultCamera());el('angle').value='orbit'}
  const space=!tour&&state.space,xray=!tour&&!space&&state.xray,lesson=xray&&state.example&&key!==3&&data===FB01D;
  const pcb=tour?null:lesson?example:data;
  if(!tour&&!space&&source!==pcb){source=pcb;buildLayers(pcb)}
  const models=pcb?bridgeCopper.models(pcb,FB01D):[];
  const hasParts=models.length>0||!!report.scene;
  const description=lesson?'四层教学示例 · 非 FB-01D 实际走线':pcb?`${overlay.name} · ${pcb.layers.length===1?pcb.layers[0].name+'走线':pcb.layers.length+' 个走线层'} · ${pcb.lines.length} 段线 · ${pcb.pads.length} 个焊盘`:'DXF 仅含机械轮廓，可叠加同板框的 .epcb2';
  const warning=(pcb?.skipped?` · ${pcb.skipped} 个未支持图元已略过`:'')+(data?.vias.some(o=>!o.through)?' · 层跨度未知的过孔仅在 2D 标记':'');
  const label=description+warning;
  const parts=state.parts&&hasParts&&!tour;
  current={...state,board:pcb,models,tour,space,xray,parts};
  el('viewControls').hidden=tour;
  board.toggleAttribute('hidden',space);canvas.hidden=!space;
  el('copperPanel').hidden=!xray;el('angle').hidden=!space;el('xray').hidden=space;
  el('parts').disabled=!hasParts;el('parts').title=hasParts?'显示或隐藏元件，保留焊盘和检测结果':'未匹配元件模型，可在参数与图层叠加 FB-01D';
  press('flat',!space);press('space',space);press('parts',parts);press('xray',xray);
  press('sampleStack',lesson);el('sampleStack').hidden=key===3||data!==FB01D;
  put('sampleStack',lesson?'返回实际走线':'四层示例');
  el('layerList').hidden=!pcb;el('netPick').hidden=!pcb;el('importPCB').hidden=lesson;
  el('dimLabel').hidden=!pcb||pcb.layers.length<2||!state.layer;
  for(const btn of el('layerList').children)btn.setAttribute('aria-pressed',String(+btn.dataset.layer===state.layer));
  let netMsg='';
  if(xray&&pcb&&state.net){
   const match=p=>p.net===state.net,lines=pcb.lines.filter(match),pads=pcb.pads.filter(match),vias=pcb.vias.filter(match);
   netMsg=` · ${state.net} 跨 ${new Set([...lines,...pads].map(o=>o.layer)).size} 层，${lines.length} 段线，${vias.length} 个过孔`;
  }
  put('copperNote',label+(netMsg||(pcb?(matchMedia('(pointer:coarse)').matches?' · 点线高亮网络':' · 点线高亮网络，按住 X 局部透视'):'')));
  const overlayText=(data?overlay.name+(models.length?' · 简化元件':' · 无匹配模型'):'仅机械图')+warning;
  const height=data?.thickness?`板厚 ${data.thickness} mm`:'假设板厚 1.6 mm';
  const touch=matchMedia('(pointer:coarse)').matches;
  const tips3=touch?'单指旋转，双指平移和缩放':'拖动旋转，右键平移，滚轮缩放';
  const tips2=touch?'单指平移，双指缩放':'拖动平移，滚轮缩放，按住 X 局部透视';
  const guide=space?`${overlayText} · ${height}　${tips3}`:xray?'':(data?overlayText+'　·　'+tips2:'DXF 仅机械图 · 在「参数与图层」叠加 PCB');
  put('viewNote',tour?'':guide);put('overlayInfo',(lesson?'FB-01D':overlayText)+'。仅叠加走线和焊盘，孔位以当前图纸为准。');
  put('clearCopper',data?'移除叠层':'恢复 FB-01D');el('clearCopper').hidden=!data&&key===3;
  el('importPCB').disabled=el('loadCopper').disabled=!!(preview&&mode!==2);el('clearCopper').disabled=el('loadCopper').disabled;
  return current;
 }
 function refresh(){
  if(!current||!report)return;
  if(current.tour){board.style.transform='';return}
  const cam=camera();
  if(current.space){hits=drawSolid(canvas,report,current,cam,focus)}
  else {board.style.transform=`translate(${cam.dx}px,${cam.dy}px) scale(${cam.zoom})`;moveLens()}
 }
 function queue(){if(!queued)queued=requestAnimationFrame(()=>{queued=0;refresh()})}
 function redraw(){if(report)draw(report)}
 function expand(on){
  for(const n of document.querySelectorAll('#rail,#unfold,.deskTop,#tabs,.dock'))n.inert=on;
  root.classList.toggle('wideView',on);press('expandBoard',on);el('expandBoard').title=on?'退出大图 (Esc)':'展开预览 (F)';
  el('expandBoard').setAttribute('aria-label',on?'退出大图':'展开预览');queue();
 }
 function clear(){
  hideLens();
  liveTicket++;current=null;hits=[];expand(false);el('viewControls').hidden=true;el('copperPanel').hidden=true;
  canvas.hidden=true;board.removeAttribute('hidden');put('viewNote','');put('loadNotice','');put('overlayInfo','等待有效图纸');
  el('clearCopper').disabled=el('loadCopper').disabled=true;
 }
 function forgetImport(){overlays.delete(3);modelKey=null}
 function reset(defaultAngle=true){Object.assign(camera(),defaultCamera());if(current.space&&defaultAngle)el('angle').value='orbit';refresh()}
 function zoomAt(factor,x=0,y=0){
  const cam=camera(),next=Math.max(.18,Math.min(30,cam.zoom*factor));
  const ratio=next/cam.zoom;cam.dx=x+(cam.dx-x)*ratio;cam.dy=y+(cam.dy-y)*ratio;cam.zoom=next;
  queue();
 }
 function rotate(x,y){const cam=camera();cam.yaw+=x;cam.tilt+=y;el('angle').value='free';queue()}
 function setLayerMode(){state.example=false;state.xray=false;source=undefined;put('loadNotice','');put('overlayWarning','');redraw()}
 el('clearCopper').onclick=()=>{liveTicket++;const key=activeKey();if(selectedBoard())overlays.set(key,null);else overlays.delete(key);setLayerMode()};
 el('loadCopper').onclick=el('importPCB').onclick=()=>el('pcbFile').click();
 el('pcbFile').onchange=async e=>{
  const f=e.target.files?.[0];if(!f||!report||(preview&&mode!==2))return;e.target.value='';
  const key=activeKey(),initial=report,token=++liveTicket;
  const message=s=>{put('loadNotice',s);put('overlayWarning',s)};
  try{
   if(f.size>16*1024*1024)throw Error('请选择 16 MB 以内的 .epcb2');
   const contents=await f.text();
   if(token!==liveTicket||report!==initial)return;
   const pcb=bridgeCopper.parse(contents,initial.edges.map(e=>e.cad));
   overlays.set(key,{name:f.name,data:pcb});state.example=false;state.xray=true;message('');redraw();
  }catch(err){if(token===liveTicket&&report===initial)message((err instanceof SyntaxError?'PCB 文本格式错误':err.message)+'。已保留原视图。')}
 };
 el('angle').onchange=e=>{
  const presets={top:[0,0],bottom:[0,Math.PI],front:[0,Math.PI/2],side:[-Math.PI/2,Math.PI/2],left:[Math.PI/2,Math.PI/2],rear:[Math.PI,Math.PI/2]};
  const selected=presets[e.target.value];reset(false);
  if(selected){[camera().yaw,camera().tilt]=selected;refresh()}
 };
 el('space').onclick=()=>{state.space=true;redraw()};el('flat').onclick=()=>{state.space=false;redraw()};
 el('parts').onclick=()=>{state.parts=!state.parts;redraw()};
 el('xray').onclick=()=>{state.xray=!state.xray;state.example=false;redraw()};
 el('sampleStack').onclick=()=>{state.example=!state.example;redraw()};
 el('dimLayers').oninput=e=>{state.dim=+e.target.value/100;put('dimAmount',e.target.value+'%');redraw()};
 el('netPick').onchange=e=>{state.net=e.target.value;redraw()};
 board.addEventListener('click',e=>{
  const n=e.target.closest('[data-net]')?.dataset.net;
  if(!current?.xray||!n)return;
  state.net=state.net===n?'':n;el('netPick').value=state.net;redraw();
 });
 el('expandBoard').onclick=()=>expand(!root.classList.contains('wideView'));
 el('homeView').onclick=()=>reset();el('larger').onclick=()=>zoomAt(1.3);el('smaller').onclick=()=>zoomAt(1/1.3);
 const pointers=new Map();let pan=false,didMove=false,first,blockClick=false;
 const local=e=>{const rect=area.getBoundingClientRect();return [e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2]};
 function distance(){const [a,b]=pointers.values();return Math.hypot(a[0]-b[0],a[1]-b[1])}
 function average(){const samples=[...pointers.values()];return [0,1].map(i=>samples.reduce((n,p)=>n+p[i],0)/samples.length)}
 area.addEventListener('wheel',e=>{
  if(!current||current.tour)return;
  e.preventDefault();zoomAt(Math.exp(-Math.max(-1,Math.min(1,e.deltaY*(e.deltaMode?16:1)/500))),...local(e));
 },{passive:false});
 area.oncontextmenu=e=>{if(current&&!current.tour)e.preventDefault()};
 area.onpointerdown=e=>{
  if(!current||current.tour)return;
  if(pointers.size>=2)return;
  if(!pointers.size){first=local(e);pan=e.button!==0||e.shiftKey;didMove=false;blockClick=false}else didMove=true;
  pointers.set(e.pointerId,local(e));
  if(e.button===1)e.preventDefault();
  if(current.space||pointers.size===2)area.setPointerCapture(e.pointerId);
 };
 area.onpointermove=e=>{
  if(!current||!pointers.has(e.pointerId))return;
  const prev=average(),d=pointers.size===2?distance():0;
  pointers.set(e.pointerId,local(e));const at=average();
  if(!didMove&&Math.hypot(at[0]-first[0],at[1]-first[1])<3)return;
  didMove=true;area.classList.add('dragging');
  if(!area.hasPointerCapture(e.pointerId)&&e.buttons)area.setPointerCapture(e.pointerId);
  if(pointers.size===2&&d>0)zoomAt(distance()/d,...prev);
  const [x,y]=at.map((n,i)=>n-prev[i]);
  if(pointers.size===2||pan||!current.space){camera().dx+=x;camera().dy+=y;queue()}
  else rotate(x*.011,y*.011);
 };
 function stop(e){
  if(!pointers.has(e.pointerId))return;
  pointers.delete(e.pointerId);blockClick=didMove;
  if(pointers.size)return;
  area.classList.remove('dragging');
  if(current?.space&&!didMove&&e.type==='pointerup'&&e.button===0){
   const [x,y]=local(e),i=hits.findIndex(([u,v,r])=>Math.hypot(x+area.clientWidth/2-u,y+area.clientHeight/2-v)<=r);
   if(i>=0)choose(i);
  }
 }
 window.addEventListener('pointerup',stop);window.addEventListener('pointercancel',stop);
 window.addEventListener('blur',()=>{pointers.clear();area.classList.remove('dragging')});
 area.addEventListener('click',e=>{if(blockClick&&e.detail){blockClick=false;e.stopPropagation()}},true);
 area.ondblclick=e=>{if(current&&!current.tour&&!e.target.closest('[role=button],[data-net]'))reset()};
 document.addEventListener('keydown',e=>{
  if(!current||current.tour||root.classList.contains('home')||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||(e.key!=='Escape'&&e.target.matches?.('input,select,textarea')))return;
  if(e.key==='Escape')expand(false);
  else if(e.key.toLowerCase()==='x')showLens();
  else if(current.xray&&current.board&&current.board.layers.length>1&&!e.repeat&&e.shiftKey&&e.key.toLowerCase()==='s'){
   if(!state.layer)state.layer=current.board.layers[0].id;
   state.dim=state.dim===0 ? .23 : 0;el('dimLayers').value=Math.round(100*state.dim);put('dimAmount',el('dimLayers').value+'%');redraw();
  }
  else if(current.xray&&current.board&&/^[tb1-9]$/i.test(e.key)){
   const id=({t:1,b:2})[e.key.toLowerCase()]||14+Number(e.key);
   if(current.board.layers.some(o=>o.id===id)){state.layer=id;redraw()}
  }
  else if(e.key.toLowerCase()==='f'&&!e.repeat)el('expandBoard').click();
  else if(['+','='].includes(e.key))zoomAt(1.25);
  else if(e.key==='-')zoomAt(.8);
  else if(e.key==='0')reset();
  else if(e.key.startsWith('Arrow')&&current.space){
   const [x,y]=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]})[e.key];
   if(e.shiftKey){camera().dx+=25*x;camera().dy+=25*y;queue()}else rotate(x*.15,y*.15);
  }else return;
  e.preventDefault();
 });
 new ResizeObserver(queue).observe(area);
 return {art,update,refresh,clear,forgetImport};
})();
