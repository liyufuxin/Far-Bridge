'use strict';
const $=id=>document.getElementById(id), put=(id,t)=>$(id).textContent=t;

const names=['PCB_V1.dxf','PCB_V2.dxf','PCB_V3.dxf',null,'FB-02C · 温控风扇板'],modes=['孔销配合','极限偏差','工具空间'];
const good='#94c9b2',bad='#ff9385',gold='#dfb77e';
const sign=n=>(n>0?'+':'')+n.toFixed(3),color=r=>r.fail?bad:good;
drawings[4]=fanSample.drawing;
let importedText,rev=1,mode=0,focus=2,preview=false,report,serial=0;
function record(s){const line=document.createElement('div');line.textContent=new Date().toLocaleTimeString()+'　'+s;$('logs').prepend(line)}
function pressed(id,n){Array.from($(id).children).forEach((b,i)=>b.setAttribute('aria-pressed',i===n))}
function calculate(){
 const current=preview&&mode!==2?0:rev,d=drawings[current];
 const data={version:FB_VERSION,...(d.cutouts?.length?{cutouts:d.cutouts}:{}),outline:d.outline||contour.box(d.edges.map(e=>e.cad)),reference:d.reference||contour.box([0,60,0,40]),curved:!!d.curved,unit:'mm',file:names[current],original:names[rev],preview,mode:modes[mode],edges:d.edges,geometry:d.views};
 if(d.outlineOnly)return {...data,standalone:d.standalone,outlineOnly:true,mode:d.standalone?'板图预览':'轮廓预览',...(d.standalone?{drills:d.drills,circle:d.circle}:{}),assumptions:d.standalone?'按已读图元预览。金属化通孔焊盘不自动视为安装孔，不推断定位销。':'仅预览单一外形和可识别圆孔，不推断定位销。',rows:d.views.map(p=>({...p,fail:p.wall<=.00081}))};
 if(mode===2){
  if(d.edges.some(e=>e.changed)||current===4||d.outline&&!contour.same(d.outline,contour.box([0,60,0,40])))throw Error('工具试移仅支持与 FB-01 一致的 60 × 40 mm 板框。');
  const question=$('query').value,request=parseRequest(question,true);
  const board={value:{holes:d.views.map(p=>({id:p.id,x:p.x/.0254,y:p.y/.0254}))}};
  const result=review(board,request),scene=preview?result.after:result.before;
  if(!scene)throw Error('没有可用的试移结果');
  return {...data,question,request,result,scene,assumptions:'以当前 CAD 孔心为螺钉轴线，仅检查示例圆柱 C1 与螺钉头和竖直工具。固定板框，忽略其他元件、壳壁、布线及制造偏差。',rows:scene.rows.map((r,i)=>({...d.views[i],...r,value:r.clearance,fail:r.status!=='通过'}))};
 }
 const diameter=$('dia').valueAsNumber,inputs=Array.from($('errors').children,l=>l.querySelector('input').valueAsNumber);
 const rows=inspectView(d,diameter).rows.map(p=>{
  const [a,b,c,e]=inputs,extreme=mode===1?assess('pin',[p.r*2,diameter,a,b,p.dx,p.dy,c,e]):null;
  const value=extreme?extreme.worst:p.gap;
  const border=p.wall<=.00081;
  return {...p,extreme,value,fail:border||value<=0,status:border?'孔碰板边':extreme?extreme.status:p.state};
 });
 return {...data,diameter,rows,assumptions:'销心按 H1～H4 固定在 (5,5)、(55,5)、(55,35)、(5,35) mm。极限偏差按独立上限同时叠加。图纸差异阈值 0.002 mm。'};
}
const circle=(x,y,r,fill,stroke='none',extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2" ${extra}/>`;
const text=(x,y,t,fill='#b7b9bc',size=16)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${fill}" font-size="${size}" font-family="Consolas,monospace">${t}</text>`;
function draw({edges,rows,diameter,scene}){
 const view=bridgeView.update();
 const [l,r,b,t,w,h]=edges.map(e=>e.cad),x0=Math.min(l,...rows.map(p=>p.x-p.r)),x1=Math.max(r,...rows.map(p=>p.x+p.r)),y0=Math.min(b,...rows.map(p=>p.y-p.r)),y1=Math.max(t,...rows.map(p=>p.y+p.r));
 const s=Math.min(570/(x1-x0),380/(y1-y0)),X=x=>345+(x-(x0+x1)/2)*s,Y=y=>235-(y-(y0+y1)/2)*s;
 const label=$('labels').checked,ref=$('ref').checked;
 const poly=pts=>pts.map(([x,y])=>X(x)+','+Y(y)).join(' ');
 const face=contour.facePath(report.outline,view.board?.cutouts,X,Y);
 let svg='<path id="boardFace" fill-rule="evenodd" d="'+face+'" fill="#263936" stroke="'+(!report.outlineOnly&&edges.some(e=>e.changed)?bad:'#7fa698')+'" stroke-width="2"/>';
 if(ref&&!report.outlineOnly&&edges.some(e=>e.changed))svg+='<polygon points="'+poly(report.reference)+'" stroke="#98b9ce" fill="none" stroke-dasharray="6 6"/>';
 if(label)svg+=`<path d="M${X(l)} 33v-15v8H${X(r)}v-8v15M39 ${Y(b)}h-16h8V${Y(t)}h-8h16" stroke="#72777c" fill="none"/><rect x="289" y="10" width="112" height="28" fill="#191919"/>`+text(345,31,w.toFixed(2)+' mm')+`<g transform="translate(31 235) rotate(-90)"><rect x="-55" y="-13" width="110" height="27" fill="#191919"/>${text(0,5,h.toFixed(2)+' mm')}</g>`;
 if(view.board)svg+=bridgeView.art(view,X(0),Y(0),s);
 else if(view.tour)svg+=`<g transform="translate(345 222) scale(${s/10})" opacity=".85"><path d="M-150 0H150L100 -40H-100L-150 0M-100 0V-40L-50 0L0 -40L50 0L100 -40V0M0 0V-40M-100 0V12M100 0V12" stroke="${gold}" fill="none" stroke-width="3"/>${text(0,48,'F A R   B R I D G E   /   FB-01',gold,17)}</g>`;
 rows.forEach((p,i)=>{
  const x=X(p.x),y=Y(p.y),ink=color(p),size=Math.max(28,s*p.r+10);
  svg+=`<g role="button" tabindex="0" aria-label="${p.id}">`+circle(x,y,size,'transparent',i===focus?ink:'none')+circle(x,y,p.r*s,'#191919',ink);
  if(!report.outlineOnly&&ref)svg+=circle(X(p.ref[0]),Y(p.ref[1]),s*p.ref[2],'none','#b9d8ef','stroke-dasharray="4 4"');
  if(!report.outlineOnly)svg+=scene?circle(x,y,scene.v.tool*s/2,'none',ink,'stroke-dasharray="5 5"')+circle(x,y,scene.v.head*s/2,'#a6bcc0'):circle(X(p.px),Y(p.py),diameter*s/2,gold);
  if(label&&!view.xray)svg+=text(x+(x>345?-54:54),y+6,p.id,ink,20);
  svg+='</g>';
 });
 if(scene&&view.parts){const v=scene.v;svg+=circle(X(v.x),Y(v.y),s*v.r,gold,'#ffe1ad')+text(X(v.x),Y(v.y)+5,'C1','#16313a')}
 $('board').innerHTML=svg;bridgeView.mark2D();
 bridgeView.refresh();document.dispatchEvent(new CustomEvent('bridge-draw',{detail:view}));
 $('board').querySelectorAll('g[role]').forEach((g,i)=>{g.onclick=()=>choose(i);g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(i)}}});
}
function inspect(p){
 const {scene,diameter,result}=report;
 $('more').textContent=report.rows.filter(r=>r.fail).length+' / 4 处需复核 · 明细 ›';
 put('selectedHole',p.id+' · '+modes[mode]);put('focusName',p.id);put('status',p.status);put('metric',sign(p.value)+' mm');
 for(const id of ['status','metric'])$(id).style.color=color(p);
 if(!scene){
  const z=55/(Math.max(p.r,diameter/2)+Math.hypot(p.dx,p.dy)/2),x=150+z*p.dx/2,y=69-z*p.dy/2;
  $('zoom').innerHTML=`<defs><mask id="outside"><rect width="300" height="138" fill="white"/>${circle(x,y,z*p.r,'black')}</mask></defs>`+circle(x,y,z*p.r,'#3e5651')+circle(300-x,138-y,z*diameter/2,gold)+circle(300-x,138-y,z*diameter/2,'#fc6151','none','mask="url(#outside)"')+circle(x,y,z*p.r,'none','white')+text(300-x,144-y,'+','#102229',19)+circle(x,y,2,'white');
  put('info',`孔 Ø${(p.r*2).toFixed(3)}　偏移 X ${sign(p.dx)} / Y ${sign(p.dy)} mm。`+(p.extreme?`名义余量 ${sign(p.gap)}，极限损失 ${p.extreme.loss.toFixed(3)} mm。图示为名义位置。`:`与 EDA 对比，${p.changes.length?p.changes.join('、')+' 有差异':'孔位及孔径一致'}。`));
  put('suggest',preview?'现在显示 V1 基准图，原图保留。':p.gap<0?`当前干涉 ${(-p.gap).toFixed(3)} mm。${p.dx||p.dy?'检查孔心位置。':'检查孔径与销径。'}`:p.fail?'当前尺寸没有正余量，请复核偏差或配合尺寸。':'固定基准下，该孔有正余量。');
  put('fix',preview?'返回原图':'对照 V1 基准');$('fix').disabled=rev===0||rev===4;
  if(Number.isFinite(p.wall))put('info',$('info').textContent+' 孔边至轮廓 '+sign(p.wall)+' mm。');
  if(p.wall<=.00081)put('suggest','孔已触及或越过板边，请调整轮廓或孔位。');
 }else{
  const v=scene.v,k=Math.min(10,270/(p.d+v.r+v.tool+v.head)),origin=15+Math.max(v.head,v.tool)*k/2;
  const box=(a,b,y,h,c)=>b<=a?'':`<rect x="${origin+a*k}" y="${y}" width="${(b-a)*k}" height="${h}" fill="${c}"/>`;
  const overlap=(w,y,h)=>box(Math.max(-w/2,p.d-v.r),Math.min(w/2,p.d+v.r),y,h,'#ff6150');
  $('zoom').innerHTML=box(-v.tool/2,v.tool/2,10,90,'#97b7c1')+box(-3,3,100,20,'#b4c2c4')+box(p.d-3,p.d+3,30,90,gold)+overlap(v.tool,30,90)+overlap(6,100,20)+'<rect x="8" y="120" width="284" height="7" fill="#557c72"/>';
  put('info',`工具 Ø${v.tool}，要求 ≥ ${scene.gap} mm。头部侧隙 ${sign(p.headGap)}，工具侧隙 ${sign(p.side)} mm。C1 (${v.x}, ${v.y})。`);
  put('suggest',result.after?`四孔最小侧隙 ${sign(result.before.worst.clearance)} → ${sign(result.after.worst.clearance)} mm。C1 向${result.dir}移 ${result.dist} mm。`:scene.pass?'四孔均满足要求。':'轴向试移未找到可行位置。');
  put('fix',preview?'撤销试移':'试移 C1 并复检');$('fix').disabled=!result.after;
 }
}
function choose(i){focus=i;draw(report);if(report.outlineOnly){const row=report.rows[i];put('metric',row?row.id+(row.nearestCutout?' 孔边到镂空 '+row.nearestCutout+' 边缘 ':' 孔边到外框 ')+sign(row.wall)+' mm':report.standalone?'':'仅预览轮廓');$('metric').style.color=row?.fail?bad:good;return}inspect(report.rows[i]);pressed('results',i);$('board').dispatchEvent(new Event('holechange'))}
function invalidate(msg){
 document.dispatchEvent(new Event('bridge-invalid'));
 bridgeView.clear();
 $('more').disabled=true;put('more','查看明细');$('outline').hidden=false;put('settingMessage',msg);
 $('sendCmd').disabled=true;put('reply','');
 $('guardOpen').disabled=true;report=null;$('save').disabled=$('fix').disabled=true;
 for(const id of ['results','board','zoom','focusName','status','metric','info','suggest','outline','count','legend'])put(id,'');
 put('error',msg);put('source','等待有效输入');
}
function render(auto=true){
 const active=drawings[preview&&mode!==2?0:rev],only=!!active?.outlineOnly;
 const generic=only||rev===4||!!active?.outline&&!contour.same(active.outline,contour.box([0,60,0,40]));
 if(only||generic&&mode===2)mode=0;
 $('tabs').hidden=only;$('tabs').children[2].disabled=generic;$('tabs').children[2].title=generic?'工具试移仅用于 FB-01 矩形示例':'';
 $('guardOpen').hidden=only;$('fix').hidden=only||rev===4||!preview&&generic;$('more').hidden=only;
 $('toolInputs').hidden=mode!==2;put('reply','');$('assistantBox').hidden=mode!==0||preview;$('sendCmd').disabled=false;
 pressed('files',preview&&mode!==2?0:rev);pressed('tabs',mode);
 $('pinFields').hidden=mode===2||only;$('errors').hidden=mode!==1;
 put('name',names[rev]+(preview?mode===2?' · 试移预览':' → V1 对照':''));
 try{
  report=calculate();$('more').disabled=false;put('settingMessage','');$('guardOpen').disabled=false;put('error','');$('save').disabled=false;
  const {rows,edges}=report,diff=edges.filter(e=>e.changed),fails=rows.filter(r=>r.fail);
  if(only){
   $('assistantBox').hidden=true;$('sendCmd').disabled=true;put('focusName','');put('status','');$('results').replaceChildren();
   const outlineText=report.standalone?[(report.circle?'圆板 Ø'+report.edges[4].cad.toFixed(2)+' mm':report.curved?'弧线已近似':'板图预览'),report.cutouts?.length?report.cutouts.length+' 个板内镂空':'',rows.length?rows.length+' 个非金属化圆孔':'',report.drills?.round?report.drills.round+' 个金属化圆孔':'',report.drills?.slot?report.drills.slot+' 个金属化槽孔':'','未套用定位销'].filter(Boolean).join(' · '):(report.curved?'弧线已近似 · ':'')+'轮廓预览 · '+rows.length+' 个 H 编号孔 · 未匹配 H1–H4 定位模板';
   put('outline',outlineText+(fails.length?' · '+fails.length+' 个孔距板框或镂空边缘不足':''));$('outline').hidden=false;$('outline').style.color=fails.length?bad:'#a2b8b3';
   choose(Math.max(0,rows.findIndex(p=>p.fail)));record(report.file+' · '+$('outline').textContent);return;
  }
  put('outline',diff.length?'与基准板框差异　'+diff.map(e=>e.delta==null?e.name:e.name+sign(e.delta)).join(' / '):'轮廓吻合');$('outline').style.color=diff.length?bad:good;
  put('source',report.file+'　/　'+modes[mode]+'　/　'+(mode===2?'当前 CAD 孔心 + 示例 C1':'参考模板固定销心'));
  put('legend',mode===2?'金色 C1　·　虚线工具外径　·　灰色螺钉头':'金色定位销　·　实线板孔'+($('ref').checked?'　·　蓝色虚线 EDA':''));
  put('count',fails.length+' / 4 处需复核');$('count').style.color=fails.length?bad:good;
  $('results').replaceChildren();rows.forEach((p,i)=>{
   const btn=document.createElement('button');btn.onclick=()=>choose(i);
   const detail=mode===2?'工具 Ø'+report.scene.v.tool:mode===1?'名义 '+sign(p.gap):'Ø'+(2*p.r).toFixed(2)+'　'+(p.changes.join('/')||'一致');
   for(const t of [p.id,detail,sign(p.value)+' mm',p.status]){const span=document.createElement('span');span.textContent=t;btn.append(span)}
   btn.lastChild.style.color=color(p);$('results').append(btn);
  });
  if(auto||focus>=rows.length)focus=rows.reduce((j,r,i)=>r.fail&&!rows[j].fail||r.fail===rows[j].fail&&r.value<rows[j].value?i:j,0);
  $('outline').hidden=!diff.length;
  if(rows.some(p=>p.wall<=.00081)){put('outline','安装孔触及或越过板边　'+rows.filter(p=>p.wall<=.00081).map(p=>p.id).join('、'));$('outline').hidden=false;$('outline').style.color=bad}
  $('assistantBox').hidden=mode!==0||preview||generic||diff.length>0;
  put('guardOpen',mode===0&&!preview&&!generic?'桥卫 · 计算依据与修复':'计算依据');
  choose(focus);record($('name').textContent+' · '+modes[mode]+' · '+$('count').textContent+' · 最小 '+sign(Math.min(...rows.map(r=>r.value)))+' mm');
 }catch(e){invalidate(e.message);record(e.message)}
}
function selectFile(i){if(!drawings[i])return;serial++;rev=i;preview=false;render()}
Array.from($('files').children).forEach((b,i)=>b.onclick=()=>selectFile(i));
function selectTab(i){mode=i;preview=false;render()}
Array.from($('tabs').children).forEach((b,i)=>b.onclick=()=>selectTab(i));
Array.from($('bottom').children).forEach((b,i)=>b.onclick=()=>{pressed('bottom',i);$('logs').hidden=i===0;$('results').hidden=i!==0});
$('run').onclick=()=>selectTab(2);
$('query').oninput=()=>{if(mode===2){preview=false;invalidate('要求已更改，请重新检查工具空间。')}};
$('pinFields').oninput=()=>render(false);
$('fix').onclick=()=>{preview=!preview;render(false)};
$('ref').onchange=$('labels').onchange=()=>{if(report)draw(report)};

