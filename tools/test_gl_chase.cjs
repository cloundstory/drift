'use strict';
// GL chase view (phase 2, Task 3): the WebGL2 renderer ported from studies/webgl/paper. No real GPU here: a fake WebGL2
// records every call, so these tests check the CPU side (camera, clouds, uniforms) and the failure paths, not the picture.
const fs=require('node:fs'),assert=require('node:assert/strict');
const GLC=require('./gl-chase.js');
const {chaseScene,PAPER_ALT_MAX}=require('./gl-chase-model.js');
const {fakeCanvas,fakeGL,nanCheck,gpu,gcRoute,limbY,limbAt,A,B,route,wind,coast,L,sceneOf,DAY,NIGHT,frameIn,clear,rain,storm,cloudy,ER,RAD,mulM,len,dot,unit,smooth}=require('./gl-chase-test-kit.cjs');

// Embedded block is the module, byte for byte.
const html=fs.readFileSync('index.html','utf8');
assert(html.includes('/* BEGIN GL_CHASE */'),'GL_CHASE block embedded in index.html');
assert.equal(html.split('/* BEGIN GL_CHASE */')[1].split('/* END GL_CHASE */')[0].trim(),fs.readFileSync('tools/gl-chase.js','utf8').trim());

// ---- no WebGL2 → ok:false, never throws
{
  const R=GLC.create(fakeCanvas(()=>null));
  assert.equal(R.ok,false,'no webgl2 → ok:false');assert.equal(R.draw({}),false,'draw on a dead renderer → false');R.dispose();
  const R2=GLC.create(fakeCanvas(()=>{throw Error('blocked');}));assert.equal(R2.ok,false,'getContext throws → ok:false');
  const R3=GLC.create(fakeCanvas(()=>fakeGL({getShaderParameter:()=>false,getShaderInfoLog:()=>'bad'})));assert.equal(R3.ok,false,'compile failure → ok:false');
}


function run(scene,n,over,check){
  const gl=fakeGL(),cv=fakeCanvas(()=>gl),R=GLC.create(cv);
  assert.equal(R.ok,true,'renderer created');assert.equal(R.lost,false);
  assert.equal(typeof cv.ls.webglcontextlost,'function','listens for context loss');
  let first=null;
  for(let i=0;i<n;i++){
    const f=frameIn(scene,{...over,now:((over&&over.now)||DAY)+i*16.7});
    assert.equal(R.draw(f),true,'draw returns true');
    const cl=R.clouds();
    if(!first)first={n:cl.length,seed:cl.length?cl[0].seed:null,D:R.chaseD()};
    else{assert.equal(cl.length,first.n,'same cloud count every frame');if(cl.length)assert.equal(cl[0].seed,first.seed,'same first cloud every frame');}
  }
  const dpr=Math.min(2,(over&&over.dpr)||3);assert.equal(cv.width,390*dpr,'DPR capped at 2');assert.equal(cv.height,844*dpr);
  nanCheck(gl.calls,JSON.stringify(scene.sky.code));
  if(check)check(R,gl,cv);
  return {R,gl,cv};
}

// clear / rain / storm, day and night, light and dark, reduced motion
const runs=[
  [clear,{}],[rain,{}],[storm,{}],[cloudy,{}],
  [clear,{now:NIGHT,dark:true}],[rain,{now:NIGHT}],[storm,{dark:true,reduced:true}],[cloudy,{k:2.2,yaw:1}],[cloudy,{k:.5,yaw:-1.3,dpr:1}]
];
const byCode={};
for(const [sc,over] of runs){
  const {R,gl}=run(sc,120,over);
  const cl=R.clouds(),D=R.chaseD();
  assert(D>0&&Number.isFinite(D),'chaseD finite');
  for(const c of cl)if(!c.giant)assert(c.base>PAPER_ALT_MAX*D,'cloud base '+c.base.toFixed(2)+' above paper '+(PAPER_ALT_MAX*D).toFixed(2)+' (type '+c.type+')');
  byCode[sc.sky.code]=cl;
  assert(gl.calls.some(c=>c[0]==='drawElements'),'paper drawn');
  R.dispose();
}
// The globe's last frame stays on the canvas underneath, so the page must start as solid paper.
for(const dark of [false,true]){const {gl,R}=run(clear,1,{dark}),i=gl.calls.findIndex(c=>c[0]==='clear'),c=gl.calls.slice(0,i).filter(c=>c[0]==='clearColor').pop();
  assert.equal(c[4],1,'opaque page under the letter view');assert.deepEqual(c.slice(1,4),dark?[.16,.18,.23]:[.918,.914,.886]);R.dispose();}
// What the horizon holds follows scene.sky.
const types=code=>byCode[code].map(c=>c.type);
assert(!types(0).includes(4),'clear sky: no giant towers');
assert(!types(2).includes(4),'code 2: no giant towers');
assert(types(95).includes(4),'storm: giant towers on the horizon');
assert(byCode[2].length>byCode[0].length,'code 2 has more clouds than clear sky');
assert(byCode[61].some(c=>c.mm>0),'rain clouds carry rain');
assert(!byCode[2].some(c=>c.mm>0),'dry clouds carry no rain');

