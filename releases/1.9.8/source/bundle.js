'use strict';
// Select only explicitly supported board documents. Never write files to disk.
const fbBundle=(()=>{
 const LIMIT=16*1024*1024,STREAM=64*1024*1024,board=/\.(?:epcb2|kicad_pcb|epru)$/i,allowed=/\.(?:epcb2|kicad_pcb|epru|dxf|json)$/i;
 const limit=path=>/\.epru$/i.test(path)?STREAM:LIMIT;
 const ensure=(ok,msg='工程压缩包不完整，请重新导出或直接选择 PCB 源文件。')=>{if(!ok)throw Error(msg)};
 const decode=(bytes,charset='utf-8')=>new TextDecoder(charset,{fatal:true}).decode(bytes);
 const crcTable=Array.from({length:256},(_,i)=>{for(let n=0;n<8;n++)i=(i&1)?0xedb88320^(i>>>1):i>>>1;return i>>>0});
 function crc(bytes){let k=-1;for(const b of bytes)k=(k>>>8)^crcTable[(k^b)&255];return (k^-1)>>>0}
 async function unpack(bytes,zip){
  ensure(!zip.locked,'所选板图已加密。请在原软件中导出可读 PCB 文本，或改选其他板图。');
  ensure(zip.size<=limit(zip.path),'板图上限 16 MB，嘉立创工程文档上限 64 MB。');
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),start=zip.offset;
  ensure(start+30<=bytes.length&&d.getUint32(start,true)===0x04034b50&&d.getUint16(start+8,true)===zip.method&&!(d.getUint16(start+6,true)&1));
  const pos=start+30+d.getUint16(start+26,true)+d.getUint16(start+28,true);ensure(pos+zip.length<=bytes.length);
  let data=bytes.subarray(pos,pos+zip.length);
  if(zip.method===8){
   ensure(typeof DecompressionStream!=='undefined','浏览器缺少解压功能，请使用新版 Chrome 或 Edge，或先解压。');
   const rd=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),out=new Uint8Array(zip.size);let used=0;
   for(;;){const {done,value}=await rd.read();if(done)break;if(used+value.length>out.length){await rd.cancel();throw Error('板图大小与目录不一致。')}out.set(value,used);used+=value.length}
   ensure(used===out.length);data=out;
  }else ensure(zip.method===0,'仅支持普通 ZIP 存储或 Deflate 压缩。请先解压。');
  ensure(data.length===zip.size&&crc(data)===zip.crc,'所选板图校验失败，请重新导出。');return data;
 }
 function catalog(bytes){
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),u=i=>d.getUint32(i,true),v=i=>d.getUint16(i,true);
  let e=bytes.length-22;while(e>=0&&e>=bytes.length-65557&&!(u(e)===0x06054b50&&e+22+v(e+20)===bytes.length))e--;
  ensure(e>=0&&e>=bytes.length-65557,'没有找到可读的 ZIP 目录。请解压后选择 .epcb2，或在嘉立创导出文件夹工程。');
  ensure(!v(e+4)&&!v(e+6)&&v(e+8)===v(e+10)&&v(e+10)<=4096,'暂不支持分卷、ZIP64 或超过 4096 项的工程。');
  const files=[];let i=u(e+16);ensure(i+u(e+12)<=e);
  for(let n=0;n<v(e+10);n++){
   ensure(i+46<=e&&u(i)===0x02014b50);const len=v(i+28),flags=v(i+8),end=i+46+len+v(i+30)+v(i+32);ensure(end<=e&&len<=4096);
   const raw=bytes.subarray(i+46,i+46+len);let path;try{path=decode(raw)}catch{path=decode(raw,'gb18030')}
   const entry={path:path.replaceAll('\\','/'),locked:!!(flags&1),method:v(i+10),size:u(i+24),length:u(i+20),offset:u(i+42),crc:u(i+16)};
   entry.bytes=()=>unpack(bytes,entry);files.push(entry);i=end;
  }return files;
 }
 function choose(list){
  if(list.length===1)return Promise.resolve(list[0]);
  const dialog=document.getElementById('fbChoose'),select=document.getElementById('fbPickBoard');
  select.replaceChildren(...list.map((o,i)=>new Option((o.locked?'已加密 · ':'')+o.path,String(i))));dialog.returnValue='';
  return new Promise(resolve=>{dialog.addEventListener('close',()=>resolve(dialog.returnValue==='ok'?list[select.selectedIndex]:null),{once:true});dialog.showModal()});
 }
 async function project(bytes,entry,packageName,notes){
  const pro=typeof module==='undefined'?fbProProject:require('./pro-project');
  let stream;try{stream=decode(bytes)}catch{throw Error('工程文档不是可读的 UTF-8 文本。请从嘉立创另存为未加密的 V3 工程。')}
  const docs=pro.index(stream),item=await choose(docs.boards);ensure(item,'已取消选板。');
  const {source,...placement}=docs.select(item),file=new File([source],item.title+'.epcb2');
  ensure(file.size<=LIMIT,'所选 PCB 超过 16 MB。');
  return {file,entry,packageName,placement,notes:['从 '+(packageName||entry)+' 读取第 '+item.number+' 块板「'+item.title+'」。',...placement.notes,...notes]};
 }
 async function resolve(f){
  if(!f.folder&&/\.epru$/i.test(f.name)){
   ensure(f.size>0&&f.size<=STREAM,'工程文档为空或超过 64 MB。');
   return project(new Uint8Array(await f.arrayBuffer()),f.name,null,[]);
  }
  if(/\.eprj3$/i.test(f.name)&&!f.folder)throw Error('.eprj3 是目录索引。请点「打开工程文件夹」，或选择工程 pcb 目录中的 .epcb2。');
  if(!f.folder&&!/\.(zip|epro|epro2)$/i.test(f.name))return {file:f,notes:[]};
  ensure(f.folder||f.size<=96*1024*1024,'压缩包超过 96 MB，请先解压。');
  const candidates=f.folder?f.folder.map(o=>({path:o.webkitRelativePath||o.name,bytes:async()=>new Uint8Array(await o.arrayBuffer()),size:o.size})):catalog(new Uint8Array(await f.arrayBuffer()));
  const files=candidates.filter(o=>allowed.test(o.path)&&!/(^|\/)(?:__MACOSX|\.|\.\.|\._[^/]*)(\/|$)|[\x00-\x1f]/i.test(o.path)&&!/(^|\/)project2?\.json$/i.test(o.path));
  const pcbs=files.filter(o=>board.test(o.path)),items=pcbs.length?pcbs:files;
  ensure(items.length,'工程中没有可读板图。请在嘉立创打开 PCB，经「文件 → 另存为 → 工程另存为(本地)」保存为未加密的 epro2（V3 格式）。');
  ensure(items.length<=200,'工程中候选图纸太多，请单独选择文件。');
  const selected=await choose(items);ensure(selected,'已取消选板。');ensure(selected.size>0&&selected.size<=limit(selected.path),'文件为空或过大。板图上限 16 MB，工程文档上限 64 MB。');
  const notes=candidates.some(o=>o.locked)?['包中有加密条目，未解析。']:[];
  if(/\.epru$/i.test(selected.path))return project(await selected.bytes(),selected.path,f.name,notes);
  const file=new File([await selected.bytes()],selected.path.split('/').at(-1));
  return {file,packageName:f.name,entry:selected.path,notes:[`从 ${f.name} 读取 ${selected.path}。`].concat(notes)};
 }
 return {resolve,catalog};
})();
if(typeof module!=='undefined')module.exports=fbBundle;
