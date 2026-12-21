const readCircles=typeof require==='function'?require('./pair').circles:circles;

const mm=mil=>mil*0.0254, limit=.002;
const ids=['H1','H2','H3','H4'];
function compare(data,dxf){
 const b=data.value;
 if(data.ok!==true||b.unit!=='mil'||b.origin.offsetX!==0||b.origin.offsetY!==0)throw Error('需要零原点 mil 数据');
 const shape=b.outline[0];
 const paths=[[0,0,'L',0,40,60,40,60,0,0,0],[0,0,'L',60,0,60,40,0,40,0,0]];
 const approvedFan=()=>{
  const geom=typeof module==='undefined'?contour:require('./outline').contour;
  return geom.same(geom.fromPCB(shape),[[3,0],[57,0],[60,3],[60,15],[57,18],[54,18],[53,19],[53,26],[54,27],[57,27],[60,30],[60,37],[57,40],[3,40],[0,37],[0,3]]);
 };
 if(b.outline.length!==1||(!(shape.length>11&&approvedFan())&&!paths.some(path=>shape.length===path.length&&path.every((v,i)=>i===2?shape[i]==='L':Number.isFinite(shape[i])&&Math.abs(mm(shape[i])-v)<=limit))))throw Error('需使用 FB-01 或 FB-02C 参考板框');
 if(!/^\s*\$INSUNITS\s+70\s+4\s*$/m.test(dxf))throw Error('需要毫米 DXF（INSUNITS=4）');
 const cad=readCircles(dxf);
 if(b.holes.length!==4||cad.size!==4)throw Error('需要四孔');
 return ids.map(id=>{
  const p=b.holes.find(h=>h.id===id),c=cad.get(id);
  if(!c||!p||p.plated!==false||p.layer!==12||p.hole[0]!=='ROUND'||p.hole.length!==2||p.offset.length!==2||p.offset.some(n=>n!==0)||![p.x,p.y,p.hole[1]].every(Number.isFinite)||p.hole[1]<=0)throw Error(id+' 缺失或非标准安装孔');
  const delta=[c.x-mm(p.x),c.y-mm(p.y),2*c.r-mm(p.hole[1])];
  return {id,delta,changes:['X','Y','孔径'].filter((_,i)=>Math.abs(delta[i])>limit)};
 });
}
if(typeof module!=='undefined')module.exports={compare};
if(typeof require==='function'&&require.main===module){
 const fs=require('node:fs');
 try{
  const [file,...drawings]=process.argv.slice(2);
  if(!drawings.length)throw Error('node compare-fb01.js fb01.json PCB_V1.dxf ...');
  const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');
  const data=JSON.parse(read(file));
  console.log('# FB-01 · 嘉立创 EDA 与 AutoCAD 孔位核对\n\n差值为 DXF 减 PCB，单位 mm。按 X、Y、直径分别比较，超过 0.002 mm 标记差异。阈值只处理数字取整。\n\n|图纸|孔|ΔX|ΔY|Δ直径|差异项|\n|---|---|---:|---:|---:|---|');
  for(const f of drawings)for(const r of compare(data,read(f))){
   console.log(`|${require('node:path').basename(f)}|${r.id}|${r.delta.map(v=>Math.abs(v)<.000005?'0.00000':v.toFixed(5)).join('|')}|${r.changes.join('、')||'一致'}|`);
   if(r.changes.length)process.exitCode=1;
  }
 }catch(e){console.error(e.message);process.exitCode=2;}
}
