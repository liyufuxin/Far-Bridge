// Axis-aligned rectangles only. Keep the shared origin so translations are visible.
function bounds(points){
 if(points.length!==4 || points.flat().some(n=>!Number.isFinite(n)))throw Error('需要四个有效顶点');
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 for(let i=0;i<4;i++){
  const [x,y]=points[i], [u,v]=points[(i+1)%4];
  if((x===u)===(y===v))throw Error('不支持斜边或退化边');
 }
 if(new Set(xs).size!==2||new Set(ys).size!==2||new Set(points.map(p=>p.join(','))).size!==4)throw Error('轮廓不是矩形');
 return [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];
}
function cadBounds(text){
 const lines=text.trim().split(/\r?\n/).map(s=>s.trim());
 let section='',type='',fields=[],found;
 function finish(){
  const values=k=>fields.filter(([key])=>key===k).map(([,v])=>v);
  if(type==='SECTION')section=values('2')[0];
  if(type==='ENDSEC')section='';
  if(section!=='ENTITIES'||values('8')[0]?.toUpperCase()!=='OUTLINE')return;
  if(found||type!=='LWPOLYLINE'||values('90')[0]!=='4'||!['1','129'].includes(values('70')[0]))throw Error('Outline 层须仅有一个闭合四顶点轻量多段线');
  for(const [key,v] of fields){
   if(['38','39','40','41','42','43','210','220','67'].includes(key)&&(!v||Number(v)!==0))throw Error('不支持圆弧、线宽、非零标高或非模型空间');
   if(key==='230'&&Number(v)!==1)throw Error('轮廓须位于 XY 平面');
  }
  const coords=fields.filter(([k])=>k==='10'||k==='20');
  if(coords.length!==8||coords.some(([k,v],i)=>!v||k!==(i%2?'20':'10')))throw Error('Outline 坐标不完整');
  found=bounds([0,2,4,6].map(i=>[Number(coords[i][1]),Number(coords[i+1][1])]));
 }
 for(let i=0;i<lines.length;i+=2){
  if(lines[i]==='0'){finish();type=lines[i+1];fields=[]}else fields.push([lines[i],lines[i+1]]);
 }
 finish();if(!found)throw Error('未找到 Outline 板框');return found;
}
function compareOutline(data,text){
 const b=data.value;
 if(!data.ok||b.unit!=='mil'||b.origin.offsetX!==0||b.origin.offsetY!==0||!/^\s*\$INSUNITS\s+70\s+4\s*$/m.test(text))throw Error('检查坐标原点和单位');
 const a=b.outline[0];
 if(b.outline.length!==1||a.length!==11||a[2]!=='L'||a[0]!==a[9]||a[1]!==a[10])throw Error('需要单一闭合矩形 PCB 板框');
 const pcb=bounds([0,3,5,7].map(i=>[a[i],a[i+1]])).map(x=>x*.0254),cad=cadBounds(text);
 const metrics=([l,r,b,t])=>[l,r,b,t,r-l,t-b];
 const ref=metrics(pcb),actual=metrics(cad);
 return ['左边','右边','下边','上边','宽度','高度'].map((name,i)=>{
  const delta=actual[i]-ref[i];
  return {name,pcb:ref[i],cad:actual[i],delta,changed:Math.abs(delta)>.002};
 });
}
if(typeof module!=='undefined')module.exports={compareOutline,bounds};
