'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const current=require('./version'),{steps}=require('./verify-response.cjs');
const base=path.resolve(__dirname,'releases'),dir=path.join(base,current),app=`Far-Bridge-${current}.html`;
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function checkList(root){
  const rows=fs.readFileSync(path.join(root,'SHA256.txt'),'utf8').trim().split(/\r?\n/);
  for(const row of rows){
    const m=/^([a-f0-9]{64})  (.+)$/i.exec(row);assert(m,row);
    const file=path.resolve(root,m[2]);assert(file.startsWith(root+path.sep));
    assert.equal(sha(file),m[1].toLowerCase(),m[2]);
  }
  console.log(path.basename(root),rows.length,'checksums OK');
}
const meta=JSON.parse(fs.readFileSync(path.join(dir,'version.json'),'utf8'));
for(const [k,v] of Object.entries(steps))assert.equal(meta[k],v,k);
assert.equal(sha(path.join(__dirname,app)),meta.workbenchSHA256);
assert.equal(sha(path.join(__dirname,'examples/task.txt')),meta.taskSHA256);
const readme=fs.readFileSync(path.join(__dirname,'README.md'),'utf8');
assert(readme.includes('#嘉立创EDA AI生态热身赛')&&readme.includes(current));
for(const [,target] of readme.matchAll(/\]\(([^)]+)\)/g))if(!/^https?:|^#/.test(target))assert(fs.existsSync(path.join(__dirname,target)),target);
checkList(dir);checkList(path.join(base,'1.9.8'));console.log('Version, app, compatibility task and local links OK');
