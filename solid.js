'use strict';
// Orthographic projection. The PCB, the bores and the component bodies are all
// in mm. Each planar face is painted in its local coordinates on a 2D canvas.
function drawSolid(canvas,report,view,camera,selected){
 const width=canvas.clientWidth,height=canvas.clientHeight;
 if(!width||!height)return [];
 const dpr=Math.min(2.5,devicePixelRatio||1),output=canvas.getContext('2d');
 let ctx=output;
 const W=Math.round(dpr*width),H=Math.round(dpr*height);
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
 ctx.save();ctx.resetTransform();ctx.clearRect(0,0,W,H);
 const {board,models,parts}=view,{rows,edges,scene}=report;
 const [l,r,b,t,w,h]=edges.map(e=>e.cad),thick=view.spot?.board||board?.thickness||1.6;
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
 function usb(x,y,height=3.25){
  const z=height/2,r=height/2,k=4.47-r,f=y-3.24,back=y+3.24,poly=[];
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
 function smd({x,y,kind,id,mark,w,h,z=.7}){
  if(kind==='IC'||kind==='TRIM'||kind==='SMA'){
   const pins=board.pads.filter(p=>p.id.startsWith(id+'.'));
   for(const p of pins)box(p.x,p.y,.045,p.w*.92,p.h*.76,.21,['#909796','#ccd2cf','#748580','#bdc4bd']);
   const trim=kind==='TRIM';if(trim)z-=.33;
   box(x,y,.15,w,h,z-.15,trim?['#acac9e','#c7caba','#939587','#dbdcca']:['#1b2221','#303a38','#242626','#2e3234']);
   if(trim)cylinder(x,y,z,1.42,.33,'#537b92',true);
   if(front){surface(trim?z+.33:z);
    if(trim){stroke([x-.76,y,x+.76,y],'#1d394a',.27);stroke([x,y-.76,x,y+.76],'#1d394a',.27)}
    else if(kind==='SMA'){rect(x-w/2,y+h*.25,w,.46,'#cbcfc1');label(x,y-.48,.55,'S4','#c2c7c4',true)}
    else{label(x,y-.23,.42,id,'#bcc6c1',true);disc(x+(id==='U1'?.48:-.43),y+(id==='U1'?-1:1),.14,'#d3d2c2')}
   }return;
  }
  if(kind==='C'||kind==='NT'){
   box(x,y,.055,2,1.24,z-.075,kind==='C'?['#926641','#c7975c','#a3784b','#dab07e']:['#20483d','#457876','#346667','#578682']);
   for(const dir of [-1,1])box(x+dir*.83,y,.05,.38,1.27,z-.05,['#b6c1be','#d8d8cf','#878c89','#e6e5e1']);return;
  }
  const led=kind==='D',metal=['#a5a5a1','#878787','#65696f','#e0e3dc'];
  box(x,y,.055,2,1.24,z-(led?.31:.085),led?['#ccad88','#eee2be','#b59070','#fff3d4']:['#51545a','#33363a','#303236','#242930']);
  for(const side of [-1,1])box(x+side*.875,y,.05,.35,1.26,z-(led?.27:.05),metal);
  if(led){
   box(x,y,z-.27,1.22,1.02,.27,['#a33b27','#dc5339','#9f3629','#eb7059']);
   if(front){surface(z);rect(x-.52,y-.32,1.04,.64,grad(x-.5,y-.3,x+.4,y+.25,['#ab3026','#ff8364','#ac2521']),.12);rect(x-.38,y+.14,.45,.07,'#ffdfce',.03)}
  }else if(front){surface(z-.025);label(x,y-.15,.43,mark??(id==='R1'?'102':'512'),'#e4e5de',true)}
 }
 function cylinder(x,y,z,r,h,cap,metal=false){
  // In camera coordinates a circle projects to an ellipse with major axis X.
  const [a,c]=project([x,y,z]),[u,v]=project([x,y,z+h]),R=r*px,V=Math.abs(ct)*R;
  screen();const upper=Math.min(c,v),lower=Math.max(c,v);
  const g=grad(a-R,c,a+R,c,metal?['#545c65','#e6eded','#939da4','#5c6570']:['#0b1421','#304257','#1b2934','#59616b','#17212e']);
  ctx.beginPath();ctx.ellipse(a,upper,R,V,0,Math.PI,2*Math.PI);ctx.ellipse(a,lower,R,V,0,0,Math.PI);ctx.closePath();ctx.fillStyle=g;ctx.fill();
  ctx.beginPath();ctx.ellipse(u,front?v:c,R,V,0,0,2*Math.PI);ctx.fillStyle=cap;ctx.fill();
 }
 function polygon(vertices,color){screen();ctx.beginPath();vertices.forEach((p,i)=>{const [x,y]=project(p);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.fillStyle=color;ctx.fill()}
 function partRing(m){
  if(m.outline?.[0]?.length>=3)return m.outline[0];const a=m.angle*Math.PI/180,u=[Math.cos(a),Math.sin(a)],v=[-Math.sin(a),Math.cos(a)];return [[-m.w/2,-m.h/2],[m.w/2,-m.h/2],[m.w/2,m.h/2],[-m.w/2,m.h/2]].map(([x,y])=>[m.x+u[0]*x+v[0]*y,m.y+u[1]*x+v[1]*y]);
 }
 function importedBody(m){
  const side=m.layer===1?1:-1,base=m.layer===1?0:-thick,far=base+side*m.height,ring=partRing(m),area=ring.reduce((sum,p,i)=>sum+p[0]*ring[(i+1)%ring.length][1]-ring[(i+1)%ring.length][0]*p[1],0);
  const at=(p,z)=>[p[0],p[1],z],low=ring.map(p=>at(p,base)),high=ring.map(p=>at(p,far)),palette=({C:['#9a7046','#c3925a','#ddb37d'],R:['#22282b','#343b3e','#555c60'],IC:['#11181c','#272e32','#424b4e'],D:['#a73326','#d85443','#ed8b68'],J:['#65737c','#a6b2b6','#d5dde0'],SW:['#5c6670','#87939a','#b4c0c2']})[m.kind]||['#586a73','#81929a','#aeb9bd'];
  const faces=[{n:[0,0,side],p:high,c:palette[1]},{n:[0,0,-side],p:low,c:palette[0]}];for(let i=0;i<ring.length;i++){const j=(i+1)%ring.length,dx=ring[j][0]-ring[i][0],dy=ring[j][1]-ring[i][1],n=area>0?[dy,-dx,0]:[-dy,dx,0];faces.push({n,p:[low[i],low[j],high[j],high[i]],c:i%2?palette[0]:palette[2]})}
  const depth=f=>dot(eye,f.p.reduce((sum,p)=>sum.map((v,i)=>v+p[i]/f.p.length),[0,0,0]));faces.filter(f=>dot(f.n,eye)>1e-7).sort((a,b)=>depth(a)-depth(b)).forEach(f=>polygon(f.p,f.c));
  if(dot([0,0,side],eye)>.01){const [x,y]=project([m.x,m.y,far]);screen();ctx.fillStyle=m.kind==='D'?'#fff2dd':'#eff1ea';ctx.font='bold '+Math.max(7,Math.min(11,m.w*px*.24))+'px Consolas,monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(m.label.length>9?m.label.slice(0,8):m.label,x,y)}
 }
 function importedOutline(m){
  if(Math.abs(ct)<.02)return;
  const z=m.layer===1?.002:-thick-.002;
  const rings=m.outline?.length?m.outline:[partRing(m)];
  ctx.save();screen();ctx.beginPath();
  for(const ring of rings){
   ring.forEach(([x,y],i)=>{const [a,b]=project([x,y,z]);i?ctx.lineTo(a,b):ctx.moveTo(a,b)});
   ctx.closePath();
  }
  ctx.setLineDash([4,2.5]);ctx.lineJoin='round';
  ctx.strokeStyle='#102f3adb';ctx.lineWidth=3;ctx.stroke();
  ctx.strokeStyle='#fff4ce';ctx.lineWidth=1.45;ctx.stroke();ctx.setLineDash([]);
  const [x,y]=project([m.x,m.y,z]);
  if(Math.min(m.w,m.h)*px*Math.abs(ct)>13){
   ctx.font='bold 10px Consolas,monospace';ctx.textAlign='center';ctx.textBaseline='middle';
   const text=m.label.length<=9&&ctx.measureText(m.label).width+10<Math.max(m.w,m.h)*px?m.label:'?';
   ctx.lineWidth=3;ctx.strokeStyle='#102f3a';ctx.strokeText(text,x,y);ctx.fillStyle='#fff4ce';ctx.fillText(text,x,y);
  }
  ctx.restore();
 }
 // The sign of the camera normal controls draw order, never which bodies exist.
 // A 35 mm capacitor can still extend past the outline in a bottom view.
 function hardware(layer){
  const pieces=parts&&layer===1?models.filter(o=>!o.simplified).map(o=>({p:[o.x,o.y,.45],render:()=>o.kind==='J'?usb(o.x,o.y,o.z):smd(o)})):[];
  if(parts&&board?.external){
   for(const m of models){
    if(!m.simplified||m.layer!==layer)continue;
    const target=view.spot?.model===m?view.spot:m.diameter&&m.height?{...m,part:m.height}:null;
    if(target?.diameter&&target.part){pieces.push({p:[target.x,target.y,0],render:()=>cylinder(target.x,target.y,m.layer===1?0:-thick-target.part,target.diameter/2,target.part,'#a9b6bc')});continue}
    const shape=target?{...m,height:target.part}:m;
    // Unknown height only gives a flat footprint on its mounting face.
    if(!shape.height&&layer!==(front?1:2))continue;
    pieces.push({p:[m.x,m.y,0],render:()=>shape.height?importedBody(shape):importedOutline(shape)});
   }
  }
  if(scene&&layer===1){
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
 const nearLayer=front?1:2,farLayer=3-nearLayer;
 const hasFarSide=parts&&models.some(m=>(m.simplified?m.layer:1)===farLayer)||scene&&farLayer===1;
 const hasBores=rows.length||board?.pads.some(p=>p.drill)||board?.vias.some(o=>o.through);
 if(hasFarSide)hardware(farLayer);
 // Punch holes only in the laminate. A bore must not erase components behind it.
 // Reuse the transparent layer across frames, and skip it on boards without holes.
 if(hasFarSide&&hasBores){
  const film=canvas.fbLaminate??=document.createElement('canvas');
  if(film.width!==W||film.height!==H){film.width=W;film.height=H}
  ctx=film.getContext('2d');ctx.save();ctx.resetTransform();ctx.clearRect(0,0,W,H);
 }
 // Extrude the same counterclockwise perimeter used in the 2D view.
 const outline=report.outline||contour.box([l,r,b,t]);
 const rings=[outline,...(board?.cutouts||[])],faces=[];
 // All parsed loops are CCW. Inner walls face the void, not the laminate.
 for(const ring of rings){
  const sign=ring===outline?1:-1;
  for(let i=0;i<ring.length;i++){
   const [x,y]=ring[i],[u,v]=ring[(i+1)%ring.length],len=Math.hypot(u-x,v-y);
   const dx=(u-x)/len,dy=(v-y)/len,nx=sign*dy,ny=-sign*dx;
   if(nx*eye[0]+ny*eye[1]<=1e-7)continue;
   faces.push({x,y,len,axis:[dx,dy,0],light:Math.round(94+nx*8-ny*17),depth:dot(eye,[(x+u)/2,(y+v)/2,0])});
  }
 }
 for(const {x,y,len,axis,light} of faces.sort((a,b)=>a.depth-b.depth)){
  plane([x,y,-thick],axis,axisZ);rect(-.005,0,len+.01,thick,'rgb('+light+' '+(light*.86)+' '+(light*.61)+')');
  for(const [z,d,color] of [[0,.092,'#185347'],[thick-.09,.09,'#317965'],[.12,.025,'#bd965a'],[thick-.15,.025,'#cfaa6a']])if(z>=0&&z+d<=thick+.001)rect(0,z,len,d,color);
 }
 if(Math.abs(ct)>.00001){
  surface(face);ctx.save();ctx.beginPath();
  for(const ring of rings){ring.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()}
  ctx.clip('evenodd');
  rect(l,b,w,h,grad(l,t,r,b,front?['#216e5d','#135447','#0a4039']:['#175f51','#104a3e','#0d3934']));
  if(board){
   const layer=front?1:2;
   const active=view.net&&netInk.colors(board).get(view.net);
   if(view.pours){for(const fill of board.filled||[])if(fill.layer===layer){ctx.save();ctx.globalAlpha=view.net?(fill.net===view.net?.78:.10):.48;ctx.beginPath();for(const group of fill.groups)for(const ring of group.paths){ring.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()}ctx.fillStyle=active&&fill.net===view.net?active:(layer===1?'#c28a4e':'#7797a8');ctx.fill('evenodd');ctx.restore()}}
   for(const o of board.lines)if(o.layer===layer)stroke([o.x,o.y,o.u,o.v],active&&view.net===o.net?active:active?'#277360':'#398574',o.w+(active&&o.net===view.net ? .13 : 0));
   for(const o of board.pads)if(o.layer===layer||o.drill){
    ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.angle*Math.PI/180);
    const fill=active&&o.net===view.net?active:grad(-o.w/2,0,o.w/2,0,['#c48942','#f4d388','#d2a054']);
    if(o.round){ctx.scale(1,o.h/o.w);disc(0,0,o.w/2,fill)}else rect(-o.w/2,-o.h/2,o.w,o.h,fill,o.oval?Math.min(o.w,o.h)/2:.04);ctx.restore();
   }
   if(parts&&board.external)for(const m of models){
    if(!m.simplified||m.layer!==layer||!m.height)continue;
    ctx.save();ctx.translate(.12,-.14);ctx.beginPath();
    partRing(m).forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
    ctx.fillStyle='#00100c4d';ctx.fill();ctx.restore();
   }
   if(front){
    for(const s of board.silk)stroke(s.points,'#e2eade',s.w);
    for(const o of board.letters)label(o.x,o.y,o.h,o.text,'#e3eee3');
    // Only the built-in top-side models use the legacy rectangular shadow.
    if(parts)for(const {x,y,kind,w,h,simplified} of models){
     if(simplified)continue;
     const j=kind==='J',a=j?4.66:(w||2.26)/2,c=j?3.24:(h||1.26)/2;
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
  if(board)for(const o of board.pads)if(o.drill){
   const {w:dw,h:dh,angle}=o.drill;
   if(dw===dh){bore(o.x,o.y,dw/2,true);continue}
   // A plated slot is the intersection of two capsule openings in this view.
   const a=(o.angle+angle)*Math.PI/180,shift=thick*st/Math.abs(ct),radius=Math.min(dw,dh)/2;
   ctx.save();ctx.translate(o.x,o.y);ctx.rotate(a);
   rect(-dw/2,-dh/2,dw,dh,'#85552f',radius);ctx.clip();
   ctx.globalCompositeOperation='destination-out';
   rect(-dw/2-shift*(sa*Math.cos(a)+ca*Math.sin(a)),-dh/2-shift*(ca*Math.cos(a)-sa*Math.sin(a)),dw,dh,'#000',radius);
   ctx.restore();
  }
  if(board)for(const o of board.vias)if(o.through){disc(o.x,o.y,o.w/2,view.net&&view.net===o.net?netInk.colors(board).get(o.net):'#c79658');bore(o.x,o.y,o.d/2,true)}
  for(const p of rows)bore(p.x,p.y,p.r,false);
  ctx.restore();
  const p=rows[selected];if(p)disc(p.x,p.y,p.r+.52,null,p.fail?'#ff9079':'#a6dfc6',.13);
 }
 if(ctx!==output){
  ctx.restore();output.resetTransform();output.drawImage(ctx.canvas,0,0);ctx=output;
 }
 hardware(nearLayer);
 // The translucent patch represents a flat inner wall at nominal dimensions.
 // Highlight only the local nominal overlap, keeping tolerance warnings separate.
 function highlightPart(a){
  if(!a||!parts||Math.abs(ct)>.0001&&a.layer!==(front?1:2))return;
  const sign=a.layer===1?1:-1,z=sign===1?0:-thick,tip=z+sign*(a.part||0),wall=a.plane==null?null:z+sign*a.plane;
  const {x,y}=a,model=a.model,ring=a.diameter?Array.from({length:64},(_,i)=>[x+a.diameter/2*Math.cos(i*Math.PI/32),y+a.diameter/2*Math.sin(i*Math.PI/32)]):model?.simplified?partRing(model):null;
  const radius=Math.max(1.1,(a.diameter||model?.w||0)*.5,(a.diameter||model?.h||0)*.5);
  const accent=a.risk?'#ff7855':'#ffdb74';
  function path(points,color,lineWidth=1.6,dash=[]){screen();ctx.setLineDash(dash);stroke(points.flatMap(project),color,lineWidth);ctx.setLineDash([])}
  function perimeter(points,level,color,w,dash){path([...points,points[0]].map(([u,v])=>[u,v,level]),color,w,dash)}
  ctx.save();
  if(wall!=null){
   const R=Math.max(radius*1.7,Math.min(6,width/px*.18));
   const patch=[[x-R,y-R],[x+R,y-R],[x+R,y+R],[x-R,y+R]];
   polygon(patch.map(([u,v])=>[u,v,wall]),'#87cce54d');perimeter(patch,wall,'#5ba0bd',1.5,[5,3]);
  }
  if(ring&&a.part){
   const cut=wall!=null&&a.gap<0;
   const start=cut?(sign===1?Math.max(z,wall):Math.min(z,wall)):z;
   const fill=cut?'#f45637b8':a.risk?'#ff835652':'#ffdc6745';
   for(let i=0;i<ring.length;i++){
    const u=ring[i],v=ring[(i+1)%ring.length];
    polygon([[...u,start],[...v,start],[...v,tip],[...u,tip]],fill);
   }
   perimeter(ring,z,'#fff5ce',1,[3,3]);perimeter(ring,tip,accent,2.2);
   if(cut)perimeter(ring,start,'#fff1dd',1.6);
  }else{
   const [u,v]=project([x,y,tip]);screen();disc(u,v,Math.max(13,radius*px*1.18),'#ffe2ab20',accent,2.4);
   if(!ring&&a.part)path([[x,y,z],[x,y,tip]],accent,2,[4,3]);
  }
  if(wall!=null&&Math.abs(st)>.16){
   const R=radius*1.26,u=x+ca*R,v=y-sa*R;
   path([[u,v,tip],[u,v,wall]],'#183e50',3.8);path([[u,v,tip],[u,v,wall]],accent,1.8);
   for(const level of [tip,wall]){const [sx,sy]=project([u,v,level]);screen();stroke([sx-5,sy,sx+5,sy],'#1b4053',3.5);stroke([sx-5,sy,sx+5,sy],accent,1.7)}
  }
  const [u,v]=project([x,y,tip]);screen();
  const tag=a.ref.length>18?a.ref.slice(0,16)+'…':a.ref;
  ctx.font='600 13px Consolas, monospace';ctx.textBaseline='middle';ctx.textAlign='center';
  const bw=ctx.measureText(tag).width+20,tx=Math.max(bw/2+4,Math.min(width-bw/2-4,u+(u>width*.62?-1:1)*(radius*px+44+bw/2))),ty=Math.max(19,Math.min(height-19,v-37));
  if(u>=0&&u<=width&&v>=0&&v<=height){
   stroke([u,v,tx,ty],'#142d3c',3);stroke([u,v,tx,ty],accent,1.5);disc(u,v,4,accent,'#183748',1.3);
   rect(tx-bw/2,ty-12,bw,24,'#12364a',6);ctx.fillStyle='#fff';ctx.fillText(tag,tx,ty+1);
  }
  ctx.restore();
 }
 highlightPart(view.spot);

 screen();
 ctx.restore();
 return rows.map(p=>[...project([p.x,p.y,face]),Math.max(12,(p.r+.6)*px)]);
}
