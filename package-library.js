'use strict';
const fbPackageLibrary=(()=>{
 const schema='far-bridge-component-library',version=1,maxEntries=500;
 const common=['height','planWidth','planHeight'];
 const allowed={cap:[...common,'diameter','topClearance','backsideLead'],port:[...common,'faceHeight','recommendedWindowW','recommendedWindowH']};
 const topKeys=new Set(['id','modelTitle','manufacturer','partNumber','source','checkedOn','kind','orientation','dimensions','verified']);
 const text=(v,max,label,required=true)=>{
  if(typeof v!=='string'||v.length>max||/[\u0000-\u001f\u007f]/.test(v)||required&&!v.trim())throw Error(label+'格式不正确。');
  return v.trim();
 };
 const dimension=(v,key)=>{
  if(v==null)return null;
  if(typeof v==='string'&&!/^\d+(?:\.\d{1,3})?$/.test(v.trim()))throw Error(key+'尺寸无效，单位 mm，最多三位小数。');
  const n=typeof v==='string'?Number(v):v;
  const zero=['topClearance','backsideLead'].includes(key);
  if(!Number.isFinite(n)||n<0||(!zero&&n===0)||n>100000||Math.abs(Math.round(n*1000)-n*1000)>1e-7)throw Error(key+'尺寸无效，单位 mm，最多三位小数。');
  return +(Math.round(n*1000)/1000).toFixed(3);
 };
 function entry(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('尺寸库记录必须是对象。');
  for(const key of Object.keys(raw))if(!topKeys.has(key))throw Error('尺寸库记录包含不支持的字段 '+key+'。');
  if(!['cap','port'].includes(raw.kind))throw Error('元件类型无效。');
  const modelTitle=text(raw.modelTitle,160,'封装模型标题'),manufacturer=text(raw.manufacturer,120,'制造商'),partNumber=text(raw.partNumber,120,'制造商型号'),source=text(raw.source,500,'数据来源'),checkedOn=text(raw.checkedOn,10,'核对日期');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(checkedOn)||!Number.isFinite(Date.parse(checkedOn+'T00:00:00Z'))||new Date(checkedOn+'T00:00:00Z').toISOString().slice(0,10)!==checkedOn)throw Error('核对日期应为 YYYY-MM-DD。');
  const orientation=raw.kind==='port'?raw.orientation:null;
  if(raw.kind==='port'&&!['perpendicular','side','angled','unknown'].includes(orientation))throw Error('接口方向无效。');
  if(raw.kind==='cap'&&raw.orientation!=null)throw Error('电容记录不应包含接口方向。');
  if(raw.verified!==true)throw Error('尺寸库只接受已人工核对的记录。');
  if(!raw.dimensions||typeof raw.dimensions!=='object'||Array.isArray(raw.dimensions))throw Error('缺少尺寸数据。');
  for(const key of Object.keys(raw.dimensions))if(!allowed[raw.kind].includes(key))throw Error('该类型不支持保存 '+key+'，外壳、插头与线缆尺寸应按具体装配填写。');
  const dimensions={};for(const key of allowed[raw.kind])dimensions[key]=dimension(raw.dimensions[key],key);
  if((dimensions.planWidth==null)!==(dimensions.planHeight==null))throw Error('平面参考尺寸需要同时填写宽和高。');
  if(dimensions.height==null)throw Error('需要已核对的装后高度。');
  if(raw.kind==='cap'&&dimensions.diameter==null)throw Error('需要已核对的最大外径。');
  if(raw.kind==='port'&&dimensions.faceHeight==null)throw Error('需要已核对的接口端面高度。');
  return {id:text(raw.id,80,'记录编号'),modelTitle,manufacturer,partNumber,source,checkedOn,kind:raw.kind,orientation,dimensions,verified:true};
 }
 function document(entries){
  if(!Array.isArray(entries)||entries.length>maxEntries)throw Error('尺寸库最多包含 '+maxEntries+' 条记录。');
  const rows=entries.map(entry),seen=new Set();
  for(const row of rows){if(seen.has(row.id))throw Error('尺寸库存在重复记录编号。');seen.add(row.id)}
  return {schema,version,unit:'mm',entries:rows};
 }
 function parse(value){
  if(typeof value!=='string'||value.length>1_000_000)throw Error('尺寸库文件为空或超过 1 MB。');
  let data;try{data=JSON.parse(value)}catch{throw Error('尺寸库不是有效 JSON。')}
  if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>!['schema','version','unit','entries'].includes(k))||data.schema!==schema||data.version!==version||data.unit!=='mm')throw Error('尺寸库格式或版本不受支持。');
  return document(data.entries);
 }
 const cleanTitle=value=>typeof value==='string'?value.normalize('NFKC').trim():'';
 return {schema,version,maxEntries,entry,document,parse,cleanTitle};
})();
if(typeof module!=='undefined')module.exports=fbPackageLibrary;