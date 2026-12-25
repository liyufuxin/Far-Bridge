'use strict';
// Only compare a returned board to the explicitly chosen source. The previous
// revision remains available separately for the shell-to-shell comparison.
const reviewNow=()=>example?.review&&selected?FBReview.assess(example.review,example.judged||null,state,selected):null;
const reviewBlocked=()=>!!example?.review&&!reviewNow()?.accepted;
function reviewRecord(){
 const r=reviewNow();if(!r)return null;
 const {name,record:{source,conditions}}=example.review;
 return {...r,before:name,source,conditions,originalWindows:example.review.ports,after:example.judged?example.hash:null};
}
function reviewSummary(r){
 if(!r.board)return '已记录改版要求，等待新版 PCB';
 const b=r.board,other=b.checks.find(x=>!x.move&&x.pos===false);
 if(r.accepted)return '已读 PCB 改动和局部装配均符合要求';
 if(other&&b.pitchOK)return `轴距达标，但移动了应保留的 ${other.ref}`;
 if(!b.profileOK)return '板框、孔槽或板厚有变化';
 if(b.ok===null)return '缺少可核对的接口数据';
 if(!b.ok)return '板图改动不符合原要求';
 if(!r.aligned)return `板图位移符合要求，还需对齐 ${r.target.move} 开孔`;
 return r.issues.length?'板图位移符合要求，底壳条件待核':'板图位移符合要求，装配仍需处理';
}
function renderReview(){
 const r=reviewNow(),root=$('reviewPanel');root.hidden=!r;if(!r)return;
 const {target:t,board:b}=r,dir=(t.sign<0?'−':'+')+t.axis;
 const value=n=>n==null?'待核':Math.abs(n)<1e-8?'原位':(n>0?'+':'−')+fmt(Math.abs(n))+' mm';
 const mark=v=>v==null?'':v?'pass':'fail',move=`${t.move} 沿 ${dir} 至少 ${t.minimum} mm`;
 text('reviewName',reviewSummary(r));$('reviewName').className=b?mark(r.accepted):'';
 text('reviewSource',`${t.trial?'演示假设 · ':''}基准 ${example.review.name}　·　${move}，${t.hold} 保持原位。`);
 $('reviewStats').hidden=$('reviewDetail').hidden=!b;
 $('reviewSwap').hidden=!!b;$('reviewSave').disabled=!b&&!!state.opts.reviewWindow;
 const todo=FBPorts.items(selected.r.port).find(q=>q.pending);
 const locate=todo?.ref||((!b||!r.aligned&&b.ok)&&portResult(t.move)?.anchor?t.move:null);
 const action=$('reviewAction');action.hidden=!locate||example.twin!=null;
 if(!action.hidden){
  text('reviewAction',todo?`核对 ${locate} 尺寸`:`查看 ${locate} 开孔`);
  action.onclick=()=>{focusPort(locate);if(todo)openPort();else $('portResult').scrollIntoView({block:'start'})};
 }
 $('reviewSwap').disabled=!!state.opts.reviewWindow;
 text('reviewMessage','');
 if(!b){
  text('reviewHelp',state.opts.reviewWindow?'请先在下方逐个核对原板接口尺寸。':'可先保存任务。下次打开「检查我的工程」，同时选择改版前的 PCB 和任务 JSON。');return;
 }
 const cell=(label,actual,ok)=>`<div><small>${esc(label)}</small><b class="${mark(ok)}">${esc(actual)}</b></div>`;
 $('reviewStats').innerHTML=[t.move,t.hold].map(ref=>{
  const v=b.checks.find(x=>x.ref===ref);
  const delta=v.across?`${value(v.travel)} · ${t.axis==='X'?'Y':'X'} ${value(v.across)}`:value(v.travel);
  return cell(`${ref} 实际位移 · ${t.axis}`,delta,v.pos);
 }).join('')+cell('轴距 ≥ '+fmt(t.goal)+' mm',b.pitch==null?'待核':fmt(b.pitch)+' mm',b.pitchOK)+
 cell('板图改动',b.ok==null?'待核':b.ok?'符合':'不符合',b.ok)+cell('当前局部装配',r.mechanicalPass?'通过':'未通过',r.mechanicalPass);
 const changed=Object.entries({outline:'板框',slots:'槽孔',holes:'安装孔',thickness:'板厚'}).filter(([k])=>!b.profile[k]).map(([,v])=>v);
 text('reviewProfile',`${changed.length?changed.join('、')+' 有变化':'板框、槽孔、圆形安装孔和板厚未变'}。当前读取 ${b.profile.holeCount} 个安装孔、${b.profile.slotCount} 处镂空。坐标按板框外接矩形左下角对齐。`);
 $('reviewChecks').innerHTML=b.checks.map(v=>{
  const delta=v.dx==null?'基准待核':`X ${value(v.dx)}　Y ${value(v.dy)}`;
  const nets=v.unassigned===v.pads?'两版均无网络标记':v.unassigned?`网络标记一致，${v.unassigned} 个为空`:'网络标记一致';
  const pads=v.shape===true?`${v.pads} 个焊盘的相对位置、尺寸一致，${nets}`:v.shape===false?'焊盘组不一致':'焊盘组待核';
  return `<div><b>${esc(v.ref)}</b><span>${esc(delta)}</span><span>${esc(pads)}</span><b class="${mark(v.ok)}">${esc(v.reason||'符合')}</b></div>`;
 }).join('');
 text('reviewLimit',(b.skipped.some(Boolean)?`两版分别有 ${b.skipped.join('、')} 个未识别图元。`:'')+r.scope);
 const helps=[...changed.map(v=>v+'变化'),...b.checks.filter(x=>!x.ok).map(x=>`${x.ref} ${x.reason}`),...r.issues];
 if(b.checks.length===2&&b.checks.every(v=>v.shape&&v.title)&&b.profileOK&&r.mechanicalPass&&b.pitchOK&&
    b.checks.some(v=>v.move&&!v.travel&&!v.across)&&b.checks.some(v=>!v.move&&!v.pos)&&
    r.issues.length===1&&r.issues[0]===t.hold+' 开孔应保持原位和尺寸'){
  text('reviewHelp',`请把 ${t.hold} 和它的开孔恢复原位。按原要求移动 ${t.move} 后，再对齐 ${t.move} 的开孔。`);return;
 }
 if(b.pitchOK===false)helps.unshift('轴距还差 '+fmt(t.goal-b.pitch)+' mm');
 text('reviewHelp',r.accepted?'可以保存报告。封装实体、布线与 DRC 仍需在 EDA 核对。':(helps.join('。')||selected.reasons[0]||'请核对装配条件')+'。');
}
function holdReview(move,keep){
 try{
  const review=FBReview.begin(example,state,selected,move,keep);
  example={...example,review,judged:null};$('reviewDetail').open=false;select(selected);
  $('reviewPanel').scrollIntoView({block:'center'});
 }catch(e){text('copyStatus',e.message)}
}
$('reviewSwap').onclick=()=>$('changePCB').click();
$('reviewStop').onclick=()=>{
 example={...example,review:null,judged:null};$('reviewDetail').open=false;select(selected);
 text('message','已结束改版对照。当前图纸保留，仅按局部装配条件检查。');
};
$('reviewSave').onclick=async()=>{
 const ticket=revision,lock=example.review;
 try{
  const raw=await FBReview.encode(lock,DATA.cfg.version,hash);if(ticket!==revision)return;
  save(`改版任务-${lock.target.move}.json`,raw);text('reviewMessage','任务文件包含底壳 DXF，请与改版前的 PCB 一起保管。');
 }catch(e){text('reviewMessage','任务未保存。'+e.message)}
};
async function restoreReview(e,file,ticket){
 const {lock,opts}=await FBReview.resume(await file.text(),e,DATA.cfg,hash);
 if(ticket!==seq)return;
 const src=lock.record.caseDXF,reviewWindow=pendingWindows(fbCaseCAD.read(src),true);
 openBoard({...e,review:lock,activeRef:lock.target.move,src,reviewWindow,id:'import',label:'恢复改版任务',shellFile:file.name,ref:opts.ref,partial:opts.draft,history:[]});
 $('minWall').value=opts.minWall;$('net').value=opts.net;view='solid';compute('revision');
}
