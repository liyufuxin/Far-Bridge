'use strict';
// Assign stable colours by electrical name. Use a separate dash pattern for layer.
const netInk=(()=>{
 const geom=typeof module==='undefined'?contour:require('./outline').contour;
 const fan=typeof module==='undefined'?fanSample:require('./fan-sample');
 const reference=typeof module==='undefined'?FB01D:require('./reference-board');
 const palette=new Map(Object.entries({VBUS5:'#ff8b76',GND:'#85bbff',SENSE:'#62e7be',SET:'#f6c667',CTRL:'#cf9bff',GATE:'#f6a3c9','FAN-':'#75e2ff',LED_A:'#ceed86',ADJ_H:'#f8ad60',ADJ_L:'#e2d28a',CC1:'#9e9bff',CC2:'#edd2fc'}));
 const info=new Map(Object.entries({VBUS5:'5 V 电源',GND:'地线',SENSE:'温度采样',SET:'启停阈值',CTRL:'比较器输出',GATE:'栅极控制','FAN-':'风扇负端',LED_A:'指示灯正极',ADJ_H:'调节上端',ADJ_L:'调节下端',CC1:'接口识别 1',CC2:'接口识别 2'}));
 const cache=new WeakMap(),paperCache=new WeakMap();
 const paperColors=['#be5729','#346d9e','#057474','#ac7524','#7555b8','#ac417d','#0082ae','#657832','#a05b08','#947c29','#575bab','#8e50a7'];
 function colors(b){
  if(!cache.has(b)){
   const names=[...new Set([...b.lines,...b.pads,...b.vias,...(b.filled||[]),...(b.pours||[])].map(p=>p.net).filter(Boolean))].sort();
   const m=new Map(),rest=new Set(names);for(const [k,v] of palette)if(rest.delete(k))m.set(k,v);
   let i=0;for(const k of rest)m.set(k,`hsl(${Math.round((178+i++*137.508)%360)} 79% 73%)`);
   cache.set(b,m);
  }
  if(typeof document!=='undefined'&&document.documentElement.classList.contains('paper')){
   if(!paperCache.has(b))paperCache.set(b,new Map([...cache.get(b)].map(([k,v])=>[k,paperColors[[...palette.keys()].indexOf(k)]||v.replace('79% 73%','67% 35%')])));
   return paperCache.get(b)
  }return cache.get(b);
 }
 function describe(b,n){return (b===fan.copper||b===reference)&&info.has(n)?info.get(n):''}
 function dash(i){return i===1?'':i===2?'1.08 .92':`${.5+((i-15)%5)*.2} .38 .16 .38`}
 function labels(v,shape,holes,scale){
  const b=v.board, net=v.xray?v.net:'', layer=v.xray?v.layer:1, output=[],groups=new Map(),used=[],size=Math.min(1.25,Math.max(.32,11.6/scale));
  for(const ln of b.lines){if(!ln.net||(net&&ln.net!==net)||(layer&&ln.layer!==layer))continue;
   if(!groups.has(ln.net))groups.set(ln.net,[]);
   groups.get(ln.net).push(ln);
  }
  // Labels never replace data. Move them away from copper, other text and holes.
  const reserve=(x,y,w,h,k=0)=>used.push({x,y,w:w/2+k,h:h/2+k});
  for(const p of holes)reserve(p.x,p.y,p.r*2,p.r*2,1.1);
  for(const p of b.pads.slice(0,1500))if(!layer||p.layer===layer||p.drill&&layer<=2)reserve(p.x,p.y,p.w,p.h,.22);
  for(const p of b.vias.slice(0,1500))reserve(p.x,p.y,p.w,p.w,.18);
  if(!v.xray)for(const o of b.letters.slice(0,500))reserve(o.x+o.h*o.text.length*.38,o.y+o.h*.5,o.h*o.text.length*.77,o.h*1.1,.18);
  const length=p=>Math.hypot(p.u-p.x,p.v-p.y);
  const rank=p=>length(p)+(p.y===p.v?.3:0);
  for(const a of groups.values())a.sort((p,q)=>rank(q)-rank(p));
  let budget=520,attempts=3800;const ordered=[...groups.values()].sort((a,b)=>rank(b[0])-rank(a[0]));
  for(const group of ordered){
   if(output.length>=24||budget<=0||attempts<=0)break;
   const name=group[0].net,title=name.length>14?name.slice(0,12)+'…':name;
   const width=size*(.92+[...title].reduce((n,c)=>n+(c.codePointAt(0)>127?1.04:.625),0)),height=size*1.49;
   let best=null,min=Infinity;
   for(const p of group.slice(0,6)){
    const vertical=Math.abs(p.u-p.x)<Math.abs(p.v-p.y);
    for(const f of [.5,.28,.72]){
     const ax=p.x+(p.u-p.x)*f,ay=p.y+(p.v-p.y)*f;
     const dy=height/2+size*.75,dx=width/2+size*.63;
     const moves=[[0,dy],[0,-dy],[dx,0],[-dx,0],[dx,dy],[-dx,dy],[dx,-dy],[-dx,-dy],[0,dy*1.9],[0,-dy*1.9],[dx*1.4,dy],[-dx*1.4,dy],[dx*1.4,-dy],[-dx*1.4,-dy],[0,-dy*2.6],[0,dy*2.6],[dx*1.8,0],[-dx*1.8,0],[dx,dy*2],[-dx,dy*2],[dx,-dy*2],[-dx,-dy*2],[dx,dy*3],[-dx,dy*3],[dx,-dy*3],[-dx,-dy*3],[0,-dy*3.8],[0,dy*3.8],[dx*1.8,dy*2],[-dx*1.8,dy*2],[dx*1.8,-dy*2],[-dx*1.8,-dy*2]];
     for(let i=0;i<moves.length;i++){
      if(budget<=0||attempts--<=0)break;
      const [u,vv]=moves[i],x=ax+u,y=ay+vv;
      const weight=(f===.5?0:.4)+(i<4?(vertical===(i>=2)?0:1.3):2.1+i*.19)+1/(length(p)+.01);
      if(weight>=min||used.some(q=>Math.abs(q.x-x)<width/2+q.w&&Math.abs(q.y-y)<height/2+q.h))continue;
      budget--;
      if([[-1,-1],[-1,1],[1,-1],[1,1]].some(([a,b])=>geom.signed(shape,[x+a*width/2,y+b*height/2])<.2))continue;
      let cost=weight;
      for(const line of b.lines.slice(0,1000)){
       if(layer&&line.layer!==layer)continue;
       const d=geom.pointSeg([x,y],[line.x,line.y],[line.u,line.v]);
       if(d<height*.48+line.w/2)cost+=4;else if(d<width*.49&&Math.abs(line.v-line.y)>0)cost+=1.5;
      }
      if(cost<min){min=cost;best={ax,ay,x,y,title,name,width,height,size,layer:p.layer}}
     }
    }
   }
   if(best){output.push(best);reserve(best.x,best.y,width,height,.23)}
  }
  return output;
 }
 return {colors,labels,describe,dash};
})();
if(typeof module!=='undefined')module.exports=netInk;
