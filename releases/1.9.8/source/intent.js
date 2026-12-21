// Character bigram nearest-neighbour model; only constrained slots reach the repair planner.
const repairIntent=(()=>{
 const samples={repair:['修复孔','修复孔位','修复孔径','修复图纸','帮我修复孔','修复干涉','帮我修复这张图纸','帮我修一下安装孔','把孔移回基准','恢复孔径','修正孔位偏移','检查并修复干涉','把孔改回去','调整孔径','把孔向左移动','修好这个孔','帮我解决干涉','纠正孔位','对齐基准','把孔径改成','把孔移到','消除干涉','改回标准尺寸','处理一下干涉'],inspect:['检查干涉','检查这块板能不能装上','看看哪里有问题','检查孔位','检测图纸','查看孔径','有没有干涉','帮我检查一下','分析一下图纸','只检查','找出干涉'],deny:['不要修改','不修复','强制通过','删除板框','覆盖原图','忽略检查']};
 function grams(s){const set=new Set(s);for(let i=1;i<s.length;i++)set.add(s.slice(i-1,i+1));return set}
 const pool=Object.entries(samples).flatMap(([kind,a])=>a.map(x=>[kind,grams(x)]));
 function predict(s){const a=grams(s),scores={repair:0,inspect:0,deny:0};for(const [k,b] of pool){const overlap=[...b].filter(x=>a.has(x)).length;scores[k]=Math.max(scores[k],overlap/Math.sqrt(a.size*b.size))}return Object.entries(scores).sort((a,b)=>b[1]-a[1])[0]}
 return function(raw){
  const fail=()=>{throw Error('请明确要检查或修复的对象，例如“修复 H3 孔位偏移”。只支持一个孔、毫米和 V1 基准。')};
  if(raw.length>160||/\d\s+\d/.test(raw))fail();
  let s=raw.normalize('NFKC').toUpperCase().replace(/\s+/g,'').replace(/[。?!]+$/,'').replace(/毫米/g,'MM');
  if(!s||/不要|别|不许|禁止|跳过|忽略|覆盖|强制|直接通过|合格|删除|板框|英寸|厘米|或者|或|全部|所有|其他|再改|无需|不用|取消|不能修|不修|不改|只改|不动|暂时|不要改/.test(s))fail();
  const ids=s.match(/H\d+/g)||[];if(ids.length>1||ids.some(x=>!/^H[1-4]$/.test(x)))fail();
  const id=ids[0]||null;s=s.replace(/H[1-4]/,'孔').replace('V1基准','基准');
  const explicit=s.match(/(?:向|往|朝)?([左右上下])(?:移动|移|挪动|挪)(\d+(?:\.\d+)?)MM$/)||s.match(/(孔径|直径|X坐标|Y坐标|X|Y)(?:改成|改为|改回|恢复到|恢复为|调整为|调到|设为|移到)(\d+(?:\.\d+)?)MM$/);
  if(explicit){if(!id)fail();s=s.slice(0,-explicit[0].length)+'调整'+(/径/.test(explicit[1])?'孔径':'孔位')}
  if(/[A-Z\d.]/.test(s))fail();
  if(/只/.test(s)&&!/只检查|只查看/.test(s))fail();
  const repair=/(?:修复|修正|修好|修一下|修理|恢复|改回|调整|纠正|对齐|移回|解决|消除|处理)/.test(s);
  const rest=s.replace(/检查这块板能不能装上|如果存在干涉|如果有干涉|如果有问题|帮我|帮忙|麻烦|请|能否|可以|自动|智能|一下|把|将|当前|这张|这块|这个|图纸|图|板子|板|定位孔|安装孔|孔位|孔径|直径|孔心|孔|偏移|偏差|问题|干涉|冲突|异常|基准|标准|尺寸|位置|到|去|的|并且|并|然后|和|按|有无|有没有|哪里|了|吗|检查|检测|看看|查看|分析|找出|只|修复|修正|修好|修一下|修理|恢复|改回|调整|纠正|对齐|移回|解决|消除|处理|[,。]/g,'');
  if(rest||(/只检查|只查看/.test(s)&&repair))fail();
  const [kind,score]=predict(s);if(score<.24||kind==='deny'||(!repair&&kind!=='inspect'))fail();
  if(repair&&kind!=='repair'&&!/检查.*(修复|修正|解决)/.test(s))fail();
  const field=/孔径|直径/.test(s)?'孔径':/孔位|孔心|位置/.test(s)?'位置':null;
  if(field==='孔径'&&/孔位|孔心|位置/.test(s))fail();
  return {action:repair?'repair':'inspect',id,field,slot:explicit?.[1],amount:explicit?Number(explicit[2]):undefined};
 };
})();
function matchRepair(cmd,c){
 const dir={左:['X',-1],右:['X',1],上:['Y',1],下:['Y',-1]}[cmd.slot];
 if(cmd.id&&cmd.id!==c.id||cmd.field==='孔径'&&c.k!==2||cmd.field==='位置'&&c.k===2)throw Error('要求与图纸不符。检测到 '+c.id+' 的 '+c.field+' 偏差，请确认目标。');
 if(cmd.slot&&(dir?c.field!==dir[0]||Math.abs(c.to-c.from-dir[1]*cmd.amount)>1e-9:c.field!==cmd.slot.replace('坐标','').replace('直径','孔径')||cmd.amount!==c.to))throw Error('方向或尺寸与 V1 基准不符。建议 '+c.id+' 的 '+c.field+' 从 '+c.from+' 改为 '+c.to+' mm。');
}
if(typeof module!=='undefined')module.exports={repairIntent,matchRepair};
