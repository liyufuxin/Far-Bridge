'use strict';
// The PCB supplies a reference only. Mechanical envelopes always have an explicit source.
const portSource=(a,review)=>(a.mode==='trial'?'演示假设，未采用厂商或实测尺寸':review?'沿用图纸数据，当前板图尚未核对':'用户提供的条件，未独立测量')+'。基准为'+(a.source==='origin'?'顶面元件原点':'顶层焊盘中心外接框中点')+'。';
const portSide=a=>FBPorts.horizontal(a)?'X':'Y';
const movedWindow=(a,x,z)=>({...a,box:a.box.map((u,i)=>fbCaseCAD.round(u+(i<2?x:z)))});
const portKeys=Object.keys(FBPorts.spec);
let portRefs=[],usingTrial=false,editing=null;
const portsNow=()=>fbCaseCAD.windows(state.s);
const activePort=()=>portsNow().find(a=>a.ref===state.activeRef)||state.s.port;
const portResult=ref=>FBPorts.items(selected.r.port).find(v=>v.ref===ref);
function pendingWindows(s,review){
 const refs=fbCaseCAD.windows(s).filter(a=>FBPorts.needsReview(a,review)).map(a=>a.ref);
 return refs.length?refs:false;
}
function nextWindows(a,old){
 const list=portsNow().flatMap(p=>p.ref===old?.ref?(a?[a]:[]):[p]);
 if(!old&&a)list.push(a);
 if(a&&old&&$('portDialog').open&&$('editShared').checked)return list.map(p=>({...p,seat:a.seat,wall:a.wall}));
 return list;
}
function focusPort(ref){
 state.activeRef=ref;example={...example,activeRef:ref};renderPort();
 if(view==='solid')model.front();
}
function sharedFields(){
 const lock=!$('sharedDimensions').hidden&&!$('editShared').checked;
 for(const key of ['seat','wall']){
  const field=$('port-'+key);field.disabled=lock;
  if(lock)field.value=state.s.port[key];
 }
}
for(const [i,k] of portKeys.entries()){
 const label=document.createElement('label'),field=document.createElement('input');
 label.className='field';label.textContent=FBPorts.spec[k][0];field.type='number';field.step='any';field.id='port-'+k;
 field.required=true;label.append(field);$(i<4?'portMain':'portExtra').append(label);
}
$('portSide').replaceChildren(...Object.entries(FBPorts.sides).map(([key,name])=>new Option(name,key)));
function portParams(keep=false){
 const q=portRefs.find(o=>o.ref===$('portRef').value),side=$('portSide').value;
 if(!q)throw Error('没有唯一的顶面基准。请核对位号，或选择带元件原点或成组焊盘的板图。');
 const a={ref:q.ref,source:q.source,side,mode:$('portConfirm').checked?'user':'trial'};
 for(const k of portKeys){
  a[k]=$('port-'+k).valueAsNumber;
  if(!Number.isFinite(a[k]))throw Error('请填写「'+FBPorts.spec[k][0]+'」。也可先用演示假设试算。');
 }
 if(!usingTrial&&a.mode==='trial')throw Error('请核对方向、基准、尺寸和高级参数，或明确选择演示假设。');
 const aligned=FBPorts.align(example.pcb,state.s,a);
 if(keep){
  if(!editing||side!==editing.side)throw Error('保留原窗口时不能换侧壁。');
  return {...a,box:[...editing.box]};
 }
 const d=[$('portU').valueAsNumber,$('portZ').valueAsNumber];
 if(!d.every(n=>Number.isFinite(n)&&Math.abs(n)<=200))throw Error('请填写 ±200 mm 范围内的开孔偏移。');
 return movedWindow(aligned,...d);
}
function previewPort(){
 const q=portRefs.find(o=>o.ref===$('portRef').value);
 text('portAnchor',q?`${q.ref} · ${q.source==='origin'?'元件原点':'焊盘中心外接框中点'} (${fmt(q.x)}, ${fmt(q.y)})　${q.title}　最近侧壁仅供参考，请确认插接方向。`:'');
 const draw=keep=>{
  const btn=$(keep?'portKeep':'portApply');btn.disabled=true;
  const a=portParams(keep),[l,r,b,t]=a.box;
  fbCaseCAD.write(FBPorts.apply({...state.s,rules:{...state.s.rules}},nextWindows(a,editing)));
  btn.disabled=false;
  if(!keep){text('portPreview',`${a.mode==='trial'?'演示假设 · 非实测':'用户核对'}　新窗口 ${fmt(r-l,2)} × ${fmt(t-b,2)} mm　·　中心 ${portSide(a)} ${fmt((l+r)/2)}，Z ${fmt((b+t)/2)}`);$('portPreview').className=''}
 };
 try{draw(false)}catch(e){text('portPreview',e.message);$('portPreview').className='fail'}
 try{draw(true)}catch{}
}
function fillPort(a,review=false){
 for(const k of portKeys)$('port-'+k).value=a?.[k]??'';
 $('portU').value=$('portZ').value=0;
 // A reviewed drawing can be from a different board. Keep its rectangle
 // only through the explicit Keep action. Recalculate starts at the new axis.
 $('portReview').hidden=!review;
 if(review){
  const [l,r,b,t]=a.box;
  text('portReview',`原孔中心 ${portSide(a)} ${fmt((l+r)/2)}，Z ${fmt((b+t)/2)} mm。「只复核原窗口」保持图纸原位和尺寸。「重算窗口」默认按当前板图轴心重新开孔。`);
 }
 if(a?.box&&!review){try{
  const v=FBPorts.axis(example.pcb,state.s,a),[l,r,b,t]=a.box;
  $('portU').value=fbCaseCAD.round((l+r)/2-v.u);$('portZ').value=fbCaseCAD.round((b+t)/2-v.z);
 }catch{}}
 $('portConfirm').checked=!review&&a?.mode==='user';usingTrial=a?.mode==='trial';sharedFields();previewPort();
}
function openPort(add=false){
 if(!state)return;
 const a=editing=add?null:activePort(),ref=$('portRef'),others=portsNow().filter(p=>p!==a);
 const taken=new Set(others.map(p=>p.ref.toUpperCase()));
 portRefs=FBPorts.anchors(example.pcb).filter(p=>!taken.has(p.ref.toUpperCase()));
 $('sharedDimensions').hidden=!others.length;$('editShared').checked=false;$('editShared').disabled=!a;
 text('portHead',a?`编辑 ${a.ref} 的侧壁开孔`:'添加侧壁开孔');
 ref.replaceChildren(...portRefs.map(q=>new Option(q.ref+' · '+(q.title||(q.source==='origin'?'元件原点':'焊盘基准')),q.ref)));
 if(a){
  if(!portRefs.some(q=>q.ref===a.ref&&q.source===a.source))ref.prepend(new Option('请重新选择基准',''));
  ref.value=portRefs.some(q=>q.ref===a.ref&&q.source===a.source)?a.ref:'';
 }
 $('portSide').value=a?.side||portRefs[0]?.side||'B';$('portMore').open=false;
 $('portRemove').hidden=$('portKeep').hidden=!a;
 text('portApply',a?'重算窗口并复核':'生成开孔并复核');
 fillPort(a||(example.id!=='import'?{...FBPorts.defaults,mode:'trial'}:null),a&&FBPorts.needsReview(a,state.opts.reviewWindow));
 $('portDialog').showModal();$('portDialog').scrollTop=0;
}
$('portDialog').oninput=e=>{
 if(e.target===$('portRef')){
  $('portSide').value=portRefs.find(o=>o.ref===e.target.value)?.side||'B';
  $('portU').value=$('portZ').value=0;
 }
 if(e.target===$('editShared'))sharedFields();
 if(e.target!==$('portConfirm'))$('portConfirm').checked=false;
 previewPort();
};
$('portTrial').onclick=()=>fillPort({...FBPorts.defaults,mode:'trial'});
$('portCancel').onclick=()=>$('portDialog').close();$('portOpen').onclick=$('portEdit').onclick=()=>openPort();
$('portAdd').onclick=()=>openPort(true);
function changePort(a,confirmed=false){
 if(!state)return;
 const dialog=$('portDialog'),old=dialog.open?editing:activePort();
 const list=nextWindows(a,old),sharedChanged=a&&old&&(a.seat!==old.seat||a.wall!==old.wall);
 const review=list.filter(p=>p.mode==='user'&&!(confirmed&&p.ref===a?.ref)&&(sharedChanged||FBPorts.needsReview(p,state.opts.reviewWindow))).map(p=>p.ref);
 if(dialog.open)dialog.close();$('editShared').checked=false;
 const keep=step<0?selected:null;
 leaveGuide();returnTo=null;example={...example,activeRef:a?.ref||list[0]?.ref,portOverride:list.length?list:null,reviewWindow:review.length?review:false};view='solid';
 if(!list.length)model.reset();compute('port',keep);
}
for(const id of ['portApply','portKeep'])$(id).onclick=()=>{try{changePort(portParams(id==='portKeep'),true)}catch(e){text('portPreview',e.message)}};
$('portRemove').onclick=()=>changePort(null);
$('portAlign').onclick=()=>{
 const a=activePort(),p=portResult(a.ref);
 if(p.anchor)changePort(movedWindow(a,p.du,p.dz));else openPort();
};
$('portOffset').onclick=()=>{
 const a=activePort(),p=portResult(a.ref);
 if(p.anchor)changePort(movedWindow(a,p.du+2,p.dz));
};
// Local coordinates increase along +X or +Y even when viewed from the rear.
function portSVG(a,v){
 const [l,r,b,t]=a.box,{u,z}=v.anchor||{u:(l+r)/2,z:(b+t)/2};
 const x=u-a.w/2,y=z-a.h/2,w=a.w,h=a.h,min=Math.min(l,x),max=Math.max(r,x+w),low=Math.min(b,y),high=Math.max(t,y+h);
 const scale=Math.min(340/(max-min),126/(high-low)),X=q=>+(218+(q-(max+min)/2)*scale).toFixed(3),Y=q=>+(103-(q-(high+low)/2)*scale).toFixed(3);
 const rect=(x,y,w,h,attr)=>`<rect x="${X(x)}" y="${Y(y+h)}" width="${w*scale}" height="${h*scale}" ${attr}/>`;
 const window=rect(l,b,r-l,t-b,'fill="white" stroke="#456d8b" stroke-width="1.5"');
 const label=(x,y,s,c='#415a71')=>`<text x="${x}" y="${y}" fill="${c}" font-size="13" text-anchor="middle">${s}</text>`;
 const shape=v.anchor?rect(x,y,w,h,'fill="#c5e3f9" stroke="#1566a8" stroke-width="1.5"')+rect(x,y,w,h,'mask="url(#portMask)" fill="#ed935f"')+`<path d="M22 ${Y(z)}H414 M${X(u)} 30V175" stroke="#2978b2" stroke-dasharray="6 4"/><circle cx="${X(u)}" cy="${Y(z)}" r="3.3" fill="#165f9b"/>`:'';
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 436 216" role="img" aria-label="孔口与插头的名义位置，橙色代表名义干涉"><defs><mask id="portMask" maskUnits="userSpaceOnUse" x="0" y="0" width="436" height="216"><rect width="436" height="216" fill="white"/>${rect(l,b,r-l,t-b,'fill="black"')}</mask></defs><rect x="8" y="28" width="420" height="151" rx="5" fill="#dce5ed"/>${window}${shape}${label(218,18,`窗口 ${fmt(r-l,2)} × ${fmt(t-b,2)} mm　·　+${portSide(a)} →　+Z ↑`)}${label(218,203,v.anchor?`蓝色为插头包络　·　橙色为名义干涉`:'基准缺失，仅显示窗口')}</svg>`;
}
// Compare physical features separately from edited tolerances and review flags.
function revisionDiff(plan){
 const c=example.change,old=c.fixedWindows,now=portsNow(),geometry=[],parameters=[],unchanged=[];
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(const ref of new Set([...old,...now].map(p=>p.ref))){
  const a=old.find(v=>v.ref===ref),b=now.find(v=>v.ref===ref);
  if(!a||!b)geometry.push(ref+(a?' 已移除':' 已新增'));
  else{
   if(a.side!==b.side||!eq(a.box,b.box))geometry.push(ref+' 改孔');else unchanged.push(ref);
   if(fbCaseCAD.portTag(a)!==fbCaseCAD.portTag(b))parameters.push(ref);
  }
 }
 if(old.length&&now.length&&(old[0].seat!==now[0].seat||old[0].wall!==now[0].wall))geometry.push('壳体高度条件改变');
 if(state.opts.inset)geometry.push('内腔内移');
 if(!eq(plan.proposal,c.initialProposal))geometry.push('内圆角、支撑或限位有调整');
 const verdict=results=>Object.values(results).some(x=>x.ok===false)?'未通过':Object.values(results).some(x=>x.ok!==true)?'待核':'通过';
 const original=verdict(c.initialResults),current=verdict(plan.r);
 const description=[geometry.join('、')||'图纸几何未改',unchanged.length?unchanged.join('、')+' 孔位尺寸保留':'',parameters.length?parameters.join('、')+' 条件有变':''].filter(Boolean).join('，');
 return {geometry,unchanged,parameters,original,current,summary:`换板时原壳${original}　→　当前方案${current}${example.review&&current==='通过'?'局部装配检查':''}。${description}。`};
}
function renderPort(){
 const a=activePort(),v=a&&portResult(a.ref);
 $('changePCB').disabled=!!(example.review&&!example.judged&&state.opts.reviewWindow);$('portOpen').disabled=false;
 const diff=example.change?revisionDiff(selected):null;
 $('changeBar').hidden=!diff;text('changeNote',(example.change?.summary||'')+(diff?.summary||''));
 text('caseDiff',diff?.summary||'');
 if(diff){
  const moves=example.change.moves.filter(m=>m.unknown||m.delta||m.z||m.depth);
  const changed=moves.slice(0,2).map(m=>m.unknown?m.ref+' 待核':m.ref+' 位置改变');
  const summary=changed.length?changed.join('、')+(moves.length>2?' 等 '+moves.length+' 处':''):'查看图纸变化';
  text('changeShort',`换板记录　·　${summary}`);
 }
 text('portOpen',a?'编辑接口开孔':example.id==='import'?'添加接口开孔':'试试接口开孔');
 $('portResult').hidden=!a;
 if(!a)return;
 state.activeRef=a.ref;
 const all=FBPorts.items(selected.r.port);
 $('portTabs').replaceChildren(...all.map(z=>{
  const b=document.createElement('button');b.dataset.window=z.ref;b.setAttribute('aria-pressed',z===v);
  b.textContent=`${z.ref} · ${z.ok===false?'风险':z.ok===null?'待核':'通过'}`;b.className=z.ok?'':'attention';
  b.onclick=()=>focusPort(z.ref);return b;
 }));
 $('portAdd').disabled=all.length>=fbCaseCAD.maxPorts;
 text('portAdd',$('portAdd').disabled?`已达 ${fbCaseCAD.maxPorts} 处上限`:'＋ 添加接口');
 renderWeb(a);renderTwin();
 text('portTitle',`${a.ref}　·　${FBPorts.sides[a.side]}　/　开孔侧视`);
 $('portChart').innerHTML=portSVG(a,v);
 const local=v.issues.filter(msg=>!selected.r.port.pairs?.some(pair=>msg.startsWith(pair.refs.join(' / ')+' · ')));
 const shared=v.issues.length>local.length;
 $('portStatus').className=v.ok?'pass':'fail';text('portStatus',v.ok?'直插空间满足要求':local.length?local.join('。'):shared?'单孔尺寸满足，孔间隔墙不足':'开孔待核');
 text('portBasis',`${a.mode==='trial'?'演示假设':v.pending?'尺寸待核':'用户尺寸'} · mm`);
 const hint=[];
 if(v.anchor){
  const w=fbCaseCAD.round(a.w+2*(a.gap+a.tol)),h=fbCaseCAD.round(a.h+2*(a.gap+a.tol+state.s.rules.PCB_TOL));
  const [l,r,b,t]=a.box;
  if(fbCaseCAD.round(r-l)<w||fbCaseCAD.round(t-b)<h)hint.push(`即便对齐也需至少 ${fmt(w)} × ${fmt(h)} mm，请核对尺寸并重算窗口`);
  else if(v.along<a.gap||v.vertical<a.gap)hint.push('现有窗口够大，可先试「重新对齐开孔」');
  if(v.reach<0)hint.push(`插入深度还差 ${fmt(-v.reach)} mm，请检查插口端面与侧壁间距`);
 }
 text('portHelp',hint.join('。'));
 $('portOffset').disabled=!v.anchor;text('portAlign',v.anchor?'重新对齐开孔':'重新选择基准');
 const dir=(n,k)=>Math.abs(n)<1e-7?'':(n>0?'+':'−')+k+' '+fmt(Math.abs(n))+' mm';
 const offsetText=[dir(v.du,portSide(a)),dir(v.dz,'Z')].filter(Boolean).join('，');
 text('portDiff',v.anchor?(offsetText?'接口轴心偏向 '+offsetText:'接口与窗口同心'):'请核对位号和基准类型。');
 const facts=[['横向最坏净距',v.along,v.along>=a.gap&&v.along>0],['竖向最坏净距',v.vertical,v.vertical>=a.gap&&v.vertical>0],['端面内缩',v.offset,true],['插入余量',v.reach,v.reach>=0],['最坏留边',v.land-a.tol,v.cut&&fbCaseCAD.round(v.land-a.tol)>=a.web]];
 const notes=[`窗口与插头侧边之间的最小间隙，已扣除偏移和位置偏差。要求至少 ${a.gap} mm。负值表示相交。`,`上下方向的最小间隙，另扣除板厚偏差 ±${state.s.rules.PCB_TOL} mm。要求至少 ${a.gap} mm。`,`从外壁到插口端面的距离。负值表示插口伸出外壳。`,`允许内缩 ${a.depth} mm，减去最坏情况下的实际内缩。负值表示可能插不到底。`,`开孔到侧壁直边范围边缘的最小距离，已扣除位置偏差。要求至少 ${a.web} mm。`];
 $('portFacts').replaceChildren(...facts.map(([n,val,ok],i)=>{
  const cell=document.createElement('div'),num=document.createElement('b');num.className=ok?'':'fail';num.textContent=fmt(val);
  cell.append(FBHints.make(n,notes[i],n),num);return cell;
 }));
 text('portOrigin',portSource(a,v.pending)+`单边要求 ≥ ${a.gap} mm，位置偏差 ±${a.tol} mm，板厚偏差 ±${state.s.rules.PCB_TOL} mm。仅检查直插包络，未验证连接器实体与线缆。`);
}
// Freeze the exact selected DXF, including any solved supports, before reading a revision.
$('changePCB').onclick=()=>{
 if(!state)return;
 text('revisionHint',`固定当前「${selected.label}」图纸，替换 ${example.boardFile}。保存报告可留存旧结果。`);
 const t=example.review?.target;$('revisionGoal').hidden=!t;
 if(t)text('revisionGoal',`仍按 ${example.review.name} 核对。移动 ${t.move}，保留 ${t.hold}，轴距至少 ${t.goal} mm。`);
 text('revisionError','');$('revisionDialog').showModal();
};
$('cancelChange').onclick=()=>$('revisionDialog').close();
$('revisionFile').onclick=()=>$('newPCB').click();$('revisionDir').onclick=()=>$('newDir').click();
async function revise(input,twin){
 if(!input.files.length||!state||$('changePCB').disabled)return;
 const stamp=revision,dialog=$('revisionDialog');
 $('revisionDir').disabled=$('revisionFile').disabled=true;
 try{
  const f=input.id==='newDir'?projectFolder(input):input.files[0];input.value='';text('revisionError','正在本机读入新板…');
  const e=await readPCB(f);if(stamp!==revision||!dialog.open)return;
  const src=selected.dxf,partial=!!state.opts.draft;
  const same=FBReview.matches(FBReview.identity(example),e);
  const reviewWindow=pendingWindows(state.s,same?state.opts.reviewWindow:true);
  const opts={...(reviewWindow?{reviewWindow}:{}),inset:0,net:state.opts.net,minWall:state.opts.minWall,ref:state.opts.ref,...(partial?{draft:true}:{})};
  const review=example.review||(twin>=2?FBReview.begin(example,state,selected,'J1','J3'):null);
  const judged=review?FBReview.compare(review,e.pcb):null;
  const next=FBSolve.run(e.pcb,src,opts,DATA.cfg.strategies);
  const describe=board=>`${fmt(board.width,2)} × ${fmt(board.height,2)} × ${fmt(board.thickness,2)} mm`;
  const prev=selected.r.port,now=next.baseline.r.port;
  const change={before:example.boardFile,boardSHA256:example.hash,document:example.document||null,selected:selected.id,priorResults:selected.r,priorBoard:state.board,fixedWindow:state.s.extraPorts?null:state.s.port||null,fixedWindows:portsNow(),initialProposal:next.baseline.proposal,initialResults:next.baseline.r};
  change.summary=`${same?'同一份输入复查':'换板复查'} · ${example.boardFile} → ${e.boardFile}　${describe(state.board)} → ${describe(next.board)}　安装孔 ${state.g.holes.length} → ${next.g.holes.length}。`;
  change.moves=FBPorts.items(now).map(v=>{
   const w=FBPorts.items(prev).find(a=>a.ref===v.ref);
   return v.anchor&&w?.anchor?{ref:v.ref,axis:portSide(v),delta:fbCaseCAD.round(v.du-w.du),z:fbCaseCAD.round(v.dz-w.dz),depth:fbCaseCAD.round(v.offset-w.offset)}:{ref:v.ref,unknown:true};
  });
  if(change.moves.length){
   const moves=change.moves.map(a=>a.unknown?`${a.ref} 基准待核`:a.delta||a.z||a.depth?`${a.ref} 移动 ${a.axis} ${fmt(a.delta)} / Z ${fmt(a.z)} mm${a.depth?'，内缩变化 '+fmt(a.depth)+' mm':''}`:`${a.ref} 原位`);
   change.summary+='换板时 '+moves.join('，')+'。请核对型号及朝向。';
  }
  const oldBoard=snapshot();
  dialog.close();openBoard({...e,twin,review,judged,activeRef:state.activeRef,id:'import',label:'换板复查',shellFile:`原方案 · ${selected.label}.dxf`,src,history:[],ref:opts.ref,change,partial,oldBoard,reviewWindow});
  $('minWall').value=opts.minWall;view=now?'solid':'plan';compute('revision');
 }catch(e){text('revisionError','未换板，原工程已保留。'+e.message)}finally{$('revisionDir').disabled=$('revisionFile').disabled=false}
}
$('newPCB').onchange=$('newDir').onchange=e=>revise(e.target);
$('goBack').onclick=()=>{
 if(!example?.oldBoard)return;
 returnTo=example.oldBoard;restore();$('toolbar').scrollIntoView({block:'start'});
};
// Magnified side view of the limiting pair. Draw actual box coordinates, not
// toleranced edges. The short segment is the nearest nominal separation.
function webSVG(pair,a,b){
 const [l,r,m,t]=a.box,[L,R,M,T]=b.box,x0=Math.min(l,L),x1=Math.max(r,R),y0=Math.min(m,M),y1=Math.max(t,T);
 const scale=Math.min(375/(x1-x0),74/(y1-y0)),X=x=>218+scale*(x-(x0+x1)/2),Y=z=>68-scale*(z-(y0+y1)/2);
 const color=pair.ok?'#097565':'#b74720';
 const rect=(q,active)=>{
  const [x,u,y,v]=q.box;
  return `<rect x="${X(x)}" y="${Y(v)}" width="${(u-x)*scale}" height="${(v-y)*scale}" fill="${active?'#eaf5ff':'white'}" fill-opacity=".9" stroke="${active?'#196aa7':'#637d93'}" stroke-width="1.5"/>`;
 };
 const closest=(l,r,L,R)=>r<L?[r,L]:R<l?[l,R]:Array(2).fill((Math.max(l,L)+Math.min(r,R))/2);
 const [x,u]=closest(l,r,L,R).map(X),[y,v]=closest(m,t,M,T).map(Y),center=(x+u)/2;
 const k=Math.min(343,Math.max(92,center));
 const label=(x,z,s,c)=>`<text x="${x}" y="${z}" text-anchor="middle" font-size="13" fill="${c}">${esc(s)}</text>`;
 return `<svg viewBox="0 0 436 141" role="img" aria-label="${a.ref} 和 ${b.ref} 开孔的名义间隔"><rect x="8" y="22" width="420" height="92" rx="5" fill="#dce5ed"/>${rect(b,false)}${rect(a,true)}<path d="M${k} 18L${center} ${(y+v)/2}" stroke="${color}" stroke-dasharray="3 3"/><path d="M${x} ${y}L${u} ${v}" stroke="${color}" stroke-width="4" stroke-linecap="round"/>${label(k,14,`名义间隔 ${fmt(pair.nominal)} mm`,color)}${label(218,134,`蓝框 ${a.ref}　·　灰框 ${b.ref}　·　+${portSide(a)} →`,'#415a71')}</svg>`;
}
function renderWeb(a){
 const pairs=(selected.r.port.pairs||[]).filter(p=>p.refs.includes(a.ref)).sort((x,y)=>(x.worst-x.goal)-(y.worst-y.goal));
 const panel=$('webPanel');panel.hidden=!pairs.length;if(!pairs.length)return;
 const show=pair=>{
  const b=portsNow().find(p=>p.ref!==a.ref&&pair.refs.includes(p.ref));
  $('webChart').innerHTML=webSVG(pair,a,b);
  text('webTitle',`${a.ref} 与 ${b.ref}　·　最坏隔墙 ${fmt(pair.worst)} mm　${pair.ok?'满足要求':`还差 ${fmt(pair.shortfall)} mm`}`);
  $('webTitle').className=pair.ok?'pass':'fail';
  text('webDetail',`两孔位置偏差分别为 ±${a.tol} 和 ±${b.tol} mm。沿边与竖向分别扣除 ${fmt(pair.tol)} mm 后取最短距离，要求 ≥ ${fmt(pair.goal)} mm。`);
  const lock=example.review;
  let advice='';
  $('pcbBrief').hidden=true;$('pcbBrief').open=false;$('pcbTask').value='';text('copyStatus','');
  if(!pair.ok){
   const requested=FBReview.request(portsNow(),selected.r.port,a.ref,b.ref);
   if(lock&&(example.judged||lock.target.move!==a.ref||lock.target.hold!==b.ref||selected.dxf!==lock.record.caseDXF)){
    advice=`已锁定移动 ${lock.target.move}、保留 ${lock.target.hold}。请按上方原要求复查。`;
   }else if(requested){
    const {pitch,goal}=requested;
    $('reviewStart').hidden=!!example.review;
    $('reviewStart').onclick=()=>holdReview(a.ref,b.ref);
    const assumptions=[a,b].some(q=>q.mode==='trial')?'本次为演示假设，不能用于生产。':'下列数据由使用者提供，未做实物验证。';
    const axis=requested.axis,dir=requested.sign<0?'−':'+';
    const detail=[a,b].map(q=>`${q.ref} 开孔宽 ${fbCaseCAD.round(q.box[1]-q.box[0])} mm，位置偏差 ±${q.tol} mm，沿边修正 ${q.shift} mm，基准为${q.source==='origin'?'元件原点':'顶层焊盘中心外接框中点'}`).join('。');
    $('pcbBrief').hidden=false;
    $('pcbTask').value=[`请先在 PCB 副本评估 ${a.ref} 与 ${b.ref} 的间距，保留原工程。${assumptions}`,
     `两接口朝${FBPorts.sides[a.side]}，沿 +${axis} 量轴距。${detail}。`,
     `两孔已对齐接口，最坏隔墙 ${pair.worst} mm，要求至少 ${pair.goal} mm。保持原开孔尺寸、公差和高度，只沿指定方向调整目标孔。轴距从 ${fbCaseCAD.round(pitch)} mm 增至至少 ${goal} mm。`,
     `先评估保持 ${b.ref} 原位、将 ${a.ref} 整个封装沿 ${dir}${axis} 移动至少 ${fbCaseCAD.round(goal-pitch)} mm 的可行性。保持板框、槽孔、安装孔、板厚、其他接口与网络关系不变，不得只挪焊盘。`,
     '核对封装朝向、周围器件、布线与铜皮，无法确认时列出缺失信息。先给出方案等我确认。改版后重新运行 EDA 设计规则检查，并用新版 PCB 回到 Far Bridge 对齐开孔、复查整套条件。'].join('\n');
    advice=`保持孔宽和高度，将轴距从 ${fmt(pitch)} mm 增至至少 ${fmt(goal)} mm。`;
   }else advice='请核对两孔位置与尺寸。先检查插接轴心，再复核隔墙。';
  }
  text('webAdvice',advice);
  $('webOthers').replaceChildren(...(pairs.length<2?[]:pairs.map(p=>{
   const button=document.createElement('button');button.setAttribute('aria-pressed',pair===p);button.textContent=`与 ${p.refs.find(r=>r!==a.ref)} · ${fmt(p.worst)} mm${p.ok?'':' 未过'}`;button.onclick=()=>show(p);return button;
  })));
 };
 show(pairs[0]);
}
$('copyPCB').onclick=async()=>{
 const field=$('pcbTask'),ticket=revision;
 try{await navigator.clipboard.writeText(field.value);if(ticket===revision)text('copyStatus','已复制，请粘贴到画板对话中。')}
 catch{if(ticket===revision){field.focus();field.select();text('copyStatus','已选中文字，请按 Ctrl+C。')}}
};
// Feed the embedded test boards through the regular parser and revision path.
const twinFile=i=>new File([DATA.twin.cards[i].data],DATA.twin.cards[i].boardFile);
$('twinDemo').onclick=async()=>{
 const stamp=revision;
 try{
  const e=await readPCB(twinFile(0));if(stamp!==revision)return;
  openBoard({...e,twin:0,id:'import',label:'双接口机械测试',shellFile:'双接口-A.dxf',src:DATA.twin.src,ref:'RV1',history:[]});
  $('minWall').value=1;view='solid';compute('port');
 }catch(e){alertUser(e)}
};
function renderTwin(){
 const i=example.twin,btn=$('twinNext');$('twinBar').hidden=i==null;if(i==null)return;
 const j=portResult('J1'),other=portResult('J3'),pair=selected.r.port.pairs?.find(p=>p.refs.includes('J1')&&p.refs.includes('J3'));
 const advance=n=>{
  $('changePCB').click();revise({files:[twinFile(n)]},n);
 };
 const action=(name,fn)=>{text('twinNext',name);btn.hidden=false;btn.onclick=fn};
 const tip=t=>text('twinTip',`模拟 ${'ABCD'[i]} 版　·　禁止生产　　${t}`);
 const wrong=$('twinWrong');wrong.hidden=btn.hidden=true;
 const reset=()=>tip('已修改测试条件，可点顶部「双接口改版」重新开始。');
 if(!j||!other||!pair||!j.anchor||!other.anchor||portsNow().length!==2)return reset();
 if((i===1||i===3)&&selected.r.port.items.some(q=>q.mode!=='trial'||q.pending))return reset();
 if(i===3&&(other.du||other.dz)){
  tip('J3 右移了 0.2 mm。对齐开孔再复查。');
  action('对齐 J3 看结果',()=>{focusPort('J3');$('portAlign').click()});return;
 }
 if(other.du||other.dz)return reset();
 if(!i){tip('保持原壳，试试把 J1 右移 2 mm。');action('换到 B 版 →',()=>advance(1))}
 else if(j.du||j.dz){
  tip('对齐 J1，检查两孔之间的隔墙。');
  action('只对齐 J1',()=>{focusPort('J1');$('portAlign').click()});
 }else if(i===1&&!pair.ok){
  const target=example.review?.target;
  if(!target&&!FBReview.request(portsNow(),selected.r.port,'J1','J3'))return reset();
  const reverse=target?.move==='J3';
  tip(reverse?'已锁定移动 J3、保留 J1。C 版移动 J1，D 版移动 J3。':!target&&activePort().ref==='J3'?'示例默认移动 J1、保留 J3。如需移动 J3，请先锁定下方改版要求。':'移动 J1，保留 J3。比较两种改法。');
  wrong.hidden=false;text('twinWrong',reverse?'换到 D 版':'试试移错接口');wrong.onclick=()=>advance(3);
  action('换到 C 版 →',()=>advance(2));
 }else if(i>=2&&selected.pass){
  tip(example.review?(reviewBlocked()?'请对照上方的接口位移。':'可保存报告或试另一种改法。'):'当前局部装配通过，未启用改版要求对照。');
  action('返回 B 版对照',()=>{returnTo=example.oldBoard;restore();$('portResult').scrollIntoView({block:'start'})});
 }else tip('请查看下方未满足的条件。');
}
