'use strict';
// Describe the geometry already used by the checker, never a worked solution.
function fbCaseTask(d) {
  const {g,shell:s,results:r,board:b}=d;
  const points=ring=>{
    const stride=Math.max(1,Math.ceil(ring.length/256));
    return {count:ring.length,stride,vertices:ring.filter((_,i)=>i%stride===0).map(p=>p.map(v=>+v.toFixed(6)))};
  };
  // Preserve DXF line and arc parameters, including arc angles, when available.
  const outer=!s.outer?null:s.exterior?.length && s.exterior.every(Boolean)
    ? {segments:s.exterior} : points(s.outer);
  const limits={bounds:s.bounds,datum:s.datum,radius:s.radius,outer,pins:s.pins,
    fillet:s.fillet,relief:s.relief,ribs:s.ribs,stop:s.stop,stop2:s.stop2,rules:s.rules};
  const nearby=[...g.vias,...g.bottom].filter(o=>{
    const margin=Math.max(2,(o.w||0)/2+(s.rules.RIB_MIN||0));
    return s.ribs.some(([l,x,y,t])=>Math.max(o.x,o.u??o.x)>=l-margin &&
      Math.min(o.x,o.u??o.x)<=x+margin && Math.max(o.y,o.v??o.y)>=y-margin && Math.min(o.y,o.v??o.y)<=t+margin);
  });
  const input={pcb:[b.width,b.height,b.thickness],case:limits,results:r,
    nearbyCount:nearby.length,nearbyFirst100:nearby.slice(0,100),outline:points(g.outline)};
  return [
    '帮我修改底壳，解决 results 里的装配问题。保持 PCB、基准、内腔长宽、外轮廓、定位柱和公差不变。下列工程数据只供计算。',
    '长度单位 mm。pcb 为[长,宽,名义板厚]。有基准时平面数据已对齐，bounds 为内腔[左,右,下,上]，pins 为[圆心x,圆心y,半径]列表。outline 是板框，stride 大于 1 表示抽样。',
    '若有 outer，内腔须在该外轮廓内，不能相交或相切，计算时留出超过 0.002 的数值余量。L 为[起点x,起点y,终点x,终点y]，A 为[圆心x,圆心y,半径,起角,终角]，角度制、逆时针。',
    '仅返回一个 JSON 对象，不要代码围栏、说明或结论。只写需要修改的下列字段。',
    'radius 为非负内圆角半径，板框净距满足 EDGE_MIN 并避开 xy.err 临界区。relief 为柱根下沉量，范围为 0 至 fillet，确保定位孔能落座。',
    'ribs 为原接触面内保留的矩形列表，最多 64 个，每项[左,右,下,上]。覆盖全部按键中心，到过孔外缘和底层走线边缘的净距均须达到 RIB_MIN。x、y 为起点或中心，u、v 为终点，w 为直径或线宽。',
    'limit 用[净高]或[薄组净高,分界板厚,厚组净高]。板厚和净高分别按 ±PCB_TOL 和 ±STOP_TOL 取最坏组合。分组时两组均计入分界厚度。落座后净高减板厚须在 GAP_MIN 至 GAP_MAX 之间，含端点。',
    '不猜缺失值。若无可行解返回 {}。',JSON.stringify(input)
  ].join('\n');
}
if(typeof module!=='undefined')module.exports=fbCaseTask;
