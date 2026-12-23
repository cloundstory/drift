'use strict';
// GL globe (decision 179, phase 1): the WebGL surface must agree with the canvas globe it replaces.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const GLG=require('./gl-globe.js');
const html=fs.readFileSync('index.html','utf8');

// Embedded block is the module, byte for byte.
assert.equal(html.split('/* BEGIN GL_GLOBE */')[1].split('/* END GL_GLOBE */')[0].trim(),fs.readFileSync('tools/gl-globe.js','utf8').trim());

// Cut one method of `const G = {` out of index.html.
const gStart=html.indexOf('const G = {');
function method(name){
  const a=html.indexOf('\n  '+name+'(',gStart);assert(a>0,'G.'+name+' not found');
  const b=html.indexOf('\n  },',a);return html.slice(a+1,b+5);
}
const fnSrc=name=>{const a=html.indexOf('function '+name+'(');return html.slice(a,html.indexOf('\n}\n',a)+2);};
const ctx=vm.createContext({Math,RAD:Math.PI/180});
vm.runInContext('const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));'+fnSrc('toXYZ')+
  'const COAST_OUT=["out"],COAST_IN=["in"],COAST_SEA=["sea"];'+
  'var G={rotY:0,rotX:0,zoom:1,'+method('rotate')+method('coastSets')+'};'+
  html.slice(html.indexOf('const GRID=(()=>{'),html.indexOf('})();',html.indexOf('const GRID=(()=>{'))+5)+';this.GRID=GRID;',ctx);
const G=ctx.G;

// viewMatrix(rotY,rotX)·v === G.rotate(v)
let seed=7;const rnd=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
for(let k=0;k<20;k++){
  G.rotY=(rnd()*2-1)*Math.PI;G.rotX=(rnd()*2-1)*1.4;
  const M=GLG.viewMatrix(G.rotY,G.rotX);
  assert(M instanceof Float32Array&&M.length===9);
  for(let i=0;i<200;i++){
    const v=ctx.toXYZ(rnd()*180-90,rnd()*360-180),r=G.rotate(v);
    const m=[M[0]*v.x+M[3]*v.y+M[6]*v.z,M[1]*v.x+M[4]*v.y+M[7]*v.z,M[2]*v.x+M[5]*v.y+M[8]*v.z];
    assert(Math.abs(m[0]-r.x)<1e-6&&Math.abs(m[1]-r.y)<1e-6&&Math.abs(m[2]-r.z)<1e-6,'matrix matches G.rotate');
  }
}

// coastWeights(zoom) === G.coastSets() at every zoom
assert.deepEqual(GLG.coastWeights(1),{out:1,in:1,sea:0});
assert.deepEqual(GLG.coastWeights(4),{out:1,in:.5,sea:.5});
assert.deepEqual(GLG.coastWeights(9),{out:1,in:0,sea:1});
for(let z=1;z<=8;z+=.25){
  G.zoom=z;const want={out:0,in:0,sea:0};for(const [set,w] of G.coastSets())want[set[0]]=w;
  const got=GLG.coastWeights(z);
  for(const k of ['out','in','sea'])assert(Math.abs(got[k]-want[k])<1e-12,'coast weight '+k+' at zoom '+z);
}

// packLines: polylines → GL line pairs
const a={x:1,y:0,z:0},b={x:0,y:1,z:0},c={x:0,y:0,z:1};
const p=GLG.packLines([[a,b,c]]);
assert.equal(p.count,4);assert.equal(p.data.length,12);
assert.deepEqual([...p.data.slice(3,9)],[0,1,0,0,1,0]);
const g=GLG.packLines(ctx.GRID);
assert(g.count>0);
for(let i=0;i<g.data.length;i+=3)assert(Math.abs(Math.hypot(g.data[i],g.data[i+1],g.data[i+2])-1)<1e-6,'grid points on unit sphere');

