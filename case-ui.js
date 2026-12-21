'use strict';
const fbEnclosure=(()=>{
 const $=id=>document.getElementById(id),el=k=>$('mt'+k),dlg=$('mate'),num=(x,n=3)=>x==null?'待补':(n===2||(+x!==0&&Math.abs(+x)<0.5*10**-n)?fbMate.dimension(+x,n):(+x).toFixed(n)).replace('-','−'),plus=x=>x==null?'待补':(x>0?'+':'')+num(x),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),tone=v=>v==null?'wait':v?'pass':'risk',msg=(k,x)=>el(k).textContent=x,show=(k,v)=>el(k).hidden=!v,labels=['板框与内壁','定位柱落座','支撑筋避让','限位与公差'];
 let pcb=null,source=null,proposal=null,index=0,current=0,ticket=0;
 const active=()=>current?proposal:source;
 async function hash(buf){if(!globalThis.crypto?.subtle)return null;return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),n=>n.toString(16).padStart(2,'0')).join('')}
 function save(name,bytes,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type}));a.download=name;dlg.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);msg('Msg','已请求下载 '+name);el('Msg').style.color='#087568'}
 const row=(x,y)=>`<div class="mcRow"><span>${esc(x)}</span><b>${esc(y)}</b></div>`;
 function info(){const d=active()?.d??null,[l,r,b,t]=contour.bounds(pcb.outline),s=d?.shell,h=s?.bounds;
  el('Sources').innerHTML=`<div><b>${esc(pcb.packageName||pcb.boardSource?.name||pcb.format)}</b><span>${esc(pcb.boardSource?.board||'PCB')}　${num(r-l)} × ${num(t-b)}　板厚 ${num(pcb.thickness,2)}</span></div><div><b>${esc(active()?.name||'等待 DXF')}</b><span>${s?`内腔 ${num(h[1]-h[0],2)} × ${num(h[3]-h[2],2)}　${s.radius!=null?'R'+num(s.radius,2):'异形轮廓'}　${esc(active().origin)}`:'外部图纸或自定尺寸'}</span></div>`;
  msg('Title',d?'装配联合检查':'把板图和外壳放在一起');show('Report',!!d);show('Main',!!d);show('Empty',!d);show('Read',!!d);if(!d)return;
  const res=Object.values(d.results),a=res[index],ok=a.ok,missing=!s.datum&&index<3;msg('Info',res.filter(z=>z.ok===false).length+' 项需调整　·　'+res.filter(z=>z.ok===true).length+' 项满足　·　'+res.filter(z=>z.ok==null).length+' 项待核');
  el('Tabs').innerHTML=labels.map((str,i)=>`<button data-mt="${i}" aria-pressed="${index===i}" class="${index===i?'active':''}"><small>0${i+1}</small>${str}<i class="${tone(res[i].ok)}" aria-label="${res[i].ok==null?'待核':res[i].ok?'满足':'需调整'}"></i></button>`).join('');
  msg('Fig',['顶视叠图','孔口与柱根','X 眼 · 底面投影','极限间隙'][index]);msg('Legend',['蓝色为 PCB　 /　 铜色为外壳　 /　 圆内为局部放大','蓝色为 PCB　 /　 铜色为定位柱　 /　 虚线为支撑基准','铜色为支撑接触面　 /　 仅检查底层直线与过孔外盘','浅绿色为目标范围　 /　 按图示公差独立叠加'][index]);el('Plot').innerHTML=fbMatePlot(d,index);
  msg('Status',ok==null?'待核对':ok?'满足本项':'需调整');el('Status').className=tone(ok);el('Value').className=tone(ok);
  let v='待补',data='',tip='',metric='',unit=true;
  if(index===0){metric=a.approx?'已发现越界量（采样）':'板边最小名义间隙';v=plus(a.value);data=row('内腔净尺寸',num(h[1]-h[0],2)+' × '+num(h[3]-h[2],2))+row('板框外接尺寸',num(d.board.width)+' × '+num(d.board.height))+row('板框左下角基准',s.datum?s.datum.map(x=>num(x)).join(' , '):'待补')+row('最小要求',s.rules.EDGE_MIN!=null?'≥ '+num(s.rules.EDGE_MIN,2):'待补');tip=a.value<0?'蓝色板边越过内壁。先核对放置基准，再调整内腔轮廓。':a.ok==null?'请补充净距要求，临界值需复核曲线离散误差。':'按图纸给定的位置计算。未计制造偏差、元件外伸或装入路径。'}
  if(index===1){const m=a.items[0];metric='板底悬空量';v=num(m?.lift);data=row('定位柱数量',s.pins.length)+row((m?.hole||'圆孔')+' 孔径 / 柱径',m?.hole?num(2*m.holeR,4)+' / '+num(2*m.r,2):'待核')+row('扣除偏心后的单侧余量',num(m?.radial,4))+row('柱根圆角 / 下沉',num(s.fillet,2)+' / '+num(s.relief,2));tip=(m?.why||'请补充定位柱圆和剖面')+'。按刚性水平板、直角孔口和共同柱根剖面试算。多柱明细见报告。'}
  if(index===2){const {vias,lines,keys}=a,tag=x=>x?.min?x.min.net||'未命名':'未读到',clear=o=>o?.min?o.min.value<0?'投影重叠':num(o.min.value):'待核';metric='未满足净距的图元';v=lines&&s.ribs.length?String(vias.hits+lines.hits):'待补';unit=false;data=row('过孔 · '+tag(vias),clear(vias))+row('走线 · '+tag(lines),clear(lines))+row('按键中心落在接触面内',keys.length?keys.filter(k=>k.in).length+' / '+keys.length:'未识别按键')+row('图纸净距要求',a.goal!=null?'≥ '+num(a.goal,2):'待补');tip=lines?`已核对 ${vias.count} 个过孔、${lines.count} 段底层直线。仅查平面投影，不判定短路、焊盘、铺铜或支撑强度。`:'缺少平面基准。'}
  if(index===3){const u=a.groups;metric='最紧至最松间隙';v=u.length?num(Math.min(...u.map(k=>k.low)),2)+' – '+num(Math.max(...u.map(k=>k.high)),2):'待补';data=row('板厚 / 偏差',num(d.board.thickness,2)+' ± '+num(s.rules.PCB_TOL,2))+row('限位净高偏差','± '+num(s.rules.STOP_TOL,2))+row('要求范围',num(s.rules.GAP_MIN,2)+' – '+num(s.rules.GAP_MAX,2))+u.map((o,i)=>row((u.length===2?(i?'厚组':'薄组'):'统一')+'净高 '+num(o.stop,2),num(o.low,2)+' – '+num(o.high,2))).join('');tip=a.why||(u.length===2?'按板厚 '+num(s.rules.SPLIT,2)+' 分组，等于分界值归薄组。':'')+'假设板底已落座。未计测量误差及变形，边界值须实测。'}
  if(missing)tip='缺少 FB_DATUM 装配基准。未默认居中，平面相关结果暂停计算。';msg('Metric',metric);el('Value').innerHTML=esc(v)+(unit&&v!=='待补'?'<small>mm</small>':'');el('Data').innerHTML=data;msg('Tip',tip);
  const rule=Object.entries(s.rules).map(([k,val])=>k+' = '+val).join('　')||'未提供';
  el('AuditBody').innerHTML=[`板图　${pcb.boardSource?.board||''}，${pcb.format}。板框、孔、走线和过孔取自当前板，名义板厚取自工程叠层或板厚字段。${d.board.cutoutCount?`板内镂空 ${d.board.cutoutCount} 处。外壳联检仅核算外框与内壁，未核算支撑筋跨槽。`:``}略过的图元 ${JSON.stringify(d.board.skipped)}。`,`外壳　${active().name}（${active().origin}）。FB_CAVITY 为内腔，FB_DATUM 为板框左下角目标，X 右 Y 上，只平移。偏移量 ${d.board.shift?.map(x=>num(x)).join(' , ')||'未知'}。外轮廓只作参考。`,`剖面　FB_PIN 定柱径，FB_ROOT 定根部圆角。下沉量取 FB_SEAT 至圆弧最低点的高度差，净高取 FB_STOP / FB_STOP2 至 FB_SEAT 的高度差。FB_RIB 为接触面。`,`要求　图纸 FB_RULE 的设计输入，单位 mm。${rule}。`,`仅作局部试算。圆弧离散，距判定线不足 0.002 mm 时建议复核。异形内腔穿出量为已发现的采样值。装配路径、壁厚、实际受力和生产合格性未验证。`,`板图 SHA-256　${pcb.boardSource?.sha256||'不可用'}（选中 PCB）`,`DXF SHA-256　${active().digest||'不可用'}`].map(q=>'<p>'+esc(q)+'</p>').join('');
  show('Toggle',!!proposal);el('Old').className=current?'':'active';el('New').className=current?'active':'';show('Out',!!current||!!source.draft);msg('Out',current?'导出候选 DXF':'导出草图 DXF');
 }
 
 async function load(file,draft=false){const id=++ticket;el('Msg').style.color='';source=proposal=null;current=index=0;show('Panel',false);show('Form',false);msg('Feedback','');msg('Msg','');el('Reply').value='';el('Task').value='';info();
  try{if(!/\.dxf$/i.test(file.name)||file.size>6000000)throw Error('请选择 6 MB 以内的外壳 DXF');const buf=await file.arrayBuffer(),digest=await hash(buf);if(id!==ticket)return;const text=new TextDecoder().decode(buf),shell=fbCaseCAD.read(text),d=fbMate.solve(pcb,shell);source={text,digest,name:file.name,d,origin:draft?'手动草图':'外部图纸',draft};el('Task').value=fbCaseTask(d);info();dlg.scrollTop=0}
  catch(err){if(id===ticket)msg('Msg','本次未载入外壳。'+err.message)}
 }
 function board(){return rev===3&&report?.standalone?bridgeView.imported():null}
 function open(file=null){const data=board();if(!data){reportNotice('请先导入 PCB 工程。',true);return}if(data!==pcb){ticket++;msg('Msg','');el('Msg').style.color='';msg('Feedback','');pcb=data;source=proposal=null;current=index=0;el('Reply').value='';el('Task').value='';show('Form',false);show('Panel',false);msg('Msg','');el('Form').reset();el('Audit').open=false}info();if(!dlg.open)dlg.showModal();dlg.scrollTop=0;if(file)return load(file)}
 document.addEventListener('bridge-draw',()=>{el('Open').hidden=!board()});document.addEventListener('bridge-invalid',()=>{ticket++;el('Open').hidden=true;if(dlg.open)dlg.close()});
 el('Open').onclick=()=>open();el('Close').onclick=()=>dlg.close();el('Read').onclick=el('Import').onclick=()=>el('File').click();el('File').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)load(f)};
 dlg.ondragover=e=>{e.stopPropagation();e.preventDefault();dlg.classList.add('dropping')};dlg.ondragleave=()=>dlg.classList.remove('dropping');dlg.ondrop=e=>{e.preventDefault();e.stopPropagation();dlg.classList.remove('dropping');if(e.dataTransfer.files.length===1)load(e.dataTransfer.files[0]);else msg('Msg','请一次拖入一张外壳图。')};
 el('Draft').onclick=()=>show('Form',true);el('Form').onsubmit=e=>{e.preventDefault();try{const p=new FormData(e.target),[w,h,r,goal]=['w','h','r','goal'].map(k=>Number(p.get(k))),[l,u,b,t]=contour.bounds(pcb.outline);const raw=fbCaseCAD.write({bounds:[0,w,0,h],datum:[(w-u+l)/2,(h-t+b)/2],radius:r,rules:{EDGE_MIN:goal}});load(new File([raw],'Draft-XY.dxf'),true)}catch(err){msg('Msg',err.message)}};
 el('Tabs').onclick=e=>{const btn=e.target.closest('[data-mt]');if(btn){index=+btn.dataset.mt;info()}};el('Old').onclick=()=>{msg('Msg','');current=0;info()};el('New').onclick=()=>{if(proposal){msg('Msg','');current=1;info()}};
 el('AI').onclick=()=>{msg('Msg','');show('Panel',true);el('Panel').scrollIntoView({block:'nearest'})};el('Hide').onclick=()=>show('Panel',false);
 el('Copy').onclick=async()=>{try{await navigator.clipboard.writeText(el('Task').value);msg('Feedback','已复制原图数据和修改要求')}catch{el('Task').select();msg('Feedback','任务已选中，按 Ctrl+C 复制')}};
 // Editing or selecting another file revokes the previous candidate immediately.
 function changed(message){
  ticket++;const hadCandidate=!!proposal;
  proposal=null;current=0;el('Msg').style.color='';
  if(hadCandidate)info();
  msg('Msg',hadCandidate?'提案已变更，现显示原图。请重新复核。':'');msg('Feedback',message);
 }
 el('Load').onclick=()=>el('JSON').click();
 el('JSON').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  el('Reply').value='';changed('正在读取提案…');const id=ticket;
  if(f.size>16000){msg('Feedback','提案超过 16 KB');return}
  try{const text=await f.text();if(id!==ticket)return;el('Reply').value=text;msg('Feedback','已读取 '+f.name+'，等待本机复核')}
  catch{if(id===ticket)msg('Feedback','无法读取提案，请重新选择文件。')}
 };
 el('Reply').oninput=()=>changed('输入尚未复核，请重新生成候选图。');
 el('Verify').onclick=async()=>{const id=++ticket,input=el('Reply').value;try{const p=fbMate.candidate(source.d.shell,input),digest=await hash(new TextEncoder().encode(p.text));if(id!==ticket||input!==el('Reply').value)return;const d=fbMate.solve(pcb,p.shell);proposal={name:'Case-candidate.dxf',digest,text:p.text,d,origin:'本机复算',edits:p.proposal};current=1;msg('Msg','');show('Panel',false);info();dlg.scrollTop=0}catch(e){if(id===ticket){proposal=null;current=0;msg('Msg','');info();msg('Feedback','提案未通过。'+e.message)}}};
 el('Out').onclick=()=>save(active().name,active().text,'application/dxf');
 function exported(){const p=active(),{results,board,shell}=p.d,{points,outer,...dims}=shell;return {version:FB_VERSION,unit:'mm',board,packageName:pcb.packageName,caseFile:p.name,caseOrigin:p.origin,sha256:p.digest,dimensions:dims,results,original:current?{file:source.name,sha256:source.digest,results:source.d.results}:null,edits:p.edits||null,assumptions:Array.from(el('AuditBody').children,x=>x.textContent).join('\n')}}
 el('Report').onclick=()=>save('Far-Bridge-'+active().name.replace(/\.dxf$/i,'')+'.json',JSON.stringify(exported(),null,2),'application/json');return {open,exported};
})();
