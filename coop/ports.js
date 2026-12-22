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
 function axis(pcb,sh,a){
  D.portTag(a);
  const q=anchors(pcb).find(o=>o.ref===a.ref);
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
 function inspect(pcb,sh){
  const a=sh.port,[l,r,b,t]=a.box,o=P.outer(sh),i='LRBT'.indexOf(a.side),axisId=horizontal(a)?0:1;
  const outside=round(o.bounds[i]),inside=round(sh.bounds[i]),start=axisId*2;
  const low=Math.max(o.bounds[start]+o.radius,sh.bounds[start]+sh.radius),high=Math.min(o.bounds[start+1]-o.radius,sh.bounds[start+1]-sh.radius);
  const land=round(Math.min(l-low,high-r,b,a.wall-t)),cut=land>.002;
  const result={ref:a.ref,source:a.source,mode:a.mode,side:a.side,box:a.box,axisId,inside,outside,land,cut,ok:false,issues:[]};
  const bad=result.issues;
  if(!cut)bad.push('窗口触及圆角、底面或墙顶，请调整位置或壁高');
  else if(round(land-a.tol)<a.web)bad.push('窗口四周留边不足');
  let anchor;
  try{anchor=axis(pcb,sh,a)}catch(e){bad.push(e.message);if(bad.length===1)result.ok=null;return result}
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
 function apply(sh,port){
  if(port){sh.port=port;sh.rules.HAS_PORT=1}
  else{delete sh.port;delete sh.rules.HAS_PORT}
  return sh;
 }
 return {spec,sides,defaults,anchors,align,inspect,axis,apply,horizontal};
})();
if(typeof module!=='undefined')module.exports=FBPorts;