// wantsGL: on for everyone, ?gl=0 = the canvas app
assert.equal(GLG.wantsGL('?gl=1'),true);
assert.equal(GLG.wantsGL(''),true);assert.equal(GLG.wantsGL(undefined),true);assert.equal(GLG.wantsGL('?x=1&gl=0'),false);
assert.equal(GLG.wantsGL('?gl=0'),false);
assert.equal(GLG.wantsGL('?x=1&gl=1'),true);

console.log('gl globe ok');

// Pencil pressure: the same weight and width steps DriftStudyLines uses.
const v1={x:.1,y:.2,z:.3};
assert(Math.abs(GLG.pencilWeight(v1)-(.98+.15*Math.sin(.1*18+.2*13+.3*7)+.06*Math.sin(.3*31-.2*19+.1*11)))<1e-12);
assert.equal(GLG.pencilWeight({x:0,y:0,z:1,pencilWeight:.48}),.48);
assert.equal(GLG.widthStep(.89),.76);assert.equal(GLG.widthStep(.90),.95);assert.equal(GLG.widthStep(1.069),.95);assert.equal(GLG.widthStep(1.07),1.13);

// create(): never throws, returns null whenever WebGL2 cannot be used.
const LINES={coastOut:[[a,b,c]],coastIn:[[a,b]],coastSea:[[b,c]],marks:[[a,{...b,pencilWeight:1.04}]]};
function fakeCanvas(getContext){const ls={};return {width:0,height:0,ls,getContext,addEventListener(t,f){ls[t]=f;}};}
function fakeGL(over={}){
  const calls=[];
  const gl=new Proxy({},{get(o,k){
    if(k in over)return over[k];
    if(typeof k!=='string')return undefined;
    if(/^[A-Z0-9_]+$/.test(k))return k.length;
    if(/^get(Shader|Program)Parameter$/.test(k))return ()=>true;
    if(k==='getError')return ()=>0;
    if(k==='calls')return calls;
    return (...args)=>{calls.push([k,...args]);return {};};
  }});
  return gl;
}
assert.equal(GLG.create(fakeCanvas(()=>null),LINES),null,'no webgl2 → null');
assert.equal(GLG.create(fakeCanvas(()=>{throw Error('blocked');}),LINES),null,'getContext throws → null');
assert.equal(GLG.create(fakeCanvas(()=>fakeGL({getShaderParameter:()=>false,getShaderInfoLog:()=>'bad'})),LINES),null,'compile failure → null');
assert.equal(GLG.create(fakeCanvas(()=>fakeGL({getProgramParameter:()=>false,getProgramInfoLog:()=>'bad'})),LINES),null,'link failure → null');
const cv=fakeCanvas(()=>fakeGL()),R1=GLG.create(cv,LINES);
assert(R1&&R1.lost===false&&R1.canvas===cv,'renderer created');
assert.equal(typeof cv.ls.webglcontextlost,'function','listens for context loss');
let prevented=false;cv.ls.webglcontextlost({preventDefault(){prevented=true;}});
assert.equal(R1.lost,true);assert.equal(prevented,true);
// paint() sizes the drawing buffer to the device pixels of the view.
const gl2=fakeGL(),cv2=fakeCanvas(()=>gl2),R2=GLG.create(cv2,LINES);
const SK={lit:'255,253,246',litMid:'240,238,232',litEdge:'196,193,186',nightBg:'34,40,60',nightG0:'28,34,54',nightG1:'32,38,58',nightG2:'36,42,62',
  dayInk:'84,90,104',nightGrid:'204,220,244',nightCoast:'222,232,248',termLine:'228,214,186',rim:'70,76,86',atmo:'198,154,84',dayA:1,nightA:1,dayEdge:.06};
