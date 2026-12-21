'use strict';
const pourGeometry=(()=>{
 const MAX_PATHS=6000,MAX_POINTS=24000;
 function flatten(path,factor=10){
  if(!Array.isArray(path)||path.length<4)throw Error('铺铜路径无效');
  if(path[0]==='CIRCLE'){const [tag,cx,cy,r]=path;if(![cx,cy,r].every(Number.isFinite)||r<=0||r>4e6)throw Error('铺铜圆形参数错误');return Array.from({length:72},(_,i)=>[(cx+Math.cos(i*Math.PI/36)*r)*factor*.0254,(cy+Math.sin(i*Math.PI/36)*r)*factor*.0254])}
  if(!Number.isFinite(path[0])||!Number.isFinite(path[1]))throw Error('铺铜路径无效');
  const out=[[path[0]*factor*.0254,path[1]*factor*.0254]],add=(x,y)=>{if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>4e6||Math.abs(y)>4e6)throw Error('铺铜坐标无效');out.push([x*factor*.0254,y*factor*.0254]);if(out.length>MAX_POINTS)throw Error('铺铜路径过长')};
  let x=path[0],y=path[1],i=2;
  while(i<path.length){const cmd=path[i++];if(cmd==='L'){
    let n=0;while(i<path.length&&typeof path[i]==='number'){if(i+1>=path.length||typeof path[i+1]!=='number')throw Error('铺铜直线参数错误');x=path[i++];y=path[i++];add(x,y);if(++n>MAX_POINTS)throw Error('铺铜路径过长')}
    if(!n)throw Error('空铺铜直线');
   }else if(cmd==='ARC'){
    if(i+2>=path.length||!Number.isFinite(path[i])||!Number.isFinite(path[i+1])||!Number.isFinite(path[i+2]))throw Error('铺铜圆弧参数错误');
    const deg=path[i++],u=path[i++],v=path[i++],theta=deg*Math.PI/180,chord=Math.hypot(u-x,v-y);
    if(!chord||Math.abs(deg)<.00001||Math.abs(deg)>=359.9999||chord>1e7)throw Error('铺铜圆弧范围异常');
    const half=Math.abs(theta)/2,tan=Math.tan(half);if(Math.abs(tan)<1e-9)throw Error('铺铜圆弧半径异常');
    const d=chord/(2*tan),cx=(x+u)/2-(deg>0?1:-1)*(v-y)/chord*d,cy=(y+v)/2+(deg>0?1:-1)*(u-x)/chord*d;
    const r=Math.hypot(x-cx,y-cy),start=Math.atan2(y-cy,x-cx),steps=Math.max(1,Math.ceil(Math.abs(deg)/5));
    for(let j=1;j<=steps;j++){const a=start+theta*j/steps;add(cx+r*Math.cos(a),cy+r*Math.sin(a))}x=u;y=v;
   }else throw Error('铺铜含暂不支持的曲线指令');
  }
  if(out.length<4)throw Error('铺铜轮廓太短');
  const first=out[0],last=out.at(-1);if(Math.hypot(first[0]-last[0],first[1]-last[1])<.0001)out.pop();
  if(out.length<3)throw Error('铺铜轮廓太短');return out;
 }
 function pointInRing(ring,x,y){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside}return inside}
 function contains(paths,x,y){let inside=false;for(const ring of paths)if(pointInRing(ring,x,y))inside=!inside;return inside}
 function svgPath(ring){return 'M'+ring.map(([x,y])=>x.toFixed(4)+' '+y.toFixed(4)).join('L')+'Z'}
 return {flatten,contains,svgPath,MAX_PATHS,MAX_POINTS};
})();
if(typeof module!=='undefined')module.exports=pourGeometry;
