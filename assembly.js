'use strict';
const bridgeAssembly=(()=>{
 const panel=$('assembly'),idInput=$('stackId'),menu=$('stackPart'),tolerance=$('stackTol'),errs=[...tolerance.querySelectorAll('input')];
 const inputs=['stackLid','stackPost','stackBoard','stackBody'].map($),[lid,post,board,body]=inputs;
 const number=n=>n.toFixed(3).replace(/(\.\d{2})0$/,'$1'),gap=n=>(n>0?'+':n<0?'−':'')+number(Math.abs(n));
 const html=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 let ctx=null,choices=[],pinned=null,current=null,sources={},pending=true,visited=false,oldSource=null;
 const selected=()=>choices.find(o=>o.id===menu.value);
 const ref=()=>menu.value||idInput.value.trim();
 const set=(node,n)=>node.value=Number.isFinite(n)?number(n):'';
 const scope='只检查所选顶面元件与水平上盖的局部间隙。元件高度从 PCB 顶面量到装后最高点。未检查侧壁、线束、其他元件及装卸路径。';
 function diagram(r,id,usb){
  const svg=$('stackSvg');
  if(!r){svg.innerHTML=`<g stroke="var(--hair)" stroke-width="2" fill="none"><path d="M90 115v-35h440v35M90 229v35h440v-35"/><path d="M90 173H530" stroke-dasharray="8 8"/></g><rect x="181" y="140" width="258" height="67" fill="var(--stage)"/><text x="310" y="180" text-anchor="middle" font-size="18" fill="var(--copy)">补全尺寸后显示剖面</text>`;return}
  const {total,gap:dist,part,board:thick,lid:ceiling,post:foot}=r;
  const k=212/Math.max(total,ceiling,8.45),base=291,y0=base-foot*k,y1=y0-thick*k,top=y1-part*k,roof=base-ceiling*k;
  const ink='#193b51',dim='#4b6878',steel='#c7d4da',blue='#10607e',red='#b33a27',accent=dist>0?blue:red;
  const path=(d,c=ink,w=1.5,extra='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${extra}/>`;
  const rect=(x,y,w,h,c,stroke='none',rx=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${c}" stroke="${stroke}" stroke-width="1.25"/>`;
  const txt=(x,y,s,sz=15,c=ink,b=500,a='middle')=>`<text x="${x}" y="${y}" font-size="${sz}" font-weight="${b}" fill="${c}" text-anchor="${a}" dominant-baseline="middle">${html(s)}</text>`;
  const dimY=(x,a,b,s)=>path(`M${x-7} ${a}h14M${x} ${a}V${b}m-7 0h14`,dim,1.3)+`<g transform="translate(${x-14} ${(a+b)/2}) rotate(-90)">${txt(0,0,s,15,dim)}</g>`;
  let out=`<defs><pattern id="stackHatch" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(40)"><path d="M0 0V7" stroke="#557489" stroke-width="1.6"/></pattern><pattern id="clash" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)"><rect width="5" height="5" fill="#e68f73"/><path d="M0 0V5" stroke="#a82f20" stroke-width="3"/></pattern></defs>`;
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
 function refresh(){
  if(!ctx)return;
  let r=null,msg='';const id=ref();
  try{
   if(!/^[A-Za-z][A-Za-z0-9_-]{0,19}$/.test(id))throw Error('请填写位号，例如 C5。');
   if(inputs.some(a=>!a.value))throw Error('请补全右侧尺寸。');
   if(tolerance.open&&errs.some(a=>!a.value))throw Error('请填全四项偏差，或收起公差栏。');
   r=bridgeStack.solve(inputs.map(x=>x.value),tolerance.open?errs.map(x=>x.value):null);
  }catch(e){msg=e.message}
  const entry=selected(),usb=entry?.kind==='J';
  current=r?{...r,ref:id,source:{...sources},scope}:null;
  put('partSource',sources.part+(entry?.height&&sources.part==='手动输入'?' · 原值 '+number(entry.height):''));
  put('boardSource',sources.board);put('caseSource',sources.enclosure);
  put('stackWho',(id||'元件')+(usb?' · USB-C':'')+' 与上盖');
  put('stackGap',r?gap(r.gap)+' mm':'待补尺寸');put('stackState',r?r.status:'');
  panel.dataset.status=!r?'pending':((r.worst??r.gap)>0?'pass':'fail');
  put('stackMath',r?'名义间隙　'+[r.lid,r.post,r.board,r.part].map(number).join(' − ')+' = '+gap(r.gap)+' mm':msg);
  const prev=pinned&&id===pinned.ref&&r?'原方案 '+gap(pinned.gap)+'　→　当前 '+gap(r.gap)+' mm':'';
  const worst=r?.worst!=null?'极限间隙 '+gap(r.worst)+' mm':'';
  put('stackCompare',[prev,worst].filter(Boolean).join('　·　')||(!r?'尺寸单位为 mm':`支柱、板和元件共高 ${number(r.total)} mm`));
  $('stackSave').disabled=$('stackPin').disabled=!r;
  put('stackPin',pinned?'更新对照方案':'记下当前方案');
  put('stackScope',scope+(r?.tolerances?' 极限计算将四项偏差向不利方向相加。':' 当前未计制造偏差。'));
  diagram(r,id,usb);
 }
 function switchPart(){
  const item=selected();$('manualRow').hidden=!!item;
  set(body,item?.height);sources.part=item?.height?'简化模型 · 非实测':'需输入装后高度';
  pinned=null;current=null;idInput.value='';errs[3].value='';refresh();
 }
 function defaults(){
  if(!ctx)return;
  const pcb=ctx.pcb;
  choices=bridgeStack.positions(pcb,ctx.models);
  menu.replaceChildren(...choices.map(m=>new Option(m.id+(m.kind==='J'?'　USB-C':'')+(m.height?'　'+number(m.height)+' mm':'　高度未知'),m.id)),new Option('手动指定位号',''));
  menu.selectedIndex=0;
  set(board,pcb?.thickness);set(lid);set(post);tolerance.open=false;errs.forEach(n=>n.value='');
  sources={board:pcb?.thickness?(ctx.builtIn?'示例板叠层':'读取自 PCB 叠层'):'需输入实际板厚',enclosure:'请填写机壳尺寸'};
  switchPart();pending=false;
 }
 $('stackSample').onclick=()=>{set(post,3);set(lid,7.6);sources.enclosure='示例外壳 · 可修改';refresh()};
 $('stackReset').onclick=defaults;
 $('stackPin').onclick=()=>{if(!current)return;pinned=current;refresh()};
 menu.onchange=switchPart;
 idInput.oninput=()=>{pinned=null;refresh()};
 for(const a of [...inputs,...errs])a.addEventListener('input',()=>{
  if(a===lid||a===post)sources.enclosure='自定义外壳';
  if(a===body)sources.part='手动输入';if(a===board)sources.board='手动输入';refresh()
 });
 tolerance.addEventListener('toggle',refresh);
 function summary(){
  if(!ctx||ctx.report!==report)return {};
  const b=ctx.pcb;
  return {boardFile:ctx.name,boardData:b?{layers:b.layers.map(l=>l.name),lines:b.lines.length,pads:b.pads.length,vias:b.vias.length,nets:netInk.colors(b).size,skipped:b.skipped,stackThickness:b.thickness,models:ctx.models.length}:null,
   assembly:visited&&current?{...current,before:pinned&&pinned.ref===current.ref?pinned:null,delta:pinned&&pinned.ref===current.ref?bridgeStack.delta(pinned,current):null}:null};
 }
 $('stackSave').onclick=()=>{
  const data=summary();if(!data.assembly)return;
  const a=document.createElement('a');a.download='Far-Bridge-'+current.ref+'-装配剖面.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify({version:'1.8',drawing:report.file,...data},null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  record('导出剖面 · '+current.ref+' '+gap(current.gap)+' mm');
 };
 function reset(){pending=true;visited=false;ctx=oldSource=pinned=current=null;$('assemblyOpen').disabled=true;$('receipt').hidden=true;put('receipt','');if(panel.open)panel.close()}
 function bind(v){
  if(!report||v.tour||v.lesson||report.scene||preview){reset();return}
  const b=v.board||null;
  if(!ctx||ctx.pcb!==b||ctx.original!==drawings[rev]||ctx.name!==v.pcbName||oldSource!==rev){reset();oldSource=rev}
  ctx={report,pcb:b,models:v.models,name:v.pcbName,original:drawings[rev],builtIn:b===FB01D||b===fanSample.copper};
  $('assemblyOpen').disabled=false;
  const receipt=$('receipt');receipt.hidden=rev!==3;
  if(rev===3){const info=b?[`${b.pads.length} 个焊盘`,`${b.lines.length} 段走线`,`${b.vias.length} 个过孔`,`${netInk.colors(b).size} 个网络`]:[`${number(report.edges[4].cad)} × ${number(report.edges[5].cad)} mm`,`${report.rows.length} 个编号孔`,report.outlineOnly?'未匹配销位':'对照固定销位'];
   receipt.replaceChildren(...['本地读取',...info].map(t=>{const item=document.createElement('span');item.textContent=t;return item}));
  }
 }
 $('assemblyOpen').onclick=()=>{if(!ctx||ctx.report!==report)return;
  put('stackFile',ctx.name||report.file);if(pending)defaults();visited=true;refresh();panel.showModal();panel.scrollTop=0;
 };
 $('themeSwitch').onclick=()=>{
  const light=document.documentElement.classList.toggle('paper');put('themeSwitch',light?'切换至深色':'切换至浅色');
  bridgeView.redraw();for(const a of $('netLegend').querySelectorAll('button'))if(ctx?.pcb)a.style.setProperty('--net',netInk.colors(ctx.pcb).get(a.dataset.key));
 };
 document.addEventListener('bridge-invalid',reset);document.addEventListener('bridge-draw',e=>bind(e.detail));
 if(report)bridgeView.redraw();return {summary};
})();
