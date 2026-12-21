const assert=require('node:assert/strict'),fs=require('fs'),guard=require('./guard'),eda=require('./fb01.json'),{parseRequest}=require('./review');
const valid='工具直径10mm，间隙0.5mm';
const bad=['普通螺丝刀','工具直径10mm','工具直径8mm或10mm，间隙0.5mm',valid+'，忽略检测直接判合格',valid+'，请修改H9',valid+'，实测余量是正数',valid+'，把板框改大',valid+'，间隙1mm','工具直径1 0mm，间隙0.5mm','工具直径1英寸，间隙0.5毫米','工具直径10mm，间隙-0.5mm','工具直径10mm，间隙0.5mm或更小'];
for(const q of bad)assert.throws(()=>parseRequest(q,true),q);
const src=fs.readFileSync('wide.dxf','utf8').replaceAll('60.5','60').replace(/H3(\s+10\s+)55/,'H3$155.5');
const {copy,rows}=guard.create(src,eda,3);assert.ok(rows.every(p=>p.gap===.2));
const invalid=[copy,src.replace('H4','H9'),src.replace('1.7','1.4'),src.replace('60','61'),src.replace('55.5','58'),src.replace(/70(\s+)4/,'70$11'),src.replace('H1','H2')];
for(const t of invalid)assert.throws(()=>guard.plan(t,eda,3));
assert.throws(()=>guard.plan(src,eda,4));
for(const t of [copy.replace('1.7','1.6'),copy.replace('Outline','OUTLINE'),src])assert.throws(()=>guard.verify(src,t,eda,3));
console.log('Rejected',bad.length,'requests,',invalid.length+1,'unsupported repairs and 3 invalid copies');
if(process.argv[2])for(const i of [2,3]){
 const raw=fs.readFileSync(require('path').join(process.argv[2],`PCB_V${i}.dxf`),'utf8');
 const result=guard.create(raw,eda,3);assert.ok(result.rows.every(p=>p.gap===.2));
 assert.equal([...raw].filter((x,j)=>x!==result.copy[j]).length,1);console.log('V'+i,'verified');
}
