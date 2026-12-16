// Run on a fresh, dedicated board with --args containing its pcb UUID.
const pcb=await eda.dmt_Pcb.getCurrentPcbInfo();
if(!pcb||pcb.uuid!==__CLI__.args?.pcb)throw Error('Wrong PCB');
for(const api of [eda.pcb_PrimitivePad,eda.pcb_PrimitiveLine,eda.pcb_PrimitivePolyline,eda.pcb_PrimitiveString,eda.pcb_PrimitiveComponent])if((await api.getAll()).length)throw Error('Empty board required');
const m=n=>n/.0254;
async function path(points,w=.2,layer=3){const [x,y,...rest]=points;if(!await eda.pcb_PrimitivePolyline.create('',layer,eda.pcb_MathPolygon.createPolygon([m(x),m(y),'L',...rest.map(m)]),m(w),false))throw Error('poly')}
async function label(x,y,s,h=1.25){if(!await eda.pcb_PrimitiveString.create(3,m(x),m(y),s,'default',m(h),m(.15*h),3,0,false,0,false,false))throw Error(s)}
async function pad(id,x,y,net='',drill=1,size=1.95){if(!await eda.pcb_PrimitivePad.create(12,id,m(x),m(y),0,['ELLIPSE',m(size),m(size)],net,['ROUND',m(drill)],0,0,0,!!net,0))throw Error(id)}
async function trace(net,pts,w=.35){for(let i=2;i<pts.length;i+=2)if(!await eda.pcb_PrimitiveLine.create(net,1,...pts.slice(i-2,i+2).map(m),m(w),false))throw Error(net)}
await path([0,0,60,0,60,40,0,40,0,0],.15,11);
for(const [id,x,y] of [['H1',5,5],['H2',55,5],['H3',55,35],['H4',5,35]]){await pad(id,x,y,'',3.4,3.4);await label(x===5?8:49.5,y-.6,id)}
await path([15,29,45,29,40,33,20,33,15,29],.34);
for(let x=20;x<=40;x+=5)await path([x,29,x,33]);
await path([20,33,25,29,30,33,35,29,40,33],.28);
await label(17,24.5,'FAR BRIDGE',2.4);await label(36.5,24.5,'FB-01D',1.6);
async function smd(id,x,y,net,w,h){if(!await eda.pcb_PrimitivePad.create(1,id,m(x),m(y),0,['RECT',m(w),m(h),0],net,null,0,0,0,false,0))throw Error(id)}
// GCT USB4135-GF-A drawing A2, mating face towards negative Y.
for(const [pin,x,net,w] of [['B12',27.25,'GND',.8],['B9',28.48,'VBUS5',.76],['A5',29.5,'CC1',.7],['B5',30.5,'CC2',.7],['A9',31.52,'VBUS5',.76],['A12',32.75,'GND',.8]])await smd('J1.'+pin,x,5.905,net,w,1.2);
for(const [x,i] of [[24.875,1],[35.125,3]]){
 await smd('J1.S'+i,x,5.85,'GND',1.8,1.35);await smd('J1.S'+(i+1),x,2.27,'GND',1.8,1.5);
 await trace('GND',[x,2.27,x,5.85,x,10,x,14]);
}
for(const p of [['R2.1',26.875,10,'CC1'],['R2.2',24.875,10,'GND'],['R3.1',33.125,10,'CC2'],['R3.2',35.125,10,'GND'],['R1.1',40,10,'VBUS5'],['R1.2',42,10,'LED_A'],['D1.A',47,10,'LED_A'],['D1.K',49,10,'GND']])await smd(...p,1.1,1.4);
await trace('CC1',[29.5,5.905,29.5,7.375,26.875,10],.25);await trace('CC2',[30.5,5.905,30.5,7.375,33.125,10],.25);
await trace('GND',[27.25,5.905,24.875,5.85]);await trace('GND',[32.75,5.905,35.125,5.85]);
await trace('GND',[24.875,14,35.125,14,47,14,49,12,49,10]);
await trace('VBUS5',[28.48,5.905,28.48,4.1,31.52,4.1,31.52,5.905]);
await trace('VBUS5',[31.52,4.1,31.52,2.1,32.82,.8,37,.8,40,3.8,40,10]);
await trace('LED_A',[42,10,47,10]);
await label(22.8,11.55,'R2  5K1',1);await label(31,11.55,'R3  5K1',1);await label(39,11.55,'R1  1K',1);await label(46,7.1,'D1  RED',1);await label(45,10.2,'+',1);await label(50.2,9.5,'K',1);
await path([46,11.25,50,11.25,50,8.75,46,8.75]);await label(13,4,'J1 / 5V',1.25);await label(17,18,'USB-C   /   POWER ONLY',1.35);
await eda.pcb_Document.zoomToBoardOutline();return {saved:await eda.pcb_Document.save()};
