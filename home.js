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
 setTask(0);screen(location.hash!=='#workbench');
})();
