'use strict';
// Weather lying on the globe and the wind drawn in the same hand (behind ?gl=1): the map comes from the letter's real weather; drawing is checked with a fake WebGL2 and a recording canvas.
const fs=require('node:fs'),assert=require('node:assert/strict');
const W=require('./globe-weather.js'),{fakeCanvas,fakeGL,nanCheck}=require('./gl-chase-test-kit.cjs'),ER=6371,RAD=Math.PI/180;
const xyz=(la,lo)=>({x:Math.cos(la*RAD)*Math.sin(lo*RAD),y:Math.sin(la*RAD),z:Math.cos(la*RAD)*Math.cos(lo*RAD)});
const half=750,at=u=>xyz(13+5*u,101-2*u);
// rain = mm/h: heavy inside a disc, easing to none at its rim
const deg=(v,la,lo)=>{const c=xyz(la,lo);return Math.acos(Math.min(1,v.x*c.x+v.y*c.y+v.z*c.z))/RAD;},disc=(la,lo,mm,r=1.6)=>v=>mm*Math.max(0,1-(deg(v,la,lo)/r)**2),dry=()=>0,calm=()=>({e:0,n:0}),east=()=>({e:40,n:0});
const legs=(...c)=>({id:'t',lg:c.map(wc=>[3,0,18,200,0,0,0,25,wc])});
const opt=(rain,wind)=>({at,half,ER,rain:rain||dry,wind:wind||calm}),field=(rain,L,wind)=>W.field(L,opt(rain,wind)),max=(F,k)=>{let m=0;for(let i=k;i<F.px.length;i+=4)m=Math.max(m,F.px[i]);return m;};
// ---- the map: R rain, G snow, B storm, A cloud
for(const F of [field(dry,legs(0,0,0)),field(dry,{id:'x'}),field(dry,legs(0,0),east)]){assert(F.empty,'clear sky: nothing to draw');assert.equal(F.cover(at(.5)),0);}
{const F=field(disc(15,100,.5),legs(0,0)),H=field(disc(15,100,6),legs(0,0));assert(!F.empty&&max(H,0)>max(F,0)+60,'more rain in the data, more rain drawn');
  assert.equal(max(H,1)+max(H,2),0,'rain alone is neither snow nor storm');assert(H.cover(xyz(15,100))>.8&&H.cover(xyz(9.5,104))===0,'cloud where the rain is, none elsewhere');
  assert.equal(H.cover(xyz(-40,-80)),0,'far side of the globe');assert.deepEqual(field(disc(15,100,6),legs(0,0)).px,H.px,'same letter, same weather');
  // the wind draws the cloud out: longer downwind than upwind, and the rain itself does not move
  const E=field(disc(15,100,6),legs(0,0),east),reach=(F,s)=>{let n=0;for(let d=0;d<5;d+=.1)if(F.cover(xyz(15,100+s*d))>.05)n++;return n;};
  assert(reach(E,1)>reach(E,-1)+3,'a tail downwind: '+reach(E,1)+' against '+reach(E,-1));for(let i=0;i<H.px.length;i+=4)assert.equal(E.px[i],H.px[i]);
  // nothing reaches the end of the data: no straight cut across the map
  const A=field(()=>5,legs(0,0),east),M=Math.sqrt(A.px.length/4);for(let i=0;i<M;i++)for(const c of [i,(M-1)*M+i,i*M,i*M+M-1])assert(A.px[c*4+3]<=2,'thins out before the edge');}
assert(max(field(dry,legs(73,73)),1)>60&&max(field(dry,legs(95,95)),2)>60);
{const F=field(dry,legs(2,2,3));assert(!F.empty&&max(F,0)===0&&max(F,1)===0&&max(F,2)===0,'fair clouds drop nothing');}
{const F=field(disc(15,100,3),legs(95,73,2),east);for(const v of [F.mid,F.e1,F.e2])assert(Math.abs(Math.hypot(v.x,v.y,v.z)-1)<1e-9);
  // the same map in small pieces, so no frame waits for all of it
  const job=W.build(legs(95,73,2),opt(disc(15,100,3),east));let n=0,r;while(!(r=job.next()).done)n++;assert(n>=100,'pieces: '+n);assert.deepEqual(r.value.px,F.px);}
