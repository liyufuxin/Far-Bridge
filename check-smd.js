const fs=require('node:fs'),assert=require('node:assert/strict');
const data=fs.readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/).map(s=>{const [a,b]=s.split('||');return {type:JSON.parse(a).type,...JSON.parse(b.replace(/\|$/,''))}});
const pads=data.filter(o=>o.type==='PAD'),lines=data.filter(o=>o.type==='LINE');
assert.equal(pads.length,10);assert.equal(lines.length,5);
const key=(x,y)=>[x,y].map(n=>Math.round(n*.0254*100)).join(',');
assert.equal(data.filter(o=>o.type==='VIA').length,0);
for(const [i,xy] of ['500,500','5500,500','5500,3500','500,3500'].entries()){
 const h=pads.find(p=>p.num==='H'+(i+1));assert.ok(!h.plated&&Math.abs(h.hole.width*.0254-3.4)<.002&&key(h.centerX,h.centerY)===xy);
}
for(const p of pads.filter(p=>p.netName)){assert.equal(key(p.defaultPad.width,p.defaultPad.height),p.num.startsWith('J')?'300,200':'110,140')}
const nets={VBUS5:['J1.P','R1.1'],LED_A:['R1.2','D1.A'],GND:['D1.K','J1.N']};
for(const [net,ends] of Object.entries(nets)){
 const pair=pads.filter(p=>p.netName===net);assert.deepEqual(pair.map(p=>p.num).sort(),[...ends].sort());assert.ok(pair.every(p=>!p.hole&&p.layerId===1));
 const segs=lines.filter(l=>l.netName===net&&l.layerId===1).map(l=>[key(l.startX,l.startY),key(l.endX,l.endY)]);
 const reached=new Set([key(pair[0].centerX,pair[0].centerY)]);
 for(let i=0;i<segs.length;i++)for(const [a,b] of segs){if(reached.has(a))reached.add(b);if(reached.has(b))reached.add(a)}
 assert.ok(reached.has(key(pair[1].centerX,pair[1].centerY))&&segs.flat().every(p=>reached.has(p)));
 console.log(net,ends.join(' -> '),segs.length,'segments OK');
}

