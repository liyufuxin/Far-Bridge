'use strict';
// Compare the support functions of nested rounded rectangles in each quadrant.
// The minimum over all unit directions equals the radius of the largest disk
// that can be added to the inner profile while keeping it inside the outer one.
const FBPlan=(()=>{
 const C=typeof module==='undefined'?contour:require('../outline').contour;
 const CAD=typeof module==='undefined'?fbCaseCAD:require('../case-dxf');
 const M=typeof module==='undefined'?fbMate:require('../case-mate');
 const {round,need}=CAD,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const up=x=>round(Math.ceil(round(x)*1000-1e-8)/1000),down=x=>round(Math.floor(round(x)*1000+1e-8)/1000);
 const area=boxes=>round(boxes.reduce((n,[l,r,b,t])=>n+(r-l)*(t-b),0));
 function outer(s){
  need(s.outer&&s.exterior?.every(Boolean),'需要由直线和圆弧组成的 FB_OUTER 外轮廓');
  const bounds=C.bounds(s.outer).map(round),arcs=s.exterior.filter(o=>o[0]==='A'),radius=arcs[0]?.[3]??0;
  const [l,r,b,t]=bounds,rc=radius;
  const near=(a,b)=>Math.abs(a-b)<1e-6;
  need(s.exterior.length===(rc?8:4)&&arcs.length===(rc?4:0)&&2*rc<Math.min(r-l,t-b),'外轮廓需要标准矩形或圆角矩形');
  if(rc)need([[r-rc,t-rc],[l+rc,t-rc],[l+rc,b+rc],[r-rc,b+rc]].every(([x,y],i)=>arcs.some(([,u,v,R,f,z])=>near(x,u)&&near(y,v)&&near(rc,R)&&near(f%360,i*90)&&near(z%360,(i+1)*90%360))),'外圆角应为相等的四分之一圆弧');
  need(s.exterior.filter(x=>x[0]==='L').every(([,x,y,u,v])=>near(x,u)&&(near(x,l)||near(x,r))||near(y,v)&&(near(y,b)||near(y,t))),'仅支持轴对齐的矩形外壁');
  return {bounds,radius};
 }
 function wall(o,s){
  const d=o.radius-s.radius,v=s.bounds.map((x,i)=>(i%2?-1:1)*(x-o.bounds[i])-d);
  let best=Infinity;
  for(const a of v.slice(0,2))for(const b of v.slice(2))best=Math.min(best,d+(a<0&&b<0?-Math.hypot(a,b):Math.min(a,b)));
  return round(best);
 }
 function limit(th,rules){
  const {PCB_TOL:p,STOP_TOL:q,GAP_MIN:l,GAP_MAX:h}=rules;
  need([th,p,q,l,h].every(Number.isFinite)&&th>p,'缺少有效板厚、板厚公差、限位公差或间隙范围');
  function one(a,b){const low=up(b+q+l),high=down(a-q+h);return low<=high?down((low+high)/2):null}
  const single=one(th-p,th+p);if(single!=null)return [single];
  const lo=one(th-p,th),hi=one(th,th+p);
  need(lo!==null&&hi!==null&&p>0,`限位净高按 0.001 mm 取值。允许间隙带宽 ${round(h-l)} mm，按名义板厚分两组需要至少 ${round(p+2*q)} mm。请复核公差和分组。`);
  return [lo,th,hi];
 }
 function support(pcb,g,ref){
  if(!ref)return g.keys;
  const pads=pcb.pads.filter(p=>p.layer===1&&p.id.startsWith(ref+'.'));
  need(pads.length>=2,'找不到该位号对应的两个或更多顶层焊盘，请核对板图和位号');
  const [l,r,b,t]=C.bounds(pads.map(p=>[p.x,p.y])),[x,y]=C.bounds(pcb.outline).filter((_,i)=>i%2===0),bb=C.bounds(g.outline);
  return [...g.keys,{ref,x:round((l+r)/2+bb[0]-x),y:round((b+t)/2+bb[2]-y),pads:pads.map(p=>p.id)}];
 }
 function inside(boxes,p){return boxes.some(([l,r,b,t])=>p.x>=l&&p.x<=r&&p.y>=b&&p.y<=t)}
 function disjoint(boxes){return boxes.every(([l,r,b,t],i)=>boxes.slice(0,i).every(([x,u,y,v])=>x>=r||u<=l||y>=t||v<=b))}
 function supported(box,g){
  const p=C.box(box),n=(a,i)=>a[(i+1)%a.length];
  if(p.some(u=>C.signed(g.outline,u)<=0)||g.holes.some(o=>M.lineBox([o.x,o.y],[o.x,o.y],box)<=o.r))return false;
  for(const ring of [g.outline,...g.cutouts]){
   if(ring!==g.outline&&(C.signed(ring,p[0])>=0||inside([box],{x:ring[0][0],y:ring[0][1]})))return false;
   if(ring.some((a,i)=>p.some((b,j)=>C.intersect(a,n(ring,i),b,n(p,j)))))return false;
  }
  return true;
 }
 function carve(boxes,g,d){
  const out=[];
  for(const box of boxes){
   const vertical=box[3]-box[2]>=box[1]-box[0],swap=([a,b,c,d])=>vertical?[a,b,c,d]:[c,d,a,b];
   const [l,r,b,t]=swap(box),cuts=[];
   for(const o of [...g.bottom,...g.vias]){
    const e=o.w/2+d,[x,u,y,v]=swap([o.x,o.u??o.x,o.y,o.v??o.y]);
    if(Math.min(x,u)-e>r||Math.max(x,u)+e<l)continue;
    const low=down(Math.min(y,v)-e),high=up(Math.max(y,v)+e);
    if(low<t&&high>b)cuts.push([Math.max(low,b),Math.min(high,t)]);
   }
   let start=b;
   for(const [a,z] of cuts.sort((a,b)=>a[0]-b[0])){if(a>start)out.push(swap([l,r,start,a]));start=Math.max(start,z)}
   if(start<t)out.push(swap([l,r,start,t]));
  }
  return out;
 }
 return {outer,wall,limit,support,carve,area,inside,disjoint,supported};
})();
if(typeof module!=='undefined')module.exports=FBPlan;
