'use strict';
// GL chase scene (phase 2, task 1): pure scene logic, no GPU.
// Called by: node tools/test_all.cjs. Reads: tools/gl-chase-model.js, index.html (embedded copy).
const fs=require('node:fs'),assert=require('node:assert/strict');
const M=require('./gl-chase-model.js');
const html=fs.readFileSync('index.html','utf8');

// Embedded block is the module, byte for byte.
assert.equal(html.split('/* BEGIN GL_CHASE_MODEL */')[1].split('/* END GL_CHASE_MODEL */')[0].trim(),fs.readFileSync('tools/gl-chase-model.js','utf8').trim());

const leg=wc=>wc===undefined?[1,0,0,0,0,0,0,0]:[1,0,0,0,0,0,0,0,wc];

// Clear sky: at most a couple of small far clouds, no giants.
{ const s=M.horizonSky(leg(0)); assert(s.cumulus[1]<=2); assert.equal(s.giants,0); assert.equal(s.rain,false); assert.equal(s.flash,false); }
assert(M.horizonSky(leg(1)).cumulus[1]<=2);
// Code 2: a row of cumulus on the horizon.
assert(M.horizonSky(leg(2)).cumulus[0]>=4);
// Missing slot 8 / no leg at all = code 2 (read directly: letterState turns missing into 0).
assert.equal(M.horizonSky(leg()).code,2);
assert.equal(M.horizonSky(undefined).code,2);
assert.equal(M.horizonSky(null).code,2);
assert.equal(M.horizonSky(leg(0)).code,0);
// Overcast: dimmer and joined.
assert(M.horizonSky(leg(3)).overcast>M.horizonSky(leg(2)).overcast);
assert(M.horizonSky(leg(2)).overcast>=0&&M.horizonSky(leg(3)).overcast<=1);
// Rain curtains.
for(const c of [45,51,61,67,80,82])assert.equal(M.horizonSky(leg(c)).rain,true,'rain '+c);
for(const c of [0,1,2,3,68,83])assert.equal(M.horizonSky(leg(c)).rain,false,'dry '+c);
// Thunderstorm: giant tower + lightning.
for(const c of [95,99]){ const s=M.horizonSky(leg(c)); assert(s.giants>=1,'giants '+c); assert.equal(s.flash,true,'flash '+c); }

// Every cloud layer's base is above the paper's ceiling.
assert.equal(M.PAPER_ALT_MAX,.05);
for(const k of Object.keys(M.CLOUD_LAYERS))assert(M.CLOUD_LAYERS[k].base[0]>M.PAPER_ALT_MAX,k+' base above paper');
assert.deepEqual(M.CLOUD_LAYERS.low,{types:[0,1,2],base:[.07,.14]});
assert.deepEqual(M.CLOUD_LAYERS.mid,{types:[2],base:[.30,.42]});
assert.deepEqual(M.CLOUD_LAYERS.high,{types:[3],base:[1.45,1.85]});
assert.deepEqual(M.CLOUD_LAYERS.giant,{types:[4],base:[.07,.14]});

// chaseScene: wet/crease pass through (coated letter in rain stays dry); parked = storm.
{ const L={lg:[leg(61),leg(0)]};
  const st={prog:.4,parked:false,legIdx:0};
  const a=M.chaseScene(L,st,{wet:0,crease:0,age:.2});
  assert.equal(a.wet,0); assert.equal(a.crease,0); assert.equal(a.storm,false); assert.equal(a.prog,.4); assert.equal(a.parked,false);
  assert.equal(a.sky.rain,true);
  const b=M.chaseScene(L,{...st,parked:true,legIdx:1},{wet:.7,crease:.3});
  assert.equal(b.storm,true); assert.equal(b.parked,true); assert.equal(b.wet,.7); assert.equal(b.crease,.3); assert.equal(b.sky.code,0);
  // waiting over fog is not a storm; a gust in fog still is
  assert.equal(M.chaseScene(L,{...st,parked:true,sev:0,wc:45},{}).storm,false); assert.equal(M.chaseScene(L,{...st,parked:true,sev:1,wc:45},{}).storm,true);
  // out-of-range leg index: no throw, falls back to code 2
  assert.equal(M.chaseScene(L,{...st,legIdx:9},{wet:0,crease:0}).sky.code,2);
}
console.log('gl chase model ok');
