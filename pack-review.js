const fs=require('node:fs');
const html=fs.readFileSync('assistant.html','utf8').replace(/<script src="([\w.-]+)"><\/script>/g,(_,file)=>'<script>'+fs.readFileSync(file,'utf8')+'</script>');
fs.writeFileSync(`Far-Bridge-${require('./version')}-review.html`,html);


