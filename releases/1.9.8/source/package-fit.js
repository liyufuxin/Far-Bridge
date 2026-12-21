'use strict';
// Local engineering checks, lengths in mm. Screen a circular envelope or a
// straight, normal insertion through a rectangular opening, never a mesh fit.
const packageFit=(()=>{
 const geo=typeof module==='undefined'?contour:require('./outline').contour;
 const stack=typeof module==='undefined'?bridgeStack:require('./stack');
 const near=n=>Math.abs(n)<1e-9?0:+n.toFixed(8);
 const mm=(v,zero=false)=>stack.parse(v,zero);
 function coordinate(s){if(!/^-?(?:\d+\.?\d*|\.\d+)$/.test(String(s))||Math.abs(+s)>100000)throw Error('请确认中心坐标。');return +s}
 function locate(pcb,models,id,side){
  const layer=side==='top'?1:2;
  const matches=(models||[]).filter(m=>(m.layer??1)===layer&&(m.ref??m.id)===id);
  const mounts=(pcb?.mountingRefs||[]).filter(m=>m.layer===layer&&m.ref===id);
  if(matches.length>1||mounts.length>1)return null;
  const model=matches[0],pos=model||mounts[0];
  if(pos&&Number.isFinite(pos.x)&&Number.isFinite(pos.y))return {x:pos.x,y:pos.y,layer,model:model||null,anchor:model?'模型中心':'封装原点'};
  const pads=(pcb?.pads||[]).filter(p=>(p.layer===layer||p.drill)&&p.id?.startsWith(id+'.')&&Number.isFinite(p.x)&&Number.isFinite(p.y));
  if(!pads.length)return null;
  const mean=k=>pads.reduce((s,p)=>s+p[k],0)/pads.length;
  return {x:mean('x'),y:mean('y'),layer,model:null,anchor:'焊盘平均位置'};
 }
 function style(m){
  if(!m)return '';
  const name=m.title||m.modelTitle||'';
  if(m.kind==='J'||/(?:USB|TYPE)[-_ ]?C/i.test(name))return 'port';
  if(m.kind==='C'||/CAP|电容/i.test(name)||/^C\d/i.test(m.id))return 'cap';
  return '';
 }
 function clearance(r){return r?(r.worst??r.gap):null}
 function cylinder({x,y,diameter,reserve,lead,leadTol},board,parts,id,r,side=r?.side||'top'){
  if(parts.some(p=>p.id===id&&p.duplicate&&(!p.side||p.side===side)))throw Error('位号重复，请先在 EDA 中核实。');
  const center=[coordinate(x),coordinate(y)],d=mm(diameter),rad=d/2;
  const base={kind:'cap',unit:'mm',center,diameter:d,ref:id,scope:'以输入外径作同面圆形实心投影。板边为外轮廓，负值表示越界或重叠。未计侧壁、内部开槽和邻件实际三维形状。'};
  const edge=board?.outline?.length?near(geo.signed(board.outline,center)-rad):null;
  const missing=[],neighbors=[];
  for(const m of parts){
   if(m.id===id||m.side&&m.side!==side)continue;
   const rings=m.outline?.filter(ring=>ring.length>=3);
   if(!rings?.length||m.duplicate){missing.push(m.id);continue}
   let gap=Infinity;
   for(const ring of rings)gap=Math.min(gap,-geo.signed(ring,center)-rad);
   neighbors.push({ref:m.id,gap:near(gap)});
  }
  neighbors.sort((a,b)=>a.gap-b.gap);
  const extra=reserve===''||reserve==null?null:mm(reserve,true),gap=clearance(r);
  const leadHeight=lead===''||lead==null?null:mm(lead,true);
  const leadLoss=leadTol===''||leadTol==null?null:mm(leadTol,true);
  if(leadHeight!=null&&leadLoss!=null&&leadLoss>leadHeight)throw Error('请核对引脚高度和偏差。');
  const postTol=r?.tolerances?.[1]??0;
  const leadGap=leadHeight!=null&&r?.side==='top'&&(!r.tolerances||leadLoss!=null)?near(r.post-postTol-leadHeight-(r.tolerances?leadLoss:0)):null;
  return {...base,edge,neighbors,missing,reserve:extra,above:gap==null||extra==null?null:near(gap-extra),leadHeight,leadTol:leadLoss,leadGap};
 }
 // The opening is referenced to the board face, independently of body height.
 function port(input,r){
  const fields=['windowX','windowY','plugX','plugY','offsetX','offsetY','wall','face','reach','free','needed'];
  const v={},missing=[];
  for(const k of fields){if(input[k]===''||input[k]==null){v[k]=null;missing.push(k)}else v[k]=mm(input[k],['offsetX','offsetY','wall','reach','free'].includes(k))}
  function margin(axis){const values=['window','plug','offset'].map(k=>v[k+axis]);return values.includes(null)?null:near((values[0]-values[1])/2-values[2])}
  let shell=null,support=null;
  if(r&&['top','bottom'].includes(r.side)){
   try{
    const post=mm(r.post,true);
    support=r.side==='bottom'?{side:r.side,post}:{side:r.side,post,lid:mm(r.lid),board:mm(r.board)};
    shell=r.side==='top'?near(support.lid-support.board-post):post;
   }catch{ /* opening and cable dimensions remain independent */ }
  }
  const recess=shell==null||shell<0||v.wall==null||v.face==null?null:near(shell+v.wall-v.face);
  const engagement=recess==null||v.reach==null?null:near(v.reach-recess);
  const outside=v.free==null||v.needed==null?null:near(v.free-v.needed);
  return {kind:'port',unit:'mm',input:v,support,missing,x:margin('X'),y:margin('Y'),shell,recess,engagement,outside,
   scope:'按垂直板面的直插、矩形直通开窗和轴对齐包络估算。深度按名义尺寸，开窗和净空按输入值。未验证圆角、倾斜、锁止和弯折路径。平盖间隙独立计算，未扣除开窗。'};
 }
 function metrics(d){
  if(!d||d.issue)return [];
  if(d.kind==='port')return [['横向单边余量',d.x],['纵向单边余量',d.y],['插合深度余量',d.engagement],['插拔及线缆余量',d.outside]];
  const rows=[['到板外缘',d.edge]],n=d.neighbors[0];
  if(n)rows.push(['最近邻件 '+n.ref,n.gap]);
  rows.push(['扣除预留后余量',d.above]);if(d.side==='top')rows.push(['背面引脚到底壳',d.leadGap]);return rows;
 }
 function targets(r){
  const pick=r?.trial||r?.balanced,rows=[];
  if(!r||r.state==='pending')return rows;
  for(const side of ['top','bottom']){
   const f=r[side],limiting=new Set(f.refs);
   for(const m of f.parts){
    if(!limiting.has(m.ref)&&!pick)continue;
    const offset=near(f.knownMax-m.height),gap=pick?near(pick[side].nominal+offset):null,worst=pick?near(pick[side].worst+offset):null;
    const risk=worst!=null&&worst<r.requiredGap;
    if(!risk&&!limiting.has(m.ref))continue;
    rows.push({ref:m.ref,side,part:m.height,board:r.board,post:pick?.post??null,source:m.source,gap,worst:r.tolerances?worst:null,risk,required:r.requiredGap,limiting:limiting.has(m.ref),envelope:!!m.envelope});
   }
  }
  return rows.sort((a,b)=>Number(b.risk)-Number(a.risk)||(clearance(a)??0)-(clearance(b)??0));
 }
 return {locate,style,cylinder,port,targets,clearance,metrics};
})();
if(typeof module!=='undefined')module.exports=packageFit;
