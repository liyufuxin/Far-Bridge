'use strict';
// Pure geometric check. The installed pose is lift=0. A straight translation
// preserves XY. We solve the first Z contact for every interfering projection.
const FBInsertion=(()=>{
 const C=typeof module==='undefined'?contour:require('../outline').contour;
 const Plan=typeof module==='undefined'?FBPlan:require('./engine');
 const Ports=typeof module==='undefined'?FBPorts:require('./ports');
 const Solve=typeof module==='undefined'?FBSolve:require('./check');
 const eps=1e-7,finite=Number.isFinite,round=x=>Math.round(x*1e8)/1e8;
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
 // Positive inside the rounded cavity. The minimum on a polygon is at a vertex.
 function inside(pt,bounds,r){
  const [l,u,b,t]=bounds,[x,y]=pt,dx=Math.max(l-x,x-u)+r,dy=Math.max(b-y,y-t)+r;
  return r-Math.hypot(Math.max(dx,0),Math.max(dy,0))-Math.min(0,Math.max(dx,dy));
 }
 function clipBox(ring,box){
  let poly=ring;
  for(let i=0;i<4&&poly.length;i++){
   const j=i>>1,sign=i%2?-1:1,cut=box[i],out=[];
   for(let k=0;k<poly.length;k++){
    const a=poly[k],b=poly[(k+1)%poly.length],ok=(a[j]-cut)*sign>=0;
    if(ok)out.push(a);
    if(ok!==((b[j]-cut)*sign>=0)){
     const t=(cut-a[j])/(b[j]-a[j]);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
    }
   }
   poly=out;
  }
  return poly;
 }
 function nearest([x,y],[a,b],[u,v]){
  const dx=u-a,dy=v-b,k=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1),0,1);
  return [a+k*dx,b+k*dy];
 }
 function edgePoint(ring,c){
  let point,d=Infinity;
  for(let i=0;i<ring.length;i++){
   const q=nearest(c,ring[i],ring[(i+1)%ring.length]),v=Math.hypot(q[0]-c[0],q[1]-c[1]);
   if(v<d){d=v;point=q}
  }
  return point;
 }
 // Find a material point even for a strip whose endpoints are all outside.
 // A round rectangle is two rectangles and four disks. Prefer points on
 // the input boundary, so a crossing can be located on the original edge.
 function crossing(ring,{bounds,radius:r}){
  const [l,u,b,t]=bounds,corners=C.box([l+r,u-r,b+r,t-r]);let tangent=false;
  const test=q=>{const d=inside(q,bounds,r);if(d>=-eps)tangent=true;return d>eps};
  for(let i=0;i<ring.length;i++){
   const a=ring[i],z=ring[(i+1)%ring.length];
   if(test(a))return {point:a,index:i};
   let lo=0,hi=1;
   for(let j=0;j<2;j++){
    const v=z[j]-a[j],min=bounds[j*2],max=bounds[j*2+1];
    if(!v){if(a[j]<min-eps||a[j]>max+eps){hi=-1;break}continue}
    const p=(min-a[j])/v,q=(max-a[j])/v;
    lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));
   }
   if(hi<lo)continue;
   const m=(lo+hi)/2,mid=[a[0]+m*(z[0]-a[0]),a[1]+m*(z[1]-a[1])];
   if(test(mid))return {point:mid,index:i};
   if(r)for(const c of corners){const pt=nearest(c,a,z);if(test(pt))return {point:pt,index:i}}
  }
  const center=[(l+u)/2,(b+t)/2];
  if(C.signed(ring,center)>eps)return {point:center,index:-1};
  return {tangent};
 }
 function validRing(ring){
  if(!Array.isArray(ring)||ring.length<3||ring.length>2048||!ring.every(pt=>Array.isArray(pt)&&pt.length===2&&pt.every(finite)))return false;
  try{const clean=C.clean(ring);return clean.length>=3&&clean.every(pt=>pt.every(finite))&&Math.abs(C.area(clean))>eps}catch{return false}
 }
 function partRings(m){
  if(m.outline?.length)return Array.isArray(m.outline)?m.outline:[];
  if(![m.x,m.y,m.w,m.h,m.angle??0].every(finite)||m.w<=0||m.h<=0)return [];
  const a=(m.angle||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return [C.box([-m.w/2,m.w/2,-m.h/2,m.h/2]).map(([x,y])=>[m.x+x*c-y*s,m.y+x*s+y*c])];
 }

 function check(state,p,z){
  const {s,g,pcb,board}=state,seat=s.port?.seat??z.seatHeight,wall=s.port?.wall??z.wallHeight,pin=z.pinHeight,thickness=board.thickness,R=s.fillet,relief=p.proposal.relief;
  const events=[],pending=new Set(),missing=[],models=pcb.componentModels||[],shown=[],seen=new Set();
  const dim={seat,wall,pin,thickness,floor:z.floor};
  function result(start){
   events.sort((a,b)=>b.lift-a.lift);
   return {status:events.length?'blocked':pending.size?'pending':'clear',unit:'mm',axis:'-Z',dimensions:dim,start,stop:events[0]?.lift??0,first:events[0]||null,events,missing,pending:[...pending],models:models.length,checked:shown.length,drawable:!!start};
  }
  const radius=p.proposal.radius,ribs=p.proposal.ribs,posts=s.pins;
  const invalid=message=>{pending.add(message);return {report:result(0),models:[]}};
  if(!Object.values(dim).every(v=>finite(v)&&v>0)||!finite(R)||R<0||!finite(relief)||relief<0||relief>R||seat<relief||pin<R-relief||!s.datum||!finite(radius)||radius<0||!(p.r.wall.value>.002))return invalid('请核对板厚、支撑与侧壁高度、柱根和内外轮廓。');
  if(!Array.isArray(posts)||!Array.isArray(ribs)||!Array.isArray(g.holes)||!Array.isArray(g.cutouts)||
     posts.some(a=>a.length!==3||!a.every(finite)||a[2]<=0)||g.holes.some(h=>![h.x,h.y,h.r].every(finite)||h.r<=0)||
     ribs.some(a=>a.length!==4||!a.every(finite)||a[0]>=a[1]||a[2]>=a[3]))return invalid('定位柱、孔槽或支撑面数据不完整。');
  const bounds=C.bounds(p.outline),outer=Plan.outer(s),ports=Ports.items(p.r.port),openings=ports.filter(w=>w.cut);
  if(ports.some(w=>w.box[3]>=wall-eps))return invalid('窗口触及墙顶，超出封闭窗口的检查范围。');
  if(ports.some(w=>!w.cut))pending.add('有窗口未形成有效开口，预览保留实壁，请先核对开孔。');
  if(!posts.length)pending.add('未指定定位柱，请核对落座位置。');
  if(!ribs.length||p.r.rib?.supported===false)pending.add('支撑面缺失或跨越板边、孔槽，落座条件待核。');
  if(p.r.seat?.items?.some(v=>!v.hole))pending.add('有定位柱未能唯一配对圆孔。');
  const [left,,bottom]=C.bounds(pcb.outline),dx=s.datum[0]-left,dy=s.datum[1]-bottom,top=seat+thickness;
  let lowest=seat;
  const boardBody={ref:'PCB',id:'board',lo:seat,hi:top};
  // An opening in this DXF format always leaves a solid lintel. It can clear
  // the terminal pose but cannot clear the top edge during a vertical drop.
  function wallTest(body,ring){
   let gap=Infinity,point;
   for(const pt of ring){const d=inside(pt,bounds,radius);if(d<gap){gap=d;point=pt}}
   if(body.lo>wall+eps)return;
   if(body===boardBody&&pcb.curved&&Math.abs(gap)<.002){pending.add('板框曲线与内壁接近相切，请核对原始圆弧和公差。');return}
   if(gap>eps)return;
   const [l,r,b,t]=bounds;
   let contact=point;
   if(inside(point,outer.bounds,outer.radius)<=eps){
    const cross=crossing(ring,outer);
    if(!cross.point){pending.add(body.ref+(cross.tangent?' 与外壁临界接触。':' 投影在外壳以外，请核对安装位置。'));return}
    if(cross.index<0)contact=[outer.bounds[0]+eps,(outer.bounds[2]+outer.bounds[3])/2];
    else{
     // Walk back to a connected edge that passes through the wall band.
     let q=cross.point,i=cross.index;
     while(inside(ring[i],outer.bounds,outer.radius)>eps){q=ring[i];i=(i+ring.length-1)%ring.length}
     let out=ring[i];
     for(let j=0;j<48;j++){
      const mid=[(q[0]+out[0])/2,(q[1]+out[1])/2];
      if(inside(mid,outer.bounds,outer.radius)>eps)q=mid;else out=mid;
     }
     contact=q;
    }
   }
   const [x,y]=contact,dir=[l-x,x-r,b-y,y-t],side='LRBT'[dir.indexOf(Math.max(...dir))];
   const names={L:'左侧壁',R:'右侧壁',B:'下侧壁',T:'上侧壁'};
   const corner=x<l+radius||x>r-radius?y<b+radius||y>t-radius:false;
   const axis='BT'.includes(side)?0:1,span=C.bounds(ring),window=openings.find(w=>w.side===side&&span[axis*2]>w.box[0]+eps&&span[axis*2+1]<w.box[1]-eps&&body.lo>w.box[2]+eps&&body.hi<w.box[3]-eps);
   const label=corner?(x<l+radius?'左':'右')+(y>b+radius?'上':'下')+'内圆角':names[side];
   record(body,'wall',label+(window?' · '+window.ref+' 窗口上方实壁':''),wall,-gap,contact,'越过内壁',side,window?.ref);
  }
  function record(body,fixed,label,zTop,overlap,point,metric,side,window){
   const delta=zTop-body.lo;
   if(delta< -eps||overlap< -eps)return;
   if(delta<=eps||overlap<=eps){pending.add(body.ref+' 与'+label+' 临界接触，请核对公差。');return}
   events.push({ref:body.ref,moving:body.id,fixed,label,side,window,point:[...point,zTop].map(round),lift:round(delta),boardZ:round(seat+delta),overlap:round(overlap),metric});
  }
  function pins(body,ring){
   s.pins.forEach(([x,y,r],i)=>{
    const center=[x,y];let d=-C.signed(ring,center);
    if(body===boardBody){
     for(const h of g.holes)d=Math.max(d,h.r-Math.hypot(h.x-x,h.y-y));
     for(const cut of g.cutouts)d=Math.max(d,C.signed(cut,center));
    }
    const fixed='pin'+i,name='定位柱 '+(i+1),margin=d-r;
    let point=center;
    if(margin<=R+eps&&d>0){
     point=edgePoint(ring,center);
     if(body===boardBody){
      for(const h of g.holes){
       const dist=Math.hypot(x-h.x,y-h.y);
       if(h.r-dist===d)point=dist?[h.x+h.r*(x-h.x)/dist,h.y+h.r*(y-h.y)/dist]:[x+h.r,y];
      }
      for(const cut of g.cutouts)if(C.signed(cut,center)===d)point=edgePoint(cut,center);
     }
    }
    if(margin<=eps)record(body,fixed,name,seat+pin,-margin,point,'径向干涉');
    if(R>0&&Math.abs(margin-R)<=eps&&body.lo<=seat-relief+eps){pending.add(body.ref+' 与'+name+' 台肩边界相切，请核对公差。');return}
    if(margin>=-eps&&R>0&&margin<R-eps){
     const m=clamp(margin,0,R),lip=seat-relief+R-Math.sqrt(Math.max(0,2*R*m-m*m));
     record(body,fixed,name+' · 台肩',lip,lip-body.lo,point,'落座高度差');
    }
   });
  }
  wallTest(boardBody,g.outline);pins(boardBody,g.outline);
  if(!models.length)pending.add('工程没有可用的元件外形，当前只能检查板体。');
  if(pcb.skipped>0||Object.values(board.skipped||{}).some(Number))pending.add('板图有未解析图元，请核对是否影响装入。');
  if(state.opts.reviewWindow===true||state.opts.reviewWindow?.length)pending.add('换板后需重新核对窗口及高度。');
  for(const m of models){
   const ref=m.ref||m.id||'未命名元件';
   if(seen.has(ref))pending.add('重复位号 '+ref+'，请核对封装。');seen.add(ref);
   const rings=partRings(m);
   if(!rings.length||![1,2].includes(m.layer)||!rings.every(validRing)){
    pending.add(ref+' 缺少可靠外形或安装面。');continue;
   }
   const valid=finite(m.height)&&m.height>0&&m.height<=100;
   if(!valid){missing.push(ref);continue}
   const body={ref,id:'part'+shown.length,lo:m.layer===2?seat-m.height:top,hi:m.layer===2?seat:top+m.height};
   lowest=Math.min(lowest,body.lo);shown.push({...m,outline:rings});
   for(const raw of rings){
    const ring=raw.map(([x,y])=>[x+dx,y+dy]);
    wallTest(body,ring);pins(body,ring);
    if(m.layer!==2)continue;
    p.proposal.ribs.forEach((box,i)=>{
     const q=clipBox(ring,box);if(!q.length)return;
     if(Math.abs(C.area(q))<=eps){pending.add(ref+' 与支撑边界相切。');return}
     const label=(state.opts.pads||[]).some(a=>a.every((v,k)=>Math.abs(v-box[k])<eps))?'支撑台':'支撑筋';
     record(body,'rib'+i,label+' '+(i+1),seat,seat-body.lo,q[0],'落座高度差');
    });
    if(body.lo<=eps){
     const q=crossing(ring,{bounds,radius}).point;
     if(q)record(body,'floor','内腔底板',0,-body.lo,q,'底面超深');else pending.add(ref+' 的底板投影需复核。');
    }
   }
  }
  for(const a of pcb.mountingRefs||[])if(!a.ref||!seen.has(a.ref))pending.add((a.ref||'未命名元件')+' 缺少封装外形。');
  if((pcb.mountingRefs?.length||0)>models.length)pending.add('已登记的元件未全部关联到封装。');
  if(missing.length)pending.add(missing.length+' 个元件缺少可靠高度。');
  const start=round(Math.max(0,Math.max(wall,seat+pin)-lowest)+Math.max(9,.23*board.height));
  return {report:result(start),models:shown};
 }
 // A controlled, explicit one-part assembly. The socket envelope is independent
 // of the plug envelope used by the existing window test. No PCB files change.
 function sample(e,strategies,short=false){
  const opts={inset:.2,net:.18,minWall:1,ref:'RV1'},seed=Solve.run(e.pcb,e.src,opts,strategies),q=Ports.anchors(e.pcb).find(v=>v.ref==='J1');
  const gap=short ? .25 : -1,front=seed.s.bounds[2]+gap,back=seed.s.bounds[2]+6.2;
  const [dx,dy]=seed.board.shift,x=q.x+dx,y=q.y+dy;
  const part={ref:'J1',layer:1,kind:'J',x:x-dx,y:(front+back)/2-dy,w:8.8,h:back-front,height:3.6,angle:0,title:'J1 模拟母座',heightSource:'演示假设'};
  const pcb={...e.pcb,componentModels:[part]};
  const port=Ports.align(pcb,seed.s,{...Ports.defaults,side:'B',source:q.source,ref:'J1',mode:'trial',face:round(y-front)});
  const state=Solve.run(pcb,e.src,{...opts,port},strategies),p=state.candidates.find(v=>v.id==='area');
  if(!p?.pass)throw Error('请核对演示板和开孔条件。');
  return {state,p,z:{floor:1.6,seatHeight:port.seat,wallHeight:port.wall,pinHeight:2.6},front,back};
 }
 return {check,partRings,validRing,sample};
})();
if(typeof module!=='undefined')module.exports=FBInsertion;