assert(W.NONE.empty&&W.NONE.cover(at(.5))===0);

// ---- drawing with WebGL2
const G={R:900,CX:195,CY:330,W:390,H:844,rotate(v){const c=Math.cos(-101*RAD),s=Math.sin(-101*RAD),x=v.x*c+v.z*s,z=-v.x*s+v.z*c,a=15*RAD;return {x,y:v.y*Math.cos(a)-z*Math.sin(a),z:v.y*Math.sin(a)+z*Math.cos(a)};},project(p){return {x:this.CX+p.x*this.R,y:this.CY-p.y*this.R,z:p.z};}};
const rainy=field(disc(15,100,4),legs(63,95)),clear=field(dry,legs(0,0));
const frame=o=>Object.assign({G,W:390,H:844,dpr:3,T:5,dark:false,reduced:false,sun:xyz(0,101),field:rainy,from:null,mix:1,letter:at(.4),wind:[.6,-.5]},o);
const rig=()=>{const gl=fakeGL({getUniformLocation:(p,n)=>n}),cv=fakeCanvas(()=>gl),drawn=[],ctx={drawImage:(...a)=>drawn.push(a)};return {gl,cv,ctx,drawn,R:W.create(cv)};};
{const {gl,cv,ctx,drawn,R}=rig();assert(R.ready());for(const o of [{},{dark:true},{sun:xyz(0,-79)},{wind:[0,0]},{T:1e6}])R.draw(ctx,frame(o));
  assert.equal(drawn.length,5);nanCheck(gl.calls,'globe weather');
  const count=k=>gl.calls.filter(c=>c[0]===k).length;assert.equal(count('texImage2D'),1,'the map is sent once, not every frame');
  // every value the shader asks for is set
  const src=gl.calls.filter(c=>c[0]==='shaderSource').map(c=>c[2]).join('\n'),asked=[...src.matchAll(/uniform \w+ ([^;]+);/g)].flatMap(m=>m[1].split(',').map(n=>n.replace(/\[\d+\]/,''))),set=new Set(gl.calls.filter(c=>/^uniform/.test(c[0])).map(c=>c[1]));
  for(const n of asked)assert(set.has(n),'not set: '+n);for(const n of set)assert(asked.includes(n),'not in the shader: '+n);
  assert(cv.width<=390*1.5&&cv.width>=390,'enough pixels for pencil, not three times over');
  { const only=()=>gl.calls.filter(c=>/^uniform/.test(c[0])&&c[1]==='uOnly').at(-1)[2];R.draw(ctx,frame({only:true}));assert.equal(only(),1);R.draw(ctx,frame());assert.equal(only(),0);drawn.length=5; }
  const n=count('drawArrays');R.draw(ctx,frame({field:clear}));assert.equal(count('drawArrays'),n,'clear sky costs nothing');assert.equal(drawn.length,5);
  // reduced motion: rain, snow and lightning stand still
  const last=k=>gl.calls.filter(c=>/^uniform/.test(c[0])&&c[1]===k).at(-1)[2];for(let T=0;T<30;T+=.05){R.draw(ctx,frame({T,reduced:true}));assert.equal(last('uT'),0);assert.equal(last('uFlash'),0);}
  let lit=0;for(let T=0;T<30;T+=.05){R.draw(ctx,frame({T}));lit+=last('uFlash')>0;}assert(lit>3&&lit<200,'lightning now and then: '+lit);
  // new weather comes in over the old: in between both, sent again each time, and exactly the new map at the end
  {const sent=()=>gl.calls.filter(c=>c[0]==='texImage2D').at(-1).at(-1),B=field(disc(12,101,6),legs(0,0));let i=0;for(let k=3;k<rainy.px.length;k+=4)if(rainy.px[k]>rainy.px[i])i=k;
    R.draw(ctx,frame({from:null,mix:.5}));assert(Math.abs(sent()[i]-rainy.px[i]/2)<=1,'from clear sky');R.draw(ctx,frame({field:B,from:rainy,mix:.25}));assert(Math.abs(sent()[i]-(rainy.px[i]*.75+B.px[i]*.25))<=1);
    R.draw(ctx,frame({field:B,from:rainy,mix:1}));assert.deepEqual([...sent()],[...B.px]);const m=count('texImage2D');R.draw(ctx,frame({field:B,from:rainy,mix:1}));assert.equal(count('texImage2D'),m);
    const q=count('drawArrays');R.draw(ctx,frame({field:clear,from:rainy,mix:.5}));assert.equal(count('drawArrays'),q+1,'old cloud leaves softly');R.draw(ctx,frame({field:W.NONE}));assert.equal(count('drawArrays'),q+1);R.draw(ctx,frame({T:5}));}
  // the letter is kept clear of cloud; behind the globe or unknown there is nothing to keep clear
  {const keep=o=>{R.draw(ctx,frame(o));return gl.calls.filter(c=>/^uniform/.test(c[0])&&c[1]==='uKeep').at(-1).slice(2);},p=G.project(G.rotate(at(.4)));assert.deepEqual(keep({}),[p.x,p.y]);for(const letter of [null,xyz(-13,-79)])assert(keep({letter}).every(x=>x<-500));}
  // a lost context: say so at once, then come back
  gl.state.lost=true;assert(!R.ready(),'loss seen before the event');cv.ls.webglcontextlost({preventDefault(){}});gl.state.lost=false;assert(!R.ready());const k=drawn.length;R.draw(ctx,frame());assert.equal(drawn.length,k);
  cv.ls.webglcontextrestored();assert(R.ready());R.draw(ctx,frame());assert.equal(drawn.length,k+1);assert.equal(count('texImage2D')>1,true,'the map is sent again');}
{const R=W.create(fakeCanvas(()=>null));assert(!R.ready());R.draw({drawImage(){throw Error('drew without WebGL2');}},frame());}