async function importDrawing(f,count=1){
 $('guardPanel').close();invalidate('正在读取图纸…');const token=++serial;
 drawings[3]=null;names[3]=null;importedText='';$('custom').hidden=true;put('custom','');bridgeView.forgetImport();
 const opt=new Option('导入图纸');opt.hidden=opt.disabled=true;$('drawing').options[3]=opt;
 if(rev===3)put('name','等待图纸');
 try{
  if(count!==1||!f)throw Error('每次请拖入一份图纸。');
  const pkg=await fbBundle.resolve(f);if(token!==serial)return;f=pkg.file;
  if(!/\.(?:epcb2|kicad_pcb|json|dxf)$/i.test(f.name))throw Error('支持 .epcb2、.kicad_pcb、标准版 PCB JSON、DXF 或含板图的 ZIP。');
  if(!f.size)throw Error('文件为空。');
  if(!/\.dxf$/i.test(f.name)){
   if(f.size>16*1024*1024)throw Error('请选择 16 MB 以内的 PCB 文本');
   const bytes=await f.arrayBuffer();if(token!==serial)return;
   const raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
   // Bind a report to the selected board data, not to the surrounding ZIP file.
   let digest=null;
   if(globalThis.crypto?.subtle){
    try{const hash=await crypto.subtle.digest('SHA-256',bytes);digest=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')}catch{/* local file access may lack Web Crypto */}
   }
   if(token!==serial)return;
   const pcb=fbFormats.read(f.name,raw,pkg.placement),outline=pcb.outline,box=contour.bounds(outline);
   pcb.boardSource={name:pkg.entry?.split('/').at(-1)||f.name,board:pkg.placement?.title||f.name,sha256:digest,
    scope:pkg.placement?'选中 PCB 的解析文本，不含工程内其他文档和封装库':'所选板图文件字节'};
   pcb.notes.unshift(...pkg.notes);pcb.entry=pkg.entry||null;pcb.packageName=pkg.packageName||null;
   const edges=[...box,box[1]-box[0],box[3]-box[2]].map((cad,i)=>({name:['左边','右边','下边','上边','宽度','高度'][i],cad,changed:false,pcb:cad,delta:0}));
   const views=pcb.mounting.map(p=>{
    const {gap,cutout}=contour.materialGap(outline,pcb.cutouts,[p.x,p.y],p.r);
    return {...p,wall:gap,...(cutout?{nearestCutout:cutout}:{})};
   });
   const drills={round:0,slot:0};for(const p of pcb.pads)if(p.drill)drills[p.drill.slot?'slot':'round']++;
   drawings[3]={outlineOnly:true,standalone:true,curved:pcb.curved,circle:!!pcb.circle,drills,edges,views,outline,cutouts:pcb.cutouts,reference:outline};
   const title=pkg.placement?.title||f.name;bridgeView.forgetImport(pcb,title);importedText='';names[3]=title;put('custom',title);$('custom').hidden=false;mode=0;selectFile(3);if(report)bridgeView.networkView();return report;
  }
  if(f.size>10485760)throw Error('请使用 10 MB 以内的文本 DXF');
  const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer());if(token!==serial)return;
  $('guardPanel').close();const template=contour.same(contour.read(text).points,fanSample.drawing.outline)?fanSample.eda:sample;
  const d=resolveDrawing(template,text,true);
  if(d.views.some(p=>Math.max(Math.abs(p.x),Math.abs(p.y),p.r)>1e5)||d.edges.some(e=>Math.abs(e.cad)>1e5))throw Error('尺寸超出工作台范围');
  bridgeView.forgetImport();importedText=text;drawings[3]=d;names[3]=f.name;put('custom',f.name);$('custom').hidden=false;mode=0;bridgeView.flatMechanical();selectFile(3);return report;
 }catch(err){if(token===serial){invalidate('导入失败，请重新选择图纸。');put('error','导入失败，请重新选择图纸。'+err.message);record('导入失败 · '+err.message)}}
};
// A browser can request a download, but only the user sees the final save decision.
let reportNoticeTimer;
function reportNotice(text,failed=false){
 let node=$('reportNotice');
 if(!node){node=document.createElement('div');node.id='reportNotice';node.setAttribute('role','status')}
 clearTimeout(reportNoticeTimer);node.dataset.failed=String(failed);node.textContent=text;
 (document.querySelector('dialog[open]')||document.body).append(node);
 reportNoticeTimer=setTimeout(()=>node.remove(),failed?9000:5200);
}
function saveReport(filename,collect){
 let url,link;
 try{
  if(!report)throw Error('请先导入有效的板图。');
  const data=collect();
  const stem=data.boardSource?.name?.replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9_\-\u3400-\u9fff]+/g,'_').slice(0,52);
  if(stem)filename=filename.replace(/^Far-Bridge-/,()=> 'Far-Bridge-'+stem+'-');
  const json=JSON.stringify({...data,version:FB_VERSION,generated:new Date().toISOString()},null,2);
  url=URL.createObjectURL(new Blob([json],{type:'application/json;charset=utf-8'}));
  link=document.createElement('a');link.href=url;link.download=filename;link.hidden=true;document.body.append(link);link.click();
  record('已请求下载 '+filename);reportNotice('已请求下载 '+filename+'。未看到文件时，请按 Ctrl+J 查看下载记录。');
 }catch(e){
  const reason=e instanceof ReferenceError?'工作台未完整加载，请重新解压并打开新版文件。':e.message;
  reportNotice('报告导出失败。'+reason,true);record('导出失败 · '+reason);
 }finally{link?.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),30000)}
}
$('save').onclick=()=>saveReport((rev===4?'FB-02C-':'Far-Bridge-')+(report?.mode||'检查')+'.json',()=>({
 ...report,...bridgeAssembly.summary(),...fbDesk.exportData(),selected:report.rows[focus]?.id||null
}));
for(const b of $('tools').children)b.onclick=()=>{
 const frame=document.querySelector('iframe');put('toolTitle',b.textContent+'　·　独立输入');
 if(typeof packedPages==='undefined')frame.src=(b.dataset.page==='index'?'change-review':b.dataset.page)+'.html';else frame.srcdoc=packedPages[b.dataset.page];
 $('dialog').showModal();record('打开 '+b.textContent);
};
$('close').onclick=()=>$('dialog').close();render();

