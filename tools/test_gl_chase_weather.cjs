'use strict';
// GL chase view: snow and storm that can be felt, and the letter's sheet on the globe (createPaper). No real GPU: see gl-chase-test-kit.cjs.
// Called by: node tools/test_all.cjs. Reads: tools/gl-chase.js, index.html.
const fs=require('node:fs'),assert=require('node:assert/strict'),GLC=require('./gl-chase.js');
const {fakeCanvas,fakeGL,nanCheck,gpu,L,sceneOf,frameIn,DAY,NIGHT,clear,rain,storm}=require('./gl-chase-test-kit.cjs');
const html=fs.readFileSync('index.html','utf8');
// Every WMO snow code falls as snow, and nothing else does.
for(const c of [71,73,75,77,85,86])assert(GLC.snowOf(c)>0&&GLC.snowOf(c)<=1,'snow '+c);
for(const c of [undefined,0,3,45,61,66,82,95,99])assert.equal(GLC.snowOf(c),0,'no snow '+c);
assert(GLC.snowOf(75)>GLC.snowOf(73)&&GLC.snowOf(73)>GLC.snowOf(71),'heavier code, heavier snow');
L.lg.push([0,0,30,200,2,3,0,-3,75]);const snow=sceneOf(L.lg.length-1,.5);
function run(scene,over={},n=160){const {gl,cap}=gpu(),R=GLC.create(fakeCanvas(()=>gl)),at=[];
  for(let i=0;i<n;i++){assert.equal(R.draw(frameIn(scene,{now:DAY+i*50,...over,...(over.now?{now:over.now+i*50}:{})})),true);at.push({...cap.u});}
  R.dispose();return at;}
{ // the ground whitens and snow gathers on the sheet over seconds, never at once
  const a=run(snow),z=a.at(-1);assert(a[0].uSn<.2&&z.uSn>.9,'ground '+a[0].uSn+' → '+z.uSn);assert(a[0].uSnP<.1&&z.uSnP>.6,'sheet '+z.uSnP);assert(z.uSt<.01,'snow is not a storm');
}
for(const [name,s] of [['clear',clear],['rain',rain]]){const z=run(s,{},60).at(-1);assert(z.uSn<.01&&z.uSnP<.01&&z.uSt<.01,name+' stays as it was');}
{const z=run(storm,{},100).at(-1);assert(z.uSt>.9&&z.uSn<.01,'storm shade');}
// No NaN reaches the GPU in snow: day, night, dark, reduced motion, small and wide screens.
for(const over of [{},{now:NIGHT},{dark:true},{reduced:true},{W:1280,H:800}]){const gl=fakeGL(),R=GLC.create(fakeCanvas(()=>gl));
  for(let i=0;i<12;i++)assert.equal(R.draw(frameIn(snow,{...over,now:(over.now||DAY)+i*60})),true);nanCheck(gl.calls,'snow '+JSON.stringify(over));R.dispose();}
// ---- the globe's sheet
const none=GLC.createPaper(fakeCanvas(()=>null));assert.equal(none.ok,false);assert.equal(none.draw({}),false,'no WebGL2: the app draws the old sheet');
assert.equal(GLC.createPaper(fakeCanvas(()=>fakeGL({getShaderParameter:()=>false}))).ok,false,'a shader that fails: never throws');
{
  const gl=fakeGL(),cv=fakeCanvas(()=>gl),S=GLC.createPaper(cv),log=[];assert.equal(S.ok,true);
  const o={ctx:{drawImage:(...a)=>log.push(a)},under:()=>log.push('under'),x:100,y:120,ps:66,dpr:3,dt:1/60,wind:.4,gust:.2,roll:.1,tilt:0,pitch:0,wet:.6,snow:1,dark:false,night:0,gold:0,light:[0,0,1],seed:123,reduced:false};
  for(let i=0;i<5;i++)assert.equal(S.draw(o),true);nanCheck(gl.calls,'sheet');
  assert.equal(log[0],'under','the glow lies under the sheet');const [c,x,y,w,h]=log[1];assert.equal(c,cv);assert(Math.abs(x+w/2-100)<1e-9&&Math.abs(y+h/2-120)<1e-9,'centred on the letter');
  assert(w>66*1.5&&cv.width<=Math.ceil(66*2.1)*3+1,'room to turn, never over 3x');
  gl.state.lost=true;assert.equal(S.draw(o),false,'context lost: back to the old sheet');
}
// One paper: both views use the same shader and mesh, and the app falls back when the sheet cannot be drawn.
const src=fs.readFileSync('tools/gl-chase.js','utf8');assert.equal(src.split('float ink=0.;for(int i=0;i<5;i++)').length,2,'handwriting written once');
assert(/if\(!drawGlobeSheet\([^;]*\)\) drawFlutter\(/.test(html));assert(/function drawGlobeSheet\([^)]*\)\{\s*if\(!GL_VIEW/.test(html),'only behind ?gl=1');
// Speed: ground strokes read one baked noise tile. Computed noise here cost about 40% of a storm frame.
const stroke=src.slice(src.indexOf('float stk('),src.indexOf('float pen2('));assert(/vt\(/.test(stroke)&&!/vn\(|hash\(|sin\(/.test(stroke),'no computed noise inside a stroke');
{const gl=fakeGL(),R=GLC.create(fakeCanvas(()=>gl)),tile=()=>gl.calls.filter(c=>c[0]==='texImage2D'&&c.at(-1) instanceof Uint8Array&&c.at(-1).length===256*256);
  for(let i=0;i<5;i++)R.draw(frameIn(storm,{now:DAY+i*50}));const t=tile();assert.equal(t.length,1,'the tile is made once');
  const d=t[0].at(-1);let step=0;for(let y=0;y<256;y++)for(let x=0;x<256;x++)step=Math.max(step,Math.abs(d[y*256+x]-d[y*256+(x+1)%256]),Math.abs(d[y*256+x]-d[(y+1)%256*256+x]));
  assert(step<60,'smooth, and joins itself at the edges: '+step);R.dispose();}
console.log('gl chase weather ok');
