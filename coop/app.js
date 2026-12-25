'use strict';
const $=id=>document.getElementById(id),fmt=(x,n=3)=>Number.isFinite(x)?x.toFixed(n):'—';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof text==='string'?new TextEncoder().encode(text):text)),v=>v.toString(16).padStart(2,'0')).join('');
const text=(id,v)=>{$(id).textContent=v},buttons=(key,fn)=>document.querySelectorAll(`[data-${key}]`).forEach(b=>fn(b,b.dataset[key]));
let example,state,selected,extra=[],view='plan',seq=0,timer,revision=0;
const planColor='#246da2',ribColor='#087b69',trace='#bf5122';
let sectionTab='seat',partsVisible=true,layerFocus=0,layerXray=false;
const profile=FBSection.mount(tab=>{sectionTab=tab;showChoices()});
function syncPartsButton(shellOnly=false){
 const b=$('partsToggle'),available=!!state?.pcb?.componentModels?.length;
 const direct=view==='plan'||(view==='solid'&&!shellOnly);
 b.disabled=!available;
 if(available&&direct)b.setAttribute('aria-pressed',String(partsVisible));else b.removeAttribute('aria-pressed');
 text('partsAction',!available?'无元件外形':!direct?'查看元件':partsVisible?'隐藏元件':'显示元件');
 b.title=!available?'这块板没有可显示的元件外形':!direct?(shellOnly?'切到装配并显示元件':'切到整板并显示元件'):'切换整板和 3D 结构的元件显示，不影响检查结果';
 $('componentLegend').hidden=!available||!direct||!partsVisible;
}
function syncPcbTools(){
 const pcb=state?.pcb,layers=Array.isArray(pcb?.layers)?pcb.layers:[];
 const copperView=view==='plan',multi=layers.length>1;
 if(layerFocus&&!layers.some(x=>x.id===layerFocus)){layerFocus=0;layerXray=false}
 if(!layerFocus)layerXray=false;
 $('pcbTools').hidden=!(multi&&copperView);syncPartsButton();
 $('componentLegend').textContent=copperView&&layerFocus&&!layerXray?'元件参考外形（背景）':'元件参考外形';
 $('copperLayerWrap').hidden=!multi||!copperView;$('xrayToggle').hidden=!multi||!copperView;$('xrayToggle').disabled=!layerFocus;
 const select=$('copperLayer');select.replaceChildren(new Option('全部层','0'),...layers.map(x=>new Option(x.name,String(x.id))));select.value=String(layerFocus);
 $('xrayToggle').textContent=!layerFocus?'层间透视 · 先选一层':layerXray?'透视已开':'层间透视';$('xrayToggle').setAttribute('aria-pressed',String(layerXray));
}
function plot(sectionMode){
 if(!state||!selected)return;
 FBHints.close();$('drawingNote').className='';$('drawingNote').hidden=true;text('drawingNote','');
 const solid=view==='solid',section=view==='section';
 $('profile').hidden=!section;$('legend').hidden=section;
 $('diagram').hidden=solid||section;$('solid').hidden=!solid;
 syncPcbTools();
 text('drawingTitle',section?'装配剖面':solid?'装配示意':view==='corner'?'板边放大':view==='rib'?'支撑面放大':'装配平面');
 const corner=view==='corner';
 const fixedPads=state.opts.pads?.length||0;
 $('ribLegend').hidden=corner||!state.s.ribs.length;text('ribLegend',fixedPads&&view!=='rib'?'支撑筋与支撑台':'支撑筋');
 $('copperLegend').hidden=corner&&selected.r.xy.value>=0;
 text('copperLegend',solid?'定位柱':corner?'重叠区':layerFocus?`${state.pcb.layers.find(x=>x.id===layerFocus)?.name||'选中铜层'}${layerXray?' · 其他层淡化':' · 单层查看'}`:'铜层、网络与过孔');
 $('copperLegend').classList.toggle('clash',corner);
 if(step===0)text('tip',corner?'橙色为重叠区。试试只改底壳内圆角。':'点「板角」查看橙色重叠区。');
 if(step===2)text('tip',solid?`选「只看底壳」，观察支撑筋如何避开走线和过孔。`:'选「3D 结构」再点「只看底壳」，比较修改前后绿色支撑筋的变化。');
 $('copperLegend').classList.toggle('pin',solid);
 buttons('view',(b,k)=>b.setAttribute('aria-pressed',view===k));
 if(section){
  if(step===2)text('tip','把柱心偏移 0.15 mm，观察右侧孔壁。');
  profile.show(state,selected,sectionMode);return;
 }
 showChoices();
 if(solid){model.show(state,selected,partsVisible);return}
 const {s,g}=state,p=selected,r=p.r, xy=r.xy,mid=xy.at.map((x,i)=>(x+xy.wall[i])/2);
 const near=(o,a)=>o&&a&&o.net===a.net&&o.x===a.x&&o.y===a.y;
 const interest=[...g.bottom,...g.vias].filter(o=>near(o,r.rib.lines.min)||near(o,r.rib.vias.min));
 const contact=s.ribs.filter(box=>!state.opts.pads?.some(pad=>pad.every((v,i)=>v===box[i])));
 const boxes=contact.flatMap(b=>contour.box(b)),[l,h,b,t]=contour.bounds(view==='plan'||!boxes.length?s.outer:boxes);
 const cx=view==='corner'?mid[0]:(l+h)/2,cy=view==='corner'?mid[1]:(b+t)/2;
 const rotate=view==='rib'&&t-b>h-l,w=rotate?t-b:h-l,height=rotate?h-l:t-b;
 const scale=view==='corner'?Math.min(92,195/(Math.abs(xy.value)+.5)):Math.min(642/(w||1),249/(height||1));
 const to=([x,y])=>[350+(rotate?y-cy:x-cx)*scale,154-(rotate?x-cx:y-cy)*scale].map(n=>+n.toFixed(3));
 const path=pts=>'M'+pts.map(q=>to(q).join(',')).join('L')+'Z';
 const shape=(pts,fill,stroke,width=1.3)=>`<path d="${path(pts)}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
 function dot(q,r,fill,stroke='none',sw=1){let [x,y]=to(q);return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`}
 const line=(a,b,col,width,extra='')=>`<path d="M${to(a)}L${to(b)}" stroke="${col}" stroke-width="${width}" fill="none" stroke-linecap="round" ${extra}/>`;
 const label=(x,y,msg,c,anchor='middle')=>`<text x="${x}" y="${y}" font-size="15" font-weight="600" text-anchor="${anchor}" fill="${c}" stroke="white" stroke-width="4" paint-order="stroke">${esc(msg)}</text>`;
 let v=shape(s.outer,'#d3dce4','#768595')+shape(p.outline,'white','#52687a',1.7);
 v+=`<path d="${[g.outline,...g.cutouts].map(path).join('')}" fill="#d7eaf8" fill-rule="evenodd" stroke="${planColor}" stroke-width="1.6"/>`;
 if(xy.value<0&&view!=='rib'){
  v+=`<defs><clipPath id="outside"><path d="${path(s.outer)+path(p.outline)}" clip-rule="evenodd"/></clipPath></defs><path d="${[g.outline,...g.cutouts].map(path).join('')}" fill="#ed905b" fill-rule="evenodd" clip-path="url(#outside)"/>`;
 }
 for(const z of g.holes)v+=dot([z.x,z.y],z.r*scale,'white',planColor);
 for(const [x,y,r] of s.pins)v+=dot([x,y],r*scale,'#738398');
 for(const box of s.ribs)v+=shape(contour.box(box),'#8396a32a','#899aaa',.7);
 for(const box of p.proposal.ribs)v+=shape(contour.box(box),'#85cdb6',ribColor,1.2);
 if(view!=='corner'){
  const pcb=state.pcb||{},bounds=pcb.outline?.length?contour.bounds(pcb.outline):contour.bounds(g.outline),dx=(s.datum?.[0]??0)-bounds[0],dy=(s.datum?.[1]??0)-bounds[2];
  const layerLines=pcb.lines||[],layerInk=id=>({1:'#c4532c',2:'#176ba0',15:'#09866d',16:'#8b53a7'})[id]||`hsl(${(id*137)%360} 58% 42%)`;
  const layerName=id=>id===12?'多层通孔':pcb.layers?.find(a=>a.id===id)?.name||`铜层 ${id}`;
  const layerAlpha=id=>!layerFocus||id===layerFocus?1:(layerXray ? .2 : 0);
  const transformed=rotate
   ?`matrix(0 ${-scale} ${scale} 0 ${350+(dy-cy)*scale} ${154+(cx-dx)*scale})`
   :`matrix(${scale} 0 0 ${-scale} ${350+(dx-cx)*scale} ${154+(cy-dy)*scale})`;
  if(partsVisible)for(const m of pcb.componentModels||[]){
   const face=m.layer===2?2:1,alpha=layerFocus&&!layerXray?0.45:layerAlpha(face);if(!alpha)continue;
   let rings=(m.outline||[]).filter(q=>Array.isArray(q)&&q.length>=3&&q.every(a=>Array.isArray(a)&&a.length>=2&&a.every(Number.isFinite))).map(q=>q.map(([x,y])=>[x+dx,y+dy]));
   if(!rings.length&&[m.x,m.y,m.w,m.h].every(Number.isFinite)){
    const angle=(m.angle||0)*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle);
    rings=[[[-m.w/2,-m.h/2],[m.w/2,-m.h/2],[m.w/2,m.h/2],[-m.w/2,m.h/2]].map(([x,y])=>[m.x+x*co-y*si+dx,m.y+x*si+y*co+dy])];
   }
   if(!rings.length)continue;
   const shapePath=rings.map(q=>'M'+q.map(pt=>to(pt).join(',')).join('L')+'Z').join('');
   const color=({IC:'#a981bd',C:'#d39a43',R:'#bd7548',J:'#5c91b6',D:'#d16669',SW:'#589b76',PART:'#7f909d'})[m.kind]||'#7f909d';
   const labelText=esc([m.ref||m.label||m.id,m.title,m.height?`${m.height} mm`:null].filter(Boolean).join(' · '));
   v+=`<path data-component="${esc(m.ref||m.id||'元件')}" d="${shapePath}" fill="${color}" fill-opacity=".12" stroke="${color}" stroke-width=".7" stroke-opacity=".88" opacity="${alpha}"><title>${labelText}</title></path>`;
  }
  v+=`<defs><clipPath id="copperClip"><path d="${[g.outline,...g.cutouts].map(path).join('')}" clip-rule="evenodd"/></clipPath></defs><g clip-path="url(#copperClip)">`;
  for(const a of layerLines){
   const alpha=layerAlpha(a.layer);if(!alpha)continue;
   const title=esc([layerName(a.layer),a.net||'无网络名'].join(' · '));
   v+=`<g data-copper="${a.layer}" opacity="${alpha}"><title>${title}</title>${line([a.x+dx,a.y+dy],[a.u+dx,a.v+dy],layerInk(a.layer),Math.max(1,a.w*scale))}</g>`;
  }
  for(const pad of pcb.pads||[]){
   const alpha=pad.drill?1:layerAlpha(pad.layer);if(!alpha)continue;
   const [x,y]=to([pad.x+dx,pad.y+dy]),angle=rotate?(pad.angle||0)-90:-(pad.angle||0);
   const body=pad.round?`<ellipse rx="${pad.w*scale/2}" ry="${pad.h*scale/2}" fill="${layerInk(pad.layer)}"/>`:`<rect x="${-pad.w*scale/2}" y="${-pad.h*scale/2}" width="${pad.w*scale}" height="${pad.h*scale}" rx="${pad.oval?Math.min(pad.w,pad.h)*scale/2:Math.min(1,pad.w*scale*.12)}" fill="${layerInk(pad.layer)}"/>`;
   const drill=pad.drill?`<g transform="rotate(${rotate?-(pad.drill.angle||0):(pad.drill.angle||0)})"><ellipse rx="${pad.drill.w*scale/2}" ry="${pad.drill.h*scale/2}" fill="#edf4f8" stroke="#416578" stroke-width=".45"/></g>`:'';
   const title=esc([pad.id,pad.net||'无网络名',layerName(pad.layer),pad.drill?'金属化通孔焊盘':''].filter(Boolean).join(' · '));
   v+=`<g data-copperpad="${esc(pad.id)}" data-pad-layer="${pad.layer}" data-through="${!!pad.drill}" transform="translate(${x} ${y}) rotate(${angle})" opacity="${alpha}"><title>${title}</title>${body}${drill}</g>`;
  }
  for(const via of pcb.vias||[]){
   const alpha=via.through||!layerFocus?1:layerAlpha(via.layer);if(!alpha)continue;
   const [x,y]=to([via.x+dx,via.y+dy]),rr=via.w*scale/2,dr=via.d*scale/2,title=esc([via.net||'无网络名',via.through?'贯通孔':'过孔'].join(' · '));
   v+=`<g data-coppervia="true" opacity="${alpha}"><title>${title}</title><circle cx="${x}" cy="${y}" r="${rr}" fill="#c3a45f"/><circle cx="${x}" cy="${y}" r="${dr}" fill="#eef4f8"/></g>`;
  }
  for(const pour of pcb.filled||[]){
   const alpha=layerAlpha(pour.layer);if(!alpha)continue;
   const d=(pour.groups||[]).map(group=>(group.paths||[]).map(pourGeometry.svgPath).join('')).join('');if(!d)continue;
   const title=esc([layerName(pour.layer),pour.net||'无网络名','已保存铺铜'].join(' · '));
   v+=`<g data-copper-fill="${pour.layer}" opacity="${alpha}" transform="${transformed}"><title>${title}</title><path d="${d}" fill="${layerInk(pour.layer)}" fill-opacity=".19" fill-rule="evenodd" stroke="${layerInk(pour.layer)}" stroke-width=".12"/></g>`;
  }
  v+='</g>';
  for(const k of r.rib.keys){let [x,y]=to([k.x,k.y]);v+=dot([k.x,k.y],4,k.in?'#142c42':'#c43226','white',1.5);v+=rotate?label(x,y+Math.max(38,height*scale/2+24),k.ref,'#1a354c'):label(x+10,y+5,k.ref,'#1a354c','start')}
 }
 if(view==='corner'){
  const col=xy.ok?ribColor:trace;
  v+=line(xy.at,xy.wall,col,3)+dot(xy.at,4,planColor,'white')+dot(xy.wall,4,'#626e77','white');
  const [x,y]=to(xy.at),[u,z]=to(xy.wall);
  const mark=(a,b,left,msg,color)=>{
   const end=left?140:560,level=b<154?48:245;
   return `<path d="M${a} ${b} L${end} ${level}" stroke="${color}" fill="none" stroke-dasharray="4 3"/>`+label(end,level-6,msg,color);
  };
  v+=mark(x,y,x<u,'PCB 板边',planColor)+mark(u,z,x>=u,'底壳内壁','#52687a');
  v+=label(350,284,`${xy.value<0?'重叠':'净距'} ${fmt(Math.abs(xy.value),4)} mm`,col);
 }else if(view==='plan'){
  const [x,y]=to(xy.at);v+=dot(xy.at,9,'none',xy.ok?ribColor:trace,2);
  const right=x>350,end=right?583:117;
  v+=`<path d="M${x} ${y} L${end} ${y<154?42:266}" fill="none" stroke="${xy.ok?ribColor:trace}" stroke-dasharray="3 3"/>`+label(end,y<154?35:285,fmt(xy.value,4)+' mm',xy.ok?ribColor:trace);
 }else v+=label(350,22,rotate?'沿支撑筋展开　+Y →':'支撑面局部　+X →',planColor);
 if(view==='plan')for(const a of FBPorts.items(r.port)){
  const c=a.ok?ribColor:trace,point=(u,v)=>a.axisId?[v,u]:[u,v];
  const [l,h]=a.box,mid=(l+h)/2;
  v+=line(point(l,a.outside),point(h,a.outside),c,5);
  if(a.anchor){
   const q=point(a.anchor.u,a.axisId?a.anchor.x:a.anchor.y);
   v+=line(q,point(a.anchor.u,a.outside),c,2,'stroke-dasharray="4 3"')+dot(q,4,c,'white',1.4);
  }
  const [u,z]=to(point(mid,a.outside));
  v+=label(u+(a.side==='R'?-12:a.side==='L'?12:0),z+(a.side==='B'?21:a.side==='T'?-11:-8),a.ref,c);
 }
 $('diagram').innerHTML=`<svg viewBox="0 0 700 308" role="img" aria-label="${esc(p.label)} 装配图">${v}</svg>`;
 const net=o=>r.rib.noCopper?'不适用':o?`${o.net||'无网络名'} ${fmt(o.value)} mm`:'待核';
 text('caption',view==='rib'&&!s.ribs.length?'当前未指定支撑位置，请点「编辑底壳初稿」补充位号。':view==='rib'?`最近走线 ${net(r.rib.lines.min)}　·　最近过孔 ${net(r.rib.vias.min)}`:view==='corner'?`板框要求 ≥ ${s.rules.EDGE_MIN} mm　·　内圆角 R${p.proposal.radius}　·　最薄壁厚 ${fmt(r.wall.value,4)} mm`:`${p.label}　·　${g.bottom.length} 段底层走线，${g.vias.length} 个过孔。圆圈标出板边最近处。`);
 if(view==='rib'){text('drawingNote',$('caption').textContent);$('drawingNote').hidden=false}
}
function countChecks(){return state.s.port?'六项':'五项'}
function rows(){return [state.baseline,...state.candidates,...extra]}
function table(id,list){
 const cells=['选择方案','内圆角','板边净距','最薄壁厚','走线净距','过孔净距','支撑面积','保留比例','复核'];
 if(state.s.port)cells.splice(-1,0,'接口开孔');
 $(id).innerHTML='<table><thead><tr>'+cells.map(x=>`<th>${x}</th>`).join('')+'</tr></thead><tbody>'+list.map((p,i)=>{
  const r=p.r,rb=r.rib,v=(x,ok)=>rb.noCopper&&x==null?'<td>不适用</td>':`<td class="${ok?'':'fail'}">${fmt(x,4)}</td>`;
  return `<tr class="${p===selected?'active':''}"><td><button data-id="${esc(p.id)}" aria-pressed="${p===selected}">${esc(p.label)}</button></td><td>R${fmt(p.proposal.radius,2)}</td>${v(r.xy.value,r.xy.ok)}${v(r.wall.value,r.wall.ok)}${v(rb.lines.min?.value,rb.lines.min&&rb.lines.hits===0)}${v(rb.vias.min?.value,rb.vias.min&&rb.vias.hits===0)}<td>${fmt(p.area,2)}</td><td>${p.percent===null?'—':fmt(p.percent,2)+'%'}</td>${r.port?`<td class="${r.port.ok?'pass':'fail'}">${r.port.ok===null?'待核':r.port.ok?'通过':'未通过'}</td>`:''}<td class="${p.pass?'pass':'fail'}">${p.pass?'通过':Object.values(r).some(z=>z.ok===false)?'未通过':'待核'}</td></tr>`
 }).join('')+'</tbody></table>';
 $(id).querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{leaveGuide();select(list[i]);if(id==='previous')$('selection').scrollIntoView({block:'center'})});
}
function select(p){
 selected=p;revision++;FBTrial.refresh();plot();renderReview();renderPort();refreshPanel();table('compare',rows());table('previous',state.previous);
 FBHints.update();
 const {xy,rib,wall,seat,limit}=p.r,groups=limit.groups;
 text('selection',p.label+' · '+p.kind);text('selectionStatus',p.pass?countChecks()+'通过':'暂停候选图导出');$('selectionStatus').className=p.pass?'pass':'fail';
 const span=groups.length?`${fmt(Math.min(...groups.map(x=>x.low)))} – ${fmt(Math.max(...groups.map(x=>x.high)))}`:'待核';
 const facts=[['板边净距',fmt(xy.value,4),`至少 ${xy.goal} mm`,xy],['最薄壁厚',fmt(wall.value,4),`至少 ${wall.goal} mm`,wall],state.s.fillet===0?['孔柱单边净距',seat.items.length?fmt(Math.min(...seat.items.map(q=>q.radial??NaN)),4):'—','最小值须大于 0 mm',seat]:['台肩下沉',fmt(p.proposal.relief),`至少 ${fmt(Math.max(...seat.items.map(x=>x.required??NaN)),5)} mm`,seat],['支撑点覆盖',`${rib.keys.filter(k=>k.in).length} / ${rib.keys.length}`,`净距至少 ${rib.goal} mm`,rib],['限位间隙',span,`允许 ${limit.goal?.join(' – ')||'待核'} mm`,limit]];
 const jump=['corner',null,'seat','rib','limit'];
 if(p.r.port){const a=p.r.port;facts.push(['接口开孔',a.ok===null?'待核':a.ok?'通过':'未通过',a.items?`${a.items.filter(x=>x.ok).length} / ${a.items.length} 处通过`:`${a.ref} · ${a.mode==='trial'?'演示假设':state.opts.reviewWindow?'待重新核对':'用户核对'}`,a]);jump.push('port')}
 $('facts').classList.toggle('six',!!p.r.port);
 $('facts').innerHTML=facts.map(([name,value,note,r],i)=>{
  const block=`<small>${name}${jump[i]?' ↗':''}</small><b class="${r.ok?'pass':'fail'}">${value}</b><small>${note}</small>`;
  return jump[i]?`<button data-jump="${jump[i]}">${block}</button>`:`<div>${block}</div>`;
 }).join('');
 buttons('jump',(b,v)=>b.onclick=()=>{
  if(v==='port')return $('portResult').scrollIntoView({block:'center'});
  view=v==='seat'||v==='limit'?'section':v;plot(view==='section'?v:undefined);
  $('drawingTitle').scrollIntoView({block:'start'});
 });
 text('why',p.reasons.length?p.reasons.join('。')+'。':'');
 $('why').hidden=!p.reasons.length;
 text('checkBasis',groups.map(x=>`板厚 ${x.from}–${x.to} mm 配净高 ${x.stop} mm`).join('，')+'。只检查已读几何和局部剖面，未验证整机碰撞或实物装配。');
 const blocked=reviewBlocked();
 const waiting=blocked&&!example.judged;
 text('verdict',!example.review?state.headline:waiting?'已锁定改版要求，等待新版 PCB':blocked?(p.pass?'局部装配通过，原改版要求尚未满足':'改版复核尚未通过'):'改版要求和局部装配均通过');
 if(blocked){text('selectionStatus',waiting?'等待新版 PCB':(p.pass?'局部装配通过 · ':'')+'改版要求未通过');$('selectionStatus').className=waiting?'':'fail'}
 $('download').disabled=blocked||!p.pass||p.id==='base'&&!example.change;
 $('orig').disabled=!!state.opts.reviewWindow;
 text('download',p.id==='base'&&example.change?'导出复核 DXF':'导出候选 DXF');
 let help=p.pass?'请另存报告以保留壁厚要求和支撑位号。':'';
 if(p.id==='base'){
  if(example.change)help=p.pass?'可保存复核图和报告。':'';
  else help=example.draft?'初稿可另存为条件图。':'可用「导出条件图」另存原方案。';
 }
 text('message',state.opts.reviewWindow?'请先在「编辑接口开孔」中重新核对方向和尺寸。':blocked?reviewSummary(reviewNow())+'。可保存报告，暂不导出复核图。':help);
}
function reset(){
 FBHints.close();$('activeName').hidden=true;clearTimeout(timer);seq++;revision++;state=null;selected=null;extra=[];partsVisible=true;layerFocus=0;layerXray=false;syncPartsButton();
 $('reviewPanel').hidden=$('portResult').hidden=$('changeBar').hidden=true;$('portOpen').disabled=$('changePCB').disabled=true;
 FBTrial.refresh();$('results').hidden=true;$('download').disabled=true;$('alert').hidden=true;
 $('profile').hidden=true;$('legend').hidden=false;profile.clear();
 $('guide').hidden=true;$('solid').hidden=true;$('diagram').hidden=false;text('quick','');text('advice','');$('suggest').hidden=true;model.clear();
 text('diagram','');text('caption','');text('sourceNote','');text('answer','');$('task').value='';$('raw').value='';
}
function alertUser(e){
 const msg=e.message||String(e);
 const hint=/FB_|DXF|基准|内腔|定位柱|剖面/.test(msg)?'可在「检查我的工程」下载底壳示例，对照图层和公差。':/条件/.test(msg)?'请补齐三项数值，或点下方预设恢复。':'';
 text('alert',msg+' '+hint);$('alert').hidden=false;
}
function compute(after,keep){
 reset();if(!example)return;
 const ticket=seq;timer=setTimeout(()=>{
  if(ticket!==seq)return;
  try{
   const x=Object.fromEntries(['inset','net','minWall'].map(k=>[k,$(k).valueAsNumber]));x.ref=$('ref').value.trim();if($('emptyOK').checked)x.confirmTopOnly=true;if(example.draft||example.partial)x.draft=true;
   if(example.reviewWindow)x.reviewWindow=example.reviewWindow;
   if(Object.hasOwn(example,'portOverride'))x.port=example.portOverride;
   state=FBSolve.run(example.pcb,example.src,x,DATA.cfg.strategies,example.history);
   state.activeRef=example.activeRef;
   if(example.change)state.baseline.label=revisionDiff(state.baseline).geometry.length?'已改底壳':'沿用底壳';
   const {s,board,points,previous,candidates,issues,opts:{pads}}=state,pass=candidates.filter(p=>p.pass),[l,r,b,t]=s.bounds;
   text('hint',example.draft?`初稿侧壁厚 ${example.draft.parameters.wall} mm。最小壁厚是另设的检查下限，填 0 只检查内外轮廓是否分开。`:example.id==='import'?'按图纸原值开始，修改条件后自动重算。壁厚下限填 0 时仅检查轮廓包容。':'内壁向内移，外壳尺寸不变。修改数值后自动重算。');
   text('meta',`${example.boardFile}${example.document?.title?` · ${example.document.title}`:''}　+　${example.shellFile}${example.archive?' · 台肩特例':''}　│　PCB ${fmt(board.width)} × ${fmt(board.height)} mm　·　内腔 ${fmt(r-l)} × ${fmt(t-b)} mm　·　${s.pins.length} 根定位柱`);
   state.headline=pass.length?`${pass.length} 个本机方案通过${countChecks()}检查`:'当前两种策略均未找到合格方案';
   if(pass.length===2){
    const [a,b]=pass,delta=[['支撑面积',b.area-a.area,2,'mm²'],['板边净距',b.r.xy.value-a.r.xy.value],['最薄壁厚',b.r.wall.value-a.r.wall.value]];
    if(!a.r.rib.noCopper)delta.push(['走线净距',b.r.rib.lines.min.value-a.r.rib.lines.min.value],['过孔净距',b.r.rib.vias.min.value-a.r.rib.vias.min.value]);
    const changes=delta.filter(([,n])=>Math.abs(n)>.00005).map(([label,n,d=4,unit='mm'])=>`${label}${n>0?'增加':'减少'} ${fmt(Math.abs(n),d)} ${unit}`);
    text('trade',changes.length?'从「多留支撑面」换到「多留净距」，'+changes.join('，')+'。':'两种策略的主要净距相同。');
   }else text('trade',pass.length?'选择方案名称即可在上方对照图纸。':'可查看原图和原因，或调整条件重新计算。');
   if(example.draft&&(!s.pins.length||!points.length||!s.ribs.length))state.headline='初稿待补充，暂停候选图导出';
   $('issues').innerHTML=issues.map(t=>`<div>${esc(t)}</div>`).join('');
   $('history').hidden=!example.history.length;text('historicalTitle',`2.0 七家原答复算　·　当前通过 ${previous.filter(p=>p.pass).length} / ${example.history.length}`);
   text('sourceNote',x.ref?`设计假设 · 额外支撑 ${x.ref} 的顶层焊盘中心外接框中点。`:'按顶面 SW 数字位号原点检查支撑。');
   const skipped=Object.entries(board.skipped||{}).map(([k,v])=>`${k} ${v} 项`).join('，');
   text('coverage',[x.confirmTopOnly?'已确认空底面':null,s.pins.length===1?'单根圆柱不能单独防转':null,skipped?'未检查 '+skipped:null,'仅供局部装配参考'].filter(Boolean).join('　·　'));
   text('source',`${example.label} · ${example.draft?example.draft.assumptions:example.id==='import'?'用户导入':'示例底壳为配套设计假设，未做实物验证'}。支撑点（底壳坐标，mm） ${points.map(k=>`${k.ref} (${fmt(k.x)}, ${fmt(k.y)})`).join('、')||'未识别'}。${pads?'另有四个 2 × 2 mm 支撑台，按原位置固定。':''}${skipped?'已略过 '+skipped+'。':''}最小壁厚是本页附加条件，图纸原值模式下仅检查外轮廓包容。`);
   const data={...state.base,results:state.baseline.r};
   $('task').value=`额外要求：内外轮廓最小壁厚至少 ${x.minWall} mm，所有 results.rib.keys 中的支撑点都要覆盖，保留矩形不得重叠、跨板边、孔或槽。\n`+fbCaseTask(data).replace('覆盖全部按键中心','覆盖全部支撑点');
   if(pads)$('task').value=`四个独立支撑台须原样保留，矩形坐标为 ${JSON.stringify(pads)}。\n`+$('task').value;
   if(s.fillet===0)$('task').value=$('task').value.replace('relief 为柱根下沉量，范围为 0 至 fillet，确保定位孔能落座。','直柱只负责定位，支撑面独立。relief 固定为 0，孔柱干涉时须另改定位设计。');
   if(s.port)$('task').value=`保留 ${fbCaseCAD.windows(s).map(a=>a.ref).join("、")} 开孔原位置、全部参数和方向。开孔由本机独立复算，不得增加返回字段。遇到孔间留量不足，改内圆角、支撑或限位无法解决，请返回 {}。${fbCaseCAD.windows(s).some(a=>a.mode==='trial')?'标有 trial 的机械尺寸为演示假设。':''}\n`+$('task').value;
   if(x.confirmTopOnly)$('task').value='用户确认无底层走线和过孔，这两项无需避让。支撑点、板边与孔槽仍须检查。\n'+$('task').value;
   $('results').hidden=false;
   if(step>=0&&(!pass.length||step<2&&pass.length!==2))leaveGuide();
   if(step===0)rejectedWall=pass[1].r.wall.value;
   if(keep&&['read','ai'].includes(keep.id)){
    try{const q=state.proposal(JSON.stringify(keep.proposal),keep.id,keep.label,'按原尺寸重新提案');extra.push(q)}catch(e){text('trade','原提案未能保留。'+e.message)}
   }
   select(rows().find(p=>p.id===keep?.id)??(step===0||after==='revision'||example.draft&&after!=='port'?state.baseline:step===1?pass[1]:pass[0]||state.baseline));
   if(after==='port'||after==='revision'){
    if(example.review){if(s.port)model.front();$('reviewPanel').scrollIntoView({block:'start'})}
    else if(s.port){model.front();$('portResult').scrollIntoView({block:'nearest'})}
    else $('toolbar').scrollIntoView({block:'start'});
   }
  }catch(e){reset();leaveGuide();alertUser(e);text('meta',example.boardFile+' + '+example.shellFile+' · 暂停计算')}
 },65);
}
function preset(i){
 if(!example)return;
 const s=fbCaseCAD.read(example.src),fan=example.id==='fan';
 const modes=[[0,s.rules.RIB_MIN,0],[.2,Math.max(.18,s.rules.RIB_MIN),1],[.2,Math.max(.18,s.rules.RIB_MIN),fan?1.8:1.5],[fan?.55:.4,Math.max(.18,s.rules.RIB_MIN),1]];
 ['inset','net','minWall'].forEach((k,n)=>$(k).value=modes[i][n]);buttons('mode',(b,k)=>b.setAttribute('aria-pressed',+k===i));compute();
}
function openBoard(e,demo=false){
 hideDraft();reset();$('compareDetail').open=false;example=e;$('twinDemo').setAttribute('aria-pressed',e.twin!=null);draftTools();step=demo?0:-1;if(!demo)returnTo=null;text('edit','自己调条件');view=demo?'corner':e.draft?'solid':'plan';model.reset();
 $('controls').hidden=demo;$('controls').inert=false;$('supportOptions').open=!!e.ref;
 $('detailsArea').hidden=demo;setImport(false);
 text('hint',e.id==='import'?'请核对图纸尺寸和设计条件。':'内壁向内移，外壳尺寸不变。修改数值后自动重算。');
 $('ref').value=e.ref;$('emptyOK').checked=false;$('emptyRow').hidden=!FBSolve.topOnly(e.pcb);$('history').open=false;$('ai').open=false;
 text('meta',e.boardFile+' + '+e.shellFile);buttons('board',(b,i)=>b.setAttribute('aria-pressed',DATA.examples[i]===e));
 buttons('mode',(b,i)=>{b.hidden=e.id==='import'&&i!=='0'});preset(e.id==='import'?0:1);
}
let exportCounter=0;
function save(name,content,trial=null){
 const link=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type:'application/octet-stream'}));link.href=url;
 const q=state?.opts,ports=selected?.r.port,stage=example?.twin;
 const board=stage!=null?'ABCD'[stage]+'版':example?.draft?'draft':example?.id;
 const edits=example?.change&&selected?revisionDiff(selected).geometry.some(v=>/改孔|已新增|已移除/.test(v))?'改孔后':'沿用原孔':'';
 const tags=[edits,ports?FBPorts.items(ports).length+'孔'+(ports.ok?'通过':'复核中'):'无开孔',selected?.id||''].filter(Boolean).join('-');
 const prefix=trial&&trial.scenario!=='current'?'FB-02C-演示-'+(trial.scenario==='long'?'长母座':'短母座'):q?`FB-${board}-${q.inset}-${q.net}-${q.minWall}-${tags}`:'FB';
 link.download=name==='ESP-straight.dxf'?name:`${prefix}-${++exportCounter}-${name}`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1800);
}
$('download').onclick=()=>{if(selected?.pass&&!reviewBlocked()&&(selected.id!=='base'||example.change))save((selected.id==='base'?'reviewed':selected.id)+'.dxf',selected.dxf)};
$('orig').onclick=()=>{if(state&&!state.opts.reviewWindow)save('input.dxf',state.input)};
$('report').onclick=async()=>{
 if(!state)return;
 const z=model.assumptions(state.s),verticalInsertion=FBTrial.report();const start=revision,all=[...rows(),...state.previous],s=state,e=example,id=selected.id;
 try{
  const alternatives=await Promise.all(all.map(async({outline,dxf,...p})=>({...p,dxfSHA256:await hash(dxf)})));
  verticalInsertion.schemeSHA256=alternatives.find(p=>p.id===id).dxfSHA256;
  const report={version:DATA.cfg.version,verticalInsertion,thermalReview:e.draft?.thermalReview||null,pcbReview:reviewRecord(),previewOnly:z,pinProfile:s.s.fillet===0?'straight':'shoulder',draft:e.draft||null,unit:'mm',window:s.s.extraPorts?null:s.s.port||null,windows:fbCaseCAD.windows(s.s),revision:e.change?{...e.change,current:revisionDiff(selected)}:null,areaUnit:'mm²',source:{board:e.boardFile,boardSHA256:e.hash,case:e.shellFile,caseSHA256:await hash(e.src),document:e.document||null},board:s.board,conditions:s.opts,rules:s.s.rules,edgeGaps:s.edge,support:s.points,referenceArea:s.reference,selected:id,strategies:DATA.cfg.strategies,issues:s.issues,alternatives,notes:[...FBSolve.notes,...(s.s.port?[...fbCaseCAD.windows(s.s).map(a=>a.ref+' · '+portSource(a,FBPorts.needsReview(a,s.opts.reviewWindow))),'仅检查直插矩形包络。端面内缩以外壁为零，向内为正。留边为名义值。']:[]),'历史答案仅离线重算。额外支撑点来自顶面焊盘中心外接框，需设计者确认。']};
  if(start===revision)save('report.json',JSON.stringify(report,null,2));
 }catch(e){if(start===revision)text('message',e.message)}
};
$('partsToggle').onclick=()=>{
 if(!state||!selected)return;
 if(view==='solid'&&model.shellOnly()){
  partsVisible=true;model.pose('join',true);
  return;
 }
 if(view==='plan'||view==='solid')partsVisible=!partsVisible;
 else{view='plan';partsVisible=true}
 plot();
};
$('copperLayer').onchange=e=>{layerFocus=Number(e.target.value)||0;if(!layerFocus)layerXray=false;plot()};
$('xrayToggle').onclick=()=>{if(!layerFocus)return;layerXray=!layerXray;plot()};
window.addEventListener('blur',()=>{if(layerXray){layerXray=false;plot()}});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('task').value);text('answer','已复制当前任务。')}catch{$('task').focus();$('task').select();text('answer','已选中任务文字，请按 Ctrl+C。')}};
function insert(p){extra=extra.filter(q=>q.id!==p.id);extra.push(p);select(p)}
$('apply').onclick=()=>{if(!state)return;leaveGuide();try{const raw=$('raw').value.trim();const p=state.proposal(raw);p.raw=raw;insert(p);text('answer',p.pass?'本机复核通过。':p.reasons.join('。'))}catch(e){extra=extra.filter(q=>q.id!=='ai');select(state.baseline);text('answer','未接收提案。'+e.message)}};
$('recheck').onclick=()=>$('readFile').click();
$('readFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file||!state)return;const start=revision;
 try{if(file.size>6e6)throw Error('图纸超过 6 MB');const raw=await file.text();if(start!==revision)return;
  const p=state.reread(raw),match=JSON.stringify(selected.r)===JSON.stringify(p.r)&&JSON.stringify(selected.proposal)===JSON.stringify(p.proposal);
  if(step===3){refreshPanel();finishRead(match,p);return}
  if(step>=0)leaveGuide();
  insert(p);text('message',`${file.name} · ${match?'与选中方案的尺寸和复核结果一致':'与原选中方案有差异，已独立复算'}。${p.pass?countChecks()+'通过。':p.reasons.join('。')}`);
 }catch(err){if(start===revision){if(step===3){refreshPanel();$('readStatus').className='fail';text('readStatus','无法复核。'+err.message+'。请重新选择刚下载的候选图。');return}leaveGuide();extra=extra.filter(p=>p.id!=='read');select(state.baseline);text('message','拒绝回读。'+err.message)}}
};
function projectFolder(input){
 const all=Array.from(input.files);input.value='';
 if(!all.length)return null;
 const get=f=>f.webkitRelativePath.replaceAll('\\','/');
 const index=all.filter(f=>/^[^/]+\/[^/]+\.eprj3$/i.test(get(f)));
 if(index.length!==1)throw Error('请选择含一份 .eprj3 索引和 pcb 子目录的工程根目录。');
 const folder=all.filter(f=>/^[^/]+\/pcb\/[^/]+\.epcb2$/i.test(get(f)));
 if(!folder.length)throw Error('工程根目录下的 pcb 文件夹里没有 .epcb2 板图。');
 return {name:index[0].name,folder};
}
async function readPCB(board){
 if(!board.folder&&/\.eprj3$/i.test(board.name))throw Error('这是工程索引。请点「打开工程文件夹」，选择含 pcb 子目录的工程根目录。');
 if(!board.folder&&(!/\.(epro2|epru|epcb2|kicad_pcb)$/i.test(board.name)||board.size>96*1024*1024))throw Error('请选择支持的 PCB 工程，文件上限 96 MB。');
 const info=await fbBundle.resolve(board),file=info.file;
 if(file.size>16*1024*1024||!(/\.(epcb2|kicad_pcb)$/i.test(file.name)))throw Error('需要可读的单块 PCB 文档（上限 16 MB）。');
 const pcb=fbFormats.read(file.name,await file.text(),info.placement),sum=await hash(await (board.folder?file:board).arrayBuffer());
 const memberHash=/\.epro2$/i.test(board.name)?await hash(await file.arrayBuffer()):undefined;
 return {pcb,hash:sum,boardFile:board.name,document:{entry:info.entry||file.name,memberHash,hashScope:board.folder?'selected-pcb':'input-file',number:info.placement?.number,title:info.placement?.title}};
}
async function importFiles(files){
 if(!files.length)return;reset();$('twinDemo').setAttribute('aria-pressed',false);example=null;returnTo=null;leaveGuide();setImport(true);$('controls').inert=true;const ticket=seq;
 buttons('board',b=>b.setAttribute('aria-pressed',false));draftTools();text('meta','正在本机解析两份文件…');text('sourceNote','');
 try{
  const board=files.find(f=>f.folder||/\.(epro2|epru|epcb2|kicad_pcb|eprj3)$/i.test(f.name)),caseFile=files.find(f=>/\.(dxf|json)$/i.test(f.name));
  if(files.length!==2||!board||!caseFile)throw Error(!board?'还缺 PCB 工程，请选择板图和配套的底壳 DXF 或改版任务 JSON。':!caseFile?'还缺底壳 DXF 或改版任务 JSON。':'一次请选择一份 PCB 和一份底壳 DXF 或改版任务 JSON。');
  const task=/\.json$/i.test(caseFile.name);
  if(caseFile.size>(task?12e6:6e6)||board.size>96*1024*1024)throw Error('文件过大。DXF 上限 6 MB，任务 JSON 上限 12 MB，板图工程上限 96 MB。');
  const e=await readPCB(board);if(ticket!==seq)return;
  if(task){await restoreReview(e,caseFile,ticket);return}
  const src=await caseFile.text();if(ticket!==seq)return;
  const reviewWindow=pendingWindows(fbCaseCAD.read(src),true);
  const same=DATA.examples.find(k=>k.hash===e.hash)||(DATA.twin.cards.some(k=>k.hash===e.hash)?{ref:'RV1'}:null);
  openBoard({...e,src,reviewWindow,id:'import',label:'外部文件',shellFile:caseFile.name,ref:same?.ref||'',history:[]});
 }catch(err){if(ticket===seq){text('meta','导入未完成，旧结果已清空。可重新选文件，或点击上方示例恢复。');alertUser(err)}}
};
