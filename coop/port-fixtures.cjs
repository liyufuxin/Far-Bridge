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
// Synthetic mechanical control: duplicate a pad group under a new ref, with no
// electrical connectivity. The shifts exercise the same importer as user files.
function twinFan(dx=0,other=0){
 const source=read('../samples/Fan.epcb2'),rows=source.split(/\r?\n/),extra=[];
 const data=rows.map(row=>{
  if(!row.includes('"num":"J1.'))return row;
  const parts=row.split('||'),a=JSON.parse(parts[0]),b=JSON.parse(parts[1].replace(/\|$/,''));
  const move=d=>+(b.centerX+d/.0254).toFixed(4);
  const j=extra.length;
  extra.push(JSON.stringify({...a,id:'fb060000000000'+String(j).padStart(2,'0'),ticket:700+j})+'||'+JSON.stringify({...b,num:b.num.replace('J1.','J3.'),centerX:move(12.5+other),netName:''})+'|');
  return dx?parts[0]+'||'+JSON.stringify({...b,centerX:move(dx)})+'|':row;
 }).concat(extra).map(line=>line.replace(/\|$/,'')).join('|\n').replace('"title":"PCB1"','"title":"FB-MECH-ONLY"');
 if(extra.length!==10||data.split('|\n').length!==rows.length+10)throw Error('Synthetic board record count');
 const boardFile=`FB-02C-${other?'D':dx===0?'A':dx===2?'B':'C'}-仅机械测试.epcb2`;
 return {data,boardFile,pcb:f.read(boardFile,data)};
}
function twins(){
 const {examples,sha}=require('./fixtures.cjs'),e=examples[1],x=run(e),a=twinFan(),b=twinFan(2),c=twinFan(1.8);
 const port=['J1','J3'].map(ref=>P.align(a.pcb,x.s,{...P.defaults,source:'pads',ref,side:'B',mode:'trial'}));
 const src=S.run(a.pcb,e.src,{...x.opts,port},cfg.strategies).candidates[0].dxf;
 const opts={inset:0,net:.18,minWall:1,ref:e.ref};
 const solve=(board,adjust=false,base=src)=>S.run(board.pcb,base,adjust?{...opts,port:[P.align(board.pcb,x.s,port[0]),port[1]]}:opts,cfg.strategies);
 // Counterexample D gets the same pitch as C by moving the wrong pad group.
 const d=twinFan(2,.2);
 const cards=[a,b,c,d].map(({boardFile,data})=>({boardFile,data,hash:sha(data)}));
 const adjustedB=solve(b,true);
 const wrong=S.run(d.pcb,adjustedB.input,opts,cfg.strategies);
 const wrongAligned=S.run(d.pcb,adjustedB.input,{...opts,port:[adjustedB.s.port,P.align(d.pcb,x.s,port[1])]},cfg.strategies);
 return {cards,src,opts,counter:[wrong,wrongAligned],steps:[solve(a),solve(b),adjustedB,solve(c,false,adjustedB.input),solve(c,true,adjustedB.input)]};
}
module.exports.twins=twins;
