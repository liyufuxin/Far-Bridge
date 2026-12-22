'use strict';
const {read,sha,examples,cfg}=require('./fixtures.cjs'),fs=require('node:fs'),path=require('node:path');
const lib=['outline','pour-geometry','copper','formats','pro-project','bundle','dxf-base','case-dxf','case-mate','case-task'].map(name=>read('../'+name+'.js')).concat(read('engine.js'),read('check.js')).join('\n');
const data={cfg,examples:examples.map(e=>({...e,pcb:Object.fromEntries(['outline','mounting','lines','vias','mountingRefs','thickness','omitted','format','cutouts','pads'].map(k=>[k,e.pcb[k]])),history:e.history.map(({id,vendor,raw})=>({id,vendor,raw}))}))};
const replace={STYLE:read('style.css'),LIBS:lib,APP:read('app.js'),BRAND:read('brand.svg').trim(),DATA:JSON.stringify(data).replaceAll('<','\\u003c')};
const html=read('index.html').replace(/__(STYLE|LIBS|APP|BRAND|DATA)__/g,(_,k)=>replace[k]).replaceAll('\r\n','\n');
const out=path.resolve(process.argv[2]||path.join(__dirname,'dist'));
fs.mkdirSync(out,{recursive:true});const name='Far-Bridge-'+cfg.version+'.html';fs.writeFileSync(path.join(out,name),html);
for(const e of examples){fs.writeFileSync(path.join(out,e.boardFile),read(e.id==='esp'?'../examples/demo.epru':'../samples/Fan.epcb2'));fs.writeFileSync(path.join(out,e.shellFile),e.src)}
console.log(name,sha(html),Buffer.byteLength(html));
