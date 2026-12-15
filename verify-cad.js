const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {inspectPair}=require('./pair');
const pins=fs.readFileSync(path.join(__dirname,'pins.dxf'),'utf8');
const report=['# Far Bridge · 四孔板 DXF 实测','','固定 Ø3.00 mm 定位销，各尺寸单位为 mm。正值代表径向间隙，负值代表干涉。未计入制造公差。','','|原图|孔号|ΔX|ΔY|径向余量|结果|','|---|---|---:|---:|---:|---|'];
for(const v of [1,2,3]){
 const name=`PCB_V${v}.dxf`,file=fs.readFileSync(path.join(process.argv[2]||'.',name));
 const rows=inspectPair(pins,file.toString('utf8'));
 assert.equal(rows.length,4);
 for(const id of ['H1','H2','H3','H4']){
  const r=rows.find(x=>x.id===id),shift=v===2&&id==='H3',small=v===3&&id==='H2';
  const expected=shift?-.3:small?-.1:.2;
  assert.ok(r&&Math.abs(r.g-expected)<1e-8&&Math.abs(r.dx-(shift?.5:0))<1e-8&&Math.abs(r.dy)<1e-8&&r.status===(expected<0?'干涉':'有间隙'),`${name} ${id}`);
  report.push(`|${name}|${id}|${r.dx.toFixed(2)}|${r.dy.toFixed(2)}|${r.g.toFixed(2)}|${r.status}|`);
 }
}
console.log(report.concat(['','12 项孔位结果均与预期一致。V2 将 H3 左移 0.50 mm、V3 将 H2 扩至 Ø3.40 mm 可分别恢复基准几何。']).join('\n'));