// ---- wind strokes
{const line=(la,lo,o)=>Object.assign(Array.from({length:24},(_,i)=>xyz(la+i*.12,lo+i*.05)),{spd:25},o);
  const paint=(lines,o)=>{const out=[],c={beginPath(){this.n=0;},moveTo(...a){assert(a.every(Number.isFinite));},lineTo(...a){assert(a.every(Number.isFinite));this.n++;},stroke(){const m=this.strokeStyle.match(/rgba\((\d+),(\d+),(\d+),([\d.]+)\)/);out.push({rgb:+m[1]+ +m[2]+ +m[3],a:+m[4],w:this.lineWidth,n:this.n});}};W.strokes(c,lines,1,frame(o));return out;};
  const F=field(disc(15,100,8,2.4),legs(0,0)),over=[line(13.9,99.4)],open=[line(9,104)],sum=l=>l.reduce((s,x)=>s+x.n,0);
  assert(paint(over,{field:F}).some(x=>x.rgb>700),'white where it combs a cloud');assert(paint(open,{field:F}).every(x=>x.rgb<400),'slate over open ground by day');
  assert(paint(open,{field:F,sun:xyz(0,-79)}).every(x=>x.rgb>550),'light by night');assert(paint(open,{field:F,dark:true}).every(x=>x.rgb>550),'light in the dark theme');
  for(const x of paint(over,{field:F}))assert(x.a<=.76&&x.w<2.1,'thin pencil, never a bar');
  const many=Array.from({length:40},(_,i)=>line(8+i*.1,103));const calm=sum(paint(many,{field:clear}));assert(calm<=20*23&&calm>10*23,'about half the lines: '+calm);
  const gusts=many.map((_,i)=>line(8+i*.1,103,{g:Array(24).fill(.6)}));assert(sum(paint(gusts,{field:clear}))>calm*1.7,'every gust stays');
  const storm=many.map((_,i)=>line(8+i*.1,103,{w:1}));assert(sum(paint(storm,{field:clear}))>calm*1.7,'every strand of a storm stays');
  assert.deepEqual(paint([],{}),[]);assert.deepEqual(paint([line(-20,-79)],{field:clear}),[],'nothing from behind the globe');
  assert(paint(over,{field:F,mix:0}).every(x=>x.rgb<400),'no white before the cloud has come in');
  // the same line over new weather is not coloured by the old
  const l=line(13.9,99.4);assert(paint([l],{field:F}).some(x=>x.rgb>700));assert(paint([l],{field:clear}).every(x=>x.rgb<400));}

