'use strict';
// Leave the last checked project untouched until the user confirms a new draft.
let draftBoard,draftTicket=0;
const spec=FBDraft.spec;
for(const [i,[key,[name,,min]]] of Object.entries(spec).entries()){
 const label=document.createElement('label'),input=document.createElement('input');
 label.className='field';label.textContent=name;input.type='number';input.min=min;input.max=100;input.step='any';input.required=true;input.id='draft-'+key;
 label.append(input);$(i<4?'draftSimple':'draftMore').append(label);
}
function draftOptions(){
 const params=Object.fromEntries(Object.keys(spec).map(k=>[k,$('draft-'+k).valueAsNumber]));
 return {...params,bearings:$('draftFeet').checked,ref:$('draftRef').value.trim(),pinIndices:[...$('draftHoles').querySelectorAll(':checked')].map(el=>+el.value)};
}
function thermalOptions(){
 return {refs:$('thermalRefs').value.trim(),cavityHeight:$('thermalCavity').valueAsNumber,requireContact:$('thermalContact').checked};
}
function thermalText(status){return ({ready:'前置筛查完成',pending:'有项目待核','needs-review':'发现结构风险',idle:'请输入热源位号',unavailable:'当前板图缺少可用元件信息'}[status]||'前置筛查');}
function renderThermalReview(review,target='thermalResult'){
 const node=$(target);if(!node)return;
 if(!review){node.hidden=true;node.replaceChildren();return}
 node.hidden=false;
 const rows=review.rows||[];
 node.innerHTML=`<div class="thermalSummary ${esc(review.status)}"><b>${esc(thermalText(review.status))}</b><span>${review.configured?`已检查 ${rows.length} 个位号`:'尚未配置'}</span></div>`+
  (rows.length?`<div class="thermalRows">${rows.map(row=>`<div class="thermalRow"><b>${esc(row.ref)}</b><span>${esc(row.title||row.kind||'元件')}</span><span>高度 ${row.height==null?'待核':fmt(row.height,3)+' mm'}</span><span>顶部余量 ${row.clearance==null?'待核':fmt(row.clearance,3)+' mm'}</span><span>${row.contact===true?'有接触候选':row.contact===false?'未发现接触候选':row.contact===null?'未检查':'—'}</span><small>${esc(row.message||'')}</small></div>`).join('')}</div>`:'')+
  `<ul class="thermalNotes">${(review.notes||[]).map(note=>`<li>${esc(note)}</li>`).join('')}</ul>`;
}
function runThermalReview(){
 if(!draftBoard){renderThermalReview(null);return null}
 let supportBoxes=[];
 try{const o=draftOptions(),ribs=FBDraft.generate(draftBoard.pcb,o).draft.ribs;supportBoxes=ribs.map(([l,r,b,t])=>[l-o.clearance,r-o.clearance,b-o.clearance,t-o.clearance])}catch{}
 const review=FBThermal.review(draftBoard.pcb,{...thermalOptions(),supportBoxes,boardBounds:contour.bounds(draftBoard.pcb.outline)});
 draftBoard.thermalReview={options:thermalOptions(),review};renderThermalReview(review);return review;
}
function previewDraft(){
 if(!draftBoard)return;
 const {width,height,keys}=draftBoard.desc,{clearance:c,wall,fit,pinIndices,ref}=draftOptions();
 const pair=d=>`${fmt(width+2*d)} × ${fmt(height+2*d)} mm`;
 const sizes=pinIndices.map(i=>{const h=draftBoard.desc.holes[i];return h.r>fit?`${h.id} 柱 Ø${fbCaseCAD.round(2*(h.r-fit))}`:'柱径无效'});
 text('draftPreview',`内腔 ${pair(c)}　·　外形 ${pair(c+wall)}　·　${sizes.join('，')||'未放定位柱，孔柱配合待核'}`);
 text('pinAdvice',pinIndices.length===1?'单根圆柱不能单独防转。请确认还有其他防转和紧固结构。':pinIndices.length?'多柱配合还需核对孔距公差及装配余量。':'未放定位柱，当前只提供初稿参考。');
 text('draftSupport',keys.length?`自动支撑 ${keys.join('、')}。请确认受力位置。`:ref?'请确认该元件确实需要底部支撑。':'未找到顶面 SW 按键。请指定位号，否则只能预览初稿。');
}
function hideDraft(){draftTicket++;$('draftPane').hidden=true;$('draftFile').value='';draftBoard=null}
function populateDraft(e,saved,thermalSaved){
 const desc=FBDraft.describe(e.pcb),o=saved||{...FBDraft.defaults(e.pcb),ref:e.ref||''};
 draftBoard={...e,desc};
 $('feetLabel').hidden=desc.holes.length!==4;
 $('draftFeet').checked=saved?o.bearings:!!e.pads;$('moreDraft').open=false;$('draftParams').hidden=false;text('draftError','');
 const {width,height,holes,refs}=desc;
 const member=e.document?.title||e.document?.entry;
 text('draftStatus',`${e.boardFile}${member&&member!==e.boardFile?' · '+member:''}　·　板框 ${width} × ${height} mm　·　${e.pcb.thickness?'板厚 '+e.pcb.thickness+' mm':'板厚未知，限位待核'}　·　${holes.length} 个安装孔${e.portOverride?' · 保留现有开孔坐标并重新检查':''}`);
 for(const k of Object.keys(spec))$('draft-'+k).value=o[k];
 $('draftRef').value=o.ref;$('draftRefs').replaceChildren(...refs.map(ref=>new Option(ref,ref)));
 const thermal=thermalSaved||e.draft?.thermalReview?.options||{};
 $('thermalRefs').value=thermal.refs||'';$('thermalCavity').value=Number.isFinite(thermal.cavityHeight)?thermal.cavityHeight:'';$('thermalContact').checked=thermal.requireContact===true;
 renderThermalReview(e.draft?.thermalReview?.review||null);
 $('draftHoles').replaceChildren();
 for(const {id,index,x,y,r} of holes){
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=index;input.checked=o.pinIndices.includes(index);
  label.append(input,`${id}　Ø${fbCaseCAD.round(2*r)}　(${fmt(x,2)}, ${fmt(y,2)})`);$('draftHoles').append(label);
 }
 if(!holes.length)text('draftHoles','未识别圆形安装孔，保留无柱初稿。');
 previewDraft();
}
function startDraft(e){
 setImport(false);hideDraft();$('draftPane').hidden=false;$('draftParams').hidden=true;text('draftError','');text('draftStatus','支持 .epro2、.epru、.epcb2 和 .kicad_pcb。使用 .eprj3 时请选择整个工程文件夹。仅在本机读取。');
 if(e)populateDraft(e,e.draft?.parameters,e.draft?.thermalReview?.options);
 $('draftPane').scrollIntoView({block:'start'});
}
// Capture the File or folder before startDraft clears the import controls.
function draftFromSelection(board){
 startDraft();
 if(board)return loadDraftFile(board);
}
$('editDraft').onclick=()=>{if(example?.draft)startDraft(example)};$('closeDraft').onclick=hideDraft;
$('draftParams').oninput=()=>{text('draftError','');previewDraft()};
$('thermalRun').onclick=runThermalReview;
for(const id of ['thermalRefs','thermalCavity','thermalContact'])$(id).onchange=()=>{if(draftBoard)runThermalReview()};
buttons('seed',(b,i)=>b.onclick=()=>{draftTicket++;$('draftFile').value='';populateDraft(DATA.examples[i])});
$('pickDraftDir').onclick=()=>$('draftDir').click();
$('draftFile').onchange=() => loadDraftFile($('draftFile').files[0]);
$('draftDir').onchange=()=>{
 if(!$('draftDir').files.length)return;
 $('draftFile').value='';
 try{loadDraftFile(projectFolder($('draftDir')))}catch(e){draftTicket++;draftBoard=null;$('draftParams').hidden=true;text('draftStatus','请重新选择工程。');text('draftError',e.message)}
};
async function loadDraftFile(f){
 if(!f)return;
 const stamp=++draftTicket;draftBoard=null;$('draftParams').hidden=true;text('draftError','');text('draftStatus','正在读板图…');
 try{
  const e=await readPCB(f);if(stamp!==draftTicket)return;
  const match=DATA.examples.find(a=>a.hash===e.hash);populateDraft({...e,pads:match?.pads,ref:match?.ref||''});
 }catch(err){if(stamp===draftTicket){text('draftError',err.message);text('draftStatus','请重新选择 PCB。');$('draftFile').value=''}}
};
$('makeDraft').onclick=()=>{
 if(!draftBoard)return;
 try{
  const o=draftOptions(),thermal=thermalOptions(),{pcb,hash,boardFile,document:doc}=draftBoard,{src,draft}=FBDraft.generate(pcb,o,thermal);
  openBoard({id:'import',label:'本机生成初稿',...(draftBoard.portOverride?{portOverride:draftBoard.portOverride,activeRef:draftBoard.activeRef,reviewWindow:draftBoard.reviewWindow}:{}),shellFile:'底壳初稿.dxf',boardFile,document:doc,hash,pcb,src,draft,pads:draft.pads,ref:o.ref,history:[]});
  $('toolbar').scrollIntoView({block:'start'});
 }catch(err){$('moreDraft').open=true;text('draftError',err.message)}
};
buttons('archive',(b,i)=>b.onclick=()=>{
 const e=DATA.examples[i];openBoard({...e,...DATA.archive[i],pads:undefined,archive:true,label:e.label+' · 台肩特例'});
 preset(0);view='section';
});
function draftTools(){
 const draft=!!example?.draft;
 $('editDraft').hidden=!draft;$('supportOptions').hidden=draft;
 text('orig',draft?'另存当前初稿 DXF':'导出条件图');
}
