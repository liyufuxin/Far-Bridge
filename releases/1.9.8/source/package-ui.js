'use strict';
const packageUI=(()=>{
 const box=$('packageCheck'),kind=$('packageKind'),result=$('packageResult');
 const specs={cap:[['x','圆心 X'],['y','圆心 Y'],['diameter','最大外径'],['reserve','顶部预留'],['lead','背面引脚'],['leadTol','引脚 ±']],
  port:[['windowX','开窗宽'],['windowY','开窗高'],['plugX','外廓宽'],['plugY','外廓高'],['offsetX','横向偏差'],['offsetY','纵向偏差'],['wall','壳壁厚度'],['face','口面高度'],['reach','可达深度'],['free','外部净空'],['needed','外部所需']]};
 const narrow=matchMedia('(max-width:900px)');
 function alignResults(){if(narrow.matches)box.append(result);else $('stackCompare').after(result)}
 narrow.addEventListener('change',alignResults);alignResults();
 const fields={},saved=new Map();let key='',target=null,detail=null,libraryRecord=null,repaint=null;
 const fmt=v=>String(+v.toFixed(4)),signed=v=>(v>0?'+':'')+fmt(v)+' mm';
 for(const [type,pairs] of Object.entries(specs))for(const [name,label] of pairs){
  const wrap=document.createElement('label'),input=document.createElement('input');fields[name]=input;
  wrap.textContent=label;input.type='number';input.step='0.001';input.placeholder='待补';input.dataset.spec=name;input.setAttribute('aria-label',label+'（毫米）');
  if(!['x','y'].includes(name))input.min='0';wrap.append(input);$(type+'Dims').append(wrap);
 }
 function clear(){saved.clear();key='';detail=target=null;box.open=false;result.replaceChildren();kind.value=''}
 function prepare(ctx,item,side){
  // A nominal capacitor diameter may seed the form, never the direction of a connector.
  const tag=item?side+'|'+item.id:'';
  if(key===tag&&target?.ctx.pcb===ctx.pcb)return;
  key=tag;target=null;detail=null;libraryRecord=null;box.open=false;box.hidden=!item||!!item.duplicate;kind.value='';
  const caption=$('modelSource');caption.hidden=true;caption.textContent='';
  if(box.hidden)return;
  const anchor=packageFit.locate(ctx.pcb,ctx.models,item.id,side),m=anchor?.model;
  const type=packageFit.style(item),memo=saved.get(key);
  target={ctx,side,item,anchor};
  const tags=[item.title||'',m?.simplified?'平面参考 '+fmt(m.w)+' × '+fmt(m.h)+' mm':'',item.nominal&&!item.height?'标称 H '+item.nominal+' mm，安装变换待核对':'',type==='port'?'请确认插拔方向，平盖间隙不含开窗。':''].filter(Boolean);
  caption.textContent=tags.join(' · ');caption.hidden=!tags.length;
  put('packageTitle',type==='port'?'检查立式接口开窗与插拔':type==='cap'?'检查圆柱电容与邻件':'电容或立式接口检查');
  kind.value=memo?.kind??(item.diameter&&type==='cap'&&item.heightSource!=='安装变换待核对'?'cap':'');box.open=!!memo?.open;
  const initial={diameter:item.diameter??'',...((anchor?.model)?{x:anchor.x.toFixed(3),y:anchor.y.toFixed(3)}:{})};
  for(const [n,field] of Object.entries(fields))field.value=memo?.values[n]??initial[n]??'';
  put('capHint',(m?'圆心预填模型中心，请按实物核对。':'请补充圆心坐标。')+(item.diameter?'外径预填型号标称 D 值，请核对最大值。':'')+(side==='top'?'顶部预留按手册，背面引脚含焊点。':'底装元件仅核对底壳一侧，另一面引脚另查。'));
 }
 // Compare the aperture in plan and the required seating depth in section.
 function drawPort(d){
  const {windowX:w,windowY:h,plugX:u,plugY:v,offsetX:dx,offsetY:dy,reach}=d.input;
  const showPlan=d.x!=null&&d.y!=null,showDepth=d.engagement!=null;
  if(!showPlan&&!showDepth)return;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 620 185');
  svg.setAttribute('role','img');svg.setAttribute('aria-label','开窗与穿窗外廓顶视对比、口面内凹与允许深度对比');
  const ink='#153348',blue='#136585',red='#ac3722',gray='#597582';
  const text=(x,y,t,c=ink,a='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'" font-size="14" fill="'+c+'">'+t+'</text>';
  const rect=(x,y,w,h,fill,stroke)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.6"/>';
  const path=(d,c)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="1.6" fill="none"/>';
  let g=path('M305 10v163','#cad7d9');
  if(showPlan){
   const scale=Math.min(238/Math.max(w,u+2*dx),95/Math.max(h,v+2*dy));
   const warn=d.x<=0||d.y<=0;
   g+=text(146,20,'开窗 '+fmt(w)+' × '+fmt(h)+' mm');
   g+=rect(146-w*scale/2,89-h*scale/2,w*scale,h*scale,'#ffffff',ink);
   g+=rect(146+(dx-u/2)*scale,89-(dy+v/2)*scale,u*scale,v*scale,warn?'#f6cfc5':'#cae4ed',warn?red:blue);
   g+=text(146,167,'穿窗外廓 '+fmt(u)+' × '+fmt(v)+' mm',warn?red:blue);
  }else g+=text(146,96,'请补开窗、外廓和中心偏差',gray);
  if(showDepth){
   const warn=d.engagement<=0,color=warn?red:blue;
   const span=Math.max(d.recess,reach,0)-Math.min(0,d.recess),scale=94/(span||1),zero=45-Math.min(d.recess,0)*scale;
   const face=zero+d.recess*scale,end=zero+reach*scale;
   g+=text(465,20,d.recess>=0?'口面内凹 '+fmt(d.recess)+' mm':'口面外凸 '+fmt(-d.recess)+' mm');
   g+=path('M334 '+zero+'H590',gray)+rect(405,zero,33,reach*scale,'#cce5ef',blue);
   g+=path('M391 '+end+'H454',blue)+path('M492 '+face+'H551',ink);
   g+=path('M462 '+end+'h18m-9 0V'+face+'m-9 0h18',color);
   g+=text(387,end+5,'可达',blue,'end')+text(555,face+5,'口面',ink,'start');
   g+=text(465,167,'插合深度余量 '+signed(d.engagement),color);
  }else g+=text(465,96,'请补壳体、口面和可达深度',gray);
  svg.innerHTML=g;result.append(svg);
 }
 function update(r,parts,tol,dimensions){
  detail=null;result.replaceChildren();if(!target||box.hidden)return;
  const {ctx,item,side}=target,type=kind.value;
  const values=Object.fromEntries(Object.entries(fields).map(([name,field])=>[name,field.value]));
  saved.set(key,{kind:type,open:box.open,values});
  $('capFields').hidden=type!=='cap';$('portFields').hidden=type!=='port';$('packageLibraryActions').hidden=!box.open||![('cap'),('port')].includes(type);
  fields.lead.parentElement.hidden=side!=='top';fields.leadTol.parentElement.hidden=side!=='top'||!tol;
  if(!box.open||!type)return;
  const row=(t,warn=false)=>{const line=document.createElement('p');line.dataset.warn=String(warn);line.textContent=t;result.append(line)};
  const display=d=>{
   const heading=document.createElement('strong');heading.textContent=item.id+(d.kind==='port'?' · 垂直插拔':' · 圆柱电容');result.append(heading);
   if(libraryApplied)row('尺寸库核对 · '+libraryRecord.manufacturer+' '+libraryRecord.partNumber+' · '+libraryRecord.checkedOn+' · 来源：'+libraryRecord.source);
   if(d.kind==='port'&&d.engagement<0){const alert=document.createElement('strong');alert.dataset.warn='true';alert.textContent='　插合深度不足 '+fmt(-d.engagement)+' mm';result.append(alert)}
   const grid=document.createElement('div');grid.className='specValues';result.append(grid);
   for(const [name,v] of packageFit.metrics(d)){
    const cell=document.createElement('div'),value=document.createElement('b');cell.dataset.warn=String(v!=null&&v<=0);
    value.textContent=v==null?'待补尺寸':signed(v);cell.append(name,value);grid.append(cell);
   }
  };
  const librarySourceText='尺寸库 · '+libraryRecord?.manufacturer+' '+libraryRecord?.partNumber+' · '+libraryRecord?.source;
  const libraryApplied=!!libraryRecord&&partSource.textContent.startsWith(librarySourceText);
  const base={ref:item.id,side,kind:type,unit:'mm',title:item.title||null,bodySource:r?.source.part||partSource.textContent||null,caseSource:dimensions.source,...(libraryApplied?{libraryRecord:{manufacturer:libraryRecord.manufacturer,partNumber:libraryRecord.partNumber,source:libraryRecord.source,checkedOn:libraryRecord.checkedOn}}:{})};
  try{
   if(type==='port'){
    const d=packageFit.port(values,r||dimensions);detail={...base,...d,source:'按所选垂直插拔方式和手填接口尺寸检查'};
    display(d);drawPort(d);
    if(d.shell!=null&&d.shell<0)row('壳面已穿过 PCB，请先核对内腔和支柱。',true);
    if(d.recess!=null&&d.engagement==null)row(d.recess>=0?'口面内凹 '+fmt(d.recess)+' mm':'口面外凸 '+fmt(-d.recess)+' mm');
    row('负值表示不足，零表示没有余量。深度以壳外表面为基准，按名义尺寸计算。圆角、锁止和弯曲路径另查。');
    if(d.missing.length||d.recess==null)row('数据未齐，暂不判断能否插入。');
   }else{
    if(!tol)values.leadTol='';if(side==='bottom')values.lead=values.leadTol='';
    const d=packageFit.cylinder(values,ctx.pcb,parts,item.id,r,side);
    const center=target.anchor?.model;
    const fromModel=center&&d.center[0]===+center.x.toFixed(3)&&d.center[1]===+center.y.toFixed(3);
    detail={...base,...d,centerSource:fromModel?'与预填模型中心相同，需核对':'手动输入',diameterSource:item.diameter===d.diameter?'与型号标称外径相同，需核对最大值':'手动输入',clearanceBasis:tol?'最不利间隙':'名义间隙'};
    display(detail);
    const hits=d.neighbors.filter(a=>a.gap<=0);if(hits.length)row('投影重叠或相切 '+hits.slice(0,6).map(a=>a.ref).join('、'),true);
    if(d.missing.length)row(d.missing.length+' 个邻件缺轮廓，未纳入投影。',true);
    if(tol)row('顶部与引脚按最不利间隙计算。');
    row('仅核对同面封装投影。板外缘与外壳侧壁需分别核对。');
   }
  }catch(e){const issue=type==='cap'&&['x','y','diameter'].some(k=>!values[k])?'请先填齐圆心和最大外径。':e.message;
   detail={...base,issue,draft:Object.fromEntries(specs[type].map(([k])=>[k,values[k]]))};row(issue,true)}
 }
 const coreTitle=value=>packageFit.cleanTitle?packageFit.cleanTitle(value):String(value||'').normalize('NFKC').trim();
 function libraryContext(){if(!target||!target.item.title)return null;const {item,side}=target,model=target.anchor?.model,kind=packageFit.style(item);if(!['cap','port'].includes(kind))return null;
  const dimensions={height:+$('stackBody').value||null,planWidth:model?.w??null,planHeight:model?.h??null};
  if(kind==='cap')Object.assign(dimensions,{diameter:+fields.diameter.value||null,topClearance:fields.reserve.value===''?null:+fields.reserve.value,backsideLead:side==='top'&&fields.lead.value!==''?+fields.lead.value:null});
  else Object.assign(dimensions,{faceHeight:fields.face.value===''?null:+fields.face.value,recommendedWindowW:fields.windowX.value===''?null:+fields.windowX.value,recommendedWindowH:fields.windowY.value===''?null:+fields.windowY.value});
  return {ref:item.id,modelTitle:item.title,kind,dimensions};
 }
 function applyLibrary(row,onHeight){
  if(!target||!row||coreTitle(row.modelTitle)!==coreTitle(target.item.title)||row.kind!==packageFit.style(target.item))return false;
  const d=row.dimensions;libraryRecord=row;let note='';
  if(row.kind==='cap'){kind.value='cap';for(const [k,v] of Object.entries({diameter:d.diameter,reserve:d.topClearance,lead:d.backsideLead}))if(v!=null)fields[k].value=String(v)}
  else if(row.orientation==='perpendicular'){kind.value='port';for(const [k,v] of Object.entries({face:d.faceHeight,windowX:d.recommendedWindowW,windowY:d.recommendedWindowH}))if(v!=null)fields[k].value=String(v)}
  else{kind.value='';note='已导入尺寸库中的元件高度。接口方向为 '+(row.orientation==='side'?'侧插':row.orientation==='angled'?'倾斜':'未知')+'，不会启用垂直插拔开窗检查。'}
  box.open=!!kind.value;const memo=saved.get(key)||{values:{},open:box.open};memo.values=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]));memo.kind=kind.value;memo.open=box.open;saved.set(key,memo);
  if(note){put('modelSource',note);$('modelSource').hidden=false}
  if(d.height!=null&&onHeight)onHeight(d.height,'尺寸库 · '+row.manufacturer+' '+row.partNumber+' · '+row.source);repaint?.();return true;
 }
 function init(refresh){repaint=refresh;kind.onchange=()=>{libraryRecord=null;refresh()};for(const field of Object.values(fields))field.oninput=()=>{libraryRecord=null;refresh()};box.ontoggle=refresh}
 return {init,prepare,update,clear,summary:()=>detail,libraryContext,applyLibrary};
})();
