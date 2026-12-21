const {compareOutline}=require('./outline'),{compare}=require('./compare-fb01');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');
const fmt=n=>n==null?'—':Math.abs(n)<.000005?'0.00000':n.toFixed(5);
try{
 const [file,...files]=process.argv.slice(2);
 if(!files.length)throw Error('node board.js fb01.json PCB_V1.dxf ...');
 const data=JSON.parse(read(file));
 console.log('# Far Bridge · 板框与安装孔核对\n\n单位 mm。差值为 CAD 减 PCB，超过 0.002 mm 提示复核。未检查外壳内腔、元件高度及装卸路径。');
 for(const f of files){
  const text=read(f),edges=compareOutline(data,text),holes=compare(data,text);
  const diffs=edges.filter(r=>r.changed).map(r=>r.delta==null?r.name:`${r.name} ${fmt(r.delta)} mm`);
  for(const h of holes)h.delta.forEach((d,i)=>{if(Math.abs(d)>.002)diffs.push(`${h.id} ${['X','Y','孔径'][i]} ${fmt(d)} mm`)});
  if(diffs.length)process.exitCode=1;
  console.log(`\n## ${path.basename(f)}\n\n${diffs.length?'复核项目包括 '+diffs.join('、'):'板框及四孔均一致'}\n\n|项目|PCB|CAD|差值|\n|---|---:|---:|---:|`);
  for(const r of edges)console.log(`|${r.name}|${fmt(r.pcb)}|${fmt(r.cad)}|${fmt(r.delta)}|`);
 }
}catch(e){console.error(e.message);process.exitCode=2}