const view={W:390,H:844,dpr:2,CX:195,CY:388,R:125,rotY:.3,rotX:-.25,zoom:1,sun:{x:.6,y:.2,z:.77},skin:SK,soft:.9,layers:10,nightMul:3,dayLap:.45,dark:false,sheen:1.5};
R2.paint(view);assert.equal(cv2.width,780);assert.equal(cv2.height,1688);
// Pencil World has no grid: no draw call may use a grid mesh, and the marks are drawn.
assert.equal(gl2.calls.filter(c=>c[0]==='drawArrays').length,(2+2+2+2)*2+1+1,'8 line sets (back out+in, marks x2, front day out+in, night out+in; sea weight 0) x (lines+composite), film, strokes');
R2.paint({...view,W:844,H:390});assert.equal(cv2.width,1688);assert.equal(cv2.height,780);
console.log('gl globe renderer ok');

// drawCached(): the one call Pencil World's G.sphere makes before its canvas path.
function slotRig(makeResult){
  const log={make:0,paint:[],draws:[]};
  const slot={r:undefined,key:null,make(){log.make++;return makeResult(log);}};
  const c2={drawImage(src,x,y,w,h){log.draws.push([src,w,h]);}};
  return {slot,log,call:(key,W=390,H=844)=>GLG.drawCached(slot,key,()=>({W,H,key}),c2,W,H)};
}
const fakeR=log=>({canvas:{id:'gl'},lost:false,paint(v){log.paint.push(v);}});
{ const r=slotRig(()=>null); assert.equal(r.call('k'),false,'no renderer → canvas'); assert.equal(r.call('k'),false); assert.equal(r.log.make,1,'tried once'); }
{ const r=slotRig(fakeR);
  assert.equal(r.call('k'),true); r.call('k'); r.call('k');
  assert.equal(r.log.make,1); assert.equal(r.log.paint.length,1,'still globe → one GL paint'); assert.equal(r.log.draws.length,3);
  assert(r.log.draws.every(d=>d[0].id==='gl'&&d[1]===390&&d[2]===844));
  r.call('k2',844,390); assert.equal(r.log.paint.length,2,'new key repaints'); assert.equal(r.log.paint[1].W,844);
  r.slot.r.lost=true; assert.equal(r.call('k2'),false,'lost → canvas this frame'); assert.equal(r.slot.r,null);
  assert.equal(r.call('k3'),false,'stays on canvas'); assert.equal(r.log.make,1); }

// Wiring: Pencil World's sphere asks drawCached first and only when ?gl=1; the classic sphere is untouched.
const pw=fs.readFileSync('tools/pencil-world.js','utf8'),sph=pw.slice(pw.indexOf('G.sphere=function'),pw.indexOf('G.cities=function'));
assert(/DriftGLGlobe\.wantsGL\(location\.search\)/.test(pw),'pencil world reads the ?gl=1 switch');
assert(sph.indexOf('drawCached(')>0&&sph.indexOf('drawCached(')<sph.indexOf('if(!this._cv)'),'drawCached before the canvas path');
assert(!/GLG/.test(method('sphere')),'classic G.sphere carries no GL hook');
console.log('gl globe pencil wiring ok');

