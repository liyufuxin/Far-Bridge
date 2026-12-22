'use strict';
// Synthetic fixture for mechanical registration only. Electrical routing is unchanged.
const {read,run,cfg}=require('./fixtures.cjs'),S=require('./check'),P=require('./ports'),f=require('../formats');
function demo(e){
 const q=P.anchors(e.pcb).find(q=>q.ref==='J1');
 const {s,opts}=run(e),port=P.align(e.pcb,s,{...P.defaults,source:q.source,ref:q.ref,mode:'trial',side:q.side});
 return S.run(e.pcb,e.src,{...opts,port},cfg.strategies);
}
function shiftedFan(){
 const raw=read('../samples/Fan.epcb2');let pads=0;
 const data=raw.replace(/("num":"J1\.[^"]+","centerX":)([-.0-9]+)/g,(_,head,x)=>{pads++;return head+(+x+2/.0254).toFixed(4)});
 const pcb=f.read('Fan-shift.epcb2',data);
 if(!pads||pcb.pads.filter(p=>p.id.startsWith('J1.')).length!==pads)throw Error('J1 pad group incomplete');
 return {pcb,data,pads};
}
module.exports={demo,shiftedFan};
