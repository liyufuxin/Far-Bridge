// Fixed XY datum. Each layer H1...Hn identifies one mating pair.
function circles(text,allowEmpty=false){
 const lines=text.trim().split(/\r?\n/).map(x=>x.trim()),out=new Map();let section='',entity='',fields={},end=false;
 function flush(){
 if(entity==='SECTION')section=fields[2];if(entity==='ENDSEC')section='';
 if(entity==='EOF')end=true;
 if(section!=='ENTITIES'||!/^H\d+$/i.test(fields[8]))return;
 const id=fields[8].toUpperCase(),x=Number(fields[10]),y=Number(fields[20]),r=Number(fields[40]);
 if(entity!=='CIRCLE'||out.has(id)||!fields[10]||!fields[20]||![x,y,r].every(Number.isFinite)||r<=0||Number(fields[30]??0)!==0||Number(fields[210]??0)!==0||Number(fields[220]??0)!==0||Number(fields[230]??1)!==1)throw Error(id+' 层应只含一个 XY 平面圆');out.set(id,{x,y,r})}
 for(let i=0;i<lines.length;i+=2){const k=lines[i],v=lines[i+1];if(v===undefined||!/^\d+$/.test(k))throw Error('需要文本 DXF');if(k==='0'){flush();entity=v;fields={}}else fields[k]=v}
 flush();if(!end||(!allowEmpty&&!out.size))throw Error('未找到 H编号 圆或文件不完整');return out
}
function inspectPair(a,b){const pins=circles(a),holes=circles(b);return [...new Set([...pins.keys(),...holes.keys()])].map(id=>{const p=pins.get(id),h=holes.get(id);if(!p||!h)return {id,status:p?'缺孔':'缺销'};const dx=h.x-p.x,dy=h.y-p.y,g=h.r-p.r-Math.hypot(dx,dy);return {id,dx,dy,g,status:g< -1e-8?'干涉':g>1e-8?'有间隙':'相切'}})}
function fixture(r,shift=0){const pts=[[5,5],[55,5],[55+shift,35],[5,35]];return [0,'SECTION',2,'ENTITIES',...pts.flatMap(([x,y],i)=>[0,'CIRCLE',8,'H'+(i+1),10,x,20,y,30,0,40,r]),0,'ENDSEC',0,'EOF',''].join('\r\n')}
if(typeof module!=='undefined')module.exports={inspectPair,fixture,circles};