// Final review fixes.
// I1: day turns to night over the sun's height above the ground, never over a number of pixels, so the edge is as soft at any zoom.
const glsrc=fs.readFileSync('tools/gl-globe.js','utf8');
assert(/c=mix\(dayC,c,nightOf\(dot\(nrm\(q\),uSv\)\)\)/.test(glsrc)&&!/uSpread|inset/.test(glsrc),'the night edge follows the sun');
// I2: a theme switch must repaint a still globe: the GL cache key carries the scheme.
assert(/drawCached\(glSlot,key\+\(scene\.dark\?':d':':l'\)/.test(pw),'GL cache key includes the colour scheme');
// I3: a context lost before its event arrives is caught synchronously.
{ let lostNow=false; const cv3=fakeCanvas(()=>fakeGL({isContextLost:()=>lostNow})),R3=GLG.create(cv3,LINES);
  const slot={r:undefined,key:null,make:()=>R3}, c3={drawImage(){throw Error('must not draw a lost GL canvas');}};
  lostNow=true;
  assert.equal(GLG.drawCached(slot,'k',()=>view,c3,390,844),false,'isContextLost → canvas this frame');
  assert.equal(slot.r,null); }
console.log('gl globe review fixes ok');

// The letter view's look on the globe: land and sea from the coast rings, the sky round the ball.
{ const made=[];globalThis.document={createElement(){const c={width:0,height:0,getContext:()=>new Proxy({},{get:()=>()=>{},set:()=>true})};made.push(c);return c;}};
  const ring=[[0,0],[10,0],[10,10]],land=()=>({world:[ring],sea:[ring],box:[90,-12,142,30]});
  const g=fakeGL(),r=GLG.create(fakeCanvas(()=>g),{...LINES,land}),draws=()=>g.calls.filter(c=>c[0]==='drawArrays').length;
  assert.equal(g.calls.filter(c=>c[0]==='texImage2D'&&made.includes(c[c.length-1])).length,2,'two land maps: world and home seas');
  assert(made.every(c=>c.width===0),'map canvases are freed after upload');
  g.calls.length=0;r.paint(view);assert.equal(draws(),(2+2+2+2)*2+1+1+1,'one more pass: the sky round the ball');
  g.calls.length=0;r.paint({...view,R:5000});assert.equal(draws(),(2+2+2+2)*2+1+1,'no sky pass once the ball fills the page');
  const warn=console.warn;console.warn=()=>{};
  const bad=GLG.create(fakeCanvas(()=>fakeGL()),{...LINES,land(){throw Error('no data');}});console.warn=warn;
  assert(bad,'missing land data keeps the plain globe');delete globalThis.document;
}
assert(!/createClouds/.test(pw)&&!('createClouds' in GLG),'no clouds stand on the globe; they belong to the letter view');
console.log('gl globe letter-view look ok');

// The soft night laid back over the haze (GL globe only): dark on the far side of the sun, nothing on the day side, open round the letter, worked out once per view.
{ const mk=()=>{let last=null;const c={width:0,height:0,puts:0,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),w,h}),putImageData(im){last=im;c.puts++;},get last(){return last;}}),px:(x,y)=>{const p=(Math.round(y/6)*last.w+Math.round(x/6))*4;return [...last.data.slice(p,p+4)];}};return c;};
  let sun={x:1,y:0,z:0};const c=vm.createContext({Math,document:{createElement:mk},sunVec:()=>sun,schemeNow:false,CFG:{FOG:.44,FOG_SOFT:.55},SKIN:{nightBg:'34,40,60',nightA:1}});
  vm.runInContext('const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));var G={W:390,H:390,CX:195,CY:195,R:180,rotate:v=>v,'+method('moonlit')+method('softNight')+'};',c);
  const page={save(){},restore(){},beginPath(){},arc(){},clip(){},drawImage(){}},g=c.G;g.glNow=true;
  g.softNight(page,null);const cv=g._sn.cv,night=cv.px(60,195),day=cv.px(330,195),edge=cv.px(195,195);
  assert(night[3]>50&&day[3]===0,'night '+night+' day '+day);assert(night[2]>night[0]*2,'an indigo night, not grey');assert(edge[0]>edge[2]+40,'gold where the day ends');
  g.softNight(page,null);assert.equal(cv.puts,1,'still globe, worked out once');
  g.softNight(page,{x:60,y:195,r:60});assert.equal(cv.px(60,195)[3],0,'open round the letter');
  c.schemeNow=true;assert.equal(g.moonlit(),false,'the dark theme keeps its own night');g.softNight(page,null);const d=cv.px(60,195);assert(Math.abs(d[2]/d[0]-60/34)<.1);
  c.schemeNow=false;g.glNow=false;assert.equal(g.moonlit(),false,'and so does the globe without WebGL'); }
assert(/if\(this\.glNow\) return this\.softNight\(ctx,hole\);/.test(method('restoreNight')));
assert(/this\.glNow=false;/.test(sph)&&sph.indexOf('this.glNow=true')<sph.indexOf('this.liftNight(ctx)'),'known before the layers over the globe are drawn');
console.log('gl globe soft night ok');
