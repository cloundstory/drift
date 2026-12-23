'use strict';
// Runs every tools/test_*.cjs in its own process, one at a time, from the repo root.
// One at a time: several tests rewrite the same *_TESTS.json reports in the root.
// Exit code is 1 if any test fails, so CI and humans see the same verdict.
const {spawnSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const files=fs.readdirSync(__dirname).filter(f=>/^test_.+\.cjs$/.test(f)&&f!=='test_all.cjs').sort();
if(!files.length){console.error('ไม่พบ tools/test_*.cjs เลย — runner ผิดที่หรือ checkout ไม่ครบ');process.exit(1);}
const failed=[];
for(const file of files){
  const start=Date.now();
  const r=spawnSync(process.execPath,[path.join('tools',file)],{cwd:root,encoding:'utf8',timeout:5*60000,maxBuffer:64*1024*1024});
  const secs=((Date.now()-start)/1000).toFixed(1);
  if(r.status===0){console.log(`ผ่าน  ${file}  (${secs}s)`);continue;}
  const out=`${r.stderr||''}\n${r.stdout||''}`.split('\n').map(l=>l.trim()).filter(Boolean);
  const reason=r.error?r.error.message:(out.find(l=>/^[A-Za-z]*Error\b/.test(l))||out.find(l=>/Error/.test(l))||out[0]||`exit ${r.status}`);
  failed.push({file,reason});
  console.log(`แดง  ${file}  (${secs}s)\n      ${reason}`);
}
console.log(`\nผ่าน ${files.length-failed.length} / แดง ${failed.length}`);
for(const {file,reason} of failed)console.log(`  - ${file}: ${reason}`);
if(failed.length)process.exitCode=1;
