// Run with lceda-pro invoke --code-file on a dedicated empty PCB only.
const pcb=await eda.dmt_Pcb.getCurrentPcbInfo();
if((await eda.pcb_PrimitivePolyline.getAll()).length || !pcb || pcb.uuid!==__CLI__.args?.pcb || (await eda.pcb_PrimitiveLine.getAll()).length || (await eda.pcb_PrimitivePad.getAll()).length || (await eda.pcb_PrimitiveString.getAll()).length)throw Error('Check target ID and use an empty PCB');
const mil=mm=>mm/0.0254;
async function line(x,y,u,v,w=.22,layer=3){
 if(!await eda.pcb_PrimitivePolyline.create('',layer,eda.pcb_MathPolygon.createPolygon([mil(x),mil(y),'L',mil(u),mil(v)]),mil(w),false))throw Error('Line failed');
}
async function label(x,y,text,h=1.25){
 if(!await eda.pcb_PrimitiveString.create(3,mil(x),mil(y),text,'default',mil(h),mil(h*.15),3,0,false,0,false,false))throw Error('Label failed');
}
const outline=eda.pcb_MathPolygon.createPolygon([0,0,'L',mil(60),0,mil(60),mil(40),0,mil(40),0,0]);
if(!await eda.pcb_PrimitivePolyline.create('',11,outline,mil(.15),false))throw Error('Outline');
for(const [id,x,y] of [['H1',5,5],['H2',55,5],['H3',55,35],['H4',5,35]]){
 const d=mil(3.4);
 const p=await eda.pcb_PrimitivePad.create(12,id,mil(x),mil(y),0,['ELLIPSE',d,d],'',['ROUND',d],0,0,0,false,0);
 if(!p)throw Error(id);
 await label(x===5?8:49.5,y-.6,id);
}
// Truss and deck on top silkscreen. Leave the lower half free for the circuit.
await line(15,29,45,29,.38);await line(20,33,40,33,.32);
for(let i=0;i<6;i++){
 const x=15+5*i;
 await line(x,i%2?33:29,x+5,i%2?29:33,.28);
 if(i>0)await line(x,29,x,33,.18);
}
for(const x of [20,40])await line(x,27.9,x,29,.6);
await label(17,24.5,'FAR BRIDGE',2.4);await label(36.5,24.5,'FB-01',1.65);
await eda.pcb_Document.zoomToBoardOutline();
return {saved:await eda.pcb_Document.save(),pcb:pcb.name};

