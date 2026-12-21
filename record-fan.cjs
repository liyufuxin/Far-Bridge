'use strict';
// Each recording gets a new folder, PCB UUID and board UUID. No edits to the reference board.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),master=path.join(root,'FB-02C-Fan'),base=path.join(root,'FB-02C-Takes');
const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'');
const write=(p,x)=>fs.writeFileSync(p,typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x,null,2)+'\n',{flag:'wx'});
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const eid=()=>crypto.randomBytes(8).toString('hex');
const which=process.argv[2],live=which==='--draw';
assert(['--prepare','--rehearse','--draw'].includes(which),'Use --prepare, --rehearse, or --draw take-xxxxxx.');
const cli='lceda-pro.exe';
function run(...args){
 const result=cp.spawnSync(cli,args,{windowsHide:true,encoding:'utf8',maxBuffer:16*1024*1024,timeout:100000});
 if(result.error)throw result.error;
 let msg;try{msg=JSON.parse(result.stdout.trim())}catch{throw Error(result.stderr||'嘉立创 EDA 未返回检查结果')}
 if(!msg.ok||result.status!==0)throw Error(msg.error?.message||result.stderr||'EDA 执行失败');return msg.value;
}
const delay=n=>new Promise(resolve=>setTimeout(resolve,n));
const dataFile='FB-02C Fan.eprj3',relativeBoard='pcb/PCB1.epcb2';
const baseline=hash(path.join(master,relativeBoard));
function create(){
 fs.mkdirSync(base,{recursive:true});
 const dir=fs.mkdtempSync(path.join(base,which==='--rehearse'?'test-':'take-'));
 const name=path.basename(dir),display='FB-02C '+name;
 const meta=JSON.parse(read(path.join(master,dataFile))),map=new Map();
 for(const k of ['boards','schematics','sheets','pcbs','panels'])for(const id of Object.keys(meta.profile[k]))map.set(id,eid());
 const replaceIds=s=>{for(const [a,b] of map)s=s.replaceAll(a,b);return s};
 const id=map.get(Object.keys(meta.profile.pcbs)[0]),sheet=Object.keys(meta.profile.sheets)[0];
 meta.name=display;meta.default_sheet=sheet;meta.config.defaultSheet=sheet;
 meta.content='Far Bridge | FB-02C | isolated recording project';
 for(const rel of [relativeBoard,'sch/Schematic1/Schematic1.ecfg','sch/Schematic1/P1.esch2','panel/Panel1.epan2']){
  let content=read(path.join(master,rel));
  if(rel===relativeBoard){
   const settings=new Set(['DOCHEAD','META','PRIMITIVE','CANVAS','LAYER','LAYER_PHYS','ACTIVE_LAYER','RULE_TEMPLATE','RULE','SILK_OPTS','D3_ATTRIBUTE','PREFERENCE','PANELIZE']);
   content=content.split(/\r?\n/).filter(line=>{if(!line)return false;const item=JSON.parse(line.split('||')[0]);return settings.has(item.type)||item.type==='NET'&&JSON.parse(item.id)[1]===''}).join('\n')+'\n';
  }
  fs.mkdirSync(path.dirname(path.join(dir,rel)),{recursive:true});write(path.join(dir,rel),replaceIds(content));
 }
 write(path.join(dir,display+'.eprj3'),replaceIds(JSON.stringify(meta,null,2)));
 const board=path.join(dir,relativeBoard);
 write(path.join(dir,'take.json'),{name,id,blank:hash(board),master:baseline,script:hash(path.join(__dirname,'fan.eda.js'))});
 return name;
}
const name=live?process.argv[3]:create();assert(/^(take|test)-[a-zA-Z0-9]{6}$/.test(name));if(live)assert(name.startsWith('take-'));
const dir=path.join(base,name),project=path.join(dir,'FB-02C '+name+'.eprj3'),board=path.join(dir,relativeBoard);
const stamp=JSON.parse(read(path.join(dir,'take.json'))),id=stamp.id;
assert.equal(stamp.name,name);assert(/^[a-f0-9]{16}$/.test(id));assert.equal(stamp.master,baseline);assert.equal(stamp.script,hash(path.join(__dirname,'fan.eda.js')));
assert.equal(hash(board),stamp.blank,'录制副本已经有变化，请新建下一条。');assert.notEqual(id,'159bbd420a055501');
assert.equal(Object.keys(JSON.parse(read(project)).profile.pcbs)[0],id);
function validate(){const v=run('format','validate','--file',board.replaceAll('\\','/'));assert(v.ok&&!v.summary.error&&v.docs.length===1&&v.docs[0].uuid===id);return v.summary}
const blankCheck=validate();console.log('本次专用工程',name,'· 空板格式已核对');
if(which==='--prepare'){console.log(project);process.exit(0)}
const evidence=path.join(dir,'evidence');
let session,tab,owns=false;
const args=JSON.stringify({pcb:id});
const invoke=code=>run('invoke','--session',session,'--code',code,'--args',args);
const guard=`const active=await eda.dmt_Pcb.getCurrentPcbInfo();if(active?.uuid!==__CLI__.args.pcb)throw Error('不是本次录制的板图，已停止');\n`;
const counts=`const summary={};for(const [key,api] of Object.entries({pads:eda.pcb_PrimitivePad,lines:eda.pcb_PrimitiveLine,vias:eda.pcb_PrimitiveVia,paths:eda.pcb_PrimitivePolyline,labels:eda.pcb_PrimitiveString,components:eda.pcb_PrimitiveComponent})){summary[key]=(await api.getAll()).length}`;
const stage=read(path.join(__dirname,'fan.eda.js')).split(/\r?\n/);
const first=stage.findIndex(s=>s.startsWith('const layout='));assert(first>0&&stage[first+8]?.startsWith('await eda.pcb_Document.zoomToBoardOutline'));
const defs=stage.slice(4,first+1).join('\n');
const phases=[['板框与安装孔',1,2],['贴片焊盘',3,3],['过孔与双层走线',4,5],['丝印与保存',6,8]];
const size=[0,4,57,57,57];
const verified=[],started=Date.now();
async function open(){
 if(live){const all=run('session','list');const exact=all.filter(o=>o.status!=='closed'&&!o.headless&&o.path&&path.resolve(o.path).toLowerCase()===project.toLowerCase());assert.equal(exact.length,1,'请先在嘉立创 EDA 中打开本次空白工程。');session=exact[0].sessionId}
 else{const o=run('open','--path',project.replaceAll('\\','/'),'--headless','true');session=o.sessionId;owns=true;await delay(1800)}
 assert(session);
 const result=invoke(`await eda.dmt_Project.waitForReady();const tab=await eda.dmt_EditorControl.openDocument(__CLI__.args.pcb);if(!tab||!await eda.dmt_EditorControl.waitForDocumentReady(tab))throw Error('画布未就绪');${guard}${counts};return {tab,summary}`);
 tab=result.tab;return result.summary;
}
function close(){if(owns&&session){const closed=run('session','close','--session',session,'--destroy','true');assert.equal(closed.status,'closed');owns=false;session=null}}
async function capture(index){
 if(live)return;
 await delay(420);
 const code=guard+`const img=await eda.dmt_EditorControl.getCurrentRenderedAreaImage(${JSON.stringify(tab)});if(!img)throw Error('画布图像为空');const bytes=new Uint8Array(await img.arrayBuffer());const key='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let text='';for(let i=0;i<bytes.length;i+=3){const n=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);text+=key[n>>18]+key[n>>12&63]+(i+1<bytes.length?key[n>>6&63]:'=')+(i+2<bytes.length?key[n&63]:'=')}return text;`;
 const img=Buffer.from(invoke(code),'base64');assert.equal(img.subarray(1,4).toString(),'PNG');write(path.join(evidence,index+'.png'),img);
}
async function main(){
 const empty=await open();assert(Object.values(empty).every(n=>n===0),'目标不是空板，已停止。');fs.mkdirSync(evidence);
 console.log('已核对专用空板，开始按 FB-02C 参数绘制');
 let previous=empty;
 for(const [idx,[label,a,b]] of phases.entries()){
  const n=idx+1;let body=stage.slice(first+a,first+b+1).join('\n');
  if(n===1)body+='\nawait eda.pcb_Document.zoomToBoardOutline();';
  const pre=guard+counts+`;if(JSON.stringify(summary)!==${JSON.stringify(JSON.stringify(previous))})throw Error('画布状态已有变化，停止绘制。');\n`;
  const t=Date.now();const result=invoke(pre+defs+'\n'+body+(n===4?'\nreturn {saved,pcb:active.uuid};':'\nreturn true;'));
  if(n===4)assert(result.saved&&result.pcb===id);
  previous=invoke(guard+counts+';return summary');assert.equal(previous.pads,size[n]);assert.equal(previous.paths,n===4?3:1);assert.equal(previous.vias,n>2?11:0);assert.equal(previous.labels,n===4?24:0);
  verified.push({n,label,...previous,ms:Date.now()-t});console.log(n+'/4',label,previous);await capture(n);if(live)await delay(n<4?2000:1500);
 }
 if(!live){close();await delay(500);const again=await open();assert.deepEqual(again,previous);console.log('已重新打开保存的工程')}
 const drc=invoke(guard+`return {pass:await eda.pcb_Drc.check(true,false,false),details:await eda.pcb_Drc.check(true,false,true)}`);
 write(path.join(evidence,'DRC.json'),drc);console.log('DRC',drc.pass,JSON.stringify(drc.details).slice(0,400));assert(drc.pass&&drc.details.length===0);
 const geometry=invoke(guard+read(path.join(__dirname,'read-fb01.eda.js')));const geomFile=path.join(evidence,'measure.json');write(geomFile,{ok:true,value:geometry});
 const final=validate();const netlog=cp.execFileSync(process.execPath,[path.join(__dirname,'check-fan.js'),board,path.join(root,'FB-02C.dxf'),geomFile],{encoding:'utf8',windowsHide:true});
 assert.equal(netlog.trim().split(/\r?\n/).length,12);write(path.join(evidence,'net-check.txt'),netlog);
 assert.equal(hash(path.join(master,relativeBoard)),baseline);
 write(path.join(evidence,'verified.json'),{name,id,blankCheck,empty,phases:verified,reopened:!live,final,drc,nets:12,elapsedMs:Date.now()-started,masterHash:baseline,boardHash:hash(board)});
 console.log('复核通过 · 12 个网络 · 53 个贴片焊盘 · 11 个过孔 · 独立副本已保存');
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(close);


