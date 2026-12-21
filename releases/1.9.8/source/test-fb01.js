const assert=require('node:assert/strict');
const {compare}=require('./compare-fb01'),{fixture}=require('./pair');
const data=require('./fb01.json');
const cad=(shift=0)=>'0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n'+fixture(1.7,shift);
const small=cad().replace(/(H2[\s\S]*?\r\n40\r\n)1\.7/,'$1'+'1.4');
for(const [i,d] of [cad(),cad(.5),small].entries()){
 const text=process.argv[2]?require('node:fs').readFileSync(require('node:path').join(process.argv[2],`PCB_V${i+1}.dxf`),'utf8'):d;
 const rows=compare(data,text);
 assert.deepEqual(rows.map(r=>r.changes),[[],i===2?['孔径']:[],i===1?['X']:[],[]]);
 if(i===1)assert.equal(rows[2].delta[0].toFixed(2),'0.50');
 if(i===2)assert.equal(rows[1].delta[2].toFixed(2),'-0.60');
}
for(const change of [b=>b.unit='mm',b=>b.origin.offsetY=1,b=>b.holes[0].plated=true,b=>b.holes[0].offset[0]=1,b=>b.holes[0].id='H2',b=>b.outline[0][3]=100]){
 const copy=structuredClone(data);change(copy.value);assert.throws(()=>compare(copy,cad()));
}
assert.throws(()=>compare(data,fixture(1.7)));
console.log('FB-01: 12 hole results and 7 invalid input cases passed');