// Same letter, same sky → the very same clouds, even in a fresh renderer. New sky → rebuilt.
{
  const a=run(cloudy,3).R,b=run(cloudy,3).R;
  assert.deepEqual(a.clouds().map(c=>[c.seed,c.type,c.base]),b.clouds().map(c=>[c.seed,c.type,c.base]),'clouds are seeded, not random');
  const gl=fakeGL(),R=GLC.create(fakeCanvas(()=>gl));
  R.draw(frameIn(cloudy));const s0=R.clouds()[0].seed;
  R.draw(frameIn(cloudy,{seed:'letter-2'}));assert.notEqual(R.clouds()[0].seed,s0,'another letter → other clouds');
  R.draw(frameIn(clear,{seed:'letter-2'}));assert(R.clouds().length<b.clouds().length,'sky change rebuilds');
}

// Context loss: the event, or a loss that lands before its event.
{
  const gl=fakeGL(),cv=fakeCanvas(()=>gl),R=GLC.create(cv);
  assert.equal(R.draw(frameIn(rain)),true);
  let prevented=false;cv.ls.webglcontextlost({preventDefault(){prevented=true;}});
  assert.equal(prevented,true,'loss event default prevented');
  assert.equal(R.lost,true);assert.equal(R.draw(frameIn(rain)),false,'lost → draw false');
  const gl2=fakeGL(),R2=GLC.create(fakeCanvas(()=>gl2));
  assert.equal(R2.draw(frameIn(rain)),true);
  gl2.state.lost=true;
  assert.equal(R2.draw(frameIn(rain)),false,'isContextLost → draw false');assert.equal(R2.lost,true);
}

