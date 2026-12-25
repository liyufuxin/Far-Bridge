'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {cfg, sha} = require('./fixtures.cjs');
const version = cfg.version;
const tag = 'v' + version;
const root = path.resolve(__dirname, '..');
const folder = path.join(root, 'releases', version);
const built = path.resolve(process.argv[2] || path.join(__dirname,'dist'));
const file = name => path.join(folder, name);
const read = name => fs.readFileSync(path.join(built, name));
const name = `Far-Bridge-${version}`;
const html = `${name}.html`, zip = `${name}.zip`;
const header = fs.readFileSync(path.join(root,'README.md'),'utf8');
for(const asset of [html, zip]) assert(header.includes(`/download/${tag}/${asset}`), asset);
assert(read(html).equals(fs.readFileSync(file(html))), 'HTML differs from build');
const entries = read('SHA256.txt').toString().trimEnd().split(/\r?\n/);
const count = new Set();
for(const row of entries) {
  const [digest, relative] = row.split('  ');
  assert(relative && !path.isAbsolute(relative) && !relative.split(/[\\/]/).includes('..'));
  assert(!count.has(relative));
  count.add(relative);
  const data = read(relative);
  assert.equal(sha(data),digest,relative);
  if(relative.endsWith('.json')) {
    const report = JSON.parse(data.toString());
    if(report.data?.type==='far-bridge-pcb-revision') {
      assert.equal(report.data.version,version,relative);
      assert.equal(sha(JSON.stringify(report.data)),report.checksum,relative);
    } else assert.equal(report.version,version,relative);
  }
  if(/\.(txt|md|html)$/.test(relative)) {
    assert(data.includes(version),relative);
    assert(!data.includes('__VERSION__'),relative);
  }
}
assert(count.has(html) && count.has('双接口改版/改版任务-J1.json'));
const digest = key => sha(fs.readFileSync(file(key)));
const metadata = {version,tag,prerelease:version.includes('-'),workbench:html,workbenchSHA256:digest(html),bundle:zip,bundleSHA256:digest(zip),manifestSHA256:sha(read('SHA256.txt')),files:count.size+1};
const update = process.argv.includes('--write');
function check(name, content) {
  if(update) fs.writeFileSync(file(name),content);
  assert.equal(fs.readFileSync(file(name),'utf8'),content,name);
}
check('version.json',JSON.stringify(metadata,null,2)+'\n');
check('SHA256.txt',[html,zip,'version.json','README.md'].map(k=>`${digest(k)}  ${k}\n`).join(''));
console.log(tag, metadata.files, 'files including manifest, tasks, versioned docs and release checksums OK');
