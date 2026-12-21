'use strict';
const packageLibrary=(()=>{
 const core=fbPackageLibrary,key='far-bridge.component-library.v1',dialog=$('packageLibrary'),list=$('libraryList');
 const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let rows=[],ctx=null,hooks=null,selectedId=null,storageWritable=true;
 const now=()=>new Date().toISOString().slice(0,10);
 const makeId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 function message(value,warn=false){put('libraryMessage',value);$('libraryMessage').dataset.warn=String(warn)}
 function persist(){
  if(!storageWritable){put('libraryStorage','本地旧数据无法解析 · 本次记录只在当前会话暂存，请先导出备份');return false}
  try{localStorage.setItem(key,JSON.stringify(core.document(rows)));put('libraryStorage','本机浏览器中已保存');return true}
  catch{put('libraryStorage','当前会话暂存 · 关闭页面前请导出');return false}
 }
 function signature(r){return [r.modelTitle,r.manufacturer,r.partNumber,r.kind,r.checkedOn].map(core.cleanTitle).join('\u001f')}
 function load(){try{const raw=localStorage.getItem(key);if(raw)rows=core.parse(raw).entries}catch(e){rows=[];storageWritable=false;message('本地尺寸库无法读取。为保护原数据，本次记录只暂存在当前会话，请先导出备份。'+e.message,true)}}
 function matching(){const title=core.cleanTitle(ctx?.modelTitle);return title?rows.filter(r=>core.cleanTitle(r.modelTitle)===title):[]}
 function draw(){
  list.replaceChildren();const matches=matching(),compatible=matches.filter(r=>r.kind===ctx?.kind),selected=rows.find(r=>r.id===selectedId);
  put('libraryTitle',ctx?.ref?ctx.ref+' · '+(ctx.modelTitle||'未提供模型标题'):'本地元件尺寸库');
  put('libraryCount',rows.length+' 条已核对记录'+(matches.length?' · '+matches.length+' 条标题完全匹配':''));
  $('libraryEmpty').hidden=!!rows.length;
  $('libraryConfirm').disabled=!selected||!compatible.includes(selected);$('libraryConfirmText').textContent=selected?'我确认当前选中的是 '+selected.manufacturer+' · '+selected.partNumber+'，且与实物完全一致':'选择一个完整型号后再确认';
  if(ctx)ctx.confirmed=$('libraryConfirm').checked&&!!selected&&compatible.includes(selected);
  for(const row of rows){
   const exact=matches.some(m=>m.id===row.id),sameKind=row.kind===ctx?.kind,active=row.id===selectedId;
   const item=document.createElement('article');item.className='libraryRow';item.dataset.selected=String(active);
   const head=document.createElement('div'),title=document.createElement('strong'),tag=document.createElement('span'),meta=document.createElement('p'),source=document.createElement('p'),actions=document.createElement('div');
   title.textContent=row.manufacturer+' · '+row.partNumber;tag.textContent=row.kind==='cap'?'圆柱电容':row.orientation==='perpendicular'?'接口 · 垂直板面插拔':row.orientation==='side'?'接口 · 侧插':row.orientation==='angled'?'接口 · 倾斜':'接口 · 方向需核对';tag.className='libraryTag';head.append(title,tag);
   meta.textContent=row.modelTitle+(exact?' · 完整标题匹配':' · 当前板不匹配')+' · 核对 '+row.checkedOn;
   const d=row.dimensions,ds=[d.height!=null&&'装后高 '+d.height+' mm',d.diameter!=null&&'最大外径 '+d.diameter+' mm',d.planWidth!=null&&'平面参考 '+d.planWidth+' × '+d.planHeight+' mm',d.topClearance!=null&&'顶部预留 '+d.topClearance+' mm',d.backsideLead!=null&&'背面凸出 '+d.backsideLead+' mm',d.faceHeight!=null&&'接口端面高 '+d.faceHeight+' mm',d.recommendedWindowW!=null&&'建议开窗 '+d.recommendedWindowW+' × '+d.recommendedWindowH+' mm'].filter(Boolean);
   source.textContent=ds.join(' · ')+' · 来源 '+row.source;
   const choose=document.createElement('label'),radio=document.createElement('input');radio.type='radio';radio.name='libraryChoice';radio.checked=active;radio.disabled=!exact||!sameKind;radio.setAttribute('aria-label','选择 '+row.manufacturer+' '+row.partNumber);radio.onchange=()=>{selectedId=row.id;$('libraryConfirm').checked=false;if(ctx)ctx.confirmed=false;draw()};choose.append(radio,document.createTextNode('选择此型号'));
   const apply=document.createElement('button');apply.type='button';apply.textContent='应用到当前位号';apply.disabled=!exact||!sameKind||!active||!ctx?.confirmed;
   apply.title=!exact?'需与工程中的完整模型标题一致':!sameKind?'元件类型不匹配':!active?'先选择并确认此型号':'应用后仍需复核来源及装配测量基准';
   apply.onclick=()=>{if(!ctx?.confirmed||selectedId!==row.id||!exact||!sameKind||!hooks)return;if(!hooks.apply(row)){message('该记录不适用于当前元件，请重新检查类型和模型标题。',true);return}message('已把尺寸库数据填入 '+ctx.ref+'。请再次核对来源及装配测量基准。');dialog.close()};
   const del=document.createElement('button');del.type='button';del.textContent='删除';del.onclick=()=>{if(!confirm('从本机尺寸库删除「'+row.manufacturer+' '+row.partNumber+'」？'))return;rows=rows.filter(x=>x.id!==row.id);if(selectedId===row.id){selectedId=null;$('libraryConfirm').checked=false}persist();draw();message('已从本机尺寸库删除该记录。')};
   actions.className='libraryActions';actions.append(choose,apply,del);item.append(head,meta,source,actions);list.append(item);
  }
  $('libraryOrientationRow').hidden=ctx?.kind!=='port';
  $('librarySaveCurrent').disabled=!ctx?.kind||!ctx?.modelTitle;
 }
 function rounded(v){return v==null?null:typeof v==='number'?+(Math.round(v*1000)/1000).toFixed(3):v}
 function currentRecord(){
  if(!ctx||!hooks)throw Error('请先选择一个元件。');if(!ctx.modelTitle)throw Error('工程没有提供完整封装模型标题，不能建立可匹配记录。');
  if(!$('libraryVerified').checked)throw Error('请先确认型号、单位、尺寸基准和来源已核对。');
  const dimensions=Object.fromEntries(Object.entries(ctx.dimensions).map(([k,v])=>[k,rounded(v)]));
  return core.entry({id:makeId(),modelTitle:ctx.modelTitle,manufacturer:$('libraryManufacturer').value.trim(),partNumber:$('libraryPartNumber').value.trim(),source:$('librarySource').value.trim(),checkedOn:now(),kind:ctx.kind,orientation:ctx.kind==='port'?$('libraryOrientation').value:null,dimensions,verified:true});
 }
 function open(context){ctx=context||null;selectedId=null;$('libraryManufacturer').value='';$('libraryPartNumber').value='';$('librarySource').value='';$('libraryVerified').checked=false;$('libraryOrientation').value='unknown';$('librarySaveCurrent').disabled=!ctx?.kind||!ctx?.modelTitle;$('libraryConfirm').checked=false;draw();if(!dialog.open)dialog.showModal()}
 function init(api){hooks=api;load();
  $('libraryOpen').onclick=()=>open(null);$('packageLibraryOpen').onclick=()=>open(hooks.context());$('packageLibrarySave').onclick=()=>{open(hooks.context());$('libraryAdd').open=true};
  $('libraryConfirm').onchange=()=>{if(ctx)ctx.confirmed=$('libraryConfirm').checked;draw()};
  $('librarySaveCurrent').onclick=()=>{try{const row=currentRecord();if(rows.some(r=>signature(r)===signature(row)))throw Error('相同型号已有同日记录。请删除旧记录，或核对型号后再保存。');if(rows.length>=core.maxEntries)throw Error('本机尺寸库已满。');rows=[...rows,row];persist();$('libraryVerified').checked=false;draw();message('已保存为本机记录。来源：'+row.source)}catch(e){message(e.message,true)}};
  $('libraryExport').onclick=()=>{try{const blob=new Blob([JSON.stringify(core.document(rows),null,2)+'\n'],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Far-Bridge-元件尺寸库-'+now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);message('已导出 '+rows.length+' 条记录。请妥善保管文件。')}catch(e){message(e.message,true)}};
  $('libraryImport').onclick=()=>$('libraryFile').click();$('libraryFile').onchange=async e=>{
   const file=e.target.files?.[0];e.target.value='';if(!file)return;
   try{
    if(file.size>1_000_000)throw Error('文件超过 1 MB。');const parsed=core.parse(await file.text());let added=0,skipped=0;const signatures=new Set(rows.map(signature)),ids=new Set(rows.map(r=>r.id)),incoming=[];
    for(const original of parsed.entries){if(signatures.has(signature(original))){skipped++;continue}signatures.add(signature(original));let record=original;if(ids.has(record.id)){record={...record,id:makeId()};while(ids.has(record.id))record={...record,id:makeId()}}ids.add(record.id);incoming.push(record);added++}
    if(rows.length+incoming.length>core.maxEntries)throw Error('导入后会超过 500 条，本次没有导入任何记录。');
    rows=[...rows,...incoming];persist();draw();message('导入 '+added+' 条，跳过 '+skipped+' 条重复记录。');
   }catch(err){message(err.message,true)}
  };
  $('libraryClose').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{ctx=null;selectedId=null;$('libraryConfirm').checked=false});
 }
 return {init,open,count:()=>rows.length};
})();
packageLibrary.init({context:()=>bridgeAssembly.libraryContext(),apply:row=>bridgeAssembly.applyLibrary(row)});