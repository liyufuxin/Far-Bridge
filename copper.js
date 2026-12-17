'use strict';
// Read only the geometry needed for the optional copper overlay. Nothing from the
// imported PCB is sent to the mechanical solver or the DXF repair path.
const bridgeCopper=(()=>{
 const requireShape=(ok,message)=>{if(!ok)throw Error(message)};
 const mm=n=>{requireShape(Number.isFinite(n)&&Math.abs(n)<4e6,'图元尺寸无效');return +(n*.0254).toFixed(5)};
 const size=n=>{const a=mm(n);requireShape(a>0,'图元尺寸须大于零');return a};
 function parse(text,edges=[0,60,0,40]){
  const live=new Map();
  for(const line of text.replace(/^\uFEFF/,'').trim().split(/\r?\n/)){
   if(!line.trim())continue;
   const i=line.indexOf('||');requireShape(i>0,'请选择解压后的嘉立创 PCB 文本 .epcb2');
   const head=JSON.parse(line.slice(0,i)),type=head.type;
   const key=JSON.stringify([type,head.id]),body=line.slice(i+2).replace(/\|$/,'');
   if(!body){live.delete(key);continue}
   if(['DOCHEAD','CANVAS','LAYER','LAYER_PHYS','POLY','PAD','LINE','VIA','STRING','ARC','COMPONENT','POUR','POURED','LAYER_FILL','FILL','COPPERZONE','COPPERFILLED'].includes(type))live.set(key,{type,obj:JSON.parse(body)});
  }
  const records=[...live.values()],rows=type=>records.filter(r=>r.type===type).map(r=>r.obj);
  const c=rows('CANVAS')[0];
  requireShape(rows('DOCHEAD')[0]?.docType==='PCB'&&c&&c.originX===0&&c.originY===0,'仅支持零原点 .epcb2 板图');
  const outline=rows('POLY').filter(o=>o.layerId===11);
  const p=outline[0]?.path;
  requireShape(outline.length===1&&p?.length===11&&p[2]==='L'&&p[0]===p[9]&&p[1]===p[10]&&!rows('LINE').concat(rows('ARC')).some(r=>r.layerId===11),'板框需为单个闭合矩形 POLY');
  const corners=[0,3,5,7].map(j=>[mm(p[j]),mm(p[j+1])]);
  const rect=typeof module==='undefined'?bounds(corners):require('./outline').bounds(corners);
  requireShape(rect.every((n,i)=>Math.abs(edges[i]-n)<=.002),'板框与当前 DXF 不重合，已取消叠加');
  const [l,r,b,t]=rect,inside=(x,y)=>x>=l-.002&&x<=r+.002&&y>=b-.002&&y<=t+.002;
  const layers=rows('LAYER').filter(o=>['TOP','BOTTOM','SIGNAL','PLANE'].includes(o.layerType)&&o.use!==false).map(o=>({id:o.layerId,name:o.layerType==='TOP'?'顶层':o.layerType==='BOTTOM'?'底层':'内层 '+(o.layerId-14)}));
  requireShape(layers.every(o=>Number.isInteger(o.id)&&o.id>0&&o.id<=1024)&&layers.length<=66,'未知的走线层编号');
  requireShape(new Set(layers.map(o=>o.id)).size===layers.length,'铜层编号重复');
  const byLayer=id=>layers.some(o=>o.id===id);
  const net=o=>{const s=String(o.netName||'');requireShape(s.length<=240&&!/[\x00-\x1F]/.test(s),'网络名称异常');return s};
  const lines=[],pads=[],vias=[],silk=[],letters=[];
  let skipped=0;
  for(const o of rows('LINE')){
   if(!byLayer(o.layerId)){if(o.netName)skipped++;continue}
   const [x,y,u,v]=[o.startX,o.startY,o.endX,o.endY].map(mm);
   requireShape(inside(x,y)&&inside(u,v),'有走线超出当前板框');
   lines.push({layer:o.layerId,net:net(o),x,y,u,v,w:size(o.width)});
  }
  for(const o of rows('PAD')){
   if(o.hole&&!o.plated&&!o.netName)continue;
   if(o.hole||!byLayer(o.layerId)||o.padOffsetX||o.padOffsetY||o.relativeAngle||!['RECT','ELLIPSE'].includes(o.defaultPad?.padType)){skipped++;continue}
   const x=mm(o.centerX),y=mm(o.centerY),angle=o.padAngle??0;
   if(!inside(x,y)||!Number.isFinite(angle)){skipped++;continue}
   pads.push({layer:o.layerId,net:net(o),id:String(o.num||''),x,y,w:size(o.defaultPad.width),h:size(o.defaultPad.height),angle,round:o.defaultPad.padType==='ELLIPSE'});
  }
  for(const o of rows('VIA')){
   if(o.viaType!=='NORMAL'&&o.viaType!==0){skipped++;continue}
   // Older numeric records may depend on a separate via rule for their span.
   // Keep their markers in 2D but never drill an assumed through-hole in 3D.
   const x=mm(o.centerX),y=mm(o.centerY),w=size(o.viaDiameter),d=size(o.holeDiameter);
   requireShape(inside(x,y)&&d<w,'通孔尺寸或位置错误');vias.push({x,y,w,d,net:net(o),through:o.viaType==='NORMAL'});
  }
  for(const o of rows('POLY')){
   if(byLayer(o.layerId)){skipped++;continue}
   if(o.layerId===3&&Array.isArray(o.path)&&o.path[2]==='L'&&o.path.length>=5&&o.path.length%2===1&&o.path.filter((_,i)=>i!==2).every(Number.isFinite))silk.push({w:size(o.width),points:o.path.filter((_,i)=>i!==2).map(mm)});
  }
  for(const o of rows('STRING'))if(o.layerId===3&&!o.angle&&!o.mirror)letters.push({x:mm(o.x),y:mm(o.y),h:size(o.fontSize),text:String(o.text).slice(0,80)});
  skipped+=records.filter(r=>['ARC','COMPONENT','POUR','POURED','LAYER_FILL','FILL','COPPERZONE','COPPERFILLED'].includes(r.type)).length;
  requireShape(lines.length>0&&lines.length+pads.length+vias.length<=15000,'需要可读的铜层直线，当前最多预览 15000 个铜图元');
  const phys=rows('LAYER_PHYS');
  const stack=phys.some(o=>o.material&&o.thickness>5)?phys.reduce((s,o)=>s+mm(o.thickness??0),0):0;
  const used=new Set([...lines,...pads].map(o=>o.layer));
  return {layers:layers.filter(o=>used.has(o.id)).sort((a,b)=>(a.id===2?999:a.id)-(b.id===2?999:b.id)),lines,pads,vias,silk,letters,skipped,thickness:stack>.05&&stack<=10?+stack.toFixed(3):null};
 }
 // A deliberately different teaching layout. Follow the same supply net across
 // four layers. It is scoped to the 2D x-ray view, never to the physical model.
 function lesson(base){
  const lines=base.lines.filter(o=>!['CC1','CC2'].includes(o.net)&&(o.net!=='VBUS5'||(o.y>=4.1&&o.v>=4.1&&o.x<32&&o.u<32))),vias=[];
  function route(layer,net,points,w=.52){
   for(let i=2;i<points.length;i+=2)lines.push({layer,net,x:points[i-2],y:points[i-1],u:points[i],v:points[i+1],w});
  }
  function via(x,y,net='VBUS5'){vias.push({x,y,w:1.25,d:.56,net})}
  route(1,'VBUS5',[31.52,4.1,31.52,2.1,32.82,.8,37,.8,38,1.8,38,6],.35);via(38,6);
  route(15,'VBUS5',[38,6,38,19,33,24,18,24,13,29]);via(13,29);
  route(16,'VBUS5',[13,29,13,32,16,35,43,35,47,31,47,25]);via(47,25);
  route(2,'VBUS5',[47,25,51,21,51,16,49,14,43,14,40,11]);via(40,11);
  route(1,'VBUS5',[40,11,40,10],.35);
  // Leave from the two CC terminals and return to their actual resistor pads.
  for(const [n,d,x] of [['CC1',-1,26.875],['CC2',1,33.125]]){
   const a=30+d*.5,p=30+d*2.8;
   route(1,n,[a,5.905,a,7,a+d*1,8],.25);via(a+d*1,8,n);
   route(2,n,[a+d*1,8,a+d*1,17,30+d*5,20.5,30+d*12,20.5,30+d*15,17.5],.32);via(30+d*15,17.5,n);
   route(16,n,[30+d*15,17.5,30+d*11,13.5,30+d*6,13.5,p,10.7],.32);via(p,10.7,n);
   route(1,n,[p,10.7,x,10],.25);
  }
  return {...base,lines,vias,layers:[{id:1,name:'顶层'},{id:15,name:'内层 1'},{id:16,name:'内层 2'},{id:2,name:'底层'}]};
 }
 function models(board,reference){
  if(!board)return [];
  const same=board.pads.length===reference.pads.length&&reference.pads.every(p=>board.pads.some(o=>o.id===p.id&&o.net===p.net&&o.layer===1&&o.angle===0&&!o.round&&['x','y','w','h'].every(k=>Math.abs(o[k]-p[k])<.002)));
  if(!same)return [];
  return ['J1','R1','R2','R3','D1'].map(id=>{
   const lands=board.pads.filter(p=>p.id.startsWith(id+'.'));
   const mean=k=>lands.reduce((a,p)=>a+p[k],0)/lands.length;
   return {id,x:mean('x'),y:id==='J1'?2.66:mean('y'),kind:id[0]};
  });
 }
 return {parse,lesson,models};
})();
if(typeof module!=='undefined'){
 module.exports=bridgeCopper;
 if(require.main===module){
  const fs=require('node:fs');
  const board=bridgeCopper.parse(fs.readFileSync(process.argv[2],'utf8'));
  require('node:assert/strict').ok(board.lines.length===25&&board.pads.length===18&&board.layers.length===1&&board.layers[0].id===1&&!board.skipped&&!board.vias.length);
  fs.writeFileSync(require('node:path').join(__dirname,'reference-board.js'),'// FB-01D / generated by copper.js. Dimensions in mm.\nconst FB01D='+JSON.stringify(board).replaceAll('<','\\u003c')+';\nif(typeof module!=="undefined")module.exports=FB01D;\n');
 }
}
