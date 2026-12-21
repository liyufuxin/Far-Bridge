'use strict';
const bridgeView=(()=>{
 const el=id=>document.getElementById(id),board=el('board'),canvas=el('solid'),area=el('modelArea'),root=document.body;
 const press=(id,value)=>el(id).setAttribute('aria-pressed',String(value));
 const example=bridgeCopper.lesson(FB01D),overlays=new Map();
 const defaultCamera=()=>({zoom:1,dx:0,dy:0,yaw:-.40,tilt:.78});
 const cameras=[defaultCamera(),defaultCamera()];
 const state={space:false,parts:true,xray:false,example:false,layer:0,net:'',dim:.23,network:true,names:true,pours:true};
 let current,source,modelKey,liveTicket=0,hits=[],queued=0;
 const camera=()=>cameras[Number(current?.space||false)];
 const activeKey=()=>preview&&mode!==2?0:rev;
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 function selectedBoard(){
  const key=activeKey();
  return overlays.has(key)?overlays.get(key):key===3?null:key===4?{data:fanSample.copper,name:'FB-02C'}:{data:FB01D,name:'FB-01D'};
 }
 function layerColor(id){return ({1:'#ff997b',2:'#76b9ff',15:'#6be1bf',16:'#e0a4ff'})[id]||`hsl(${(id*137)%360} 70% 72%)`}
 function art(v,x,y,s,clipId='pcbMaterial'){
  v.origin={x,y,s};
  const {board:b,xray,layer,dim,net}=v;
  let glyph=`<g id="copperArt" transform="translate(${x} ${y}) scale(${s} ${-s})" stroke-linecap="round" stroke-linejoin="round">`;
  // Clip the board artwork, leaving components free to overhang the routed edges.
  if(b.cutouts?.length){
   const face=contour.facePath(report.outline,b.cutouts);
   glyph+=`<defs><clipPath id="${clipId}"><path d="${face}" clip-rule="evenodd"/></clipPath></defs><g clip-path="url(#${clipId})">`;
  }
  const rect=(x,y,w,h,c,r=.06)=>`<rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const label=(x,y,size,t,c)=>`<text transform="translate(${x} ${y}) scale(1 -1)" font-size="${size*1.3}" font-weight="600" fill="${c}" font-family="Consolas,monospace">${esc(t)}</text>`;
  const ring=(x,y,o,i)=>`<circle cx="${x}" cy="${y}" r="${o/2}" fill="#ecd596"/><circle cx="${x}" cy="${y}" r="${i/2}" fill="#191919"/>`;
  if(!xray){
   for(const p of b.silk)glyph+=`<polyline points="${p.points.join(' ')}" fill="none" stroke="#b5d7ca" stroke-width="${p.w}"/>`;
   for(const o of b.letters)if(!/^H[1-4]$/.test(o.text))glyph+=label(o.x,o.y,o.h,o.text,'#c8e1d7');
  }
  const colors=netInk.colors(b), byNet=v.network;
  const inkOf=o=>byNet?(colors.get(o.net)||'#8c9499'):layerColor(o.layer);
  const opacity=o=>(net&&o.net!==net) ? .15 : 1;
  const meta=o=>`data-net="${esc(o.net)}"${o.id?` data-pad="${esc(o.id)}"`:""} data-copper="${o.layer||0}" opacity="${xray?opacity(o):1}"`;
  const tooltip=o=>o.net?'':'<title>未命名网络</title>';
  function land(o){
   const c=xray?inkOf(o):'#e2b976',hole=o.drill;
   const body=o.round?`<ellipse rx="${o.w/2}" ry="${o.h/2}" fill="${c}"/>`:rect(0,0,o.w,o.h,c,o.oval?Math.min(o.w,o.h)/2:.06);
   const opening=hole?`<g transform="rotate(${hole.angle})">${rect(0,0,hole.w,hole.h,'#191919',Math.min(hole.w,hole.h)/2)}</g>`:'';
   return `<g ${meta(o)} transform="translate(${o.x} ${o.y}) rotate(${o.angle})">${tooltip(o)}${body}${opening}</g>`;
  }
  const layers=[...b.layers].reverse().sort((a,b)=>Number(a.id===layer)-Number(b.id===layer));
  for(const {id} of layers){
   if(!xray&&id!==1)continue;
   const alpha=xray&&layer&&layer!==id?dim:1;

   glyph+=`<g data-layer="${id}" opacity="${alpha}" ${!alpha?'pointer-events="none"':''}>`;
   if(v.pours)for(const f of b.filled||[])if(f.layer===id){const ink=byNet?(colors.get(f.net)||'#b9824d'):layerColor(id),d=f.groups.map(g=>g.paths.map(pourGeometry.svgPath).join('')).join('');glyph+=`<path data-net="${esc(f.net)}" data-copper="${id}" d="${d}" fill="${ink}" fill-rule="evenodd" opacity="${xray?(net?(f.net===net ? .56 : .08):.34):.23}" pointer-events="all"><title>${esc(f.net)} · 已保存的铺铜结果</title></path>`}
   for(const p of b.lines)if(p.layer===id){
    const sw=p.w+(xray&&net&&net===p.net ? .20 : 0)+(xray ? .085 : 0);
    const ink=xray||byNet?inkOf(p):'#4d9883', dash=byNet&&xray?netInk.dash(id):'';
    glyph+=`<path ${meta(p)} d="M${p.x} ${p.y}L${p.u} ${p.v}" stroke="transparent" stroke-width="${Math.max(.82,sw)}"/>`;
    glyph+=`<path ${meta(p)} d="M${p.x} ${p.y}L${p.u} ${p.v}" stroke="${ink}" stroke-width="${sw}" stroke-dasharray="${dash||'none'}">${tooltip(p)}</path>`;
   }
   for(const o of b.pads)if(o.layer===id&&!o.drill)glyph+=land(o);
   glyph+='</g>';
  }
  for(const o of b.pads)if(o.drill)glyph+=land(o);
  for(const p of b.vias)glyph+=`<g ${meta(p)}>${tooltip(p)}${ring(p.x,p.y,p.w,p.d).replace('#ecd596',byNet?inkOf(p):'#ecd596')}</g>`;
  if(b.cutouts?.length)glyph+='</g>';
  if(v.parts)for(const m of v.models||[]){
   if(m.simplified){const face=v.xray&&v.layer===2?2:1;if(m.layer!==face)continue;const fill=({C:'#c4975d',R:'#44484b',IC:'#252b2e',D:'#d65342',J:'#89969c',SW:'#8d795f'})[m.kind]||'#78878c',alpha=v.xray ? .60 : .93;glyph+=`<g data-part="${esc(m.id)}" opacity="${alpha}" pointer-events="none"><title>${esc(m.label)} · ${esc(m.title||'简化平面外形')}${m.height?` · 型号标称高度 ${m.height} mm`:' · 高度未知'}</title>`;if(m.outline?.length){for(const ring of m.outline)glyph+=`<path d="${pourGeometry.svgPath(ring)}" fill="${fill}" fill-opacity=".92" stroke="#304d59" stroke-width=".12"/>`}else glyph+=`<g transform="translate(${m.x} ${m.y}) rotate(${m.angle||0})">${rect(0,0,m.w,m.h,fill,.1)}</g>`;if(m.kind==='J'&&m.outline?.length)glyph+=`<circle cx="${m.x}" cy="${m.y}" r=".11" fill="#f6e8c8"/>`;glyph+='</g>';continue}
   const {x,y,id,kind,mark,w,h}=m;
   glyph+=`<g transform="translate(${x} ${y})" data-part="${id}" opacity="${xray ? .22 : 1}" pointer-events="none">`;
   if(kind==='J'){
    glyph+=rect(0,0,8.94,6.48,'#abbcc4',.42)+rect(0,-2.86,8.68,.48,'#e1e9e9',.13);
    for(const d of [-1,1])glyph+=rect(d*1.85,-1.14,.78,1.04,'#536771',.1)+rect(d*4.84,-.45,.8,1.02,'#d2dadd');
    glyph+=label(-1.07,.52,1.22,'J1','#203c45');
   }else if(kind==='IC'||kind==='SMA'||kind==='TRIM'){
    for(const p of b.pads)if(p.id.startsWith(id+'.'))glyph+=rect(p.x-x,p.y-y,p.w*.92,p.h*.74,'#cad6d6');
    glyph+=rect(0,0,w,h,kind==='TRIM'?'#dcd9c6':'#172020',.16);
    if(kind==='TRIM')glyph+=ring(0,0,2.85,2.4)+rect(0,0,1.7,.28,'#b7c3bd')+rect(0,0,.28,1.7,'#b7c3bd');
    else if(kind==='SMA')glyph+=rect(0,1.4,w,.42,'#c8d2cc');
    else glyph+=label(-.5,-.22,.58,id,'#ddd');
   }else{
    glyph+=rect(0,0,2,1.25,kind==='D'?'#ffd5aa':kind==='C'?'#c99456':kind==='NT'?'#427776':'#16191b');
    for(const d of [-1,1])glyph+=rect(.9*d,0,.4,1.25,'#cbd5d7');
    glyph+=kind==='D'?rect(0,0,1.16,1,'#f3785f',.18):label(-.54,-.16,.42,mark??(id==='R1'?'102':'512'),'#edefee');
   }
   glyph+='</g>';
  }
  glyph+='<g class="wireNames"></g></g>';return glyph;
 }
 function labelNets(container,v,lensScale=1){
  const g=container.querySelector('.wireNames');if(!g||!v?.board||v.space)return;
  const scale=(board.getScreenCTM()?.a||1)*v.origin.s*lensScale;
  if(!v.names||v.tour||(!v.xray&&!v.network)){g.replaceChildren();return}
  const colors=netInk.colors(v.board);
  const txt=netInk.labels(v,report.outline,report.rows,scale).map(q=>{
   const {name,x,y,ax,ay,width:w,height:h,size}=q,ink=v.network?colors.get(name):layerColor(q.layer);
   return `<g data-net="${esc(name)}" data-copper="${q.layer}" class="wireName"><path d="M${ax} ${ay} L${x} ${y}" stroke="${ink}" stroke-width="${size*.092}"/><circle cx="${ax}" cy="${ay}" r="${size*.155}" fill="${ink}"/><g transform="translate(${x} ${y}) scale(1 -1)"><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="${size*.33}" fill="#101e20" stroke="${ink}" stroke-width="${size*.054}"/><text font-family="Consolas,monospace" font-weight="bold" font-size="${size}" y="${size*.33}" text-anchor="middle" fill="${ink}">${esc(q.title)}</text></g></g>`;
  }).join('');g.innerHTML=txt;
 }
 function pickNet(n){if(!current?.board||!n)return;if(!current.xray){state.net='';state.layer=0}if(state.layer&&![...current.board.lines,...current.board.pads,...(current.board.filled||[])].some(a=>a.net===n&&(a.layer===state.layer||a.drill&&state.layer<=2)))state.layer=0;state.xray=true;state.net=state.net===n?'':n;el('netPick').value=state.net;redraw()}
 function networkView(){if(activeKey()===4)overlays.delete(4);state.network=state.names=state.xray=true;state.space=state.example=false;state.net='';state.layer=0;source=undefined;redraw()}
 function legend(b){
  const row=el('netLegend');row.replaceChildren();if(!b)return;
  const all=netInk.colors(b);
  for(const [n,ink] of [...all].slice(0,32)){
   const button=document.createElement('button');button.type='button';button.className='chip';button.dataset.key=n;button.textContent=n;
   button.title=n+' '+netInk.describe(b,n);button.style.setProperty('--net',ink);button.onclick=()=>pickNet(n);row.append(button);
  }
  if(all.size>32){const more=document.createElement('span');more.textContent='其余 '+(all.size-32)+' 个可在「全部网络」中选择';row.append(more)}
  const e=document.createElement('span');e.textContent=[b.layers.some(q=>q.id===1)?'实线 顶层':'',b.layers.some(q=>q.id===2)?'虚线 底层':'',b.layers.some(q=>q.id>2)?'点划线 内层':''].filter(Boolean).join(' · ');row.append(e);
 }
 function buildLayers(b){
  const layers=el('layerList'),select=el('netPick');layers.replaceChildren();select.replaceChildren(new Option('全部网络',''));
  state.layer=0;state.net='';legend(b);if(!b)return;
  for(const {id,name} of [{id:0,name:'全部层'},...b.layers]){
   const item=document.createElement('button');item.dataset.layer=id;item.textContent=name;
   if(id)item.style.setProperty('--wire',layerColor(id));
   item.onclick=()=>{state.layer=id;redraw()};layers.append(item);
  }
  for(const net of [...new Set([...b.lines,...b.pads,...b.vias,...(b.filled||[]),...(b.pours||[])].map(p=>p.net).filter(Boolean))].sort())select.add(new Option(net,net));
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
  const {x,y,s}=current.origin;
  const face=contour.facePath(report.outline,current.board.cutouts,u=>x+u*s,v=>y-v*s);
  const fill=`<path d="${face}" fill-rule="evenodd" fill="#162c28" stroke="#a0beaf"/>`;
  const drill=report.rows.map(p=>circle(x+p.x*s,y-p.y*s,p.r*s,'#191919','#779286')).join('');
  const lensView={...current,xray:true,parts:false,net:current.xray?state.net:'',layer:current.xray?state.layer:0};
  const wires=art(lensView,x,y,s,'lensMaterial');
  glass.innerHTML=fill+wires.replace('id="copperArt"','')+drill;
  hover.hidden=true;lens.hidden=false;labelNets(glass,lensView,1.45);moveLens();
 }
 area.addEventListener('pointermove',e=>{cursor=[e.clientX,e.clientY];moveLens()});
 area.addEventListener('pointerleave',()=>{cursor=null;hideLens()});
 document.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='x')hideLens()});
 window.addEventListener('blur',hideLens);
 const hover=el('netHover');
 area.addEventListener('pointermove',e=>{
  const a=e.target.closest('[data-net]'),n=a?.dataset.net;hover.hidden=!n||current?.space||!lens.hidden||e.buttons>0;
  if(hover.hidden)return;
  const layer=a.dataset.copper==='12'?'金属化通孔焊盘':current.board.layers.find(o=>o.id===+a.dataset.copper)?.name||'过孔';
  hover.textContent=[n,netInk.describe(current.board,n),a.dataset.pad,layer].filter(Boolean).join(' · ');
  const rect=area.getBoundingClientRect();hover.style.left=Math.max(0,Math.min(rect.width-hover.offsetWidth,e.clientX-rect.left+13))+'px';hover.style.top=Math.max(0,e.clientY-rect.top-hover.offsetHeight-10)+'px';
 });
 area.addEventListener('pointerleave',()=>hover.hidden=true);
 // Focus keeps the selected point centered as the board turns. All dimensions
 // are in board coordinates. End the inspection before changing the source.
 let spot=null,flight=0,locked=false,priorView=null;
 const cancelFlight=()=>{cancelAnimationFrame(flight);flight=0};
 function stopSpot(resetView=true){
  if(!spot)return;
  cancelFlight();spot=null;locked=false;el('partSpot').hidden=true;
  if(current)current.spot=null;
  if(priorView&&resetView){
   Object.assign(state,priorView.state);cameras.forEach((c,i)=>Object.assign(c,priorView.cameras[i]));el('angle').value=priorView.angle;
  }else{cameras.forEach(c=>Object.assign(c,defaultCamera()));el('angle').value='orbit'}
  priorView=null;if(resetView)redraw()
 }
 function spotTarget(){
  const a=spot,cam=camera(),W=area.clientWidth,H=area.clientHeight;
  if(!a||!W||!H)return null;
  const span=Math.max(a.model?.w||0,a.model?.h||0,a.diameter||0,2),high=Math.max(a.part||0,Math.abs(a.plane||0),1);
  if(!current.space){
   const o=current.origin;if(!o)return null;
   const s=Math.min(W/690,H/470),zoom=Math.max(.8,Math.min(9,Math.min(W,H)*.34/(s*o.s*span)));
   return {...cam,zoom,dx:(345-o.x-o.s*a.x)*s*zoom,dy:(235-o.y+o.s*a.y)*s*zoom};
  }
  const [l,r,b,t,w,h]=report.edges.map(e=>e.cad),thick=a.board||current.board?.thickness||1.6;
  const base=Math.min(W/(w*1.2+h*.37),H/(h*1.08+w*.09+thick));
  const zoom=Math.max(.025,Math.min(14,Math.min(W*.44/(span*1.4),H*.62/(high+span*.85+thick))/base));
  const tilt=a.layer===1?1.04:Math.PI-1.04,yaw=-.36;
  return {zoom,tilt,yaw,dx:0,dy:0};
 }
 function centerSpot(cam){
  const a=spot,[l,r,b,t,w,h]=report.edges.map(e=>e.cad),thick=a.board||current.board?.thickness||1.6;
  const px=Math.min(area.clientWidth/(w*1.2+h*.37),area.clientHeight/(h*1.08+w*.09+thick))*cam.zoom;
  const x=a.x-(l+r)/2,y=a.y-(b+t)/2,z=(a.layer===1?1:-1)*(thick/2+Math.max(a.part||0,a.plane||0)/2);
  cam.dx=-(Math.cos(cam.yaw)*x-Math.sin(cam.yaw)*y)*px;
  cam.dy=((Math.sin(cam.yaw)*x+Math.cos(cam.yaw)*y)*Math.cos(cam.tilt)+Math.sin(cam.tilt)*z)*px;
 }
 function fly(animate=true){
  cancelFlight();if(!spot)return;
  const end=spotTarget();if(!end)return;
  if(current.space)centerSpot(end);
  const cam=camera(),start={...cam},begin=performance.now();locked=true;
  const frame=t=>{
   if(!spot||!current)return;
   const p=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?Math.min(1,Math.max(0,(t-begin)/600)):1;
   const k=p*p*p*(10-15*p+6*p*p);
   for(const key of Object.keys(start))cam[key]=start[key]+(end[key]-start[key])*k;
   refresh();flight=p<1?requestAnimationFrame(frame):0;
  };
  frame(begin);
 }
 function locate(a){
  if(!current?.board||a.pcb!==current.board||current.tour)return;
  if(!spot)priorView={state:{...state},angle:el('angle').value,cameras:cameras.map(c=>({...c}))};
  if(current.space)Object.assign(camera(),frame3D(camera()));
  cancelFlight();spot=a;state.parts=true;state.space=true;state.layer=a.layer;state.xray=a.layer===2;state.net='';state.example=false;
  el('angle').value='free';el('partSpot').hidden=false;el('partSpot').dataset.warn=String(a.risk);
  put('spotRef',a.ref+' · '+(a.layer===1?'顶面':'底面'));put('spotStatus',a.status);
  redraw();area.scrollIntoView({block:'nearest'});canvas.focus({preventScroll:true});fly();
 }
 el('spotBack').onclick=()=>{stopSpot();el('assemblyOpen').click()};el('spotOff').onclick=()=>stopSpot();
 function mark2D(){
  if(!spot||!current?.origin||current.space||!current.parts||spot.layer!==(current.xray&&current.layer===2?2:1))return;
  const a=spot,o=current.origin,s=o.s,g=document.createElementNS('http://www.w3.org/2000/svg','g');
  const x=o.x+a.x*s,y=o.y-a.y*s,r=Math.max(1.5,a.diameter/2||0,(a.model?.w||0)*.62,(a.model?.h||0)*.62)*s;
  g.setAttribute('pointer-events','none');g.setAttribute('id','partHalo');
  const color=a.risk?'#ff916a':'#ffdc80';
  g.innerHTML=`<circle cx="${x}" cy="${y}" r="${r}" stroke="${color}" stroke-width="2.2" vector-effect="non-scaling-stroke" fill="${color}" fill-opacity=".12"/><circle cx="${x}" cy="${y}" r="${r*1.11}" stroke="${color}" vector-effect="non-scaling-stroke" stroke-dasharray="4 3" fill="none"/>`;
  board.append(g);
 }

 function update(){
  hover.hidden=true;
  hideLens();
  const tour=root.classList.contains('tour'),key=activeKey(),overlay=selectedBoard(),data=overlay?.data;
  if(!tour&&modelKey!==key){modelKey=key;state.example=false;state.layer=0;state.net='';source=undefined;put('loadNotice','');put('overlayWarning','');Object.assign(cameras[0],defaultCamera());Object.assign(cameras[1],defaultCamera());el('angle').value='orbit'}
  const space=!tour&&state.space,xray=!tour&&!space&&state.xray,lesson=xray&&state.example&&key!==3&&data===FB01D;
  const pcb=tour?null:lesson?example:data;
  if(spot&&(spot.pcb!==pcb||tour||preview||report.scene)){stopSpot(false)}
  if(!tour&&source!==pcb){source=pcb;buildLayers(pcb)}
  const models=pcb&&(!pcb.skipped||pcb.external)?bridgeCopper.models(pcb,FB01D):[];
  const hasParts=models.length>0||!!report.scene||!!spot;
  const hasPours=!!pcb?.filled?.length;
  const description=lesson?'四层教学示例 · 非 FB-01D 实际走线':pcb?`${overlay.name} · ${pcb.layers.length===1?pcb.layers[0].name+'走线':pcb.layers.length+' 个走线层'} · ${pcb.lines.length} 段线 · ${pcb.pads.length} 个焊盘${hasPours?' · '+new Set(pcb.filled.map(f=>f.layer)).size+' 面铺铜':''}${models.some(m=>m.simplified)?' · '+models.length+' 个元件外形':''}`:'DXF 仅含机械轮廓，可叠加同板框的 .epcb2';
  const warning=(pcb?.cutouts?.length?` · ${pcb.cutouts.length} 个板内镂空`:'')+(pcb?.skipped?` · ${pcb.skipped} 个未支持图元已略过`:'')+(data?.vias.some(o=>!o.through)?' · 层跨度未知的过孔仅在 2D 标记':'');
  const label=description+warning;
  const parts=state.parts&&hasParts&&!tour;
  current={...state,spot,board:pcb,models,tour,space,xray,parts,lesson,pcbName:overlay?.name||null};
  el('viewControls').hidden=tour;
  board.toggleAttribute('hidden',space);canvas.hidden=!space;
  el('copperPanel').hidden=!xray;el('angle').hidden=!space;el('xray').hidden=space;
  el('parts').disabled=!hasParts;el('parts').title=hasParts?'显示或隐藏元件外形，保留焊盘和检测结果':'当前板图没有匹配的元件外形';el('pours').hidden=!hasPours;press('pours',state.pours);
  press('flat',!space);press('space',space);press('parts',parts);press('xray',xray);
  press('netMode',state.network);press('netNames',state.names);put('netMode',state.network?'按网络':'按图层');
  el('netMode').hidden=!pcb;el('netNames').hidden=!pcb||space||!xray&&!state.network;
  el('netLegend').hidden=!pcb||!state.network;el('layerList').classList.toggle('byNet',state.network);
  for(const a of el('netLegend').querySelectorAll('button'))a.setAttribute('aria-pressed',String(a.dataset.key===state.net));
  press('sampleStack',lesson);el('sampleStack').hidden=key===3||data!==FB01D;
  put('sampleStack',lesson?'返回实际走线':'四层示例');
  el('layerList').hidden=!pcb;
  // The 3D selector shares the actual board's selection, not the teaching overlay.
  const pick=el('netPick'),anchor=el(space?'angle':'netMode');
  if(space&&pick.previousElementSibling!==anchor)anchor.after(pick);
  if(!space&&pick.nextElementSibling!==anchor)anchor.before(pick);
  pick.hidden=!pcb||pick.options.length<2;pick.value=state.net;
  if(pick.options.length)pick.options[0].textContent=space?'高亮网络':'全部网络';
  pick.style.color=space&&state.net?netInk.colors(pcb).get(state.net):'';
  el('importPCB').hidden=lesson||!!report.standalone;
  el('dimLabel').hidden=!pcb||pcb.layers.length<2||!state.layer;
  for(const btn of el('layerList').children)btn.setAttribute('aria-pressed',String(+btn.dataset.layer===state.layer));
  let netMsg='';put('netChain','');
  if(xray&&pcb&&state.net){
   const match=p=>p.net===state.net,lines=pcb.lines.filter(match),pads=pcb.pads.filter(match),vias=pcb.vias.filter(match);
   const endpoints=pads.map(o=>o.id).filter(Boolean);
   if(endpoints.length)put('netChain','焊盘　'+endpoints.slice(0,36).join(' · ')+(endpoints.length>36?'　等 '+endpoints.length+' 个':''));
   const route=pcb.layers.filter(l=>[...lines,...pads,...(pcb.filled||[]).filter(o=>o.net===state.net)].some(o=>o.layer===l.id||o.drill&&l.id<=2)).map(l=>l.name).join(' / ');
   netMsg=' · '+[state.net,netInk.describe(pcb,state.net),route,lines.length+' 段线',vias.length+' 个过孔'].filter(Boolean).join(' · ');
  }
  put('copperNote',label+(netMsg||(pcb?(matchMedia('(pointer:coarse)').matches?' · 点线高亮网络':' · 点线高亮网络，按住 X 局部透视'):'')));
  const overlayText=(data?overlay.name+(models.length?' · '+models.length+' 个简化元件外形':' · 无匹配模型'):'仅机械图')+warning;
  const height=data?.thickness?`板厚 ${data.thickness} mm`:'假设板厚 1.6 mm';
  const touch=matchMedia('(pointer:coarse)').matches;
  const tips3=touch?'单指旋转，双指平移和缩放':'拖动旋转，右键平移，滚轮缩放';
  const tips2=touch?'单指平移，双指缩放':'拖动平移，滚轮缩放，按住 X 局部透视';
  const routeNote=space&&pcb&&state.net?[state.net,netInk.describe(pcb,state.net),pcb.layers.filter(l=>pcb.lines.some(p=>p.layer===l.id&&p.net===state.net)||pcb.pads.some(p=>(p.layer===l.id||p.drill&&l.id<=2)&&p.net===state.net)||(pcb.filled||[]).some(p=>p.layer===l.id&&p.net===state.net)).map(l=>l.name).join(' / '),'仅显示当前可见面'].filter(Boolean).join(' · '):'';
  const unknownHeights=models.filter(m=>m.simplified&&m.height==null).length;
  const note3=space&&parts&&unknownHeights?` · 浅色虚线表示高度未知（全板 ${unknownHeights} 个）`:'';
  const guide=space?(routeNote?routeNote+note3:`${overlayText} · ${height}${note3}　${tips3}`):xray?'':(data?overlayText+'　·　'+tips2:'DXF 仅机械图 · 在「参数与图层」叠加 PCB');
  if(spot){
   const msg=parts?(space?(spot.plane!=null?'浅蓝虚线框为名义壳面，红色填充为名义干涉区域。':'未给定完整壳体尺寸，仅定位元件。'):spot.layer===(xray&&current.layer===2?2:1)?'圆环标出定位点。':'当前为另一面，点 2D 返回定位面。'):'元件已隐藏。';
   spot.back=false;spot.guide=msg+'定位依据为'+spot.anchor+'。'+(spot.source||'')+(space?'　'+tips3:'');put('viewNote',spot.guide);
  }else put('viewNote',tour?'':guide);put('overlayInfo',(lesson?'FB-01D':overlayText)+(report.standalone?'。独立板图仅预览，不套用定位销。':'。孔位以当前 DXF 为准。'));
  put('clearCopper',data?'移除叠层':key===4?'恢复 FB-02C':'恢复 FB-01D');el('clearCopper').hidden=!data&&key===3||report.standalone;
  el('importPCB').disabled=el('loadCopper').disabled=!!report.standalone||!!(preview&&mode!==2);el('clearCopper').disabled=el('loadCopper').disabled;
  return current;
 }
 // Fit the projected board and visible mounted bodies before applying the
 // user's pan and zoom. A focused view already has its own framing.
 function frame3D(cam){
  if(!current?.space||spot||!current.parts||!current.board?.external||!current.models.length)return cam;
  const W=area.clientWidth,H=area.clientHeight;if(!W||!H)return cam;
  const [l,r,b,t,w,h]=report.edges.map(e=>e.cad),thick=current.board.thickness||1.6;
  const scale=Math.min(W/(w*1.2+h*.37),H/(h*1.08+w*.09+thick));
  const cs=Math.cos(cam.tilt),sn=Math.sin(cam.tilt),a=Math.cos(cam.yaw),q=Math.sin(cam.yaw);
  const rx=(Math.abs(a)*w+Math.abs(q)*h)/2,ry=(Math.abs(cs)*(Math.abs(q)*w+Math.abs(a)*h)+Math.abs(sn)*thick)/2;
  let left=-rx,right=rx,low=-ry,high=ry;
  for(const m of current.models){
   // Include both faces even after crossing 90° so the framing stays continuous.
   const sign=m.layer===1?1:-1;if(!m.height)continue;
   const x=m.x-(l+r)/2,y=m.y-(b+t)/2,u=a*x-q*y,v=cs*(q*x+a*y);
   const radius=m.diameter?m.diameter/2:Math.hypot(m.w,m.h)/2;
   const base=v+sn*sign*thick/2,end=base+sn*sign*m.height;
   left=Math.min(left,u-radius);right=Math.max(right,u+radius);
   low=Math.min(low,base-Math.abs(cs)*radius,end-Math.abs(cs)*radius);
   high=Math.max(high,base+Math.abs(cs)*radius,end+Math.abs(cs)*radius);
  }
  if(left===-rx&&right===rx&&low===-ry&&high===ry)return cam;
  const px=Math.min(scale,.93*W/(right-left),.91*H/(high-low));
  return {...cam,zoom:cam.zoom*px/scale,dx:cam.dx-cam.zoom*px*(left+right)/2,dy:cam.dy+cam.zoom*px*(low+high)/2};
 }
 function refresh(){
  if(!current||!report)return;
  if(current.tour){board.style.transform='';return}
  const cam=camera();
  if(current.space){
   hits=drawSolid(canvas,report,current,frame3D(cam),focus);
   if(spot){const back=Math.cos(cam.tilt)*(spot.layer===1?1:-1)<-0.0001;
    if(!!spot.back!==back){spot.back=back;put('viewNote',back?'定位元件在背面，旋转板图或点 3D 回到安装面。':spot.guide)}
   }
  }
  else {board.style.transform=`translate(${cam.dx}px,${cam.dy}px) scale(${cam.zoom})`;const g=board.querySelector('.wireNames');if(g){const key=cam.zoom+'-'+area.clientWidth+'-'+area.clientHeight;if(g.dataset.view!==key){g.dataset.view=key;labelNets(board,current)}}moveLens()}
 }
 function queue(){if(!queued)queued=requestAnimationFrame(()=>{queued=0;refresh()})}
 function redraw(){if(report)draw(report)}
 function expand(on){
  for(const n of document.querySelectorAll('#rail,#unfold,.deskTop,#tabs,.dock'))n.inert=on;
  root.classList.toggle('wideView',on);press('expandBoard',on);el('expandBoard').title=on?'退出大图 (Esc)':'展开预览 (F)';
  el('expandBoard').setAttribute('aria-label',on?'退出大图':'展开预览');queue();
 }
 function clear(){
  stopSpot(false);hideLens();
  liveTicket++;current=null;hits=[];expand(false);el('viewControls').hidden=true;el('copperPanel').hidden=true;
  canvas.hidden=true;board.removeAttribute('hidden');put('viewNote','');put('loadNotice','');put('overlayInfo','等待有效图纸');
  el('clearCopper').disabled=el('loadCopper').disabled=true;
 }
 function forgetImport(data,name){overlays.delete(3);if(data)overlays.set(3,{data,name});modelKey=null;source=undefined}
 function reset(defaultAngle=true){cancelFlight();locked=false;Object.assign(camera(),defaultCamera());if(current.space&&defaultAngle)el('angle').value='orbit';refresh()}
 function zoomAt(factor,x=0,y=0){
  cancelFlight();locked=false;const cam=camera(),next=Math.max(.02,Math.min(30,cam.zoom*factor));
  const ratio=next/cam.zoom;cam.dx=x+(cam.dx-x)*ratio;cam.dy=y+(cam.dy-y)*ratio;cam.zoom=next;
  queue();
 }
 function rotate(x,y){const cam=camera();cam.yaw+=x;cam.tilt+=y;if(spot&&locked)centerSpot(cam);el('angle').value='free';queue()}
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
   const pcb=bridgeCopper.parse(contents,initial.edges.map(e=>e.cad),initial.outline);
   overlays.set(key,{name:f.name,data:pcb});state.example=false;state.xray=true;message('');redraw();
  }catch(err){if(token===liveTicket&&report===initial)message((err instanceof SyntaxError?'PCB 文本格式错误':err.message)+'。已保留原视图。')}
 };
 el('angle').onchange=e=>{
  const presets={top:[0,0],bottom:[0,Math.PI],front:[0,Math.PI/2],side:[-Math.PI/2,Math.PI/2],left:[Math.PI/2,Math.PI/2],rear:[Math.PI,Math.PI/2]};
  const selected=presets[e.target.value];reset(false);
  if(selected){[camera().yaw,camera().tilt]=selected;refresh()}
 };
 el('space').onclick=()=>{state.space=true;redraw();if(spot)fly()};el('flat').onclick=()=>{state.space=false;if(spot){state.layer=spot.layer;state.xray=spot.layer===2}redraw();if(spot)fly()};
 el('parts').onclick=()=>{state.parts=!state.parts;redraw()};el('pours').onclick=()=>{state.pours=!state.pours;redraw()};
 el('xray').onclick=()=>{state.xray=!state.xray;state.example=false;redraw()};
 el('sampleStack').onclick=()=>{state.example=!state.example;redraw()};
 el('dimLayers').oninput=e=>{state.dim=+e.target.value/100;put('dimAmount',e.target.value+'%');redraw()};
 el('netMode').onclick=()=>{state.network=!state.network;redraw()};el('netNames').onclick=()=>{state.names=!state.names;redraw()};
 el('netPick').onchange=e=>{state.net=e.target.value;if(state.space&&state.net)state.xray=true;if(state.net&&state.layer&&![...current.board.lines,...current.board.pads,...(current.board.filled||[])].some(a=>a.net===state.net&&(a.layer===state.layer||a.drill&&state.layer<=2)))state.layer=0;e.target.blur();redraw()};
 board.addEventListener('click',e=>{
  const n=e.target.closest('[data-net]')?.dataset.net;
  if(current?.board&&n)pickNet(n);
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
  cancelFlight();if(pointers.size>=2)return;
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
  if(pointers.size===2||pan||!current.space){locked=false;camera().dx+=x;camera().dy+=y;queue()}
  else { const faceSign=Math.cos(camera().tilt)<0?-1:1; rotate(x*faceSign*.011,-y*.011); }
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
  if(e.key.startsWith('Arrow'))cancelFlight();
  if(e.key==='Escape'){if(spot&&!root.classList.contains('wideView'))stopSpot();else expand(false)}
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
 new ResizeObserver(()=>{if(spot&&locked&&!flight)fly(false);else queue()}).observe(area);
 function flatMechanical(){state.space=state.example=state.xray=false;state.net='';state.layer=0;source=undefined}
 function highlight(net){if(!current?.board)return;stopSpot();state.layer=0;state.net=net;state.xray=true;state.network=state.names=true;redraw()}
 return {imported:()=>overlays.get(3)?.data,locate,stopSpot,mark2D,art,update,refresh,clear,forgetImport,networkView,flatMechanical,redraw,highlight};
})();



