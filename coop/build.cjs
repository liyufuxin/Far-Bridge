'use strict';
const {read,sha,examples,historical,cfg}=require('./fixtures.cjs'),fs=require('node:fs'),path=require('node:path');
const lib=['outline','pour-geometry','copper','formats','pro-project','bundle','dxf-base','case-dxf','case-mate','case-task'].map(name=>read('../'+name+'.js')).concat(read('engine.js'),read('check.js'),read('draft.js'),read('raster.js'),read('structure.js'),read('section.js')).join('\n');
const data={cfg,archive:historical.map(({src,shellFile,history})=>({src,shellFile,history:history.map(({id,vendor,raw})=>({id,vendor,raw}))})),examples:examples.map(e=>({...e,pcb:Object.fromEntries(['outline','mounting','lines','vias','mountingRefs','thickness','omitted','format','cutouts','pads'].map(k=>[k,e.pcb[k]])),history:e.history.map(({id,vendor,raw})=>({id,vendor,raw}))}))};
const replace={STYLE:read('style.css'),LIBS:lib,APP:[read('app.js'),read('draft-ui.js'),read('guide.js')].join('\n'),BRAND:read('brand.svg').trim(),DATA:JSON.stringify(data).replaceAll('<','\\u003c')};
const html=read('index.html').replace(/__(STYLE|LIBS|APP|BRAND|DATA)__/g,(_,k)=>replace[k]).replaceAll('\r\n','\n');
const out=path.resolve(process.argv[2]||path.join(__dirname,'dist'));
fs.mkdirSync(out,{recursive:true});const name='Far-Bridge-'+cfg.version+'.html';fs.writeFileSync(path.join(out,name),html);
for(const e of examples){fs.writeFileSync(path.join(out,e.boardFile),read(e.id==='esp'?'../examples/demo.epru':'../samples/Fan.epcb2'));fs.writeFileSync(path.join(out,e.shellFile),e.src)}
console.log(name,sha(html),Buffer.byteLength(html));
// Rebuild all evidence from the bundled originals, never copy an old test record.
const {run}=require('./fixtures.cjs'),assert=require('node:assert/strict');
const manifest=[name,...examples.flatMap(e=>[e.boardFile,e.shellFile])];
function write(relative,data){
 const target=path.join(out,relative);fs.mkdirSync(path.dirname(target),{recursive:true});
 fs.writeFileSync(target,typeof data==='string'?data:JSON.stringify(data,null,2)+'\n');manifest.push(relative);
}
for(const e of historical)write('台肩特例/'+e.shellFile,e.src);
const trials=[];
for(const e of examples){
 const fan=e.id==='fan',params=[[0,fan?.15:.1,0],[.2,.18,1],[.2,.18,fan?1.8:1.5],[fan?.55:.4,.18,1]];
 for(const [i,values] of params.entries()){
  const x=run(e,...values),accepted=x.candidates.filter(p=>p.pass);
  assert.equal(accepted.length,[2,2,1,0][i]);
  const alternatives=accepted.map(p=>{
   const copy=x.reread(p.dxf);assert.equal(copy.pass,true);assert.deepEqual(copy.proposal,p.proposal);assert.deepEqual(copy.r,p.r);
   if(i===1)write(`复核样例/${e.id}-${p.id}.dxf`,p.dxf);
   return {id:p.id,proposal:p.proposal,results:p.r,area:p.area,percent:p.percent,dxfSHA256:sha(p.dxf),reread:true};
  });
  trials.push({example:e.id,mode:['图纸原值','收紧净距','提高壁厚','空间不足'][i],conditions:x.opts,passed:accepted.map(p=>p.id),issues:x.issues,reread:alternatives.length,historicalRecheck:x.previous.length?{total:x.previous.length,passed:x.previous.filter(p=>p.pass).length}:null});
  if(i===1)write(`复核样例/${e.id}-review.json`,{version:cfg.version,units:'mm',areaUnit:'mm²',board:e.boardFile,boardSHA256:e.hash,case:e.shellFile,caseSHA256:sha(e.src),conditions:x.opts,support:x.points,baseline:x.baseline.r,alternatives,notes:require('./check').notes});
 }
}
write('复核样例/预设复测.json',{version:cfg.version,source:'本机复算。历史项仅含 2.0.0 归档，不计为新模型实测。',trials});
write('先读我.txt',`Far Bridge ${cfg.version}  |  板壳协同 · 离线体验

解压后双击 ${name}，用 Edge 或 Chrome 打开。只体验演示也可以单独复制这份 HTML，无需联网、安装或注册。

第一次用
跟着左侧蓝色按钮走四步。看橙色重叠区，比较两种改图，把壁厚要求提高，再下载候选图并选回它复核。
第三步切到「只看底壳」，点图下的「修改前」和「多留支撑面」，观察支撑筋给哪些位置让了路。橙色直柱定位，四角的绿色小台托板，中间的筋支撑按键或旋钮。四个小台也参与避让检查。选「支撑筋」可以对照走线与过孔。
拖动 3D 模型可旋转，滚轮缩放，Shift 拖动平移，双击复位。键盘方向键、加减号和 Home 也可操作。

查看装配剖面与限位
直柱用于定位，支撑台和支撑筋单独托板。「装配剖面」可试算孔柱中心偏移。「板厚与限位」中可拖动滑块试算不同板厚。到分界值时同时显示两组结果。滑块不修改图纸、复核要求或报告。

试自己的工程
右上角点「检查我的工程」。同时或分开选择 PCB 和配套的毫米制底壳 DXF。底壳需包含约定的 FB_* 图层。只有 PCB 可点「从 PCB 设计底壳」，选择工程或内置板，确认孔位、支撑位号、每侧余量、壁厚与公差，然后生成并检查。尺寸均为设计假设。四角台可选，每个 2 × 2 mm，中心由孔沿 X 向板内移 3.5 mm。请核对底面器件和承力位置。开启四角台后，图层 FB_RULE 的 FIX_FEET=1 会随图纸保存，重新打开时用孔位校验四个台面。单根圆柱不能单独防转，防转及紧固结构需另行设计。初稿可再编辑，候选图仅在五项通过后开放下载。
包里两组原件分别为 demo.epru + ESP-straight.dxf 和 Fan.epcb2 + Fan-straight.dxf。外部文件从图纸原值开始。要复现「复核样例」内的四份图纸，依次填写 0.20、0.18 和 1.00 mm。风扇板额外支撑位号为 RV1，ESP32 留空。已内移的候选图重新打开时，内移量填 0，避免重复缩小。

怎么看结果
「多留支撑面」为 area，「多留净距」为 gap。仅导出通过检查的候选参考层，保留工程原图。请同时保存报告，其中包含壁厚下限与额外支撑位号。ESP32 演示最后一步壁厚下限为 1.50 mm，异形板为 1.80 mm。
3D 的底板厚度、支撑高度、侧壁高度、柱顶高度为可改的演示假设。分解距离仅供观察。只复核已读几何和局部剖面。未核算整机碰撞、开窗、强度、热性能或加工，请勿直接投产。
两套底壳均为演示设计。ESP32 略过 18 项未支持图元，RV1 取三个顶层焊盘中心外接框的中点作为假定支撑位置。台肩特例需从「检查我的工程」单独打开。旧图有台肩圆角，七家历史答复来自 2.0.0，未新增厂商实测。
`.replace(/\r?\n/g,'\r\n'));
fs.writeFileSync(path.join(out,'SHA256.txt'),manifest.sort().map(n=>sha(fs.readFileSync(path.join(out,n)))+'  '+n+'\n').join(''));
console.log(`${manifest.length} verified files, ${trials.length} presets, ${trials.reduce((n,t)=>n+t.reread,0)} DXF round trips`);
