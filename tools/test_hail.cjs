'use strict';
// Hail (WMO 96 slight, 99 heavy) behind ?gl=1: stones round the letter that knock it, dents in the sheet, stones on the globe, its own name.
// Called by: node tools/test_all.cjs. No real GPU: see gl-chase-test-kit.cjs.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const GLC=require('./gl-chase.js'),P=require('./paper-marks.js'),W=require('./globe-weather.js');
const {chaseScene}=require('./gl-chase-model.js'),{fakeCanvas,fakeGL,nanCheck,gpu,frameIn,DAY,NIGHT}=require('./gl-chase-test-kit.cjs');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),fn=n=>{const a=html.indexOf('function '+n+'(');assert(a>=0,n);return html.slice(a,html.indexOf('\n}',a)+2);};

// ---- only the two hail codes are hail
assert.equal(typeof GLC.hailOf,'function','hailOf is there');
for(const c of [undefined,0,3,61,66,75,82,95])assert.equal(GLC.hailOf(c),0,'no hail '+c);
assert(GLC.hailOf(96)>0&&GLC.hailOf(99)>GLC.hailOf(96),'heavy hail is heavier');

// ---- follow view
const scene=(c,arrived)=>chaseScene({lg:[[0,0,10,200,0,0,0,0,0],[0,0,10,200,6,5,1,0,c],[0,0,10,200,0,0,0,0,2]]},{legIdx:1,prog:.45,parked:false,arrived},{wet:.6,crease:.2});
function run(c,over={},n=150){const {gl,cap}=gpu(),R=GLC.create(fakeCanvas(()=>gl)),y=[];for(let i=0;i<n;i++){assert.equal(R.draw(frameIn(scene(c),{...over,now:(over.now||DAY)+i*33})),true);y.push(cap.paper.at(-1).uPos[1]);}R.dispose();return y;}
// Each strike is a knock: far larger frame to frame changes of speed than the wind makes.
const knocks=y=>{let n=0;for(let i=60;i<y.length;i++)if(Math.abs(y[i]-2*y[i-1]+y[i-2])>1)n++;return n;};
{const none=knocks(run(95)),some=knocks(run(96)),many=knocks(run(99));assert(many>none+5,'heavy hail knocks the letter: '+many+' against '+none);assert(some<many,'slight hail less: '+some);}
{const a=run(95,{reduced:true}),b=run(99,{reduced:true});assert.deepEqual(b,a,'reduced motion: the letter is not knocked');}
for(const over of [{},{now:NIGHT},{dark:true},{reduced:true},{W:1280,H:800}]){const gl=fakeGL(),R=GLC.create(fakeCanvas(()=>gl));for(let i=0;i<60;i++)assert.equal(R.draw(frameIn(scene(99),{...over,now:(over.now||DAY)+i*50})),true);nanCheck(gl.calls,'hail '+JSON.stringify(over));R.dispose();}

// ---- dents in the paper
function doc(){const shots=[],d={shots,createElement(){const c={width:0,height:0,ownerDocument:d};c.getContext=()=>new Proxy({canvas:c,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(im){shots.push(im.data);}},{get:(t,k)=>k in t?t[k]:()=>({addColorStop(){}}),set:()=>true});return c;}};return d;}
const shot=(m,seed=7)=>{const d=doc();P.map(d,120,170,m,seed);return d.shots[0];},changed=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])>5)n++;return n;};
{const light=shot({hail:.14}),hard=shot({hail:1}),flat=shot({hail:.021});assert(light&&hard,'hail alone leaves a mark');assert(changed(hard,flat)>changed(light,flat),'more hail, more dents');assert.deepEqual(shot({hail:1}),hard,'sender and reader see the same dents');
  let lo=255;for(let i=0;i<hard.length;i+=4)lo=Math.min(lo,hard[i]);assert(lo>90,'the words stay readable, darkest '+lo);}
