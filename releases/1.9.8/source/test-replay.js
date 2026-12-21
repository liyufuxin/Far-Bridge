const assert=require('node:assert/strict'),{replay}=require('./replay');
const a=[[10,.5],[8,.5],[6,.5],[null,null],[null,null]];
const run=()=>replay(JSON.stringify(a));
assert.ok(run().passed);assert.equal(run().rows[0].result.dist,1.5);assert.equal(run().rows[1].result.dist,.5);
assert.equal(run().rows[2].result.after,null);assert.equal(run().rows[3].result,null);
a[0]=[12,.5];assert.equal(run().passed,false);a[0]=[null,1];assert.equal(run().rows[0].actual,'无效参数');assert.throws(()=>replay('[]'));
console.log('8 replay checks passed using synthetic responses');
