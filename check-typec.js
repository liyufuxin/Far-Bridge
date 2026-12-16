const fs=require('node:fs'),assert=require('node:assert/strict');
const live=new Map();const stream=fs.readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/).filter(s=>/^\{"type":"(VIA|LINE|PAD)"/.test(s));
for(const s of stream){const [a,b]=s.split('||'),{id,type}=JSON.parse(a);if(b==='|')live.delete(id);else live.set(id,{type,...JSON.parse(b.replace(/\|$/,''))})}
const data=[...live.values()];
const pads=data.filter(o=>o.type==='PAD'),lines=data.filter(o=>o.type==='LINE');
assert.equal(pads.length,22);assert.ok(lines.every(l=>l.layerId===1));
const key=(x,y)=>[x,y].map(n=>Math.round(n*.0254*100)).join(',');
assert.equal(data.filter(o=>o.type==='VIA').length,0);
for(const [i,xy] of ['500,500','5500,500','5500,3500','500,3500'].entries()){
 const h=pads.find(p=>p.num==='H'+(i+1));assert.ok(!h.plated&&Math.abs(h.hole.width*.0254-3.4)<.002&&key(h.centerX,h.centerY)===xy);
}
const nets={VBUS5:['J1.B9','J1.A9','R1.1'],LED_A:['R1.2','D1.A'],GND:['D1.K','J1.B12','J1.A12','J1.S1','J1.S2','J1.S3','J1.S4','R2.2','R3.2'],CC1:['J1.A5','R2.1'],CC2:['J1.B5','R3.1']};
for(const [i,id] of ['B12','B9','A5','B5','A9','A12','S1','S2','S3','S4'].entries()){
 const p=pads.find(p=>p.num==='J1.'+id),d=p.defaultPad;
 const ref=[[27.25,5.905,.8,1.2],[28.48,5.905,.76,1.2],[29.5,5.905,.7,1.2],[30.5,5.905,.7,1.2],[31.52,5.905,.76,1.2],[32.75,5.905,.8,1.2],[24.875,5.85,1.8,1.35],[24.875,2.27,1.8,1.5],[35.125,5.85,1.8,1.35],[35.125,2.27,1.8,1.5]][i];
 assert.ok([p.centerX,p.centerY,d.width,d.height].every((v,j)=>Math.abs(v*.0254-ref[j])<.002),id);
}
for(const [net,ends] of Object.entries(nets)){
 const pair=pads.filter(p=>p.netName===net);assert.deepEqual(pair.map(p=>p.num).sort(),[...ends].sort());assert.ok(pair.every(p=>!p.hole&&p.layerId===1));
 const segs=lines.filter(l=>l.netName===net&&l.layerId===1).map(l=>[key(l.startX,l.startY),key(l.endX,l.endY)]);
 const reached=new Set([key(pair[0].centerX,pair[0].centerY)]);
 for(let i=0;i<segs.length;i++)for(const [a,b] of segs){if(reached.has(a))reached.add(b);if(reached.has(b))reached.add(a)}
 assert.ok(pair.every(p=>reached.has(key(p.centerX,p.centerY)))&&segs.flat().every(p=>reached.has(p)));
 console.log(net,ends.join(' -> '),segs.length,'segments OK');
}


