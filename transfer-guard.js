const fs=require('fs'),guard=require('./guard'),{circles}=require('./pair'),{compareOutline}=require('./outline'),eda=require('./fb01.json');
function transfer(original,fixed,pcb){
 if(!/^[0-9a-f]{16,32}$/i.test(pcb))throw Error('Missing PCB UUID');
 const verified=guard.verify(original,fixed,eda,3),holes=[...circles(fixed)].map(([id,p])=>[id,p.x,p.y,p.r*2]);
 const [l,r,b,t]=compareOutline(eda,fixed).map(e=>e.cad);
 const template=fs.readFileSync(__dirname+'/build-fb01.eda.js','utf8');
 const start=template.indexOf('const mil='),end=template.indexOf('const p=await eda.pcb_PrimitivePad');
 if(start<0||end<start)throw Error('Builder unavailable');
 const header=template.slice(0,start).replace('__CLI__.args?.pcb',JSON.stringify(pcb));
 const script=header+template.slice(start,end).split('const outline=')[0]+`
const origin=await eda.pcb_Document.getCanvasOrigin();
if(origin.offsetX!==0||origin.offsetY!==0)throw Error('Nonzero origin');
const outline=eda.pcb_MathPolygon.createPolygon(${JSON.stringify([l,b,'L',r,b,r,t,l,t,l,b])}.map(v=>v==='L'?v:mil(v)));
if(!await eda.pcb_PrimitivePolyline.create('',11,outline,mil(.15),false))throw Error('Outline');
for(const [id,x,y,diameter] of ${JSON.stringify(holes)}){
 const d=mil(diameter);
 `+template.slice(end).replace('await eda.pcb_Document.zoomToBoardOutline();',`await label(19,18,'GUARD / REV A',1.6);
await label(19,14,'4 x 3.40 NPTH',1.2);
await eda.pcb_Document.zoomToBoardOutline();`);
 return {script,verified,holes};
}
module.exports=transfer;
if(require.main===module){const [src,copy,pcb,out]=process.argv.slice(2);const {script,verified}=transfer(fs.readFileSync(src,'utf8'),fs.readFileSync(copy,'utf8'),pcb);fs.writeFileSync(out,script,{flag:'wx'});console.log(verified)}
