// All axes vertical. The bit starts at the top face of the screw head.
const settings={x:48,y:35,r:3,h:9,head:6,top:2,tool:10};
function access(board,v){
 const {x,y,r,h,head,top,tool}=v;
 if(!Object.keys(settings).every(k=>Number.isFinite(v[k]))||r<1||r>6||x<r||x>60-r||y<r||y>40-r||[h,head,top,tool].some(n=>n<=0||n>30))throw Error('元件须在板内，半径 1–6 mm，其余尺寸须大于 0 且不超过 30 mm');
 const clean=n=>Math.abs(n)<1e-9?0:n;
 const state=g=>g<0?'干涉':g===0?'接触':'有间隙';
 return board.value.holes.map(p=>{
  const cx=p.x*.0254,cy=p.y*.0254,d=Math.hypot(x-cx,y-cy);
  const headGap=clean(d-r-head/2),side=clean(d-r-tool/2),vertical=clean(top-h);
  const driver=vertical>0?'高度避让':vertical===0&&side<=0?'接触':state(side);
  const issue=headGap<=0?'螺钉头'+state(headGap):driver==='干涉'||driver==='接触'?'工具'+driver:'无碰撞';
  return {id:p.id,cx,cy,d,headGap,side,vertical,driver,issue};
 });
}
if(typeof module!=='undefined')module.exports={access,settings};
