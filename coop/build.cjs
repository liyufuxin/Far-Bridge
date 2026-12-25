'use strict';
const {read,sha,examples,historical,cfg}=require('./fixtures.cjs'),fs=require('node:fs'),path=require('node:path');
const lib=['outline','pour-geometry','copper','formats','pro-project','bundle','dxf-base','case-dxf','case-mate','case-task'].map(name=>read('../'+name+'.js')).concat(read('engine.js'),read('ports.js'),read('check.js'),read('board-review.js'),read('../thermal.js'),read('draft.js'),read('raster.js'),read('insertion.js'),read('structure.js'),read('section.js')).join('\n');
const twin=require('./port-fixtures.cjs').twins();
const data={cfg,twin:{cards:twin.cards,src:twin.src},archive:historical.map(({src,shellFile,history})=>({src,shellFile,history:history.map(({id,vendor,raw})=>({id,vendor,raw}))})),examples:examples.map(e=>({...e,pcb:Object.fromEntries(['outline','curved','mounting','lines','vias','mountingRefs','componentModels','thickness','omitted','format','cutouts','pads','skipped','layers','pours','filled'].map(k=>[k,e.pcb[k]])),history:e.history.map(({id,vendor,raw})=>({id,vendor,raw}))}))};
const replace={STYLE:read('style.css')+'\n'+read('workspace.css')+'\n'+read('insertion.css'),TRIAL:read('insertion.html'),LIBS:lib,APP:[read('app.js'),read('draft-ui.js'),read('ports-ui.js'),read('review-ui.js'),read('hints.js'),read('insertion-ui.js'),read('guide.js')].join('\n'),BRAND:read('brand.svg').trim(),DATA:JSON.stringify(data).replaceAll('<','\\u003c')};
const icons=source=>source.replace(/__ICON_([a-z-]+)__/g,(_,name)=>read(`lucide/${name}.svg`).trim().replace('<svg','<svg aria-hidden="true" focusable="false"'));
replace.TRIAL=icons(replace.TRIAL);
const html=icons(read('index.html')).replace('</head>',`<!-- Lucide icons\n${read('lucide/LICENSE')}\n--></head>`).replace(/__(STYLE|LIBS|APP|BRAND|DATA|TRIAL)__/g,(_,k)=>replace[k]).replaceAll('\r\n','\n');
const out=path.resolve(process.argv[2]||path.join(__dirname,'dist'));
fs.mkdirSync(out,{recursive:true});const name='Far-Bridge-'+cfg.version+'.html';fs.writeFileSync(path.join(out,name),html);
for(const e of examples){fs.writeFileSync(path.join(out,e.boardFile),read(e.id==='esp'?'../examples/demo.epru':'../samples/Fan.epcb2'));fs.writeFileSync(path.join(out,e.shellFile),e.src)}
const multiBoardFixture=path.join(__dirname,'fixtures','multi-board.epro2');fs.copyFileSync(multiBoardFixture,path.join(out,'双PCB工程-导入测试.epro2'));
console.log(name,sha(html),Buffer.byteLength(html));
// Rebuild all evidence from the bundled originals, never copy an old test record.
const {run}=require('./fixtures.cjs'),assert=require('node:assert/strict');
const manifest=[name,...examples.flatMap(e=>[e.boardFile,e.shellFile]),'双PCB工程-导入测试.epro2'];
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
const {demo,shiftedFan}=require('./port-fixtures.cjs');
for(const e of examples){
 const x=demo(e),p=x.candidates[0];assert(p.pass);assert.deepEqual(x.reread(p.dxf).r,p.r);
 const file=`接口开孔/${e.id}-J1.dxf`;
 write(file,p.dxf);
 const proof={version:cfg.version,unit:'mm',source:'演示假设，未使用实测尺寸。仅复核局部直插包络。',board:e.boardFile,boardSHA256:e.hash,case:e.shellFile,caseSHA256:sha(e.src),file,dxfSHA256:sha(p.dxf),conditions:x.opts,selected:p.id,results:p.r,reread:true};
 if(e.id==='fan'){
  const {data,pcb,pads}=shiftedFan(),fixture='接口开孔/Fan-J1-shift-2mm-仅机械测试.epcb2';
  const opts={inset:0,net:x.opts.net,minWall:x.opts.minWall,ref:e.ref};
  const calc=(v)=>require('./check').run(pcb,p.dxf,v,cfg.strategies).baseline;
  const before=calc(opts),after=calc({...opts,port:require('./ports').align(pcb,x.s,x.s.port)});
  assert(!before.pass&&before.r.port.du===2&&before.r.port.along===-1.8&&after.pass);
  proof.revision={fixture,sha256:sha(data),pads,notice:'只平移 J1 焊盘，走线未改。模拟改版，严禁投产。',before:before.r.port,after:after.r.port};
  write(fixture,data);
 }
 write(`接口开孔/${e.id}-J1-复核.json`,proof);
}
write('接口开孔/如何复现.txt',`用两块板验证同一个窗口 · ${cfg.version}

1. 打开 HTML，选 FB-02C 异形板 → 试试接口开孔 → 生成开孔并复核。保持「多留支撑面」。
2. 选择「换新版 PCB 复查」，打开本目录下的 Fan-J1-shift-2mm-仅机械测试.epcb2。
3. 当前图纸里的窗口保持原位。观察 J1 轴心向 +X 偏移 2 mm，横向最坏净距成为 −1.800 mm。此时不能导出合格候选图。
4. 选「重新对齐开孔」，横向最坏净距恢复到 0.200 mm。查看对比报告中的 revision.initialResults 和当前方案。点「返回换板前」可恢复原工程。

也可在「检查我的工程」中选择包根目录的 Fan.epcb2 和本目录的 fan-J1.dxf。两份文件已包含内移结果，内移量保持 0，最小壁厚设为 1，支撑位号为 RV1。另一组是 demo.epru 与 esp-J1.dxf。

警告：改版文件是合成的机械测试副本。只将 J1 的十个焊盘中心沿 +X 平移 2 mm，未更新电气走线。严禁生产。插头、支撑高度、侧壁、偏差等为演示假设。
`);
const steps=twin.steps.map((s,i)=>{
 const p=s.baseline;assert.deepEqual(s.reread(p.dxf).r,p.r);
 assert.equal(p.pass,[true,false,false,false,true][i]);
 return {stage:['A 原壳','B 保留原壳','B 只对齐 J1','C 保留 B 改孔图','C 只对齐 J1'][i],windows:require('../case-dxf').windows(s.s),pass:p.pass,port:p.r.port,sha256:sha(p.dxf)};
});
for(const {boardFile,data} of twin.cards)write('双接口改版/'+boardFile,data);
write('双接口改版/双接口-A.dxf',twin.src);
write('双接口改版/双接口-C-对齐后.dxf',twin.steps[4].input);
const R=require('./board-review'),board=i=>({...twin.cards[i],pcb:require('../formats').read(twin.cards[i].boardFile,twin.cards[i].data)});
const bState=twin.steps[2],task=R.begin(board(1),bState,bState.baseline,'J1','J3');
const dxfRecord=(st,i)=>{
 const reviewed=R.assess(task,R.compare(task,board(i).pcb),st,st.baseline);
 assert.deepEqual(st.reread(st.input).r,st.baseline.r);
 assert.equal(reviewed.accepted,i===2);assert(reviewed.mechanicalPass);assert.equal(reviewed.board.pitch,10.7);
 return {file:board(i).boardFile,reviewed};
};
const verified=[dxfRecord(twin.steps[4],2),dxfRecord(twin.counter[1],3)];
write('双接口改版/逐步复核.json',{version:cfg.version,unit:'mm',notice:'模拟夹具，非电气设计。禁止投产。',boards:twin.cards.map(({data,...q})=>q),conditions:twin.opts,steps,verified});
const taskData=R.fileData(task,cfg.version);
write('双接口改版/改版任务-J1.json',{data:taskData,checksum:sha(JSON.stringify(taskData))});
const insertion=require('./insertion');
const contrast=['长母座','短母座'].map((label,i)=>{
 const {state,p,z}=insertion.sample(examples[1],cfg.strategies,!!i),r=insertion.check(state,p,z).report;
 assert.equal(r.status,i?'clear':'blocked');assert.equal(r.stop,i?0:5.4);assert(p.pass);
 const copy=state.reread(p.dxf);assert.deepEqual(copy.r,p.r);assert.deepEqual(insertion.check(state,copy,z).report,r);
 const file=`垂直装入/${i?'B':'A'}-${label}.dxf`;write(file,p.dxf);
 return {scenario:i?'short':'long',label,file,schemeSHA256:sha(p.dxf),scheme:p.id,staticPass:p.pass,staticResults:p.r,window:state.s.port,socket:state.pcb.componentModels[0],...r};
});
assert.deepEqual(contrast[0].window.box,contrast[1].window.box);
write('垂直装入/长短母座对照.json',{version:cfg.version,board:examples[1].boardFile,boardSHA256:examples[1].hash,scope:'仅假设安装模拟 J1，固定 XY 姿态，按名义尺寸自上而下装入。演示不可投产。母座外形与高度不写入 DXF，请用 HTML 内置长短示例复现。',contrast});
const releaseDoc=file=>read(file).replaceAll('__VERSION__',cfg.version).replace(/\r\n/g,'\n');
write('自测步骤.txt',releaseDoc('release/steps.txt').replace(/\n/g,'\r\n'));
write('版本说明与2.0.0对照.md',releaseDoc('release/comparison.md'));
write('自测报告修复记录.md',releaseDoc('release/controls.md'));
write('先读我.txt',`Far Bridge ${cfg.version}  |  板壳协同 · 离线体验

解压后双击 ${name}，用 Edge 或 Chrome 打开。只体验演示也可以单独复制这份 HTML，无需联网、安装或注册。

在板角、支撑筋或装配剖面点「查看元件」，进入整板。在整板和 3D 结构中，用同一按钮隐藏或恢复元件。没有外形数据时会显示「无元件外形」。
垂直装入画面下方显示当前朝向。点方位可切换六个标准视图。滚轮对准光标缩放，Shift 拖动平移，点倍率居中回到 100%，双击恢复初始视角。操作只改变观察方式。

先试「垂直装入」
点顶部「垂直装入」→「示例 A · 长母座」→「播放装入」。六项静态检查都通过，但 J1 距落座还有 5.400 mm 就碰到窗口上方的实壁。点「只看终位」观察开孔。切换到「示例 B · 短母座」再播放，前端收回了 1.250 mm，可以落座。两个示例只假设安装 J1，独立于当前工程。示例 DXF 不包含母座外形，请在 HTML 内切换示例复现。
「当前方案」按已读板体、元件包络及底壳的名义尺寸检查单一路径。缺失高度可在试装中临时补录，留空更新即恢复。试装受阻不改变静态导出资格。首次接触只针对已知模型，缺数、相切、未解析项应另行核对。完整步骤和对照说明见包根目录。

第一次用
只有板图时，点「检查我的工程」，选一份 PCB，再点「用这块板生成底壳」。核对板名、尺寸、定位孔和支撑位置后，点「生成初稿并检查」。初稿尺寸是设计假设。已有配套 DXF 或本版任务 JSON 时，在第二栏选择它即可复核或恢复任务。
标题旁的 ⓘ 和带点线的术语可查看说明。鼠标悬停或用 Tab 聚焦，点击可固定。再点一次、点空白或按 Esc 收起。先看当前结论和图纸，需要时展开下方「对比方案」。
跟着左侧蓝色按钮走四步。看橙色重叠区，比较两种改图，把壁厚要求提高，再下载候选图并选回它复核。
第三步切到「只看底壳」，点图下的「修改前」和「多留支撑面」，观察支撑筋给哪些位置让了路。橙色直柱定位，四角的绿色小台托板，中间的筋支撑按键或旋钮。四个小台也参与避让检查。选「支撑筋」可以对照走线与过孔。
拖动 3D 模型可旋转，滚轮缩放，Shift 拖动平移，双击复位。键盘方向键、加减号和 Home 也可操作。

试试高度检查
点「从 PCB 设计底壳」→「试用 ESP32-S3」。在生成初稿前展开「高度与散热前置检查」，位号填 C1,J1，上盖内腔高度填 2.5 mm，点「运行前置检查」。内腔从支撑面量起，减去板厚 1.6 mm 和 C1 高度 0.8 mm，余量为 0.1 mm。J1 缺少可靠高度，保留待核。把内腔改到 2.3 mm，C1 将超出 0.1 mm。点「生成初稿并检查」，再点「保存对比报告」。报告的 thermalReview.review.rows 记录本次检查，未填参数时 thermalReview 为空。这里只测试尺寸，不推断实际发热或温度。

试试「双接口改版」
点击页面顶部「双接口改版」，按蓝色提示换到 B 版，点「只对齐 J1」。J1 和 J3 都已对正，但隔墙名义值 0.700 mm，两孔各向对方偏移 0.100 mm 后，最坏只有 0.500 mm，比要求少 0.100 mm。展开「给画板 AI 的改版要求」可查看建议轴距和改图约束，复制前请自行核对。此操作仅复制文字。换到 C 版，再次对齐 J1，最坏隔墙恢复到 0.700 mm。点 J3 可以核对它的窗口始终未动。每一步都能保存报告，点「返回换板前」逐次回退。
也可在「检查我的工程」选择双接口改版目录下 A 版 PCB 与双接口-A.dxf，最小壁厚填 1，支撑目标 RV1。按「换新版 PCB 复查」依次选 B、C，分别对齐 J1。A 版用 FB-02C 的 J1 顶层焊盘沿 +X 复制 12.5 mm、清空网络并标作 J3。B / C 仅将 J1 焊盘相对 A 版平移 2 / 1.8 mm。D 版以 B 版为基准，只把 J3 焊盘向右移 0.2 mm。走线未更新。四板均为机械测试副本，禁止生产。插头尺寸、公差与 0.600 mm 留边均为演示假设。

改对了吗？
在 B 版对齐 J1 后，要求移动 J1、保持 J3 原位。点「试试移错接口」，再点「对齐 J3 看结果」。D 版与 C 版轴距均为 10.700 mm，两个局部装配都通过，D 版却动了应保留的 J3。点「返回 B 版对照」，再换到 C 版，点「只对齐 J1」查看差别。可展开「核对板框、孔位和各接口焊盘」查看证据。演示的两个分支默认按移动 J1 核对。
自己的工程里遇到同侧、对齐但隔墙不足的矩形窗口，先选要移动的接口，再展开「给画板 AI 的改版要求」并点「锁定这份要求」。点「选择新版 PCB」，复核后按需对齐开孔。也可以先点「保存改版任务」，关闭页面。以后选「检查我的工程」，同时选原 PCB 和任务 JSON，恢复后再换新版。复现时可使用双接口改版目录里的 B 版板图与改版任务-J1.json。任务含原底壳图纸和条件，不含原 PCB。请妥善保管。校验和只能提示文件变化，不能证明来源。用户尺寸需在原板和新版上分别核对。更换工程、关闭页面或结束对照不会自动保存。
锁定后会按原板核对已读板框、槽孔、安装孔、板厚、已登记接口基准、焊盘相对位置和网络标记。未知项需要进一步核对。仅在局部装配与原改版要求均满足时开放复核图导出。结束对照可返回普通装配检查。不能据此确认整个封装已随板移动、网络连通或电气规则通过，请在 EDA 复查。

接口对位
在示例板旁点「试试接口开孔」和「生成开孔并复核」。先点「试一下错开 2 mm」，再点「重新对齐开孔」。蓝色代表插头名义包络，橙色表示相交部分。最坏净距还计入偏差。使用「添加接口」可检查最多 16 个顶面基准对应的开孔。切换位号即可编辑本孔、查看隔墙、定位或移除。用户尺寸导入或换板后请逐项核对。演示假设不来自厂商或实测。自有工程请核对图纸或实测数据、朝向、轴心和基准。点「只复核原窗口」保持尺寸与位置，点「重算窗口并复核」按输入值重新开孔。FB_PORT、FB_PORT_02 等侧视图层的闭合矩形和参数文字均须保留。不同侧壁分别检查，不推断跨角干涉。
换板前选好一份方案，点「换新版 PCB 复查」读取新板并按现有底壳复算。包内「接口开孔」文件夹提供复现步骤和模拟改版板图，走线未随焊盘移动，严禁投产。

查看装配剖面与限位
直柱用于定位，支撑台和支撑筋单独托板。「装配剖面」可试算孔柱中心偏移。「板厚与限位」中可拖动滑块试算不同板厚。到分界值时同时显示两组结果。滑块不修改图纸、复核要求或报告。

试自己的工程
遇到 .eprj3 索引请点「打开工程文件夹」，选择含这个索引和 pcb 子目录的工程根目录。多块板时要再选板。确认只有顶层且无过孔或漏读时，可核对原图并勾选空底面确认。支撑、板边和孔槽照常检查。
右上角点「检查我的工程」。同时或分开选择 PCB 和配套的毫米制底壳 DXF。底壳需包含约定的 FB_* 图层。只有 PCB 可点「从 PCB 设计底壳」，选择工程或内置板，确认孔位、支撑位号、每侧余量、壁厚与公差，然后生成并检查。尺寸均为设计假设。四角台可选，每个 2 × 2 mm，中心由孔沿 X 向板内移 3.5 mm。请核对底面器件和承力位置。开启四角台后，图层 FB_RULE 的 FIX_FEET=1 会随图纸保存，重新打开时用孔位校验四个台面。单根圆柱不能单独防转，防转及紧固结构需另行设计。初稿可再编辑，候选图须通过全部五项基础检查，启用接口时还须通过第六项。
包里两组原件分别为 demo.epru + ESP-straight.dxf 和 Fan.epcb2 + Fan-straight.dxf。外部文件从图纸原值开始。要复现「复核样例」内的四份图纸，依次填写 0.20、0.18 和 1.00 mm。风扇板额外支撑位号为 RV1，ESP32 留空。已内移的候选图重新打开时，内移量填 0，避免重复缩小。

怎么看结果
「多留支撑面」为 area，「多留净距」为 gap。仅导出通过检查的候选参考层，保留工程原图。请同时保存报告，其中包含壁厚下限与额外支撑位号。ESP32 演示最后一步壁厚下限为 1.50 mm，异形板为 1.80 mm。
3D 的高度预设为演示假设，支撑面、侧壁和柱高参与垂直装入试算。启用开孔时，支撑高度与侧壁高度取自接口参数，两者参与开孔检查。分解距离仅供观察。只复核已读几何和局部剖面。未核算整机碰撞、接口实体、线缆、强度、热性能或加工，请勿直接投产。
两套底壳均为演示设计。ESP32 略过 18 项未支持图元，RV1 取三个顶层焊盘中心外接框的中点作为假定支撑位置。台肩特例需从「检查我的工程」单独打开。旧图有台肩圆角，七家历史答复来自 2.0.0，未新增厂商实测。
`.replace(/\r?\n/g,'\r\n'));
fs.writeFileSync(path.join(out,'SHA256.txt'),manifest.sort().map(n=>sha(fs.readFileSync(path.join(out,n)))+'  '+n+'\n').join(''));
console.log(`${manifest.length} verified files, ${trials.length} presets, ${trials.reduce((n,t)=>n+t.reread,0)} standard DXF round trips, 2 single-window and 5 twin-window round trips plus C/D task verification and 2 vertical insertion round trips`);
