// Compare a CAD revision to the EDA baseline and separately to fixed nominal pins.
function resolveDrawing(eda,text){
 const api=typeof require==='function'?{...require('./outline'),...require('./pair'),...require('./compare-fb01')}:{compareOutline,circles,compare};
 const edges=api.compareOutline(eda,text),holes=api.circles(text);
 const views=api.compare(eda,text).map((row,i)=>{
  const {x,y,r}=holes.get(row.id),[px,py]=[[5,5],[55,5],[55,35],[5,35]][i];
  const pad=eda.value.holes.find(p=>p.id===row.id);
  return {...row,x,y,r,px,py,ref:[pad.x*.0254,pad.y*.0254,pad.hole[1]*.0127]};
 });
 return {edges,views};
}
function inspectView(drawing,diameter){
 if(!Number.isFinite(diameter)||diameter<=0||diameter>10)throw Error('销径应大于 0 且不超过 10 mm');
 const rows=drawing.views.map(p=>{
  const dx=p.x-p.px,dy=p.y-p.py,g=p.r-diameter/2-Math.hypot(dx,dy);
  const gap=Math.abs(g)<1e-8?0:g;
  return {...p,dx,dy,gap,state:gap<0?'干涉':gap===0?'相切':'有间隙'};
 });
 return {diameter,edges:drawing.edges,rows};
}
if(typeof module!=='undefined')module.exports={resolveDrawing,inspectView};

