'use strict';
// Geometry-only assembly checks that extend the enclosure review with
// mounting-hole keep-out. They do not estimate torque, bending stress, or
// manufacturing capability.
const assemblyPractice=(()=>{
 const geo=typeof module==='undefined'?contour:require('./outline').contour;
 const near=n=>Math.abs(n)<1e-9?0:+n.toFixed(6);
 const parseReserve=v=>{
  const n=typeof v==='string'&&/^\s*(?:\d+(?:\.\d*)?|\.\d+)\s*$/.test(v)?Number(v):v;
  if(!Number.isFinite(n)||n<0||n>1000)throw Error('最小保留间距应为 0 至 1000 mm。');
  return n;
 };
 function ringGap(ring,center,radius){
  // contour.signed is positive inside a ring and negative outside. This
  // convention makes overlap or contact produce a non-positive gap.
  return near(-geo.signed(ring,center)-radius);
 }
 function mountingHoleClearance(pcb,parts=[],side='top',reserve=0){
  if(!['top','bottom'].includes(side))throw Error('请选择顶面或底面。');
  reserve=parseReserve(reserve);
  const holes=(pcb?.mounting||[]).filter(h=>Number.isFinite(h.x)&&Number.isFinite(h.y)&&Number.isFinite(h.r)&&h.r>0);
  const candidates=(parts||[]).filter(p=>p?.side===side);
  const checked=[],missing=[];
  for(const hole of holes){
   const related=[];
   for(const part of candidates){
    const rings=(part.duplicate?[]:part.outline||[]).filter(r=>Array.isArray(r)&&r.length>=3&&r.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)));
    if(!rings.length){if(!missing.includes(part.id))missing.push(part.id);continue}
    const clearance=Math.min(...rings.map(r=>ringGap(r,[hole.x,hole.y],hole.r)));
    const gap=near(clearance-reserve);
    related.push({hole:hole.id||null,ref:part.id,clearance,gap,side,center:[hole.x,hole.y],holeRadius:hole.r,reserve});
   }
   checked.push(...related);
  }
  checked.sort((a,b)=>a.gap-b.gap||String(a.ref).localeCompare(String(b.ref),'en',{numeric:true}));
  const risks=checked.filter(x=>x.gap<=0),nearest=checked[0]||null;
  return {unit:'mm',side,reserve,holes:holes.length,components:candidates.length,checked,risks,missing,nearest,scope:'按安装孔圆形包络与同面封装轮廓的二维净距检查，clearance 为图上净距，gap 为扣除保留间距后的余量，未计算螺丝头、垫片、孔位公差、板弯曲和实际应力。'};
 }
 function report(result){
  if(!result)return '尚未检查固定孔附近器件。';
  if(!result.holes)return '板图没有读到安装孔，无法进行固定孔邻近检查。';
  const mm=x=>Math.abs(x).toFixed(6).replace(/(\.\d{3}.*?)0+$/,'$1')+' mm';
  const head=`已检查 ${result.holes} 个固定孔和 ${result.components-result.missing.length} 个${result.side==='top'?'顶面':'底面'}元件`;
  const missing=result.missing.length?` ${result.missing.length} 个元件缺少可用轮廓或位号重复，未核对（${result.missing.slice(0,5).join('、')}${result.missing.length>5?' 等':''}）。`:'';
  if(!result.checked.length)return '当前面没有可用封装轮廓，无法判断。'+missing;
  function detail(x){
   const pair=`${x.hole||'孔'} ↔ ${x.ref}`;
   if(x.clearance<0)return pair+' 轮廓重叠 '+mm(x.clearance);
   if(x.clearance===0)return pair+' 轮廓相切';
   return pair+' 净距 '+mm(x.clearance)+(x.gap<0?'，距要求还差 '+mm(x.gap):'，恰好达到保留间距');
  }
  if(result.risks.length){
   const list=result.risks.slice(0,5).map(detail).join('、');
   return head+'。发现风险或临界情况 '+list+(result.risks.length>5?' 等。':'。')+missing;
  }
  return head+'，最近净距 '+mm(result.nearest.clearance)+'，扣除保留间距后余量 +'+mm(result.nearest.gap)+'。'+missing;
 }
 return {mountingHoleClearance,report};
})();
if(typeof module!=='undefined')module.exports=assemblyPractice;
