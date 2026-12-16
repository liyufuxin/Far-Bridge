// Run on a fresh, dedicated board with --args containing its pcb UUID.
const pcb=await eda.dmt_Pcb.getCurrentPcbInfo();
if(!pcb||pcb.uuid!==__CLI__.args?.pcb)throw Error('Wrong PCB');
for(const api of [eda.pcb_PrimitivePad,eda.pcb_PrimitiveLine,eda.pcb_PrimitivePolyline,eda.pcb_PrimitiveString,eda.pcb_PrimitiveComponent])if((await api.getAll()).length)throw Error('Empty board required');
const m=n=>n/.0254;
async function path(points,w=.2,layer=3){const [x,y,...rest]=points;if(!await eda.pcb_PrimitivePolyline.create('',layer,eda.pcb_MathPolygon.createPolygon([m(x),m(y),'L',...rest.map(m)]),m(w),false))throw Error('poly')}
async function label(x,y,s,h=1.25){if(!await eda.pcb_PrimitiveString.create(3,m(x),m(y),s,'default',m(h),m(.15*h),3,0,false,0,false,false))throw Error(s)}
async function pad(id,x,y,net='',drill=1,size=1.95){if(!await eda.pcb_PrimitivePad.create(12,id,m(x),m(y),0,['ELLIPSE',m(size),m(size)],net,['ROUND',m(drill)],0,0,0,!!net,0))throw Error(id)}
async function trace(net,pts){for(let i=2;i<pts.length;i+=2)if(!await eda.pcb_PrimitiveLine.create(net,1,...pts.slice(i-2,i+2).map(m),m(.45),false))throw Error(net)}
await path([0,0,60,0,60,40,0,40,0,0],.15,11);
for(const [id,x,y] of [['H1',5,5],['H2',55,5],['H3',55,35],['H4',5,35]]){await pad(id,x,y,'',3.4,3.4);await label(x===5?8:49.5,y-.6,id)}
await path([15,29,45,29,40,33,20,33,15,29],.34);
for(let x=20;x<=40;x+=5)await path([x,29,x,33]);
await path([20,33,25,29,30,33,35,29,40,33],.28);
await label(17,24.5,'FAR BRIDGE',2.4);await label(36.5,24.5,'FB-01B',1.6);
for(const p of [['J1+',10,15,'VBUS5'],['J1-',10,12.46,'GND'],['R1.1',22,15,'VBUS5'],['R1.2',32.16,15,'LED_A'],['D1.A',42,15,'LED_A'],['D1.K',44.54,15,'GND']])await pad(...p);
await trace('VBUS5',[10,15,22,15]);await trace('LED_A',[32.16,15,42,15]);await trace('GND',[10,12.46,12.46,10,41.54,10,44.54,13,44.54,15]);
await path([8.4,10.9,11.6,10.9,11.6,16.6,8.4,16.6,8.4,10.9]);await label(8,18,'J1');await label(4,14.5,'+5V');await label(4,11.8,'GND');
await path([23.7,13.6,30.46,13.6,30.46,16.4,23.7,16.4,23.7,13.6]);await label(22,18,'R1  1K');
await path([40,13,46.54,13,46.54,17,40,17,40,13]);await label(40,18,'D1  RED');await label(37.5,14.6,'+');await label(47.3,14.6,'K');await label(17,4.4,'5V IN  /  REV B',1.45);
await eda.pcb_Document.zoomToBoardOutline();return {saved:await eda.pcb_Document.save()};
