const fs=require('node:fs'),crypto=require('node:crypto');
const {grade,review,promptText}=require('./review');
const board=require('./fb01.json');
function replay(raw){
 const expected=['干涉','余量不足','通过','待澄清','待澄清'];
 const rows=grade(raw).map((item,i)=>{
  let result=null,actual='无效参数';
  const a=item.answer;
  if(Array.isArray(a)&&a.length===2){
   if(a[0]===null&&a[1]===null)actual='待澄清';
   else try{result=review(board,{tool:a[0],gap:a[1]});actual=result.before.worst.status}catch{}
  }
  const pass=item.pass&&actual===expected[i]&&(!result||result.before.pass||result.after?.pass===true);
  return {...item,expectedStatus:expected[i],actual,pass,result};
 });
 return {suite:'FB-01 / 0.9 / five prompts',origin:'手工导入，厂商与版本需核对宿主记录',promptText,raw,sha256:crypto.createHash('sha256').update(raw).digest('hex'),rows,passed:rows.every(r=>r.pass)};
}
module.exports={replay};
if(require.main===module){try{
 const [file,vendor,model]=process.argv.slice(2);
 if(file==='--prompt')console.log(promptText);
 else{
  if(!file||!vendor||!model)throw Error('node replay.js 回答.txt 厂商 "模型名及版本"');
  const record=replay(fs.readFileSync(file,'utf8'));
  console.log(JSON.stringify({vendor,model,replayedAt:new Date().toISOString(),...record},null,2));
  if(!record.passed)process.exitCode=1;
 }
}catch(e){console.error(e.message);process.exitCode=2}}
