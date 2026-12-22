'use strict';
const FBSolve=(()=>{
 const P=typeof module==='undefined'?FBPlan:require('./engine');
 const C=typeof module==='undefined'?contour:require('../outline').contour;
 const D=typeof module==='undefined'?fbCaseCAD:require('../case-dxf');
 const M=typeof module==='undefined'?fbMate:require('../case-mate');
 const Ports=typeof module==='undefined'?FBPorts:require('./ports');
 const {need,round}=D,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const limits=s=>s.hasSecond?[s.stop,s.rules.SPLIT,s.stop2]:[s.stop];
 const size=s=>({radius:s.radius,relief:s.relief,ribs:s.ribs,limit:limits(s)});
 const fixed=s=>{const {SPLIT,...rules}=s.rules;return [s.bounds.map(round),s.datum,s.pins,s.exterior,s.fillet,s.port?[D.portTag(s.port),s.port.box]:null,Object.entries(rules).sort()]};
 const notes=['只检查已读板框、安装孔、底层直线、过孔、指定支撑点、局部剖面与可选的侧壁开孔。','壁厚为二维名义最小值，未计拔模、开窗处强度、焊点、变形与热。禁止直接投产。','未验证整板防转或紧固。单根圆柱无法单独限制板子绕柱转动。','壁厚下限、额外支撑点随报告保存。重开 DXF 时需按报告恢复这些条件。'];
 // A missing class of copper objects is never, by itself, evidence of an empty back.
 function topOnly(b){
  return b.skipped===0&&!Object.keys(b.omitted||{}).length&&b.layers?.length===1&&b.layers[0].id===1&&
   b.vias?.length===0&&b.lines?.every(l=>l.layer===1)&&b.pads?.every(p=>p.layer===1&&!p.drill)&&
   [b.pours,b.filled].every(a=>!a?.some(o=>o.layer!==1))&&!!(b.lines.length||b.pads.length);
 }
 function run(pcb,src,opts,strategies,history=[]){
  const noCopper=opts.confirmTopOnly===true;
  need(!noCopper||topOnly(pcb),'当前工程不能确认空底面，请核对底层图元、过孔和未识别内容');
  const original=D.read(src),o=P.outer(original),{inset,net,minWall,ref}=opts;
  need(original.datum&&original.radius!=null,'缺少 FB_DATUM 基准或内腔并非标准矩形、圆角矩形');
  need([inset,net,minWall].every(x=>Number.isFinite(x)&&x>=0&&x<=100),'条件须在 0 至 100 mm 范围内');
  need(original.rules.EDGE_MIN!=null&&original.rules.RIB_MIN!=null,'缺少 FB_RULE 中的 EDGE_MIN 或 RIB_MIN');
  need((original.ribs.length||opts.draft)&&P.disjoint(original.ribs),'需要互不重叠的 FB_RIB 矩形支撑面');
  need((original.pins.length||opts.draft)&&original.fillet!=null&&original.relief!=null&&original.stop!=null,'需提供定位柱、FB_ROOT 直柱线或台肩圆弧、落座和限位剖面');
  need(original.hasSecond===(original.rules.SPLIT!=null),'第二限位线和分界板厚须同时给出');
  need(pcb.outline?.length&&(pcb.mounting.length||opts.draft),'缺少板框或圆形安装孔');
  const param=structuredClone(original);param.bounds=param.bounds.map((x,i)=>round(x+(i%2?-1:1)*inset));param.rules.RIB_MIN=net;
  if(Object.hasOwn(opts,'port'))Ports.apply(param,opts.port);
  const input=D.write(param),s=D.read(input);need(eq(fixed(param),fixed(s))&&eq(size(param),size(s)),'尺寸回写有损，停止试算');
  const base=M.solve(pcb,s),g=base.g,points=P.support(pcb,g,ref),reference=P.area(s.ribs);
  // Rebuild the four protected rectangles from the board and the DXF datum on every import.
  if(s.rules.FIX_FEET===1){
   const draft=typeof module==='undefined'?FBDraft:require('./draft');
   const pads=draft.feet(g);
   need(pads.every(pad=>s.ribs.some(box=>eq(box,pad))),'图纸要求固定四角支撑台，但未找到全部四个接触面。请检查 PCB、基准与支撑台位置');
   opts={...opts,pads};
  }
  const verify=sh=>{
   need(eq(fixed(sh),fixed(s)),'回读不符。内腔边界、外轮廓、基准、定位柱、柱身剖面、接口开孔或规则已变化');
   need(sh.radius!=null&&sh.stop!=null&&sh.relief!=null&&sh.relief<=s.fillet&&sh.hasSecond===(sh.rules.SPLIT!=null),'回读图的内圆角或剖面不完整');
   need(sh.ribs.length&&P.disjoint(sh.ribs)&&sh.ribs.every(([l,r,b,t])=>s.ribs.some(([x,u,y,v])=>l>=x&&r<=u&&b>=y&&t<=v)),'支撑面缺失、相互重叠或超出原图');
   need(!sh.pins.some(([x,y,r])=>C.signed(sh.points,[x,y])<r),'内腔与定位柱重叠');
  };
  function inspect(sh,id,label,kind,text){
   const raw=M.solve(pcb,sh).results,r=structuredClone(raw),rib=r.rib;
   const keys=points.map(q=>({...q,in:P.inside(sh.ribs,q)}));
   rib.keys=keys;rib.supported=sh.ribs.every(b=>P.supported(b,g));
   const missingPads=opts.pads?.some(pad=>!sh.ribs.some(box=>eq(box,pad)))||false;
   const pinOutside=sh.pins.some(([x,y,r])=>C.signed(sh.points,[x,y])<r);
   if(noCopper)rib.noCopper=true;
   rib.ok=missingPads||!rib.supported||keys.some(k=>!k.in)||rib.lines.hits||rib.vias.hits?false:!keys.length||!noCopper&&(!rib.lines.min||!rib.vias.min)?null:true;
   const w=P.wall(o,sh);r.wall={value:w,goal:minWall,ok:w>=minWall&&w>.002};
   const reasons=[];
   if(r.xy.ok!==true)reasons.push(r.xy.ok===null?'板框处于数值临界区':`板框净距差 ${round(r.xy.goal-r.xy.value)} mm`);
   if(!sh.pins.length)reasons.push('未指定定位孔，孔柱配合待核');
   else if(r.seat.ok!==true)reasons.push(r.seat.items.find(p=>p.ok!==true)?.why||'落座待核');
   if(missingPads)reasons.push('需要保留四角支撑台的完整接触面，请核对净距或另行设计');
   if(!sh.ribs.length)reasons.push('尚未生成支撑面，请编辑初稿并指定位号');
   else if(!rib.supported)reasons.push('支撑面跨越板边、开槽或安装孔');
   if(sh.ribs.length&&!keys.length)reasons.push('缺少支撑目标，请指定顶面焊盘位号');
   if(keys.some(q=>!q.in))reasons.push('未覆盖 '+keys.filter(q=>!q.in).map(q=>q.ref).join('、'));
   if(!noCopper&&sh.ribs.length&&(!rib.lines.min||!rib.vias.min))reasons.push(topOnly(pcb)?'仅读到顶层，请核对原图并在装配条件中确认空底面':'缺少底层直线或过孔，净距待核');
   if(rib.lines.hits||rib.vias.hits)reasons.push([rib.lines.hits&&`${rib.lines.hits} 段走线`,rib.vias.hits&&`${rib.vias.hits} 个过孔`].filter(Boolean).join('、')+'未避开');
   if(r.limit.ok!==true)reasons.push(r.limit.why||'最坏限位间隙超出范围');
   if(!r.wall.ok)reasons.push(w<=.002?'内腔触及外轮廓':`薄壁处差 ${round(minWall-w)} mm`);
   if(pinOutside){r.seat.ok=false;reasons.push('定位柱贴近或越过内壁');}
   if(sh.port){
    r.port=Ports.inspect(pcb,sh);
    if(opts.reviewWindow&&sh.port.mode==='user'){
     if(r.port.ok)r.port.ok=null;
     r.port.issues.push('请编辑参数，核对当前板图的接口位号、方向与尺寸');
    }
    reasons.push(...r.port.issues.map(t=>sh.port.ref+' · '+t));
   }
   const a=P.area(sh.ribs);
   return {id,label,kind,pass:!reasons.length&&Object.values(r).every(x=>x.ok===true),reasons,proposal:size(sh),r,area:a,percent:reference?round(100*a/reference):null,dxf:text,outline:sh.points};
  }
  const baseline=inspect(s,'base',opts.draft?'底壳初稿':'修改前',opts.draft?'设计假设':'输入',input);
  function reread(text,id='read',label='回读图',kind='外部 DXF'){
   const sh=D.read(text);verify(sh);return inspect(sh,id,label,kind,text);
  }
  function proposal(raw,id='ai',label='导入提案',kind='手动提交'){
   const pack=M.candidate(s,raw),result=reread(pack.text,id,label,kind);
   const before=inspect(pack.shell,id,label,kind,pack.text);
   need(eq(before.r,result.r)&&eq(before.proposal,result.proposal),'写出后复算不一致');return result;
  }
  const issues=[],candidates=[],previous=[];
  for(const row of history){try{previous.push(proposal(row.raw,row.id,row.vendor,'2.0 原答复算'))}catch(e){issues.push(row.vendor+' · '+e.message)}}
  const edge=C.bounds(g.outline).map((x,i)=>round((i%2?-1:1)*(x-s.bounds[i]))),gap=Math.min(...edge);
  function solve({id,label,margin}){
   const target=round(s.rules.EDGE_MIN+margin);
   need(gap>=target,`最窄直边仅 ${gap} mm，要求 ${s.rules.EDGE_MIN} mm，另留 ${margin} mm。减小圆角无法改善直边。`);
   let low=0,high=Math.floor(round(s.radius*100)),chosen=null;
   // For fixed bounds, increasing R shrinks the cavity. Search the 0.01 mm grid.
   while(low<=high){const mid=Math.floor((low+high)/2),radius=mid/100;
    if(M.xy(g.outline,{...s,radius}).value>=target){chosen=radius;low=mid+1}else high=mid-1}
   need(chosen!=null,'按当前余量没有可用内圆角');
   const w=P.wall(o,{...s,radius:chosen});
   need(w>=minWall&&w>.002,`板边要求限制内圆角至 R${chosen}，此时最薄 ${w.toFixed(4)} mm。请复核壁厚下限 ${minWall} mm 或外轮廓。`);
   const seats=base.results.seat.items;
   need(seats.length,'请先选择用于定位的圆孔');need(!opts.draft||points.length,'请先在初稿中指定需要支撑的元件位号');need(s.ribs.length,'请先在初稿中指定支撑位号');
   need(seats.every(q=>q.required!=null),'孔柱未正确配对或直段干涉，请核对孔位、柱径和基准');
   const relief=Math.min(s.fillet,Math.max(s.relief,Math.ceil(round(Math.max(...seats.map(q=>q.required))*1000))/1000));
   const limit=P.limit(pcb.thickness,s.rules);
   const movable=s.ribs.filter(box=>!opts.pads?.some(pad=>eq(box,pad)));
   const ribs=[...P.carve(movable,g,round(net+margin)),...(opts.pads||[])];need(ribs.length,'避让铜线后未保留支撑面');
   const p=proposal(JSON.stringify({radius:chosen,relief,ribs,limit}),id,label,'本机求解');p.margin=margin;return p;
  }
  for(const item of strategies)try{
   const option=solve(item);
   if(opts.draft&&candidates.some(x=>eq(x.proposal,option.proposal))){candidates[0].label='共同方案';continue}
   candidates.push(option);
  }catch(e){issues.push(item.label+' · '+e.message)}
  return {baseline,candidates,previous,issues,points,reference,s,g,board:base.board,base,input,opts,edge,proposal,reread};
 }
 return {run,notes,size,topOnly};
})();
if(typeof module!=='undefined')module.exports=FBSolve;
