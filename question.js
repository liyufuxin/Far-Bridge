'use strict';
// Offline interpretation. Only identifiers present in this drawing can select data.
const fbQuestion=(()=>{
 const solve=typeof module==='undefined'?bridgeStack:require('./stack');
 const required=(ok,msg)=>{if(!ok)throw Error(msg)};
 const norm=s=>s.normalize('NFKC').trim();
 const fields={lid:'内腔高度',post:'支柱高度',board:'板厚',part:'元件高度',tol:'各项公差',clearance:'每面最小间隙'};
 const patterns={clearance:'(?:上下两面|上下|两面|双面|每面|各面)?(?:各|均|都)?(?:至少|最小|最少)?(?:预留|留出|留|间隙|留隙)(?:间隙|至少|不小于)?',lid:'(?:外壳|机壳|壳体)?(?:内腔|内部净空|内部净|净空|内部|内)(?:的)?(?:高度|高)|内腔|上盖高度',post:'(?:支柱|立柱|铜柱|螺柱|支撑柱|垫柱|隔离柱)(?:的)?(?:高度|高)?',board:'(?:PCB\\s*)?(?:板子?厚度?|板的厚度)',part:'(?:#?[a-z]{1,6}\\d+|元件|器件|零件|芯片|连接器)(?:的)?(?:装后|安装后)?(?:高度|高)|装后高度|下凸高度|凸出高度',tol:'(?:各项|单项|每项|四项|五项|统一|所有|各|单个)?公差(?:均|都|各)?'};
 function dimensions(q){
  q=q.replace(/(内腔|元件|支柱|板厚|铜柱|螺柱|立柱|[A-Za-z]{1,6}\d+)\s+(?=高|的高|的装后高度)/gi,'$1');
  // Only reverse explicitly labelled dimensions at a clause boundary.
  q=q.replace(/(^|[，,。；;、和与有为是取用设]|采用)\s*([+-]?(?:\d+\.?\d*|\.\d+))\s*(?:毫米|mm)\s*的?\s*(内腔|支柱|板厚|铜柱|立柱|螺柱|元件高度)(?!\s*\d)/gi,'$1$3$2毫米');
  const d={};required(!/\d\s*(?:厘米|公分|微米|英寸|mil\b|cm\b|inch|um\b|μm|米|[″])/i.test(q),'请把所有尺寸换算成毫米后再试。');
  required(!/(?:支柱|内腔|元件|器件|板厚|顶面|底面|上盖|底壳|铜柱|螺柱|立柱)(?:高度?|厚度)?(?:的)?公差|\d\s*(?:mm|毫米)?\s*±/i.test(q),'单项偏差不同，请在「装配剖面」分别填写公差。');
  for(const [k,pattern] of Object.entries(patterns)){
   const r=new RegExp('(?:'+pattern+')\\s*(?:均|都|各)?(?:设置为|改为|变为|只有|仅有|仅为|取|是|为|有|=|:)?\\s*'+(k==='tol'?'(?:±|\\+/-)?\\s*':'')+'([+-]?(?:\\d+\\.?\\d*|\\.\\d+))(?![.\\d])\\s*(?:毫米|mm)?','gi');
   for(const m of q.matchAll(r)){
    const val=m[1];required(!/^[+-]/.test(val)&&!/^\s*(?:至|到|或|~|-|\/|[a-zA-Z])/i.test(q.slice(m.index+m[0].length)),fields[k]+'不明确，请给一个以毫米计的数值。');
    const n=solve.parse(val,k==='post'||k==='tol'||k==='clearance');required(d[k]===undefined||d[k]===n,fields[k]+'有多个数值，请每次只检查一个方案。');d[k]=n;
   }
  }
  required(!/公差|±/.test(q)||d.tol!=null,'请写清每项公差，例如「各项公差 ±0.05 mm」，或在剖面分别填写。');
  return d;
 }
 const power=n=>/(?:^|[\/_+\-])(?:vbus\d*|vcc\w*|vdd\w*|vss|v?bat\d*|v(?:in|out)\d*|\d+(?:\.\d+)?v\d*|\d+v\d+|pwr\d*|avdd|dvdd)(?:$|[\/_+\-])/i.test(n);
 function names(board){return [...new Set([...board.lines,...board.pads,...board.vias,...(board.filled||[]),...(board.pours||[])].map(o=>o.net).filter(Boolean))].sort()}
 function mounting(q,parts,ref,d){
  const down=/底面|底部元件|背面|底壳|底板|下壳|下盖|底盖|下凸/.test(q),up=/顶面|正面|上盖|顶盖|上壳/.test(q);
  required(!(down&&up),'请将上盖和底壳分开检查。');
  const matches=ref?parts.filter(p=>p.id===ref):[];
  required(matches.length<=1,'位号在两面重复，请在装配剖面选面后检查。');
  required(!matches[0]?.duplicate,'该位号重复，请先在 EDA 中确认唯一位号。');
  const side=matches[0]?.side||(down?'bottom':'top');
  required(!(up&&side==='bottom'||down&&side==='top'),ref+' 位于'+(side==='bottom'?'底面，请检查底壳间隙。':'顶面，请检查上盖间隙。'));
  const multi=/(?:所有|全部|每个|整面|批量).{0,5}(?:元件|器件|底面|顶面|背面)|(?:顶面|底面|背面).{0,3}(?:全部|所有|批量)/.test(q);
  required(!multi||!ref,'批量检查请省略单个位号。');
  required(!multi||down||up,'请说明要检查顶面还是底面元件。');
  const batch=!ref&&(multi||down&&d.part==null);
  required(!batch||d.part==null,'批量检查按各位号的高度计算，请单独指定要补高度的元件。');
  return {side,batch};
 }
 function wantsRange(q){
  const post='(?:支柱|立柱|铜柱|螺柱|支撑柱|垫柱|隔离柱)';
  const s=q.replace(/\s+/g,'');
  const before='(?:反求|反算|反推|推荐|怎么选|如何选|选多高|多高的|选型|选用多高|选多少|用多高|用多少|多长的|几毫米的)(?:合适的?|一个|的|一根|高度的|mm的)?';
  const after='(?:的)?(?:高度|高|长度)?(?:应该|建议|可以|需要|合适的|一般|最多|最少|至少|最高|最低|能|要|该|为|是|有|用|选|选用|取|在|可){0,4}(?:多高|多少|多长|几毫米|几mm|范围|区间|选型|怎么选|如何选|选哪|选什么|推荐|反求|反算)';
  if(new RegExp(before+post+'|'+post+after,'i').test(s))return true;
  return /(?:上下|两面|双面|顶面和底面|底面和顶面|上盖和底壳|底壳和上盖)[^，,。；;]{0,16}(?:干涉|装下|间隙|装配|碰壳)/.test(s);
 }
 function parse(text,board,parts){
  const q=norm(text);required(q&&q.length<=500,'请用一句话描述检查要求，最多 500 字。');
  required(!/(?:自动|帮我|直接)?(?:删除|改图|改线|布线|覆写|覆盖|改孔|修复|移动|挪动)|不要检查|不要查|不用检查|别查|忽略|短路|断路|断线|开路|是否连通|通断|阻抗|电流|压降|dr[cＣ]|侧壁/i.test(q),'此处只读检查网络统计、外形及顶底面装配间隙。布线、连通性和 DRC 请回 EDA 核验。');
  required(!/支柱.{0,6}(?:直径|位置|坐标|投影|碰撞|撞到)|(?:撞到|碰撞).{0,6}支柱/.test(q),'请打开「装配剖面 → 底面 → 检查支柱位置」，填写中心坐标和直径。');
  const d=dimensions(q),all=names(board),matched=new Set(),refs=new Set();
  const quoted=[...q.matchAll(/[“「"`]([^”」"`]+)[”」"`]/g)].map(x=>x[1]);
  const rawTokens=q.replace(/[“「"`]([^”」"`]+)[”」"`]/g,' ').replace(/\+\/-/g,'±').match(/#?[A-Za-z][A-Za-z0-9_-]{0,19}|[$+\/][\w+./-]*|\d+(?:\.\d+)?[vV]\d*/g)||[];
  // Prefer complete tokens, including the + or / of supply and hierarchical nets.
  for(const n of [...rawTokens,...quoted]){
   const sameCase=all.filter(x=>x.toUpperCase()===n.toUpperCase());required(all.includes(n)||sameCase.length<2,'有多个大小写不同的同名网络，请使用完整网名。');const match=all.includes(n)?n:sameCase[0];
   if(match){matched.add(match);continue}
   const found=parts.filter(p=>p.id.toUpperCase()===n.toUpperCase());
   const id=found.find(p=>p.id===n)||found[0];
   if(id){required(id.id===n||new Set(found.map(p=>p.id)).size<2,'请使用与图中大小写一致的位号。');refs.add(id.id);continue}
   if(/^#?[a-z]{1,6}\d+$/i.test(n)&&!/^VBUS|^VCC|^VDD|^VIN|^GND/i.test(n))refs.add(n.toUpperCase());
  }
  for(const n of quoted)required(all.includes(n)||parts.some(p=>p.id===n),'当前板上没有找到「'+n+'」，请从下拉框核对名称。');
  const wantPower=/电源|供电|电压轨|power/i.test(q),wantGround=/地线|地网|接地/.test(q);
  const locate=/(?:哪个|哪些|什么|哪一?个)(?:元件|器件|零件|封装).{0,18}(?:装不上|装不下|顶住|顶到|干涉|最高|限制|碰壳|卡住)|(?:装不上|装不下|干涉|碰壳).{0,10}(?:哪个|哪些|哪一?个)(?:元件|器件|零件)/.test(q);
  const range=wantsRange(q)||locate&&!refs.size;
  const special=/圆柱电容|大电容|电解电容/.test(q)?'cap':/(?:立式|直立|垂直插拔|开窗|插拔)/.test(q)?'port':null;
  required(special!=='port'||!/(?:侧插|卧式|水平插|平行板面|斜插)/.test(q),'立式接口检查只适用于垂直板面插拔，侧向开窗请对照结构图核对。');
  required(!special||!/(?:外径|直径|引脚|开窗宽|开窗高|口面高|可达深度|偏差|壳厚|净空|线缆|插头|窗宽|窗高|外廓)[^，,。；;]{0,5}\d/.test(q),'外径、引脚和开窗等专项尺寸请在「装配剖面」选择元件后展开专项检查填写。');
  const fit=!!(range||refs.size||Object.keys(d).length||/装配|干涉|会不会顶|上盖|顶盖|上壳|底壳|底盖|底面元件|顶面元件|背面元件|底部元件|下盖|下壳|下凸|底板|间隙|净空|能否装|能装|元件高|器件高|板厚|外壳|公差|装不装|内腔|支柱|匹配高度/.test(q));
  const sizeOnly=!!(refs.size&&/尺寸|长宽|外形|多宽|多长|直径|外径/.test(q)&&!special&&!Object.keys(d).length&&!/间隙|干涉|支柱|装配|上盖|底壳|内腔/.test(q));
  const missingHeights=!refs.size&&!range&&!Object.keys(d).length&&/(?:缺少?|没有|未知|待补|没填|未读到|读不到).{0,5}(?:高度|尺寸)|(?:高度|尺寸).{0,4}(?:缺失|未知|待补|没填|读不到)/.test(q);
  const heightOnly=!!(refs.size&&/高度|多高|高多少|厚度/.test(q)&&!Object.keys(d).length&&!/上盖|底壳|下盖|底盖|间隙|干涉|装配|内腔|支柱|外壳/.test(q));
  const bad=rawTokens.filter(n=>!all.some(s=>s.toUpperCase()===n.toUpperCase())&&![...refs].some(r=>r.toUpperCase()===n.toUpperCase())&&!/^(?:PCB|EDA|mm|mil|3D|2D|DXF|USB-C|TYPE-C|TYPEC|USB|net|pin|count|power|check|vias?|pads?|layers?|tracks?|show|network)$/i.test(n));
  if(bad.length)throw Error('本板未匹配到「'+bad[0]+'」。请用图例中的准确网名或位号。');
  required(refs.size<=1,'一次选一个位号，请把不同元件分开检查。');
  for(const r of refs)required(parts.some(p=>p.id===r),'没有找到位号 '+r+'。请核对板图，或在装配剖面中手动指定位号。');
  let net=[...matched];if(!net.length){if(wantPower)net=all.filter(power);if(wantGround)net.push(...all.filter(n=>/^(?:[adp]?gnd|地)$/i.test(n)))}
  required(!special||refs.size===1,'请指定板上的元件位号，例如「检查 J1 立式接口开窗」或「检查 C1 大电容」。');
  const overview=/概览|概况|总结|摘要|整板|全板|这块板|分析一下|板框|板子尺寸|板尺寸|安装孔|孔距|孔边|板边|板子多大|有多大|层数|尺寸|外形/.test(q);
  const count=/多少|几个|统计|数量|几段|几层|哪些|列出|所有|全部|线路|过孔|走线|焊盘|网络/.test(q);
  if(missingHeights)return {fit:false,missingHeights:true,dimensions:d,net,ref:null,overview:false};
  required(fit||overview||count||net.length||wantPower||wantGround,'试试「统计走线和过孔」或「检查 J1 是否顶盖」。');
  if(range){
   required(!refs.size&&d.part==null,'反求支柱需要核对双面全部高度。请在「反求支柱」里按位号填写。');
   required(!/(?:顶面|底面|上盖|底壳|上面|下面)\s*(?:的|至少|各|最小|预留|留出|留隙|留|间隙|不小于|为|是|=|:|\s){1,8}[.\d]/.test(q),'目前反求采用两面相同的最小间隙，请写「每面预留 0.2 mm」。');
   required(!/(?:留|间隙)[^，,。；;]{0,4}\d/.test(q)||d.clearance!=null,'请写明每面预留的间隙，例如「每面预留 0.2 mm」。');
   return {range:true,fit:true,batch:false,ref:null,...(locate?{locate:true,keepRange:!Object.keys(d).length}:{}),dimensions:d,net:[...new Set(net)],candidates:wantPower&&!matched.size,find:noneIfPresent(net,wantPower,wantGround),overview:false};
  }
  required(d.clearance==null,'要指定最小间隙，请使用「反求支柱，内腔 8 mm，每面预留 0.2 mm」。');
  const mountingPlan=fit?mounting(q,parts,[...refs][0],d):{};
  return {...mountingPlan,...(sizeOnly?{sizeOnly}:{}),...(special?{special,confirmDirection:special==='port'&&!/立式|直立|垂直插拔|垂直板面/.test(q)}:{}),fit:(fit&&!heightOnly&&!sizeOnly&&!(!refs.size&&!Object.keys(d).length&&/板厚/.test(q)&&!/干涉|上盖|底壳|底面|下盖|底盖|装配/.test(q))),heightOnly,ref:[...refs][0]||null,dimensions:d,net:[...new Set(net)],candidates:wantPower&&!matched.size,find:noneIfPresent(net,wantPower,wantGround),overview:overview||/板厚/.test(q)&&d.board==null||(!net.length&&!fit)};
 }
 function noneIfPresent(net,wantPower,wantGround){return net.length?'':wantPower?'供电':wantGround?'接地':''}
 function stats(board,net){const lines=board.lines.filter(o=>o.net===net),pads=board.pads.filter(o=>o.net===net),vias=board.vias.filter(o=>o.net===net),layers=new Set([...lines,...pads,...(board.filled||[]).filter(o=>o.net===net)].map(o=>o.layer));if(pads.some(p=>p.drill)){layers.add(1);layers.add(2)}return {name:net,segments:lines.length,vias:vias.length,pads:pads.length,pourZones:(board.pours||[]).filter(o=>o.net===net).length,layers:board.layers.filter(l=>layers.has(l.id)).map(l=>l.name)}}
 function external(text,ticket,board,parts,q){
  let o;try{o=JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/gi,''))}catch{throw Error('请仅粘贴模型返回的 JSON 对象。')}
  required(o&&Object.keys(o).sort().join(',')==='assembly,net,ref,ticket'&&o.ticket===ticket&&typeof o.assembly==='boolean','请使用本轮任务编号，回复只能含 ticket、net、ref、assembly。');
  required(o.net===null||names(board).includes(o.net),'返回的网络不在这张板上。');required(o.ref===null||o.assembly&&parts.some(p=>p.id===o.ref),'返回的位号无效。');
  q=norm(q);const d=dimensions(q);
  const local=parse(q,board,parts);
  if(local.missingHeights||local.sizeOnly){required(o.ref===local.ref&&o.net===(local.net[0]??null)&&local.net.length<=1,'请核对原问题中的位号和网络。');return local}
  required(!o.assembly||local.fit||local.heightOnly,'原问题未要求装配检查，请核对回复。');
  required(!local.batch||o.ref===null,'批量检查不能缩减到单个元件。');
  required(!local.fit||o.assembly,'模型遗漏装配检查，请核对回复。');
  // Use the same complete identifiers as the local parser, including punctuation and quoted names.
  const inferred=local.candidates||/地线|地网|接地/.test(q)&&!local.net.some(n=>q.toUpperCase().includes(n.toUpperCase()));
  if(inferred){
   required(o.net===null||local.net.includes(o.net),'回复中的网络与本板供电或接地候选不符。');
  }else{
   required(local.net.length<=1,'多个指定网络请使用本地检查，避免遗漏。');
   required(o.net===(local.net[0]??null),'回复与问题中的网络不符，请核对网名。');
  }
  required(!o.ref||local.ref===o.ref,'原问题没有指定这个位号，请先确认检查对象。');
  required(!local.ref||o.ref===local.ref,'模型未选中你指明的位号，请检查回复。');
  required(o.assembly||!Object.keys(d).length,'模型遗漏装配检查，请核对回复。');
  if(inferred&&o.net===null)return local;
  if(local.range){
   required(o.ref===null&&o.assembly,'反求支柱需核对双面，ref 应为 null，assembly 应为 true。');
   return {...local,net:o.net?[o.net]:[]};
  }
  const selected=o.assembly?mounting(q,parts,o.ref,d):{};
  return {...selected,...(local.special?{special:local.special,confirmDirection:local.confirmDirection}:{}),fit:o.assembly&&!local.heightOnly,heightOnly:local.heightOnly,ref:o.ref,net:o.net?[o.net]:[],dimensions:d,overview:!o.net&&!o.assembly,find:'',candidates:false};
 }
 return {names,parse,stats,external,fields,dimensions};
})();
if(typeof module!=='undefined')module.exports=fbQuestion;
