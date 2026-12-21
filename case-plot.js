'use strict';
const fbMatePlot=(()=>{
 const ink='#1e4155',blue='#296887',pale='#d9eaef',brown='#b06437',sand='#f3dfc6',red='#bf4b30',mint='#0b7b6b',soft='#647e88';
 const dot=(x,y,r,c='white',s='none',w=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`;
 const line=(x,y,u,v,c,w=1,d='')=>`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${d||'none'}"/>`;
 const box=(x,y,w,h,c,s='none',r=0)=>`<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${Math.max(0,h)}" rx="${r}" fill="${c}" stroke="${s}" stroke-width="1.45"/>`;
 const tx=(x,y,t,c=ink,z=15,a='middle')=>`<text x="${x}" y="${y}" font-size="${z}" fill="${c}" text-anchor="${a}" font-weight="500">${String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}</text>`;
 function plan(d){const {shell:s,g,results:{xy}}=d,[l,r,b,t]=contour.bounds([...s.points,...g.outline,...(s.outer||[])]),k=Math.min(372/(r-l),296/(t-b)),X=x=>206+k*(x-(l+r)/2),Y=y=>174-k*(y-(t+b)/2),polygon=(p,c,u,w=1.4)=>`<polygon points="${p.map(([x,y])=>X(x)+','+Y(y)).join(' ')}" fill="${c}" stroke="${u}" stroke-width="${w}"/>`;
  const shell=()=>polygon(s.points,'white',brown),pcb=(width=1.4)=>`<path d="${contour.facePath(g.outline,g.cutouts,X,Y)}" fill-rule="evenodd" fill="${pale}" stroke="${blue}" stroke-width="${width}"/>`,holes=g.holes.map(o=>dot(X(o.x),Y(o.y),o.r*k,'white',blue,1)).join('');
  const wire=g.top.slice(0,2400).map(o=>line(X(o.x),Y(o.y),X(o.u),Y(o.v),'#9ebfc9',o.w*k)).join('');
  let art=(s.outer?polygon(s.outer,sand,'#d7ab80'):'')+shell()+pcb()+wire+holes+s.pins.map(([x,y,r])=>dot(X(x),Y(y),k*r,sand,brown)).join('')+s.ribs.map(([l,r,b,t])=>box(X(l),Y(t),k*(r-l),k*(t-b),'#efbd8499',brown)).join('');
  if(!xy.at)return tx(310,160,'缺少 FB_DATUM，无法叠合板图',soft,19)+tx(310,194,'在内腔图上标出 PCB 外接框的左下角。',soft);
  const [cx,cy]=xy.at,cc=xy.value<0?red:mint,px=X(cx),py=Y(cy),mx=507,my=168;
  const u=xy.wall||xy.at,scale=Math.min(17,92/Math.max(.01,k*(Math.abs(xy.value)+.2))),sx=(px+X(u[0]))/2,sy=(py+Y(u[1]))/2;
  art+=line(px,py,422,my,cc,1.35,'4 5')+dot(px,py,11,'#ffffff55',cc,2.3)+dot(px,py,3,cc);
  art+=`<clipPath id="mcZoom">${dot(mx,my,95)}</clipPath><g clip-path="url(#mcZoom)">${dot(mx,my,97,sand)}<g transform="translate(${mx},${my}) scale(${scale}) translate(${-sx},${-sy})">${polygon(s.points,xy.value>=0?'#97d8c7':'white',brown,1.8/scale)}${pcb(1.8/scale)}${polygon(s.points,'none',brown,1.7/scale)}${line(px,py,X(u[0]),Y(u[1]),cc,3/scale)}${dot(px,py,3.8/scale,blue)}${dot(X(u[0]),Y(u[1]),3.8/scale,brown)}</g></g>`+dot(mx,my,95,'none','#cdd8dc',1.5)+tx(mx,46,'局部放大',soft)+tx(mx,297,xy.value<0?'板角越过内壁':xy.value===0?'板边接触内壁':'板边与内壁分离',cc,17);
  return art;
 }
 function section(d){const {shell:s,results:{seat:{items}}}=d,m=items[0];if(!m||m.lift==null)return tx(310,170,m?.why||'缺少定位柱或装配基准',soft,19);
  const R=s.fillet,off=s.relief,H=d.board.thickness,k=Math.min(280/(m.r+R*3),232/((H||0)+m.lift+off+R+.3)),x=300,y=248,xx=x+m.r*k,edge=xx+m.radial*k,root=xx+R*k,face=root+.4*R*k,base=y+off*k,meet=y-m.lift*k;
  let art=`<path d="M ${x} 57 H${xx} V${base-R*k} A${R*k} ${R*k} 0 0 0 ${root} ${base} H${face} V${y} H601 V312 H${x} Z" fill="${sand}" stroke="${brown}" stroke-width="2"/>`;
  if(H)art+=box(edge,meet-H*k,602-edge,H*k,pale,blue);else art+=line(edge,meet,602,meet,blue,2.5);
  if(m.lift>0)art+=box(face,meet,600-face,y-meet,'#fbdfd5');
  art+=line(x,28,x,323,soft,1.1,'6 5')+line(39,y,606,y,soft,1.3,'5 5')+line(face,y,601,y,brown,2.7)+tx(553,277,'支撑面',brown)+tx((xx+x)/2,127,'定位柱',brown,16)+tx(550,meet-25,H?'PCB':'板底',blue,17)+dot(edge,meet,5,m.lift?red:mint)+line(edge,meet,233,171,m.lift?red:mint,1.4)+line(233,171,67,171,m.lift?red:mint,1.4)+tx(68,152,m.lift?'孔口提前接触':'孔口让开柱根',m.lift?red:mint,18,'start')+tx(70,199,'R'+fbMate.dimension(R)+'   /   下沉 '+fbMate.dimension(off),soft,14,'start')+tx(70,67,'局部剖面',ink,18,'start');return art;
 }
 function support(d){const {shell:s,g,results:{rib:q}}=d;if(!s.ribs.length||!q.lines)return tx(310,170,'缺少接触面或装配基准',soft,19);
  const [l,r,b,t]=contour.bounds(s.ribs.flatMap(p=>contour.box(p))),k=Math.min(540/(t-b),218/(r-l),35),X=y=>310+(y-(b+t)/2)*k,Y=x=>164+(x-(l+r)/2)*k;
  let art=box(10,33,600,257,'#f3f7f8','#e7edef',9)+`<clipPath id="mcBand">${box(11,34,598,255,'#fff')}</clipPath><g clip-path="url(#mcBand)">`;
  for(const [u,v,i,j] of s.ribs)art+=box(X(i),Y(u),k*(j-i),k*(v-u),'#e8bc89',brown);
  for(const o of g.bottom){const risk=s.ribs.some(rect=>fbMate.lineBox([o.x,o.y],[o.u,o.v],rect)-o.w/2<(q.goal||0));art+=line(X(o.y),Y(o.x),X(o.v),Y(o.u),risk?red:blue,Math.max(.75,k*o.w))}
  for(const o of g.vias){const risk=s.ribs.some(([l,r,b,t])=>Math.hypot(Math.max(l-o.x,0,o.x-r),Math.max(b-o.y,0,o.y-t))-o.w/2<(q.goal||0));art+=dot(X(o.y),Y(o.x),k*o.w/2,risk?red:blue)+dot(X(o.y),Y(o.x),k*o.d/2)}
  for(const p of q.keys){let x=X(p.y),y=Y(p.x);art+=line(x,y,x,y+46,ink,1.4)+dot(x,y,5,ink,'white',2)+tx(x+(g.bottom.some(o=>Math.abs(X(o.y)-x)<25&&Math.min(Y(o.x),Y(o.u))<y+66&&Math.max(Y(o.x),Y(o.u))>y+52)?-14:0),y+65,p.ref,ink,15)}
  return art+'</g>'+tx(310,318,'顶视图顺时针旋转 90°　 /　 按键中心 '+q.keys.filter(z=>z.in).length+' / '+q.keys.length,soft,15);
 }
 function ranges(d){const a=d.results.limit;if(!a.groups.length)return tx(310,170,a.why,soft,18);const [l,h]=a.goal,b=Math.min(...a.groups.map(o=>o.low),l,0),t=Math.max(...a.groups.map(o=>o.high),h,.01),X=v=>60+(v-b)/(t-b)*494;
  let art=box(X(l),58,X(h)-X(l),199,'#deeee9','none',5)+tx(310,33,'要求间隙   '+fbMate.dimension(l)+' – '+fbMate.dimension(h)+' mm',mint,17);
  for(let j=0;j<=5;j++){const v=b+j*(t-b)/5;art+=line(X(v),57,X(v),257,'#cedbdc',1,'5 5')+tx(X(v),281,v.toFixed(2),soft,14)}
  a.groups.forEach(({low,high,stop,ok},i)=>{const y=a.groups.length===1?161:114+i*93,col=ok?mint:red;art+=line(X(low),y,X(high),y,col,9)+dot(X(low),y,7,col)+dot(X(high),y,7,col)+tx((X(low)+X(high))/2,y-22,'净高 '+fbMate.dimension(stop),ink,16)+tx(X(low),y+29,fbMate.dimension(low),col,16)+tx(X(high),y+29,fbMate.dimension(high),col,16)});return art;
 }
 return (d,i)=>`<svg viewBox="0 0 620 342" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${['板框和内腔','柱根与孔口','支撑筋透视','公差带'][i]}">${[plan,section,support,ranges][i](d)}</svg>`;
})();
