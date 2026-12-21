// FB-01 only. The planner accepts geometry, never model output or a proposed edit.
const bridgeGuard=(()=>{
 const api=typeof module==='undefined'?{resolveDrawing,inspectView}:require('./view');
 const pins=[[5,5],[55,5],[55,35],[5,35]];
 function ensure(ok,msg='该 DXF 不符合 FB-01 简单四孔模板，仅提供检查。'){if(!ok)throw Error(msg)}
 // Separate, narrow reader for the editable subset. Keep line endings and all unrelated bytes.
 function scan(src){
  ensure(!/[\u0000\uFFFD]/.test(src));
  const lines=src.split('\n'),v=lines.map(l=>l.trim());
  if(v.at(-1)==='')v.pop();
  ensure(v.length%2===0&&v.at(-2)==='0'&&v.at(-1)==='EOF');
  let section='',units=0,entities=0,outline=0,holes={};
  for(let i=0;i<v.length;){
   ensure(v[i]==='0');const type=v[i+1];i+=2;const fields=[];
   while(i<v.length&&v[i]!=='0'){fields.push(i);i+=2}
   if(type==='SECTION'){ensure(!section&&v[fields[0]]==='2');section=v[fields[0]+1];if(section==='ENTITIES')entities++}
   if(type==='ENDSEC'){section='';continue}
   for(const j of fields)if(v[j+1]==='$INSUNITS'){ensure(section==='HEADER'&&v[j]==='9'&&v[j+2]==='70'&&v[j+3]==='4','仅允许毫米图纸');units++}
   if(section!=='ENTITIES'||type==='SECTION')continue;
   const keys=fields.filter(j=>!['5','330','100'].includes(v[j]));
   const codes=keys.map(j=>v[j]).join(','),values=keys.map(j=>v[j+1]);
   if(type==='LWPOLYLINE'){
    ensure(codes==='8,90,70,10,20,10,20,10,20,10,20'&&values[0].toLowerCase()==='outline'&&values.slice(1).map(Number).join(',')==='4,1,0,0,60,0,60,40,0,40');outline++;continue;
   }
   const id=values[0];ensure(type==='CIRCLE'&&codes==='8,10,20,30,40'&&/^H[1-4]$/.test(id)&&!holes[id]);
   ensure(values.slice(1).every(x=>/^\d+(?:\.\d{1,8})?$/.test(x))&&Number(values[3])===0);
   holes[id]=[1,2,4].map(k=>({line:keys[k]+1,n:Number(values[k])}));
  }
  ensure(!section&&units===1&&entities===1&&outline===1&&Object.keys(holes).length===4);
  return {lines,holes};
 }
 function plan(src,eda,dia){
  ensure(dia===3,'仅对 Ø3 mm 标准销提供修复。');
  const {holes}=scan(src),before=api.inspectView(api.resolveDrawing(eda,src),dia),changes=[];
  pins.forEach(([x,y],i)=>{
   const id='H'+(i+1);
   [x,y,1.7].forEach((target,k)=>{const {line,n}=holes[id][k];if(n!==target)changes.push({id,line,k,n,target})});
  });
  ensure(changes.length===1,'仅支持一个孔的单项偏差。无偏差或多项变化时不生成副本。');
  const c=changes[0],p=before.rows.find(r=>r.id===c.id);
  ensure(p.gap<=0&&c.n>0&&Math.abs(c.n-c.target)<=(c.k===2 ? .5 : 1),'仅处理实际干涉或相切，孔心偏移限 1 mm，孔径变化限 1 mm。');
  const scale=c.k===2?2:1;
  return {...c,field:['X','Y','孔径'][c.k],from:c.n*scale,to:c.target*scale,before:p.gap,expected:.2};
 }
 function verify(src,copy,eda,dia){
  const c=plan(src,eda,dia),old=src.split('\n'),{lines,holes}=scan(copy);
  ensure(lines.length===old.length&&lines.every((s,i)=>i===c.line?s===old[i].replace(/\d+(?:\.\d+)?/,c.target.toFixed(1)):s===old[i]),'发现未授权改动，已禁止导出。');
  const result=api.inspectView(api.resolveDrawing(eda,copy),dia);
  ensure(result.edges.every(e=>!e.changed));
  return pins.map(([x,y],i)=>{
   const id='H'+(i+1),[a,b,r]=holes[id].map(f=>f.n),p=result.rows.find(row=>row.id===id);
   const gap=r-dia/2-Math.sqrt((a-x)**2+(b-y)**2);
   ensure(a===x&&b===y&&r===1.7&&gap>0&&!p.changes.length&&Math.abs(gap-p.gap)<1e-9,'副本复检失败，已禁止导出。');
   return {id,gap:+gap.toFixed(6)};
  });
 }
 function create(src,eda,dia){
  const c=plan(src,eda,dia),lines=src.split('\n');
  lines[c.line]=lines[c.line].replace(/\d+(?:\.\d+)?/,c.target.toFixed(1));
  const copy=lines.join('\n');return {copy,rows:verify(src,copy,eda,dia)};
 }
 function demo(d){
  return [0,'SECTION',2,'HEADER',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES',0,'LWPOLYLINE',8,'Outline',90,4,70,1,10,0,20,0,10,60,20,0,10,60,20,40,10,0,20,40,...d.views.flatMap(p=>[0,'CIRCLE',8,p.id,10,p.x,20,p.y,30,0,40,p.r]),0,'ENDSEC',0,'EOF',''].join('\r\n');
 }
 return {plan,verify,create,demo};
})();
if(typeof module!=='undefined')module.exports=bridgeGuard;