assert.equal(P.map(doc(),120,170,{hail:0},7),null);
{const M={wet:.5,storm:.6,gust:.4,ice:.5,age:.4};assert.deepEqual(shot({...M,hail:0}),shot(M),'letters without hail keep their marks');}

// ---- what the journey leaves
{const c=vm.createContext({Math,clamp:(v,a,b)=>Math.min(b,Math.max(a,v)),wcx:()=>0});vm.runInContext(fn('tracesOf'),c);
  const L=(ct,...codes)=>({id:'a',ct,th:10,lg:codes.map(w=>[1,0,10,200,0,0,0,0,w])}),t=(...a)=>c.tracesOf(...a).hail;
  assert.equal(t(L(0,95,3,61)),0);assert(t(L(0,96))>0&&t(L(0,99))>t(L(0,96)));assert.equal(t(L(1,99)),t(L(0,99)),'a waterproof coat does not stop a stone');assert.equal(t(L(2,99)),0,'the thick coat does');
  assert.equal(t(L(0,3,99),0),0,'not before it is met');assert(t(L(0,3,99),1)>0);assert.equal(t(L(0,...Array(12).fill(99))),1,'never more than full');}
assert(/m\.hail=tr\.hail/.test(html),'the app hands it to the painter');

// ---- the globe: beside the legs that carry it, all along the way
const ER=6371,RAD=Math.PI/180,xyz=(la,lo)=>({x:Math.cos(la*RAD)*Math.sin(lo*RAD),y:Math.sin(la*RAD),z:Math.cos(la*RAD)*Math.cos(lo*RAD)}),at=u=>xyz(13+5*u,101-2*u);
const field=(...c)=>W.field({id:'t',lg:c.map(w=>[3,0,18,200,0,0,0,25,w])},{at,half:750,ER,rain:()=>0,wind:()=>({e:0,n:0})});
assert.equal(field(95,95,3).hl.length,0);{const h=field(3,99,96).hl;assert.equal(h.length,8);assert.equal(h[3],1);assert(h[7]>0&&h[7]<1);}
{const all=field(...Array(14).fill(99)).hl,xs=[];for(let i=0;i<all.length;i+=4)xs.push(all[i]);assert.equal(xs.length,8,'as many as the shader takes');const one=field(99,...Array(13).fill(3)).hl[0],end=field(...Array(13).fill(3),99).hl[0];assert(Math.abs(xs[0]-one)<1e-9&&Math.abs(xs.at(-1)-end)<1e-9,'both ends of a long storm have hail');}
{const G={R:900,CX:195,CY:330,W:390,H:844,rotate:v=>v,project:p=>({x:195+p.x*900,y:330-p.y*900,z:p.z})},gl=fakeGL({getUniformLocation:(p,n)=>n}),R=W.create(fakeCanvas(()=>gl)),last=()=>{const c=gl.calls.filter(c=>c[1]==='uHl').at(-1);assert(c,'uHl sent');return [...c[2]];};
  const f=o=>R.draw({drawImage(){}},{G,W:390,H:844,dpr:3,T:5,dark:false,reduced:false,sun:xyz(0,101),field:field(99,3),from:null,mix:1,letter:at(.4),wind:[.6,-.5],...o});
  f();assert.equal(last().length,32);assert.equal(last()[3],1);f({mix:.75});const w=last()[3];assert(w>0&&w<1,'comes in with its cloud: '+w);f({field:field(95,3),from:field(99,3),mix:.25});assert(last()[3]>0,'and leaves with it');f({field:field(95,3)});assert(last().every(v=>v===0));}

// ---- its name, only with ?gl=1
for(const gl of [true,false]){const c=vm.createContext({GL_VIEW:gl,wcx:()=>0,WCX_WORD:[]});vm.runInContext(fn('kindWord'),c);
  for(const w of [96,99])assert.equal(c.kindWord(5,w),gl?'ลูกเห็บ':'ฝนฟ้าคะนอง');assert.equal(c.kindWord(5,95),'ฝนฟ้าคะนอง');assert.equal(c.kindWord(6,99),'พายุ');}
console.log('PASS hail');
