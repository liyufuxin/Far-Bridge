(()=>{
 const root=document.body,ask=$('ask'),drawing=$('drawing');let task=0,busy=false,failed=false;
 function screen(home){
  root.classList.toggle('home',home);root.classList.remove('mobileMenu');
  if(home){drawing.selectedIndex=drawings[rev]?rev:-1;drawing.onchange();failed=!drawings[rev];put('notice','');ask.focus()}
  scrollTo(0,0);
 }
 function setTask(i){task=i;pressed('choices',i);put('notice','');ask.value='';ask.placeholder=['先拖入板图，或先写要求再选文件。例如，查电源网络和上盖间隙','按当前公差检查四孔，参数可在结果页调整','例如，螺丝刀直径 10 mm，最小间隙 0.5 mm'][i];ask.readOnly=i===1}
 function openSelection(){
  const index=drawing.selectedIndex;
  mode=0;selectFile(index);screen(false);
  if(index===4&&report)bridgeView.networkView();
 }
 function start(){
  if(busy||failed||drawing.selectedIndex<0||!drawings[drawing.selectedIndex]){put('notice','请重新导入或选择一张示例图纸。');return;}
  const q=ask.value.trim();if(task===0&&q&&drawing.selectedIndex!==4&&!drawings[drawing.selectedIndex]?.standalone&&/网络|电源|地线|上盖|底面|底壳|底盖|下盖|背面|顶面|装配|内腔|走线|支柱|立柱|铜柱|螺柱|反求|过孔|板厚|\b(?:vbus\d*|gnd|vcc|j\d+)\b/i.test(q)){
   put('notice','请先选择 PCB 或拖入工程。保留这句话，读入板图后会自动检查。');return
  }if(drawings[drawing.selectedIndex]?.standalone||drawing.selectedIndex===4){openSelection();if(q)fbDesk.run(q);else $('fbInput').focus();return}if(task===2)$('query').value=q||'螺丝刀直径 10 mm，最小间隙 0.5 mm';
  mode=task;selectFile(drawing.selectedIndex);$('bottom').firstElementChild.click();screen(false);
  if(task===0&&report&&!report.outlineOnly){$('cmd').value=q||'检查并修复干涉';if(q)$('sendCmd').click()}
 }
 drawing.onchange=()=>{failed=false;put('notice','');Array.from($('files').children).forEach((b,i)=>b.classList.toggle('selected',i===drawing.selectedIndex))};
 $('homeBtn').onclick=()=>{setTask(0);screen(true)};
 $('resume').onclick=()=>{if(root.classList.contains('home')&&!failed&&!busy&&drawing.selectedIndex!==rev)return openSelection();screen(false)};
 $('pick').onclick=$('attach').onclick=()=>$('file').click();
 $('files').addEventListener('click',()=>screen(false));
 let importId=0;
 async function receive(files,dropped=false){
  let f=files[0],count=files.length,mechanical=null;if(!count&&!dropped)return;
  if(count===2&&files.some(x=>/\.(epro2?|zip|epru|epcb2|kicad_pcb|json)$/i.test(x.name))&&files.filter(x=>/\.dxf$/i.test(x.name)).length===1){mechanical=files.find(x=>/\.dxf$/i.test(x.name));f=files.find(x=>x!==mechanical);count=1}
  if(count===1&&!mechanical&&!root.classList.contains('home')&&report?.standalone&&rev===3&&/\.dxf$/i.test(f.name)&&f.size<6000000){const old=importId;const txt=await f.text();if(old!==importId)return;if(/FB_CAVITY/i.test(txt))return fbEnclosure.open(f)}
  if(saved)leave();
  const home=root.classList.contains('home'),requested=home?ask.value.trim():'',ticket=++importId;
  busy=true;failed=false;$('go').disabled=true;put('notice','正在读取图纸…');
  try{
   const result=await importDrawing(f,count);if(ticket!==importId)return;
   if(result&&result===report&&rev===3){
    drawing.options[3]=new Option(names[3]);drawing.selectedIndex=3;drawing.onchange();root.classList.remove('mobileMenu');
    if(dropped||report.outlineOnly)screen(false);
    if(report.standalone){ask.value='';if(requested)fbDesk.run(requested)}
    if(mechanical&&report.standalone)await fbEnclosure.open(mechanical);
    if(dropped){record('拖入图纸 · '+report.file);scrollTo(0,0)}
   }else if(!report){failed=true;drawing.selectedIndex=-1;put('notice',$('error').textContent)}
   else{drawing.selectedIndex=rev;drawing.onchange()}
  }finally{if(ticket===importId){busy=false;$('go').disabled=false;if(home&&root.classList.contains('home'))ask.focus()}}
 }
 $('file').onchange=e=>{const files=Array.from(e.target.files);e.target.value='';return receive(files)};
 $('fbDirBtn').onclick=()=>$('fbFolder').click();
 $('fbHelpBtn').onclick=()=>$('fbHelp').showModal();
 $('fbFolder').onchange=e=>{const folder=[...e.target.files];e.target.value='';if(folder.length)return receive([{folder,name:folder[0].webkitRelativePath.split('/')[0]||'工程目录'}],true)};
 $('dropPick').onclick=()=>$('file').click();
 const hasFile=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');
 let depth=0;
 const endDrop=()=>{depth=0;root.classList.remove('dropping')};
 const blocked=()=>document.querySelector('dialog[open]');
 document.addEventListener('dragenter',e=>{if(!hasFile(e))return;e.preventDefault();if(blocked())return;depth++;root.classList.add('dropping')});
 document.addEventListener('dragover',e=>{if(!hasFile(e))return;e.preventDefault();e.dataTransfer.dropEffect=blocked()?'none':'copy';if(!blocked())root.classList.add('dropping')});
 document.addEventListener('dragleave',e=>{if(!hasFile(e))return;if(--depth<=0||!e.relatedTarget&&e.clientX<=0&&e.clientY<=0)endDrop()});
 document.addEventListener('dragend',endDrop);window.addEventListener('blur',endDrop);
 document.addEventListener('drop',e=>{if(!hasFile(e))return;e.preventDefault();endDrop();if(!blocked())receive(Array.from(e.dataTransfer.files),true)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')endDrop()});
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
 if(location.hash==='#fan'){drawing.selectedIndex=4;drawing.onchange();openSelection()}
 if(location.hash==='#demo')begin();
 if(location.hash==='#3d'||location.hash==='#xray'){
  selectFile(0);$(location.hash==='#3d'?'space':'xray').click();
 }
})();
