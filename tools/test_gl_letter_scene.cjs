'use strict';
// GL release/arrival scenes (phase 3): the choreography is pure math; the renderer is checked against a fake WebGL2 (numbers and failure paths, not the picture).
const fs=require('node:fs'),assert=require('node:assert/strict');
const S=require('./gl-letter-scene.js');
const {fakeCanvas,fakeGL,nanCheck}=require('./gl-chase-test-kit.cjs');
const view={W:390,H:844};
const flat=f=>({cy:f.cam.y,cp:f.cam.pitch,...Object.fromEntries(Object.entries(f.paper).map(([k,v])=>['p_'+k,v])),streak:f.streak,world:f.world,zoom:f.zoom,shadow:f.shadow,gust:f.gust?f.gust.a:0,slide:f.gust?f.gust.slide:0});
const finite=(f,l)=>{for(const [k,v] of Object.entries(flat(f)))assert(Number.isFinite(v),l+' '+k+'='+v);};
const dist=f=>Math.hypot(f.paper.x,f.paper.y-f.cam.y,f.paper.z);
// No field may jump between two frames. Sizes are compared as the eye sees them: angles as they are, lengths against the distance.
function smooth(at,end,label,turn=.095){let a=null;for(let t=0;t<=end;t+=1/60){const f=at(t);finite(f,label+' t='+t.toFixed(2));const b=flat(f),D=dist(f);
  if(a){for(const k of ['cp','p_yaw','p_bank','p_spin','p_rx','p_wind','p_alpha','p_flat',...('p_bow' in b&&'p_bow' in a.b?['p_bow']:[]),'streak','world','shadow','gust','slide'])assert(Math.abs(b[k]-a.b[k])<(/^p_(rx|yaw|bank)$/.test(k)?turn:.095),label+' '+k+' jumps at '+t.toFixed(2)+': '+a.b[k]+' → '+b[k]);
    for(const k of ['p_x','p_y','p_z','cy'])assert(Math.abs(b[k]-a.b[k])/Math.min(D,a.D)<.12,label+' '+k+' jumps at '+t.toFixed(2)+': '+a.b[k]+' → '+b[k]);
    assert(Math.abs(Math.log(b.zoom/a.b.zoom))<.06,label+' zoom jumps');}
  a={b,D};}}

