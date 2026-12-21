// Closed, simple contours in mm. Preserve both the actual contour and its envelope.
const contour=(()=>{
 const eps=1e-8,cap=2048;
 const cross=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x);
 const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v);
 function pointSeg([x,y],[u,v],[a,b]){
  const dx=a-u,dy=b-v,t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(x-u-t*dx,y-v-t*dy);
 }
 function intersect(a,b,c,d){
  if(Math.max(a[0],b[0])+eps<Math.min(c[0],d[0])||Math.max(c[0],d[0])+eps<Math.min(a[0],b[0])||Math.max(a[1],b[1])+eps<Math.min(c[1],d[1])||Math.max(c[1],d[1])+eps<Math.min(a[1],b[1]))return false;
  const p=cross(a,b,c),q=cross(a,b,d),r=cross(c,d,a),s=cross(c,d,b);
  return (p*q<0&&r*s<0)||pointSeg(a,c,d)<eps||pointSeg(b,c,d)<eps||pointSeg(c,a,b)<eps||pointSeg(d,a,b)<eps;
 }
 function area(p){return p.reduce((s,a,i)=>s+cross([0,0],a,p[(i+1)%p.length]),0)/2}
 function clean(points){
  if(!Array.isArray(points)||points.length<3||points.length>cap+1||points.some(a=>a.length!==2||a.some(x=>!Number.isFinite(x)||Math.abs(x)>1e5)))throw Error('板框须有 3 至 2048 个有限顶点');
  const p=points.slice();if(distance(p[0],p.at(-1))<eps)p.pop();
  if(p.length>cap||p.length<3)throw Error('板框顶点数量无效');
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length],c=p[(i+2)%p.length];
   if(distance(a,b)<eps||pointSeg(a,b,c)<eps||pointSeg(c,a,b)<eps)throw Error('板框含零长边或折返重叠');
   for(let j=i+2;j<p.length;j++)if((i||j!==p.length-1)&&intersect(a,b,p[j],p[(j+1)%p.length]))throw Error('板框自交或边界相切');
  }
  if(Math.abs(area(p))<eps)throw Error('板框面积为零');
  if(area(p)<0)p.reverse();return p;
 }
 function bounds(p){const x=p.map(a=>a[0]),y=p.map(a=>a[1]);return [Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)]}
 function box([l,r,b,t]){return [[l,b],[r,b],[r,t],[l,t]]}
 function signed(p,a){let inside=false,d=Infinity;const [x,y]=a;
  for(let i=0;i<p.length;i++){const u=p[i],v=p[(i+1)%p.length];d=Math.min(d,pointSeg(a,u,v));if((u[1]>y)!==(v[1]>y)&&x<(v[0]-u[0])*(y-u[1])/(v[1]-u[1])+u[0])inside=!inside}
  return inside?d:-d;
 }
 function same(a,b,tol=.002){
  // Discard redundant points on a straight run, then compare the whole perimeter in order.
  const simple=p=>p.filter((q,i)=>pointSeg(q,p[(i+p.length-1)%p.length],p[(i+1)%p.length])>1e-5);
  const m=simple(a),n=simple(b);if(!m.length||m.length!==n.length)return false;
  return n.some((q,i)=>distance(q,m[0])<=tol&&m.every((r,j)=>distance(r,n[(i+j)%n.length])<=tol));
 }
 function fromPCB(path,convert=x=>x*.0254){
  const invalid=()=>{throw Error('板框须为闭合 POLY，支持直线、ARC 和整圆')};
  if(!Array.isArray(path)||path.length<4)invalid();
  const scaled=x=>{if(!Number.isFinite(x))invalid();return convert(x)};
  const points=[];
  if(path[0]==='CIRCLE'&&path.length===4){curve(points,scaled(path[1]),scaled(path[2]),scaled(path[3]),0,2*Math.PI);return clean(points)}
  let x=scaled(path[0]),y=scaled(path[1]),i=2;
  while(i<path.length){
   const op=path[i++];if(!['L','ARC'].includes(op)||i>=path.length||typeof path[i]!=='number')invalid();
   do{
    const angle=op==='ARC'?path[i++]:0,ex=scaled(path[i++]),ey=scaled(path[i++]);
    if(op==='L')points.push([x,y]);else{
     if(!Number.isFinite(angle)||Math.abs(angle)>=360||Math.abs(angle)<1e-8)invalid();
     const a=angle*Math.PI/180,k=.5/Math.tan(a/2),cx=(x+ex)/2-(ey-y)*k,cy=(y+ey)/2+(ex-x)*k;
     curve(points,cx,cy,Math.hypot(x-cx,y-cy),Math.atan2(y-cy,x-cx),a);
    }
    if(points.length>cap)invalid();x=ex;y=ey;
   }while(typeof path[i]==='number');
  }
  if(Math.hypot(x-scaled(path[0]),y-scaled(path[1]))>.005)invalid();return clean(points);
 }
 function curve(out,x,y,r,start,angle){
  if(![x,y,r,start,angle].every(Number.isFinite)||r<=0||r>1e5)throw Error('Outline 圆弧参数无效');
  const sections=Math.ceil(Math.abs(angle)/Math.min(Math.PI/16,2*Math.acos(Math.max(-1,1-.0008/r))));
  const count=Math.abs(angle)===2*Math.PI?Math.ceil(sections/4)*4:Math.max(1,sections);
  if(out.length+count>cap)throw Error('离散后轮廓超过 2048 点');
  for(let i=0;i<count;i++){const a=start+angle*i/count;out.push([x+r*Math.cos(a),y+r*Math.sin(a)])}
 }
 // Assemble a single, unbranched loop from unordered AutoCAD edges. No gap filling.
 function joinEdges(edges){
  const matches=(a,b)=>distance(a,b)<=1e-6;
  const rest=edges.slice(),path=rest.pop().slice();
  while(rest.length){
   const end=path.at(-1);
   if(matches(end,path[0]))throw Error('Outline 含多个轮廓或重复线段');
   let which=-1,reverse;
   for(let i=0;i<rest.length;i++){
    const a=matches(end,rest[i][0]),b=matches(end,rest[i].at(-1));
    if(!a&&!b)continue;
    if(which>=0||a&&b)throw Error('Outline 端点有分叉或重叠');
    which=i;reverse=b;
   }
   if(which<0)throw Error('Outline 边没有连成单一闭合板框，请检查端点');
   const piece=rest.splice(which,1)[0];if(reverse)piece.reverse();
   path.push(...piece.slice(1));
   if(path.length>cap+1)throw Error('板框过于复杂');
  }
  if(!matches(path[0],path.at(-1)))throw Error('Outline 端点未闭合');
  return clean(path.slice(0,-1));
 }
 function read(text){
  const edges=[];let count=0;
  const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(s=>s.trim());let section='',type='',fields=[],found,curved=false;
  function finish(){
   const values=k=>fields.filter(([key])=>key===k).map(([,v])=>v),val=k=>values(k)[0];
   if(type==='SECTION')section=val('2');if(type==='ENDSEC')section='';
   if(section!=='ENTITIES'||val('8')?.toUpperCase()!=='OUTLINE')return;
   if(found)throw Error('仅支持一个外轮廓，暂不支持内槽或多轮廓');
   for(const [key,v] of fields){if(['38','39','41','43','210','220','67'].includes(key)&&(!v||Number(v)!==0))throw Error('板框要求零宽、零标高的 XY 模型空间图元');if(key==='230'&&Number(v)!==1)throw Error('轮廓须位于 XY 平面')}
   const p=[];
   if(type==='LINE'||type==='ARC'){
    const num=k=>{if(!val(k)||values(k).length!==1||!Number.isFinite(+val(k)))throw Error('板框端点或弧参数无效');return +val(k)};
    if(+(val('30')??0)!==0||+(val('31')??0)!==0)throw Error('板框边须位于 XY 平面');
    const x=num('10'),y=num('20');
    if(type==='LINE')p.push([x,y],[num('11'),num('21')]);
    else{
     const r=num('40'),start=num('50'),end=num('51'),delta=(end-start+360)%360;
     if(start<0||start>360||end<0||end>360||delta<=0)throw Error('板框圆弧角度无效，整圆请用 CIRCLE');
     const rad=Math.PI/180;curve(p,x,y,r,start*rad,delta*rad);
     p.push([x+r*Math.cos(end*rad),y+r*Math.sin(end*rad)]);curved=true;
    }
    count+=p.length-1;if(count>cap||distance(p[0],p.at(-1))<=1e-6)throw Error('Outline 线段过多或长度无效');
    edges.push(p);return;
   }
   if(edges.length)throw Error('仅支持一个外轮廓，暂不支持内槽或多轮廓');
   if(type==='CIRCLE'){
    if(+(val('30')??0)!==0||!val('10')||!val('20'))throw Error('板框须位于 XY 平面');
    curve(p,+val('10'),+val('20'),+val('40'),0,2*Math.PI);curved=true;
   }else{
    if(type!=='LWPOLYLINE'||!['1','129'].includes(val('70'))||values('40').some(n=>+n!==0))throw Error('Outline 层需要闭合多段线、圆或连成一圈的直线和圆弧');
    const vertices=[];
    for(const [k,v] of fields){
     if(!['10','20','42'].includes(k))continue;
     if(!v||!Number.isFinite(+v))throw Error('Outline 坐标不完整');
     if(k==='10')vertices.push({x:+v});else {const q=vertices.at(-1),a=k==='20'?'y':'bulge';if(!q||q[a]!==undefined)throw Error('Outline 坐标次序错误');q[a]=+v}
    }
    if(vertices.length!==+val('90')||vertices.length>cap||vertices.length<2||vertices.some(q=>q.y===undefined))throw Error('Outline 顶点数不符');
    for(let i=0;i<vertices.length;i++){
     const {x,y,bulge:g}=vertices[i],{x:u,y:v}=vertices[(i+1)%vertices.length];
     if(!g){p.push([x,y]);continue}
     const k=(1-g*g)/(4*g),cx=(x+u)/2-(v-y)*k,cy=(y+v)/2+(u-x)*k;
     curve(p,cx,cy,Math.hypot(x-cx,y-cy),Math.atan2(y-cy,x-cx),4*Math.atan(g));curved=true;
    }
   }
   found=clean(p);
  }
  for(let i=0;i<lines.length;i+=2){if(lines[i]==='0'){finish();type=lines[i+1];fields=[]}else fields.push([lines[i],lines[i+1]])}
  finish();if(edges.length)found=joinEdges(edges);if(!found)throw Error('未找到 Outline 板框');return {points:found,curved};
 }
 // Signed clearance of a circular footprint to the nearest material boundary.
 // The exterior and an opening have opposite inside/outside conventions.
 function materialGap(outline,cutouts,center,radius){
  let gap=signed(outline,center)-radius,cutout=null;
  for(const [i,ring] of (cutouts||[]).entries()){
   const here=-signed(ring,center)-radius;
   if(here<gap){gap=here;cutout=i+1}
  }
  return {gap,cutout};
 }
 // A compound path with even-odd fill works with either winding of the screen transform.
 function facePath(outline,cutouts=[],X=x=>x,Y=y=>y){
  return [outline,...cutouts].map(r=>'M'+r.map(([x,y])=>X(x)+','+Y(y)).join('L')+'Z').join('');
 }
 return {materialGap,facePath,read,fromPCB,joinEdges,curve,clean,area,bounds,signed,pointSeg,intersect,same,box};
})();
function bounds(p){return contour.bounds(contour.clean(p))}
function compareOutline(data,text,drawing=contour.read(text)){
 const b=data.value;
 if(!data.ok||b.unit!=='mil'||b.origin.offsetX!==0||b.origin.offsetY!==0||!/^\s*\$INSUNITS\s+70\s+4\s*$/m.test(text))throw Error('检查坐标原点和单位');
 if(b.outline.length!==1)throw Error('需要单一 PCB 外轮廓');
 const pcb=contour.fromPCB(b.outline[0]),cad=drawing.points;
 const metrics=([l,r,b,t])=>[l,r,b,t,r-l,t-b];
 const ref=metrics(contour.bounds(pcb)),actual=metrics(contour.bounds(cad));
 const rows=['左边','右边','下边','上边','宽度','高度'].map((name,i)=>{
  const delta=actual[i]-ref[i];return {name,pcb:ref[i],cad:actual[i],delta,changed:Math.abs(delta)>.002};
 });
 if(!contour.same(pcb,cad)&&(!contour.same(cad,contour.box(actual))||!contour.same(pcb,contour.box(ref))))rows.push({name:'外形不同',changed:true,delta:null,pcb:null,cad:null});
 return rows;
}
if(typeof module!=='undefined')module.exports={compareOutline,bounds,contour};

