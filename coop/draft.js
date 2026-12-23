'use strict';
// No template geometry: derive a nominal rectangular tray in PCB bounding-box coordinates.
const FBDraft=(()=>{
 const C=typeof module==='undefined'?contour:require('../outline').contour;
 const D=typeof module==='undefined'?fbCaseCAD:require('../case-dxf');
 const M=typeof module==='undefined'?fbMate:require('../case-mate');
 const P=typeof module==='undefined'?FBPlan:require('./engine');
 const T=typeof module==='undefined'?FBThermal:require('../thermal');
 const {round,need}=D;
 const spec={clearance:['每侧预留',.5,.01],wall:['侧壁厚度',2,.01],radius:['内圆角 R',2,0],fit:['孔柱单边余量',.1,.001],
  width:['支撑面宽',2,.05],length:['支撑面长',4,.05],edge:['最小板边净距',.1,0],net:['支撑筋最小净距',.18,0],
  stop:['限位净高',1.85,.001],boardTol:['板厚公差 ±',.1,0],stopTol:['限位公差 ±',.05,0],low:['允许间隙下限',.1,0],high:['允许间隙上限',.30,0]};
 function describe(pcb){
  need(pcb.outline?.length>=3,'未识别闭合板框，无法生成底壳');
  const [l,r,b,t]=C.bounds(pcb.outline),width=round(r-l),height=round(t-b);
  need(width>0&&height>0,'板框尺寸无效');
  const pads=new Map();
  for(const a of pcb.pads||[])if(a.layer===1&&a.id?.includes('.')){
   const ref=a.id.slice(0,a.id.lastIndexOf('.'));pads.set(ref,(pads.get(ref)||0)+1);
  }
  const keys=(pcb.mountingRefs||[]).filter(q=>q.layer===1&&/^SW\d+$/i.test(q.ref)&&[q.x,q.y].every(Number.isFinite)).map(k=>k.ref);
  return {width,height,keys,refs:[...pads].filter(([ref,n])=>n>=2&&!keys.includes(ref)).map(([ref])=>ref).sort(),
   holes:pcb.mounting.map(({id,x,y,r},index)=>({index,id,x:round(x-l),y:round(y-b),r}))};
 }
 function defaults(pcb){
  const {width,height,holes}=describe(pcb),o=Object.fromEntries(Object.entries(spec).map(([k,v])=>[k,v[1]]));
  o.radius=Math.min(o.radius,round(Math.min(width,height)/5));
  if(pcb.thickness>0)o.stop=round(pcb.thickness+.25);
  return {...o,bearings:false,pinIndices:holes.length?[0]:[],ref:''};
 }
 // Separate contact pads, 2 mm square, beside the four corner holes. Keep the hole axis clear.
 function feet(g){
  const [l,r,b,t]=C.bounds(g.outline),cx=(l+r)/2,cy=(b+t)/2;
  need(g.holes.length===4&&new Set(g.holes.map(q=>[Math.sign(q.x-cx),Math.sign(q.y-cy)].join(','))).size===4&&g.holes.every(q=>q.x!==cx&&q.y!==cy),'四角支撑台要求每个象限各有一孔，请取消此项另行布置');
  const boxes=g.holes.map(q=>{const x=q.x+Math.sign(cx-q.x)*3.5;return [x-1,x+1,q.y-1,q.y+1].map(round)});
  need(boxes.every(box=>P.supported(box,g))&&P.disjoint(boxes),'四角支撑台触及板边、孔槽或相互重叠，请取消此项另行布置');
  return boxes;
 }
 function generate(pcb,o,thermalOptions=null){
  const {width:w,height:h,holes,keys}=describe(pcb);
  for(const [key,[label,,min]] of Object.entries(spec))need(Number.isFinite(o[key])&&o[key]>=min&&o[key]<=100&&o[key]===round(o[key]),`${label}请填 ${min} 至 100 mm，最多八位小数`);
  need(o.low<=o.high,'间隙下限不能大于上限');
  need(o.stop>o.stopTol,'限位净高必须大于限位公差');
  need(!pcb.thickness||pcb.thickness>o.boardTol,'板厚公差须小于名义板厚');
  const {clearance:c,wall,radius,fit,ref,pinIndices}=o,datum=[c,c],bounds=[0,round(w+2*c),0,round(h+2*c)];
  need(radius*2<Math.min(bounds[1],bounds[3]),'内圆角直径须小于内腔短边');
  need(Array.isArray(pinIndices)&&pinIndices.length<=64&&new Set(pinIndices).size===pinIndices.length,'请最多选择 64 个不同的安装孔');
  const pins=pinIndices.map(i=>{
   const hole=holes[i];need(Number.isInteger(i)&&hole&&hole.r>fit,'请选择有效安装孔，单边余量必须小于所选孔半径');
   return [round(hole.x+c),round(hole.y+c),round(hole.r-fit)];
  });
  const rules={EDGE_MIN:o.edge,RIB_MIN:o.net,PCB_TOL:o.boardTol,STOP_TOL:o.stopTol,GAP_MIN:o.low,GAP_MAX:o.high};
  if(o.bearings)rules.FIX_FEET=1;
  const tray={bounds,datum,radius,wall,pins,fillet:0,relief:0,stop:o.stop,rules,ribs:[]};
  const {g}=M.solve(pcb,D.read(D.write(tray)));
  need(!ref||!keys.includes(ref),'该位号已自动列为支撑点，无需重复指定');
  const points=P.support(pcb,g,ref);
  need(points.length<=64,'支撑点超过 64 个，需在底壳图中另行设计支撑面');
  const ribs=points.map(({x,y})=>[x-o.width/2,x+o.width/2,y-o.length/2,y+o.length/2].map(round));
  const pads=o.bearings?feet(g):[];
  ribs.push(...pads);need(ribs.length<=64,'支撑面合计超过 64 个，请减少支撑点');
  need(P.disjoint(ribs),'支撑面相互重叠，请缩小支撑面宽度或长度');
  const src=D.write({...tray,ribs}),shell=D.read(src);
  need(shell.pins.length===pins.length&&shell.ribs.length===ribs.length&&shell.fillet===0,'底壳回读失败，请核对设计尺寸');
  const thermalConfigured=thermalOptions&&((thermalOptions.refs||'').trim()||Number.isFinite(thermalOptions.cavityHeight)||thermalOptions.requireContact);
  const thermalSupport=ribs.map(([l,r,b,t])=>[round(l-o.clearance),round(r-o.clearance),round(b-o.clearance),round(t-o.clearance)]);
  const thermalReview=thermalConfigured?T.review(pcb,{...thermalOptions,supportBoxes:thermalSupport,boardBounds:C.bounds(pcb.outline)}):null;
  const draft={parameters:structuredClone(o),thermalReview:thermalReview?{options:structuredClone(thermalOptions),review:thermalReview}:null,assumptions:'外壁与内腔按板框外接矩形生成。按所选孔放直柱，支撑面单独设置。须另行确认防转、紧固和实际加工公差',
   profile:'straight',boardSize:[w,h],cavity:[bounds[1],bounds[3]],outerSize:[round(bounds[1]+2*wall),round(bounds[3]+2*wall)],
   selectedHoles:pinIndices.map(i=>holes[i]),pins,ribs,pads,points,rules,sourceThickness:pcb.thickness??null};
  return {src,draft};
 }
 return {describe,defaults,generate,spec,feet};
})();
if(typeof module!=='undefined')module.exports=FBDraft;
