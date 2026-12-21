'use strict';
// Top-side local stack, measured from the inside face of the enclosure base.
const bridgeStack=(()=>{
 const near=x=>Math.abs(x)<1e-9?0:+x.toFixed(9);
 function parse(v,zero=false){
  const n=typeof v==='string'&&/^\s*(?:\d+(?:\.\d*)?|\.\d+)\s*$/.test(v)?Number(v):v;
  if(!Number.isFinite(n)||n<0||(!zero&&n===0)||n>100000||Math.abs(Math.round(n*1000)-n*1000)>1e-7)throw Error('请填入有效尺寸，最多保留三位小数。');
  return n;
 }
 function solve(values,tolerances=null){
  if(!Array.isArray(values)||values.length!==4)throw Error('请补全内腔、支柱、板厚和元件高度。');
  const [lid,post,board,part]=values.map((v,i)=>parse(v,i===1));
  const a=[lid,post,board,part];
  if(tolerances!==null&&(!Array.isArray(tolerances)||tolerances.length!==4))throw Error('请填入全部四项公差。');
  const tol=tolerances===null?null:tolerances.map(v=>parse(v,true));
  if(tol&&tol.some((v,i)=>i===1?v>post:v>=a[i]))throw Error('偏差不能使尺寸为负或厚度为零。');
  const total=near(post+board+part),gap=near(lid-total),loss=tol?near(tol.reduce((x,y)=>x+y,0)):null;
  const worst=tol?near(gap-loss):null;
  const status=gap<0?'上盖干涉':gap===0?'临界接触':worst!==null&&worst<0?'极限干涉风险':worst===0?'极限接触':tol?'极限有间隙':'名义有间隙';
  return {unit:'mm',datum:'底壳内表面',lid,post,board,part,total,gap,tolerances:tol,loss,worst,status};
 }
 function positions(pcb,models=[]){
  // A name like C3.1 identifies a pad group only. It says nothing about package height.
  const parts=new Map();if(!pcb)return [];
  for(const p of pcb.pads){
   if(p.layer!==1)continue;
   const id=/^([A-Za-z][A-Za-z0-9_-]{0,19})\.[^.\s]+$/.exec(p.id)?.[1];
   if(id&&!parts.has(id))parts.set(id,{id,height:null,origin:'焊盘位号',kind:null});
  }
  if(!pcb.skipped)for(const m of models){
   if(!parts.has(m.id))continue;
   const value=m.z??(m.kind==='J'?3.25:['R','D'].includes(m.kind)?.7:null);
   if(Number.isFinite(value)&&value>0)parts.set(m.id,{id:m.id,height:value,origin:'简化模型',kind:m.kind});
  }
  return [...parts.values()].sort((a,b)=>(b.height??0)-(a.height??0)||a.id.localeCompare(b.id,'en',{numeric:true}));
 }
 const delta=(a,b)=>near(b.gap-a.gap);
 return {solve,positions,delta};
})();
if(typeof module!=='undefined')module.exports=bridgeStack;
