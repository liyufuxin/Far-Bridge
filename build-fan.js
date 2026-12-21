const fs=require('fs'),f=require('./fan-layout');
const path=__dirname+'/';
const base=fs.readFileSync(path+'typec.eda.js','utf8');
const start=base.slice(0,base.indexOf('async function trace')).replace('eda.pcb_PrimitiveComponent]', 'eda.pcb_PrimitiveComponent,eda.pcb_PrimitiveVia]');
const script=start+'const layout='+JSON.stringify(f)+';\n'+`await path([...layout.outline,layout.outline[0]].flat(),.15,11);
for(const [i,[x,y]] of layout.holes.entries())await pad('H'+(i+1),x,y,'',3.4,3.4);
for(const {id,x,y,net,w,h} of layout.pads){if(!await eda.pcb_PrimitivePad.create(1,id,m(x),m(y),0,['RECT',m(w),m(h),0],net,null,0,0,0,false,0))throw Error(id)}
for(const {x,y,w,d,net} of layout.vias)if(!await eda.pcb_PrimitiveVia.create(net,m(x),m(y),m(d),m(w),0,null,null,false))throw Error(net);
for(const {net,layer,w,xy} of layout.traces)for(let i=2;i<xy.length;i+=2){if(!await eda.pcb_PrimitiveLine.create(net,layer,...xy.slice(i-2,i+2).map(m),m(w),false))throw Error(net)}
for(const a of layout.silk)await path(a,.21);
for(const o of layout.labels)await label(o.x,o.y,o.text,o.h);
await eda.pcb_Document.zoomToBoardOutline();const saved=await eda.pcb_Document.save();if(!saved)throw Error('Could not save');
return {saved,pcb:pcb.uuid,pads:(await eda.pcb_PrimitivePad.getAll()).length,lines:(await eda.pcb_PrimitiveLine.getAll()).length,vias:(await eda.pcb_PrimitiveVia.getAll()).length};`;
fs.writeFileSync(path+'fan.eda.js',script);fs.writeFileSync(process.argv[2]||path+'FB-02C.dxf',[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES',0,'LWPOLYLINE',100,'AcDbEntity',8,'Outline',100,'AcDbPolyline',90,f.outline.length,70,1,...f.outline.flatMap(([x,y])=>[10,x,20,y]),...f.holes.flatMap(([x,y],i)=>[0,'CIRCLE',100,'AcDbEntity',8,'H'+(i+1),100,'AcDbCircle',10,x,20,y,30,0,40,1.7]),0,'ENDSEC',0,'EOF',''].join('\r\n'));
