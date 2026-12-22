const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const S=require('./check'),cfg=require('./settings.json'),f=require('../formats'),ref=require('../docs/FB20-CASE-A-r2.json'),{b}=require('../cases.cjs');
const read=p=>fs.readFileSync(path.resolve(__dirname,p),'utf8'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const first=read('../examples/Case-A.dxf'),second=read('Fan-case.dxf'),fanText=read('../samples/Fan.epcb2'),fan=f.read('Fan.epcb2',fanText);
assert.equal(sha(first),ref.caseSHA256);assert.equal(sha(read('../examples/demo.epru')),ref.pcbSHA256);assert.equal(sha(fanText),'86694ca66784f3a46576edc0a00b27c66cab622850bf81d7a93f37164134e6bd');
const historical=[{id:'esp',label:'ESP32-S3',pcb:b,boardFile:'demo.epru',shellFile:'Case-A.dxf',src:first,hash:ref.pcbSHA256,ref:'',history:ref.rows},{id:'fan',label:'FB-02C 异形板',pcb:fan,boardFile:'Fan.epcb2',shellFile:'Fan-case.dxf',src:second,hash:sha(fanText),ref:'RV1',history:[]}];
const D=require('../case-dxf');
// Retain the original pair only for the explicit shoulder example and evidence.
const examples=historical.map(e=>{
 const tray=D.read(e.src),{g}=require('../case-mate').solve(e.pcb,tray);
 const pads=require('./draft').feet(g);
 const src=D.write({...tray,fillet:0,relief:0,rules:{...tray.rules,FIX_FEET:1},ribs:[...tray.ribs,...pads]});
 return {...e,src,pads,shellFile:e.id==='fan'?'Fan-straight.dxf':'ESP-straight.dxf',history:[]};
});
function run(e,inset=.2,net=.18,minWall=1){return S.run(e.pcb,e.src,{inset,net,minWall,ref:e.ref,...(e.pads?{pads:e.pads}:{})},cfg.strategies,e.history)}
module.exports={read,sha,examples,historical,run,cfg,ref};
if(require.main===module)for(const e of examples){const x=run(e);console.log(e.label,x.issues,x.points,x.previous.filter(p=>p.pass).length);console.table([x.baseline,...x.candidates].map(p=>({name:p.label,pass:p.pass,R:p.proposal.radius,z:p.proposal.relief,gap:p.r.xy.value,line:p.r.rib.lines.min?.value,via:p.r.rib.vias.min?.value,wall:p.r.wall.value,pct:p.percent,why:p.reasons.join(' ')})))}
