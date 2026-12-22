'use strict';
const fbMate=(()=>{
 const C=typeof module==='undefined'?contour:require('./outline').contour,CAD=typeof module==='undefined'?fbCaseCAD:require('./case-dxf');
 const {round,need}=CAD,pt=(p,i)=>p[(i+1)%p.length],clamp=(v,l,h)=>Math.max(l,Math.min(v,h)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 // Keep exact engineering values when two decimals would hide a tolerance violation.
 function dimension(v,minimum=2){
  const x=round(v),short=x.toFixed(minimum);
  return +short===x?short:x.toFixed(8).replace(/0+$/,'');
 }
 function projection(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],s=clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1),0,1);return [a[0]+s*x,a[1]+s*y]}
 function xy(poly,s){
  const [l,r,b,t]=s.bounds,R=s.radius;let best={value:Infinity},cross=false;
  function take(d,p,q){if(d<best.value)best={value:d,at:p,wall:q}}
  if(R!=null){ // Negative of signed distance to a convex rounded box is concave along any segment.
   for(const p of poly){const [x,y]=p,u=clamp(x,l+R,r-R),v=clamp(y,b+R,t-R),d=Math.hypot(x-u,y-v);
    if(d)take(R-d,p,[u+R*(x-u)/d,v+R*(y-v)/d]);else for(const q of [[l,y],[r,y],[x,b],[x,t]])take(dist(p,q),p,q)
   }
  }else{ // Arbitrary simple polygons. Detect edge crossings even when every PCB vertex is inside.
   const wall=s.points;
   for(let i=0;i<poly.length;i++){
    const a=poly[i],b=pt(poly,i),events=[0,1];let local=Infinity,q;
    for(let j=0;j<wall.length;j++){
     const u=wall[j],v=pt(wall,j),d=C.pointSeg(a,u,v);if(d<local){local=d;q=projection(a,u,v)}
     const e=C.pointSeg(u,a,b);if(e<best.value)take(e,projection(u,a,b),u);
     if(C.intersect(a,b,u,v)){
      cross=true;const x=b[0]-a[0],y=b[1]-a[1],dx=v[0]-u[0],dy=v[1]-u[1],den=x*dy-y*dx;
      if(Math.abs(den)>1e-14)events.push(clamp(((u[0]-a[0])*dy-(u[1]-a[1])*dx)/den,0,1));
     }
    }
    take(C.signed(wall,a)<0?-local:local,a,q);
    if(events.length>2){events.sort((a,b)=>a-b);for(let j=1;j<events.length;j++){const k=(events[j]+events[j-1])/2,P=[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],d=C.signed(wall,P);if(d<0)take(d,P,null)}}
   }
   if(cross&&best.value>0)best.value=0;
  }
  const goal=s.rules.EDGE_MIN,err=(s.curved||poly.length>4)?0.002:0;
  const value=round(best.value),ok=value<0?false:goal==null||Math.abs(value-goal)<err?null:value>=goal;
  return {...best,value,ok,goal:goal??null,approx:R==null&&value<0,cross,err};
 }
 function seat(pins,holes,s){
  const used=new Set(),items=pins.map(([x,y,r])=>{
   const sorted=holes.map(h=>({...h,offset:Math.hypot(h.x-x,h.y-y)})).sort((a,b)=>a.offset-b.offset),h=sorted[0];
   if(!h||h.offset>=h.r||sorted[1]?.offset===h.offset)return {x,y,r,ok:false,why:'没有唯一对应的圆孔'};
   const k=holes.findIndex(a=>a.x===h.x&&a.y===h.y);if(used.has(k))return {x,y,r,ok:false,why:'多柱对应同一个孔'};used.add(k);
   const radial=round(h.r-r-h.offset),R=s.fillet,base={x,y,r,hole:h.id,holeR:h.r,offset:round(h.offset),radial};
   if(radial<0)return {...base,ok:false,why:'柱直段与孔壁干涉'};
   if(R==null||s.relief==null)return {...base,ok:null,why:'缺 FB_ROOT 或 FB_SEAT'};
   if(R===0)return {...base,required:0,lift:0,ok:radial>0?true:null,why:radial>0?'直柱与孔壁分开':'孔柱恰好相切，需核对公差'};
   const required=radial>=R?0:R-Math.sqrt(Math.max(0,2*radial*R-radial**2)),lift=round(Math.max(0,required-s.relief));
   return {...base,required:round(required),lift,ok:lift===0,why:lift?'孔口先碰柱根':'柱根已避开孔口'}
  });items.sort((a,b)=>(b.lift??(b.ok===false?Infinity:-1))-(a.lift??(a.ok===false?Infinity:-1)));
  return {items,ok:items.some(q=>q.ok===false)?false:!items.length||items.some(q=>q.ok==null)?null:true};
 }
 const pointBox=([x,y],[l,r,b,t])=>Math.hypot(Math.max(0,l-x,x-r),Math.max(0,b-y,y-t));
 function lineBox(a,b,box){let d=Math.min(pointBox(a,box),pointBox(b,box));if(d===0)return 0;const p=C.box(box);for(let i=0;i<4;i++){if(C.intersect(a,b,p[i],pt(p,i)))return 0;d=Math.min(d,C.pointSeg(p[i],a,b))}return d}
 function rib(g,s){const rects=s.ribs,goal=s.rules.RIB_MIN,keys=g.keys.map(k=>({...k,in:rects.some(b=>pointBox([k.x,k.y],b)<1e-7)}));
  const check=arr=>{let m=null,hits=0;for(const o of arr){let d=Infinity;for(const box of rects)d=Math.min(d,o.u==null?pointBox([o.x,o.y],box):lineBox([o.x,o.y],[o.u,o.v],box));if(!isFinite(d))continue;d=round(d-o.w/2);if(d<0||d<goal)hits++;if(!m||d<m.value)m={net:o.net,x:o.x,y:o.y,value:d}}return {min:m,count:arr.length,hits}};
  const lines=check(g.bottom),vias=check(g.vias),has=lines.min||vias.min;
  const ok=lines.hits||vias.hits||rects.length&&keys.some(k=>!k.in)?false:goal==null||!has||!keys.length||!lines.min||!vias.min?null:true;
  return {lines,vias,keys,ok,goal:goal??null};
 }
 function limit(th,s){const {PCB_TOL:p,STOP_TOL:q,GAP_MIN:l,GAP_MAX:h,SPLIT:k}=s.rules;
  const wait=why=>({ok:null,why,groups:[]});if(th==null)return wait('工程未给出板厚');if([p,q,l,h,s.stop].some(x=>x==null))return wait('缺少支撑面、限位线或公差要求');
  if(s.hasSecond!==(k!=null))return wait('分组选配须同时给出 FB_STOP2 和 SPLIT');const a=round(th-p),b=round(th+p);if(a<=0||s.stop<=q||s.hasSecond&&s.stop2<=q)return wait('公差超过名义尺寸');
  if(k!=null&&!(a<k&&k<b))return wait('分界值超出当前板厚范围');
  const groups=(k==null?[[a,b,s.stop]]:[[a,k,s.stop],[k,b,s.stop2]]).map(([from,to,stop])=>{const low=round(stop-q-to),high=round(stop+q-from);return {from,to,stop,low,high,ok:low>=l&&high<=h}});
  return {ok:groups.every(g=>g.ok),groups,goal:[l,h]};
 }
 function solve(pcb,s){
  const bounds=C.bounds(pcb.outline),[l,r,b,t]=bounds,thickness=pcb.thickness??null,shift=s.datum?[round(s.datum[0]-l),round(s.datum[1]-b)]:null;
  const [dx,dy]=shift||[0,0],move=o=>({...o,x:round(o.x+dx),y:round(o.y+dy),...(o.u==null?{}:{u:round(o.u+dx),v:round(o.v+dy)})});
  const g={cutouts:(pcb.cutouts||[]).map(r=>r.map(([x,y])=>[x+dx,y+dy])),outline:pcb.outline.map(([x,y])=>[x+dx,y+dy]),holes:pcb.mounting.map(move),vias:pcb.vias.map(move),bottom:pcb.lines.filter(z=>z.layer===2).map(move),top:pcb.lines.filter(z=>z.layer===1).map(move),keys:(pcb.mountingRefs||[]).filter(k=>/^SW\d+$/i.test(k.ref)&&k.layer===1&&Number.isFinite(k.x)&&Number.isFinite(k.y)).map(({ref,x,y})=>move({ref,x,y}))};
  const results={xy:shift?xy(g.outline,s):{ok:null},seat:shift?seat(s.pins,g.holes,s):{ok:null,items:[]},rib:shift?rib(g,s):{ok:null,keys:[]},limit:limit(thickness,s)};
  return {results,g,board:{width:round(r-l),height:round(t-b),bounds,thickness,holes:g.holes.length,...(g.cutouts.length?{cutoutCount:g.cutouts.length}:{}),skipped:pcb.omitted||{},shift,format:pcb.format,board:pcb.boardSource??null},shell:s};
 }
 // Only geometry is accepted. No pass/fail flag or replacement tolerances are trusted.
 function candidate(s,raw){
  need(typeof raw==='string'&&new TextEncoder().encode(raw).length<=16000,'提案超过 16 KB');
  const p=JSON.parse(raw);need(p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length&&Object.keys(p).every(k=>['radius','relief','ribs','limit'].includes(k)),'只接受 radius、relief、ribs、limit 四类尺寸，禁止传入结论或改写要求');
  const t=structuredClone(s),valid=x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<10000;
  need(t.radius!=null&&t.datum,'仅支持有基准点的标准圆角矩形或矩形改图');
  if('radius' in p){need(valid(p.radius),'圆角须为数字');t.radius=p.radius}
  if('relief' in p){if(t.fillet===0)need(p.relief===0,'直柱不允许下沉');need(t.fillet!=null&&t.relief!=null&&valid(p.relief)&&p.relief>=0&&p.relief<=t.fillet,'缺柱根剖面，或下沉超出 0 至圆角半径');t.relief=p.relief}
  if('ribs' in p){need(t.ribs.length&&Array.isArray(p.ribs)&&p.ribs.length&&p.ribs.length<=64&&p.ribs.every(b=>Array.isArray(b)&&b.length===4&&b.every(valid)&&b[0]<b[1]&&b[2]<b[3]&&t.ribs.some(([l,r,d,u])=>b[0]>=l-1e-7&&b[1]<=r+1e-7&&b[2]>=d-1e-7&&b[3]<=u+1e-7)),'接触面须在原矩形范围内，依次给出左、右、下、上坐标');t.ribs=p.ribs}
  if('limit' in p){need(t.stop!=null&&Array.isArray(p.limit)&&[1,3].includes(p.limit.length)&&p.limit.every(x=>valid(x)&&x>0&&x<100),'限位写为 [净高] 或 [薄组净高,分界板厚,厚组净高]');t.stop=p.limit[0];t.stop2=p.limit[2]??null;delete t.rules.SPLIT;if(t.stop2!=null)t.rules.SPLIT=p.limit[1]}
  need((t.fillet==null)===(t.relief==null)&&(!s.hasSecond||s.stop2!=null)&&!(t.seat==null&&s.entities.FB_STOP),'剖面不完整，请先在原图补齐');
  const text=CAD.write(t),shell=CAD.read(text);
  if(shell.outer){need(shell.points.every(p=>C.signed(shell.outer,p)>.002),'内腔触及或越过参考外轮廓，请重新选取尺寸');
   for(let i=0;i<shell.outer.length;i++)for(let j=0;j<shell.points.length;j++)need(!C.intersect(shell.outer[i],pt(shell.outer,i),shell.points[j],pt(shell.points,j)),'内腔穿过参考外轮廓')}
  need(!s.pins.some(([x,y,r])=>C.signed(shell.points,[x,y])<r),'内腔与定位柱重叠');return {text,shell,proposal:p};
 }
 return {solve,candidate,xy,lineBox,limit,dimension};
})();
if(typeof module!=='undefined')module.exports=fbMate;
