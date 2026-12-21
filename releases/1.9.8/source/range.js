'use strict';
// Convert once to integer micrometres. The smallest non-contact gap on this grid is 1 µm.
const postRange=(()=>{
 const stack=typeof module==='undefined'?bridgeStack:require('./stack');
 const um=(v,zero=false)=>Math.round(stack.parse(v,zero)*1000),mm=n=>n/1000;
 const keys=['lid','board','post','top','bottom'];
 function evaluate({lid,board,clearance=0,tolerances=null,top,bottom,candidate=null}){
  const H=um(lid),B=um(board),G=um(clearance,true),required=Math.max(1,G);
  const t=Object.fromEntries(keys.map(k=>[k,tolerances===null?0:um(tolerances[k],true)]));
  if(t.lid>=H||t.board>=B)throw Error('内腔、板厚扣除偏差后应大于零。');
  const missing=[],invalid=[];
  function face(items,key){
   if(!Array.isArray(items)||!items.length)throw Error('请确认两面最大凸出高度。');
   const refs=[],readings=[];let peak=-1;
   for(const m of items){
    const row={side:key,ref:m.id,height:null,source:m.origin||'未提供'};
    if(m.original!=null)row.original=m.original;
    if(m.envelope)row.envelope=true;
    readings.push(row);
    if(m.duplicate||m.height==null||m.height===''){missing.push({side:key,ref:m.id,duplicate:!!m.duplicate});continue}
    let h;try{h=um(m.height,items.length===1&&m.envelope===true)}catch{invalid.push({side:key,ref:m.id,issue:'高度无效'});continue}
    row.height=mm(h);
    if(h>0&&t[key]>=h){invalid.push({side:key,ref:m.id,issue:'高度偏差过大'});continue}
    if(h>peak){peak=h;refs.length=0}if(h===peak)refs.push(m.id);
   }
   return {readings,peak:peak<0?null:mm(peak),refs,peakUm:peak};
  }
  const upper=face(top,'top'),lower=face(bottom,'bottom');
  const result={unit:'mm',step:.001,lid:mm(H),board:mm(B),clearance:mm(G),requiredGap:mm(required),
   tolerances:tolerances===null?null:Object.fromEntries(keys.map(k=>[k,mm(t[k])])),
   top:{parts:upper.readings,knownMax:upper.peak,refs:upper.refs},bottom:{parts:lower.readings,knownMax:lower.peak,refs:lower.refs},missing,invalid,
   scope:'仅按已读元件及所填高度，假设水平上下壳和等高支柱。未检查柱位、开窗、侧壁或装卸路径。'};
  if(invalid.length||missing.length)return {...result,state:'pending'};
  // +post tolerance hurts the lid clearance. -post tolerance hurts the floor clearance.
  const above=upper.peakUm,below=lower.peakUm;
  const lossTop=t.lid+t.board+t.post+(above===0?0:t.top),lossBottom=t.post+(below===0?0:t.bottom);
  const lo=below+lossBottom+required,hi=H-B-above-lossTop-required;
  const need=H+lo-hi;
  const bounds={min:mm(lo),max:mm(hi),minLid:mm(need),increase:mm(Math.max(0,need-H)),topLoss:mm(lossTop),bottomLoss:mm(lossBottom)};
  function gaps(P){
   const A=H-B-above-P,D=P-below;
   return {post:mm(P),top:{nominal:mm(A),worst:mm(A-lossTop)},bottom:{nominal:mm(D),worst:mm(D-lossBottom)},fits:P>=lo&&P<=hi};
  }
  const pick=candidate==null||candidate===''?null:um(candidate,true);
  if(pick!==null&&pick<t.post)throw Error('试选高度不能小于支柱偏差。');
  const feasible=lo<=hi;
  return {...result,...bounds,state:feasible?'feasible':'infeasible',
   balanced:feasible?gaps(Math.floor((lo+hi)/2)):null,trial:pick===null?null:gaps(pick)};
 }
 function parts(pcb,models,side){
  const values=stack.positions(pcb,models,side);
  if(!values.length)values.push({id:side==='top'?'顶面最大凸出':'底面最大凸出',side,envelope:true,height:null,origin:'未提供'});
  return values;
 }
 return {evaluate,parts,keys};
})();
if(typeof module!=='undefined')module.exports=postRange;
