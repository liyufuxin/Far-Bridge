'use strict';
// Help stays next to the field it explains. Keep the bubble out of clipped
// cards and in the active dialog when the rest of the document is inert.
const FBHints=(()=>{
 const bubble=document.createElement('div');bubble.className='helpBubble';bubble.hidden=true;
 bubble.setAttribute('aria-hidden','true');
 const head=document.createElement('b'),body=document.createElement('p');bubble.append(head,body);
 let active,pinned=false,openTimer,closeTimer,serial=0;
 function close(){
  clearTimeout(openTimer);clearTimeout(closeTimer);
  if(active){active.setAttribute('aria-expanded','false');active.classList.remove('pinned')}
  active=null;pinned=false;bubble.hidden=true;
 }
 function position(){
  if(!active)return;
  const box=active.getBoundingClientRect(),w=document.documentElement.clientWidth,h=window.innerHeight;
  if(!active.isConnected||!box.width||box.bottom<0||box.top>h)return close();
  const margin=10,space=7,mid=box.left+box.width/2;
  bubble.style.maxHeight='';bubble.style.maxWidth=Math.max(1,w-2*margin)+'px';
  const above=box.top-margin-space,below=h-box.bottom-margin-space;
  const top=below<bubble.offsetHeight&&above>below;
  bubble.style.maxHeight=Math.max(1,top?above:below)+'px';
  const left=Math.max(margin,Math.min(w-margin-bubble.offsetWidth,mid-bubble.offsetWidth/2));
  bubble.style.left=left+'px';bubble.style.top=(top?box.top-space-bubble.offsetHeight:box.bottom+space)+'px';
 }
 function show(b,fix=false){
  if(!b.isConnected||(pinned&&active!==b&&!fix))return;
  if(active===b){clearTimeout(closeTimer);clearTimeout(openTimer);if(fix){pinned=true;b.classList.add('pinned')}return}
  close();const note=$(b.getAttribute('aria-describedby'));
  if(!note?.textContent)return;
  active=b;pinned=fix;b.classList.toggle('pinned',fix);b.setAttribute('aria-expanded','true');
  head.textContent=b.dataset.topic;body.textContent=note.textContent;
  (b.closest('dialog')||document.body).append(bubble);bubble.hidden=false;position();bubble.scrollTop=0;
 }
 function leave(){clearTimeout(openTimer);if(!pinned){clearTimeout(closeTimer);closeTimer=setTimeout(close,180)}}
 bubble.addEventListener('pointerenter',()=>clearTimeout(closeTimer));bubble.addEventListener('pointerleave',leave);
 document.addEventListener('pointerdown',ev=>{if(!bubble.contains(ev.target)&&!active?.contains(ev.target))close()},true);
 document.addEventListener('focusin',ev=>{if(!active?.contains(ev.target)&&!bubble.contains(ev.target))close()});
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&active){ev.preventDefault();ev.stopPropagation();close()}},true);
 document.addEventListener('close',close,true);document.addEventListener('toggle',ev=>{if(active&&ev.target.contains(active))close()},true);
 document.addEventListener('scroll',ev=>{if(active&&ev.target!==bubble){if(pinned)position();else close()}else if(!active)clearTimeout(openTimer)},true);
 window.addEventListener('resize',position);window.addEventListener('blur',close);
 function make(title,tip,label=''){
  const button=document.createElement('button');button.type='button';button.dataset.topic=title;
  button.className=label?'helpText':'helpIcon';button.setAttribute('aria-label',title+'说明');button.setAttribute('aria-expanded','false');
  button.textContent=label||'i';
  const desc=typeof tip==='string'?document.createElement('span'):tip;
  if(typeof tip==='string'){
   desc.id='note-'+(++serial);desc.hidden=true;desc.textContent=tip;button.append(desc);
  }
  button.setAttribute('aria-describedby',desc.id);
  button.addEventListener('pointerenter',ev=>{
   if(ev.pointerType==='touch'||pinned)return;
   clearTimeout(openTimer);clearTimeout(closeTimer);openTimer=setTimeout(()=>show(button),180);
  });
  button.addEventListener('pointerleave',ev=>{if(ev.pointerType!=='touch')leave()});
  button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))show(button)});
  button.addEventListener('blur',()=>{if(active===button)close()});
  button.addEventListener('click',()=>{if(active===button&&pinned)close();else show(button,true)});
  return button;
 }
 function field(id,words,textMode=false){
  const input=$(id);let lab=input.labels[0];
  if(lab.contains(input)){
   const box=document.createElement('div');box.className=lab.className;lab.className='';lab.htmlFor=input.id;
   lab.replaceWith(box);box.append(lab,input);
  }
  const label=lab.textContent,wrap=document.createElement('span');wrap.className='inlineHelp';
  lab.replaceWith(wrap);wrap.append(lab);
  const button=make(label,words,textMode?label:'');
  if(textMode)lab.className='srOnly';
  wrap.append(button);input.setAttribute('aria-describedby',button.getAttribute('aria-describedby'));
  if(!textMode){
   lab.addEventListener('pointerenter',ev=>{if(!pinned&&ev.pointerType!=='touch'){clearTimeout(openTimer);openTimer=setTimeout(()=>show(button),250)}});
   lab.addEventListener('pointerleave',leave);
  }
 }
 const terms={
  inset:'内壁向内移动，外壳尺寸不变。填 0 保留当前内腔，填 0.20 会让内腔长、宽各缩小 0.40 mm。',
  net:'支撑面与已读底层走线、过孔边缘之间要留出的最小距离。四角支撑台同样适用。初始值取自底壳 DXF 的 RIB_MIN。',
  minWall:'在平面图上，内腔到外轮廓最薄处的下限。填 0 只检查轮廓是否分开，不代表达到加工要求。孔间隔墙单独检查。',
  ref:$('sourceNote'),
  'draft-clearance':'从 PCB 外接矩形到内壁，每侧各留这么多空间。圆角位置仍需单独复核。',
  'draft-wall':'由内腔向外生成侧壁。这是初稿的设计厚度，和检查时设定的壁厚下限分开。',
  'draft-radius':'内腔四角的半径。半径越大，靠近 PCB 板角的空间越小。',
  'draft-fit':'孔与柱同心时，孔壁到柱身的单边距离。柱径等于孔径减去两倍余量。',
  'draft-width':'每个支撑点下方矩形接触面沿 X 方向的尺寸。','draft-length':'矩形接触面沿 Y 方向的尺寸。',
  'draft-edge':'板边到内腔侧壁至少要留出的空间。','draft-net':'支撑面到已读底层走线和过孔边缘的最小距离。',
  'draft-stop':'从支撑面到上方限位面的距离。减去板厚后，剩下的空间才是限位间隙。',
  'draft-boardTol':'相对名义板厚允许的上下偏差。请以板材工艺要求为准。','draft-stopTol':'限位净高允许的上下偏差。与板厚偏差同时考虑。',
  'draft-low':'板厚最大、限位净高最小时，间隙也不能小于这个值。','draft-high':'板厚最小、限位净高最大时，间隙也不能超过这个值。',
  'port-w':'需要穿过侧壁的插头外轮廓宽度，沿所选侧壁测量。请查实物或尺寸图。',
  'port-h':'需要穿过侧壁的插头外轮廓高度，沿 Z 方向测量。',
  'port-axis':'从 PCB 顶面量到插接轴心。向上为正，向下为负。',
  'port-gap':'扣除位置、板厚等偏差后，插头与窗口边缘仍须保留的距离。',
  'port-tol':'综合考虑装配和开孔误差。两个窗口可能相向偏移，隔墙检查会同时扣除两者的偏差。',
  'port-depth':'从壳体外表面向内量，插头仍能插到底的最大距离。',
  'port-face':'从所选 PCB 基准朝侧壁量到插口端面。',
  'port-shift':'接口轴心相对 PCB 基准沿侧壁的修正量。上下边向 +X 为正，左右边向 +Y 为正。',
  'port-web':'孔边与侧壁边界之间、同侧两个孔之间要求保留的最小材料宽度。',
  'port-seat':'从壳体内底面量到托住 PCB 的支撑面，整壳共用。',
  'port-wall':'从壳体内底面量到侧壁顶部，整壳共用。'
 };
 for(const [id,tip] of Object.entries(terms))field(id,tip,id.startsWith('port-')||id.startsWith('draft-'));
 const after=(id,title,content)=>$(id).after(make(title,content));
 after('selectionStatus','限位与复核范围',$('checkBasis'));
 after('conditionTitle','装配条件',$('hint'));
 after('drawingTitle','图示与操作',$('caption'));
 after('portBasis','开孔依据与公差',$('portOrigin'));
 after('webTitle','隔墙怎么算',$('webDetail'));
 after('changeShort','换板明细',$('changeNote'));
 after('pickPairDir','工程文件夹','选择含 .eprj3 索引和 pcb 子目录的工程根目录。多块板会单独选板，单独的索引不含 PCB 数据。');
 after('feetNote','四角支撑台','每处 2 × 2 mm，中心从各安装孔沿 X 方向向板内移动 3.5 mm。请核对底面器件和承力位置。');
 after('offsetValue','孔柱单边净距','孔径与柱径的差除以 2，再减去中心偏移。直柱负责定位，支撑面负责托板。');
 const project=make('当前图纸',$('meta'),'图纸信息');$('projectInfo').append(project);
 const activeName=document.createElement('span');activeName.id='activeName';$('projectInfo').prepend(activeName);
 function update(){
  close();const external=example.id==='import'&&example.twin==null;
  activeName.hidden=!external;activeName.textContent=external?(example.document?.title||example.boardFile):'';
  project.firstChild.nodeValue=external?'详情':'图纸信息';
  $('focusPanel').dataset.kind=reviewBlocked()&&!example.judged?'wait':selected.pass&&!reviewBlocked()?'pass':state.opts.reviewWindow?'wait':'risk';
  const flag=$('focusPanel').dataset.kind;
  text('focusKind',flag==='risk'?'需要处理':flag==='wait'?'等待确认':'当前方案');
  const conflict=selected.r.port?.pairs?.filter(o=>!o.ok).sort((a,b)=>b.shortfall-a.shortfall)[0];
  const status=reviewBlocked()?example.judged?'改版待复核':'等待新版 PCB':selected.pass?(example.review?'改版与装配均通过':countChecks()+'检查通过'):state.opts.reviewWindow?'核对接口尺寸':conflict&&conflict.shortfall?'隔墙还差 '+fmt(conflict.shortfall)+' mm':selected.r.port&&!selected.r.port.ok?'检查接口开孔':selected.r.xy.value<0?'板边重叠 '+fmt(-selected.r.xy.value,4)+' mm':!selected.r.wall.ok?'壁厚不足':!selected.r.seat.ok?'核对孔柱配合':!selected.r.rib.ok?'核对支撑位置':!selected.r.limit.ok?'检查限位间隙':'检查装配条件';
  text('focusTitle',status);
  if(selected.pass&&!reviewBlocked())text('advice',example.review?'已按原要求修改，仍需在 EDA 复查。':`已选「${selected.label}」${selected.r.port?'，请核对接口朝向。':'。'}`);
  else if(conflict&&conflict.shortfall&&!reviewBlocked()&&!state.opts.reviewWindow)text('advice',`${conflict.refs.join(' 与 ')} 的最坏隔墙 ${fmt(conflict.worst)} mm，要求至少 ${fmt(conflict.goal)} mm。`);
 }
 return {make,update,close};
})();
