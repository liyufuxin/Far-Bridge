'use strict';
// The top and bottom paths share only the standoff. Zero is the inner floor.
const bridgeStack=(()=>{
 const near=x=>Math.abs(x)<1e-9?0:+x.toFixed(9);
 function parse(v,zero=false){
  const n=typeof v==='string'&&/^\s*(?:\d+(?:\.\d*)?|\.\d+)\s*$/.test(v)?Number(v):v;
  if(!Number.isFinite(n)||n<0||(!zero&&n===0)||n>100000||Math.abs(Math.round(n*1000)-n*1000)>1e-7)throw Error('请填入有效尺寸，最多保留三位小数。');
  return n;
 }
 // Arrays retain the order of the visible fields in the tolerance grid.
 function solve(values,tolerances=null,side='top'){
  if(!['top','bottom'].includes(side))throw Error('请选择安装面。');
  const bottom=side==='bottom',count=bottom?2:4,postIndex=bottom?0:1;
  if(!Array.isArray(values)||values.length!==count)throw Error(bottom?'请补全支柱和元件高度。':'请补全内腔、支柱、板厚和元件高度。');
  const a=values.map((v,i)=>parse(v,i===postIndex));
  if(tolerances!==null&&(!Array.isArray(tolerances)||tolerances.length!==count))throw Error('请填全公差。');
  const tol=tolerances===null?null:tolerances.map(v=>parse(v,true));
  if(tol&&tol.some((v,i)=>i===postIndex?v>a[i]:v>=a[i]))throw Error('偏差不能使尺寸为负或厚度为零。');
  const post=a[postIndex],part=a.at(-1),total=bottom?part:near(post+a[2]+part);
  const gap=near(a[0]-total),loss=tol?near(tol.reduce((x,y)=>x+y,0)):null,worst=tol?near(gap-loss):null;
  const status=gap<0?(bottom?'底壳干涉':'上盖干涉'):gap===0?'临界接触':worst!==null&&worst<0?'极限干涉风险':worst===0?'极限接触':tol?'极限有间隙':'名义有间隙';
  const dimensions=bottom?{post,part}:{lid:a[0],post,board:a[2],part};
  return {unit:'mm',side,datum:'底壳内表面',...dimensions,total,gap,tolerances:tol,toleranceOrder:Object.keys(dimensions),loss,worst,status};
 }
 function positions(pcb,models=[],side='top'){
  if(!pcb)return [];
  const parts=new Map(),layer=side==='bottom'?2:1,placed=new Set();
  // Prefer the mounting side from the placement over the copper side of any pad.
  for(const m of pcb.componentModels||[]){
   if(![1,2].includes(m.layer))continue;
   placed.add(m.ref);
   if(m.layer!==layer)continue;
   const height=Number.isFinite(m.height)&&m.height>0?m.height:null;
   if(parts.has(m.ref)){
    parts.set(m.ref,{id:m.ref,side,height:null,origin:'位号重复',kind:null,duplicate:true});continue;
   }
   parts.set(m.ref,{id:m.ref,side,height,origin:height?m.heightSource||'型号标称值':'未提供',kind:m.kind,outline:m.outline||[],title:m.title,nominal:m.nominal,diameter:m.diameter,heightSource:m.heightSource});
  }
  const seen=new Set();
  for(const m of pcb.mountingRefs||[]){
   if(![1,2].includes(m.layer))continue;
   placed.add(m.ref);
   if(m.layer!==layer)continue;
   if(seen.has(m.ref))parts.set(m.ref,{id:m.ref,side,height:null,origin:'位号重复',kind:null,duplicate:true});
   else if(!parts.has(m.ref))parts.set(m.ref,{id:m.ref,side,height:m.height??null,origin:m.heightSource||'封装尺寸缺失',kind:null,title:m.title,nominal:m.nominal,diameter:m.diameter,heightSource:m.heightSource});
   seen.add(m.ref);
  }
  for(const p of pcb.pads){
   if(p.layer!==layer||p.drill)continue;
   const id=/^([A-Za-z][A-Za-z0-9_-]{0,19})\.[^.\s]+$/.exec(p.id)?.[1];
   if(id&&!placed.has(id)&&!parts.has(id))parts.set(id,{id,side,height:null,origin:'焊盘位号',kind:null});
  }
  if(!pcb.external&&!pcb.skipped)for(const m of models){
   if((m.layer??1)!==layer||!parts.has(m.id)||parts.get(m.id).duplicate)continue;
   const value=m.z??(m.kind==='J'?3.25:['R','D'].includes(m.kind)?.7:null);
   if(Number.isFinite(value)&&value>0)parts.set(m.id,{id:m.id,side,height:value,origin:'简化模型',kind:m.kind});
  }
  return [...parts.values()].sort((a,b)=>(b.height??0)-(a.height??0)||a.id.localeCompare(b.id,'en',{numeric:true}));
 }
 function batch(parts,side,dimensions,tol=null){
  const rows=[],missing=[],invalid=[];
  let critical=null;
  for(const m of parts){
   if(m.side!==side)continue;
   if(m.height==null){missing.push(m.id);continue}
   try{
    const r={...solve([...dimensions,m.height],tol,side),ref:m.id,origin:m.origin};
    rows.push(r);if(!critical||r.gap<critical.gap)critical=r;
   }catch(e){invalid.push({ref:m.id,error:e.message})}
  }
  return {side,rows,missing,invalid,critical,total:rows.length+missing.length+invalid.length};
 }
 function projection(parts,x,y,diameter){
  const geo=typeof module==='undefined'?contour:require('./outline').contour;
  const coord=s=>{if(!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(s))||Math.abs(+s)>100000)throw Error('请填写有效的 X 和 Y 坐标。');return +s};
  x=coord(x);y=coord(y);diameter=parse(diameter);
  const hits=[],missing=[],checked=[];
  for(const m of parts){
   if(m.side!=='bottom')continue;
   const rings=(m.outline||[]).filter(p=>p.length>=3&&p.every(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)));
   if(!rings.length){missing.push(m.id);continue}
   // Conservative screen: treat each footprint ring as a solid area, including holes.
   const separation=near(-Math.max(...rings.map(r=>geo.signed(r,[x,y])))-diameter/2);
   checked.push(m.id);if(separation<=0)hits.push({ref:m.id,status:separation===0?'相切':'重叠'});
  }
  return {x,y,diameter,unit:'mm',checked,missing,hits,scope:'单根圆柱与已读底面封装实心投影，未计公差及避空。'};
 }
 const delta=(a,b)=>near(b.gap-a.gap);
 return {solve,positions,delta,parse,batch,projection};
})();
if(typeof module!=='undefined')module.exports=bridgeStack;
