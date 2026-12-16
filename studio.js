'use strict';
const $=id=>document.getElementById(id), put=(id,t)=>$(id).textContent=t;
const names=['PCB_V1.dxf','PCB_V2.dxf','PCB_V3.dxf'],modes=['孔销配合','极限偏差','工具空间'];
const good='#94c9b2',bad='#ff9385',gold='#dfb77e';
const sign=n=>(n>0?'+':'')+n.toFixed(3),color=r=>r.fail?bad:good;
let rev=1,mode=0,focus=2,preview=false,report,serial=0;
function record(s){const line=document.createElement('div');line.textContent=new Date().toLocaleTimeString()+'　'+s;$('logs').prepend(line)}
function pressed(id,n){Array.from($(id).children).forEach((b,i)=>b.setAttribute('aria-pressed',i===n))}
function calculate(){
 const current=preview&&mode!==2?0:rev,d=drawings[current];
 const data={version:'1.0',unit:'mm',file:names[current],original:names[rev],preview,mode:modes[mode],edges:d.edges,geometry:d.views};
 if(mode===2){
  if(d.edges.some(e=>e.changed))throw Error('工具试移仅支持与 FB-01 一致的 60 × 40 mm 板框。');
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
  return {...p,extreme,value,fail:value<=0,status:extreme?extreme.status:p.state};
 });
 return {...data,diameter,rows,assumptions:'固定 V1 名义销心，极限偏差按独立上限同时叠加。与 EDA 的图纸差异阈值 0.002 mm。'};
}
const circle=(x,y,r,fill,stroke='none',extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2" ${extra}/>`;
const text=(x,y,t,fill='#b7b9bc',size=16)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${fill}" font-size="${size}" font-family="Consolas,monospace">${t}</text>`;
function draw({edges,rows,diameter,scene}){
 const [l,r,b,t,w,h]=edges.map(e=>e.cad),x0=Math.min(l,0,...rows.map(p=>p.x-p.r)),x1=Math.max(r,60,...rows.map(p=>p.x+p.r)),y0=Math.min(b,0,...rows.map(p=>p.y-p.r)),y1=Math.max(t,40,...rows.map(p=>p.y+p.r));
 const s=Math.min(570/(x1-x0),380/(y1-y0)),X=x=>345+(x-(x0+x1)/2)*s,Y=y=>235-(y-(y0+y1)/2)*s;
 const label=$('labels').checked,ref=$('ref').checked;
 let svg=`<defs><pattern id="dots" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="0.8" fill="#40504e"/></pattern></defs><rect x="${X(l)}" y="${Y(t)}" width="${w*s}" height="${h*s}" fill="#263936" stroke="${edges.some(e=>e.changed)?bad:"#7fa698"}" stroke-width="2"/><rect x="${X(l)}" y="${Y(t)}" width="${w*s}" height="${h*s}" fill="url(#dots)"/>`;
 if(ref)svg+=`<rect x="${X(0)}" y="${Y(40)}" width="${60*s}" height="${40*s}" stroke="#98b9ce" fill="none" stroke-dasharray="6 6"/>`;
 if(label)svg+=`<path d="M${X(l)} 33v-15v8H${X(r)}v-8v15M39 ${Y(b)}h-16h8V${Y(t)}h-8h16" stroke="#72777c" fill="none"/><rect x="289" y="10" width="112" height="28" fill="#18191b"/>`+text(345,31,w.toFixed(2)+' mm')+`<g transform="translate(31 235) rotate(-90)"><rect x="-55" y="-13" width="110" height="27" fill="#18191b"/>${text(0,5,h.toFixed(2)+' mm')}</g>`;
 svg+=`<g transform="translate(345 222) scale(${s/10})" opacity=".85"><path d="M-150 0H150L100 -40H-100L-150 0M-100 0V-40L-50 0L0 -40L50 0L100 -40V0M0 0V-40M-100 0V12M100 0V12" stroke="${gold}" fill="none" stroke-width="3"/>${text(0,48,'F A R   B R I D G E   /   FB-01',gold,17)}</g>`;
 rows.forEach((p,i)=>{
  const x=X(p.x),y=Y(p.y),ink=color(p),size=Math.max(28,s*p.r+10);
  svg+=`<g role="button" tabindex="0" aria-label="${p.id}">`+circle(x,y,size,'transparent',i===focus?ink:'none')+circle(x,y,p.r*s,'#18191b',ink);
  if(ref)svg+=circle(X(p.ref[0]),Y(p.ref[1]),s*p.ref[2],'none','#b9d8ef','stroke-dasharray="4 4"');
  svg+=scene?circle(x,y,scene.v.tool*s/2,'none',ink,'stroke-dasharray="5 5"')+circle(x,y,scene.v.head*s/2,'#a6bcc0'):circle(X(p.px),Y(p.py),diameter*s/2,gold);
  if(label)svg+=text(x+(x>345?-54:54),y+6,p.id,ink,20);
  svg+='</g>';
 });
 if(scene){const v=scene.v;svg+=circle(X(v.x),Y(v.y),s*v.r,gold,'#ffe1ad')+text(X(v.x),Y(v.y)+5,'C1','#16313a')}
 $('board').innerHTML=svg;
 $('board').querySelectorAll('g[role]').forEach((g,i)=>{g.onclick=()=>choose(i);g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(i)}}});
}
function inspect(p){
 const {scene,diameter,result}=report;
 put('focusName',p.id+'　/　'+modes[mode]);put('status',p.status);put('metric',sign(p.value)+' mm');
 for(const id of ['status','metric'])$(id).style.color=color(p);
 if(!scene){
  const z=55/(Math.max(p.r,diameter/2)+Math.hypot(p.dx,p.dy)/2),x=150+z*p.dx/2,y=69-z*p.dy/2;
  $('zoom').innerHTML=`<defs><mask id="outside"><rect width="300" height="138" fill="white"/>${circle(x,y,z*p.r,'black')}</mask></defs>`+circle(x,y,z*p.r,'#3e5651')+circle(300-x,138-y,z*diameter/2,gold)+circle(300-x,138-y,z*diameter/2,'#fc6151','none','mask="url(#outside)"')+circle(x,y,z*p.r,'none','white')+text(300-x,144-y,'+','#102229',19)+circle(x,y,2,'white');
  put('info',`孔 Ø${(p.r*2).toFixed(3)}　偏移 X ${sign(p.dx)} / Y ${sign(p.dy)} mm。`+(p.extreme?`名义余量 ${sign(p.gap)}，极限损失 ${p.extreme.loss.toFixed(3)} mm。图示为名义位置。`:`与 EDA 对比，${p.changes.length?p.changes.join('、')+' 有差异':'孔位及孔径一致'}。`));
  put('suggest',preview?'现在显示 V1 基准图，原图保留。':p.gap<0?`当前干涉 ${(-p.gap).toFixed(3)} mm。${p.dx||p.dy?'检查孔心位置。':'检查孔径与销径。'}`:p.fail?'当前尺寸没有正余量，请复核偏差或配合尺寸。':'固定基准下，该孔有正余量。');
  put('fix',preview?'返回原图':'切换 V1 基准复检');$('fix').disabled=rev===0;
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
function choose(i){focus=i;draw(report);inspect(report.rows[i]);pressed('results',i)}
function invalidate(msg){
 report=null;$('save').disabled=$('fix').disabled=true;
 for(const id of ['results','board','zoom','focusName','status','metric','info','suggest','outline','count','legend'])put(id,'');
 put('error',msg);put('source','等待有效输入');
}
function render(auto=true){
 pressed('files',preview&&mode!==2?0:rev);pressed('tabs',mode);
 $('pinFields').hidden=mode===2;$('errors').hidden=mode!==1;
 put('name',names[rev]+(preview?mode===2?' · 试移预览':' → V1 对照':''));
 try{
  report=calculate();put('error','');$('save').disabled=false;
  const {rows,edges}=report,diff=edges.filter(e=>e.changed),fails=rows.filter(r=>r.fail);
  put('outline',diff.length?'板框差异　'+diff.map(e=>e.name+sign(e.delta)).join(' / '):'板框一致　60 × 40 mm');$('outline').style.color=diff.length?bad:good;
  put('source',report.file+'　/　'+modes[mode]+'　/　'+(mode===2?'当前 CAD 孔心 + 示例 C1':'固定 V1 销心'));
  put('legend',mode===2?'金色 C1　·　虚线工具外径　·　灰色螺钉头':'金色定位销　·　实线板孔'+($('ref').checked?'　·　蓝色虚线 EDA':''));
  put('count',fails.length+' / 4 处需复核');$('count').style.color=fails.length?bad:good;
  $('results').replaceChildren();rows.forEach((p,i)=>{
   const btn=document.createElement('button');btn.onclick=()=>choose(i);
   const detail=mode===2?'工具 Ø'+report.scene.v.tool:mode===1?'名义 '+sign(p.gap):'Ø'+(2*p.r).toFixed(2)+'　'+(p.changes.join('/')||'一致');
   for(const t of [p.id,detail,sign(p.value)+' mm',p.status]){const span=document.createElement('span');span.textContent=t;btn.append(span)}
   btn.lastChild.style.color=color(p);$('results').append(btn);
  });
  if(auto)focus=rows.reduce((j,r,i)=>r.value<rows[j].value?i:j,0);
  choose(focus);record($('name').textContent+' · '+modes[mode]+' · '+$('count').textContent+' · 最小 '+sign(Math.min(...rows.map(r=>r.value)))+' mm');
 }catch(e){invalidate(e.message);record(e.message)}
}
function selectFile(i){serial++;rev=i;preview=false;render()}
Array.from($('files').children).forEach((b,i)=>b.onclick=()=>selectFile(i));
function selectTab(i){mode=i;preview=false;render()}
Array.from($('tabs').children).forEach((b,i)=>b.onclick=()=>selectTab(i));
Array.from($('bottom').children).forEach((b,i)=>b.onclick=()=>{pressed('bottom',i);$('logs').hidden=i===0;$('results').hidden=i!==0});
$('run').onclick=()=>selectTab(2);
$('query').oninput=()=>{if(mode===2){preview=false;invalidate('要求已更改，请重新检查工具空间。')}};
$('pinFields').oninput=()=>render(false);
$('fix').onclick=()=>{preview=!preview;render(false)};
$('ref').onchange=$('labels').onchange=()=>{if(report)draw(report)};
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value='';const token=++serial;
 try{
  if(f.size>10485760)throw Error('请使用 10 MB 以内的文本 DXF');
  const text=await f.text();if(token!==serial)return;
  const d=resolveDrawing(sample,text);
  if(d.views.some(p=>Math.max(Math.abs(p.x),Math.abs(p.y),p.r)>1e5)||d.edges.some(e=>Math.abs(e.cad)>1e5))throw Error('尺寸超出工作台范围');
  drawings[3]=d;names[3]=f.name;put('custom',f.name);$('custom').hidden=false;mode=0;selectFile(3);
 }catch(err){if(token===serial){put('error','导入失败，未切换图纸。'+err.message);record('导入失败 · '+err.message)}}
};
$('save').onclick=()=>{
 if(!report)return;const out={...report,selected:report.rows[focus].id,generated:new Date().toISOString()};
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}));a.download='FB-01-'+modes[mode]+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);record('已生成 '+a.download);
};
for(const b of $('tools').children)b.onclick=()=>{
 const frame=document.querySelector('iframe');put('toolTitle',b.textContent+'　·　独立输入');
 if(typeof packedPages==='undefined')frame.src=b.dataset.page+'.html';else frame.srcdoc=packedPages[b.dataset.page];
 $('dialog').showModal();record('打开 '+b.textContent);
};
$('close').onclick=()=>$('dialog').close();render();
