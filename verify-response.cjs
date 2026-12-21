'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const version=require('./version'),{b,A,a,mate}=require('./cases.cjs');
const check=require('./check-proposal'),task=require('./case-task')(a);
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const read=p=>fs.readFileSync(path.join(__dirname,p));
const steps={version,suite:'FB20-CASE-A-r1',taskSHA256:digest(task),pcbSHA256:digest(read('examples/demo.epru')),caseSHA256:digest(read('examples/Case-A.dxf'))};
function verify(raw){return {...steps,answerSHA256:digest(raw),...check(raw,b,A,mate)}}
module.exports={steps,task,verify};
if(require.main===module){
  const file=process.argv[2];
  if(file==='--task')process.stdout.write(task);
  else try{
    if(!file)throw Error('node verify-response.cjs --task 或 node verify-response.cjs 回答.json');
    const raw=fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'');
    const report=verify(raw);console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
  }catch(e){console.error(JSON.stringify({...steps,passed:false,error:e.message}));process.exitCode=2}
}
