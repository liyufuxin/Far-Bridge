'use strict';
// Read only the geometry needed for the optional copper overlay. Nothing from the
// imported PCB is sent to the mechanical solver or the DXF repair path.
const bridgeCopper=(()=>{
 const requireShape=(ok,message)=>{if(!ok)throw Error(message)};
 const mm=n=>{requireShape(Number.isFinite(n)&&Math.abs(n)<4e6,'图元尺寸无效');return +(n*.0254).toFixed(5)};
 const size=n=>{const a=mm(n);requireShape(a>0,'图元尺寸须大于零');return a};
 function geometry(points){
  const shape=typeof module==='undefined'?contour:require('./outline').contour,rect=shape.bounds(points);
  const inside=(x,y)=>shape.signed(points,[x,y])>=-.002;
  const contained=(x,y,u,v)=>{
   const a=[x,y],b=[u,v];if(!inside(x,y)||!inside(u,v))return false;
   if(points.length===4&&shape.same(points,shape.box(rect)))return true;
   const ts=[0,1],dx=u-x,dy=v-y;
   for(let j=0;j<points.length;j++){
    const [p,q]=points[j],[h,k]=points[(j+1)%points.length],rx=h-p,ry=k-q,det=dx*ry-dy*rx;
    if(Math.abs(det)<1e-12)continue;
    const t=((p-x)*ry-(q-y)*rx)/det,s=((p-x)*dy-(q-y)*dx)/det;
    if(t>0&&t<1&&s>=0&&s<=1)ts.push(t);
   }
   ts.sort((a,b)=>a-b);
   for(let j=1;j<ts.length;j++){const t=(ts[j-1]+ts[j])/2;if(!inside(x+dx*t,y+dy*t))return false}return true;
  };
  return {inside,contained};
 }
  const pointDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function decodeOpenPoly(path){
   if(!Array.isArray(path)||path.length<4||path[0]==='CIRCLE'||!Number.isFinite(path[0])||!Number.isFinite(path[1]))return null;
   let x=path[0],y=path[1],i=2,points=[[x,y]];
   const push=(u,v)=>{if(!Number.isFinite(u)||!Number.isFinite(v))throw Error('outline');if(pointDistance([x,y],[u,v])>.001)points.push([u,v]);x=u;y=v};
   while(i<path.length){
    const op=path[i++];
    if(op==='L')while(i<path.length&&typeof path[i]==='number')push(path[i++],path[i++]);
    else if(op==='ARC')while(i<path.length&&typeof path[i]==='number'){
     const angle=path[i++],ex=path[i++],ey=path[i++];if(!Number.isFinite(angle)||Math.abs(angle)>=360||Math.abs(angle)<1e-8)throw Error('outline');
     const a=angle*Math.PI/180,k=.5/Math.tan(a/2),cx=(x+ex)/2-(ey-y)*k,cy=(y+ey)/2+(ex-x)*k,r=Math.hypot(x-cx,y-cy),start=Math.atan2(y-cy,x-cx),count=Math.max(1,Math.ceil(Math.abs(angle)/5));
     for(let n=1;n<count;n++){const t=n/count,aa=start+a*t;points.push([cx+r*Math.cos(aa),cy+r*Math.sin(aa)])}push(ex,ey);
    }
    else return null;
   }
   return points;
  }
  function assembleNormalOutline(polys,shape){
   const joinTolerance=5,edges=[];
   for(const row of polys){let points;try{points=decodeOpenPoly(row.path)}catch{points=null}if(!points||points.length<2||pointDistance(points[0],points.at(-1))<=.5)continue;edges.push({points})}
   if(edges.length<3)return null;
   const used=new Set(),out=edges[0].points.slice();used.add(0);let current=out.at(-1);
   for(let step=1;step<edges.length;step++){
    const candidates=[];
    for(let i=0;i<edges.length;i++)if(!used.has(i)){
     const edge=edges[i],a=pointDistance(current,edge.points[0]),b=pointDistance(current,edge.points.at(-1));
     if(a<=joinTolerance)candidates.push({i,reverse:false,distance:a});
     if(b<=joinTolerance)candidates.push({i,reverse:true,distance:b});
    }
    if(!candidates.length)return null;candidates.sort((a,b)=>a.distance-b.distance);
    const choice=candidates[0],points=choice.reverse?edges[choice.i].points.slice().reverse():edges[choice.i].points.slice();points[0]=current;out.push(...points.slice(1));current=out.at(-1);used.add(choice.i);
   }
   if(pointDistance(current,out[0])>joinTolerance)return null;out[out.length-1]=out[0];
   try{return shape.clean(out.map(([x,y])=>[mm(x),mm(y)]))}catch{return null}
  }
  function containsCopper(points,rows){
   if(!points)return false;const inside=(x,y)=>{const shape=typeof module==='undefined'?contour:require('./outline').contour;return shape.signed(points,[x,y])>=-.002};
   const coords=[];for(const o of rows('LINE'))for(const [x,y] of [[o.startX,o.startY],[o.endX,o.endY]])if(Number.isFinite(x)&&Number.isFinite(y))coords.push([mm(x),mm(y)]);
   return !coords.length||coords.every(([x,y])=>inside(x,y));
  }
 // Professional PCB records store routed openings as solid, netless multi-layer fills.
 // A copper pour, graphics on other layers and an open/ambiguous contour are not cuts.
 function readCutouts(fills,layers,outline,shape){
  const cutouts=[],boxes=[],multi=layers.filter(l=>l.layerId===12);
  let rejected=0,handled=0,budget=8192;
  const outerBox=shape.bounds(outline);
  function intersects(a,b){
   for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
    if(shape.intersect(a[i],a[(i+1)%a.length],b[j],b[(j+1)%b.length]))return true;
   }
   return false;
  }
  for(const f of fills){
   if(f.layerId!==12||multi.length!==1||multi[0].layerType!=='MULTI'||f.fillStyle!=='SOLID'||f.netName||
      f.isBridgingCopper||f.preNet||(f.networkList!=null&&(!Array.isArray(f.networkList)||f.networkList.length)))continue;
   handled++;
   try{
    if(handled>512||!Array.isArray(f.path)||f.path.length!==1||!Array.isArray(f.path[0])||budget<=0||cutouts.length>=256)throw Error();
    const path=f.path[0];
    if(path.length>8192)throw Error();
    const ring=shape.fromPCB(path,mm);
    budget-=ring.length;
    const box=shape.bounds(ring),[l,r,b,t]=box;
    if(budget<0||l<=outerBox[0]||r>=outerBox[1]||b<=outerBox[2]||t>=outerBox[3]||
       shape.signed(outline,ring[0])<=0||intersects(ring,outline))throw Error();
    // Prevent overlapping or nested records from toggling solid islands back on.
    let duplicate=false;
    for(let i=0;i<cutouts.length;i++){
     const [x,u,y,v]=boxes[i];if(r<x||u<l||t<y||v<b)continue;
     const other=cutouts[i];
     if(shape.same(other,ring)){duplicate=true;break}
     if(shape.signed(other,ring[0])>=0||shape.signed(ring,other[0])>=0||intersects(ring,other))throw Error();
    }
    if(!duplicate){cutouts.push(ring);boxes.push(box)}
   }catch{rejected++}
  }
  return {cutouts,rejected,handled};
 }
 function parse(text,edges=[0,60,0,40],expected,standalone=false,placement=null){
  const live=new Map();
  for(const line of text.replace(/^\uFEFF/,'').trim().split(/\r?\n/)){
   if(!line.trim())continue;
   const i=line.indexOf('||');requireShape(i>0,'请选择解压后的嘉立创 PCB 文本 .epcb2');
   const head=JSON.parse(line.slice(0,i)),type=head.type,key=JSON.stringify([type,head.id]),body=line.slice(i+2).replace(/\|$/,'');
   if(!body){live.delete(key);continue}
   if(['DOCHEAD','CANVAS','LAYER','LAYER_PHYS','POLY','PAD','LINE','VIA','STRING','ARC','COMPONENT','POUR','POURED','LAYER_FILL','FILL','COPPERZONE','COPPERFILLED','IMAGE'].includes(type))live.set(key,{type,id:head.id,obj:JSON.parse(body)});
  }
  const records=[...live.values()],rows=type=>records.filter(r=>r.type===type).map(r=>r.obj),
   c=rows('CANVAS')[0];
  requireShape(rows('DOCHEAD')[0]?.docType==='PCB'&&c&&c.originX===0&&c.originY===0,'仅支持零原点 .epcb2 板图');
  const shape=typeof module==='undefined'?contour:require('./outline').contour;
  const boardPolys=rows('POLY').filter(o=>o.layerId===11);
  const outline=boardPolys.filter(o=>o.polyType==null||o.polyType==='BOARD_OUTLINE'||o.polyType==='NORMAL'&&boardPolys.length===1);
  const marked=outline.length===1?outline[0]:null;
  let p=marked?.path,points=null,outlineKind='single';
  if(p)try{points=shape.fromPCB(p,mm)}catch{points=null}
  if(!containsCopper(points,rows)){
   const assembled=assembleNormalOutline(rows('POLY').filter(o=>o.layerId===11&&o.polyType==='NORMAL'),shape);
   if(assembled){points=assembled;p=null;outlineKind='assembled'}
  }
  requireShape(points&&!rows('LINE').concat(rows('ARC')).some(r=>r.layerId===11&&(!r.polyType||r.polyType==='BOARD_OUTLINE')),'板框需为单个闭合 POLY');
  const rect=shape.bounds(points);
  requireShape(standalone||outlineKind==='assembled'||rect.every((n,i)=>Math.abs(edges[i]-n)<=.002)&&shape.same(points,expected||shape.box(edges)),'板框与当前 DXF 不重合，请核对倒角和缺口');
  const {inside,contained}=geometry(points);
  const layers=rows('LAYER').filter(o=>['TOP','BOTTOM','SIGNAL','PLANE'].includes(o.layerType)&&o.use!==false).map(o=>({id:o.layerId,name:o.layerType==='TOP'?'顶层':o.layerType==='BOTTOM'?'底层':'内层 '+(o.layerId-14)}));
  requireShape(layers.every(o=>Number.isInteger(o.id)&&o.id>0&&o.id<=1024)&&layers.length<=66,'未知的走线层编号');
  requireShape(new Set(layers.map(o=>o.id)).size===layers.length,'铜层编号重复');
  const byLayer=id=>layers.some(o=>o.id===id);
  const net=o=>{const s=String(o.netName||'');requireShape(s.length<=240&&!/[\x00-\x1F]/.test(s),'网络名称异常');return s};
  const lines=[],pads=[],vias=[],silk=[],letters=[],lands=rows('PAD').concat(placement?.pads||[]);
  let skipped=0;
  requireShape(rows('LINE').length+lands.length+rows('VIA').length<=15500,'板图图元过多');
  for(const o of rows('LINE')){
   if(!byLayer(o.layerId)){if(o.netName)skipped++;continue}
   const [x,y,u,v]=[o.startX,o.startY,o.endX,o.endY].map(mm);
   requireShape(contained(x,y,u,v),'有走线超出当前板框');
   lines.push({layer:o.layerId,net:net(o),x,y,u,v,w:size(o.width)});
  }
  for(const o of lands){
   if(o.hole&&!o.plated&&!o.netName)continue;
   const through=!!o.hole&&o.layerId===12&&o.plated===true&&['ROUND','SLOT'].includes(o.hole.holeType);
   const shape=o.defaultPad?.padType,dx=o.padOffsetX??0,dy=o.padOffsetY??0;
   if((o.hole?!through:!byLayer(o.layerId))||![dx,dy].every(v=>Number.isFinite(v)&&Math.abs(v)<=.01)||!['RECT','ELLIPSE','OVAL'].includes(shape)||o.specialPad?.length){skipped++;continue}
   const x=mm(o.centerX),y=mm(o.centerY),angle=o.padAngle??0;
   if(!inside(x,y)||!Number.isFinite(angle)){skipped++;continue}
   const pad={layer:o.layerId,net:net(o),id:String(o.num??''),x,y,w:size(o.defaultPad.width),h:size(o.defaultPad.height),angle,round:shape==='ELLIPSE'};
   if(shape==='OVAL')pad.oval=true;
   if(through){
    const w=size(o.hole.width),h=o.hole.holeType==='ROUND'?w:size(o.hole.height),a=o.relativeAngle??0;
    if(!Number.isFinite(a)||Math.min(w,h)>Math.min(pad.w,pad.h)||Math.max(w,h)>Math.max(pad.w,pad.h)){skipped++;continue}
    pad.drill={w,h,angle:a,slot:o.hole.holeType==='SLOT'};
   }
   pads.push(pad);
  }
  for(const o of rows('VIA')){
   if(o.viaType!=='NORMAL'&&o.viaType!==0){skipped++;continue}
   const x=mm(o.centerX),y=mm(o.centerY),w=size(o.viaDiameter),d=size(o.holeDiameter);
   requireShape(inside(x,y)&&d<w,'通孔尺寸或位置错误');vias.push({x,y,w,d,net:net(o),through:o.viaType==='NORMAL'});
  }
  for(const o of rows('POLY')){
   if(byLayer(o.layerId)){skipped++;continue}
   if(o.layerId===3&&Array.isArray(o.path)&&o.path[2]==='L'&&o.path.length>=5&&o.path.length%2===1&&o.path.filter((_,i)=>i!==2).every(Number.isFinite))silk.push({w:size(o.width),points:o.path.filter((_,i)=>i!==2).map(mm)});
  }
  for(const o of rows('STRING'))if(o.layerId===3&&!o.angle&&!o.mirror)letters.push({x:mm(o.x),y:mm(o.y),h:size(o.fontSize),text:String(o.text).slice(0,80)});
  const multiFills=rows('FILL');
  const {cutouts,rejected,handled}=readCutouts(multiFills,rows('LAYER'),points,shape);
  const omitted={},omit=(kind,n)=>{if(n)omitted[kind]=n};
  omit('其他走线或焊盘',skipped);omit('弧线',rows('ARC').length);
  const pours=rows('POUR').filter(o=>byLayer(o.layerId)&&o.netName).map(o=>({layer:o.layerId,net:net(o)}));
  const pourById=new Map(records.filter(r=>r.type==='POUR').map(r=>[String(r.id),r.obj])),filled=[],fillGroupIds=new Set(),seenPouredIds=new Set();let invalidFills=0,fillContours=0;
  const fills=records.filter(r=>r.type==='POURED');
  const geomLib=typeof pourGeometry==='undefined'?require('./pour-geometry'):pourGeometry;
  const boundsOf=paths=>{let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity;for(const ring of paths)for(const [x,y] of ring){loX=Math.min(loX,x);hiX=Math.max(hiX,x);loY=Math.min(loY,y);hiY=Math.max(hiY,y)}return Number.isFinite(loX)?[loX,hiX,loY,hiY]:null};
  const sourceBounds=parent=>{const paths=Array.isArray(parent?.path)?parent.path:[];let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity;for(const p of paths){let pts=[];try{if(p?.[0]==='R'){const [,x,y,w,h,rot=0]=p,cx=x+w/2,cy=y-h/2,a=rot*Math.PI/180;pts=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([u,v])=>[(cx+u*Math.cos(a)-v*Math.sin(a))*.0254,(cy+u*Math.sin(a)+v*Math.cos(a))*.0254])}else pts=geomLib.flatten(p,1)}catch{}for(const [x,y] of pts){loX=Math.min(loX,x);hiX=Math.max(hiX,x);loY=Math.min(loY,y);hiY=Math.max(hiY,y)}}return Number.isFinite(loX)?[loX,hiX,loY,hiY]:null};
  const calibration=(parent,groups)=>{const source=sourceBounds(parent),boardRect=shape.bounds(points),boardBox=[boardRect[0],boardRect[1],boardRect[2],boardRect[3]],candidates=[];for(const factor of [1,10]){try{let pathCount=0,pointCount=0;const paths=groups.filter(g=>g?.fill&&Array.isArray(g.path)).flatMap(g=>g.path.map(path=>{if(++pathCount>6000)throw Error('count');const ring=geomLib.flatten(path,factor);pointCount+=ring.length;if(pointCount>50000)throw Error('count');return ring}));if(!paths.length)continue;for(const ring of paths)for(const [x,y] of ring)if(!inside(x,y)||source&&(x<source[0]-.3||x>source[1]+.3||y<source[2]-.3||y>source[3]+.3))throw Error('bounds');const box=boundsOf(paths),ref=source||boardBox,ratio=Math.min((box[1]-box[0])/(ref[1]-ref[0]),(box[3]-box[2])/(ref[3]-ref[2]));if(ratio>.015&&ratio<=1.04)candidates.push({factor,ratio})}catch{}}candidates.sort((a,b)=>b.ratio-a.ratio);return candidates[0]?.factor||null};
  for(const row of fills){
   let keyed;try{keyed=Array.isArray(row.id)?row.id:JSON.parse(row.id)}catch{invalidFills++;continue}
   if(!Array.isArray(keyed)||keyed[0]!=='POURED'||typeof keyed[1]!=='string'){invalidFills++;continue}
   const parent=pourById.get(keyed[1]);if(!parent||!byLayer(parent.layerId)||!parent.netName){invalidFills++;continue}seenPouredIds.add(keyed[1]);
   if(!Array.isArray(row.obj.pourFill)){invalidFills++;continue}const factor=calibration(parent,row.obj.pourFill);if(!factor){invalidFills++;continue}const groups=[];
   for(const g of row.obj.pourFill||[]){
    if(!g?.fill||!Array.isArray(g.path)||!g.path.length)continue;
    try{
     const paths=g.path.map(path=>geomLib.flatten(path,factor));
     if(paths.some(q=>q.length<3||q.length>20000))throw Error('contour');
     for(const q of paths)for(const [x,y] of q)requireShape(inside(x,y),'铺铜轮廓超出板框，暂不显示');
     groups.push({paths});fillContours+=paths.length;
    }catch{invalidFills++}
   }
   if(groups.length){for(const group of groups)filled.push({id:keyed[1],layer:parent.layerId,net:net(parent),groups:[group]});fillGroupIds.add(keyed[1])}
  }
  const unresolvedPours=records.filter(r=>r.type==='POUR'&&byLayer(r.obj.layerId)&&r.obj.netName&&!seenPouredIds.has(String(r.id))).length;
  omit('铺铜填充异常或缺失',invalidFills+unresolvedPours);
  omit('图像',rows('IMAGE').length);
  omit('未解析的多层开槽轮廓',rejected);
  omit('其他填充记录',records.filter(r=>['LAYER_FILL','FILL','COPPERZONE','COPPERFILLED'].includes(r.type)).length-handled);
  omit('未关联封装',placement?placement.unknown:rows('COMPONENT').length);
  skipped=Object.values(omitted).reduce((s,v)=>s+v,0);
  requireShape(lines.length>0&&lines.length+pads.length+vias.length<=15000,'需要可读的铜层直线，当前最多预览 15000 个铜图元');
  const phys=rows('LAYER_PHYS'),stack=phys.some(o=>o.material&&o.thickness>5)?phys.reduce((s,o)=>s+mm(o.thickness??0),0):0;
  const used=new Set([...lines,...pads,...filled].map(o=>o.layer));if(pads.some(o=>o.drill)){used.add(1);used.add(2)}
  const mounting=standalone?lands.filter(o=>o.hole&&!o.plated&&!o.netName&&o.hole.holeType==='ROUND'&&!o.padOffsetX&&!o.padOffsetY).map((o,i)=>({id:/^H[0-9]{1,5}$/.test(o.num)?o.num:'P'+(i+1),x:mm(o.centerX),y:mm(o.centerY),r:size(o.hole.width)/2})):[];
  if(standalone)requireShape(mounting.length<=500,'非金属化孔过多');
  return {...(cutouts.length?{cutouts}:{}),...(skipped?{omitted}:{}),...(pours.length?{pours}:{}),...(filled.length?{filled}:{}),...(fillContours?{fillContours}:{}),...(standalone?{outline:points,mounting,circle:p?.[0]==='CIRCLE',curved:outlineKind==='assembled'||p?.includes('ARC')||p?.[0]==='CIRCLE'}:{}),layers:layers.filter(o=>used.has(o.id)).sort((a,b)=>(a.id===2?999:a.id)-(b.id===2?999:b.id)),lines,pads,vias,silk,letters,skipped,thickness:stack>.05&&stack<=10?+stack.toFixed(3):null};
 }
 function lesson(base){
  const lines=base.lines.filter(o=>!['CC1','CC2'].includes(o.net)&&(o.net!=='VBUS5'||(o.y>=4.1&&o.v>=4.1&&o.x<32&&o.u<32))),vias=[];
  function route(layer,net,points,w=.52){for(let i=2;i<points.length;i+=2)lines.push({layer,net,x:points[i-2],y:points[i-1],u:points[i],v:points[i+1],w})}
  function via(x,y,net='VBUS5'){vias.push({x,y,w:1.25,d:.56,net})}
  route(1,'VBUS5',[31.52,4.1,31.52,2.1,32.82,.8,37,.8,38,1.8,38,6],.35);via(38,6);
  route(15,'VBUS5',[38,6,38,19,33,24,18,24,13,29]);via(13,29);
  route(16,'VBUS5',[13,29,13,32,16,35,43,35,47,31,47,25]);via(47,25);
  route(2,'VBUS5',[47,25,51,21,51,16,49,14,43,14,40,11]);via(40,11);route(1,'VBUS5',[40,11,40,10],.35);
  for(const [n,d,x] of [['CC1',-1,26.875],['CC2',1,33.125]]){const a=30+d*.5,p=30+d*2.8;route(1,n,[a,5.905,a,7,a+d*1,8],.25);via(a+d*1,8,n);route(2,n,[a+d*1,8,a+d*1,17,30+d*5,20.5,30+d*12,20.5,30+d*15,17.5],.32);via(30+d*15,17.5,n);route(16,n,[30+d*15,17.5,30+d*11,13.5,30+d*6,13.5,p,10.7],.32);via(p,10.7,n);route(1,n,[p,10.7,x,10],.25)}
  return {...base,lines,vias,layers:[{id:1,name:'顶层'},{id:15,name:'内层 1'},{id:16,name:'内层 2'},{id:2,name:'底层'}]};
 }
 function models(board,reference){
  if(!board)return [];
  if(board.external)return board.componentModels||[];
  if(typeof fanSample!=='undefined'&&board.pads.length===fanSample.copper.pads.length&&fanSample.copper.pads.every(p=>board.pads.some(o=>o.id===p.id&&o.layer===1&&o.net===p.net&&o.angle===0&&!o.round&&['x','y','w','h'].every(k=>Math.abs(o[k]-p[k])<.002))))return fanSample.models;
  const same=board.pads.length===reference.pads.length&&reference.pads.every(p=>board.pads.some(o=>o.id===p.id&&o.net===p.net&&o.layer===1&&o.angle===0&&!o.round&&['x','y','w','h'].every(k=>Math.abs(o[k]-p[k])<.002)));
  if(!same)return [];
  return ['J1','R1','R2','R3','D1'].map(id=>{const lands=board.pads.filter(p=>p.id.startsWith(id+'.')),mean=k=>lands.reduce((a,p)=>a+p[k],0)/lands.length;return {id,x:mean('x'),y:id==='J1'?2.66:mean('y'),kind:id[0]}});
 }
 return {geometry,parse,lesson,models,standalone:(text,placement)=>parse(text,null,null,true,placement)};
})();
if(typeof module!=='undefined'){
 module.exports=bridgeCopper;
 if(require.main===module){const fs=require('node:fs'),board=bridgeCopper.parse(fs.readFileSync(process.argv[2],'utf8'));require('node:assert/strict').ok(board.lines.length===25&&board.pads.length===18&&board.layers.length===1&&board.layers[0].id===1&&!board.skipped&&!board.vias.length);fs.writeFileSync(require('node:path').join(__dirname,'reference-board.js'),'// FB-01D / generated by copper.js. Dimensions in mm.\nconst FB01D='+JSON.stringify(board).replaceAll('<','\\u003c')+';\nif(typeof module!=="undefined")module.exports=FB01D;\n')}
}



