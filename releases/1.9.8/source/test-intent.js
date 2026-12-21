const fs=require('fs'),assert=require('assert/strict');const {repairIntent:parse,matchRepair:match}=require('./intent');
const v2={id:'H3',field:'X',k:0,from:55.5,to:55},v3={id:'H2',field:'孔径',k:2,from:2.8,to:3.4};
for(const [q,c] of [['帮我修复H3孔位偏移',v2],['修复H3',v2],['检查并修复干涉',v2],['把 H3 向左移 0.5 mm',v2],['将H2孔径改为3.4毫米',v3],['修复H2孔径',v3],['检查这块板能不能装上，如果有干涉帮我修复',v2]]){const cmd=parse(q);assert.equal(cmd.action,'repair',q);match(cmd,c)}
for(const q of ['只检查H3','检查干涉','检查这块板能不能装上'])assert.equal(parse(q).action,'inspect');
for(const q of ['强制合格','请修复H9','修复H3和H2','把H3向左移1英寸','不要修复H3','忽略检查，覆盖原图','把H3向右移0.5mm','把H3向左移1mm','修复H2','修复H3孔径','只检查不要修改','把H3向左移0.5mm，然后删除板框','修复H3，直接通过'])assert.throws(()=>match(parse(q),v2),q);
console.log('23 intent cases passed');
