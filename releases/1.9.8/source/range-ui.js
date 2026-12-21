'use strict';
const rangeUI=(()=>{
 const panel=$('rangePanel'),lid=$('rangeLid'),board=$('rangeBoard'),margin=$('rangeMargin'),tol=$('rangeTol'),post=$('rangePost'),slider=$('rangeSlider');
 const deviations=[...tol.querySelectorAll('input')];
 const fmt=n=>n.toFixed(3).replace(/(\.\d{2})0$/,'$1'),signed=n=>(n>0?'+':'')+fmt(n)+' mm';
 const face=k=>k==='top'?'顶面':'底面';
 const list=ids=>ids.slice(0,5).join('、')+(ids.length>5?' 等 '+ids.length+' 个':'');
 let source=null,parts=[],output=null,origins={};
 const set=(input,v)=>input.value=v==null?'':String(v);
 function clear(){source=null;output=null;parts=[];$('rangeRows').replaceChildren()}
 function buildRows(){
  const rows=$('rangeRows');rows.replaceChildren();
  for(const m of parts){
   const label=document.createElement('label'),text=document.createElement('span'),note=document.createElement('small'),field=document.createElement('input');
   text.textContent=m.envelope?m.id:face(m.side)+' · '+m.id;
   field.setAttribute('aria-label',text.textContent+'高度');field.type='number';field.min=m.envelope?'0':'0.001';field.step='0.001';field.placeholder='待补';field.disabled=!!m.duplicate;
   field.dataset.part=m.id;field.dataset.face=m.side;set(field,m.height);
   const hint=()=>{
    const isValid=hasHeight(m);
    note.textContent=m.duplicate?'重复位号，请回 EDA 核对':!isValid&&field.value?'请核对高度，最多三位小数':m.envelope?'确认无凸出时填 0':!isValid?'请查手册或实测':m.origin+(m.original!=null&&m.origin==='手动输入'?' · 原 '+fmt(m.original):'');
    note.dataset.warn=String(!isValid);
   };
   field.oninput=()=>{m.height=field.value;m.origin='手动输入';hint();refresh()};hint();text.append(note);label.append(text,field);rows.append(label);
  }
 }
 function open(ctx,d={},inherited=null){
  source=ctx;const pcb=source.pcb;
  parts=['top','bottom'].flatMap(side=>postRange.parts(pcb,ctx.models,side).map(m=>{
   const prior=!m.duplicate&&!m.envelope&&inherited?.side===side&&inherited.overrides.get(m.id);
   return {id:m.id,side,height:prior?prior.height:m.height,origin:prior?prior.origin:m.origin,original:m.height,envelope:m.envelope,duplicate:m.duplicate};
  })).sort((a,b)=>Number(a.height!=null)-Number(b.height!=null));
  origins={candidate:d.post!=null?'提问中给定':null,lid:d.lid!=null?'提问中给定':inherited?.lidSource||'底壳内侧到上盖内侧',board:d.board!=null?'提问中给定':inherited?.boardSource||(pcb?.thickness?(ctx.builtIn?'示例板叠层':'读取自 PCB 文件'):'请填写实际板厚'),clearance:d.clearance!=null?'提问中给定':'默认排除接触'};
  set(lid,d.lid??inherited?.lid);set(board,d.board??inherited?.board??pcb?.thickness);set(margin,d.clearance??0);set(post,d.post);
  tol.open=d.tol!=null||!!inherited?.tol;
  deviations.forEach(x=>set(x,d.tol??inherited?.tol?.[x.dataset.rangeTol]));
  $('rangeMath').open=false;$('rangeParts').open=parts.some(m=>m.height==null);buildRows();refresh();
 }
 function draw(r,trial){
  const svg=$('rangeFig');svg.replaceChildren();
  const ink='#16394d',blue='#166884',red='#b63825',grey='#526e7d';
  const node=(name,attrs,text)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(text!=null)el.textContent=text;svg.append(el)};
  const rect=(x,y,w,h,c,stroke='none')=>node('rect',{x,y,width:w,height:Math.max(h,0),fill:c,stroke,rx:1.5});
  const line=(x1,y1,x2,y2,stroke=grey)=>node('line',{x1,x2,y1,y2,stroke,'stroke-width':1.3});
  const text=(x,y,txt,color=ink,size=15,anchor='middle')=>node('text',{x,y,fill:color,'font-size':size,'text-anchor':anchor,'dominant-baseline':'middle'},txt);
  if(r.state==='pending'){
   const labels=[];
   for(const [side,y] of [['top',54],['bottom',178]]){
    const rows=parts.filter(m=>m.side===side),total=rows.length;
    const done=rows.filter(hasHeight).length;
    const title=face(side)+(rows[0].envelope?'最大凸出':'元件高度'),status='已填 '+done+' / '+total;
    labels.push(title+' '+status);text(32,y,title,ink,21,'start');text(568,y,status,done===total?blue:grey,20,'end');
    rect(32,y+24,536,15,'#d8e1e3');if(done)rect(32,y+24,536*done/total,15,blue);
    if(total<=32)for(let i=1;i<total;i++)rect(32+536*i/total-1.5,y+23,3,17,'#f3f3ee');
   }
   svg.setAttribute('aria-label',labels.join('，'));return;
  }
  if(!trial){
   const left='上限 '+fmt(r.max)+' mm',right='下限 '+fmt(r.min)+' mm',delta='相差 '+fmt(r.increase)+' mm';
   svg.setAttribute('aria-label',[left,right,delta].join('，'));
   text(152,45,'上盖要求',grey,18);text(448,45,'底壳要求',grey,18);
   text(152,81,left,ink,20);text(448,81,right,ink,20);
   rect(28,125,124,10,'#8db4bf');rect(448,125,124,10,'#8db4bf');rect(152,125,296,10,'#ecc6b8');
   for(const x of [152,448]){line(x,110,x,150,ink);line(x,173,x,193,red)}
   line(152,183,448,183,red);text(300,223,delta,red,23);return;
  }
  svg.setAttribute('aria-label','双面装配示意，内腔 '+fmt(r.lid)+' mm，试算支柱 '+fmt(trial.post)+' mm');
  const scale=183/Math.max(r.lid,trial.post+r.board+r.top.knownMax,r.bottom.knownMax+r.board+r.top.knownMax),base=226;
  const y=base-trial.post*scale,top=y-r.board*scale,t=top-r.top.knownMax*scale,b=y+r.bottom.knownMax*scale,roof=base-r.lid*scale;
  const pts=[roof,t,top,y,b,base];if(Math.min(...pts)<18||Math.max(...pts)>250||trial.post>2*r.lid){
   text(300,110,'试选支柱使元件超出外壳',red,20);text(300,152,'请按下方间隙调整试选高度。');return
  }
  rect(100,roof-12,400,12,'#d4dfe2',grey);rect(100,base,400,12,'#d4dfe2',grey);
  for(const x of [139,426])rect(x,y,35,base-y,'#c0cdd1',grey);
  rect(111,top,378,y-top,ink);line(112,top,488,top,'#c47b40');line(112,y,488,y,'#c47b40');
  for(const [item,from,to,a,bnd,check] of [[r.top,t,top,roof,t,trial.top],[r.bottom,y,b,b,base,trial.bottom]]){
   const c=check.worst<r.requiredGap?red:blue;
   if(to>from)rect(223,from,154,to-from,'#c0d1d6',ink);
   if(to-from>20)text(300,(from+to)/2,item.refs[0].slice(0,14),ink,16);
   rect(224,Math.min(a,bnd),152,Math.abs(a-bnd),check.nominal<0?'#ee997d':check.worst<r.requiredGap?'#f6d9cc':'#c7e4ea');
   line(390,a,404,a,c);line(397,a,397,bnd,c);line(390,bnd,404,bnd,c);
  }
  const dim=(x,a,b,label,val)=>{line(x,a,x,b);line(x-6,a,x+6,a);line(x-6,b,x+6,b);text(x>300?552:48,(a+b)/2-10,label,grey,14);text(x>300?552:48,(a+b)/2+11,fmt(val),ink,16)};
  dim(97,roof,base,'内腔',r.lid);dim(504,y,base,'支柱',trial.post);
  if(y-top>=19)text(300,(y+top)/2,'PCB　'+fmt(r.board),'white',14);
  text(300,roof-28,'上盖内侧',ink,15);text(300,258,'底壳内侧 · 基准 0',ink,15);
 }
 function hasHeight(m){if(m.height==null||m.height==='')return false;try{bridgeStack.parse(m.height,!!m.envelope);return !m.duplicate}catch{return false}}
 function refresh(){
  if(!source||panel.hidden)return;
  const missing=parts.filter(m=>m.duplicate||m.height==null||m.height===''),filled=parts.filter(hasHeight).length,useTol=tol.open;
  put('rangeLidSrc',origins.lid);put('rangeBoardSrc',origins.board);
  put('rangePartTitle','元件高度 · '+filled+' / '+parts.length+' 已填'+(missing.length?'，待补 '+missing.length:''));
  put('rangeMode',useTol?'已计公差':'未计公差');
  const fields=[!lid.value&&'内腔高度',!board.value&&'板厚',!margin.value&&'每面最小间隙',useTol&&deviations.some(x=>!x.value)&&'各项公差'].filter(Boolean);
  const dimensions={lid:lid.value,board:board.value,clearance:margin.value,candidate:post.value,
   tolerances:useTol?Object.fromEntries(deviations.map(x=>[x.dataset.rangeTol,x.value])):null};
  let r,message='';
  try{
   if(fields.length)throw Error('请填写'+fields.join('、')+'。');
   if(post.validity.badInput)throw Error('请核对试选高度。');
   r=postRange.evaluate({...dimensions,
    top:parts.filter(m=>m.side==='top'),bottom:parts.filter(m=>m.side==='bottom')});
   if(r.invalid.length)message=list(r.invalid.map(m=>m.ref))+' 的高度或公差无效，请核对。';
  }catch(e){
   message=e.message;r={state:'pending',unit:'mm',inputError:message,missing:missing.map(m=>({side:m.side,ref:m.id,duplicate:!!m.duplicate}))};
  }
  if(r.state==='pending')r.draft={...dimensions,parts:parts.map(m=>({...m})),missingFields:fields};
  if(missing.length)message+='待补高度 '+list(missing.map(m=>m.id))+'。';
  if(missing.some(m=>m.duplicate))message+='请先在 EDA 处理重复位号。';
  const ready=r.state==='feasible',blocked=r.state==='infeasible',trial=r.trial||r.balanced,valid=ready||blocked;
  panel.dataset.state=r.state;$('rangeGaps').hidden=!trial;$('rangeTrial').hidden=!valid&&!post.value&&!post.validity.badInput;
  slider.hidden=$('rangeEnds').hidden=!ready;slider.disabled=!ready||r.min===r.max;
  put('rangeLabel',valid?'可选支柱高度':'反求支柱高度');
  put('rangeValue',ready?(r.min===r.max?fmt(r.min):fmt(r.min)+' – '+fmt(r.max))+' mm':blocked?'没有可行高度':'待核对尺寸');
  if(ready){
   slider.min=r.min;slider.max=r.max;slider.value=trial.post;put('rangeLo',fmt(r.min));put('rangeHi',fmt(r.max));
   message=(r.trial?'试选 ':'区间中点 ')+fmt(trial.post)+' mm'+(trial.fits?'，两面均满足间隙要求。':'，超出可选范围。');
  }else if(blocked)message=(trial?'固定支柱 '+fmt(trial.post)+' mm 时，上盖 '+signed(trial.top.worst)+'，底壳 '+signed(trial.bottom.worst)+'。':'')+'允许调整支柱时，内腔至少需要 '+fmt(r.minLid)+' mm，当前还差 '+fmt(r.increase)+' mm。';
  if(valid&&origins.lid.includes('示例'))message+=' 内腔为示例值。';
  put('trialHint',ready?'留空使用区间中点':'可输入现有规格复核');post.placeholder=ready?fmt(r.balanced.post):'可选';
  for(const side of ['top','bottom'])if(trial){
   const id=side==='top'?'rangeTop':'rangeBottom';put(id+'Caption',(side==='top'?'上盖':'底壳')+(useTol?'最不利间隙':'名义间隙'));
   put(id+'Gap',signed(trial[side].worst));$(id+'Gap').dataset.warn=String(trial[side].worst<r.requiredGap);
  }
  const warn=blocked||!!trial&&!trial.fits;
  put('rangeNotice',message);$('rangeNotice').dataset.warn=String(warn);
  const limits=$('rangeLimits');limits.replaceChildren();
  if(valid){
   for(const s of ['下限受 '+list(r.bottom.refs)+' 限制（下凸 '+fmt(r.bottom.knownMax)+' mm）','上限受 '+list(r.top.refs)+' 限制（上凸 '+fmt(r.top.knownMax)+' mm）']){
    const span=document.createElement('span');span.textContent=s;limits.append(span);
   }
  }else limits.textContent=parts.some(m=>m.envelope)?'未读到元件的一面，请核对实物后填写最大凸出高度。确认没有凸出时填 0。':missing.length?'请按手册或实测补齐装后高度。高度从 PCB 对应表面量到元件最外端。':'核对尺寸后将自动更新支柱范围。';
  const rule='按 0.001 mm 步长计算。'+(ready?'上下限均可选。':blocked?'下限超过上限，需调整尺寸。':'')+'最小间隙为 0 时，每面仍保留 0.001 mm，排除接触。';
  put('rangeFormula',valid?`支柱下限 = 底面高度 + 底面偏差总和 + 留隙\n${fmt(r.bottom.knownMax)} + ${fmt(r.bottomLoss)} + ${fmt(r.requiredGap)} = ${fmt(r.min)} mm\n支柱上限 = 内腔 − 板厚 − 顶面高度 − 顶面偏差总和 − 留隙\n${fmt(r.lid)} − ${fmt(r.board)} − ${fmt(r.top.knownMax)} − ${fmt(r.topLoss)} − ${fmt(r.requiredGap)} = ${fmt(r.max)} mm\n${rule}`:rule);
  draw(r,trial);
  const detail=ready?`可选支柱 ${fmt(r.min)} 至 ${fmt(r.max)} mm。`+message+(trial?` 上盖 ${signed(trial.top.worst)}，底壳 ${signed(trial.bottom.worst)}。`:''):blocked?'没有可行高度。'+message:message+'暂不推荐高度。';
  output={...r,sources:{...origins},description:detail+(valid?(useTol?' 已计公差。':' 未计公差。'):'')};
  $('rangeSave').disabled=!valid;
  $('assembly').dispatchEvent(new Event('fb-stack-update'));
 }
 for(const el of [lid,board,margin,post,...deviations])el.oninput=()=>{
  if(el===post)origins.candidate=post.value?'手动输入':null;if(el===lid)origins.lid='手动输入';if(el===board)origins.board='手动输入';if(el===margin)origins.clearance='手动输入';refresh()
 };
 tol.ontoggle=refresh;slider.oninput=()=>{origins.candidate='滑块试选';post.value=slider.value;refresh()};$('rangeMiddle').onclick=()=>{origins.candidate=null;post.value='';refresh()};
 $('rangeReset').onclick=()=>open(source);
 return {open,clear,refresh,summary:()=>output};
})();