for(const o of [{w:0,dir:200,view},{w:.4,dir:90,view},{w:1,dir:300,view},{view:{W:320,H:568}},{view:{W:1600,H:900},w:.5},{}]){
  smooth(t=>S.releaseAt(t,o),S.RELEASE_S+.5,'release');
  smooth(t=>S.arriveAt(t,o,0),S.ARRIVE_S+1,'arrive');
  const rest=S.arriveAt(S.ARRIVE_S+3,o,0);
  smooth(t=>t<=S.PICK_S?S.arriveAt(S.ARRIVE_S+3,o,t/S.PICK_S):S.arriveAt(S.ARRIVE_S+3,o,1),S.PICK_S,'pick');
  assert.deepEqual(flat(S.arriveAt(S.ARRIVE_S+3,o,0)),flat(rest));
  const same=(a,b,l)=>{a=flat(a);b=flat(b);for(const k of Object.keys(a))if(!/streak|wind/.test(k))assert(Math.abs(a[k]-b[k])<1e-9,l+' '+k+': '+a[k]+' vs '+b[k]);};
  same(S.releaseAt(0,o),S.holdAt(1,0,o),'the flight starts from the hand');
  same(S.arriveAt(99,o,1),S.holdAt(0,0,o),'picked up = held for reading');
}
// Release: farther all the time, facing us, wind first, an empty sky, then one zoom out.
for(const w of [0,.5,1]){const o={w,dir:120,view};let d=0,moved=null,wind=null,empty=0,z=null;
  const start=S.releaseAt(0,o);
  for(let t=0;t<=S.RELEASE_S;t+=1/60){const f=S.releaseAt(t,o),D=dist(f);
    if(f.paper.alpha>0){assert(D>=d-1e-6,'never comes back');assert(Math.abs(f.paper.rx-f.cam.pitch)<.2&&Math.abs(f.paper.yaw)<.2&&Math.abs(f.paper.bank)<.2,'faces us at t='+t.toFixed(2));}
    d=D;if(moved===null&&D>dist(start)*1.01)moved=t;if(wind===null&&f.gust.a>.25)wind=t;
    if(f.paper.alpha===0&&f.world===0)empty+=1/60;
    if(f.world>0){if(z!==null)assert(f.zoom<=z+1e-9,'zooms out only');z=f.zoom;}}
  assert(wind<moved-.1,'wind arrives before the paper leaves: '+wind+' '+moved);assert(empty>=.4,'empty sky held '+empty.toFixed(2));
  // the blow: the sheet fills like a sail in the hand, then is snatched away, and the air is still before the globe comes
  assert(S.releaseAt(moved-.03,o).paper.wind>.8,'the sheet fills before it goes');assert(S.releaseAt(moved-.03,o).paper.bow>.12&&Math.abs(S.releaseAt(moved+2,o).paper.bow)<.02,'bellies out like a sail, then flattens');
  assert(dist(S.releaseAt(moved+.6,o))>dist(start)*2.5,'snatched: '+(dist(S.releaseAt(moved+.6,o))/dist(start)).toFixed(2));
  assert(S.releaseAt(moved+.1,o).gust.a>.9,'the gust is at its height as it leaves');
  for(let t=0;t<=S.RELEASE_S;t+=.05){const f=S.releaseAt(t,o);assert.equal(f.clear,true,'no clouds in the release');if(f.world>0)assert.equal(f.gust.a,0);}
  assert.equal(S.holdAt(.4,0,o).clear,true);for(let t=0;t<=S.ARRIVE_S;t+=.1)assert.equal(S.arriveAt(t,o,0).clear,true,"no clouds in the arrival");assert.equal(S.arriveAt(20,o,.5).clear,true);
  const end=S.releaseAt(S.RELEASE_S,o);assert.equal(end.zoom,1);assert.equal(end.world,1);assert.equal(end.phase,'done');
  assert(S.RELEASE_S>=6&&S.RELEASE_S<=7);}
// Lost: at ease, holds on for a moment, then carried off downwind. Shorter than the release, never torn or dropped, and the wind outlives the letter.
for(const [w,dir,V] of [[0,30,view],[.35,210,view],[1,210,view],[1,30,{W:1280,H:800}],[.6,180,{W:844,H:390}],[.5,90,{W:320,H:568}]]){const o={w,dir,view:V},F=V.H*1.05,l='lost '+w+' '+dir+' '+V.W;
  smooth(t=>S.lostAt(t,o),S.LOST_S+.5,l,.13);   // it tumbles, so turns may be quicker here
  const start=dist(S.lostAt(S.LOST_GUST,o));let d=0,off=null,wind=0;
  for(let t=0;t<=S.LOST_S;t+=1/60){const f=S.lostAt(t,o),p=f.paper,s=Math.sin(f.cam.pitch),c=Math.cos(f.cam.pitch),dy=p.y-f.cam.y,z=s*dy-c*p.z;assert.equal(f.clear,true);assert.equal(f.shadow,0);
    if(p.alpha>.05){assert(Math.abs(p.x/z*F)<V.W/2&&Math.abs((c*dy+s*p.z)/z*F)<V.H/2,l+' stays in the picture at '+t.toFixed(2));assert(p.y>0,'never lands');}
    if(f.phase==='taken'){if(off===null)off=t;assert(z>=d-1e-6,l+' never comes back');d=z;}
    if(p.alpha===0&&f.gust.a>.25)wind+=1/60;if(f.world>0)assert.equal(f.gust.a,0,'the air is still while the globe shows');}
  assert(off-S.LOST_GUST>.4,'it holds on for a moment: '+(off-S.LOST_GUST).toFixed(2));assert(d>start*15,'carried far away');assert(wind>.4,'the wind goes on after it: '+wind.toFixed(2));
  const e=S.lostAt(S.LOST_S,o);assert.equal(e.phase,'done');assert.equal(e.paper.alpha,0);assert.equal(e.gust.a,0);assert(S.LOST_GONE<S.LOST_S);assert.equal(S.lostAt(0,o).world,1);
  const m=S.lostAt(S.LOST_GONE-.6,o).paper.x;assert(m*(Math.sin((dir+180)*Math.PI/180)<0?-1:1)>0,'goes the way the wind blows');}
