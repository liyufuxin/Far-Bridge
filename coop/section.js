'use strict';
// Only interpolate within the validated tolerance groups. Both groups apply
// at the exact split. No inspection, proposal or DXF is modified by this view.
const FBSection=(()=>{
 const round=v=>+v.toFixed(8);
 function ranges(limit,thickness,tol){
  if(!limit.goal||!Number.isFinite(thickness)||!Number.isFinite(tol))return [];
  const [min,max]=limit.goal;
  return limit.groups.filter(g=>g.from<=thickness&&thickness<=g.to).map(g=>{
   const low=round(g.stop-tol-thickness),high=round(g.stop+tol-thickness);
   return {stop:g.stop,low,high,ok:low>=min&&high<=max};
  });
 }
 function fit(row,offset){
  const radial=round(row.holeR-row.r-offset);
  return {radial,ok:radial>0?true:radial<0?false:null};
 }
 function mount(onMode){
  let current,choice,mode='seat',key,thickness,trial=null;
  const el=id=>document.getElementById(id),put=(id,value)=>el(id).textContent=value;
  const dim=(n,places=3)=>Number.isFinite(n)?Number(n.toFixed(8))===Number(n.toFixed(places))?n.toFixed(places):String(round(n)):'—';
  const samePin=q=>`${q.x},${q.y}`;
  function geometry(row){
   const {fillet:R}=current.s,relief=choice.proposal.relief,radial=row.radial;
   const extra=Math.max(R,radial+.15*R),k=Math.min(144/Math.max(R,relief),215/extra);
   const x=110,y=179,r=k*R,base=y+k*relief,edge=x+k*radial,contact=y-k*row.lift;
   const top=Math.max(17,y-k*current.board.thickness);
   // X=0 is the near side of the straight pin. Z=0 is the nominal seating
   // plane. Quarter circle with centre (R,R-relief) meets the pin tangentially.
   const profile=`M16 12H${x}V${base-r}A${r} ${r} 0 0 0 ${x+r} ${base}V${Math.max(base,276)}H16Z`;
   return `<svg viewBox="0 0 380 264" role="img" aria-label="安装孔靠近定位柱的一侧，${row.lift>0?'孔口碰到柱根圆角':'孔口已避开圆角'}">
   <defs><clipPath id="boreEdge"><rect x="${edge}" y="${top}" width="${368-edge}" height="${y-top}"/></clipPath></defs>
   <path d="${profile}" fill="#f7d7a5" stroke="#bd7528" stroke-width="1.6"/>
   <rect x="${edge}" y="${top}" width="${368-edge}" height="${y-top}" fill="#d9ebfb" stroke="#1b70ae" stroke-width="1.5"/>
   <path d="${profile}" fill="#d65321" clip-path="url(#boreEdge)"/>
   <path d="M14 ${y}H370" stroke="#46596b" stroke-width="1.1" stroke-dasharray="5 4"/>
   <g font-size="15" font-weight="600" text-anchor="middle"><text x="61" y="49" fill="#874b0f">定位柱</text>
   <text x="${(edge+368)/2}" y="${y-top<28?y-33:top+35}" fill="#165e95" font-size="${edge>285?12:15}">${edge>285?'PCB':'PCB 孔口'}</text></g>
   <text x="363" y="201" text-anchor="end" font-size="13" fill="#42576c">落座面 Z = 0</text>
   <circle cx="${edge}" cy="${contact}" r="4.5" fill="${row.lift>0?'#bc3e12':'#087663'}" stroke="white" stroke-width="1.5"/>
   <path d="M${edge} ${contact} L${edge>240?218:142} 230" fill="none" stroke="#47607a" stroke-dasharray="3 3"/>
   <text x="189" y="250" font-size="15" text-anchor="middle" fill="${row.lift>0?'#9c3212':'#076957'}" stroke="white" stroke-width="4" paint-order="stroke">${row.lift>0?'孔口与圆角重叠':'孔口可落到支撑面'}</text></svg>`;
  }
  function straight(row){
   // A plan through the pin axis, with the direction of eccentricity drawn to the right.
   const possible=Number.isFinite(row?.offset),chart=el('seatChart');
   chart.hidden=!possible;el('fitTrial').hidden=!possible;el('seatDims').replaceChildren();
   if(!possible){
    put('seatResult',row?.why||'尚未选择定位孔');el('seatResult').className='fail';put('seatWhy','请核对安装孔、定位柱和板框基准。');put('caption','没有可用于试算的孔柱配对。');return;
   }
   const off=trial??row.offset,{radial,ok}=fit(row,off),clr=ok?'#087360':'#ad4123';
   const k=102/Math.max(row.holeR,row.r+off),x=177,y=126,r=row.holeR*k,p=row.r*k,u=x+off*k;
   const input=el('offset');input.max=Math.max(.5,row.offset,row.holeR-row.r+.10,off);input.value=off;
   const near=x+r,side=u+p;
   chart.innerHTML=`<svg viewBox="0 0 380 270" role="img" aria-label="直柱与孔壁俯视，最小径向净距 ${dim(radial,4)} mm">
    <rect width="380" height="270" fill="#e3eff9"/><circle cx="${x}" cy="${y}" r="${r}" fill="white" stroke="#236698" stroke-width="1.5"/>
    <circle cx="${u}" cy="${y}" r="${p}" fill="#ffdfac" stroke="#ba7029" stroke-width="1.3"/>
    <defs><clipPath id="pinClip"><circle cx="${u}" cy="${y}" r="${p}"/></clipPath></defs>
    <path clip-path="url(#pinClip)" fill-rule="evenodd" fill="#cf4b30" d="M0 0H380V270H0Z M${near} ${y}a${r} ${r} 0 1 0 ${-2*r} 0a${r} ${r} 0 1 0 ${2*r} 0"/>
    <path d="M28 ${y}H350 M${x} 10V235" stroke="#4f708c" stroke-dasharray="4 4" fill="none"/>
    <circle cx="${x}" cy="${y}" r="3" fill="#246aab"/><circle cx="${u}" cy="${y}" r="2.3" fill="#9b4d17"/>
    <path d="M${near} ${y}H${side}" stroke="${clr}" stroke-width="4"/>
    <g font-size="14" font-weight="600"><text x="16" y="25" fill="#236698">PCB</text><text x="${u}" y="${y-19}" text-anchor="middle" fill="#7b4219" stroke="#ffdfac" stroke-width="3" paint-order="stroke">直柱</text>
    <text x="190" y="254" text-anchor="middle" fill="${clr}">${radial<0?'重叠':'单边净距'} ${dim(Math.abs(radial),4)} mm</text></g></svg>`;
   put('seatResult',(trial===null?'图纸':'试算')+' · '+(ok?'孔柱有间隙':ok===null?'恰好相切':'柱身与孔壁干涉'));
   el('seatResult').className=ok?'pass':'fail';
   put('seatWhy','名义尺寸 · 未计制造公差');
   for(const [what,val] of [['孔径',row.holeR*2],['柱径',row.r*2],['图纸中心偏移',row.offset],['图纸单边净距',row.radial]]){
    const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=what;dd.textContent=dim(val,4);el('seatDims').append(dt,dd);
   }
   put('offsetValue',dim(off,4)+' mm');
   put('trialNote',trial===null?'拖动试算，不改图纸。':'试算中，复核与导出仍按图纸。');
   put('caption',`${choice.label} · 孔柱截面俯视，偏移方向统一朝右。单位 mm，未计入制造公差。`);
   document.querySelectorAll('[data-offset]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.offset===trial));
   el('restoreFit').setAttribute('aria-pressed',trial===null);
  }
  function seat(){
   const items=choice.r.seat.items;
   // The solver may order pins differently after a repair. Match by location.
   const row=items.find(s=>samePin(s)===key)||items.find(s=>s.ok!==true)||items.slice().sort((a,b)=>b.required-a.required)[0];
   key=row?samePin(row):null;
   const list=el('seatPin');list.replaceChildren();
   for(const pin of items){
    const n=current.s.pins.findIndex(([x,y])=>pin.x===x&&pin.y===y)+1;
    const opt=new Option(`柱 ${n} · ${pin.hole||'未配对'}${pin.ok?'':' · 待处理'}`,samePin(pin));list.add(opt);
   }
   list.value=key;list.hidden=!items.length;list.disabled=items.length===1;
   if(current.s.fillet===0)return straight(row);
   const valid=Number.isFinite(row?.required)&&Number.isFinite(row?.lift);
   const draw=valid&&current.board.thickness>0;
   el('seatChart').innerHTML=draw?geometry(row):'';el('seatChart').hidden=!draw;
   put('seatResult',!valid?'无法核算落座':row.lift>0?`还差 ${row.lift<.0001?dim(row.lift,5):fmt(row.lift,4)} mm`:'孔口已避开柱根');
   el('seatResult').className=valid&&row.ok?'pass':'fail';
   const reserve=valid?round(choice.proposal.relief-row.required):null;
   put('seatWhy',!valid?(row?.why||'缺少孔柱配对')+'。请核对孔径、柱径和基准。':row.lift>0?'按图纸压到支撑面时，孔口会先碰到橙色圆角，板子无法完全落下。':`按图纸尺寸，下沉余量为 ${dim(reserve,5)} mm。加工前还需核对孔径和柱根公差。`);
   const fields=[['孔边到柱身',dim(row?.radial,4)],['柱根圆角',dim(current.s.fillet)],['至少需下沉',dim(row?.required,5)],['当前下沉',dim(choice.proposal.relief)]];
   el('seatDims').replaceChildren();
   for(const [what,val] of fields){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=what;dd.textContent=val;el('seatDims').append(dt,dd)}
   put('caption',valid&&!draw?'板图缺少板厚，只列出孔柱尺寸，暂停绘制剖面。':`${choice.label} · 仅看孔口靠近柱身的一侧，单位 mm。尺寸来自 PCB 安装孔与底壳柱根剖面。`);
  }
  function limits(){
   const {groups,goal,why,ok}=choice.r.limit,tol=current.s.rules.STOP_TOL;
   const input=el('thickness');el('toleranceBody').hidden=!groups.length;
   el('tolResult').className=ok?'pass':'fail';
   if(!groups.length){put('tolResult',why||'缺少板厚或限位信息');put('caption','请补全 PCB 板厚、限位剖面和公差后再算。');return}
   const lo=groups[0].from,hi=groups.at(-1).to;
   input.min=lo;input.max=hi;input.disabled=lo===hi;
   thickness=Math.min(hi,Math.max(lo,thickness??current.board.thickness));input.value=thickness;
   const actual=ranges(choice.r.limit,thickness,tol);
   put('tolResult',ok?'全板厚范围均满足限位要求':'部分板厚超出限位要求');
   put('allowed',`允许间隙 ${dim(goal[0])} – ${dim(goal[1])} mm · 限位公差 ±${dim(tol)} mm`);
   put('thicknessValue',dim(thickness)+' mm');
   el('atSplit').hidden=groups.length<2;
   put('thin',`最薄 ${dim(lo,2)}`);put('thick',`最厚 ${dim(hi,2)}`);
   if(groups.length>1)put('atSplit',`分界 ${dim(groups[0].to,2)}`);
   const min=Math.min(0,goal[0],...groups.map(g=>g.low)),max=Math.max(goal[1],...groups.map(g=>g.high));
   const pos=n=>100*(n-min)/(max-min||1);
   el('gapBars').innerHTML=actual.map(g=>`<div class="gapSample"><div class="row"><span>限位净高 ${dim(g.stop)} mm</span><b class="${g.ok?'pass':'fail'}">${dim(g.low)} – ${dim(g.high)} mm　${g.ok?'符合':'超限'}</b></div>
    <div class="gapTrack"><i style="left:${pos(goal[0])}%;width:${pos(goal[1])-pos(goal[0])}%"></i><b style="left:${pos(g.low)}%;width:${pos(g.high)-pos(g.low)}%;background:${g.ok?'#147364':'#bd512c'}"></b></div></div>`).join('');
   const excess=Math.max(0,...actual.flatMap(g=>[goal[0]-g.low,g.high-goal[1]]));
   const note=excess>1e-8?`最坏情况超限 ${dim(excess)} mm。`:actual.length===2?'分界板厚同时核对两种净高。':'';
   if(!choice.r.seat.ok)put('tolResult',el('tolResult').textContent+' · 仍需先确认落座');
   put('limitHint',note+'浅绿为允许范围，实线为试算间隙。');
   put('caption',`${choice.label} · 间隙 = 限位净高 − 板厚，已计入限位公差。${choice.r.seat.ok?'':'此项按 PCB 已落座计算，仍需先排除孔柱干涉。'}`);
  }
  function switchMode(next){
   el('fitTrial').hidden=true;put('seatTab',current?.s.fillet===0?'孔柱配合':'台肩特例');
   mode=next;onMode(mode);el('seatSection').hidden=mode!=='seat';el('limitSection').hidden=mode!=='limit';
   document.querySelectorAll('[data-section]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.section===next));
   if(current){if(mode==='seat')seat();else limits()}
  }
  document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>switchMode(b.dataset.section));
  el('seatPin').onchange=e=>{trial=null;key=e.target.value;seat()};
  el('offset').oninput=e=>{trial=round(Math.round(e.target.valueAsNumber*10000)/10000);seat()};
  document.querySelectorAll('[data-offset]').forEach(b=>b.onclick=()=>{trial=+b.dataset.offset;seat()});
  el('restoreFit').onclick=()=>{trial=null;seat()};
  el('thickness').oninput=e=>{
   const v=e.target.valueAsNumber,groups=choice.r.limit.groups;
   const split=groups.length>1?groups[0].to:null;
   const interval=groups.at(-1).to-groups[0].from;
   const snap=Math.min(.001,interval/100);
   thickness=split!==null&&Math.abs(v-split)<snap/2?split:interval>=.1?+v.toFixed(3):round(v);
   limits();
  };
  for(const id of ['thin','thick','atSplit'])el(id).onclick=()=>{
   const {groups}=choice.r.limit;thickness=id==='thin'?groups[0].from:id==='thick'?groups.at(-1).to:groups[0].to;limits();
  };
  return {show(s,p,target=mode){if(current!==s){key=null;thickness=trial=null}current=s;choice=p;switchMode(target)},clear(){current=choice=key=thickness=trial=null;mode='seat'}};
 }
 return {mount,ranges,fit};
})();
if(typeof module!=='undefined')module.exports=FBSection;
