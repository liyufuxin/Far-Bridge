const el=id=>document.getElementById(id),fmt=x=>(x>0?'+':'')+x.toFixed(3);
let result,applied=false,logEntry,sequence=0;
function download(data,name){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function render(){
 const {before,after,dir,dist}=result,b=applied?after:before,p=b.worst,v=b.v;
 el('panel').style.display='';el('state').textContent=`${applied?'复检':'初检'} · ${p.id} ${p.status}`;el('position').textContent=`C1 (${v.x}, ${v.y})`;
 el('target').textContent=`工具 Ø${v.tool} mm　最小间隙 ${b.gap} mm`;
 const half=Math.max(v.head,v.tool)/2,s=Math.min(16,440/(half+Math.max(p.d+v.r,half+b.gap))),x=t=>25+(t+half)*s;
 const rect=(l,r,y,h,c)=>r>l?`<rect x="${x(l)}" y="${y}" width="${(r-l)*s}" height="${h}" fill="${c}"/>`:'';
 const box=(w,y,h,c)=>rect(-w/2,w/2,y,h,c);
 const collision=(w,y,h)=>rect(Math.max(-w/2,p.d-v.r),Math.min(w/2,p.d+v.r),y,h,'#ff5950');
 el('plot').innerHTML=`<rect x="10" y="178" width="470" height="10" fill="#338476"/>`+box(v.tool,14,132,'#81bfcd')+box(v.head,146,32,'#a6b9b7')+rect(p.d-v.r,p.d+v.r,34,144,'#f0b75f')+collision(v.tool,34,112)+collision(v.head,146,32)+`<path d="M${x(half+b.gap)} 8V178" stroke="white" stroke-width="2" stroke-dasharray="5 4"/><text x="${x(p.d)}" y="111" fill="#103439" text-anchor="middle">C1</text>`;
 el('big').textContent=fmt(p.clearance)+' mm';el('big').style.color=b.pass?'#89e0c1':'#ffaf88';
 el('advice').textContent=b.pass?'四孔均满足本次侧隙要求。':`最小侧隙位于 ${p.id}，${p.clearance<0?'已发生干涉':p.clearance===0?'处于接触边界':'未碰撞，但预留不足'}。`;
 el('rows').innerHTML=b.rows.map(r=>`<tr style="color:${r.status==='通过'?'#175e54':'#ae3d28'}"><td>${r.id}</td><td>${fmt(r.headGap)}</td><td>${fmt(r.side)}</td><td>${r.status}</td></tr>`).join('');
 el('change').textContent=after?`C1 向${dir}移 ${dist} mm，最小侧隙从 ${fmt(before.worst.clearance)} 变为 ${fmt(after.worst.clearance)} mm。`:before.pass?'无需调整。':'轴向搜索未找到满足条件的位置。';
 el('preview').disabled=!after;el('preview').textContent=applied?'返回初检':'试移并复检';
}
function clearReview(){sequence++;result=null;applied=false;el('panel').style.display='none';el('msg').textContent='';el('mode').textContent='待审查'}
function show(request,source){result={version:FB_VERSION,source,question:el('q').value,assumptions:document.querySelector('footer').textContent,...review(sample,request)};el('mode').textContent=source;render()}
el('q').oninput=clearReview;
function runOffline(model){clearReview();try{show(parseRequest(el('q').value,model),model?'本地近邻分类 · 无联网':'离线规则 · 未调用模型')}catch(e){el('msg').textContent=e.message}};
el('run').onclick=()=>runOffline(true);el('rule').onclick=()=>runOffline(false);
el('ai').hidden=!globalThis.LanguageModel;
el('ai').onclick=async()=>{clearReview();const id=sequence;let session;try{
 if(!globalThis.LanguageModel||await LanguageModel.availability()!=='available')throw Error('当前浏览器没有可用的本地模型。可使用离线规则审查，未下载模型。');
 el('mode').textContent='正在解析';session=await LanguageModel.create();
 const answer=await session.prompt('提取下面的工具直径和最小间隙，单位毫米。仅返回 JSON 数组 [直径,间隙]，歧义或缺项返回 [null,null]。\n'+el('q').value);
 if(id!==sequence)return;const a=JSON.parse(answer.trim());if(!Array.isArray(a)||a.length!==2)throw Error('模型输出格式不正确');
 const req=validate(...a),ref=parseRequest(el('q').value);
 if(req.tool!==ref.tool||req.gap!==ref.gap)throw Error('模型与离线读数不一致，请复核原文');show(req,'浏览器本机模型 · 规则已核对');result.raw=answer;
 }catch(e){if(id===sequence){el('mode').textContent='模型未通过验证';el('msg').textContent=e.message}}finally{session?.destroy()}};
el('preview').onclick=()=>{applied=!applied;render()};el('save').onclick=()=>download({...result,applied},'FB-01-review');
el('prompt').value=promptText;
for(const k of ['answers','vendor','model'])el(k).oninput=()=>{logEntry=null;el('log').disabled=true;el('out').textContent=''};
el('grade').onclick=()=>{try{const vendor=el('vendor').value.trim(),model=el('model').value.trim(),raw=el('answers').value;if(!vendor||!model)throw Error('请填写厂商、模型名称与版本');const rows=grade(raw);logEntry={version:FB_VERSION,suite:'FB-01 / 0.9 / five prompts',source:'手工导入，来源待核实',vendor,model,created:new Date().toISOString(),promptText,raw,rows};el('out').textContent=rows.map((r,i)=>`第 ${i+1} 题　${r.pass?'一致':'不一致'}　预期 ${JSON.stringify(r.expected)}`).join('\n');el('log').disabled=false}catch(e){el('out').textContent=e.message}};
el('log').onclick=()=>download(logEntry,'FB-model-check');
Array.from(el('examples').children).forEach((b,i)=>b.onclick=()=>{el('q').value=tasks[i][0];el('run').click()});el('examples').children[0].click();
