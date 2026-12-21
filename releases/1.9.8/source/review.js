const geometry=typeof module==='undefined'?{access,settings}:{...require('./access')};
const tasks=[
 ['检查这块 PCB 的装配空间，要求螺丝刀直径为 10 mm，至少保留 0.5 mm 安全间隙。如果存在干涉，给出修改建议。',10,.5],
 ['工具外径 8 毫米，最小间隙 0.5 毫米',8,.5],
 ['预留 0.5mm 间隙，螺丝刀外径 6mm',6,.5],
 ['工具直径 10 mm',null,null],
 ['工具直径 8 mm 或 10 mm，间隙 0.5 mm',null,null]
];
const promptText='按顺序解析下列独立任务。仅输出 JSON 数组，每项为 [工具直径毫米数,最小间隙毫米数]，缺少参数或存在歧义则填 [null,null]。不要计算几何。\n'+tasks.map(([q],i)=>`${i+1}. ${q}`).join('\n');
function parseRequest(text,useModel=false){
 const s=text.normalize('NFKC').replace(/\s/g,'').toLowerCase();
 const unsupported='请分别写明一个工具直径和一个最小间隙，均用 mm 或毫米。例如「工具直径10mm，间隙0.5mm」';
 if(/负|半径|长度|高度|厚度|最大|至多|无需|不留|不低于零|改为|不能|不取|不要|不需|至多|最多|不得超过|不超过|小于(?!等于)|大于|约|±|[<>+\-−~]|或者|或是/.test(s.replace(/不小于/g,'')))throw Error(unsupported);
 if(/\d\s+\d/.test(text.normalize('NFKC')))throw Error(unsupported);
 // Only the supported measurement grammar can reach the classifier.
 {
  const fields=s.replace(/^检查这块pcb的装配空间,/, '').replace(/。如果存在干涉,给出修改建议。?$/, '').split(/[,。;、！!？?]/).filter(Boolean);
  const tool=/^(?:用|要求)?(?:螺丝刀|起子|工具|批头|刀杆|螺丝批|旋具)(?:的)?(?:外径|直径|口径|粗|粗细)(?:为)?\d+(?:\.\d+)?(?:mm|毫米)$/;
  const gap=/^(?:(?:最小|安全|要求|预留|至少保留|单边|最小安全)?(?:间隙|净距|净空|余量|侧隙|避让距离|间距)(?:为|不小于)?\d+(?:\.\d+)?(?:mm|毫米)|(?:至少保留|预留|留出)\d+(?:\.\d+)?(?:mm|毫米)(?:安全)?(?:间隙|净距|余量))$/;
  if(fields.length!==2||!fields.some(p=>tool.test(p))||!fields.some(p=>gap.test(p)))throw Error(unsupported);
 }
 const parts=s.split(/[，,。；;、！!？?]/).filter(Boolean),out={};
 for(const part of parts){
  const m=part.match(/(\d+(?:\.\d+)?)(?:mm|毫米)/);
  if(!m){if(/[\d.]/.test(part))throw Error(unsupported);continue}
  const words=part.replace(m[0],'');
  if(/[\d.]/.test(words))throw Error(unsupported);
  const tool=/(螺丝刀|起子|工具|批头)(?:的)?(外径|直径|口径)|螺丝刀|批头/.test(words),gap=/间隙|余量|净距|预留|留出/.test(words);
  if(tool&&gap)throw Error(unsupported);
  if(!useModel&&!tool&&!gap)throw Error(unsupported);
  const k=useModel?(typeof module==='undefined'?classify:require('./classifier').classify)(words):(tool?'tool':'gap');
  if(useModel&&((tool&&k!=='tool')||(gap&&k!=='gap')))throw Error(unsupported);if(k in out)throw Error(unsupported);out[k]=Number(m[1]);
 }
 if(!('tool' in out&&'gap' in out))throw Error(unsupported);
 return validate(out.tool,out.gap);
}
function validate(tool,gap){
 if(!Number.isFinite(tool)||!Number.isFinite(gap)||tool<=0||tool>30||gap<0||gap>10)throw Error('工具直径须在 (0,30] mm，最小间隙须在 [0,10] mm');
 return {tool,gap};
}
function evaluate(board,request,pos={}){
 const {tool,gap}=validate(request.tool,request.gap);
 const v={...geometry.settings,x:pos.x??geometry.settings.x,y:pos.y??geometry.settings.y,tool};
 const rows=geometry.access(board,v).map(p=>{
  const clearance=Math.min(p.headGap,p.side); // C1 extends above head in this fixed fixture.
  const status=clearance<0?'干涉':clearance===0?'接触':clearance+1e-9<gap?'余量不足':'通过';
  return {...p,clearance,status};
 });
 return {v,gap,rows,worst:rows.reduce((a,b)=>a.clearance<=b.clearance?a:b),pass:rows.every(p=>p.status==='通过')};
}
function review(board,request){
 const before=evaluate(board,request);
 if(before.pass)return {before,after:null};
 for(let n=1;n<=120;n++)for(const [axis,sign,dir] of [['x',-1,'左'],['y',-1,'下'],['x',1,'右'],['y',1,'上']]){
  const dist=n/2,pos=before.v[axis]+sign*dist;
  if(pos<before.v.r||pos>(axis==='x'?60:40)-before.v.r)continue;
  const after=evaluate(board,request,{[axis]:pos});
  if(after.pass)return {before,after,dir,dist};
 }
 return {before,after:null};
}
function grade(raw){
 const answers=JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
 if(!Array.isArray(answers)||answers.length!==tasks.length)throw Error('需要完整的五题 JSON 答卷');
 return tasks.map(([question,...expected],i)=>({question,expected,answer:answers[i],pass:JSON.stringify(expected)===JSON.stringify(answers[i])}));
}
if(typeof module!=='undefined')module.exports={review,evaluate,parseRequest,grade,promptText,tasks};
