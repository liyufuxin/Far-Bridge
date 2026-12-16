const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
function inline(page){return read(page+'.html').replace(/<script src="?([\w.-]+)"?><\/script>/g,(_,f)=>'<script>'+read(f)+'</script>')}
const pages={};
for(const page of ['tolerance','access','fit','pair','index','assistant']){
 pages[page]=inline(page).replace(/<a href=[^>]+>(.*?)<\/a>/g,'<span>$1</span>');
 if(page==='index')pages[page]=pages[page].replace(/<small>.*?<h1>.*?<\/h1>/,'<h1>电气改版审查</h1>');
}
const src=inline('studio').replace('<link rel="stylesheet" href="studio.css">',()=>'<style>'+read('studio.css')+'</style>')
 .replace('src="bridge.png"','src="data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'bridge.png')).toString('base64')+'"')
 .replace('<body>',()=>'<body><script>const packedPages='+JSON.stringify(pages).replaceAll('<','\\u003c')+'</script>');
fs.writeFileSync(process.argv[2]||'Far-Bridge-1.5.html',src);
