'use strict';
// The PCB supplies a reference only. Mechanical envelopes always have an explicit source.
const portSource=(a,review)=>(a.mode==='trial'?'演示假设，未采用厂商或实测尺寸':review?'沿用图纸数据，当前板图尚未核对':'用户提供的条件，未独立测量')+'。基准为'+(a.source==='origin'?'顶面元件原点':'顶层焊盘中心外接框中点')+'。';
const portSide=a=>FBPorts.horizontal(a)?'X':'Y';
const movedWindow=(a,x,z)=>({...a,box:a.box.map((u,i)=>fbCaseCAD.round(u+(i<2?x:z)))});
const portKeys=Object.keys(FBPorts.spec);
let portRefs=[],usingTrial=false;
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
  if(!state.s.port||side!==state.s.port.side)throw Error('保留原窗口时不能换侧壁。');
  return {...a,box:[...state.s.port.box]};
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
  fbCaseCAD.write({...state.s,port:a,rules:{...state.s.rules,HAS_PORT:1}});
  btn.disabled=false;
  if(!keep){text('portPreview',`${a.mode==='trial'?'演示假设 · 非实测':'用户核对'}　新窗口 ${fmt(r-l,2)} × ${fmt(t-b,2)} mm　·　中心 ${portSide(a)} ${fmt((l+r)/2)}，Z ${fmt((b+t)/2)}`);$('portPreview').className=''}
 };
 try{draw(false)}catch(e){text('portPreview',e.message);$('portPreview').className='fail'}
 try{draw(true)}catch{}
}
function fillPort(a){
 for(const k of portKeys)$('port-'+k).value=a?.[k]??'';
 $('portU').value=$('portZ').value=0;
 if(a?.box){try{
  const v=FBPorts.axis(example.pcb,state.s,a),[l,r,b,t]=a.box;
  $('portU').value=fbCaseCAD.round((l+r)/2-v.u);$('portZ').value=fbCaseCAD.round((b+t)/2-v.z);
 }catch{}}
 $('portConfirm').checked=a?.mode==='user';usingTrial=a?.mode==='trial';previewPort();
}
function openPort(){
 if(!state)return;
 const a=state.s.port,ref=$('portRef');portRefs=FBPorts.anchors(example.pcb);
 ref.replaceChildren(...portRefs.map(q=>new Option(q.ref+' · '+(q.title||(q.source==='origin'?'元件原点':'焊盘基准')),q.ref)));
 if(a){
  if(!portRefs.some(q=>q.ref===a.ref&&q.source===a.source))ref.prepend(new Option('请重新选择基准',''));
  ref.value=portRefs.some(q=>q.ref===a.ref&&q.source===a.source)?a.ref:'';
 }
 $('portSide').value=a?.side||portRefs[0]?.side||'B';$('portMore').open=false;
 $('portRemove').hidden=$('portKeep').hidden=!a;
 text('portApply',a?'重算窗口并复核':'生成开孔并复核');
 fillPort(state.opts.reviewWindow?{...a,mode:'review'}:a||(example.id!=='import'?{...FBPorts.defaults,mode:'trial'}:null));
 $('portDialog').showModal();$('portDialog').scrollTop=0;
}
$('portDialog').oninput=e=>{
 if(e.target===$('portRef')){
  $('portSide').value=portRefs.find(o=>o.ref===e.target.value)?.side||'B';
  $('portU').value=$('portZ').value=0;
 }
 if(e.target!==$('portConfirm'))$('portConfirm').checked=false;
 previewPort();
};
$('portTrial').onclick=()=>fillPort({...FBPorts.defaults,mode:'trial'});
$('portCancel').onclick=()=>$('portDialog').close();$('portOpen').onclick=$('portEdit').onclick=openPort;
function changePort(a,confirmed=false){
 if(!state)return;
 if($('portDialog').open)$('portDialog').close();
 const keep=step<0?selected:null;
 leaveGuide();returnTo=null;example={...example,portOverride:a,reviewWindow:!!a&&!!example.reviewWindow&&!confirmed};view='solid';
 if(!a)model.reset();compute('port',keep);
}
for(const id of ['portApply','portKeep'])$(id).onclick=()=>{try{changePort(portParams(id==='portKeep'),true)}catch(e){text('portPreview',e.message)}};
$('portRemove').onclick=()=>changePort(null);
$('portAlign').onclick=()=>{
 const a=state.s.port,p=selected.r.port;
 if(p.anchor)changePort(movedWindow(a,p.du,p.dz));else openPort();
};
$('portOffset').onclick=()=>{
 const a=state.s.port,p=selected.r.port;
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
function renderPort(){
 const a=state.s.port,v=selected.r.port;
 $('changePCB').disabled=$('portOpen').disabled=false;
 $('changeBar').hidden=!example.change; text('changeNote',example.change?.summary||'');
 text('portOpen',a?'编辑接口开孔':example.id==='import'?'添加接口开孔':'试试接口开孔');
 $('portResult').hidden=!a;
 if(!a)return;
 text('portTitle',`${a.ref}　·　${FBPorts.sides[a.side]}　/　开孔侧视`);
 $('portChart').innerHTML=portSVG(a,v);
 $('portStatus').className=v.ok?'pass':'fail';text('portStatus',v.ok?'当前包络可通过窗口':v.issues.join('。'));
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
 const diff=[dir(v.du,portSide(a)),dir(v.dz,'Z')].filter(Boolean).join('，');
 text('portDiff',v.anchor?(diff?'接口轴心相对窗口偏向 '+diff+'。':'接口与窗口同心。')+`单边要求 ≥ ${a.gap} mm，位置偏差 ±${a.tol} mm，板厚偏差 ±${state.s.rules.PCB_TOL} mm。`:'请核对新版板图上的位号和基准类型。');
 const facts=[['横向最坏净距',v.along,v.along>=a.gap&&v.along>0],['竖向最坏净距',v.vertical,v.vertical>=a.gap&&v.vertical>0],['端面内缩',v.offset,true],['插入余量',v.reach,v.reach>=0],['最坏留边',v.land-a.tol,v.cut&&fbCaseCAD.round(v.land-a.tol)>=a.web]];
 $('portFacts').innerHTML=facts.map(([n,val,ok])=>`<div><small>${n}</small><b class="${ok?'':'fail'}">${fmt(val)}</b></div>`).join('');
 text('portOrigin',portSource(a,state.opts.reviewWindow)+` 单位 mm。净距为负表示相交。端面内缩为负表示伸出壳体。仅复核直插包络，未验证连接器实体与线缆。`);
}
// Freeze the exact selected DXF, including any solved supports, before reading a revision.
$('changePCB').onclick=()=>{
 if(!state)return;
 text('revisionHint',`固定当前「${selected.label}」图纸，替换 ${example.boardFile}。保存报告可留存旧结果。`);
 text('revisionError','');$('revisionDialog').showModal();
};
$('cancelChange').onclick=()=>$('revisionDialog').close();
$('revisionFile').onclick=()=>$('newPCB').click();$('revisionDir').onclick=()=>$('newDir').click();
async function revise(input){
 if(!input.files.length||!state)return;
 const stamp=revision,dialog=$('revisionDialog');
 $('revisionDir').disabled=$('revisionFile').disabled=true;
 try{
  const f=input.id==='newDir'?projectFolder(input):input.files[0];input.value='';text('revisionError','正在本机读入新板…');
  const e=await readPCB(f);if(stamp!==revision||!dialog.open)return;
  const src=selected.dxf,partial=!!state.opts.draft;
  const same=e.hash===example.hash&&(e.document?.number??1)===(example.document?.number??1);
  const reviewWindow=state.s.port?.mode==='user'&&(!same||!!state.opts.reviewWindow);
  const opts={...(reviewWindow?{reviewWindow}:{}),inset:0,net:state.opts.net,minWall:state.opts.minWall,ref:state.opts.ref,...(partial?{draft:true}:{})};
  const next=FBSolve.run(e.pcb,src,opts,DATA.cfg.strategies);
  const describe=board=>`${fmt(board.width,2)} × ${fmt(board.height,2)} × ${fmt(board.thickness,2)} mm`;
  const prev=selected.r.port,now=next.baseline.r.port;
  const change={before:example.boardFile,boardSHA256:example.hash,document:example.document||null,selected:selected.id,priorResults:selected.r,priorBoard:state.board,fixedWindow:state.s.port||null,initialResults:next.baseline.r};
  change.summary=`${same?'同一份输入复查':'换板复查'} · ${example.boardFile} → ${e.boardFile}　${describe(state.board)} → ${describe(next.board)}　安装孔 ${state.g.holes.length} → ${next.g.holes.length}。`;
  if(now?.anchor&&prev?.anchor)change.summary+=`换板时 ${now.ref} 相对原窗口偏移 ${portSide(next.s.port)} ${fmt(now.du)} / Z ${fmt(now.dz)} mm。请核对型号及朝向。`;
  const oldBoard=snapshot();
  dialog.close();openBoard({...e,id:'import',label:'换板复查',shellFile:`原方案 · ${selected.label}.dxf`,src,history:[],ref:opts.ref,change,partial,oldBoard,reviewWindow});
  $('minWall').value=opts.minWall;view=now?'solid':'plan';compute('revision');
 }catch(e){text('revisionError','未换板，原工程已保留。'+e.message)}finally{$('revisionDir').disabled=$('revisionFile').disabled=false}
}
$('newPCB').onchange=$('newDir').onchange=e=>revise(e.target);
$('goBack').onclick=()=>{
 if(!example?.oldBoard)return;
 returnTo=example.oldBoard;restore();$('toolbar').scrollIntoView({block:'start'});
};
