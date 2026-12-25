'use strict';
// Orthographic, depth-buffered preview. No GPU or remote assets required.
const FBStructure=(()=>{
 const circle=(x,y,r,n=40)=>Array.from({length:n},(_,i)=>{const a=2*Math.PI*i/n;return [x+r*Math.cos(a),y+r*Math.sin(a)]});
 // Trapezoids between successive Y events. The even-odd rule keeps both the
 // cavity and internal PCB loops open regardless of their winding direction.
 function surface(rings,triangle){
  const edges=[],levels=new Set();
  for(const ring of rings)for(let i=0;i<ring.length;i++){
   let [x,y]=ring[i],[u,v]=ring[(i+1)%ring.length];
   if(y===v)continue;
   if(y>v)[x,u,y,v]=[u,x,v,y];
   levels.add(y);levels.add(v);edges.push({x,y,v,k:(u-x)/(v-y)});
  }
  const at=(e,y)=>e.x+(y-e.y)*e.k,ys=[...levels].sort((a,b)=>a-b);
  edges.sort((a,b)=>a.y-b.y);let active=[],j=0;
  for(let i=1;i<ys.length;i++){
   const y=ys[i-1],v=ys[i],mid=(y+v)/2;
   while(j<edges.length&&edges[j].y<=y)active.push(edges[j++]);
   active=active.filter(e=>e.v>y).sort((a,b)=>at(a,mid)-at(b,mid));
   for(let k=1;k<active.length;k+=2){
    const a=active[k-1],b=active[k],p=[at(a,y),y],q=[at(b,y),y],r=[at(b,v),v],s=[at(a,v),v];
    triangle(p,q,r);triangle(p,r,s);
   }
  }
 }
 const C=typeof module==='undefined'?contour:require('../outline').contour;
 const defaults={floor:1.6,seatHeight:3,wallHeight:8,pinHeight:2.6};
 const labels={floor:'底板厚度',seatHeight:'支撑筋高',wallHeight:'侧壁高',pinHeight:'柱顶高出支撑面'};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=v=>{const d=Math.hypot(...v);return v.map(x=>x/d)};
 function mesh(state,p,z,pose,walls,parts=true,motion=null){
  const {s,g,board,pcb}=state,{floor,pinHeight:pin}=z;let {seatHeight:seat,wallHeight:wall}=z;
  const summary=p.r?.port,openings=walls?(summary?.items||(summary?[summary]:[])).filter(a=>a.cut):[];
  if(s.port){seat=s.port.seat;wall=s.port.wall}
  const tris=[],up=[0,0,1],down=[0,0,-1];
  const add=(a,b,c,n,rgb)=>{if(tris.length>=180000)throw Error('图元较多，请切回平面图查看');tris.push([a,b,c,n,rgb])};
  const face=(rings,h,col,n=up)=>surface(rings,(a,b,c)=>add([...a,h],[...b,h],[...c,h],n,col));
  // Subdivide each wall skin at every opening edge. Remove all covered Z intervals.
  function quad(A,B,C,D,n,col){add(A,B,C,n,col);add(A,C,D,n,col)}
  function wallPoint(k,u,v,h){return k?[v,u,h]:[u,v,h]}
  function strip(a,b,f,g,n,col){
   const k=Math.abs(a[0]-b[0])>1e-6?0:1,v=a[1-k];
   if(Math.abs(v-b[1-k])>1e-6)return false;
   const lo=Math.min(a[k],b[k]),hi=Math.max(a[k],b[k]);
   const holes=openings.filter(w=>w.axisId===k&&Math.min(Math.abs(v-w.inside),Math.abs(v-w.outside))<1e-6&&w.box[1]>lo&&w.box[0]<hi).map(w=>w.box).sort((a,b)=>a[2]-b[2]);
   if(!holes.length)return false;
   const edges=[...new Set([lo,hi,...holes.flatMap(([l,r])=>[Math.max(l,lo),Math.min(r,hi)])])].sort((a,b)=>a-b);
   const point=(u,h)=>wallPoint(k,u,v,h);
   for(let i=1;i<edges.length;i++){
    const x=edges[i-1],y=edges[i];let bottom=f;
    function fill(top){if(top>bottom)quad(point(x,bottom),point(y,bottom),point(y,top),point(x,top),n,col)}
    for(const [l,r,z,t] of holes)if(x<r&&y>l){fill(z);bottom=Math.max(bottom,t)}
    fill(g);
   }
   return true;
  }
  function reveals(w){
   const [l,r,b,t]=w.box,edge=[0,0,0],color=[56,100,136];edge[w.axisId]=1;
   const loop=[[l,b],[r,b],[r,t],[l,t]];
   for(const [i,n] of [up,edge.map(v=>-v),down,edge].entries()){
    const pt=(j,v)=>wallPoint(w.axisId,loop[j][0],v,loop[j][1]),k=(i+1)%4;
    quad(pt(i,w.outside),pt(k,w.outside),pt(k,w.inside),pt(i,w.inside),n,color);
   }
  }
  function sides(ring,h,t,col,inside=false,next=ring,skin=false){
   const winding=ring.reduce((sum,[x,y],i)=>{const [u,v]=ring[(i+1)%ring.length];return sum+x*v-y*u},0);
   const sign=(inside?-1:1)*Math.sign(winding);
   for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length,a=[...ring[i],h],b=[...ring[j],h],c=[...next[j],t],d=[...next[i],t];
    let n=cross(b.map((x,k)=>x-a[k]),d.map((x,k)=>x-a[k]));if(!Math.hypot(...n))continue;
    n=unit(n).map(x=>x*sign);
    if(skin&&openings.length&&strip(a,b,h,t,n,col))continue;
    add(a,b,c,n,col);add(a,c,d,n,col);
   }
  }
  const solid=(ring,h,t,top,side)=>{face([ring],t,top);sides(ring,h,t,side)};
  const shell=[163,182,201],inside=[138,162,184],post=[235,151,62];
  const mark=(start,id)=>{
   if(!motion?.hit||![motion.hit.fixed,motion.hit.moving].includes(id))return;
   for(let i=start;i<tris.length;i++)tris[i][4]=[239,62,40];
  };
  face([s.outer],-floor,[136,157,178],down);face([walls?p.outline:s.outer],0,[219,229,239]);
  mark(0,'floor');const wallStart=tris.length;
  sides(s.outer,-floor,walls?wall:0,shell,false,s.outer,true);
  if(walls){face([s.outer,p.outline],wall,[195,210,223]);sides(p.outline,0,wall,inside,true,p.outline,true);for(const w of openings)reveals(w)}
  if(motion?.hit?.fixed==='wall'){
   const h=motion.hit,w=openings.find(a=>a.ref===h.window);
   if(w){
    const k=w.axisId,[l,r,,t]=w.box,a=w.outside,b=w.inside,n=[0,0,0];n[1-k]=Math.sign(a-b);
    const at=(u,v,z)=>wallPoint(k,u,v,z),red=[238,63,30];
    quad(at(l,a,wall+.008),at(r,a,wall+.008),at(r,b,wall+.008),at(l,b,wall+.008),up,red);
    for(const [v,dir] of [[a,1],[b,-1]]){const p=v+dir*n[1-k]*.008;quad(at(l,p,t),at(r,p,t),at(r,p,wall),at(l,p,wall),n.map(x=>x*dir),red)}
   }else mark(wallStart,'wall');
  }
  let ribIndex=0,pinIndex=0;
  for(const box of p.proposal.ribs){const start=tris.length;solid(C.box(box),0,seat,[49,190,155],[25,153,129]);mark(start,'rib'+ribIndex++)}
  for(const [x,y,r] of s.pins){
   const start=tris.length,key='pin'+pinIndex++;
   const R=s.fillet,root=seat-p.proposal.relief;
   if(R===0){solid(circle(x,y,r),0,seat+pin,[255,189,96],post);mark(start,key);continue}
   let a=circle(x,y,r+R),h=root;
   if(h>0)sides(a,0,h,post);
   for(let i=1;i<=12;i++){
    const angle=Math.PI*i/24,t=root+R*(1-Math.cos(angle)),b=circle(x,y,r+R*(1-Math.sin(angle)));
    sides(a,h,t,post,false,b);a=b;h=t;
   }
   solid(a,h,seat+pin,[255,189,96],post);mark(start,key);
  }
  if(motion)motion.split=tris.length;
  if(pose!=='case'){
   const bottom=pose==='split'?Math.max(wall,seat+pin)+Math.max(10,.26*board.height):seat;
   const top=bottom+board.thickness,holes=[...g.cutouts,...g.holes.map(o=>circle(o.x,o.y,o.r))],rings=[g.outline,...holes];
   face(rings,top,[34,121,182]);face(rings,bottom,[28,104,158],down);
   sides(g.outline,bottom,top,[40,82,118]);for(const hole of holes)sides(hole,bottom,top,[127,167,183],true);
   for(const [list,H,n] of [[g.top,top+.002,up],[g.bottom,bottom-.002,down]])for(const {x,y,u,v,w} of list){
    const l=Math.hypot(x-u,y-v);if(!l||!w)continue;
    const dx=(y-v)*w/(2*l),dy=(u-x)*w/(2*l);
    const a=[x+dx,y+dy,H],b=[u+dx,v+dy,H],c=[u-dx,v-dy,H],d=[x-dx,y-dy,H],col=[93,174,215];
    add(a,b,c,n,col);add(a,c,d,n,col);
   }
   for(const via of g.vias)for(const [h,n] of [[top+.004,up],[bottom-.004,down]]){
    const ring=circle(via.x,via.y,via.w/2,10);
    for(let j=0;j<10;j++)add([via.x,via.y,h],[...ring[j],h],[...ring[(j+1)%10],h],n,[235,189,101]);
   }
   // Draw only components with a known, explicit height. The outline is a
   // simplified footprint envelope and is shown as a structural aid.
   const pcbBounds=pcb?.outline?.length?C.bounds(pcb.outline):C.bounds(g.outline),shiftX=(s.datum?.[0]??0)-pcbBounds[0],shiftY=(s.datum?.[1]??0)-pcbBounds[2];
   const componentColors={IC:[176,119,205],C:[222,164,79],R:[208,127,73],J:[91,145,190],D:[211,91,102],SW:[93,167,125],PART:[126,142,159]};
   if(motion)mark(motion.split,'board');
   const components=parts&&Array.isArray(pcb?.componentModels)?(motion?pcb.componentModels:pcb.componentModels.slice(0,120)):[];let partIndex=0;
   for(const model of components){
    const start=tris.length;
    const h=Number(model.height),hasHeight=Number.isFinite(h)&&h>0&&h<=100;
    const rings=(typeof module==='undefined'?FBInsertion:require('./insertion')).partRings(model);
    const col=componentColors[model.kind]||componentColors.PART, bottomLayer=model.layer===2, baseZ=bottomLayer?bottom:top, topZ=bottomLayer?bottom-h:top+h;
    for(const ring of rings){if(!Array.isArray(ring)||ring.length<3)continue;const clean=ring.filter(q=>Array.isArray(q)&&q.length>=2&&q.every(Number.isFinite)).map(([x,y])=>[x+shiftX,y+shiftY]);if(clean.length<3)continue;
     if(hasHeight){face([clean],topZ,col.map(v=>Math.min(255,v+20)),bottomLayer?down:up);sides(clean,baseZ,topZ,col.map(v=>Math.max(0,v-28)),bottomLayer,clean);}
     else face([clean],bottomLayer?bottom-.006:top+.006,[160,170,181],bottomLayer?down:up);
    }
    mark(start,'part'+partIndex++);
   }
  }
  return tris;
 }
 function mount(canvas,onHeight=()=>{},onPose=()=>{}){
  const el=id=>document.getElementById(id),ctx=canvas.getContext('2d');
  let z={...defaults},state,p,pose='split',walls=true,parts=true,frame=0,scene,xAxis,yAxis,zoom,dx,dy,drag=null,wheelTimer=0;
  const render=FBRaster.renderer(canvas,ctx);
  function stop(){
   drag=null;clearTimeout(wheelTimer);wheelTimer=0;
  }
  function clearScene(){
   stop();scene=null;ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  function home(){
   stop();
   xAxis=unit([1,.38,0]);const normal=unit([.38,-1,.85]);yAxis=cross(normal,xAxis);
   zoom=1;dx=dy=0;request();
  }
  function rotate(x,y){
   // Rotate about screen axes, including after a flip. Orthonormalize to avoid drift.
   const mix=(a,b,k)=>a.map((u,i)=>u*Math.cos(k)+b[i]*Math.sin(k));
   xAxis=unit(mix(xAxis,cross(xAxis,yAxis),x));
   yAxis=unit(mix(yAxis,cross(xAxis,yAxis),y));
   yAxis=unit(cross(cross(xAxis,yAxis),xAxis));
  }
  function draw(){
   frame=0;if(!scene||!canvas.clientWidth)return;
   render(scene,!!(drag||wheelTimer),xAxis,yAxis,cross(xAxis,yAxis),zoom,dx,dy);
  }
  function request(){if(!frame)frame=requestAnimationFrame(draw)}
  function rebuild(){
   if(!state)return;
   document.querySelectorAll('[data-pose]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pose===pose));
   el('wallToggle').textContent=walls?'隐藏侧壁':'显示侧壁';
   el('zLabel').textContent='调整 3D 与试装高度';
   const {board,s,pcb}=state;
   el('drawingNote').hidden=false;
   for(const k of ['seatHeight','wallHeight']){
    const field=el('z-'+k);field.disabled=!!s.port;field.value=s.port?(k==='seatHeight'?s.port.seat:s.port.wall):z[k];
   }
   if(s.port)el('zLabel').textContent='高度设置 · 支撑与侧壁随开孔';
   el('portFace').hidden=!s.port||!walls;
   if(!el('solid').hidden)onPose(pose==='case');
   const allComponents=Array.isArray(pcb?.componentModels)?pcb.componentModels:[];
   const knownComponents=allComponents.filter(m=>Number.isFinite(m.height)&&m.height>0).length,unknownComponents=allComponents.length-knownComponents;
   const componentHint=pose==='case'?'只看底壳 · ':!parts&&allComponents.length?'元件已隐藏 · ':knownComponents?`已绘制 ${knownComponents} 个有明确高度的元件 · `:'';
   const unknownHint=pose!=='case'&&parts&&unknownComponents?`${unknownComponents} 个元件高度待核 · `:'';
   try{
    if(!(board.thickness>0))throw Error('板图缺少厚度，请补齐后查看 3D');
    if((s.port?.seat??z.seatHeight)<p.proposal.relief||z.pinHeight<s.fillet-p.proposal.relief)throw Error('演示高度容不下柱根圆角，请调整支撑筋高或柱顶高度');
    if(!p.r.wall.ok&&p.r.wall.value<=.002)throw Error('内腔越过外壁，请先在平面图修正轮廓');
    scene=FBRaster.prepare(mesh(state,p,z,pose,walls,parts));
    const fixedPads=(state.opts.pads||[]).filter(pad=>p.proposal.ribs.some(box=>box.every((v,i)=>v===pad[i]))).length;
    el('caption').textContent=`${componentHint}${unknownHint}${s.port?(!walls?'已隐藏开孔侧壁':p.r.port.items?`侧壁开孔 ${p.r.port.items.filter(a=>a.cut).length} / ${p.r.port.items.length} 处${p.r.port.items.some(a=>!a.cut)?'，超界或相接处保留实壁':''}`:p.r.port.cut?`${s.port.ref} 侧壁开孔`:'开孔超界，保留实壁')+' · ':''}${p.label} · 板厚 ${board.thickness} mm · ${s.pins.length} 根${s.fillet===0?'直定位柱':'带圆角台肩的定位柱'} · ${fixedPads?`${fixedPads} 处支撑台 · `:''}${p.proposal.ribs.length-fixedPads} 段支撑筋。仅示意，未校核受力与整机碰撞。`;
    el('caption').textContent=el('modelHint').textContent+'。'+el('caption').textContent;
    const missing=s.port&&walls&&(p.r.port.items||[p.r.port]).some(a=>!a.cut);
    el('drawingNote').textContent=missing?'开孔超界或相接，图中保留实壁。':!walls?'已隐藏侧壁':'仅作示意，未验证整机碰撞';
    el('drawingNote').className=missing?'fail':'';
    request();
   }catch(e){clearScene();el('caption').textContent=el('drawingNote').textContent=e.message;el('drawingNote').className='fail'}
  }
  function front(){
   if(!state?.s.port)return;
   pose='case';walls=true;home();
   xAxis={B:[1,0,0],T:[-1,0,0],L:[0,-1,0],R:[0,1,0]}[(fbCaseCAD.windows(state.s).find(a=>a.ref===state.activeRef)||state.s.port).side];
   yAxis=[0,0,1];rotate(.18,-.22);rebuild();
  }
  el('portFace').onclick=front;
  function setPose(k,visible=parts){pose=k;parts=visible;rebuild()}
  function zoomBy(factor,x=0,y=0){const old=zoom;zoom=Math.max(.5,Math.min(10,zoom*factor));dx=x+(dx-x)*zoom/old;dy=y+(dy-y)*zoom/old;request()}
  canvas.onpointerdown=e=>{if(e.button!==0||drag)return;canvas.setPointerCapture(e.pointerId);drag=e};
  canvas.onpointermove=e=>{if(!drag||drag.pointerId!==e.pointerId)return;const x=e.clientX-drag.clientX,y=e.clientY-drag.clientY;drag=e;
   if(e.shiftKey){dx+=x;dy+=y}else rotate(x*.009,-y*.009);request()};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
   if(drag?.pointerId===e.pointerId){drag=null;request()}
  };
  canvas.ondblclick=home;
  canvas.onwheel=e=>{e.preventDefault();clearTimeout(wheelTimer);
   wheelTimer=setTimeout(()=>{wheelTimer=0;request()},90);
   zoomBy(Math.exp(-e.deltaY*.0014),e.offsetX-canvas.clientWidth/2,e.offsetY-canvas.clientHeight/2)};
  canvas.onkeydown=e=>{
   const arrows={ArrowRight:[.13,0],ArrowLeft:[-.13,0],ArrowUp:[0,.13],ArrowDown:[0,-.13]};
   if(arrows[e.key])rotate(...arrows[e.key]);else if(['+','=','-'].includes(e.key))zoomBy(e.key==='-'?.85:1.18);else if(e.key==='Home')home();else return;
   e.preventDefault();request();
  };
  document.querySelectorAll('[data-pose]').forEach(b=>b.onclick=()=>setPose(b.dataset.pose));
  el('plus').onclick=()=>zoomBy(1.25);el('minus').onclick=()=>zoomBy(.8);
  el('home').onclick=home;el('wallToggle').onclick=()=>{walls=!walls;rebuild()};
  const fields=el('zFields');
  for(const k in z){
   const label=document.createElement('label');label.className='field';label.textContent=labels[k];
   const input=document.createElement('input');input.type='number';input.min='.01';input.max=100;input.step='.01';input.required=true;input.value=z[k];input.id='z-'+k;
   input.onchange=()=>{if(!input.reportValidity()){input.value=z[k];return}z[k]=input.valueAsNumber;rebuild();onHeight()};
   label.append(input);fields.append(label);
  }
  function defaultZ(saved=defaults){z=Object.fromEntries(Object.keys(defaults).map(k=>[k,saved[k]]));for(const k in z)el('z-'+k).value=z[k];rebuild()}
  el('defaultZ').onclick=()=>{defaultZ();onHeight()};
  new ResizeObserver(request).observe(canvas);home();
  return {show(s,q,visible=true){state=s;p=q;parts=visible;rebuild()},clear(){state=p=null;clearScene()},reset(saved){pose='split';walls=true;parts=true;el('heights').open=false;defaultZ(saved);home()},pose:setPose,shellOnly:()=>pose==='case',front,assumptions:(sh=state?.s)=>({...z,...(sh?.port?{seatHeight:sh.port.seat,wallHeight:sh.port.wall}:{}),unit:'mm',source:sh?.port?'支撑和侧壁高度用于开孔和试装，柱高用于试装':'3D 与垂直装入试算采用此设定，未写入 DXF 或静态检查条件'})};
 }
 return {mount,surface,mesh};
})();
if(typeof module!=='undefined')module.exports=FBStructure;
