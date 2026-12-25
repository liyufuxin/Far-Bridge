'use strict';
// A path calculation belongs to one revision of the loaded project. Keep the
// demonstration and the user's inputs isolated, even when the same ref recurs.
const FBTrial=(()=>{
 const inputs=new WeakMap(),samples=new Map(),dialog=$('trialDialog'),canvas=$('trialCanvas');
 const render=FBRaster.renderer(canvas,canvas.getContext('2d'));
 const title={clear:'指定路径可达',blocked:'指定路径受阻',pending:'指定路径待核'};
 const f=n=>!Number.isFinite(n)?'待核':n&&Math.abs(n)<.0005?String(n):n.toFixed(3),mm=n=>Number.isFinite(n)?f(n)+' mm':'待核';
 const scope='沿 −Z 固定姿态垂直平移，按名义尺寸检查板体、已知元件包络、侧壁、定位柱、支撑和内腔底板。未检查公差叠加、斜装、弹性变形、焊点、上盖、工具与线缆空间。';
 let mode='current',active,scenes,animation=0,paintId=0,playing=false,terminal=false,progress=0,lastTime=0,yaw=.28,pitch=.49,scale=1,drag=null;
 const quarter=Math.PI/2,zoomMin=.5,zoomMax=10;
 const views={front:[0,0],back:[Math.PI,0],right:[quarter,0],left:[-quarter,0],top:[0,quarter],bottom:[0,-quarter]};
 const sides=['正面','右前','右侧','右后','背面','左后','左侧','左前'];
 let panX=0,panY=0,wheelTimer=0;
 function updateCamera(){
  // The observer looks from (sin(yaw), -cos(yaw), 0) at zero elevation.
  const side=sides[(Math.round(yaw*4/Math.PI)%8+8)%8];
  const angle=Math.round(Math.abs(pitch)*180/Math.PI);
  const facing=angle===90?(pitch>0?'俯视 · 板顶':'仰视 · 壳底'):
   side+' · '+(angle?(pitch>0?'俯视 ':'仰视 ')+angle+'°':'平视');
  if($('trialFacing').textContent!==facing)text('trialFacing',facing);
  const rate=Math.round(scale*100)+'%';
  if($('trialZoom').textContent!==rate)text('trialZoom',rate);
  $('trialMinus').disabled=!scenes||scale<=zoomMin;
  $('trialPlus').disabled=!scenes||scale>=zoomMax;
 }
 function settings(s){if(!inputs.has(s))inputs.set(s,new Map());return inputs.get(s)}
 function run(key){
  const current=key==='current';
  if(!current&&!samples.has(key))samples.set(key,FBInsertion.sample(DATA.examples[1],DATA.cfg.strategies,key==='short'));
  const test=current?{state,p:selected,z:model.assumptions(state.s)}:samples.get(key);
  const data=test.state,fixes=current?settings(data):new Map();
  const original=data.pcb.componentModels||[];
  const components=original.map((m,i)=>fixes.has(i)?{...m,height:fixes.get(i),heightSource:'本次手填'}:m);
  const s={...data,pcb:{...data.pcb,componentModels:components}};
  const outcome=FBInsertion.check(s,test.p,test.z),r=outcome.report;
  const source=current?example:DATA.examples[1];
  const result={version:DATA.cfg.version,scenario:key,scope,board:source.boardFile,boardSHA256:source.hash,document:source.document||null,caseFile:source.shellFile,scheme:test.p.id,schemeLabel:test.p.label,staticPass:test.p.pass,staticChecks:Object.keys(test.p.r),windowGeometry:fbCaseCAD.windows(s.s),heightBasis:s.s.port?'支撑、侧壁随窗口参数，柱高取自 3D 设定。默认值为演示假设。':'支撑、侧壁和柱高取自 3D 设定，默认值为演示假设。',componentBasis:current?'已读取的简化封装，缺失高度仅用本次手填值补充。':'FB-02C 单母座演示，板上只假设安装 J1。尺寸为演示假设，禁止投产。',modelsUsed:outcome.models.map(m=>({ref:m.ref,layer:m.layer,height:m.height,source:m.heightSource||'工程标称'})),manual:[...fixes].map(([i,height])=>({index:i,ref:original[i].ref,height})),...(current?{}:{socket:components[0]}),...r};
  return {s,p:test.p,z:test.z,result,original,known:outcome.models};
 }
 function report(){return run('current').result}
 function refresh(){
  $('trialOpen').disabled=!state||!selected;
  $('trialSummary').hidden=!state||!selected;
  if(!state||!selected){if(dialog.open)dialog.close();$('trialRisk').hidden=true;return}
  const r=report();
  $('trialRisk').hidden=r.status==='clear';text('trialRisk',r.first?'垂直装入受阻，距落座 '+mm(r.stop)+' 时 '+r.first.ref+' 接触'+r.first.label+'。请先核对装入顺序。':'垂直装入待核。导出资格仅按静态检查和改版要求判定。');
  $('trialRisk').dataset.status=r.status;$('trialSummary').dataset.status=r.status;
  text('trialSummary','垂直装入 · '+title[r.status]+(r.first?'　'+r.first.ref+' ↔ '+r.first.label:r.missing.length?'　'+r.missing.length+' 个高度待核':'')+'　查看路径 ↗');
 }
 function draw(){
  paintId=0;if(!dialog.open||!scenes)return;
  const r=active.result,hit=!terminal&&progress>=1&&!!r.first,scene=hit?scenes.stop:scenes.free;
  const lift=terminal?0:progress===1?r.stop:r.start-(r.start-r.stop)*progress;
  scene.lift=lift;
  const co=Math.cos(yaw),si=Math.sin(yaw),up=Math.sin(pitch),flat=Math.cos(pitch);
  render(scene,playing||!!drag||!!wheelTimer,[co,si,0],[-si*up,co*up,flat],[si*flat,-co*flat,up],scale,panX,panY);
  updateCamera();
  if(hit&&scene.projection){
   const {cx,cy,scale:k}=scene.projection,[x,y,z]=r.first.point,ctx=canvas.getContext('2d');
   const x0=cx+k*(x*co+y*si),y0=cy-k*(-x*si*up+y*co*up+z*flat),ratio=canvas.width/canvas.clientWidth;
   ctx.save();ctx.translate(x0,y0);ctx.scale(ratio,ratio);
   ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);ctx.strokeStyle='#962a1b';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
   ctx.beginPath();ctx.arc(0,0,2,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.restore();
  }
  text('trialDistance',mm(lift));
  text('trialDistanceLabel',terminal?'终位（已跳过路径）':'距落座');
  text('trialPhase',terminal?'只看终位 · 已跳过路径':hit?'首次接触 · 自动停住':progress>=1?(r.status==='pending'?'已知模型到位 · 仍待核':'已落座'):playing?'正在下降':progress?'已暂停':'起始高度');
  $('trialStage').classList.toggle('contact',hit);
  $('trialSlider').disabled=terminal;$('trialSlider').value=terminal?1000:Math.round(progress*1000);$('trialSlider').setAttribute('aria-valuetext','离落座 '+mm(lift));
 }
 function request(){if(!paintId)paintId=requestAnimationFrame(draw)}
 function controls(){
  text('trialPlay',playing?'暂停':progress===1||terminal?'重新播放':progress?'继续下降':'播放装入');
  text('trialEnd',terminal?'返回路径':'只看终位');$('trialEnd').setAttribute('aria-pressed',String(terminal));
 }
 function pause(){playing=false;cancelAnimationFrame(animation);animation=0;lastTime=0;controls();request()}
 function tick(now){
  if(!playing||!dialog.open)return;
  if(lastTime)progress=Math.min(1,progress+Math.min(now-lastTime,120)/2350);
  lastTime=now;request();
  if(progress>=1){pause();return}animation=requestAnimationFrame(tick);
 }
 function play(){
  if(playing)return pause();
  if(terminal||progress===1)progress=0;
  terminal=false;playing=true;lastTime=0;controls();animation=requestAnimationFrame(tick);
 }
 function seek(q){pause();terminal=false;progress=q;controls();request()}
 function resetLens(){clearTimeout(wheelTimer);wheelTimer=0;scale=1;panX=panY=0;request()}
 function home(){yaw=.28;pitch=.49;$('trialDirection').value='free';resetLens()}
 function zoomBy(factor,x=0,y=0){
  if(!scenes)return;
  const old=scale;
  scale=Math.min(zoomMax,Math.max(zoomMin,old*factor));
  // Keep the projected point under the cursor fixed, including during motion.
  panX=x+(panX-x)*scale/old;panY=y+(panY-y)*scale/old;
  request();
 }
 function changeHeight(){
  const m=active.original[+$('trialRef').value],field=$('trialHeight');
  field.value=settings(state).get(+$('trialRef').value)??'';
  field.placeholder=m?.height>0?f(m.height):'待核';
 }
 function describe(r){
  const a=r.first;
  if(!a)return r.status==='clear'?'按当前尺寸，板体和已建模元件在下降全程没有遇到障碍。':'当前还不能确认完整路径。请核对下列项目，动画只显示可计算的部分。';
  const tip=a.fixed==='wall'?(a.moving==='board'?'核对内圆角和板边余量。':a.window?'窗口上方仍有实壁。可缩短母座前伸量，或另行验证先插入接口再落板的顺序。':'请核对元件外伸、壁高及装入方向。'):a.fixed.startsWith('pin')?'请核对孔柱对位、柱径和柱根台肩。':a.fixed==='floor'?'请核对板下净空与支撑高度。':'请检查底面器件和支撑位置，调整支撑后再试。';
  return '已知模型先在距落座 '+mm(a.lift)+' 处接触。白圈标出一处接触点的投影。'+tip;
 }
 function show(key){
  pause();mode=key;progress=0;terminal=false;scenes=null;drag=null;controls();
  active=run(key);const {s,p,z,result:r,original,known}=active,hit=r.first,real=key==='current';
  buttons('trial',(b,k)=>b.setAttribute('aria-pressed',String(key===k)));
  text('trialSource',real?`${example.boardFile} · ${p.label}`:`FB-02C · 仅安装模拟 J1 · ${key==='long'?'前端伸入侧壁 1.000 mm':'前端距内壁 0.250 mm'}`);
  text('trialStatic',(p.r.port?'六项':'五项')+'静态检查'+(p.pass?'通过':'尚未通过'));
  $('trialStatus').dataset.status=r.status;text('trialStatus',title[r.status]);
  text('trialPair',hit?hit.ref+' × '+hit.label:real?`元件 ${r.checked} / ${r.models} 已纳入`:'J1 穿过墙顶高度后可落座');
  text('trialWhy',describe(r));
  text('trialData',hit?`板底 Z ${mm(hit.boardZ)}　·　${hit.metric} ${mm(hit.overlap)}　·　接触位置 (${hit.point.map(f).join('，')}) mm`:`支撑 ${mm(r.dimensions.seat)}　·　侧壁 ${mm(r.dimensions.wall)}`);
  text('trialNotes',[...r.pending.slice(0,5),r.pending.length>5?'另有 '+(r.pending.length-5)+' 项，详见报告。':'',r.missing.length?'待核位号　'+r.missing.join('、'):''].filter(Boolean).join(' '));
  $('trialNotes').hidden=!r.pending.length;
  text('trialBasis',real?'按当前方案和 3D 高度设定试算。默认高度为演示假设，显隐不影响试装。缺高度的元件未纳入。':'示例使用同一块板、同一底壳和同一窗口，仅改变模拟母座前端长度。所有尺寸均为假设。');
  $('trialEditor').hidden=!real||!original.length;
  if(real&&original.length){
   const old=$('trialRef').value;
   $('trialRef').replaceChildren(...original.map((m,i)=>new Option((m.ref||m.id)+' · '+(settings(state).has(i)?'手填':m.height>0?'已知':'待核'),String(i))));
   $('trialRef').value=original[old]?old:String(Math.max(0,original.findIndex(m=>!m.height)));changeHeight();
  }
  $('trialFailure').hidden=true;$('trialStage').classList.remove('contact');text('trialPhase','等待几何数据');text('trialDistanceLabel','距落座');text('trialDistance','—');$('trialSlider').value=0;$('trialSlider').removeAttribute('aria-valuetext');
  try{
   if(!r.drawable)throw Error('当前缺少有效的几何或高度，无法播放。');
   const scene=hit=>{
    const motion={hit},drawState={...s,pcb:{...s.pcb,componentModels:known}};
    const tris=FBStructure.mesh(drawState,p,z,'join',true,true,motion);
    const group=FBRaster.prepare(tris,motion.split);group.travel=r.start;group.lift=r.start;return group;
   };
   const free=scene(null);scenes={free,stop:hit?scene(hit):free};
  }catch(err){$('trialFailure').hidden=false;text('trialFailure',err.message);canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height)}
  for(const id of ['trialPlay','trialSlider','trialReset','trialStop','trialEnd','trialDirection','trialZoom','trialHome'])$(id).disabled=!scenes;
  updateCamera();
  $('trialEnd').hidden=!hit;text('trialStop',hit?'看接触点':'看落座位');request();
 }
 function open(){
  if(!state||!selected)return;
  $('trialRef').replaceChildren();$('trialEditor').open=false;dialog.showModal();home();show('current');dialog.scrollTop=0;
 }
 $('trialOpen').onclick=$('trialSummary').onclick=open;
 $('trialClose').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{pause();clearTimeout(wheelTimer);wheelTimer=0;cancelAnimationFrame(paintId);paintId=0;scenes=active=drag=null});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()});
 buttons('trial',(b,k)=>b.onclick=()=>{home();show(k)});
 $('trialPlay').onclick=play;$('trialReset').onclick=()=>seek(0);$('trialStop').onclick=()=>seek(1);
 $('trialEnd').onclick=()=>{pause();terminal=!terminal;controls();request()};
 $('trialSlider').oninput=e=>seek(e.target.valueAsNumber/1000);
 $('trialRef').onchange=changeHeight;
 $('trialApply').onclick=()=>{
  if(mode!=='current')return;const field=$('trialHeight');if(!field.reportValidity())return;
  const index=+$('trialRef').value,map=settings(state);
  if(field.value==='')map.delete(index);else map.set(index,field.valueAsNumber);
  show(mode);refresh();
 };
 $('trialExport').onclick=async()=>{
  const t=active,ticket=revision;const record={...t.result,schemeSHA256:await hash(t.p.dxf||t.s.input),warning:'单独的名义路径试算。静态检查和导出资格独立，演示不可投产。'};
  if(t!==active||ticket!==revision)return;
  save('装入-'+t.result.scenario+'-'+t.result.status+'.json',JSON.stringify(record,null,2),record);
 };
 canvas.onpointerdown=e=>{if(e.button!==0||drag||!scenes)return;canvas.setPointerCapture(e.pointerId);drag=e};
 function move(x,y){yaw+=x;pitch=Math.max(-quarter,Math.min(quarter,pitch+y));$('trialDirection').value='free';request()}
 canvas.onpointermove=e=>{
  if(!drag||drag.pointerId!==e.pointerId)return;
  if(e.shiftKey){panX+=e.clientX-drag.clientX;panY+=e.clientY-drag.clientY;request()}
  else move((drag.clientX-e.clientX)*.008,(e.clientY-drag.clientY)*.008);
  drag=e;
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.pointerId===e.pointerId){drag=null;request()}};
 canvas.addEventListener('wheel',e=>{
  if(!scenes||!e.deltaY)return;
  e.preventDefault();
  const unit=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;
  const delta=Math.min(600,Math.max(-600,e.deltaY*unit));
  clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>{wheelTimer=0;request()},100);
  zoomBy(Math.exp(-delta*.0014),e.offsetX-canvas.clientWidth/2,e.offsetY-canvas.clientHeight/2);
 },{passive:false});
 canvas.onkeydown=e=>{
  if(!scenes||e.ctrlKey||e.metaKey||e.altKey)return;
  const d={ArrowRight:[.13,0],ArrowLeft:[-.13,0],ArrowUp:[0,.13],ArrowDown:[0,-.13]}[e.key];
  if(d)move(...d);else if(e.key==='Home')home();
  else if(e.key==='+'||e.key==='=')zoomBy(1.25);else if(e.key==='-')zoomBy(.8);else return;
  e.preventDefault();
 };
 $('trialDirection').onchange=e=>{
  const next=views[e.target.value];if(!next)return;
  [yaw,pitch]=next;resetLens();
 };
 $('trialHome').onclick=canvas.ondblclick=home;
 $('trialZoom').onclick=resetLens;
 $('trialMinus').onclick=()=>zoomBy(.8);$('trialPlus').onclick=()=>zoomBy(1.25);
 new ResizeObserver(request).observe(canvas);
 return {refresh,report};
})();
