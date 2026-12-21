// Fixed datum, independent bounded errors. Dimensions and error bounds in mm.
const scenarios={
 pin:{title:'定位孔与销',fields:['孔径','销径','孔径 ±','销径 ±','中心偏移 X','中心偏移 Y','孔心最大径向偏差','销心最大径向偏差'],base:[3.4,3,.1,.04,0,0,.05,.04],risk:[3.4,3,.1,.04,.08,0,.05,.04]},
 port:{title:'接口与开窗',fields:['开窗宽度','接口宽度','开窗宽度 ±','接口宽度 ±','水平偏移','最大水平位置误差'],base:[11,9,.2,.1,0,.2],risk:[11,9,.2,.1,.8,.2]},
 lid:{title:'元件与上盖',fields:['内腔总高','支柱高度','PCB 厚度','元件高度','内腔 ±','支柱 ±','板厚 ±','元件 ±'],base:[16,3,1.6,10,.2,.1,.1,.2],risk:[16,3,1.6,11,.2,.1,.1,.2]}
};
function assess(kind,v){
 const spec=scenarios[kind];
 if(!spec||!Array.isArray(v)||v.length!==spec.fields.length||!v.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e5))throw Error('请完整填写尺寸，绝对值不能超过 100000 mm');
 const [a,b,c,d,e,f,g,h]=v;
 let nominal,losses;
 if(kind==='lid'){
  if([a,b,c,d].some((x,i)=>x<=v[i+4]||v[i+4]<0))throw Error('高度与厚度须大于对应的非负偏差');
  nominal=a-b-c-d;losses=[e,f,g,h];
 }else{
  if(a<=c||b<=d||c<0||d<0||(kind==='pin'?(g<0||h<0):f<0))throw Error('偏差上限不能为负，尺寸须大于对应偏差');
  nominal=(a-b)/2-(kind==='pin'?Math.hypot(e,f):Math.abs(e));
  losses=[c/2,d/2,...(kind==='pin'?[g,h]:[f])];
 }
 const clean=x=>Math.abs(x)<1e-9?0:x;
 nominal=clean(nominal);
 const loss=losses.reduce((x,y)=>x+y,0),worst=clean(nominal-loss);
 return {kind,inputs:Object.fromEntries(spec.fields.map((k,i)=>[k,v[i]])),nominal,loss,worst,status:nominal<0?'名义干涉':worst<0?'存在干涉风险':worst===0?'临界接触':'有正余量'};
}
function boardPins(data,values){
 const b=data?.value;
 if(data?.ok!==true||b?.unit!=='mil'||b.origin?.offsetX!==0||b.origin?.offsetY!==0||b.holes?.length!==4)throw Error('需要 FB-01 零原点四孔回读 JSON');
 return [[5,5],[55,5],[55,35],[5,35]].map(([x,y],i)=>{
  const id='H'+(i+1),p=b.holes.find(r=>r.id===id);
  if(!p||p.plated!==false||p.layer!==12||p.hole?.[0]!=='ROUND'||p.hole.length!==2||p.offset?.length!==2||p.offset.some(n=>n!==0)||![p.x,p.y,p.hole[1]].every(Number.isFinite))throw Error(id+' 不是标准安装孔');
  const v=values.slice();v[0]=p.hole[1]*.0254;v[4]=p.x*.0254-x;v[5]=p.y*.0254-y;
  return {id,...assess('pin',v)};
 });
}
if(typeof module!=='undefined')module.exports={scenarios,assess,boardPins};
