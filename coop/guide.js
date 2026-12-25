'use strict';
// The tour is a view of the same checked objects and downloads as the workbench.
let step=-1,returnTo=null,rejectedWall;
const model=FBStructure.mount($('model'),()=>FBTrial.refresh(),syncPartsButton);
let pairProject=null;
const setImport=open=>{
 if(open)hideDraft();
 $('importer').hidden=!open;$('load').setAttribute('aria-expanded',open);
 if(!open)for(const id of ['pcbPick','casePick','pair'])$(id).value='';
 if(!open){pairProject=null;text('dirNote','');refreshPair()}
};
$('load').onclick=()=>{setImport($('importer').hidden);if(!$('importer').hidden)$('importer').scrollIntoView({block:'nearest'})};
$('closeImport').onclick=()=>setImport(false);
$('template').onclick=()=>save('ESP-straight.dxf',DATA.examples[0].src);
$('both').onclick=()=>$('pair').click();
$('pair').onchange=e=>{
 const files=[...e.target.files];e.target.value='';
 if(files.length===1&&/\.(epro2|epru|epcb2|kicad_pcb|eprj3)$/i.test(files[0].name))return draftFromSelection(files[0]);
 return importFiles(files);
};
const pickedBoard=()=>pairProject||$('pcbPick').files[0];
const pairFiles=()=>[pickedBoard(),$('casePick').files[0]].filter(Boolean);
const refreshPair=()=>{
 const board=pickedBoard(),other=$('casePick').files[0];
 $('switchDraft').hidden=!board||!!other;
 const complete=!!board&&!!other;
 $('startImport').hidden=!complete;
 $('startImport').disabled=!complete;
 text('startImport',/\.json$/i.test(other?.name||'')?'恢复改版任务':'检查已选文件');
 $('both').hidden=!!board||!!other;
};
$('switchDraft').onclick=$('newDraft').onclick=()=>draftFromSelection(pickedBoard());
$('casePick').onchange=refreshPair;
$('pcbPick').onchange=()=>{pairProject=null;text('dirNote','');refreshPair()};
$('pickPairDir').onclick=()=>$('pairDir').click();
$('pairDir').onchange=()=>{
 if(!$('pairDir').files.length)return;
 $('pcbPick').value='';pairProject=null;
 try{pairProject=projectFolder($('pairDir'));text('dirNote',`已选 ${pairProject.name} · ${pairProject.folder.length} 份板图。`)}catch(e){text('dirNote',e.message)}
 refreshPair();
};
$('startImport').onclick=()=>importFiles(pairFiles());
function expand(open){
 $('detailsArea').hidden=!open;$('more').setAttribute('aria-expanded',open);
 text('more',open?'收起复核结果':'查看完整复核结果');
}
$('more').onclick=()=>expand($('detailsArea').hidden);
function leaveGuide(){
 step=-1;$('guide').hidden=true;$('controls').hidden=false;$('more').hidden=true;expand(true);
}
function edit(){
 returnTo=null;leaveGuide();if(selected)select(selected);
 if(matchMedia('(max-width:870px)').matches)$('controls').scrollIntoView({block:'start'});
}
function snapshot(){
 return {example,state,extra,selected,view,partsVisible,layerFocus,layerXray,z:model.assumptions(state.s),modes:[...document.querySelectorAll('[data-mode]')].map(b=>b.getAttribute('aria-pressed')),coverage:$('coverage').textContent,task:$('task').value,raw:$('raw').value,meta:$('meta').textContent,source:$('source').textContent,sourceNote:$('sourceNote').textContent,verdict:$('verdict').textContent,trade:$('trade').textContent,hint:$('hint').textContent};
}
function startTour(){
 if(state)returnTo=snapshot();
 openBoard(DATA.examples.find(e=>e.id===example?.id&&!example.archive)||DATA.examples[0],true);
}
function restore(){
 if(!returnTo)return edit();
 const back=returnTo;returnTo=null;reset();leaveGuide();
 ({example,state,extra,view}=back);partsVisible=back.partsVisible??true;layerFocus=back.layerFocus??0;layerXray=!!back.layerXray;$('twinDemo').setAttribute('aria-pressed',example.twin!=null);draftTools();model.reset(back.z);text('coverage',back.coverage);
 for(const id of ['inset','net','minWall','ref'])$(id).value=state.opts[id];
 $('emptyRow').hidden=!FBSolve.topOnly(example.pcb);$('emptyOK').checked=!!state.opts.confirmTopOnly;
 for(const id of ['meta','source','sourceNote','verdict','trade','hint'])text(id,back[id]);
 $('issues').innerHTML=state.issues.map(t=>`<div>${esc(t)}</div>`).join('');
 $('task').value=back.task;$('raw').value=back.raw;$('supportOptions').open=!!state.opts.ref;
 $('results').hidden=false;$('history').hidden=!example.history.length;
 text('historicalTitle',`2.0 七家原答复算　·　当前通过 ${state.previous.filter(p=>p.pass).length} / ${example.history.length}`);
 buttons('board',(b,i)=>b.setAttribute('aria-pressed',DATA.examples[i].id===example.id&&!example.archive));
 buttons('mode',(b,i)=>{b.hidden=example.id==='import'&&i!=='0';b.setAttribute('aria-pressed',back.modes[i])});select(back.selected);
}
function showChoices(){
 if(!state||!selected)return;
 $('quick').hidden=step===0||step===3;
 const options=rows();
 if(!options.includes(selected))options.push(selected);
 $('quick').innerHTML=options.map(p=>{
  const {xy,seat,limit,rib}=p.r;
  let ok=xy.ok,value=`${xy.value<0?'重叠':'净距'} ${fmt(Math.abs(xy.value),4)} mm`;
  if((example.draft||p.r.port)&&view==='solid'){ok=p.pass;value=p.pass?(example.review?'局部装配通过':countChecks()+'通过'):p.reasons.length+' 项需处理'}else if(view==='section'&&sectionTab==='seat'){
   ok=seat.ok;value=state.s.fillet===0?(seat.items.length?`净距 ${fmt(Math.min(...seat.items.map(q=>q.radial??NaN)),4)} mm`:'未指定孔位'):`台肩下沉 ${fmt(p.proposal.relief)} mm`;
  }else if(view==='section'){
   ok=limit.ok;value=ok===null?'限位待核':ok?`${limit.groups.length} 组限位通过`:'限位超限';
  }else if(view==='rib'){
   ok=rib.ok;value=`支撑 ${fmt(p.area,2)} mm²`;
  }
  return `<button aria-pressed="${selected===p}" data-choice="${esc(p.id)}">${esc(p.label)}<small class="${ok?'pass':'fail'}">${value}</small></button>`;
 }).join('');
 $('quick').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{

  select(options[i]);$('quick').querySelectorAll('button')[i]?.focus({preventScroll:true});
 });
}
function refreshPanel(){
 const {baseline,opts,candidates,issues,points}=state,ok=candidates.filter(p=>p.pass),[area,gap]=ok;
 const active=step>=0;
 $('guide').hidden=!active;$('controls').hidden=active;$('more').hidden=!active;
 if(!active){
  expand(true);$('suggest').hidden=false;
  if(reviewBlocked()){
   text('advice',reviewSummary(reviewNow())+'。');text('suggest','查看改版要求');$('suggest').onclick=()=>$('reviewPanel').scrollIntoView({block:'start'});
  }else if(selected.r.port&&!selected.r.port.ok){
   text('advice',selected.r.port.issues[0]+'。请查看下方接口侧视图。');text('suggest','查看开孔位置');$('suggest').onclick=()=>{focusPort(FBPorts.items(selected.r.port).find(a=>!a.ok).ref);$('portResult').scrollIntoView({block:'center'})};
  }else if(example.change&&selected===baseline){
   text('advice',baseline.pass?'当前板图与所选底壳在设定条件下通过。请核对接口型号与方向。':'请复核当前底壳。'+(baseline.reasons[0]||'请核对装配条件。'));text('suggest','查看复核结果');$('suggest').onclick=()=>$('selection').scrollIntoView({block:'start'});
  }else if(example.draft&&(!points.length||!state.s.pins.length||!ok.length)){
   text('advice',!state.s.pins.length?'没有指定定位柱，当前只提供初稿参考。':!points.length?'请指定位号，生成支撑面后再检查。':issues[0]||baseline.reasons[0]||'请核对参数。');
   text('suggest','编辑初稿参数');$('suggest').onclick=()=>$('editDraft').click();
  }else if(!points.length){
   $('supportOptions').open=true;text('advice','没有找到按键支撑点。填写需支撑的顶面元件位号，至少要有两个顶层焊盘。');
   text('suggest','填写位号');$('suggest').onclick=()=>$('ref').focus();
  }else if(!ok.length){
   const straight=issues.some(t=>t.includes('直边'))&&opts.inset>0;
   text('advice',straight?`直边只剩 ${fmt(Math.min(...state.edge))} mm。先减小内壁内移量，单改圆角没有用。`:issues[0]||candidates[0]?.reasons[0]||baseline.reasons[0]||'请核对输入条件。');
   text('suggest','恢复图纸原值');$('suggest').onclick=()=>preset(0);
  }else if(selected===baseline&&!baseline.pass){
   text('advice',baseline.reasons[0]+'。选择通过的方案查看修改结果。');text('suggest','看修复方案');$('suggest').onclick=()=>select(area);
  }else{
   text('advice',selected.pass?`已选「${selected.label}」。${selected===baseline?'原图已通过'+countChecks()+'检查。':'可在下方保存图纸和报告。'}`:selected.reasons.join('。'));
   text('suggest',selected.pass?'查看结果与导出':'看通过的方案');$('suggest').onclick=()=>selected.pass?$('selection').scrollIntoView({block:'start'}):select(area);
  }
  return;
 }
 expand(!$('detailsArea').hidden);
 text('edit','自己调条件');text('skip',returnTo?'返回我的工程':'退出演示');text('stepCount',`新手演示　${step+1} / 4`);
 document.querySelectorAll('.progress i').forEach((v,i)=>v.classList.toggle('done',i<=step));
 $('prev').hidden=step===0;$('guideRead').hidden=step!==3;
 text('readStatus','');$('readStatus').className='';$('guideReport').hidden=true;
 const wall=example.id==='fan'?1.8:1.5;
 const say=(title,lead,value,desc,tip,action,bad=false)=>{
  text('guideTitle',title);text('lead',lead);text('tip',tip);text('next',action);
  $('measure').innerHTML=`<b class="${bad?'fail':'pass'}">${esc(value)}</b><span>${esc(desc)}</span>`;
 };
 if(step===0){
  say('这块板，能放进去吗？',`内壁向内移 ${fmt(opts.inset,2)} mm 后，板角碰到了底壳。`,
   `重叠 ${fmt(-baseline.r.xy.value,4)} mm`,`板边至少应留 ${fmt(baseline.r.xy.goal,2)} mm`,
   $('tip').textContent,'比较两种修法 →',true);
 }else if(step===1){
  const base=selected===baseline;
  say('多留间隙，还是多留支撑面？',`两种方案都通过了五项检查。点图下的方案，比较板边净距。`,
   base?'修改前':`净距 ${fmt(selected.r.xy.value,4)} mm`,`${selected.label} · 支撑面积 ${fmt(selected.area,2)} mm²`,
   `净距多 ${fmt(gap.r.xy.value-area.r.xy.value,4)} mm，支撑面少 ${fmt(area.area-gap.area,2)} mm²。`,
   `把壁厚下限提高到 ${fmt(wall,2)} mm →`,base);
 }else if(step===2){
  say('为什么只剩一个方案？',`壁厚要求 ≥ ${fmt(opts.minWall,2)} mm。「多留净距」最薄处只有 ${fmt(rejectedWall,4)} mm。`,
   `最薄 ${fmt(selected.r.wall.value,4)} mm`,selected===baseline?'修改前 · 板角仍有重叠':`多留支撑面 · 保留 ${fmt(area.percent,2)}%`,
   $('tip').textContent,'去导出通过的方案 →',selected===baseline);
 }else{
  say('把图纸交回去检查',`下载「${area.label}」的 DXF，再选回该文件核对尺寸和检查结果。`,
   '五项通过',`内圆角 R${fmt(area.proposal.radius,2)} · 直柱定位，四角托板`,
   '仅导出底壳参考层。壁厚要求和支撑位号随报告保存。','① 下载候选 DXF');
  text('guideRead','② 选回刚下载的 DXF');
 }
}
function finishRead(match,p){
 const ok=match&&p.pass;
 text('readStatus',ok?'复核完成。文件尺寸一致，五项检查再次通过。':`未匹配当前方案。${p.reasons.join('。')} 请选回刚下载的文件。`);
 $('readStatus').className=ok?'pass':'fail';
 if(ok){$('guideReport').hidden=false;text('guideTitle','文件复核通过');text('lead','可以换一块板试试，或导入自己的图纸。');text('edit','进入工作台')}
}
function go(n){
 if(!state||step<0)return;
 if(n===4){$('download').click();return}
 const recompute=(step<2)!==(n<2);step=n;view=n===2?'solid':n===3?'plan':'corner';
 text('edit','自己调条件');
 if(n===2)model.pose('split');
 if(recompute)preset(n===2?2:1);else select(n===0?state.baseline:state.candidates[n===1?1:0]);
 if($('workbench').getBoundingClientRect().top<0)$('workbench').scrollIntoView({block:'start'});
}
$('guideReport').onclick=()=>$('report').click();
$('guideRead').onclick=()=>$('readFile').click();$('next').onclick=()=>go(step+1);$('prev').onclick=()=>go(step-1);
$('skip').onclick=restore;$('edit').onclick=edit;$('tour').onclick=startTour;
buttons('board',(b,i)=>b.onclick=()=>openBoard(DATA.examples[i],step>=0));
buttons('mode',(b,i)=>b.onclick=()=>preset(+i));buttons('view',(b,k)=>b.onclick=()=>{view=k;plot()});
for(const id of ['inset','net','minWall','ref','emptyOK'])$(id).oninput=()=>{if(!example)return;buttons('mode',b=>b.setAttribute('aria-pressed',false));compute()};
text('version',DATA.cfg.version+' 离线试用');document.title+=' '+DATA.cfg.version;startTour();
