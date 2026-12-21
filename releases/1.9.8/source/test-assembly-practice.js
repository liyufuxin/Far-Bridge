'use strict';
const assert=require('node:assert/strict');
const {mountingHoleClearance,report}=require('./assembly-practice');
const pcb={mounting:[{id:'H1',x:2,y:2,r:1},{id:'H2',x:8,y:8,r:1}]};
const parts=[
 {id:'C7',side:'top',outline:[[[2.8,1],[4.8,1],[4.8,3],[2.8,3]]]},
 {id:'J8',side:'top',outline:[[[6,6],[7,6],[7,7],[6,7]]]},
 {id:'U1',side:'bottom',outline:[]}
];
const a=mountingHoleClearance(pcb,parts,'top',0.2);
assert.equal(a.holes,2);
assert.equal(a.components,2);
assert.equal(a.risks.length,1);
assert.equal(a.risks[0].hole,'H1');
assert.equal(a.risks[0].ref,'C7');
assert(a.risks[0].gap<0);
const b=mountingHoleClearance(pcb,parts,'bottom',0.2);
assert.equal(b.missing.length,1);
assert.equal(b.missing[0],'U1');
assert.match(report(a),/发现风险/);
console.log('assembly-practice tests passed');
