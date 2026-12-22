'use strict';
const fbCaseCAD=(()=>{
 const C=typeof module==='undefined'?contour:require('./outline').contour;
 const base=typeof module==='undefined'?fbDxfBase:require('./dxf-base');
 const need=(ok,msg)=>{if(!ok)throw Error(msg)},near=(a,b)=>Math.abs(a-b)<1e-6,round=x=>+x.toFixed(8),num=x=>{need(typeof x==='string'&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x)&&Number.isFinite(+x)&&Math.abs(+x)<1e5,'DXF 存在无效数值或超范围尺寸');return +x};
 // FB_PORT contains one side view in local (X or Y, Z) coordinates. The
 // rectangle is authoritative, even when independently moved in CAD.
 const portFields=['w','h','shift','axis','face','depth','gap','tol','web','seat','wall'];
 function portTag(a){
  need(a&&typeof a.ref==='string'&&/^[A-Za-z][A-Za-z0-9_.-]{0,31}$/.test(a.ref)&&['origin','pads'].includes(a.source)&&['B','T','L','R'].includes(a.side)&&['trial','user'].includes(a.mode),'接口位号、基准、侧面或尺寸来源无效');
  for(const k of portFields){
   const min=['shift','axis'].includes(k)?-200:['w','h','web','seat','wall'].includes(k)?.01:0;
   need(Number.isFinite(a[k])&&a[k]===round(a[k])&&a[k]>=min&&a[k]<=200,`开孔尺寸 ${k} 超出范围`);
  }
  need(a.seat<a.wall,'支撑高度必须低于侧壁高度');
  return ['FBP1',a.ref,a.source,a.side,a.mode,...portFields.map(k=>a[k])].join('|');
 }
 // The first slot retains the single-window DXF contract. A separate layer
 // binds each further rectangle to its own text even if CAD reorders entities.
 const maxPorts=16,windows=s=>s.port?[s.port,...(s.extraPorts||[])]:[];
 const portLayer=i=>i?'PORT_'+String(i+1).padStart(2,'0'):'PORT';
 function validatePorts(ports){
  need(ports.length<=maxPorts,`最多支持 ${maxPorts} 处开孔`);
  const refs=new Set();
  for(const a of ports){
   portTag(a);need(!refs.has(a.ref.toUpperCase()),'同一位号不能重复开孔');refs.add(a.ref.toUpperCase());
   need(a.seat===ports[0].seat&&a.wall===ports[0].wall,'同一底壳须共用支撑面与侧壁高度');
   need(Array.isArray(a.box)&&a.box.length===4&&a.box.every(Number.isFinite)&&a.box[0]<a.box[1]&&a.box[2]<a.box[3],'开孔尺寸不完整');
  }
 }
 // One shared elevation per wall. Fixed offsets keep DXF positions independent of record order.
 const elevation=(y,a,n)=>round(y-a.wall-28-(n===1?0:'BTLR'.indexOf(a.side)*(a.wall+12)));
 const fields=['EDGE_MIN','RIB_MIN','PCB_TOL','STOP_TOL','GAP_MIN','GAP_MAX','SPLIT','FIX_FEET','HAS_PORT'];
 function read(raw){
  need(typeof raw==='string'&&raw.length<6e6&&!raw.includes('\0'),'只读小于 6 MB 的 ASCII DXF');
  const a=raw.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/).map(x=>x.trim());
  need(a.length%2===0&&a.at(-2)==='0'&&a.at(-1)==='EOF','DXF 记录残缺，请用文本格式另存');
  let section='',units=null,groups={},sections=0;
  for(let i=0;i<a.length;){const code=a[i++],type=a[i++];if(code==='999')continue;need(code==='0','DXF 组码错位');let data=[];
   while(i<a.length&&a[i]!=='0'){let k=a[i++],v=a[i++];if(k==='9'&&v==='$INSUNITS'&&(type==='SECTION'&&data[0]?.[1]==='HEADER')){need(units===null&&a[i]==='70','单位声明有歧义');units=num(a[i+1])}data.push([k,v])}
   const val=k=>data.find(e=>e[0]===String(k))?.[1];
   if(type==='SECTION'){section=val(2);if(section==='ENTITIES')sections++;continue}if(type==='ENDSEC'){section='';continue}
   if(section!=='ENTITIES')continue;const layer=val(8)?.toUpperCase()||'';
   if(!layer.startsWith('FB_')||layer==='FB_NOTE')continue;
   const name=layer.slice(3);need(['CAVITY','DATUM','PIN','RIB','ROOT','SEAT','STOP','STOP2','RULE','OUTER','PORT'].includes(name)||/^PORT_(0[2-9]|1[0-6])$/.test(name),'未知装配图层 '+layer+'，请核实图层名');
   const n=k=>{need(data.filter(d=>d[0]===String(k)).length===1,layer+' 缺少或重复组码 '+k);return num(val(k))};
   for(let [k,v] of data){if(['30','31','38','39','67','210','220'].includes(k))need(num(v)===0,layer+' 必须在模型空间 XY 平面');if(k==='230')need(num(v)===1,'不支持翻转的 DXF 坐标系')}
   const all=groups[name]??=[];need(all.length<512,'单个装配层图元过多');all.push({type,data,val,n,xy:()=>[n(10),n(20)],id:val(5)||null});
  }
  need(sections===1&&units===4,'需要一个 ENTITIES 段和明确的毫米单位（$INSUNITS = 4），未自动缩放');
  const list=k=>groups[k]||[],single=(k,type)=>{const a=list(k);if(!a.length)return null;need(a.length===1&&a[0].type===type,`FB_${k} 应有且仅有一个 ${type}`);return a[0]};
  function ring(set){const body=set.map(r=>'0\n'+r.type+'\n'+r.data.map(([k,v])=>k+'\n'+(k==='8'?'Outline':v)).join('\n')).join('\n');return C.read('0\nSECTION\n2\nENTITIES\n'+body+'\n0\nENDSEC\n0\nEOF')}
  need(list('CAVITY').length,'缺少 FB_CAVITY 内腔层。请按模板设置闭合内壁轮廓');
  const shell=list('CAVITY'),{points,curved}=ring(shell),bounds=C.bounds(points),[l,r,b,t]=bounds;
  let radius=null;
  // Recognize a true rounded rectangle from its four arc centres, sweeps and straight spans.
  const arcs=shell.filter(x=>x.type==='ARC'),lines=shell.filter(x=>x.type==='LINE');
  if(arcs.length===4&&lines.length===4&&shell.length===8){let R=arcs[0].n(40);
   if([[r-R,t-R],[l+R,t-R],[l+R,b+R],[r-R,b+R]].every(([x,y],i)=>arcs.some(f=>near(f.n(40),R)&&near(f.n(10),x)&&near(f.n(20),y)&&near(f.n(50)%360,i*90)&&near(f.n(51)%360,(i+1)*90%360))))radius=R;
  }else if(points.length===4&&C.same(points,C.box(bounds),.000001))radius=0;
  let outer=list('OUTER').length?ring(list('OUTER')).points:null;
  // Preserve the optional reference outline exactly when redrawing the checked layers.
  const exterior=outer?list('OUTER').map(o=>{if(o.type==='LINE')return ['L',...o.xy(),o.n(11),o.n(21)];if(o.type==='ARC')return ['A',...o.xy(),o.n(40),o.n(50),o.n(51)];return null}):null;
  const datum=single('DATUM','POINT')?.xy()||null;
  const pins=list('PIN').map(q=>{need(q.type==='CIRCLE'&&q.n(40)>0,'FB_PIN 只接受正半径圆');return [...q.xy(),q.n(40)]});
  const ribs=list('RIB').map(q=>{need(q.type==='LWPOLYLINE','FB_RIB 需用闭合矩形多段线');let g=ring([q]),box=C.bounds(g.points);need(!g.curved&&g.points.length===4&&C.same(g.points,C.box(box),.000001),'支撑接触面须为与坐标轴平行的矩形');return box});need(ribs.length<=64,'最多读取 64 个接触面');
  const plane=k=>{const q=single(k,'LINE');if(!q)return null;need(near(q.n(20),q.n(21))&&!near(q.n(10),q.n(11)),`FB_${k} 应为水平剖面线`);return q.n(20)};
  const seat=plane('SEAT'),limit=plane('STOP'),limit2=plane('STOP2'),straight=list('ROOT')[0]?.type==='LINE',root=single('ROOT',straight?'LINE':'ARC');
  // A line crossing the seat is an explicit straight profile. Missing data stays unknown.
  if(straight)need(seat!==null&&near(root.n(10),root.n(11))&&Math.min(root.n(20),root.n(21))<seat&&Math.max(root.n(20),root.n(21))>seat,'直柱 FB_ROOT 需用一条穿过 FB_SEAT 高度的竖直剖面线表示');
  else if(root)need(root.n(40)>0&&near(root.n(50),180)&&near(root.n(51),270),'柱根剖面需要 180° 至 270° 的四分之一圆弧');
  const fillet=straight?0:root?.n(40)??null,relief=straight?0:seat!==null&&root?round(seat-root.n(20)+fillet):null;
  need(relief===null||relief>=0,'柱根底部高于支撑面，超出下沉模型范围');
  const stop=seat!==null&&limit!==null?round(limit-seat):null,stop2=seat!==null&&limit2!==null?round(limit2-seat):null;
  const rules={};for(const rule of list('RULE')){need(rule.type==='TEXT','FB_RULE 只读取单行文字');const kv=(rule.val(1)||'').split('=').map(s=>s.trim());let [k,v]=kv;need(kv.length===2&&fields.includes(k)&&!(k in rules),'未知或重复要求 '+k);rules[k]=num(v);need(rules[k]>=0,'规则不得为负值')}
  need(rules.FIX_FEET==null||rules.FIX_FEET===1,'FIX_FEET 仅接受 1，表示锁定四角支撑台');
  need(!(rules.GAP_MIN>rules.GAP_MAX),'间隙上下限颠倒');need([stop,stop2].every(v=>v===null||v>0),'限位净高必须为正');
  const ports=[],count=rules.HAS_PORT??0;
  need((rules.HAS_PORT==null||Number.isInteger(count)&&count>=1&&count<=maxPorts)&&Object.keys(groups).filter(n=>n.startsWith('PORT')).length===count,'FB_PORT 图层数与 HAS_PORT 不符');
  for(let i=0;i<count;i++){
   const name=portLayer(i),group=list(name),data=group.find(q=>q.type==='TEXT'),rect=group.find(q=>q.type==='LWPOLYLINE');
   need(group.length===2&&outer&&data&&rect,`FB_${name} 需要一个侧视矩形和一条尺寸文字`);
   const [v,ref,source,side,mode,...values]=(data.val(1)||'').split('|');
   need(v==='FBP1'&&values.length===portFields.length&&data.data.filter(d=>d[0]==='1').length===1,'接口记录缺失或版本不支持');
   const port={ref,source,side,mode,...Object.fromEntries(portFields.map((k,i)=>[k,num(values[i])]))};portTag(port);
   const g=ring([rect]),b=C.bounds(g.points),floor=elevation(C.bounds(outer)[2],port,count);
   need(!g.curved&&g.points.length===4&&C.same(g.points,C.box(b),.000001),'侧壁开孔轮廓须是闭合的轴对齐矩形');
   port.box=b.map((n,i)=>round(n-(i<2?0:floor)));ports.push(port);
  }
  validatePorts(ports);
  return {...(count?{port:ports[0]}:{}),...(count>1?{extraPorts:ports.slice(1)}:{}),points,bounds,curved,radius,outer,exterior,datum,pins,ribs,seat,fillet,relief,stop,stop2,hasSecond:limit2!==null,rules,entities:Object.fromEntries(Object.entries(groups).map(([k,v])=>['FB_'+k,v.map(d=>d.id)]))};
 }
 function write(p){
  const {bounds:[l,r,b,t],radius:R,datum,pins=[],ribs=[],fillet,relief,stop,stop2,rules={},outer}=p;
  need([l,r,b,t,R].every(Number.isFinite)&&r>l&&t>b&&R>=0&&R*2<Math.min(r-l,t-b),'候选内腔长宽或圆角无效');
  let seq=0x1000,blocks=[];
  function ent(name,layer,cls,...data){const values=[0,name,5,(seq++).toString(16).toUpperCase(),330,base.owner,100,'AcDbEntity',8,'FB_'+layer,100,'AcDb'+cls,...data];blocks.push(values.map((v,i)=>i%2===0?String(v).padStart(3):typeof v==='number'?round(v):v).join('\n'))}
  const line=(k,x,y,u,v)=>ent('LINE',k,'Line',10,x,20,y,30,0,11,u,21,v,31,0);
  const arc=(k,x,y,d,a,z)=>ent('ARC',k,'Circle',10,x,20,y,30,0,40,d,100,'AcDbArc',50,a,51,z);
  const poly=(k,pts)=>ent('LWPOLYLINE',k,'Polyline',90,pts.length,70,1,...pts.flatMap(([x,y])=>[10,x,20,y]));
  const note=(x,y,msg,h=1.45,k='NOTE')=>ent('TEXT',k,'Text',10,x,20,y,30,0,40,h,1,msg,100,'AcDbText');
  function box(k,L,U,B,T,d){if(d===0)return poly(k,C.box([L,U,B,T]));line(k,L+d,B,U-d,B);line(k,U,B+d,U,T-d);line(k,U-d,T,L+d,T);line(k,L,T-d,L,B+d);[[U-d,T-d],[L+d,T-d],[L+d,B+d],[U-d,B+d]].forEach(([x,y],i)=>arc(k,x,y,d,i*90,(i+1)*90))}
  if(outer&&p.exterior?.length&&p.exterior.every(Boolean)){for(const [type,...z] of p.exterior){if(type==='L')line('OUTER',...z);else arc('OUTER',...z)}}else if(outer)poly('OUTER',outer);else if(p.wall>0)box('OUTER',l-p.wall,r+p.wall,b-p.wall,t+p.wall,R+p.wall);
  box('CAVITY',l,r,b,t,R);
  if(datum){const [x,y]=datum;ent('POINT','DATUM','Point',10,x,20,y,30,0);line('NOTE',x-1,y,x+1,y);line('NOTE',x,y-1,x,y+1)}
  for(const [x,y,f] of pins)ent('CIRCLE','PIN','Circle',10,x,20,y,30,0,40,f);
  for(const q of ribs)poly('RIB',C.box(q));
  const sx=r+11,sy=t-10;
  note(l,t+7,'FAR BRIDGE   /   ASSEMBLY STUDY     +Y UP     mm',2.05);
  note(l,t+3.6,'01    PLAN   /   FB_CAVITY   +   FB_DATUM');
  note(l,b-6,'XY: PCB BOUNDING BOX LOWER LEFT TO DATUM. NO ROTATION.',1.32);
  note(l,b-9,'NOMINAL INTERFACES ONLY     /     NOT FOR FABRICATION',1.32);
  if(fillet!=null||stop!=null||p.seat!=null){note(sx,t+3.6,'02    SECTION   /   LOCAL Z DATUM');line('SEAT',sx,sy,sx+18,sy);note(sx+20,sy-.55,'SEAT    Z = 0',1.05);
   if(fillet===0){need(relief===0,'直柱不允许下沉');line('ROOT',sx-.55,sy-1,sx-.55,sy+1.5);note(sx,sy-4.2,'FB_ROOT    /    STRAIGHT PIN    /    LOCAL PROFILE',1.1)}
   else if(fillet!=null&&relief!=null){const u=sx-fillet-.55;arc('ROOT',u+fillet,sy-relief+fillet,fillet,180,270);line('NOTE',u,sy-relief+fillet,u,sy+fillet+1.3);line('NOTE',u+fillet,sy-relief,sx,sy-relief);if(relief>0)line('NOTE',sx,sy-relief,sx,sy);note(sx,sy-4.2,'FB_ROOT    /    QUARTER ARC',1.1)}
   if(stop!=null){line('STOP',sx,sy+stop,sx+8,sy+stop);note(sx,sy+stop+1,'STOP',1.05)}
   if(stop2!=null){line('STOP2',sx+10,sy+stop2,sx+18,sy+stop2);note(sx+10,sy+stop2+1,'STOP 2',1.05)}
  }
  let head=base.head;
  const ports=windows(p),count=ports.length;
  need(!p.extraPorts?.length||p.port,'缺少首个 FB_PORT 开孔');
  if(count){
   need(outer&&rules.HAS_PORT===count,'FB_PORT 数量或外轮廓不完整');validatePorts(ports);
   const record=head.match(/  0\nLAYER\n  5\n39\n[\s\S]*?\n347\n21\n/);
   need(record&&record[0].includes('FB_OUTER'),'缺少 DXF 图层模板');
   const layers=ports.map((a,i)=>record[0].replace('\n39\n','\n'+(0xfe1+i).toString(16).toUpperCase()+'\n').replace('FB_OUTER','FB_'+portLayer(i)).replace(' 62\n8\n',' 62\n4\n'));
   head=head.replace('AcDbSymbolTable\n 70\n13\n  0\nLAYER',`AcDbSymbolTable\n 70\n${13+count}\n  0\nLAYER`).replace(record[0],record[0]+layers.join(''));
   const [A,B,Y,T]=C.bounds(outer),seen=new Set(),bottom=Math.min(...ports.map(a=>elevation(Y,a,count)));
   for(const [i,a] of ports.entries()){
    const edge='BT'.includes(a.side),range=edge?[A,B]:[Y,T],floor=elevation(Y,a,count),layer=portLayer(i);
    if(!seen.has(a.side))poly('NOTE',C.box([...range,floor,floor+a.wall]));
    poly(layer,C.box(a.box.map((n,i)=>i<2?n:n+floor)));
    if(count===1){
     note(range[0],floor+a.wall+3,`04   SIDE ${a.side}    ${a.ref}    +${edge?'X':'Y'} / +Z    ${a.mode.toUpperCase()}`,1.45);
     note(range[0],floor-3.3,portTag(a),.85,layer);
    }else{
     if(!seen.has(a.side))note(range[0],floor+a.wall+3,`04   SIDE ${a.side}    +${edge?'X':'Y'} / +Z`,1.45);
     const y=bottom-4-i*2.6;
     note(A,y,`FB_${layer}`,.85);note(A+12,y,portTag(a),.85,layer);
     note(a.box[0],floor+(a.box[2]+a.box[3])/2-.45,a.ref,1);
    }
    seen.add(a.side);
   }
  }else need(rules.HAS_PORT==null,'缺少 FB_PORT 开孔信息');
  note(sx,sy-12,'03    REQUIREMENTS   /   mm');let j=0;
  for(const [k,v] of Object.entries(rules))note(sx,sy-17-(j++)*3.6,k+'='+round(v),1.7,'RULE');
  const bottom=p.port?Math.max(45,17+j*3.6):45;
  note(sx,sy-bottom,'TOL = SYMMETRIC DEVIATION',1.2);note(sx,sy-bottom-3,'SPLIT = THICKNESS BOUNDARY',1.2);
  return [head,...blocks,base.tail].join('\n').replace(/\r?\n/g,'\r\n');
 }
 return {read,write,need,round,portTag,windows,maxPorts,validatePorts};
})();
if(typeof module!=='undefined')module.exports=fbCaseCAD;
