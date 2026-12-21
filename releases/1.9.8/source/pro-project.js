'use strict';
// Index document ranges before resolving references so unrelated boards and library
// documents cannot leak geometry into the selected PCB.
const fbProProject=(()=>{
 const check=(ok,msg='嘉立创工程记录不完整，请从原工程重新另存为 V3 格式。')=>{if(!ok)throw Error(msg)};
 function index(text){
  const boards=[],library=new Map(),devices=new Map();let current=null,records=0;
  const finish=end=>{if(current)current.end=end};
  try{
   for(let start=0;start<text.length;){
    let end=text.indexOf('\n',start);if(end<0)end=text.length;const at=start;start=end+1;
    const line=text.slice(at,end).trim();if(!line)continue;
    check(++records<=400000,'工程记录过多，请只另存当前 PCB 文档。');const i=line.indexOf('||');check(i>0&&i<16384);
    const head=JSON.parse(line.slice(0,i));check(typeof head?.type==='string');
    const body=()=>JSON.parse(line.slice(i+2).replace(/\|$/,'')||'null');
    if(head.type==='DOCHEAD'){
     finish(at);const doc=body();check(typeof doc?.docType==='string');current=null;
     if(doc.docType==='PCB'){
      check(boards.length<200,'工程中的 PCB 超过 200 块，请导出单个文档。');current={start:at,title:'',pcb:true,number:boards.length+1};boards.push(current);
     }else if(['FOOTPRINT','DEVICE'].includes(doc.docType)&&typeof doc.uuid==='string'&&doc.uuid){
      const map=doc.docType==='FOOTPRINT'?library:devices;check(map.size<20000,'工程元件库数量过多。');current={start:at};map.set(doc.uuid,map.has(doc.uuid)?null:current);
     }
    }else if(current?.pcb&&head.type==='META'){
     const title=body()?.title;current.title=typeof title==='string'?title.replace(/[\x00-\x1f\x7f/\\]/g,' ').trim().slice(0,120):'';
    }
   }finish(text.length);
  }catch(e){if(e instanceof SyntaxError)throw Error('无法读取嘉立创工程的文档头或标题，请重新导出。');throw e}
  check(boards.length,'工程中没有 PCB 文档。请先在嘉立创打开包含板图的工程，再另存为 V3 格式。');
  for(const item of boards){item.title||='PCB '+item.number;item.path=item.number+' · '+item.title}
  function select(item){
   check(boards.includes(item));const source=text.slice(item.start,item.end);check(source.length<=16*1024*1024,'所选 PCB 超过 16 MB。');
   const cache=new Map(),deviceCache=new Map();
   function device(uuid){
    if(!uuid||deviceCache.has(uuid))return deviceCache.get(uuid)||null;const range=devices.get(uuid);if(!range){deviceCache.set(uuid,null);return null}
    const meta=live(text.slice(range.start,range.end),['META']).find(o=>o.type==='META')?.data?.attributes||null;deviceCache.set(uuid,meta);return meta;
   }
   function footprint(uuid,fallback=''){
    const key=uuid+'|'+fallback;if(cache.has(key))return cache.get(key);
    const range=library.get(uuid)||library.get(fallback);if(!range){cache.set(key,null);return null}
    const rows=live(text.slice(range.start,range.end),['CANVAS','PAD','POLY']),canvas=rows.find(o=>o.type==='CANVAS')?.data;
    const pads=canvas&&(canvas.originX||canvas.originY)?null:rows.filter(o=>o.type==='PAD'),outlines=rows.filter(o=>o.type==='POLY'&&o.data.layerId===48).map(o=>o.data.path).filter(Array.isArray);const result=pads?{pads,outlines}:null;cache.set(key,result);return result;
   }
   return {title:item.title,number:item.number,source,...placements(source,footprint,device)};
  }
  return {boards,select};
 }
 function live(text,kinds){
  const map=new Map();for(const line of text.split(/\r?\n/)){
   if(!line.trim())continue;const i=line.indexOf('||'),{id,type}=JSON.parse(line.slice(0,i));if(!kinds.includes(type))continue;
   const k=JSON.stringify([type,id]),body=line.slice(i+2).trimEnd().replace(/\|$/,'');if(!body)map.delete(k);else map.set(k,{type,id,data:JSON.parse(body)});
  }return [...map.values()];
 }
 function placements(source,footprint,device){
  const attrs=new Map(),nets=new Map(),parts=[],pads=[],componentModels=[],mountingRefs=[];
  const key=(id,num,pin)=>JSON.stringify([id,String(num),pin]);
  const safeId=x=>typeof x==='string'&&x.length<=120?x:'';
  function metadata(a,dev){
   const title=String(a['3D Model Title']||dev?.['3D Model Title']||'').slice(0,160);
   const raw=String(a['3D Model Transform']||dev?.['3D Model Transform']||''),tokens=raw.split(',');
   const transform=tokens.length===9&&tokens.every(s=>s.trim()!==''&&Number.isFinite(+s)&&Math.abs(+s)<1e6)?tokens.map(Number):null;
   const dimension=key=>{
    const re=new RegExp('(?:^|[-_])'+key+'(\\d+(?:\\.\\d{1,3})?)(?=[-_]|$)','gi');
    const values=[...title.matchAll(re)].map(v=>Number(v[1]));
    return values.length===1&&values[0]>0&&values[0]<=100000?values[0]:null;
   };
   const diameter=/(?:^|[-_])(?:CAP[A-Z0-9]*|ELECTROLYT[A-Z0-9]*|电容)(?:[-_]|$)/i.test(title)?dimension('D'):null;
   const nominal=dimension('H');
   // Do not treat transform Z offsets, pitch, pad size or an unknown tilt as installed height.
   const uncertain=raw&&(!transform||transform[4]!==0||transform[5]!==0||transform[8]!==0);
   const height=uncertain?null:nominal;
   return {title,transform,diameter,nominal,height,heightSource:height?'器件型号标称值':nominal?'安装变换待核对':'未提供',length:dimension('L'),width:dimension('W')};
  }
  function modelFor(id,c,a,dev,fp,meta){
   if(![1,2].includes(c.layerId)||![c.x,c.y,c.angle??0].every(Number.isFinite)||Math.abs(c.x)>4e6||Math.abs(c.y)>4e6)return null;
   const {title,transform,diameter}=meta;
   const pick=(field,index)=>meta[field]??diameter??(transform&&transform[index]?Math.abs(transform[index])*.0254:null);
   const localOutlines=[];let localCount=0;for(const path of fp?.outlines||[]){if(localOutlines.length>=100||localCount>=8000)break;try{const geom=typeof pourGeometry==='undefined'?require('./pour-geometry'):pourGeometry,ring=geom.flatten(path,1);if(ring.length+localCount<=8000){localOutlines.push(ring);localCount+=ring.length}}catch{}}
   let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;for(const ring of localOutlines)for(const [x,y] of ring){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}if(!Number.isFinite(minX)){minX=maxX=minY=maxY=NaN}
   const w=pick('length',0)??(Number.isFinite(minX)?maxX-minX:null),h=pick('width',1)??(Number.isFinite(minY)?maxY-minY:null);
   if(!Number.isFinite(w)||!Number.isFinite(h)||w<.2||h<.2||w>1000||h>1000)return null;
   const ref=safeId(attrs.get(id)?.Designator).trim(),rawName=title||String(dev?.Footprint||a.Footprint||'');
   const kind=/USB|TYPE[-_ ]?C/i.test(rawName)?'J':/SOP|QFN|IC/i.test(rawName)?'IC':/LED/i.test(rawName)?'D':/CAP|电容|^C\d/i.test(rawName)||/^C\d/i.test(ref)?'C':/RES|R0805|^R\d/i.test(rawName)?'R':/SW-/i.test(rawName)?'SW':'PART';
   const angle=(c.angle??0)+(transform?transform[3]:0),rad=(c.angle??0)*Math.PI/180,mirror=c.layerId===2?-1:1;
   const ox=transform?transform[6]*.0254:0,oy=transform?transform[7]*.0254:0;
   const x=c.x*.0254,y=c.y*.0254,outline=localOutlines.map(ring=>ring.map(([lx,ly])=>[x+lx*Math.cos(rad)-mirror*ly*Math.sin(rad),y+lx*Math.sin(rad)+mirror*ly*Math.cos(rad)]));
   return {id,ref:ref||'#'+id,label:ref||'#'+id,kind,title,layer:c.layerId,x:x+ox*Math.cos(rad)-oy*mirror*Math.sin(rad),y:y+ox*Math.sin(rad)+oy*mirror*Math.cos(rad),angle,w,h,outline,height:meta.height,nominal:meta.nominal,diameter,heightSource:meta.heightSource,simplified:true};
  }
  for(const {id,type,data} of live(source,['COMPONENT','ATTR','PAD_NET'])){
   if(type==='COMPONENT')parts.push({id,data});
   if(type==='ATTR'&&['Footprint','Designator','Device','3D Model','3D Model Title','3D Model Transform'].includes(data.key)){
    if(!attrs.has(data.parentId))attrs.set(data.parentId,{});attrs.get(data.parentId)[data.key]=data.value;
   }
   if(type==='PAD_NET'){
    let fields;try{fields=Array.isArray(id)?id:JSON.parse(id)}catch{continue}
    if(Array.isArray(fields)&&fields.length===4&&fields[0]==='PAD_NET')nets.set(key(...fields.slice(1)),data.padNet);
   }
  }
  let linked=0,unknown=0,unmarked=0,unmapped=0;
  for(const {id,data:c} of parts){
   const attr=attrs.get(id)||{};let devKey=String(attr.Device||'').split('|')[0];
   if(!devKey&&c.attrs?.DeviceName){try{devKey=JSON.parse(c.attrs.DeviceName).uuid||''}catch{}}
   const dev=device(devKey),fp=footprint(attr.Footprint,dev?.Footprint||''),ref=String(attr.Designator??dev?.Designator??'').trim(),meta=metadata(attr,dev),model=modelFor(id,c,attr,dev,fp,meta);
   if([1,2].includes(c.layerId))mountingRefs.push({ref:model?.ref||ref||'#'+id,layer:c.layerId,
    ...([c.x,c.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=4e6)?{x:c.x*.0254,y:c.y*.0254}:{}),
    title:meta.title,height:meta.height,nominal:meta.nominal,heightSource:meta.heightSource,diameter:meta.diameter,
    planSize:model?{w:+model.w.toFixed(4),h:+model.h.toFixed(4),scope:'模型平面参考尺寸，非装后最大外廓'}:null});
   if(model)componentModels.push(model);
   if(!fp?.pads?.length||![1,2].includes(c.layerId)||![c.x,c.y,c.angle??0].every(Number.isFinite)){unknown++;continue}
   check(pads.length+fp.pads.length<=15000,'封装展开后超过 15000 个焊盘。');
   const bottom=c.layerId===2,sign=bottom?-1:1,angle=c.angle??0,theta=angle*Math.PI/180,cos=Math.cos(theta),sin=Math.sin(theta);linked++;if(!ref)unmarked++;
   for(const {id:pin,data:p} of fp.pads){
    check([p.centerX,p.centerY,p.padAngle??0].every(Number.isFinite),'封装焊盘坐标异常。');
    const x=p.centerX,y=sign*p.centerY,net=nets.get(key(id,p.num,pin));if(typeof net!=='string')unmapped++;
    const layer=bottom&&[1,2].includes(p.layerId)?3-p.layerId:p.layerId,label=ref?ref+'.'+(p.num??''):'#'+id+' / '+(p.num??'');
    check(label.length<=240&&typeof net!=='object','工程焊盘编号或网络格式异常.');
    pads.push({...p,num:label,netName:typeof net==='string'?net:'',layerId:layer,centerX:c.x+x*cos-y*sin,centerY:c.y+x*sin+y*cos,padAngle:angle+sign*(p.padAngle??0),relativeAngle:sign*(p.relativeAngle??0)});
   }
  }
  const notes=[];
  if(parts.length)notes.push(`已关联 ${linked} / ${parts.length} 个元件封装。PCB 层可识别 ${componentModels.length} 个元件外形，按器件模型的平面尺寸简化显示；只使用型号中明确给出的 H 高度。`);
  if(unmarked)notes.push(`${unmarked} 个元件无位号，焊盘以 # 加内部编号标记。`);
  if(unmapped)notes.push(`${unmapped} 个封装焊盘缺少网络映射，未推测连接。`);
  if(componentModels.some(m=>m.height==null))notes.push(`${componentModels.filter(m=>m.height==null).length} 个元件缺少明确装后高度，3D 只标出其板面轮廓，装配检查须手动输入实测或手册尺寸。`);
  return {pads,unknown,notes,linked,unmarked,unmapped,componentModels,mountingRefs};
 }
 return {index};
})();
if(typeof module!=='undefined')module.exports=fbProProject;