// Bad input never reaches the GPU as NaN: no coast, zero wind, a route of one point.
{
  const gl=fakeGL(),R=GLC.create(fakeCanvas(()=>gl));
  const still={posAt:()=>({lat:13.75,lng:100.5})};
  for(let i=0;i<20;i++)assert.equal(R.draw(frameIn(clear,{route:still,wind:()=>({e:0,n:0}),coast:[],now:DAY+i*16})),true);
  nanCheck(gl.calls,'degenerate');
}
console.log('gl chase ok');
// ---- fix round 1 (review of cd86e5e)
// 1. Overcast (code 3) dims the light: spec §6 "dimmer light".
{
  const lightAfter=sc=>{const R=GLC.create(fakeCanvas(()=>fakeGL()));for(let i=0;i<120;i++)R.draw(frameIn(sc,{now:DAY+i*16.7}));return R.light();};
  const l2=lightAfter(cloudy),l3=lightAfter(sceneOf(5,.5));
  assert(l3.wxk>l2.wxk,'code 3 weather dims more than code 2 ('+l3.wxk.toFixed(3)+' vs '+l2.wxk.toFixed(3)+')');
  assert(l3.glim<l2.glim,'code 3 light lower than code 2');
  assert(l3.glim>.75,'overcast still lets clouds read (glim '+l3.glim.toFixed(3)+')');
}
// 2. Clear sky (codes 0-1): sky.cumulus is a count, at most 2 small far clouds in all layers.
for(const li of [0,4])for(let s=1;s<=12;s++){
  const R=GLC.create(fakeCanvas(()=>fakeGL()));R.draw(frameIn(sceneOf(li,.4),{seed:'clear-'+s}));
  const n=R.clouds().length;assert(n<=2,'code '+L.lg[li][8]+' seed '+s+': '+n+' clouds > 2');
}
// 3. The moon shader compiles in create(): its failure → ok:false, never a throw at night.
{
  const gl=fakeGL({shaderSource:(sh,src)=>{sh.src=src;},getShaderParameter:sh=>!(sh&&sh.src&&sh.src.includes('uCosI')),getShaderInfoLog:()=>'moon bad'});
  const R=GLC.create(fakeCanvas(()=>gl));
  assert.equal(R.ok,false,'moon compile failure → ok:false');
  assert.doesNotThrow(()=>R.draw(frameIn(clear,{now:NIGHT})));
}
// 4. A resize (URL bar, ~10% height) keeps the clouds and their bakes; only an orientation-size change rebuilds.
{
  const near={posAt:p=>({lat:13.75+(13.69-13.75)*p,lng:100.5+(101.07-100.5)*p})};
  const gl=fakeGL(),R=GLC.create(fakeCanvas(()=>gl)),over={route:near,W:844,H:390,dpr:2};
  for(let i=0;i<10;i++)R.draw(frameIn(cloudy,{...over,now:DAY+i*16.7}));
  const before=R.clouds().map(c=>[c.seed,c.base]),D1=R.chaseD(),del0=gl.calls.filter(c=>c[0]==='deleteTexture').length;
  for(let i=10;i<20;i++)R.draw(frameIn(cloudy,{...over,H:351,now:DAY+i*16.7}));
  assert(Math.abs(R.chaseD()/D1-1)>.02,'the resize moves chaseD (test is meaningful)');
  assert.deepEqual(R.clouds().map(c=>[c.seed,c.base]),before,'same clouds after a 10% resize');
  assert.equal(gl.calls.filter(c=>c[0]==='deleteTexture').length,del0,'bakes kept');
  R.draw(frameIn(cloudy,{...over,rainMM:3,H:351}));R.draw(frameIn(cloudy,{...over,rainMM:3.2,H:351}));
  assert.deepEqual(R.clouds().map(c=>[c.seed,c.base]),before,'a changing rainMM does not rebuild');
}
// 5. dispose(): draw stops, but that is not a context loss.
{
  const R=GLC.create(fakeCanvas(()=>fakeGL()));assert.equal(R.draw(frameIn(clear)),true);
  R.dispose();assert.equal(R.draw(frameIn(clear)),false,'disposed → draw false');assert.equal(R.lost,false,'dispose is not loss');
}
console.log('gl chase fix round 1 ok');
// 6. Cloud shapes: every solid cloud is a heap of puffs from cloudPuffs(), painted back to front. Its outline, sampled the way the shader paints it:
{
  const outline=(type,ax,ay,seed,gv)=>{const P=GLC.cloudPuffs(type,ax,ay,seed,gv),yb=-.42*ay,W=ax*1.18+.2,H=ay*1.3+.2;
    const at=(x,y)=>{if(y<yb||y>P.top)return false;const e=Math.hypot(x/P.body[0],(y-yb)/P.body[1])<1;if(e)return true;
      for(let i=0;i<P.n;i++){const [X,Y,r,m]=P.data.subarray(i*4,i*4+4),dx=x-X,dy=y-Y;if((m>=2?Math.hypot(dx,Math.max(dy,0)):Math.hypot(dx,dy))<r)return true;}return false;};
    const row=t=>{const y=yb+t*ay,xs=[];for(let i=0;i<=240;i++){const x=-W+2*W*i/240;if(at(x,y))xs.push(x);}return xs;},width=t=>{const x=row(t);return x.length?x.at(-1)-x[0]:0;};
    let top=0;for(let t=0;t<2.2;t+=.02)if(row(t).length)top=t;return {P,row,width,top,W,H};};
  assert(GLC.cloudPuffs(0,1.2,1,7,0).n>30);
  const kinds=new Set();
  for(let i=0;i<40;i++){const seed=i*1.27,ax=1+.5*(i%5)/4,ay=.8+.35*(i%4)/3;
    for(const type of [0,1,2]){const o=outline(type,type===1?2.4+ax*.6:ax,type===1?.5:ay,seed,0),foot=o.row(.04),step=2*o.W/240;
      // No croissant: the underside is one flat line without a hollow, and nothing hangs out wider than the foot.
      for(let j=1;j<foot.length;j++)assert(foot[j]-foot[j-1]<step*1.5,`type ${type} seed ${seed}: gap in the base`);
      const wide=Math.max(...[.2,.4,.6,.8].map(o.width));assert(o.width(.04)>=wide*.8,`type ${type} seed ${seed}: base ${o.width(.04).toFixed(2)} of ${wide.toFixed(2)}`);
      assert(o.top>.4&&o.top<1.65,'top '+o.top);
      if(type===0){const x=o.row(o.top*.92);kinds.add((x[0]<-.15*ax?'l':x[0]>.15*ax?'r':'c')+(o.width(o.top*.7)/o.width(.04)<.45?'narrow':'full'));}}}
  assert(kinds.size>=4,'clouds differ: '+[...kinds]);
  // Everything fits the drawn square and the shader's list.
  for(const gv of [0,1,2,3,4,5])for(let i=0;i<20;i++){const o=outline(gv?4:0,gv?1.6:1.2,gv?1.7:1,i*2.3,gv);assert(o.P.n<=GLC.MAXP,'too many puffs '+o.P.n);
    for(let j=0;j<o.P.n;j++){const [x,y,r]=o.P.data.subarray(j*4,j*4+3);assert(Math.abs(x)+r<=o.W&&Math.min(y+r,o.P.top)<=o.H,`gv ${gv} seed ${i*2.3} leaves its square`);}}
  // The anvil Golf approved: narrow foot, growing column, a big plate with a flat top (an upside-down triangle).
  for(let i=0;i<20;i++){const o=outline(4,1.6,1.8,i*2.3,2);assert(Math.abs(o.top-1.52)<.03,'flat top at '+o.top);
    assert(o.width(1.45)>2.2*o.width(.06),'plate '+o.width(1.45)+' foot '+o.width(.06));assert(o.width(1.45)>o.width(1.1)&&o.width(1.1)>o.width(.7),'opens upwards');}
}
console.log('gl chase anvil ok');
