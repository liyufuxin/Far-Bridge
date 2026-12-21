'use strict';
const assert=require('node:assert/strict');
const lib=require('./package-library');
const cap={id:'c1',modelTitle:'CAP-12.5',manufacturer:'Vendor A',partNumber:'CAP-470-16',source:'Datasheet DS-4 Rev.B p.12',checkedOn:'2026-12-19',kind:'cap',orientation:null,dimensions:{height:13.2,planWidth:12.5,planHeight:12.5,diameter:12.5,topClearance:2,backsideLead:0},verified:true};
const port={id:'j1',modelTitle:'TYPE-C-16P',manufacturer:'Vendor B',partNumber:'USB-C-01',source:'Drawing D-9 Rev.2',checkedOn:'2026-12-18',kind:'port',orientation:'unknown',dimensions:{height:8.45,planWidth:9,planHeight:6.8,faceHeight:7.2,recommendedWindowW:8.9,recommendedWindowH:7},verified:true};
const doc=lib.document([cap,port]);
assert.equal(doc.unit,'mm');assert.equal(lib.parse(JSON.stringify(doc)).entries.length,2);
assert.equal(lib.entry({...cap,dimensions:{...cap.dimensions,diameter:'12.501'}}).dimensions.diameter,12.501);
const invalid=[
 [{...cap,verified:false},/人工核对/],
 [{...cap,source:''},/数据来源/],
 [{...cap,checkedOn:'2026-02-30'},/核对日期/],
 [{...cap,extra:'shell'},/不支持的字段/],
 [{...cap,dimensions:{...cap.dimensions,caseWidth:20}},/不支持保存/],
 [{...cap,dimensions:{...cap.dimensions,height:0}},/尺寸无效/],
 [{...cap,dimensions:{...cap.dimensions,diameter:'12.1234'}},/最多三位小数/],
 [{...cap,orientation:'side'},/电容记录/],
 [{...cap,dimensions:{...cap.dimensions,planWidth:null}},/平面参考/],
 [{...port,orientation:'upright'},/接口方向/],
 [{...port,dimensions:{...port.dimensions,externalCableSpace:40}},/不支持保存/],
 [{...port,source:'\nunsafe'},/数据来源/]
];
for(const [row,re] of invalid)assert.throws(()=>lib.entry(row),re);
assert.throws(()=>lib.parse(JSON.stringify({...doc,unit:'inch'})),/格式或版本/);
assert.throws(()=>lib.parse(JSON.stringify({...doc,version:99})),/格式或版本/);
assert.throws(()=>lib.parse(JSON.stringify({...doc,unexpected:true})),/格式或版本/);
assert.throws(()=>lib.document([cap,{...cap}]),/重复记录编号/);
assert.throws(()=>lib.document(Array.from({length:501},(_,i)=>({...cap,id:'id-'+i}))),/最多包含/);
assert.throws(()=>lib.parse('no json'),/有效 JSON/);
assert.throws(()=>lib.parse('x'.repeat(1_000_001)),/1 MB/);
assert.equal(lib.cleanTitle('  ＴＹＰＥ-C-16P  '),'TYPE-C-16P');
console.log('package-library core checks passed');