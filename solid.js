'use strict';
// Orthographic projection. The PCB, the bores and the component bodies are all
// in mm. Each planar face is painted in its local coordinates on a 2D canvas.
function drawSolid(canvas,report,view,camera,selected){
 const width=canvas.clientWidth,height=canvas.clientHeight;
 if(!width||!height)return [];
 const dpr=Math.min(2.5,devicePixelRatio||1),ctx=canvas.getContext('2d');
 const W=Math.round(dpr*width),H=Math.round(dpr*height);
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
 ctx.save();ctx.resetTransform();ctx.clearRect(0,0,W,H);
 const {board,models,parts}=view,{rows,edges,scene}=report;
 const [l,r,b,t,w,h]=edges.map(e=>e.cad),thick=board?.thickness||1.6;
 const {yaw,tilt,zoom,dx,dy}=camera,ca=Math.cos(yaw),sa=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
 const px=Math.min(width/(w*1.2+h*.37),height/(h*1.08+w*.09+thick))*zoom;
 const center=[(l+r)/2,(b+t)/2,-thick/2],front=ct>=0,face=front?0:-thick;
 const right=[ca,-sa,0],down=[-sa*ct,-ca*ct,-st],eye=[-sa*st,-ca*st,ct];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const project=p=>[width/2+dx+(dot(right,p)-dot(right,center))*px,height/2+dy+(dot(down,p)-dot(down,center))*px];
 const axisX=[1,0,0],axisY=[0,1,0],axisZ=[0,0,1];
 const screen=()=>ctx.setTransform(dpr,0,0,dpr,0,0);
 function plane(origin,u=axisX,v=axisY){
  const [x,y]=project(origin),s=dpr*px;
  ctx.setTransform(s*dot(right,u),s*dot(down,u),s*dot(right,v),s*dot(down,v),dpr*x,dpr*y);
 }
 const surface=z=>plane([0,0,z]);
 function grad(x,y,a,b,colors){
  const g=ctx.createLinearGradient(x,y,a,b);colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
 }
 function rect(x,y,w,h,fill,r=0){ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
 function disc(x,y,r,fill,stroke,sw=.08){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.lineWidth=sw;ctx.strokeStyle=stroke;ctx.stroke()}
 }
 function stroke(p,color,w){
  ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);
  ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
 }
 function label(x,y,h,str,color,centered=false){
  ctx.save();ctx.translate(x,y);ctx.scale(1,-1);ctx.font=`bold ${h*1.29}px Consolas,monospace`;ctx.fillStyle=color;
  ctx.textAlign=centered?'center':'left';ctx.fillText(str,0,0);ctx.restore();
 }
 function sides(x,y,z,a,b,h,palette){
  if(Math.abs(eye[0])>1e-6){plane([eye[0]>0?x+a:x,y,z],axisY,axisZ);rect(0,0,b,h,palette[eye[0]>0?1:2])}
  if(Math.abs(eye[1])>1e-6){plane([x,eye[1]>0?y+b:y,z],axisX,axisZ);rect(0,0,a,h,palette[eye[1]>0?2:0])}
 }
 function box(x,y,z,w,h,d,palette){
  sides(x-w/2,y-h/2,z,w,h,d,palette);
  if(Math.abs(ct)>1e-6){surface(front?z+d:z);rect(x-w/2,y-h/2,w,h,palette[front?3:2])}
 }
 // A capsule extruded along Y. The opening, tongue and contacts sit on the
 // mating face. The steel jacket has separate side facets and a top seam.
 function usb(x,y){
  const z=1.66,r=1.625,k=4.47-r,f=y-3.24,back=y+3.24,poly=[];
  const rim=['#75838d','#b1bac1','#53616d','#c5cfd5'];
  for(const side of [-1,1])for(const j of [2.27,5.85])box(x+5*side,j,.05,1.28,1.15,.42,rim);
  for(const side of [1,-1])for(let i=0;i<=22;i++){
   const a=(i/22-.5)*Math.PI+(side===1?0:Math.PI);poly.push([x+k*side+r*Math.cos(a),z+r*Math.sin(a)]);
  }
  for(let i=0;i<poly.length;i++){
   const [a,c]=poly[i],[u,v]=poly[(i+1)%poly.length],nx=v-c,nz=a-u,len=Math.hypot(nx,nz);
   if(nx*eye[0]+nz*ct<=1e-8)continue;
   const light=(.4*nx+.81*nz)/len,shine=Math.max(0,(nx*eye[0]+nz*ct)/len);
   const val=Math.round(118+light*47+44*shine**5+40*Math.max(0,light)**26);
   plane([a,f,c],[(u-a)/len,0,(v-c)/len],axisY);
   const color=`rgb(${val-6} ${val+1} ${val+9})`;
   rect(-.016,0,len+.032,back-f,grad(0,0,0,back-f,[color,'#cdd6de',color,color,'#8c959e']));
  }
  if(front){
   surface(z+r+.002);
   for(const side of [-1,1]){
    rect(x+side*1.88-.43,f+1.55,.86,1.08,'#5b666e',.13);
    rect(x+side*1.88-.36,f+1.62,.72,.85,'#87909a',.1);
   }
   stroke([x-.33,f+3.4,x-.33,back-.2,x+.33,back-.2,x+.33,f+3.4],'#828f9a',.072);
   stroke([x-2.86,f+.36,x+2.86,f+.36],'#f5f9fd',.064);
  }
  if(Math.abs(eye[1])>1e-6){
   plane([x,eye[1]<0?f:back,z],axisX,axisZ);
   rect(-4.47,-r,8.94,2*r,'#e3e6e7',r);rect(-4.2,-1.36,8.4,2.72,'#252831',1.36);
   if(eye[1]<0){rect(-3.96,-1.15,7.92,2.3,'#0c1219',1.15);rect(-3.29,-.31,6.58,.62,'#4c5867',.2);
    for(let i=-2.5;i<=2.5;i++)rect(i*.89-.14,-.15,.28,.33,'#d9b077',.045)
   }
  }
 }
 function smd({x,y,kind,id}){
  const led=kind==='D',metal=['#a5a5a1','#878787','#65696f','#e0e3dc'];
  box(x,y,.055,2,1.24,.53,led?['#ccad88','#eee2be','#b59070','#fff3d4']:['#51545a','#33363a','#303236','#242930']);
  for(const side of [-1,1])box(x+side*.875,y,.05,.35,1.26,.57,metal);
  if(led){
   box(x,y,.59,1.22,1.02,.28,['#a33b27','#dc5339','#9f3629','#eb7059']);
   if(front){surface(.88);rect(x-.52,y-.32,1.04,.64,grad(x-.5,y-.3,x+.4,y+.25,['#ab3026','#ff8364','#ac2521']),.12);rect(x-.38,y+.14,.45,.07,'#ffdfce',.03)}
  }else if(front){surface(.59);label(x,y-.15,.43,id==='R1'?'102':'512','#e4e5de',true)}
 }
 function cylinder(x,y,z,r,h,cap,metal=false){
  // In camera coordinates a circle projects to an ellipse with major axis X.
  const [a,c]=project([x,y,z]),[u,v]=project([x,y,z+h]),R=r*px,V=Math.abs(ct)*R;
  screen();const upper=Math.min(c,v),lower=Math.max(c,v);
  const g=grad(a-R,c,a+R,c,metal?['#545c65','#e6eded','#939da4','#5c6570']:['#0b1421','#304257','#1b2934','#59616b','#17212e']);
  ctx.beginPath();ctx.ellipse(a,upper,R,V,0,Math.PI,2*Math.PI);ctx.ellipse(a,lower,R,V,0,0,Math.PI);ctx.closePath();ctx.fillStyle=g;ctx.fill();
  ctx.beginPath();ctx.ellipse(u,front?v:c,R,V,0,0,2*Math.PI);ctx.fillStyle=cap;ctx.fill();
 }
 function hardware(){
  const pieces=parts?models.map(o=>({p:[o.x,o.y,.45],render:()=>o.kind==='J'?usb(o.x,o.y):smd(o)})):[];
  if(scene){
   const {x,y,h,r,head,top,tool}=scene.v;
   if(parts)pieces.push({p:[x,y,h/2],render:()=>{
    cylinder(x,y,.05,r,h-.05,'#b6c2c5');
    if(front){surface(h);disc(x,y,r-.3,'#bec9cb','#6c7981',.12);for(const d of [-1,1])stroke([x-1.35,y-1.35*d,x+1.35,y+1.35*d],'#617079',.14)}
   }});
   rows.forEach((p,i)=>pieces.push({p:[p.x,p.y,top/2],render:()=>{
    cylinder(p.x,p.y,0,head/2,top,'#d6dada',true);
    if(front){surface(top);for(const d of [-1,1])stroke([p.x-1.1,p.y-1.1*d,p.x+1.1,p.y+1.1*d],'#434f56',.46)}
   }}));
   if(front)pieces.push({p:[0,0,0],depth:Infinity,render:()=>{
    const p=rows[selected],col=p.fail?'#ff947f':'#97ddce';
    surface(top);disc(p.x,p.y,tool/2,col+'22',col,.1);surface(top+10);disc(p.x,p.y,tool/2,col+'1c',col,.14);
    screen();ctx.setLineDash([4,3]);for(const d of [-1,1]){const [a,c]=project([p.x,p.y,top]);stroke([a+d*tool/2*px,c,a+d*tool/2*px,c-10*px*st],col,1)}ctx.setLineDash([]);
   }});
  }
  const depth=o=>o.depth??dot(eye,o.p);
  pieces.sort((a,b)=>depth(a)-depth(b)).forEach(o=>o.render());
 }
 if(!front)hardware();
 sides(l,b,-thick,w,h,thick,['#846c49','#5d523d','#75603e']);
 for(const [z,d,color] of [[-thick,.092,'#185347'],[-.09,.09,'#317965'],[-thick+.12,.025,'#bd965a'],[-.15,.025,'#cfaa6a']])sides(l,b,z,w,h,d,[color,color,color]);
 if(Math.abs(ct)>.00001){
  surface(face);ctx.save();ctx.beginPath();ctx.rect(l,b,w,h);ctx.clip();
  rect(l,b,w,h,grad(l,t,r,b,front?['#216e5d','#135447','#0a4039']:['#175f51','#104a3e','#0d3934']));
  if(board){
   const layer=front?1:2;
   for(const o of board.lines)if(o.layer===layer)stroke([o.x,o.y,o.u,o.v],'#398574',o.w);
   for(const o of board.pads)if(o.layer===layer){
    ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.angle*Math.PI/180);
    const fill=grad(-o.w/2,0,o.w/2,0,['#c48942','#f4d388','#d2a054']);
    if(o.round){ctx.scale(1,o.h/o.w);disc(0,0,o.w/2,fill)}else rect(-o.w/2,-o.h/2,o.w,o.h,fill,.04);ctx.restore();
   }
   if(front){
    for(const s of board.silk)stroke(s.points,'#e2eade',s.w);
    for(const o of board.letters)label(o.x,o.y,o.h,o.text,'#e3eee3');
    if(parts)for(const {x,y,kind} of models){
     const j=kind==='J',a=j?4.66:1.13,c=j?3.24:.63;
     for(let i=1;i<=4;i++)rect(x-a-i*.08-.16,y-c-i*.08-.2,a*2+i*.16,c*2+i*.16,'#00100c23',.1);
    }
   }
  }
  // Bore walls are bounded by the two openings. Only their intersection is
  // transparent all the way through the laminate at the selected direction.
  function bore(x,y,r,plated){
   if(x+r<l||x-r>l+w||y+r<b||y-r>t)return;
   const shift=thick*st/Math.abs(ct);
   ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.clip();
   rect(x-r,y-r,2*r,2*r,grad(x-r,y,x+r,y,plated?['#795230','#e1b46a','#8a6225']:['#342d24','#8d754e','#51432f']));
   if(Math.abs(shift)<r*2){ctx.globalCompositeOperation='destination-out';disc(x-sa*shift,y-ca*shift,r,'#000')}
   ctx.restore();disc(x,y,r,null,plated?'#dfb86f':'#92b6a3',.065);
  }
  if(board)for(const o of board.vias)if(o.through){disc(o.x,o.y,o.w/2,'#c79658');bore(o.x,o.y,o.d/2,true)}
  for(const p of rows)bore(p.x,p.y,p.r,false);
  ctx.restore();
  const p=rows[selected];disc(p.x,p.y,p.r+.52,null,p.fail?'#ff9079':'#a6dfc6',.13);
 }
 if(front)hardware();
 screen();
 ctx.restore();
 return rows.map(p=>[...project([p.x,p.y,face]),Math.max(12,(p.r+.6)*px)]);
}
