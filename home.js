(()=>{
 const root=document.body,ask=$('ask'),drawing=$('drawing');let task=0,busy=false,failed=false;
 function screen(home){
  root.classList.toggle('home',home);root.classList.remove('mobileMenu');
  if(home){drawing.selectedIndex=rev;drawing.onchange();put('notice','');ask.focus()}
  scrollTo(0,0);
 }
 function setTask(i){task=i;pressed('choices',i);put('notice','');ask.value='';ask.placeholder=['输入要求，例如，帮我修复 H3 孔位偏移','按当前公差检查四孔，参数可在结果页调整','例如，螺丝刀直径 10 mm，最小间隙 0.5 mm'][i];ask.readOnly=i===1}
 function start(){
  if(busy||failed){put('notice','请重新导入或选择一张示例图纸。');return;}
  const q=ask.value.trim();if(task===2)$('query').value=q||'螺丝刀直径 10 mm，最小间隙 0.5 mm';
  mode=task;selectFile(drawing.selectedIndex);$('bottom').firstElementChild.click();screen(false);
  if(task===0&&report){$('cmd').value=q||'检查并修复干涉';if(q)$('sendCmd').click()}
 }
 drawing.onchange=()=>{failed=false;put('notice','');Array.from($('files').children).forEach((b,i)=>b.classList.toggle('selected',i===drawing.selectedIndex))};
 $('homeBtn').onclick=()=>{setTask(0);screen(true)};
 $('resume').onclick=()=>{if(root.classList.contains('home')&&!failed&&!busy&&drawing.selectedIndex!==rev){mode=0;selectFile(drawing.selectedIndex)}screen(false)};
 $('pick').onclick=$('attach').onclick=()=>$('file').click();
 $('files').addEventListener('click',()=>screen(false));
 const read=$('file').onchange;
 $('file').onchange=async e=>{
  const home=root.classList.contains('home');if(!e.target.files.length)return;
  busy=true;$('go').disabled=true;put('notice','正在读取图纸…');
  try{await read(e);if(report&&rev===3){drawing.options[3]=new Option(names[3]);drawing.selectedIndex=3;drawing.onchange();root.classList.remove('mobileMenu')}else {failed=true;drawing.selectedIndex=-1;put('notice',$('error').textContent)}}finally{busy=false;$('go').disabled=false;if(home)ask.focus()}
 };
 $('go').onclick=start;
 ask.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();start()}};
 Array.from($('choices').children).forEach((b,i)=>b.onclick=()=>{if(task!==i)setTask(i);ask.focus()});
 Array.from($('quick').children).forEach((b,i)=>b.onclick=()=>{setTask(i===2?2:0);ask.value=i===2?'工具直径10mm，最小间隙0.5mm':b.textContent;start()});
 $('fold').onclick=$('unfold').onclick=()=>root.classList.toggle(matchMedia('(max-width:885px)').matches?'mobileMenu':'folded');
 document.addEventListener('keydown',e=>{if(e.key==='Escape')root.classList.remove('mobileMenu')});
 $('back').onclick=()=>$('homeBtn').click();
 $('params').onclick=()=>$('settings').showModal();
 $('more').onclick=()=>$('inspector').showModal();
 document.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
 $('query').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('run').click()}};
 let saved;
 const panel=$('guardPanel');
 function begin(){
  if(busy)return;
  saved??={rev,mode,focus,preview,report,dia:$('dia').value,ref:$('ref').checked,labels:$('labels').checked,
   cmd:$('cmd').value,reply:$('reply').textContent,index:drawing.selectedIndex,failed,notice:$('notice').textContent,error:$('error').textContent};
  panel.close();root.classList.remove('complete');root.classList.add('tour','finding');screen(false);
  $('dia').value='3';$('ref').checked=false;$('labels').checked=true;
  mode=0;selectFile(1);root.classList.add('finding');$('cmd').value='把 H3 向左移 0.5 mm';
  put('stepTitle','1 / 3　哪个孔对不上？');
  put('hint','金色圆点是外壳上的定位销。点一下红圈标出的 H3，看看销为什么卡住。');
  $('locate').focus({preventScroll:true});
 }
 function leave(){
  if(!saved)return;
  const old=saved;saved=null;panel.close();root.classList.remove('tour','finding','complete');
  $('finish').hidden=true;put('guardTitle','桥卫　/　计算依据');put('guardClose','关闭 ×');
  ({rev,mode,focus,preview}=old);$('dia').value=old.dia;$('ref').checked=old.ref;$('labels').checked=old.labels;
  $('cmd').value=old.cmd;
  if(old.report){render(false);report=old.report}else invalidate(old.error);
  put('reply',old.reply);screen(true);drawing.selectedIndex=old.index;drawing.onchange();failed=old.failed;put('notice',old.notice);
  if(location.hash==='#demo')location.hash='';
  $('tryDemo').focus({preventScroll:true});
 }
 $('tryDemo').onclick=$('again').onclick=begin;
 $('leaveDemo').onclick=leave;
 $('own').onclick=()=>{leave();$('file').click()};
 $('locate').onclick=()=>choose(2);
 $('board').addEventListener('holechange',()=>{
  if(!saved)return;
  const p=report.rows[focus];
  root.classList.toggle('finding',p.id!=='H3');
  put('stepTitle',p.id==='H3'?'2 / 3　把孔移回销的中心':'1 / 3　'+p.id+' 有足够的空间');
  put('hint',p.id==='H3'?'H3 向右偏了 '+p.dx+' mm，孔边只留了 '+(p.r-report.diameter/2).toFixed(1)+' mm。点「预览修复」核对下方指令。':'这个孔能套住定位销。再点一下红色的 H3。');
  if(p.id==='H3')$('sendCmd').focus({preventScroll:true});
 });
 panel.addEventListener('proposalready',()=>{
  if(!saved)return;
  root.classList.remove('complete');$('finish').hidden=true;
  put('guardTitle','3 / 3　确认只移动 H3');put('guardClose','返回');
 });
 panel.addEventListener('verified',()=>{
  if(!saved)return;
  const {edit,verified}=report.guard,after=verified.find(r=>r.id===edit.id);
  root.classList.add('complete');$('finish').hidden=false;
  put('guardTitle','副本复检通过');put('guardClose','退出体验 ×');
  put('proposal',edit.id+' 余量　'+sign(edit.before)+' → '+sign(after.gap)+' mm');
  put('verdict',verified.filter(r=>r.gap>0).length+' / '+verified.length+' 个孔都有间隙。原图保留，副本可下载。');
  $('own').focus();
 });
 $('guardClose').onclick=()=>root.classList.contains('complete')?leave():panel.close();
 panel.addEventListener('cancel',e=>{if(root.classList.contains('complete')){e.preventDefault();leave()}});
 document.addEventListener('keydown',e=>{if(saved&&e.key==='Escape'&&!panel.open)leave()});
 setTask(0);screen(!['#workbench','#3d','#xray'].includes(location.hash));
 if(location.hash==='#demo')begin();
 if(location.hash==='#3d'||location.hash==='#xray'){
  selectFile(0);$(location.hash==='#3d'?'space':'xray').click();
 }
})();
