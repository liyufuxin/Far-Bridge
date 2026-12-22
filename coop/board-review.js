'use strict';
// Compare PCB geometry against the original request, independently of the
// current shell. A later drawing or a looser setting must not move that target.
const FBReview=(()=>{
 const D=typeof module==='undefined'?fbCaseCAD:require('../case-dxf');
 const C=typeof module==='undefined'?contour:require('../outline').contour;
 const P=typeof module==='undefined'?FBPorts:require('./ports');
 const S=typeof module==='undefined'?FBSolve:require('./check');
 const {round,need}=D,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const eps=1e-6,near=(a,b)=>Math.abs(a-b)<=eps;
 const status=items=>items.includes(false)?false:items.includes(null)?null:true;
 function request(ports,result,move,hold){
  const [a,b]=[move,hold].map(ref=>ports.find(o=>o.ref===ref));
  const [x,y]=[move,hold].map(ref=>result?.items?.find(o=>o.ref===ref));
  const pair=result?.pairs?.find(p=>p.refs.includes(move)&&p.refs.includes(hold));
  if(!pair||pair.ok||move===hold||pair.dz!==0||!a||!b||!x?.anchor||!y?.anchor||x.du||x.dz||y.du||y.dz||x.pending||y.pending||x.land<=a.tol||y.land<=b.tol)return null;
  const width=o=>o.box[1]-o.box[0],pitch=round(Math.abs(x.anchor.u-y.anchor.u));
  const goal=Math.ceil(round(((width(a)+width(b))/2+pair.tol+pair.goal)*1000))/1000;
  return {move,hold,axis:P.horizontal(a)?'X':'Y',sign:x.anchor.u<y.anchor.u?-1:1,pitch,goal,minimum:round(goal-pitch),web:pair.goal,trial:ports.some(o=>o.mode==='trial')};
 }
 const identity=e=>({hash:e.hash,number:e.document?.number??1,...(e.document?.memberHash?{entry:e.document.entry,memberHash:e.document.memberHash}:{})});
 const matches=(source,e)=>{
  const actual=identity(e);
  return !!source&&['hash','number','entry','memberHash'].every(k=>source[k]===actual[k]);
 };
 function begin(e,s,selected,move,hold){
  const ports=D.windows(s.s),target=request(ports,selected.r.port,move,hold);
  need(target,'请先对齐两个窗口，检查尺寸后再锁定改版要求。');
  need(selected.r.port.items.every(v=>v.anchor&&!v.pending),'请先核对所有接口的位号和尺寸。');
  const {net,minWall,ref,draft}=s.opts;
  const record={source:identity(e),move,hold,conditions:{net,minWall,ref,draft:!!draft},caseDXF:selected.dxf};
  return {record,target,ports:structuredClone(ports),pcb:e.pcb,name:e.boardFile};
 }
 // The saved task contains the original shell, not an authoritative verdict.
 // Require the source PCB again and recompute both the task and its results.
 const fileData=(lock,version)=>({type:'far-bridge-pcb-revision',version,...lock.record});
 async function encode(lock,version,hash){
  const data=fileData(lock,version);
  return JSON.stringify({data,checksum:await hash(JSON.stringify(data))},null,2)+'\n';
 }
 async function resume(raw,e,cfg,hash){
  let file;try{file=JSON.parse(raw)}catch{throw Error('改版任务文件无法读取，请重新选择保存的 JSON。')}
  const d=file?.data;
  need(d?.type==='far-bridge-pcb-revision'&&d.version===cfg.version,'请选择本版本保存的改版任务 JSON，不要选对比报告。');
  need(await hash(JSON.stringify(d))===file.checksum,'改版任务内容已变，请使用原始文件。');
  need(matches(d.source,e),'任务对应的是改版前的原 PCB，请先选原板，恢复后再换新版。');
  const {net,minWall,ref,draft}=d.conditions||{};
  need(typeof ref==='string'&&ref.length<=36&&typeof draft==='boolean'&&typeof d.caseDXF==='string','任务中的复核条件不完整。');
  const opts={net,minWall,ref,draft,inset:0};
  const s=S.run(e.pcb,d.caseDXF,opts,cfg.strategies);
  const lock=begin(e,s,s.baseline,d.move,d.hold);
  return {lock,opts};
 }
 // Coordinates are relative to the lower left corner of the board bounds.
 // Reordering CAD entities and translating all source coordinates are harmless.
 function normalized(pcb){
  const [x,,y]=C.bounds(pcb.outline),ring=r=>r.map(([u,v])=>[round(u-x),round(v-y)]);
  const holes=pcb.mounting.map(p=>[round(p.x-x),round(p.y-y),round(p.r)]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);
  return {outline:ring(pcb.outline),slots:(pcb.cutouts||[]).map(ring),holes,x,y,refs:new Map(P.anchors(pcb).map(q=>[q.ref,q]))};
 }
 const ringSame=(a,b)=>C.same(a,b,eps)||C.same(a,b.slice().reverse(),eps);
 function slotsSame(a,b){
  if(a.length!==b.length)return false;
  const rest=b.slice();
  return a.every(r=>{const i=rest.findIndex(q=>ringSame(r,q));if(i<0)return false;rest.splice(i,1);return true});
 }
 function padShape(pcb,q){
  const all=(pcb.pads||[]).filter(p=>p.id?.includes('.')&&p.id.slice(0,p.id.lastIndexOf('.'))===q.ref);
  const shape=all.map(p=>JSON.stringify([p.id,p.layer,p.net,round(p.x-q.x),round(p.y-q.y),p.w,p.h,p.angle,p.round,p.drill])).sort();
  return {shape,unassigned:all.filter(p=>!p.net).length};
 }
 function compare(lock,pcb){
  const {pcb:old,ports,target:t}=lock,a=normalized(old),b=normalized(pcb);
  const profile={outline:ringSame(a.outline,b.outline),slots:slotsSame(a.slots,b.slots),
   holes:a.holes.length===b.holes.length&&a.holes.every((h,i)=>h.every((v,j)=>near(v,b.holes[i][j]))),
   thickness:near(pcb.thickness,old.thickness),holeCount:b.holes.length,slotCount:b.slots.length};
  const checks=ports.map(p=>{
   const before=a.refs.get(p.ref),after=b.refs.get(p.ref),move=p.ref===t.move;
   const item={ref:p.ref,move,source:p.source};
   if(!before||!after||before.source!==p.source||after.source!==p.source)return {...item,ok:null,reason:'位号缺失、重复或基准类型已改变'};
   const dx=round(after.x-b.x-before.x+a.x),dy=round(after.y-b.y-before.y+a.y);
   const [travel,across]=t.axis==='X'?[dx,dy]:[dy,dx];
   const {shape:was}=padShape(old,before),{shape:now,unassigned}=padShape(pcb,after);
   const shape=was.length&&now.length?eq(was,now):was.length!==now.length?false:null;
   const pos=move?near(across,0)&&t.sign*travel>=t.minimum:near(dx,0)&&near(dy,0);
   const title=before.title===after.title;
   const reason=!pos?(move?(!near(across,0)?'沿非指定方向偏移':!travel?'未移动':t.sign*travel<0?'方向相反':'位移不足'):'应保持原位'):!title?'封装标识变化':shape===false?'焊盘相对位置、尺寸或网络标记变化':shape===null?'缺少可核对的焊盘组':'';
   const u=round((t.axis==='X'?after.x-b.x:after.y-b.y)+p.shift);
   return {...item,dx,dy,travel,across,u,pos,shape,pads:now.length,unassigned,title,reason,ok:status([pos,shape,title])};
  });
  const [x,y]=[t.move,t.hold].map(ref=>checks.find(q=>q.ref===ref));
  const pitch=x.u==null||y.u==null?null:round(Math.abs(x.u-y.u)),pitchOK=pitch==null?null:pitch>=t.goal;
  const profileOK=['outline','holes','slots','thickness'].every(k=>profile[k]);
  const ok=status([profileOK,pitchOK,...checks.map(v=>v.ok)]);
  return {profile,profileOK,pitch,pitchOK,checks,ok,skipped:[old.skipped||0,pcb.skipped||0]};
 }
 function assess(lock,board,s,plan){
  const {target:t,ports,record:{conditions:c}}=lock,now=D.windows(s.s),issues=[];
  const item=P.items(plan.r.port).find(q=>q.ref===t.move);
  if(now.length!==ports.length)issues.push('开孔数量变化');
  for(const p of ports){
   const q=now.find(a=>a.ref===p.ref);
   if(!q){issues.push(p.ref+' 缺少窗口');continue}
   if(D.portTag(p)!==D.portTag(q))issues.push(p.ref+' 参数或来源变化');
   if(t.move===p.ref){
    if(!near(p.box[1]-p.box[0],q.box[1]-q.box[0])||!eq(p.box.slice(2),q.box.slice(2)))issues.push(p.ref+' 孔宽或高度位置变化');
   }else if(!eq(p.box,q.box))issues.push(p.ref+' 开孔应保持原位和尺寸');
  }
  if(s.opts.net<c.net||s.opts.minWall<c.minWall||s.opts.ref!==c.ref)issues.push('支撑目标变化或复核下限降低');
  const aligned=item?.anchor?!item.du&&!item.dz:null;
  if(!aligned)issues.push(t.move+(aligned===null?' 轴心待核':' 开孔尚未对齐'));
  if(s.opts.reviewWindow)issues.push('请逐个核对用户接口尺寸');
  const accepted=board?.ok===true&&!issues.length&&plan.pass;
  return {target:t,board,issues,aligned,mechanicalPass:plan.pass,accepted,
   scope:'仅验证已读几何、登记接口的基准及焊盘组。未验证封装实体、整板网络连通、布线、DRC 或实物。'};
 }
 return {begin,request,encode,resume,compare,assess,fileData,identity,matches};
})();
if(typeof module!=='undefined')module.exports=FBReview;
