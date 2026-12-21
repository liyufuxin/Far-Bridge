const $=id=>document.getElementById(id),fmt=(n,k=2)=>(n>0?'+':'')+n.toFixed(k);
let drawing,revision,selected,report,serial=0;
const circle=(x,y,r,attributes)=>`<circle cx="${x}" cy="${y}" r="${r}" ${attributes}/>`;
const grid=id=>`<defs><pattern id="${id}" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" stroke="#659995" opacity=".23" fill="none"/></pattern></defs><rect width="100%" height="100%" fill="url(#${id})"/>`;
function detail(p,d){
 const scale=83/Math.max(p.r+Math.hypot(p.dx,p.dy)/2,d/2+Math.hypot(p.dx,p.dy)/2),x=175+p.dx*scale/2,y=105-p.dy*scale/2;
 const cx=350-x,cy=210-y,r=p.r*scale;
 $('zoom').innerHTML=grid('closegrid')+`<defs><mask id="spill" maskUnits="userSpaceOnUse" x="0" y="0" width="350" height="210"><rect width="350" height="210" fill="white"/>${circle(x,y,r,'fill="black"')}</mask></defs>`+circle(x,y,r,'fill="#225052"')+circle(cx,cy,d*scale/2,'fill="#ecb75f"')+circle(cx,cy,d*scale/2,'fill="#ff574e" mask="url(#spill)"')+circle(x,y,r,'fill="none" stroke="white" stroke-width="1.6"')+`<path d="M${cx-6} ${cy}h12m-6 -6v12" stroke="#12343a" stroke-width="2"/>`+circle(x,y,3,'fill="#fff" stroke="#17343a"');
 $('title').textContent=p.id+' · '+p.state;$('gap').textContent=fmt(p.gap,3)+' mm';$('gap').style.color=p.gap<=0?'#a33722':'#146759';
 $('stats').innerHTML=`孔径 Ø${(p.r*2).toFixed(3)} mm　销径 Ø${d.toFixed(3)} mm<br>孔心相对销心　X ${fmt(p.dx,3)}　Y ${fmt(p.dy,3)} mm<br>与 EDA 比较　${p.changes.length?p.changes.map(k=>k+' '+fmt(p.delta[['X','Y','孔径'].indexOf(k)],5)+' mm').join(' / '):'孔位和孔径一致'}`;
}
function paint(){
 const {rows,edges,diameter}=report;
 const [l,r,b,t]=edges.map(e=>e.cad),left=Math.min(l,0,...rows.map(p=>p.x-p.r)),bottom=Math.min(b,0,...rows.map(p=>p.y-p.r)),right=Math.max(r,60,...rows.map(p=>p.x+p.r)),top=Math.max(t,40,...rows.map(p=>p.y+p.r));
 const s=Math.min(560/(right-left),360/(top-bottom)),X=x=>320+s*(x-(left+right)/2),Y=y=>207-s*(y-(top+bottom)/2);
 const diff=edges.filter(e=>e.changed);
 let img=grid('pcbgrid')+`<rect x="${X(l)}" y="${Y(t)}" width="${s*(r-l)}" height="${s*(t-b)}" fill="#174f50" fill-opacity=".8" stroke="${diff.length?'#ff7661':'#73cbb2'}" stroke-width="3"/><rect x="${X(0)}" y="${Y(40)}" width="${60*s}" height="${40*s}" fill="none" stroke="#9de5ff" stroke-dasharray="5 6"/><g fill="#a7d4cc" text-anchor="middle"><text x="320" y="196" font-size="22" letter-spacing="4">FAR BRIDGE</text><text x="320" y="226" font-size="16">${(r-l).toFixed(3)} × ${(t-b).toFixed(3)} mm</text></g>`;
 $('rows').replaceChildren();
 rows.forEach((p,i)=>{
  const x=X(p.x),y=Y(p.y),ink=p.gap<0?'#ff796c':p.gap===0?'#ffcd73':'#8ee2ca';
  img+=`<g role="button" tabindex="0" aria-label="${p.id} ${p.state}">${circle(x,y,Math.max(26,p.r*s+6),'fill="transparent" stroke="'+(i===selected?ink:'none')+'" stroke-width="3"')}${circle(x,y,p.r*s,'fill="#102f35" stroke="'+ink+'" stroke-width="2"')}${circle(X(p.px),Y(p.py),diameter*s/2,'fill="#ecb75f" opacity=".9"')}${circle(X(p.ref[0]),Y(p.ref[1]),p.ref[2]*s,'fill="none" stroke="#9de5ff" stroke-dasharray="3 3"')}<text x="${x+(x>320?-49:49)}" y="${y+6}" fill="${ink}" text-anchor="middle" font-size="19" font-weight="bold">${p.id}</text></g>`;
  const btn=document.createElement('button');btn.innerHTML=`<b>${p.id} · ${p.state}</b><span>${fmt(p.gap,3)} mm</span>`;btn.dataset.alert=p.gap<=0;btn.setAttribute('aria-pressed',i===selected);btn.onclick=()=>{selected=i;paint()};$('rows').append(btn);
 });
 $('board').innerHTML=img;
 $('board').querySelectorAll('g[role]').forEach((g,i)=>{g.onclick=()=>{selected=i;paint()};g.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')g.onclick()}});
 $('summary').textContent=`${rows.filter(p=>p.gap<0).length} 处干涉　${rows.filter(p=>p.gap===0).length} 处相切`;
 $('edge').textContent=diff.length?'板框差异　'+diff.map(e=>e.name+fmt(e.delta,4)+' mm').join('、'):'板框与 EDA 基准一致';
 detail(rows[selected],diameter);
}
function clearResult(msg){report=null;$('message').textContent=msg;for(const id of ['board','zoom','rows','edge','stats','summary','title','gap'])$(id).replaceChildren();$('save').disabled=true}
function update(){if(!drawing)return;try{report=inspectView(drawing,$('diam').valueAsNumber);$('save').disabled=false;$('message').textContent='';paint()}catch(e){clearResult(e.message)}}
function select(d,i,name,focus){serial++;drawing=d;revision=i;selected=focus??d.views.reduce((a,p,j)=>p.r-Math.hypot(p.x-p.px,p.y-p.py)<d.views[a].r-Math.hypot(d.views[a].x-d.views[a].px,d.views[a].y-d.views[a].py)?j:a,0);$('name').textContent=name;Array.from($('tabs').children).forEach((b,k)=>b.setAttribute('aria-pressed',i===k));$('fix').disabled=i===0;update()}
Array.from($('tabs').children).forEach((b,i)=>b.onclick=()=>select(drawings[i],i,`PCB_V${i+1}.dxf`));
$('fix').onclick=()=>select(drawings[0],0,'V1 基准复检 · 未改动原图',selected);
$('diam').oninput=update;$('pick').onclick=()=>$('file').click();
$('file').onchange=async e=>{const file=e.target.files[0];if(!file)return;e.target.value='';const token=++serial;try{if(file.size>10*1024*1024)throw Error('请使用 10 MB 以内的文本 DXF');const text=await file.text();if(token===serial)select(resolveDrawing(sample,text),-1,file.name)}catch(err){if(token===serial){drawing=null;clearResult(err.message);$('name').textContent='导入失败';$('fix').disabled=true;for(const b of $('tabs').children)b.setAttribute('aria-pressed',false)}}};
$('save').onclick=()=>{if(!report)return;const a=document.createElement('a');a.download='FB-01-review.json';a.href=URL.createObjectURL(new Blob([JSON.stringify({version:FB_VERSION,file:$('name').textContent,unit:'mm',assumptions:document.querySelector('footer').textContent,...report},null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('tabs').children[1].click();
