'use strict';
const fs=require('node:fs'),{spawnSync}=require('node:child_process');
const tests=fs.readdirSync(__dirname).filter(n=>/^test(?:-[\w-]+)?\.c?js$/.test(n)&&n!=='test-all.cjs').sort();
for(const name of tests){
  const r=spawnSync(process.execPath,[name,...(name==='test-view.js'?['fixtures']:[])],{cwd:__dirname,encoding:'utf8'});
  if(r.status!==0){console.error(name,r.error||r.stdout,r.stderr);process.exit(1)}
  console.log('PASS',name);
}
console.log(`${tests.length} scripts passed · Far Bridge ${require('./version')}`);
