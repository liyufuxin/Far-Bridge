const assert=require('node:assert/strict'),{review,parseRequest,grade,tasks}=require('./review'),board=require('./fb01.json');
for(const model of [true,false])for(const [q,tool,gap] of tasks){
 if(tool===null){assert.throws(()=>parseRequest(q,model));continue}
 const req=parseRequest(q,model);assert.deepEqual(req,{tool,gap});
 const r=review(board,req);assert.equal(r.before.worst.status,({10:'干涉',8:'余量不足',6:'通过'})[tool]);
 if(tool!==6){assert.equal(r.dist,tool===10?1.5:.5);assert.ok(r.after.rows.every(row=>row.clearance>=gap));}
}
for(const s of ['刀杆粗10毫米，单边净空0.5mm','用旋具直径10mm，避让距离0.5毫米'])assert.deepEqual(parseRequest(s,true),{tool:10,gap:.5});
for(const q of ['孔径10mm，间隙0.5mm','工具半径5mm，间隙0.5mm','工具直径-3mm，间隙1mm','工具直径10mm，间隙1mm，间隙0.5mm','工具直径10cm，间隙1mm'])assert.throws(()=>parseRequest(q,true));
const answers=tasks.map(t=>t.slice(1));assert.ok(grade(JSON.stringify(answers)).every(t=>t.pass));answers[0]=[1,1];assert.equal(grade(JSON.stringify(answers))[0].pass,false);assert.throws(()=>grade('[]'));
console.log('Offline classification, rules, geometry, rejection and response scoring passed');