$('guardClose').onclick=()=>$('guardPanel').close();
$('guardOpen').onclick=()=>openGuard();
function openGuard(command=null){
 if(!report||report.outlineOnly)return;
 const active=report,p=active.rows[focus],dia=active.diameter;
 const origin=preview&&mode!==2?'V1 对照':rev===3?'导入原图':'内置几何样例';
 put('guardSource',(command?'指令「'+command.raw+'」 · ':'')+`${origin}　·　${active.file}　/　${p.id}　/　${active.mode}　·　mm`);
 put('math',mode===2?`侧隙取螺钉头与工具侧隙的较小值\nmin(${sign(p.headGap)}, ${sign(p.side)}) = ${sign(p.value)}　要求 ≥ ${active.scene.gap}，接触不通过`:
 `径向余量 = (孔径 − 销径) ÷ 2 − 孔销中心距\n(${(2*p.r).toFixed(3)} − ${dia.toFixed(3)}) ÷ 2 − ${Math.hypot(p.dx,p.dy).toFixed(3)} = ${sign(p.gap)}`+(p.extreme?`\n扣除极限损失 ${p.extreme.loss.toFixed(3)} 后为 ${sign(p.value)}`:''));
 put('scope',mode===2?active.assumptions:!contour.same(active.outline,contour.box([0,60,0,40]))?'按参考板四个固定销心检查。'+p.id+' 孔边到实际外轮廓的最小余量为 '+sign(p.wall)+' mm。':'按 FB-01 固定销心检查。副本仅核对板框、四孔及名义间隙，未验证制造公差、元件、外壳或装卸路径。');
 const approve=$('approve'),download=$('download');
 approve.hidden=download.hidden=true;approve.onclick=download.onclick=null;put('verdict','');
 try{
  if(rev===4||active.edges.some(e=>e.changed)||!contour.same(active.outline,contour.box([0,60,0,40])))throw Error('异形轮廓支持只读复核。自动修孔仍只用于 FB-01 标准板。');
  if(mode!==0||preview)throw Error('此视图仅展示依据。请在原图的「孔销配合」中查看修复方案。');
  const src=rev===3?importedText:bridgeGuard.demo(drawings[rev]);
  const c=bridgeGuard.plan(src,sample,dia);
  if(c.id!==p.id)throw Error('请先选择需修复的 '+c.id+'。');
  const name=(rev===3?active.file.replace(/\.dxf$/i,''):'FB-01-demo-V'+(rev+1))+'-fixed.dxf';
  put('proposal',`${c.id}　${c.field}　${c.from} → ${c.to} mm\n按 V1 名义尺寸恢复，预计余量 ${sign(c.expected)} mm。\n${rev===3?'仅修改原图副本的这一项。':'将用内置几何生成简化示例 DXF。'}`);
  approve.hidden=false;
  approve.onclick=()=>{
   approve.hidden=true;
   try{
    if(report!==active)throw Error('输入已变化，请重新检查。');
    const {copy,rows}=bridgeGuard.create(src,sample,dia);
    active.guard={command,origin,edit:c,verified:rows,output:name,scope:$('scope').textContent};
    put('verdict','副本复检通过　·　最小名义余量 '+sign(Math.min(...rows.map(r=>r.gap)))+' mm\n'+name);
    record('副本复检通过 · '+name+' · '+c.id+' '+c.field+' '+c.from+' → '+c.to);
    download.hidden=false;
    $('guardPanel').dispatchEvent(new Event('verified'));
    download.onclick=()=>{
     if(report!==active)return;
     const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([copy],{type:'application/dxf'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
    };
   }catch(e){put('proposal',e.message);record(e.message)}
  };
 }catch(e){put('proposal',e.message)}
 $('guardPanel').dispatchEvent(new Event('proposalready'));
 $('guardPanel').showModal();
};
$('cmd').oninput=()=>put('reply','');
$('cmd').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('sendCmd').click()}};
$('sendCmd').onclick=()=>{
 if(!report||report.outlineOnly||mode!==0||preview)return;
 if(!contour.same(report.outline,contour.box([0,60,0,40])))return put('reply','异形板仅支持检查。');
 try{
  const raw=$('cmd').value.trim(),cmd=repairIntent(raw);
  const target=cmd.id?report.rows.findIndex(p=>p.id===cmd.id):report.rows.reduce((j,p,i)=>p.value<report.rows[j].value?i:j,0);
  if(cmd.action==='inspect'){
   choose(target);const p=report.rows[target];put('reply',`${cmd.id?'':'最小余量在 '}${p.id} · ${p.status}，${sign(p.value)} mm。仅检查，未修改。`);return;
  }
  const src=rev===3?importedText:bridgeGuard.demo(drawings[rev]);
  const c=bridgeGuard.plan(src,sample,report.diameter);matchRepair(cmd,c);
  choose(report.rows.findIndex(p=>p.id===c.id));put('reply',`${c.id} · ${c.field} ${c.from} → ${c.to} mm，原图保留。`);
  record('中文修图 · '+raw);openGuard({raw,...cmd});
 }catch(e){put('reply',e.message);record('未执行 · '+e.message)}
};