assert(S.LOST_S<S.RELEASE_S,'loss is shorter than hope');
// Arrival: only falls, flat within 30 degrees, rests at the ends of each swing, one final pose, camera ends looking down.
const ends=[];
for(const w of [0,.4,1]){const o={w,dir:200,view};let y=1e9,slow=0,fast=0,xs=[];
  for(let t=0;t<S.ARRIVE_S;t+=1/60){const f=S.arriveAt(t,o,0);assert(f.paper.y<=y+1e-9,'only falls');y=f.paper.y;
    if(f.phase==='fall'){const n=Math.abs(Math.cos(f.paper.rx-Math.PI/2)*Math.cos(f.paper.bank));assert(Math.acos(Math.min(1,n))<=Math.PI/6+1e-6,'flat within 30°, got '+(Math.acos(n)*57.3).toFixed(1));xs.push(f.paper.x/dist(f));}}
  const v=xs.slice(1).map((x,i)=>Math.abs(x-xs[i])),m=Math.max(...v);for(const q of v)q<m*.3?slow++:fast++;
  assert(slow>fast*.9,'hangs at the ends, turns fast: '+slow+'/'+fast);assert(Math.max(...xs)>.05&&Math.min(...xs)<-.05,'swings both ways');
  const r=S.arriveAt(S.ARRIVE_S,o,0);assert.equal(r.phase,'wait');assert.equal(r.paper.flat,1);assert.equal(r.streak,0);ends.push(flat(r));
  assert(S.arriveAt(2,o,0).cam.pitch>.8&&r.cam.pitch<-.2,'looks up, then down');}
assert.deepEqual(ends[0],ends[1]);assert.deepEqual(ends[1],ends[2]);assert(Math.abs(ends[0].p_rx-Math.PI/2)<.05,'face down');
assert.equal(S.arriveAt(S.ARRIVE_S+1,{view},.5).phase,'pick');assert.equal(S.arriveAt(S.ARRIVE_S+1,{view},1).phase,'read');
// The real wind sets which way it glides.
{const a=S.arriveAt(4,{w:.5,dir:90,view},0),b=S.arriveAt(4,{w:.5,dir:270,view},0);assert(a.paper.x*b.paper.x<0,'opposite winds glide to opposite sides');}
// Words: whichever of the two inks reads better on the sky and ground really drawn, all day, both themes.
{const Chase=require('./gl-chase.js'),lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,lum=c=>.2126*lin(Math.min(1,c[0]))+.7152*lin(Math.min(1,c[1]))+.0722*lin(Math.min(1,c[2])),cr=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
 let worst=99;for(const dark of [false,true])for(const wx of [0,.5,1])for(let el=-40;el<=80;el+=.5){const L=S.light(el,dark,wx,Chase),w=S.wordsLight(el,dark,wx)?lum([1,1,1]):lum([.137,.157,.204]),c=cr(w,lum(L.gnd));worst=Math.min(worst,c);assert(c>=3.4,'words on the ground '+dark+' '+wx+' '+el+': '+c.toFixed(2));}
 console.log('  lowest word contrast on the ground',worst.toFixed(2));}
console.log('gl letter scene choreography ok');

