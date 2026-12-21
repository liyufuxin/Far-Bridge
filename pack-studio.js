const FB_VERSION=require('./version');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
// The assembly template is the source of truth. Keep the standalone studio in sync too.
const template=read('assembly.inc').trim();
const studio=read('studio.html');
const section=/<div id="dropShade"[\s\S]*?<dialog id="assembly"[\s\S]*?<\/dialog>/;
if(!section.test(studio))throw Error('未找到装配模板位置');
const synced=studio.replace(section,()=>template);
for(const id of ['assembly','stackTol','postCheck','holeCheck','holeReserve','holeResult','stackSave','rangeSave','save','fbRun']){
 if(synced.split('id="'+id+'"').length!==2)throw Error('工作台控件缺失或重复 · '+id);
}
const scripts=Array.from(synced.matchAll(/<script src="([\w.-]+)"\s*><\/script>/g),m=>m[1]);
let prior=-1;
for(const file of ['studio.js','range-ui.js','package-ui.js','assembly-practice.js','assembly.js','ask-ui.js']){
 const i=scripts.indexOf(file);
 if(i<=prior||scripts.lastIndexOf(file)!==i)throw Error('工作台脚本缺失、重复或顺序异常 · '+file);
 prior=i;
}
if(synced!==studio)fs.writeFileSync(path.join(__dirname,'studio.html'),synced);
function inline(page){return (page==='studio'?synced:read(page+'.html')).replace(/<script src="?([\w.-]+)"?><\/script>/g,(_,f)=>'<script>'+read(f)+'</script>')}
const pages={};
for(const page of ['tolerance','access','fit','pair','index','assistant']){
 pages[page]=inline(page==='index'?'change-review':page).replace(/<a href=[^>]+>(.*?)<\/a>/g,'<span>$1</span>');
 if(page==='index')pages[page]=pages[page].replace(/<small>.*?<h1>.*?<\/h1>/,'<small data-fb-version></small><h1>电气改版审查</h1>');
}
const src=inline('studio').replace(/<link rel="stylesheet" href="([\w.-]+\.css)">/g,(_,f)=>'<style>'+read(f)+'</style>')
 .replace('src="bridge.png"','src="data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'bridge.png')).toString('base64')+'"')
 .replace('<body>',()=>'<body><script>const packedPages='+JSON.stringify(pages).replaceAll('<','\\u003c')+'</script>');
fs.writeFileSync(process.argv[2]||`Far-Bridge-${FB_VERSION}.html`,src);
