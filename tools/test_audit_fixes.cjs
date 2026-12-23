'use strict';
// Three faults found by the audit of 23 Dec 2026: a lost WebGL picture never came back, calm thunder read as open sky, links carried the sender's query.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),GLG=require('./gl-globe.js');
const fn=n=>{const a=html.indexOf('function '+n+'(');assert(a>=0,n);return html.slice(a,html.indexOf('\n}',a)+2);};

// 1. reviver(): rest a second, at most three rebuilds in a row, a quiet minute starts the count over.
{const v=GLG.reviver();assert.equal(v.take(0),false,'nothing lost');v.lost(5000);assert.equal(v.take(5500),false,'rests');assert.equal(v.take(6000),true);assert.equal(v.take(9000),false,'once per loss');
  v.lost(10000);assert.equal(v.take(10000,0),true,'no rest when asked');v.lost(11000);assert(v.take(12000));v.lost(13000);assert.equal(v.take(99999),false,'the fourth in a row stays down');
  v.lost(200000);assert.equal(v.take(201000),true,'a quiet minute later it may try again');}
// The globe: canvas while it rests, then WebGL again with a new renderer; one that never worked is not retried.
{const real=Date.now;let now=1e6,made=0,works=true;Date.now=()=>now;
  try{const mk=()=>{made++;return works?{canvas:{n:made},lost:false,paint(){this.painted=true;}}:null;},drawn=[],c={drawImage:s=>drawn.push(s.n)};
    let slot={r:undefined,key:null,make:mk};const call=()=>GLG.drawCached(slot,'k',()=>({}),c,390,844);
    assert(call());slot.r.lost=true;assert.equal(call(),false);now+=500;assert.equal(call(),false);assert.equal(made,1);
    now+=600;assert.equal(call(),true,'back on WebGL');assert.equal(made,2);assert(slot.r.painted,'the new canvas is painted though the key is the same');assert.equal(drawn.at(-1),2);
    works=false;slot.r.lost=true;for(let i=0;i<200;i++){now+=100;call();}assert.equal(made,4,'gives up after three in a row');
    made=0;slot={r:undefined,key:null,make:mk};for(let i=0;i<50;i++){now+=1000;call();}assert.equal(made,1);
  }finally{Date.now=real;}}
// The small letter on the globe follows the same rule.
{let now=0,made=0,lost=false;const S=()=>({ok:true,draw:()=>!lost});
  const c=vm.createContext({Math,Date:{now:()=>now},GL_VIEW:true,DriftGLGlobe:GLG,DriftGLChase:{createPaper(){made++;return S();},snowOf:()=>0},document:{createElement:()=>({})},posAt:()=>({lat:1,lng:1}),toXYZ:()=>({x:1,y:0,z:0}),sunVec:()=>({x:1,y:0,z:0}),
    G:{rotate:v=>v},DPR:2,schemeNow:false,REDUCED:false,airMap:()=>null,seedOf:()=>1});
  const a=html.indexOf('let GLOBE_SHEET');vm.runInContext('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));'+html.slice(a,html.indexOf('\n}',a)+2),c);
  const go=()=>vm.runInContext("drawGlobeSheet({ctx:{},ambientDt:.016},{id:'a'},{prog:.5},null,0,0,20,{x:0,y:0,drive:0,roll:0,flap:0,phase:0})",c);
  assert.equal(go(),true);lost=true;assert.equal(go(),false);lost=false;now=500;assert.equal(go(),false);now=1100;assert.equal(go(),true);assert.equal(made,2);}

// 2. Thunder without a gust is still thunder, hail has its own name, and the sky is open only when it is.
{const at=(gl,f)=>{const c=vm.createContext({GL_VIEW:gl});vm.runInContext(html.match(/const WCX_WORD = .*/)[0]+['wcx','kindWord','thunderWord','windWord','poemFor'].map(fn).join('\n'),c);
    c.sim={legs:Array.from({length:12},(_,i)=>f(i)),boost:0};c.sim.worst=Math.max(...c.sim.legs.map(l=>l[6]));return vm.runInContext('poemFor(sim)',c);};
  const l=(k,sev,wc)=>[.5,sev?1:0,20,210,5,k,sev,30,wc],one=(x,y)=>i=>i===4?x:y,calm=l(0,0,0);
  for(const gl of [true,false]){const p=at(gl,one(l(5,0,95),calm));assert(p.includes('ฝนฟ้าคะนอง')&&!p.includes('ฟ้าเปิด'),p);}
  assert(at(true,one(l(5,0,99),calm)).includes('ลูกเห็บ'));assert(!at(false,one(l(5,0,99),calm)).includes('ลูกเห็บ'),'the old picture has no hail');
  assert(at(true,one(l(5,1,96),calm)).includes('ลูกเห็บ'));assert(at(true,one(l(5,1,95),calm)).includes('มีฝนฟ้าคะนองขวางทาง 1 ช่วง'));
  assert(at(true,()=>calm).includes('ฟ้าเปิดตลอดทาง'));assert(at(true,()=>l(3,0,63)).includes('ฝนตกเป็นระยะ'));
  assert(at(true,i=>i<3?l(3,0,73):i===5?l(5,0,95):calm).includes('หิมะ'),'snow, the rarer thing, still speaks first');
  const show=fn('showForecast');assert(/legs\.some\(l=>l\[5\]===5\)/.test(show)&&show.includes('thunderWord('),'the coating note names it too');}

// 3. A link starts from the app's own address: not the sender's ?gl=0, not a tracking tag, not the letter they came from.
{const base=h=>{const c=vm.createContext({location:{href:h}});vm.runInContext(html.match(/^const appUrl=.*$/m)[0],c);return vm.runInContext('appUrl()',c);};
  assert.equal(base('https://x.test/drift/?gl=0#zAbc'),'https://x.test/drift/');assert.equal(base('https://x.test/drift/?fbclid=1'),'https://x.test/drift/');
  assert.equal(base('https://x.test/drift/#p?z'),'https://x.test/drift/');assert.equal(base('file:///C:/d/index.html?a#b'),'file:///C:/d/index.html');
  assert(!/location\.href\.split\('#'\)/.test(html),'every link uses it');assert.equal((html.match(/appUrl\(\)/g)||[]).length,3);}
// Seen only in a browser: the globe's caller must let a resting slot through, and a scene knows it is lost before the event arrives.
assert(/if\(\(glSlot\.r!==null\|\|glSlot\.rv\)&&DriftGLGlobe\.drawCached\(/.test(html),'the resting globe is asked every frame');
{const {fakeGL,fakeCanvas}=require('./gl-chase-test-kit.cjs');let gone=false;const R=require('./gl-letter-scene.js').create(fakeCanvas(()=>fakeGL({isContextLost:()=>gone})));assert.equal(R.ok,true);assert.equal(R.lost,false);gone=true;assert.equal(R.lost,true);}
console.log('audit fixes ok');