const html=fs.readFileSync('index.html','utf8'),lf=s=>s.trim().replace(/\r\n/g,'\n');
assert.equal(lf(html.split('/* BEGIN GLOBE_WEATHER */')[1].split('/* END GLOBE_WEATHER */')[0]),lf(fs.readFileSync('tools/globe-weather.js','utf8')));
// wired only behind the switch, and without WebGL2 the old shading, rain, snow and wind come back
{const f=html.slice(html.indexOf('function renderGlobeWeather('),html.indexOf('function renderGlobeRoutes('));for(const k of ['hatchClouds','fall','snowFall','fogWx','iceFall','bolts'])assert(f.includes('G.'+k+'('),k);
  assert(/const wx=GL_VIEW&&globeWeather\(/.test(f)&&/rm=wx\?fog\.rm:rainMarks\(/.test(f)&&/if\(!wx\) G\.hatchClouds\(/.test(f)&&/if\(!wx\)\{ G\.fall\(/.test(f));
  const r=html.slice(html.indexOf('function renderGlobeRoutes('),html.indexOf('function renderGlobeLetters('));assert(/if\(GLOBE_WX\.on\)/.test(r)&&r.includes('G.streams('));}
// the map is made over several frames, a few ms in each; the old one stays until the new one is ready
{const src=html.slice(html.indexOf('const GLOBE_WX='),html.indexOf('function windOnScreen('));let clock=0;const env={REDUCED:false,T:0,WORLD_CLOUDS:{no:0}},asked=[];
  const mod={...W,create:()=>({ready:()=>env.ready!==false,draw(){}}),build:function*(L,o){asked.push([L.id,o.rain(at(.5)),o.wind(at(.5))]);for(let i=0;i<20;i++){clock+=1;yield;}return {id:L.id+asked.length,cover:()=>0};}};
  const made=[];env.buildRainMarks=function*(L,tf){made.push(L.id);for(let i=0;i<20;i++){clock+=1;yield;}return L.wf?L.id+':'+Math.round(tf*6):null;};
  Object.assign(env,{DriftGlobeWeather:mod,performance:{now:()=>clock},document:{createElement:()=>({})},G,W:390,H:844,DPR:2,ER,schemeNow:null,sunVec:()=>xyz(0,0),windOnScreen:()=>[0,0],cachePut:(m,k,v,n)=>{m.delete(k);m.set(k,v);while(m.size>n)m.delete(m.keys().next().value);return v;},posVAt:(L,u)=>at(u),wfHalfKm:()=>half,gcDist:()=>1000,llOf:x=>x,
    clamp:(v,a,b)=>Math.min(b,Math.max(a,v)),rainOf:L=>L.wf?{}:null,wfOf:L=>L.wf?{}:null,rainAt:(f,la,lo,tf)=>tf,wfAt:()=>({e:3,n:4}),fromXYZ:()=>({lat:1,lng:2})});
  const X=new Function('env','with(env){'+src+';return {GLOBE_WX,globeWeather,globeFogMarks};}')(env);
  const A={id:'a',wf:'x'},st={prog:.5},go=(L,s)=>{const c=clock;assert.equal(X.globeWeather(L,s),true);assert(clock-c<=4,'one frame waits '+(clock-c));env.T+=1/60;return X.GLOBE_WX.f;};
  let f=go(A,st),n=1;assert.equal(f.field,W.NONE,'nothing yet, and not the old shading either');while(f.field===W.NONE&&n<50){f=go(A,st);n++;}
  assert(n>4&&n<12,'frames: '+n);assert.equal(f.field.id,'a1');assert.deepEqual(asked[0],['a',.5,{e:3,n:4}]);assert(f.mix<.1&&f.from===null);for(let i=0;i<40;i++)f=go(A,st);assert.equal(f.mix,1,'in within two thirds of a second');assert.equal(asked.length,1,'made once');
  assert.equal(f.only,false,'no world map: the letter draws its own cloud');env.WORLD_CLOUDS.no=1;assert.equal(go(A,st).only,true,'with one, the globe draws it');env.WORLD_CLOUDS.no=0;
  // a later stretch of the way: the old map stays up, then turns into the new one
  const old=f.field;f=go(A,{prog:.9});assert.equal(f.field,old);while(f.field===old)f=go(A,{prog:.9});assert.equal(f.from,old);assert(f.mix<.1);
  // another letter never wears this one's weather, even half way through; no forecast is no rain and no wind
  go(A,{prog:.2});f=go({id:'b'},st);assert.equal(f.field,W.NONE);assert.equal(f.from,null);while(f.field===W.NONE)f=go({id:'b'},st);assert.equal(f.field.id[0],'b');assert.deepEqual(asked.at(-1),['b',0,{e:0,n:0}]);
  // back to a letter seen a moment ago: its cloud is there at once, and nothing is worked out again
  {const m=asked.length;f=go(A,st);assert.equal(f.field,old);assert.equal(f.mix,1);assert.equal(f.from,null);f=go({id:'b'},st);assert.equal(f.field.id[0],'b');assert.equal(f.mix,1);assert.equal(asked.length,m);
    f=go(A,st);f=go(A,{prog:.9});assert(f.from===old&&f.mix<.1,'the same letter further on still turns softly');assert.equal(asked.length,m);
    for(let i=0;i<30;i++){const L={id:'n'+i};do f=go(L,st);while(f.field===W.NONE);}assert(X.GLOBE_WX.seen.size<=8,'only the last few are kept');}
  env.REDUCED=true;f=go({id:'c'},st);while(f.field===W.NONE)f=go({id:'c'},st);assert.equal(f.mix,1,'reduced motion: no fade');
  // fog and hail come from the old marks, which are slow to make: a little per frame, after the cloud, and never in its way
  {env.REDUCED=false;const L={id:'fog',wf:'x'},soon=(L,p)=>{X.globeWeather(L,{prog:p});const c=clock,r=X.globeFogMarks(L,p);assert(clock-c<=4,'one frame waits '+(clock-c));env.T+=1/60;return r;};
    let r=soon(L,.5),n=0;assert.equal(r.rm,null);while(!r.rm&&n++<99){if(X.GLOBE_WX.job)assert.equal(made.length,0,'cloud first');r=soon(L,.5);}
    assert.equal(r.rm,'fog:3');assert(r.a<.1,'fades in');for(let i=0;i<40;i++)r=soon(L,.5);assert.equal(r.a,1);assert.equal(made.length,1);
    r=soon(L,.9);assert.equal(r.rm,'fog:3','the old fog stays until the new is ready');while(r.rm==='fog:3')r=soon(L,.9);assert.equal(r.rm,'fog:5');assert.equal(r.a,1);
    r=soon({id:'dry'},.5);assert.equal(r.rm,null,'never the fog of another letter');for(let i=0;i<60;i++)r=soon({id:'dry'},.5);assert.equal(r.rm,null);assert.equal(made.length,3,'no forecast: asked once, not every frame');}
  env.ready=false;assert.equal(X.globeWeather(A,st),false);assert.equal(X.GLOBE_WX.on,false);}
console.log('globe weather ok');
