const fs=require('node:fs'),assert=require('node:assert/strict');
const data=fs.readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/).map(s=>{const [a,b]=s.split('||');return {type:JSON.parse(a).type,...JSON.parse(b.replace(/\|$/,''))}});
const pads=data.filter(o=>o.type==='PAD'),lines=data.filter(o=>o.type==='LINE');
assert.equal(pads.length,10);assert.equal(lines.length,6);
const key=(x,y)=>[x,y].map(n=>Math.round(n*.0254*100)).join(',');
// EDA saved the trailing minus sign as J1. Identify it only at the expected ground position.
for(const p of pads)if(p.num==='J1'&&p.netName==='GND'&&key(p.centerX,p.centerY)==='1000,1246')p.num='J1-';
const nets={VBUS5:['J1+','R1.1'],LED_A:['R1.2','D1.A'],GND:['D1.K','J1-']};
for(const [net,ends] of Object.entries(nets)){
 const pair=pads.filter(p=>p.netName===net);assert.deepEqual(pair.map(p=>p.num).sort(),[...ends].sort());assert.ok(pair.every(p=>p.plated&&p.layerId===12));
 const segs=lines.filter(l=>l.netName===net&&l.layerId===1).map(l=>[key(l.startX,l.startY),key(l.endX,l.endY)]);
 const reached=new Set([key(pair[0].centerX,pair[0].centerY)]);
 for(let i=0;i<segs.length;i++)for(const [a,b] of segs){if(reached.has(a))reached.add(b);if(reached.has(b))reached.add(a)}
 assert.ok(reached.has(key(pair[1].centerX,pair[1].centerY))&&segs.flat().every(p=>reached.has(p)));
 console.log(net,ends.join(' -> '),segs.length,'segments OK');
}
