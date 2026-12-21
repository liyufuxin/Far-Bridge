'use strict';
const bridgeAssembly=(()=>{
 const panel=$('assembly'),idInput=$('stackId'),menu=$('stackPart'),tolerance=$('stackTol'),errs=[...tolerance.querySelectorAll('input')];
 const holeCheck=$('holeCheck'),holeReserve=$('holeReserve'),holeResult=$('holeResult');
 const holeReady=!!(holeCheck&&holeReserve&&holeResult&&typeof assemblyPractice!=='undefined');
 function resetHoleCheck(show){
  holeSummary=null;
  if(holeCheck){holeCheck.hidden=!show||!holeReady;holeCheck.open=false}
  if(!show&&holeReserve)holeReserve.value=holeReserve.defaultValue;
  if(holeResult){holeResult.textContent='';holeResult.dataset.warn='false'}
 }
 const inputs=['stackLid','stackPost','stackBoard','stackBody'].map($),[lid,post,board,body]=inputs;
 const number=n=>n.toFixed(3).replace(/(\.\d{2})0$/,'$1'),gap=n=>(n>0?'+':n<0?'−':'')+number(Math.abs(n));
 const html=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 let refBefore='',ctx=null,choices=[],pinned=null,current=null,sources={},pending=true,visited=false,oldSource=null;
 const selected=()=>choices.find(o=>o.id===menu.value);
 const ref=()=>menu.value||idInput.value.trim();
 const set=(node,n)=>node.value=Number.isFinite(n)?number(n):'';
 function diagram(r,id,usb){
  const svg=$('stackSvg');
  if(!r){svg.innerHTML=`<g stroke="var(--hair)" stroke-width="2" fill="none"><path d="M90 115v-35h440v35M90 229v35h440v-35"/><path d="M90 173H530" stroke-dasharray="8 8"/></g><rect x="181" y="140" width="258" height="67" fill="var(--stage)"/><text x="310" y="180" text-anchor="middle" font-size="18" fill="var(--copy)">补全尺寸后显示剖面</text>`;return}
  const {total,gap:dist,part,board:thick,lid:ceiling,post:foot}=r;

  const ink='#193b51',dim='#4b6878',steel='#c7d4da',blue='#10607e',red='#b33a27',accent=dist>0?blue:red;
  const path=(d,c=ink,w=1.5,extra='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${extra}/>`;
  const rect=(x,y,w,h,c,stroke='none',rx=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${c}" stroke="${stroke}" stroke-width="1.25"/>`;
  const txt=(x,y,s,sz=15,c=ink,b=500,a='middle')=>`<text x="${x}" y="${y}" font-size="${sz}" font-weight="${b}" fill="${c}" text-anchor="${a}" dominant-baseline="middle">${html(s)}</text>`;
  const dimY=(x,a,b,s)=>path(`M${x-7} ${a}h14M${x} ${a}V${b}m-7 0h14`,dim,1.3)+`<g transform="translate(${x-14} ${(a+b)/2}) rotate(-90)">${txt(0,0,s,15,dim)}</g>`;
  let out=`<defs><pattern id="stackHatch" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(40)"><path d="M0 0V7" stroke="#557489" stroke-width="1.6"/></pattern><pattern id="clash" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)"><rect width="5" height="5" fill="#e68f73"/><path d="M0 0V5" stroke="#a82f20" stroke-width="3"/></pattern></defs>`;
  if(r.side==='bottom'){
   // Vertical scale is shared by the standoff and package only. PCB is schematic.
   const y=83,scale=190/Math.max(foot,part),floor=y+foot*scale,end=y+part*scale;
   out+=rect(92,y-26,436,26,ink,ink,2)+txt(310,y-13,'PCB  ·  下表面',15,'#fff',600);
   for(const x of [121,451])out+=rect(x,y,48,floor-y,steel,dim)+rect(x+1,y,46,floor-y,'url(#stackHatch)');
   out+=rect(213,y,194,end-y,steel,ink,3);
   if(end-y>30)out+=txt(310,y+Math.min(33,(end-y)/2),id.slice(0,14),17,ink,600);
   out+=rect(86,floor,448,16,'#d9e1e2',dim)+rect(87,floor,446,16,'url(#stackHatch)');
   if(dist<0)out+=rect(213,floor,194,end-floor,'url(#clash)',red);
   if(dist>0)out+=rect(214,end,192,floor-end,'#cbe5ea');
   out+=path(`M86 ${floor}H534`,ink,1.6)+path(`M201 ${end}H431`,accent,1.5,'stroke-dasharray="4 3"');
   const mid=(floor+end)/2;
   out+=path(`M414 ${end}h12m-6 0V${floor}m-6 0h12`,accent,1.5)+path(`M420 ${mid}H436V307H409`,accent,1.4);
   out+=txt(405,307,dist<0?'干涉 '+number(-dist):dist===0?'临界接触':'间隙 '+number(dist),17,accent,700,'end');
   out+=txt(310,333,'底壳内表面为基准 0  ·  板厚示意',14,dim);
   if(floor-y>90)out+=dimY(69,y,floor,'支柱 '+number(foot));else out+=txt(130,34,'支柱 '+number(foot),15,dim);
   if(end-y>90)out+=dimY(577,y,end,'下凸 '+number(part));else out+=txt(492,34,'下凸 '+number(part),15,dim);
   svg.innerHTML=out;return;
  }
  const k=212/Math.max(total,ceiling,8.45),base=291,y0=base-foot*k,y1=y0-thick*k,top=y1-part*k,roof=base-ceiling*k;
  out+=rect(89,base,444,16,'#d9e1e2',dim,2)+rect(90,base+1,442,14,'url(#stackHatch)')+txt(311,325,'底壳内表面 · 基准 0',14,dim);
  for(const x of [126,444])out+=rect(x,y0,52,base-y0,steel,dim)+rect(x+1,y0,50,base-y0,'url(#stackHatch)');
  out+=rect(101,y1,420,y0-y1,ink,ink,1)+path(`M102 ${y1+1}h418M102 ${y0-1}h418`,'#c88347',2);
  if(y0-y1>17)out+=txt(311,(y1+y0)/2,'PCB　'+number(thick),15,'#fff',600);
  if(base-y0>21)out+=txt(311,(base+y0)/2,'支柱　'+number(foot),15,dim);
  const hw=usb?Math.min(132,Math.max(72,k*4.47)):94,hw0=311-hw,bh=y1-top;
  out+=rect(hw0,top,2*hw,bh,usb?'#aabcc5':'#b9c8cb',ink,usb?Math.min(hw,bh*.5):4);
  if(usb&&bh>18){out+=rect(hw0+7,top+6,2*hw-14,bh-12,'#f7faf8',ink,bh*.48)+rect(311-hw*.57,top+bh*.43,hw*1.14,bh*.15,'#617885','none',4)}
  if(bh>27&&!usb)out+=txt(311,(top+y1)/2,id.slice(0,12),17,ink,600);
  out+=rect(89,roof-16,444,16,'#dce5e6',dim,2)+rect(90,roof-15,442,14,'url(#stackHatch)')+txt(311,roof-34,'上盖内表面',15,ink,600);
  if(dist<0)out+=rect(hw0+Math.min(hw*.8,bh*.5),top,Math.max(1,hw*2-Math.min(hw*1.6,bh)),Math.min(bh,roof-top),'url(#clash)',red);
  out+=path(`M${hw0+26} ${top}H535`,accent,1.45,'stroke-dasharray="4 3"')+path(`M90 ${roof}H536`,accent,1.5);
  out+=dimY(72,roof,base,'内腔　'+number(ceiling));
  if(bh>24)out+=dimY(554,top,y1,number(part));
  const yy=Math.min(roof,top),target=431;out+=path(`M${target} ${yy}l37 -35h77`,accent,1.65)+`<circle cx="${target}" cy="${yy}" r="3" fill="${accent}"/>`+txt(547,yy-48,dist<0?'干涉 '+number(-dist):dist===0?'接触':'间隙 '+number(dist),16,accent,700,'end');
  svg.innerHTML=out;
 }
 const postFields=['postX','postY','postD'].map($),postCheck=$('postCheck'),list=$('stackBatch');
 let side='top',group=null,projection=null,holeSummary=null,overrides=new Map(),opposite=[];
 const bottom=()=>side==='bottom',face=()=>bottom()?'底面':'顶面',active=a=>bottom()?[a[1],a[3]]:a;
 const limit=arr=>arr.slice(0,5).join('、')+(arr.length>5?' 等 '+arr.length+' 个':'');
 const getEntry=m=>overrides.get(m.id)||m;
 const typeName=m=>m?.kind==='J'?(m.origin==='简化模型'?'USB-C':'连接器'):'';
 function drawPlan(p){
  const box=$('postMap'),svg=$('postPlan'),outline=ctx.pcb?.outline;
  box.hidden=!bottom()||!postCheck.open||!outline?.length||(!ctx.pcb.cutouts?.length&&!choices.some(m=>m.outline?.length));
  if(box.hidden){svg.replaceChildren();return}
  const [l,r,b,t]=contour.bounds(outline),pad=Math.max(r-l,t-b)*.06;
  svg.setAttribute('viewBox',`${l-pad} ${-t-pad} ${r-l+pad*2} ${t-b+pad*2}`);
  const poly=(ring,fill,stroke)=>`<polygon points="${ring.map(([x,y])=>x+','+(-y)).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
  let out=`<path d="${contour.facePath(outline,ctx.pcb.cutouts,x=>x,y=>-y)}" fill-rule="evenodd" fill="#fff" stroke="#5d7a89" stroke-width="1" vector-effect="non-scaling-stroke"/>`;const hits=new Set(p?.hits.map(h=>h.ref));
  for(const m of choices)for(const ring of m.outline||[]){
   out+=`<g><title>${html(m.id)}</title>${poly(ring,hits.has(m.id)?'#df735a':m.id===ref()?'#247593':'#b8cbd3','#456376')}</g>`;
  }
  if(p)out+=`<circle cx="${p.x}" cy="${-p.y}" r="${p.diameter/2}" fill="#f1ad4355" stroke="#b34e05" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
  svg.innerHTML=out;
  put('mapText',p?.hits.length?'重叠或相切 · '+limit([...hits]):p?.warning||'点图可粗选中心，再输入精确坐标。');
  $('mapText').dataset.warn=String(!!(p?.hits.length||p?.warning));
 }
 $('postPlan').onclick=e=>{
  const svg=$('postPlan'),matrix=svg.getScreenCTM();if(!matrix)return;
  const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
  if(contour.signed(ctx.pcb.outline,[pt.x,-pt.y])<0)return;
  set($('postX'),pt.x);set($('postY'),-pt.y);refresh();if(!$('postD').value)$('postD').focus();
 };
 function checkPost(){
  projection=null;put('postResult','');$('postResult').dataset.warn='false';
  if(!bottom()||!postCheck.open)return;
  const fields=postFields.map(x=>x.value);
  if(fields.some(s=>!s)){put('postResult','填入圆柱中心和直径，检查底面封装投影。');return}
  try{
   const p=bridgeStack.projection(choices,...fields);projection={...p,coordinates:$('postGuide').textContent};
   if(ctx.pcb?.outline){
    const edge=contour.materialGap(ctx.pcb.outline,ctx.pcb.cutouts,[p.x,p.y],p.diameter/2);
    projection.boundary={gap:+edge.gap.toFixed(6),cutout:edge.cutout,unit:'mm'};
    if(edge.gap<=.00081){
     const boundary=edge.cutout?'镂空 '+edge.cutout+' 边缘':'外框';
     projection.warning=(edge.gap < -.00081?'支柱投影超出有效板面，':'支柱投影接近或接触板边，')+'请核对'+boundary+'处的支撑。';
    }
   }
   const warning=!!projection.warning||p.hits.length>0||p.missing.length>0||!p.checked.length;
   const label=!p.checked.length?'没有可用的底面封装轮廓，无法判断。':p.hits.length?'投影风险 · '+limit(p.hits.map(h=>h.ref+' '+h.status))+'。':`已检查 ${p.checked.length} 个轮廓，未见重叠或相切。`;
   $('postResult').dataset.warn=String(warning);
   put('postResult',(projection.warning||'')+label+(p.missing.length?' 缺少轮廓 · '+limit(p.missing)+'。':''));
  }catch(e){$('postResult').dataset.warn='true';put('postResult',e.message)}
 }
 function checkHoleClearance(){
  if(!holeReady)return;
  holeSummary=null;put('holeResult','');holeResult.dataset.warn='false';
  if(!ctx||side==='range'){holeCheck.hidden=true;return}
  holeCheck.hidden=false;if(!holeCheck.open)return;
  try{
   holeSummary=assemblyPractice.mountingHoleClearance(ctx.pcb,choices,side,holeReserve.value);
   put('holeResult',assemblyPractice.report(holeSummary));
   holeResult.dataset.warn=String(holeSummary.risks.length>0||holeSummary.missing.length>0||!holeSummary.checked.length||!holeSummary.holes);
  }catch(e){holeResult.dataset.warn='true';put('holeResult',e.message)}
 }
 function showRows(){
  const rows=$('batchList');rows.replaceChildren();if(!list.open||list.hidden)return;
  const solved=new Map(group?.rows.map(m=>[m.ref,m]));
  const order=choices.slice().sort((a,b)=>{
   const priority=m=>{const r=solved.get(m.id);return r?(r.worst??r.gap)<=0?0:2:1};
   return priority(a)-priority(b);
  });
  for(const original of order){
   const m=getEntry(original),s=solved.get(m.id),b=document.createElement('button');
   b.type='button';b.setAttribute('aria-current',String(menu.value===m.id));
   b.dataset.warn=String(!m.height||!!s&&(s.worst??s.gap)<=0);
   for(const text of [m.id+(m.height?' · '+number(m.height)+' mm':''),!m.height?'补充高度 ›':s?gap(s.gap)+(s.worst==null?'':' / '+gap(s.worst))+' mm':group?'请核对尺寸':'待补尺寸']){
    const span=document.createElement('span');span.textContent=text;b.append(span);
   }
   b.onclick=()=>{menu.value=m.id;menu.onchange();if(!body.value)body.focus()};rows.append(b);
  }
 }
 list.ontoggle=showRows;
 function refreshGroup(values,tol){
  group=null;list.hidden=!choices.length;
  if(!choices.length)return;
  const parts=choices.map(getEntry),dimensions=values.slice(0,-1);
  if(dimensions.every(Boolean)&&(!tol||tol.every(Boolean))){
   group=bridgeStack.batch(parts,side,dimensions,tol);
   const order=bottom()?['post','part']:['lid','post','board','part'];
   group.inputs={dimensions:Object.fromEntries(dimensions.map((v,i)=>[order[i],Number(v)])),tolerances:tol?Object.fromEntries(tol.map((v,i)=>[order[i],Number(v)])):null,unit:'mm'};
   group.source=caseSources();
   group.scope='仅含已读'+face()+'元件。'+(tol?'各元件使用相同的高度公差。':'未计公差。');
  }
  const missing=parts.filter(m=>m.height==null).map(m=>m.id),critical=group?.critical;
  const label=[`已读${face()} ${parts.length} 个`,critical?`最小${tol?'极限':''}间隙 ${critical.ref} ${gap(critical.worst??critical.gap)} mm`:'',missing.length?'待补高度 '+limit(missing):'',group?.invalid.length?'需核对 '+limit(group.invalid.map(m=>m.ref)):''].filter(Boolean);
  put('batchLabel',label.join(' · '));$('batchLabel').dataset.warn=String((critical?.worst??critical?.gap)<=0||!!group?.invalid.length);
  showRows();
 }
 function caseSources(){
  return {enclosure:sources.enclosure,post:sources.post,...(bottom()?{}:{board:sources.board,lid:sources.lid})};
 }
 function refresh(){
  if(!ctx||pending||side==='range')return;
  const down=bottom(),entry=selected(),id=ref(),values=active(inputs).map(x=>x.value),tol=tolerance.open?active(errs).map(x=>x.value):null;
  const scope=(down?'元件下凸高度从 PCB 下表面量至装后最低点。支柱位置按单根圆柱与已读封装实心投影检查，不计避空及位置公差。':'元件高度从 PCB 顶面量至装后最高点，按水平上盖计算。')+' 仅检查已读或指定位置，不含侧壁、线束和装卸路径。';
  let r=null,msg='';
  try{
   if(entry?.duplicate)throw Error('该位号重复，请在 EDA 中核实。');
   if(!entry&&!/^(?:#)?[A-Za-z][A-Za-z0-9_-]{0,19}$/.test(id))throw Error('请填写位号，例如 C5。');
   if(!entry&&opposite.some(m=>m.id.toLowerCase()===id.toLowerCase()))throw Error('所填位号在另一面，请切换安装面。');
   if(!entry&&choices.some(m=>m.id.toLowerCase()===id.toLowerCase()))throw Error('本面已读取该位号，请从列表选择。');
   if(values.some(a=>!a))throw Error('请补全装配尺寸。');
   if(tol&&tol.some(a=>!a))throw Error('请填全'+(down?'两':'四')+'项偏差，或收起公差栏。');
   r=bridgeStack.solve(values,tol,side);
  }catch(e){msg=e.message}
  const source={...caseSources(),part:sources.part,...(entry?.height&&overrides.has(id)?{originalHeight:entry.height,originalSource:entry.origin}:{})};
  current=r?{...r,ref:id,source,scope}:null;
  put('partSource',sources.part+(entry?.height&&overrides.has(id)?' · 原值 '+number(entry.height):''));
  put('boardSource',sources.board);put('caseSource',sources.enclosure);
  put('stackWho',(id||'元件')+(typeName(entry)?' · '+typeName(entry):'')+(down?' 与底壳':' 与上盖'));
  put('stackGap',r?gap(r.gap)+' mm':'待补尺寸');put('stackState',r?r.status:'');
  const limits=r?.worst!=null;
  $('nomLabel').hidden=$('limitLabel').hidden=!limits;put('limitGap',limits?gap(r.worst)+' mm':'');
  panel.dataset.limits=String(limits);$('stackGap').dataset.warn=String(!!r&&r.gap<=0);
  panel.dataset.status=!r?'pending':((r.worst??r.gap)>0?'pass':'fail');
  put('stackMath',r?'名义间隙　'+values.map(x=>number(+x)).join(' − ')+' = '+gap(r.gap)+' mm':msg);
  const prev=pinned&&id===pinned.ref&&r?'原方案 '+gap(pinned.gap)+'　→　当前 '+gap(r.gap)+' mm':'';
  const worst=limits&&!prev?'最不利间隙　'+gap(r.gap)+' − '+number(r.loss)+' = '+gap(r.worst)+' mm':'';
  put('stackCompare',[prev,worst].filter(Boolean).join('　·　')||(!r?'尺寸单位为 mm':down?'支柱高度 − 元件下凸高度':`支柱、板和元件共高 ${number(r.total)} mm`));
  refreshGroup(values,tol);checkPost();checkHoleClearance();drawPlan(projection);
  packageUI.prepare(ctx,entry,side);packageUI.update(current,choices,!!tol,{side,post:post.value,lid:lid.value,board:board.value,source:caseSources()});
  if(packageUI.summary()?.kind==='port')put('stackWho',id+' · 未开窗'+(down?'底壳':'上盖'));
  $('stackPin').disabled=!r;$('stackSave').disabled=false;
  put('stackPin',pinned?'更新对照方案':'记下当前方案');
  put('stackScope',scope+(tol?' 极限计算叠加'+(down?'两':'四')+'项不利偏差，清单按统一元件公差列出名义 / 极限间隙。':' 当前未计制造偏差。'));
  diagram(r,id,typeName(entry)==='USB-C');panel.dispatchEvent(new Event('fb-stack-update'));
 }
 function switchPart(){
  const item=selected(),effective=item&&getEntry(item);$('manualRow').hidden=!!item;
  body.disabled=!!item?.duplicate;set(body,effective?.height);sources.part=item?.duplicate?'位号重复，请在 EDA 核实':effective?.height?(effective.origin==='简化模型'?'简化模型 · 非实测':effective.origin):'需输入装后高度';
  pinned=null;current=null;idInput.value='';
 }
 function updateChoice(item){
  const m=getEntry(item),o=menu.options[menu.selectedIndex];
  if(o&&o.value===item.id)o.textContent=optionLabel(m);
 }
 function optionLabel(m){return m.id+(m.duplicate?'　位号重复':'')+(typeName(m)?'　'+typeName(m):'')+(m.height?'　'+number(m.height)+' mm':'　高度未知')}
 function updateHeight(src){
  sources.part=src;const item=selected();if(!item)return;
  let height=null;try{height=bridgeStack.parse(body.value)}catch{}
  overrides.set(item.id,{...item,height,origin:src});updateChoice(item);
 }
 function modeRange(on){
  $('rangePanel').hidden=!on;$('singleStack').hidden=on;$('faceRange').setAttribute('aria-pressed',String(on));
  if(on){for(const id of ['faceTop','faceBottom'])$(id).setAttribute('aria-pressed','false')}
 }
 function planRange(plan){
  const prior=plan?null:{side,overrides:new Map(overrides),lid:bottom()?null:lid.value,lidSource:sources.lid,
   board:bottom()?null:board.value,boardSource:bottom()?null:sources.board,
   tol:tolerance.open?{post:errs[1].value,[side]:errs[3].value,...(bottom()?{}:{lid:errs[0].value,board:errs[2].value})}:null};
  side='range';modeRange(true);pending=false;visited=true;pinned=current=group=projection=null;
  rangeUI.open(ctx,plan?.dimensions||{},prior);panel.scrollTop=0;
 }
 $('faceRange').onclick=()=>{if(ctx&&side!=='range')planRange()};
 function defaults(next='top'){
  packageUI.clear();
  if(!ctx)return;
  rangeUI.clear();modeRange(false);const pcb=ctx.pcb;side=next;overrides.clear();group=null;projection=null;
  const down=bottom();choices=bridgeStack.positions(pcb,ctx.models,side);opposite=bridgeStack.positions(pcb,ctx.models,down?'top':'bottom');
  for(const node of [board,lid,errs[0],errs[2]])node.closest('label').hidden=down;
  $('faceTop').setAttribute('aria-pressed',String(!down));$('faceBottom').setAttribute('aria-pressed',String(down));
  put('faceLabel',face()+'元件');put('heightLabel',down?'下凸高度':'元件高度');
  body.setAttribute('aria-label',down?'下凸高度':'元件高度');menu.setAttribute('aria-label','选择'+face()+'元件');
  $('stackSvg').setAttribute('aria-label',down?'PCB 底面元件与底壳的局部剖面':'顶面元件与上盖的局部剖面');
  menu.replaceChildren(...choices.map(m=>new Option(optionLabel(m),m.id)),new Option('手动指定位号',''));menu.selectedIndex=0;
  set(board,down?null:pcb?.thickness);set(lid);set(post);tolerance.open=false;errs.forEach(n=>n.value='');
  list.open=false;postCheck.hidden=!down;postCheck.open=false;postFields.forEach(n=>n.value='');resetHoleCheck(true);
  if(down){const ext=pcb?.outline?contour.bounds(pcb.outline):null;
   put('postGuide','按板图顶视坐标，向右为 +X，向上为 +Y，单位 mm。'+(ext?`板框 X ${number(ext[0])} 至 ${number(ext[1])}，Y ${number(ext[2])} 至 ${number(ext[3])}。`:''))}
  sources={post:null,lid:null,board:pcb?.thickness?(ctx.builtIn?'示例板叠层':(pcb.external?'读取自 PCB 文件':'读取自 PCB 叠层')):'需输入实际板厚',enclosure:'请填写机壳尺寸'};
  switchPart();refBefore=ref();pending=false;
 }
 for(const [btn,next] of [['faceTop','top'],['faceBottom','bottom']])$(btn).onclick=()=>{if(side!==next){defaults(next);refresh()}};
 $('stackSample').onclick=()=>{set(post,3);if(!bottom())set(lid,7.6);sources.post='示例外壳';if(!bottom())sources.lid='示例外壳';sources.enclosure='示例外壳 · 可修改';refresh()};
 $('stackReset').onclick=()=>{defaults(side);refresh()};
 $('stackPin').onclick=()=>{if(!current)return;pinned=current;refresh()};
 menu.onchange=()=>{
  const firstChoice=!refBefore&&!!menu.value,held=body.value,src=sources.part;
  switchPart();if(firstChoice&&src==='提问中给定'&&held){body.value=held;updateHeight(src)}
  refBefore=ref();refresh();
 };
 idInput.oninput=()=>{
  if(refBefore&&refBefore!==ref()){set(body);sources.part='需输入装后高度'}
  pinned=null;refBefore=ref();refresh()
 };
 for(const a of [...inputs,...errs,...postFields])a.addEventListener('input',()=>{
  if(a===lid||a===post){
   sources[a===lid?'lid':'post']='手动输入';
   sources.enclosure=[sources.lid,sources.post].includes('示例外壳')?'含示例尺寸 · 请复核':'自定义外壳';
  }
  if(a===body)updateHeight('手动输入');if(a===board)sources.board='手动输入';refresh()
 });
 tolerance.addEventListener('toggle',refresh);postCheck.addEventListener('toggle',refresh);
 if(holeReady){holeCheck.addEventListener('toggle',checkHoleClearance);holeReserve.addEventListener('input',checkHoleClearance)}
 function targets(){
  if(!ctx?.pcb||!visited)return [];
  if(side==='range'){
   const r=rangeUI.summary();
   if(r?.state==='pending')return (r.missing||[]).filter(m=>!m.duplicate).map(m=>({...m,part:null,source:'高度待补'}));
   return packageFit.targets(r).filter(x=>!x.envelope);
  }
  const entry=selected();
  if(entry&&!entry.duplicate){
   const m=getEntry(entry),cap=packageUI.summary();
   const result=current||{side,ref:m.id,part:m.height,source:m.origin};
   return [{...result,source:sources.part,risk:current?packageFit.clearance(current)<=0:false,...(cap?.diameter?{diameter:cap.diameter,center:cap.center}: {})}];
  }
  return [];
 }
 function identify(v){
  const a=packageFit.locate(ctx.pcb,ctx.models,v.ref,v.side);if(!a)return null;
  const value=packageFit.clearance(v),gap=v.gap,layer=a.layer;
  const plane=gap==null?null:+(v.part+gap).toFixed(6);
  const status=[v.part?(/标称/.test(v.source)?'标称高 ':'装后高 ')+number(v.part)+' mm':'高度待补',gap!=null?(layer===1?'上盖':'底壳')+'间隙 '+(gap>0?'+':'')+number(gap)+' mm':'',v.worst!=null?'最不利 '+(value>0?'+':'')+number(value)+' mm':'',v.risk?(gap<0?'名义干涉':gap===0?'临界接触':value<0?'极限干涉风险':value===0?'极限接触':'未达到留隙'):''].filter(Boolean).join('　·　');
  const diameter=v.diameter||a.model?.diameter||null;
  return {...v,...a,diameter,pcb:ctx.pcb,plane,status,...(v.center?{x:v.center[0],y:v.center[1],anchor:'核对圆心'}:{}),source:[v.source||'',v.board==null&&!ctx.pcb.thickness?'视图板厚暂按 1.6 mm 示意':'',v.source==='简化模型'?'外形仅供示意':''].filter(Boolean).join(' · ')};
 }
 function locations(container,limit=6){
  let n=0;
  for(const row of targets()){
   const a=identify(row);if(!a)continue;
   const b=document.createElement('button');b.type='button';b.dataset.find=a.ref;b.textContent='定位 '+a.ref+' · '+(a.layer===1?'顶面':'底面');
   b.onclick=()=>{if(panel.open)panel.close();bridgeView.locate(a)};container.append(b);if(++n===limit)break;
  }
 }
 panel.addEventListener('fb-stack-update',()=>{
  const box=$(side==='range'?'rangeLocator':'stackLocator');box.replaceChildren();locations(box);
 });

 function libraryContext(){const value=packageUI.libraryContext();return value?{...value,confirmed:$('libraryConfirm').checked}:null}
 function applyLibrary(entry){return packageUI.applyLibrary(entry,(height,source)=>{set(body,height);updateHeight(source)})}
 function summary(){
  if(!ctx||ctx.report!==report)return {};
  const b=ctx.pcb;
  return {boardFile:ctx.name,boardSource:b?.boardSource||null,boardData:b?{layers:b.layers.map(l=>l.name),lines:b.lines.length,pads:b.pads.length,vias:b.vias.length,nets:netInk.colors(b).size,skipped:b.skipped,stackThickness:b.thickness,models:ctx.models.length,components:b.componentModels?.length||0,nominalHeights:b.componentModels?.filter(m=>m.height!=null).length||0,pourZones:b.pours?.length||0,copperFillGroups:b.filled?.length||0,cutoutCount:b.cutouts?.length||0}:null,
   componentSizes:(b?.mountingRefs||[]).map(m=>({ref:m.ref,side:m.layer===1?'top':'bottom',unit:'mm',title:m.title||null,nominalHeight:m.nominal??null,referenceHeight:m.height??null,source:m.heightSource,nominalDiameter:m.diameter??null,planSize:m.planSize||null})),
   packageCheck:visited&&side!=='range'?packageUI.summary():null,postRange:visited&&side==='range'?rangeUI.summary():null,assemblyBatch:visited?group:null,postProjection:visited?projection:null,
   assemblyInput:visited&&side!=='range'?{side,ref:ref(),origin:selected()?'板图':'手动位号',heightSource:sources.part||null,status:current?.status||$('stackMath').textContent,postCheck:bottom()&&postCheck.open?$('postResult').textContent:null}:null,
   mountingHoleCheck:visited&&side!=='range'&&holeCheck?.open?holeSummary:null,
   assembly:visited&&current?{...current,heightSource:sources.part||null,before:pinned&&pinned.ref===current.ref?pinned:null,delta:pinned&&pinned.ref===current.ref?bridgeStack.delta(pinned,current):null}:null};
 }
 $('rangeSave').onclick=$('stackSave').onclick=()=>{
  const filename=side==='range'?'Far-Bridge-支柱选型.json':'Far-Bridge-'+(current?.ref||ref()||face()).replace(/[^A-Za-z0-9#_-]/g,'_')+'-装配剖面.json';
  saveReport(filename,()=>({drawing:report.file,...summary()}));
 };
 function reset(){packageUI.clear();pending=true;rangeUI.clear();modeRange(false);group=projection=holeSummary=null;overrides.clear();choices=[];opposite=[];visited=false;ctx=oldSource=pinned=current=null;resetHoleCheck(false);$('assemblyOpen').disabled=true;$('receipt').hidden=true;put('receipt','');if(panel.open)panel.close()}
 function bind(v){
  if(!report||v.tour||v.lesson||report.scene||preview){reset();return}
  const b=v.board||null;
  if(!ctx||ctx.pcb!==b||ctx.original!==drawings[rev]||ctx.name!==v.pcbName||oldSource!==rev){reset();oldSource=rev}
  ctx={report,pcb:b,models:v.models,name:v.pcbName,original:drawings[rev],builtIn:b===FB01D||b===fanSample.copper};
  $('assemblyOpen').disabled=false;
  const receipt=$('receipt');receipt.hidden=rev!==3;
  if(rev===3){const info=b?[`${b.pads.length} 个焊盘`,`${b.lines.length} 段走线`,`${b.vias.length} 个过孔`,`${netInk.colors(b).size} 个网络`]:[`${number(report.edges[4].cad)} × ${number(report.edges[5].cad)} mm`,`${report.rows.length} 个编号孔`,report.outlineOnly?'未匹配销位':'对照固定销位'];
   receipt.replaceChildren(...[b?.format||'本地读取',...info].map(t=>{const item=document.createElement('span');item.textContent=t;return item}));
  }
 }
 $('assemblyOpen').onclick=()=>{if(!ctx||ctx.report!==report)return;
  put('stackFile',ctx.name||report.file);bridgeView.stopSpot();if(pending)defaults();visited=true;if(side==='range')rangeUI.refresh();else refresh();panel.showModal();panel.scrollTop=0;
 };
 $('themeSwitch').onclick=()=>{
  const light=document.documentElement.classList.toggle('paper');put('themeSwitch',light?'切换至深色':'切换至浅色');
  bridgeView.redraw();for(const a of $('netLegend').querySelectorAll('button'))if(ctx?.pcb)a.style.setProperty('--net',netInk.colors(ctx.pcb).get(a.dataset.key));
 };
 document.addEventListener('bridge-invalid',reset);document.addEventListener('bridge-draw',e=>bind(e.detail));
 function prepare(plan){
  if(!ctx||ctx.report!==report)throw Error('请先打开一张板图。');
  if(plan.keepRange&&side==='range'&&rangeUI.summary())return rangeUI.summary();
  if(plan.range){planRange(plan);return rangeUI.summary()}
  defaults(plan.side||'top');visited=true;const v=plan.dimensions;
  if(!plan.batch)menu.value=plan.ref||'';
  switchPart();refBefore=ref();
  if(plan.ref&&!selected())throw Error('请确认'+face()+'位号。');
  if(!bottom()&&v.lid!=null){set(lid,v.lid);sources.lid=sources.enclosure='提问中给定'}
  if(v.post!=null){set(post,v.post);sources.post=sources.enclosure='提问中给定'}
  if(v.part!=null){set(body,v.part);updateHeight('提问中给定')}
  if(!bottom()&&v.board!=null){set(board,v.board);sources.board='提问中给定'}
  if(v.tol!=null){tolerance.open=true;active(errs).forEach(a=>set(a,v.tol))}
  refresh();if(plan.batch){list.open=true;showRows()}
  if(plan.special&&selected()){$('packageCheck').open=true;$('packageKind').value=plan.confirmDirection?'':plan.special;refresh()}
  return current;
 }
 packageUI.init(refresh);if(report)bridgeView.redraw();return {summary,prepare,locations,libraryContext,applyLibrary};
})();

