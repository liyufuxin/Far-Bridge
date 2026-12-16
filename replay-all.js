const {replay}=require('./replay');
const fs=require('node:fs'),path=require('node:path');
const cases=[['DeepSeek-V4.1-Flash','deepseek-flash'],['GLM-5.4','glm'],['Kimi-K3.1-Pro','kimi'],['Hy4 flash','hy4'],['MiniMax-M4','minimax'],['Qwen4-Max','qwen'],['Codex (6 Astra, version unconfirmed; extra trailing backslash)','codex']];
for(const [model,key] of cases){
 const r=replay(fs.readFileSync(path.join(__dirname,'cases',key+'.txt'),'utf8'));
 console.log(model,r.rows.filter(t=>t.pass).length+'/5',r.rows.map(t=>t.actual).join(' / '));
 if(!r.passed)process.exitCode=1;
}
