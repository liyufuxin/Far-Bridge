'use strict';
// Structural pre-check only. It deliberately avoids temperature, heat-flow,
// thermal-resistance and power estimates because PCB files do not establish them.
const FBThermal=(()=>{
 const cleanRef=value=>String(value??'').trim();
 const parseRefs=value=>[...new Set(String(value??'').split(/[，,;；\s]+/).map(cleanRef).filter(Boolean))];
 const finite=value=>Number.isFinite(value);
 const round=value=>finite(value)?+value.toFixed(4):null;
 function boxOf(model){
  if(Array.isArray(model?.outline)&&model.outline.length){
   const points=model.outline.flat().filter(p=>Array.isArray(p)&&p.length>=2&&p.every(finite));
   if(points.length){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);return [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];}
  }
  if([model?.x,model?.y,model?.w,model?.h].every(finite))return [model.x-model.w/2,model.x+model.w/2,model.y-model.h/2,model.y+model.h/2];
  return null;
 }
 function overlap(a,b){return !!a&&!!b&&a[0]<b[1]&&b[0]<a[1]&&a[2]<b[3]&&b[2]<a[3];}
 function index(pcb){
  const map=new Map();
  for(const raw of [...(pcb?.componentModels||[]),...(pcb?.mountingRefs||[])]){
   const ref=cleanRef(raw.ref);if(!ref||map.has(ref))continue;
   map.set(ref,{...raw,ref,box:boxOf(raw)});
  }
  // Prefer the model with an actual outline and dimensions if both arrays contain a ref.
  for(const raw of pcb?.componentModels||[]){
   const ref=cleanRef(raw.ref);if(!ref)continue;
   const prev=map.get(ref);map.set(ref,{...prev,...raw,ref,box:boxOf(raw)||prev?.box||null});
  }
  return map;
 }
 function offsetBox(box,bounds){
  if(!box||!Array.isArray(bounds)||bounds.length<4)return box;
  return [box[0]-bounds[0],box[1]-bounds[0],box[2]-bounds[2],box[3]-bounds[2]];
 }
 function supportCandidate(model,boxes,bounds){
  const box=offsetBox(model.box,bounds);return Array.isArray(boxes)&&boxes.some(b=>overlap(box,b));
 }
 function review(pcb,options={}){
  const refs=parseRefs(options.refs),models=index(pcb),all=[...models.values()];
  if(!refs.length)return {configured:false,available:all.length>0,status:all.length?'idle':'unavailable',refs:[],rows:[],notes:all.length?['请输入需要关注的疑似热源位号。']:[`当前板图没有可用的封装模型或位号高度记录。`],limits:{temperature:false,thermalSimulation:false}};
  const cavity=finite(options.cavityHeight)&&options.cavityHeight>0?options.cavityHeight:null;
  const thickness=finite(pcb?.thickness)&&pcb.thickness>0?pcb.thickness:null;
  const supportBoxes=Array.isArray(options.supportBoxes)?options.supportBoxes:[];
  const boardBounds=Array.isArray(options.boardBounds)?options.boardBounds:null;
  const requireContact=options.requireContact===true;
  const rows=refs.map(ref=>{
   const model=models.get(ref)||models.get(ref.toUpperCase())||models.get(ref.toLowerCase());
   if(!model)return {ref,status:'missing',title:'',kind:'',height:null,clearance:null,contact:null,message:'未找到该位号的封装模型或位置记录。'};
   const height=finite(model.height)&&model.height>0?model.height:null;
   const layer=model.layer===2?2:1;
   const clearance=height!=null&&layer===1&&cavity!=null&&thickness!=null?round(cavity-thickness-height):null;
   const contact=requireContact?supportCandidate(model,supportBoxes,boardBounds):null;
   let status='ready',message='高度已知，未发现顶面超出所填内腔。';
   if(height==null){status='unknown-height';message='缺少可靠装后高度，请查封装手册或实测。';}
   else if(layer===2){status='needs-input';message='\u5e95\u9762\u5143\u4ef6\u9700\u8981\u5e95\u90e8\u95f4\u9699\u6570\u636e\u3002';}
   else if(cavity==null||thickness==null){status='needs-input';message=thickness==null?'板厚缺失，无法计算顶部余量。':'请填写从 PCB 支撑面到上盖内侧的内腔高度。';}
   else if(clearance<=0){status='over-height';message=`顶部余量 ${clearance.toFixed(4)} mm，不足以放入所填内腔。`;}
   if(requireContact){
    if(!supportBoxes.length){status=status==='ready'?'needs-contact':status;message+='尚未提供支撑面，无法判断底部接触候选。';}
    else if(!contact){status=status==='ready'?'needs-contact':status;message+='未发现与该元件平面重叠的底部支撑候选。';}
    else message+='发现与该元件平面重叠的底部支撑候选，仍需核对材料、压力和实际接触。';
   }
   return {ref,title:model.title||'',kind:model.kind||'',layer,height:round(height),heightSource:model.heightSource||'未提供',clearance,contact,status,message,box:model.box||null};
  });
  const blocking=rows.some(row=>['missing','over-height'].includes(row.status));
  const pending=rows.some(row=>['unknown-height','needs-input','needs-contact'].includes(row.status));
  const status=blocking?'needs-review':pending?'pending':'ready';
  const notes=['这是高度与散热前置筛查，只检查封装高度、内腔余量和可疑接触区域。'];
  if(requireContact)notes.push('底部接触仅表示几何候选，不代表已经形成可靠导热通道。');
  notes.push('没有计算温度、热流、材料导热率、风道、热阻或散热效率，不能替代 Creo、CFD 或实物验证。');
  return {configured:true,available:all.length>0,status,refs,rows,notes,limits:{temperature:false,thermalSimulation:false},input:{refs:refs.join(','),cavityHeight:cavity,requireContact}};
 }
 return {parseRefs,index,review,boxOf,offsetBox,overlap};
})();
if(typeof module!=='undefined')module.exports=FBThermal;
