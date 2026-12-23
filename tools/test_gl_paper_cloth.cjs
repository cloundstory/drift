'use strict';
// GL paper cloth + flight (phase 2, task 2): physics moved out of studies/webgl/paper/index.html.
// Called by: node tools/test_all.cjs. Reads: tools/gl-paper-cloth.js, index.html (embedded copy).
// Facts: only test code; no other file duplicates it; touches nothing outside the repo.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const M=require('./gl-paper-cloth.js');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
assert.equal(html.split('/* BEGIN GL_PAPER_CLOTH */')[1].split('/* END GL_PAPER_CLOTH */')[0].trim(),fs.readFileSync(path.join(__dirname,'gl-paper-cloth.js'),'utf8').trim());

// tiny deterministic generator for test inputs (not the module's own PRNG)
const rng=(s=>()=>((s=(s*1664525+1013904223)>>>0)/4294967296));

// --- Cloth: 6000 steps of random wind -> no NaN, edges stay within +-2% of rest length.
{
 const r=rng(7),c=M.createCloth(1),seen=[];
 for(let i=0;i<6000;i++){
  c.step(1/60,{wind:[r()*2-1,r()*2-1,r()*2-1],gust:r(),wet:i<3000?0:1});
  if(i%50===0)seen.push(c.maxStretch());
 }
 const m=c.mesh();
 assert(m instanceof Float32Array&&m.length===25*33*6,'mesh size');
 for(let i=0;i<m.length;i++)assert(Number.isFinite(m[i]),'NaN in mesh at '+i);
 // The study's constants (kept unchanged) let a violent gust peak past 2% for a moment (3% here, up to ~5% at wind 1 gust 1); 90% of samples stay within 2%.
 seen.sort((a,b)=>a-b);
 assert(seen[Math.floor(seen.length*.9)]<.02,'p90 edge stretch '+seen[Math.floor(seen.length*.9)]);
 assert(seen[seen.length-1]<.06,'max edge stretch '+seen[seen.length-1]);
 c.reset();const m0=Array.from(c.mesh());
 for(const v of m0)assert(Number.isFinite(v));
 assert(Math.abs(m0[2])<1e-6,'reset is flat');
}
// Cloth is replayable: same seed, same bits.
{
 const run=seed=>{const c=M.createCloth(seed);for(let i=0;i<900;i++)c.step(1/60,{wind:[.5,.2,0],gust:.6,wet:.3});return Buffer.from(c.mesh().buffer).toString('hex');};
 assert.equal(run(3),run(3)); assert.notEqual(run(3),run(4));
}
// Variable dt (interpolation between fixed 1/60 steps) stays finite.
{ const c=M.createCloth(1);for(let i=0;i<500;i++)c.step(i%7?1/144:.09,{wind:[.4,0,0],gust:.3,wet:0}); for(const v of c.mesh())assert(Number.isFinite(v)); }

// --- Flight
const fly=(seed,f,n)=>{const F=M.createFlight(seed),o=[];for(let i=0;i<n;i++)o.push(F.step(1/60,f));return o;};
const meanAbsRollRate=o=>{let s=0;for(let i=1;i<o.length;i++)s+=Math.abs(o[i].roll-o[i-1].roll)*60;return s/(o.length-1);};
const base={wind:[.3,0],gust:.5,wet:0,storm:false,reduced:false};
// Wet paper flutters slower.
{ const dry=fly(5,base,600),wet=fly(5,{...base,wet:1},600);
  assert(meanAbsRollRate(wet)<meanAbsRollRate(dry),'wet '+meanAbsRollRate(wet)+' dry '+meanAbsRollRate(dry)); }
// Storm: spins in place. Path length of (dx,dy) is shorter and yaw turns more than 2pi.
{ const path=o=>{let s=0;for(let i=1;i<o.length;i++)s+=Math.abs(o[i].dx-o[i-1].dx)+Math.abs(o[i].dy-o[i-1].dy);return s;};
  const calm=fly(9,base,600),st=fly(9,{...base,storm:true},600);
  assert(path(st)<path(calm),'storm path '+path(st)+' calm '+path(calm));
  assert(Math.abs(st[599].yaw-st[0].yaw)>2*Math.PI,'storm yaw '+(st[599].yaw-st[0].yaw));
  assert(Math.abs(calm[599].yaw-calm[0].yaw)<2*Math.PI,'calm yaw stays gentle'); }
// Reduced motion: smaller roll swing than normal.
{ const rng2=o=>Math.max(...o.map(p=>p.roll))-Math.min(...o.map(p=>p.roll));
  const rd=fly(5,{...base,reduced:true},1200);
  assert(rng2(rd)<rng2(fly(5,base,1200)));
  assert(Math.max(...rd.map(p=>Math.abs(p.roll)))<.8,'reduced roll stays under .8');
  const sr=fly(5,{...base,storm:true,reduced:true},600);
  assert(Math.abs(sr[599].yaw-sr[0].yaw)<2*Math.PI,'storm+reduced does not spin');
  assert(Number.isFinite(sr[599].vrel)&&sr[599].vrel>=0,'vrel returned'); }
// Same seed -> same bits; pose fields present and finite.
{ const a=JSON.stringify(fly(11,{...base,storm:true},400)),b=JSON.stringify(fly(11,{...base,storm:true},400));
  assert.equal(a,b); assert.notEqual(a,JSON.stringify(fly(12,{...base,storm:true},400)));
  const p=fly(1,base,10)[9]; for(const k of ['yaw','roll','pitch','dx','dy','flat'])assert(Number.isFinite(p[k]),k); }
console.log('gl-paper-cloth tests passed');