// ---- renderer
assert.equal(S.create(fakeCanvas(()=>null)).ok,false);assert.equal(S.create(fakeCanvas(()=>{throw Error('x');})).ok,false);
{const w=console.warn;console.warn=()=>{};assert.equal(S.create(fakeCanvas(()=>fakeGL({getShaderParameter:()=>false,getShaderInfoLog:()=>'bad'}))).ok,false);console.warn=w;}
const ctx2d=()=>new Proxy({},{get:(o,k)=>k in o?o[k]:k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:(o,k,v)=>{o[k]=v;return true;}});
const made=[];globalThis.document={createElement(){const c={width:0,height:0,getContext:ctx2d};made.push(c);return c;}};
for(const [W,H] of [[390,844],[320,568],[1600,900]])for(const [dark,el,wx] of [[false,50,0],[true,-20,0],[false,1,1],[undefined,undefined,undefined]]){
  const gl=fakeGL(),cv=fakeCanvas(()=>gl),R=S.create(cv);assert(R.ok);R.setPaper({width:760},{width:760});
  const o={w:.5,dir:90,view:{W,H}};
  const frames=[S.holdAt(.3,.5,o),S.releaseAt(1.5,o),S.releaseAt(4.6,o),S.releaseAt(6,o),S.arriveAt(1,o,0),S.arriveAt(4,o,0),S.arriveAt(20,o,0),S.arriveAt(20,o,.5),S.lostAt(1,o),S.lostAt(2.3,o),S.lostAt(3.3,o),S.lostAt(5.4,o)];
  for(const shot of frames)for(let i=0;i<3;i++)assert.equal(R.draw({W,H,dpr:3,dark,el,wx,shot,t:i/60,dt:1/60,w:.5,dir:90,seed:'x'}),true);
  nanCheck(gl.calls,'scene '+W+' '+el);assert.equal(cv.width,W*2,'DPR capped at 2');
  for(const [shot,l] of [[S.holdAt(0,0,o),'held'],[S.arriveAt(20,o,0),'rest']]){R.draw({W,H,dpr:1,dark,el,wx,shot,t:0,dt:0});const b=R.bounds();
    assert(b.x0>=0&&b.x1<=W&&b.y0>=0&&b.y1<=H-100,l+' stays on screen above the words '+JSON.stringify(b)+' '+W+'x'+H);assert(b.x1-b.x0>=44&&b.y1-b.y0>=44,l+' big enough to touch');}
  R.draw({W,H,shot:S.releaseAt(5,o)});assert.equal(R.bounds(),null,'nothing to touch in an empty sky');
  cv.ls.webglcontextlost({preventDefault(){}});assert.equal(R.lost,true);assert.equal(R.draw({W,H,shot:frames[0]}),false);R.dispose();
}
// Leaves ride the gust: some behind the sheet and some in front, never while it is held, none left when the globe opens.
{const gl=fakeGL(),R=S.create(fakeCanvas(()=>gl)),o={w:.5,dir:90,view};R.setPaper({width:760},{width:760});const n=shot=>{R.draw({W:390,H:844,dpr:1,dark:false,el:40,wx:0,shot,t:1,dt:0,w:.5,dir:90});return R.leaves();};
 assert.deepEqual(n(S.holdAt(.5,0,o)),[0,0]);assert.deepEqual(n(S.arriveAt(5,o,0)),[0,0]);let back=0,front=0;for(let t=.2;t<3;t+=.1){const [a,b]=n(S.releaseAt(t,o));back+=a;front+=b;}assert(back>40&&front>40,back+' '+front);
 assert.deepEqual(n(S.releaseAt(S.RELEASE_S-.5,o)),[0,0]);nanCheck(gl.calls,'leaves');}
delete globalThis.document;
const html=fs.readFileSync('index.html','utf8');
assert.equal(html.split('/* BEGIN GL_LETTER_SCENE */')[1].split('/* END GL_LETTER_SCENE */')[0].trim().replace(/\r\n/g,'\n'),fs.readFileSync('tools/gl-letter-scene.js','utf8').trim().replace(/\r\n/g,'\n'));
console.log('gl letter scene renderer ok');
