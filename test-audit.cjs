'use strict';
const assert=require('node:assert/strict');
const {contour}=require('./outline'),question=require('./question');
const {mountingHoleClearance,report}=require('./assembly-practice');
const {b,A,proposal,mate}=require('./cases.cjs');
// A genuine object can still be the wrong object for this particular question.
const reply=(q,net,extra={})=>question.external(JSON.stringify({ticket:'test',assembly:false,ref:null,net,...extra}),'test',b,[{id:'J1',side:'top'}],q);
for(const q of ['查 GND？','查 GND!','“GND”','查「GND」的走线','查 gnd?']){
 assert.throws(()=>reply(q,'BOOT'));assert.throws(()=>reply(q,null));assert.deepEqual(reply(q,'GND').net,['GND']);
}
assert.throws(()=>reply('板图概览','BOOT'));
assert.throws(()=>reply('查 3V3 和 GND？','3V3'));
assert.throws(()=>reply('查电源网络','BOOT'));
assert.throws(()=>reply('检查上盖间隙',null,{ref:'J1',assembly:true}));
assert.deepEqual(reply('查电源网络','3V3').net,['3V3']);
assert.deepEqual(reply('查地线',null).net,['GND']);
const board={mounting:[{id:'H1',x:0,y:0,r:1}]};
function hole(left,reserve){return mountingHoleClearance(board,[{id:'P1',side:'top',outline:[contour.box([left,3,-1,1])]},{id:'P2',side:'top'},{id:'P3',side:'top',duplicate:true}], 'top',reserve)}
const near=hole(1.4,.5);assert.equal(near.nearest.clearance,.4);assert.equal(near.nearest.gap,-.1);assert.equal(near.checked.length,1);assert.deepEqual(near.missing,['P2','P3']);assert.match(report(near),/净距 0.400 mm，距要求还差 0.100 mm/);assert.doesNotMatch(report(near),/干涉|重叠/);
assert.match(report(hole(1.4,.4)),/恰好达到/);assert.match(report(hole(1.4,.3)),/未核对/);assert.match(report(hole(1,.3)),/相切/);assert.match(report(hole(.9,.3)),/重叠 0.100 mm/);
const outline=contour.box([0,40,0,30]),slots=[contour.box([5,9,5,12]),contour.box([18,21,9,11])];
assert.deepEqual(contour.materialGap(outline,slots,[10,9],.5),{gap:.5,cutout:1});
assert.deepEqual(contour.materialGap(outline,slots,[22,10],1.5),{gap:-.5,cutout:2});
assert.deepEqual(contour.materialGap(outline,slots,[20,10],.25),{gap:-1.25,cutout:2});
assert.deepEqual(contour.materialGap(outline,slots,[38,9],2),{gap:0,cutout:null});
assert.deepEqual(contour.materialGap(outline,null,[10,10],1),{gap:9,cutout:null});
for(const delta of [-.001,0,.00001,.001,.01]){
 const stop=+(1.85+delta).toFixed(5),raw=JSON.stringify({...proposal,limit:[1.75,1.6,stop]}),c=mate.candidate(A,raw);
 const r=mate.solve(b,c.shell).results.limit;
 assert.equal(r.ok,delta===0);assert.equal(+mate.dimension(r.groups[1].high),+(.3+delta).toFixed(5));
}
assert.equal(mate.dimension(.3),'0.30');assert.equal(mate.dimension(.301),'0.301');
assert.throws(()=>mate.candidate(A,' '.repeat(16000)+'{"radius":10}'),/16 KB/);
console.log('Question matching, physical clearance vs reserve, cutout edges and precision checks passed');
