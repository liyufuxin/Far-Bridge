const assert=require('node:assert/strict');
const {compareOutline}=require('./outline'),{compare}=require('./compare-fb01');
const {fixture}=require('./pair'),data=require('./fb01.json');
function drawing(left=0,right=60){
 const points=[[left,0],[right,0],[right,40],[left,40]];
 const outline=[0,'LWPOLYLINE',8,'Outline',90,4,70,1,...points.flatMap(([x,y])=>[10,x,20,y])].join('\r\n');
 return '0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n'+fixture(1.7).replace('ENTITIES','ENTITIES\r\n'+outline);
}
for(const [text,expected] of [[drawing(),[]],[drawing(0,60.5),['右边','宽度']],[drawing(.5,60.5),['左边','右边']]]){
 assert.ok(compare(data,text).every(r=>!r.changes.length));
 const changes=compareOutline(data,text).filter(r=>r.changed);
 assert.deepEqual(changes.map(r=>r.name),expected);
 assert.ok(changes.every(r=>Math.abs(r.delta-.5)<.00001));
}
for(const [key,value] of [['Outline','Other'],['70\r\n1','70\r\n0'],['90\r\n4','42\r\n0.5\r\n90\r\n4'],['$INSUNITS\n70\n4','$INSUNITS\n70\n1']])assert.throws(()=>compareOutline(data,drawing().replace(key,value)));
console.log('3 outline comparisons and 4 invalid inputs passed');
if(process.argv[2])require('node:fs').writeFileSync(process.argv[2],drawing(0,60.5));

assert(compareOutline(data,drawing().replace('10\r\n60','10\r\n59')).some(x=>x.name==='外形不同'));
