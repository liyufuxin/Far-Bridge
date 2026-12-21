'use strict';
// Adapters return the same millimetre / Y-up representation used by the viewer.
const fbFormats=(()=>{
 const shape=typeof module==='undefined'?contour:require('./outline').contour;
 const must=(ok,why)=>{if(!ok)throw Error(why)};
 const num=x=>{must((typeof x==='number'||typeof x==='string'&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x))&&Number.isFinite(+x)&&Math.abs(+x)<1e6,'坐标或尺寸不完整');return +x};
 const size=x=>{const v=num(x);must(v>0&&v<1e4,'尺寸超出可读范围');return v};
 const key=s=>{must(typeof s==='string'&&s.length<=240&&!/[\0-\x1f]/.test(s),'网络名或焊盘编号不合法');return s};
 const round=v=>+v.toFixed(6),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const layerName=id=>id===1?'顶层':id===2?'底层':'内层 '+(id-14);
 function builder(format){
  const lines=[],pads=[],vias=[],mounting=[],edges=[],omissions=new Map();let loop=null,curved=false;
  const skip=(s,n=1)=>omissions.set(s,(omissions.get(s)||0)+n);
  function edge(points){must(!loop&&points.length>=2&&edges.length<2048,'仅支持一个外轮廓，请移除拼板或独立开槽。');edges.push(points)}
  function polygon(points){must(!loop&&!edges.length,'仅支持单个闭合外框，检测到多个轮廓。');loop=shape.clean(points)}
  function circle(c,r){const arr=[];shape.curve(arr,...c,size(r),0,2*Math.PI);polygon(arr);curved=true}
  function arc(a,m,b){const [x,y]=a,dx=m[0]-x,dy=m[1]-y,ex=b[0]-x,ey=b[1]-y,det=2*(dx*ey-dy*ex);must(Math.abs(det)>1e-9,'板框圆弧退化');
   const h=dx*dx+dy*dy,k=ex*ex+ey*ey,cx=x+(h*ey-k*dy)/det,cy=y+(dx*k-ex*h)/det,ang=p=>Math.atan2(p[1]-cy,p[0]-cx),start=ang(a);
   let sweep=ang(b)-start;if(det>0&&sweep<0)sweep+=2*Math.PI;if(det<0&&sweep>0)sweep-=2*Math.PI;
   const out=[];shape.curve(out,cx,cy,Math.hypot(x-cx,y-cy),start,sweep);out.push(b);edge(out);curved=true;
  }
  const line=(layer,net,[x,y],[u,v],w)=>{if(!layer)return skip('未知铜层直线');lines.push({layer,net:key(net),x,y,u,v,w:size(w)})};
  const pad=(layer,net,id,[x,y],w,h,angle,ellipse)=>{if(!layer)return skip('未知铜层焊盘');pads.push({layer,net:key(net),id:key(id),x,y,w:size(w),h:size(h),angle:num(angle),round:ellipse})};
  const via=([x,y],w,d,net)=>{must(size(d)<size(w),'过孔孔径须小于外径');vias.push({x,y,w,d,net:key(net),through:true})};
  function hole([x,y],diameter){mounting.push({x,y,r:size(diameter)/2,id:'P'+(mounting.length+1)})}
  function finish(thickness=null){
   must(loop||edges.length,'没有读到板框。KiCad 请使用 Edge.Cuts，标准版请使用 BoardOutline 层。');
   const poly=loop||shape.joinEdges(edges),[l,r,b,t]=shape.bounds(poly),move=([x,y])=>[round(x-l),round(y-b)],outline=shape.clean(poly.map(move));
   must(lines.length+pads.length+vias.length>0,'没找到可用于预览的铜层走线、焊盘或过孔。');
   must(lines.length+pads.length+vias.length<=15000&&mounting.length<=500,'最多支持 15000 个铜图元和 500 个安装孔。');
   const copper=typeof module==='undefined'?bridgeCopper:require('./copper');const inside=copper.geometry(outline);
   for(const o of [...lines,...vias,...pads,...mounting]){[o.x,o.y]=move([o.x,o.y]);if(o.u!=null){[o.u,o.v]=move([o.u,o.v]);must(inside.contained(o.x,o.y,o.u,o.v),'有走线超出板框，请核对外轮廓。')}else if(o.through)must(inside.inside(o.x,o.y),'过孔中心超出板框。')}
   for(let i=pads.length-1;i>=0;i--)if(!inside.inside(pads[i].x,pads[i].y)){pads.splice(i,1);skip('中心在板外的焊盘')}
   const ids=[...new Set([...lines,...pads].map(o=>o.layer))];must(ids.length>0,'未找到可用铜层。');
   const layers=ids.sort((a,b)=>(a===2?999:a)-(b===2?999:b)).map(id=>({id,name:layerName(id)}));
   return {format,outline,curved,mounting,lines,pads,vias,letters:[],silk:[],layers,thickness,skipped:[...omissions.values()].reduce((a,b)=>a+b,0),omitted:Object.fromEntries(omissions),external:true,origin:[l,b],notes:['只读预览。外框左下角为相对原点，未读取丝印、三维模型或铺铜形状。']};
  }
  return {line,pad,via,hole,edge,polygon,circle,arc,skip,finish};
 }
 // Iterative reader keeps quoted net names and ignores comments, even inside nested footprints.
 function sexpr(text){
  const root=[],stack=[root];let count=0,i=0;while(i<text.length){let c=text[i++];if(/\s/.test(c))continue;if(c===';'||c==='#'){while(i<text.length&&text[i]!=='\n')i++;continue}
   must(++count<1350000&&stack.length<100,'KiCad 文件过于复杂。');const cur=stack.at(-1);
   if(c==='('){const node=[];cur.push(node);stack.push(node)}else if(c===')'){must(stack.length>1,'KiCad 括号不匹配');stack.pop()}
   else if(c==='"'){let value='';for(;i<text.length;i++){c=text[i];if(c==='"')break;if(c==='\\')c=text[++i];value+=c}must(i++<text.length,'字符串未闭合');cur.push(value)}
   else {const start=i-1;while(i<text.length&&!/[\s()]/.test(text[i]))i++;cur.push(text.slice(start,i))}
  }must(root.length===1&&stack.length===1&&root[0]?.[0]==='kicad_pcb','请选择 KiCad 的 .kicad_pcb 板图。');return root[0];
 }
 function kicad(text){
  const root=sexpr(text),b=builder('KiCad PCB'),nets=new Map([['0','']]);
  const get=(o,name)=>o?.find?.(a=>Array.isArray(a)&&a[0]===name),val=(o,name)=>get(o,name)?.[1],pt=v=>[num(v?.[1]),-num(v?.[2])];
  const layer=s=>s==='F.Cu'?1:s==='B.Cu'?2:/^In([1-9]|[12]\d|3[0-2])\.Cu$/.test(s)?14+parseInt(s.slice(2)):null;
  for(const o of root)if(o[0]==='net'&&o.length>=3){const id=o[1];must(!nets.has(id)||nets.get(id)===o[2],'KiCad 网络编号重复');nets.set(id,key(o[2]))}
  function net(o){const n=get(o,'net');if(!n)return '';if(nets.has(n[1])){must(n[2]===undefined||nets.get(n[1])===n[2],'网络名与编号不符');return nets.get(n[1])}if(n[2]!==undefined)return key(n[2]);must(!/^\d+$/.test(n[1]),'找不到网络编号 '+n[1]);return key(n[1])}
  for(const o of root){if(!Array.isArray(o))continue;const kind=o[0],on=val(o,'layer'),l=layer(on),xy=k=>pt(get(o,k));
   if(on==='Edge.Cuts'){
    if(kind==='gr_rect'){const [x,y]=xy('start'),[u,v]=xy('end');b.polygon([[x,y],[u,y],[u,v],[x,v]])}
    else if(kind==='gr_line')b.edge([xy('start'),xy('end')]);
    else if(kind==='gr_circle'){const c=xy('center');b.circle(c,dist(c,xy('end')))}
    else if(kind==='gr_poly')b.polygon(get(o,'pts').slice(1).map(e=>{must(e[0]==='xy','板框多边形含不支持的弧线');return pt(e)}));
    else if(kind==='gr_arc'&&get(o,'mid'))b.arc(xy('start'),xy('mid'),xy('end'));
    else throw Error('暂不支持该 Edge.Cuts 图元。请使用闭合直线、三点弧、矩形或圆。');
   }else if(kind==='segment')b.line(l,net(o),xy('start'),xy('end'),num(val(o,'width')));
   else if(kind==='via'){
    const ls=get(o,'layers');if(o.includes('blind')||o.includes('micro')||!ls?.includes('F.Cu')||!ls.includes('B.Cu')||!val(o,'drill'))b.skip('非贯通过孔或缺孔径');else b.via(xy('at'),num(val(o,'size')),num(val(o,'drill')),net(o));
   }else if(kind==='zone'||kind==='arc'||(kind.startsWith('gr_')&&l))b.skip(kind==='zone'?'铜区或禁布区':kind==='arc'?'圆弧走线':'铜层图形');
   else if(kind==='footprint'||kind==='module'){
    const at=get(o,'at'),[x,y]=pt(at),angle=num(at[3]??0)*Math.PI/180;
    const ref=o.find(e=>e[0]==='property'&&e[1]==='Reference')?.[2]||o.find(e=>e[0]==='fp_text'&&e[1]==='reference')?.[2]||'';
    for(const pad of o){if(!Array.isArray(pad))continue;if(val(pad,'layer')==='Edge.Cuts')throw Error('封装带独立板框切口，暂不支持。');if(pad[0]!=='pad')continue;
     const pos=get(pad,'at'),[dx,dy]=pt(pos),point=[x+dx*Math.cos(angle)-dy*Math.sin(angle),y+dx*Math.sin(angle)+dy*Math.cos(angle)];
     const drill=get(pad,'drill');if(pad[2]==='np_thru_hole'&&drill&&drill[1]!=='oval'&&!get(drill,'offset')){b.hole(point,num(drill[1]));continue}
     if(pad[2]!=='smd'||!['rect','circle','oval','roundrect'].includes(pad[3])){b.skip('通孔或异形焊盘');continue}
     const ls=get(pad,'layers')?.slice(1).map(layer).filter(Boolean)||[],sz=get(pad,'size');
     if(ls.length!==1){b.skip('跨层焊盘');continue}
     b.pad(ls[0],net(pad),ref?ref+'.'+pad[1]:pad[1],point,num(sz?.[1]),num(sz?.[2]),num(pos[3]??0),['oval','circle'].includes(pad[3]));
    }
   }
  }
  const thick=val(get(root,'general'),'thickness');const board=b.finish(thick?size(thick):null);board.notes.push('圆角矩形和长圆焊盘按矩形和椭圆近似。');return board;
 }
 // EasyEDA Standard uses 10 mil per drawing unit. Footprint geometry is already in board coordinates.
 function standard(text){
  let obj;try{obj=JSON.parse(text)}catch{throw Error('无法解析 JSON，请导出嘉立创标准版 PCB 源文件。')}
  if(typeof obj?.dataStr==='string')obj=JSON.parse(obj.dataStr);else if(obj?.dataStr?.shape)obj=obj.dataStr;
  must(String(obj?.head?.docType)==='3'&&Array.isArray(obj.shape),'请选择嘉立创标准版 PCB 源文件（docType 3），不能使用原理图或检测报告。');
  const b=builder('嘉立创标准版 PCB'),mm=v=>round(num(v)*.254),point=(x,y)=>[mm(x),-mm(y)];
  const layer=id=>id==='1'?1:id==='2'?2:+id>=21&&+id<=52?+id-6:null;
  function parse(s,ref='',depth=0){must(typeof s==='string'&&depth<3,'封装格式异常');
   if(s.startsWith('LIB~')){const parts=s.split('#@$'),label=parts.find(x=>x.startsWith('TEXT~P~'))?.split('~')[10]||'';for(const sub of parts.slice(1))if(sub)parse(sub,label,depth+1);return}
   const a=s.split('~'),kind=a[0];
   if(kind==='TRACK'){
    const id=a[2],l=layer(id);if(!l&&id!=='10')return;const nums=a[4].trim().split(/[,\s]+/);must(nums.length%2===0&&nums.length>=4,'标准版 TRACK 端点数异常');
    const points=[];for(let j=0;j<nums.length;j+=2)points.push(point(nums[j],nums[j+1]));
    if(id==='10'){if(dist(points[0],points.at(-1))<1e-7)b.polygon(points);else b.edge(points)}else for(let i=1;i<points.length;i++)b.line(l,a[3],points[i-1],points[i],mm(a[1]));
   }else if(kind==='CIRCLE'&&a[5]==='10')b.circle(point(a[1],a[2]),mm(a[3]));
   else if(kind==='RECT'&&a[5]==='10'){const [x,y]=point(a[1],a[2]),w=mm(a[3]),h=mm(a[4]);must(!Number(a[8]),'暂不支持旋转板框');b.polygon([[x,y],[x+w,y],[x+w,y-h],[x,y-h]])}
   else if(kind==='ARC'&&a[2]==='10'||kind==='SOLIDREGION'&&a[1]==='10')throw Error('标准版目前支持直线闭合板框和整圆，请将轮廓转为折线。');
   else if(kind==='VIA')b.via(point(a[1],a[2]),mm(a[3]),2*mm(a[5]),a[4]);
   else if(kind==='HOLE')b.hole(point(a[1],a[2]),2*mm(a[3]));
   else if(kind==='PAD'){
    if(!['RECT','ELLIPSE','OVAL'].includes(a[1])||+a[9]>0||a[6]==='11'){b.skip('通孔或异形焊盘');return}
    b.pad(layer(a[6]),a[7],ref?ref+'.'+a[8]:a[8],point(a[2],a[3]),mm(a[4]),mm(a[5]),-num(a[11]||0),a[1]!=='RECT');
   }else if(['COPPERAREA','SOLIDREGION','ARC','CIRCLE','RECT','SVGNODE'].includes(kind))b.skip('铜区、弧线或图形');
  }
  obj.shape.forEach(s=>parse(s));const board=b.finish();board.notes.push('标准版长度按 0.254 mm / 单位换算，板厚请手动填写。长圆焊盘显示为椭圆。');return board;
 }
 function read(name,text,placement=null){
  if(/\.kicad_pcb$/i.test(name))return kicad(text);
  if(/\.json$/i.test(name))return standard(text);
  const copper=typeof module==='undefined'?bridgeCopper:require('./copper');
  const board=copper.standalone(text,placement);board.format=placement?'嘉立创专业版 V3':'嘉立创专业版 PCB';
  board.notes=['显示已保存的铺铜计算结果，未重新计算 DRC 或网络连通性。专有彩色丝印与加密资源未解析。'];
  if(board.cutouts?.length)board.notes.push(`识别 ${board.cutouts.length} 个板内镂空，来自多层无网络实心填充的闭合轮廓。按路径预览，未补偿加工刀径，安装孔边距取外框与已识别镂空的最近边界。`);
  if(placement?.mountingRefs)board.mountingRefs=placement.mountingRefs;
  if(placement?.componentModels)board.componentModels=placement.componentModels;
  if(placement){
   board.external=true;
   board.boardNumber=placement.number;
   board.notes.push('焊盘按常见形状预览，忽略每轴不超过 0.01 mil 的偏移。',...(placement.notes||[]));
  }
  const drill=board.pads.filter(p=>p.drill);
  if(drill.length)board.notes.push('含 '+drill.length+' 个金属化通孔焊盘，双面共用，只计一次，未当作安装孔。');
  return board;
 }
 return {read,standard,kicad};
})();
if(typeof module!=='undefined')module.exports=fbFormats;
