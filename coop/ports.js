'use strict';
// A window is fixed to the shell. Only its mating target follows the selected PCB.
const FBPorts=(()=>{
 const C=typeof module==='undefined'?contour:require('../outline').contour;
 const D=typeof module==='undefined'?fbCaseCAD:require('../case-dxf');
 const P=typeof module==='undefined'?FBPlan:require('./engine');
 const {need,round}=D;
 const sides={B:'下边 · −Y',T:'上边 · +Y',L:'左边 · −X',R:'右边 · +X'};
 const spec={w:['插头包络宽',9.2],h:['插头包络高',3.4],axis:['轴高（相对板顶）',1.8],gap:['最小单边留量',.2],tol:['综合位置偏差 ±',.1],depth:['允许内缩',4.5],face:['基准到插口端面',4],shift:['沿边轴心修正',0],web:['最小留边',.6],seat:['支撑面高度',3],wall:['侧壁高度',10]};
 const defaults=Object.fromEntries(Object.entries(spec).map(([k,v])=>[k,v[1]]));
 const horizontal=a=>a.side==='B'||a.side==='T';
 function anchors(pcb){
  const refs=new Map(),pads=new Map(),ambiguous=new Set(),valid=r=>typeof r==='string'&&/^[A-Za-z][A-Za-z0-9_.-]{0,31}$/.test(r);
  for(const a of pcb.mountingRefs||[]){
   if(a.layer!==1||!valid(a.ref)||![a.x,a.y].every(Number.isFinite))continue;
   if(refs.has(a.ref))ambiguous.add(a.ref);
   refs.set(a.ref,{ref:a.ref,x:a.x,y:a.y,source:'origin',title:a.title||''});
  }
  for(const p of pcb.pads||[]){
   if(p.layer!==1||!p.id?.includes('.'))continue;
   const ref=p.id.slice(0,p.id.lastIndexOf('.'));if(!valid(ref)||refs.has(ref))continue;
   if(!pads.has(ref))pads.set(ref,[]);pads.get(ref).push([p.x,p.y]);
  }
  for(const [ref,pts] of pads)if(pts.length>=2){const [x,u,y,v]=C.bounds(pts);refs.set(ref,{ref,x:round((x+u)/2),y:round((y+v)/2),source:'pads',title:''})}
  const [l,r,b,t]=C.bounds(pcb.outline);
  return [...refs.values()].filter(q=>!ambiguous.has(q.ref)).map(q=>{
   const distance={B:q.y-b,T:t-q.y,L:q.x-l,R:r-q.x};
   const side=Object.keys(sides).sort((i,j)=>distance[i]-distance[j])[0];
   const rank=/USB|TYPE.?C|RJ45|HDMI/i.test(q.title)?0:/^(J|P|USB|CN|CON|DC|HDMI)\d+/i.test(q.ref)?1:2;
   return {...q,side,rank,distance:round(distance[side])};
  }).sort((a,b)=>a.rank-b.rank||a.distance-b.distance||a.ref.localeCompare(b.ref));
 }
 function axis(pcb,sh,a,refs){
  D.portTag(a);
  const q=refs?refs.get(a.ref):anchors(pcb).find(o=>o.ref===a.ref);
  need(q,`未找到 ${a.ref} 的唯一顶面基准，请重新选择接口`);
  need(q.source===a.source,`${a.ref} 的基准类型已改变，请重新定位`);
  need(pcb.thickness>0&&Number.isFinite(sh.rules.PCB_TOL),'需要板厚和板厚公差才能定位窗口');
  const [l,,b]=C.bounds(pcb.outline),x=round(q.x-l+sh.datum[0]),y=round(q.y-b+sh.datum[1]);
  return {x,y,u:round((horizontal(a)?x:y)+a.shift),z:round(a.seat+pcb.thickness+a.axis)};
 }
 function align(pcb,sh,a){
  const {u,z}=axis(pcb,sh,a),du=a.w/2+a.gap+a.tol,dz=a.h/2+a.gap+a.tol+sh.rules.PCB_TOL;
  return {...a,box:[u-du,u+du,z-dz,z+dz].map(round)};
 }
 function one(pcb,sh,a,refs){
  const [l,r,b,t]=a.box,o=P.outer(sh),i='LRBT'.indexOf(a.side),axisId=horizontal(a)?0:1;
  const outside=round(o.bounds[i]),inside=round(sh.bounds[i]),start=axisId*2;
  const low=Math.max(o.bounds[start]+o.radius,sh.bounds[start]+sh.radius),high=Math.min(o.bounds[start+1]-o.radius,sh.bounds[start+1]-sh.radius);
  const land=round(Math.min(l-low,high-r,b,a.wall-t)),cut=land>.002;
  const result={ref:a.ref,source:a.source,mode:a.mode,side:a.side,box:a.box,axisId,inside,outside,land,cut,ok:false,issues:[]};
  const bad=result.issues;
  if(!cut)bad.push('窗口触及圆角、底面或墙顶，请调整位置或壁高');
  else if(round(land-a.tol)<a.web)bad.push('窗口四周留边不足');
  let anchor;
  try{anchor=axis(pcb,sh,a,refs)}catch(e){bad.push(e.message);if(bad.length===1)result.ok=null;return result}
  const {x,y,u,z}=anchor;
  // Worst case in both directions. PCB thickness tolerance is independent of the
  // lateral/vertical registration allowance supplied by the user.
  const du=round(u-(l+r)/2),dz=round(z-(b+t)/2);
  const along=round((r-l-a.w)/2-Math.abs(du)-a.tol);
  const vertical=round((t-b-a.h)/2-Math.abs(dz)-a.tol-sh.rules.PCB_TOL);
  const offset=round(((axisId?x:y)-outside)*(i%2?-1:1)-a.face);
  const reach=round(a.depth-Math.max(0,offset+a.tol));
  if(along<a.gap||along<=0)bad.push('窗口横向余量不足');
  if(vertical<a.gap||vertical<=0)bad.push('窗口高度余量不足');
  if(reach<0)bad.push('端面内缩过深，插头可能无法插到底');
  return {...result,anchor,du,dz,along,vertical,offset,reach,ok:!bad.length};
 }
 // Each window can shift independently by +/-tol on both axes. Common
 // PCB thickness variation moves mating targets, not the machined windows.
 function separation(a,b){
  need(a.side===b.side,'只能比较同一侧壁的两处开孔');
  const distance=k=>round(Math.max(0,a.box[k]-b.box[k+1],b.box[k]-a.box[k+1]));
  const du=distance(0),dz=distance(2),tol=round(a.tol+b.tol),goal=Math.max(a.web,b.web);
  const nominal=round(Math.hypot(du,dz)),worst=round(Math.hypot(Math.max(0,du-tol),Math.max(0,dz-tol)));
  const overlap=[0,2].every(k=>a.box[k]<b.box[k+1]&&b.box[k]<a.box[k+1]);
  const why=overlap?'开孔重叠':!nominal?'开孔相切':!worst?'计入偏差后可能相接或重叠':worst<goal?'隔墙留量不足':'';
  return {refs:[a.ref,b.ref],side:a.side,du,dz,tol,nominal,worst,goal,shortfall:round(Math.max(0,goal-worst)),ok:!why,why};
 }
 const items=result=>result?.items||(result?[result]:[]);
 const needsReview=(a,review)=>a.mode==='user'&&(review===true||Array.isArray(review)&&review.includes(a.ref));
 function inspect(pcb,sh,review=false){
  const ports=D.windows(sh),refs=new Map(anchors(pcb).map(a=>[a.ref,a]));
  const all=ports.map(a=>{
   const v=one(pcb,sh,a,refs);
   if(needsReview(a,review)){
    if(v.ok)v.ok=null;
    v.issues.push('请编辑参数，核对当前板图的接口位号、方向与尺寸');v.pending=true;
   }
   return v;
  });
  if(all.length<2)return all[0];
  const issues=all.flatMap(x=>x.issues.map(t=>x.ref+' · '+t)),pairs=[];
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
   if(ports[i].side!==ports[j].side)continue;
   const pair=separation(ports[i],ports[j]);pairs.push(pair);
   if(pair.ok)continue;
   const reason=`${pair.refs.join(' / ')} · ${pair.why}，最坏 ${pair.worst.toFixed(3)} mm，要求 ≥ ${pair.goal.toFixed(3)} mm`;
   issues.push(reason);
   for(const k of [i,j]){all[k].ok=false;all[k].issues.push(reason);if(!pair.nominal)all[k].cut=false}
  }
  const ok=all.some(x=>x.ok===false)?false:all.some(x=>x.ok===null)?null:true;
  return {items:all,pairs,issues,ok};
 }
 function apply(sh,port){
  const all=Array.isArray(port)?port:port?[port]:[];D.validatePorts(all);
  if(all.length){sh.port=all[0];sh.rules.HAS_PORT=all.length}
  else{delete sh.port;delete sh.rules.HAS_PORT}
  if(all.length>1)sh.extraPorts=all.slice(1);else delete sh.extraPorts;
  return sh;
 }
 return {spec,sides,defaults,anchors,align,inspect,axis,apply,horizontal,items,separation,needsReview};
})();
if(typeof module!=='undefined')module.exports=FBPorts;
