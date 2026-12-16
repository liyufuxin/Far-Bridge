const pcb=await eda.dmt_Pcb.getCurrentPcbInfo();
if(!pcb)throw Error('Open PCB first');
const origin=await eda.pcb_Document.getCanvasOrigin();
const holes=(await eda.pcb_PrimitivePad.getAll()).filter(p=>p.getState_Hole()).map(p=>({id:p.getState_PadNumber(),x:p.getState_X(),y:p.getState_Y(),hole:p.getState_Hole(),offset:[p.getState_HoleOffsetX(),p.getState_HoleOffsetY()],plated:p.getState_Metallization(),layer:p.getState_Layer()}));
const lines=await eda.pcb_PrimitivePolyline.getAll();
return {pcb:pcb.name,unit:'mil',origin,holes,outline:lines.filter(p=>p.getState_Layer()===11).map(p=>p.getState_Polygon().getSource()),silk:lines.filter(p=>p.getState_Layer()===3).length,labels:(await eda.pcb_PrimitiveString.getAll()).map(p=>p.getState_Text())};
