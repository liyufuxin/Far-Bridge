function parse(text,plan=false){
 const rows=text.trim().split(/\r?\n/),m=new Map(),refs=new Set();
 if(rows.shift()!==(plan?'ref,field,target':'ref,value,package,pins')||!rows.length)throw Error('请检查表头和数据行');
 rows.forEach((line,i)=>{
 const a=line.split(',').map(s=>s.trim()),[r,v,p,pins]=a;
 function fail(){throw Error(`第 ${i+2} 行格式错误或重复：${line}`)}
 if(a.length!==(plan?3:4)||a.includes('')||!/^[A-Za-z]+\d+$/.test(r))fail();
 function add(k,t){const id=r+'.'+k;if(m.has(id))fail();m.set(id,t)}
 if(plan){if(!/^(value|package|pin:\w+)$/.test(v))fail();add(v,p);return}
 if(refs.has(r))fail();refs.add(r);add('value',v);add('package',p);
 for(const pin of pins.split('|')){const pair=pin.match(/^(\w+)=([^=|\s]+)$/);if(!pair)fail();add('pin:'+pair[1],pair[2])}
 });return m
}
function compare(before,after,request){
 const a=parse(before),b=parse(after),p=parse(request,true),rows=[];
 for(const k of new Set([...p.keys(),...a.keys(),...b.keys()])){
 const x=a.get(k),y=b.get(k),goal=p.get(k);
 if(!goal&&x===y)continue;
 const status=goal?(!x?'目标不存在':goal===y?'符合':'未达目标'):'计划外';
 rows.push({字段:k,原值:x??'缺失',当前:y??'缺失',要求:goal??'保持原状',判定:status})
 }return {pass:rows.every(r=>r.判定==='符合'),rows}
}
const base=`ref,value,package,pins
J1,Power,HDR2,1=5V|2=GND
R1,330,0603,1=5V|2=LED
D1,Red,0805,A=LED|K=GND`,goal='ref,field,target\nR1,value,1k',ok=base.replace('330','1k');
const samples=[ok,ok.replace('K=GND','K=NC'),base,ok.replace('0603','0402'),ok+'\n'+ok.split('\n')[2]];
if(typeof module!=='undefined'){
 module.exports={compare,base,goal,samples};
 if(require.main===module){try{const args=process.argv.slice(2);if(args.length!==3)throw Error('node check.js before.csv after.csv plan.csv');const result=compare(...args.map(f=>require('fs').readFileSync(f,'utf8')));console.log(JSON.stringify(result,null,2));process.exitCode=result.pass?0:1}catch(e){console.error(e.message);process.exitCode=2}}
}
