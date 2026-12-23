'use strict';
// GL release/arrival scenes wired into the app (phase 3): the shipped LETTER_SCENE block, scene functions and frame loop, with a fake renderer and DOM.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(path.resolve(__dirname,'..'),'index.html'),'utf8'),S=require('./gl-letter-scene.js'),Model=require('./gl-chase-model.js');
const between=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i,a);return html.slice(i,j);};
const fn=n=>{const a=html.indexOf('function '+n+'(');assert(a>=0,n);return html.slice(a,html.indexOf('\n}',a)+2);};
function app({gl=true,ok=true,reduced=false}={}){
  let now=1000,lost=0,suns=[],closed=0,done=0,log=[],created=0;const nodes=new Map(),css={};
  const node=()=>{const cl=new Set();return {style:{},hidden:false,disabled:true,textContent:'',cl,classList:{add:(...n)=>n.forEach(x=>cl.add(x)),remove:(...n)=>n.forEach(x=>cl.delete(x)),toggle:(n,on)=>on?cl.add(n):cl.delete(n)},setAttribute(){},remove(){this.gone=true;},before(n){nodes.set('#'+n.id,n);},after(n){nodes.set('#'+n.id,n);},focus(){}};};
  const $=k=>{if(!nodes.has(k))nodes.set(k,node());return nodes.get(k);};
  const R={ok,lost:false,shots:[],mode:'ok',papers:0,setPaper(){R.papers++;},draw(f){if(R.mode==='throw')throw Error('gpu');if(R.mode==='lost')return false;R.shots.push(f);return true;},bounds:()=>({x0:100,y0:300,x1:290,y1:480}),dispose(){R.gone=true;}};
  const L={id:'a',lg:[[5,2,20,90,0,6,3,25,95]],f:{la:13,lo:100},t:{la:18,lo:99}};
  const c=vm.createContext({Math,console:{warn(){}},Map,Date:{now:()=>now},DriftGLGlobe:{reviver:require('./gl-globe.js').reviver},isFinite,GL_VIEW:gl,DriftGLScene:{...S,create(){created++;return R;}},DriftChaseModel:Model,$,stage:node(),document:{createElement:node,body:node(),documentElement:{style:{setProperty:(k,v)=>css[k]=v,removeProperty:k=>delete css[k]}}},
    innerWidth:390,innerHeight:844,devicePixelRatio:3,REDUCED:reduced,schemeNow:false,T:0,PREVIEW:null,sheetOpen:null,VIEW_CHASE:false,RAD:Math.PI/180,WIND_FULL:45,RENDER:{now:()=>now},
    dPHASE:'off',aPHASE:'off',xPHASE:'off',dT:0,dProg:0,dY:0,dHold:false,dDrag:false,dFlyStart:0,dSPD:20,dDIR:90,dLET:L,dTEX:{},dTEX_BACK:{},aT0:0,aStart:now,aLET:L,aSPD:20,aBaseZoom:12,aFrame:null,aRAF:null,dRAF:null,xT0:0,xLET:L,xRAF:null,xDone:()=>lost++,sunAt:ms=>{suns.push(ms);return {x:1,y:0,z:0};},dDone:()=>closed++,aDone:()=>done++,releaseSession:null,chaseSafe(){},
    G:{R0:100,R:300,zoom:3,zTarget:3,fitZoom:()=>10},fitKm:()=>500,posAt:()=>({lat:13,lng:100}),llOf:p=>({lat:p.la,lng:p.lo}),sunVec:()=>({x:1,y:0,z:0}),
    syncView(){},renderSky(){},writeLoop(){},candleStep(){},previewOff(){},resetReleaseLight(){},settleReleaseWorld:()=>log.push('settle'),renderGlobe:()=>log.push('globe'),
    dTick:()=>log.push('old release'),aTick:()=>log.push('old arrival'),xTick:()=>log.push('lost')});
  vm.runInContext('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dWindOf=s=>clamp(s/WIND_FULL,0,1);'+['toXYZ','dFeel','dLaunch','dStartFlight','dCloseDrift','aFinish','xFinish','resetHero','heroActive','pickArrival','frame'].map(fn).join('\n')+between('/* LETTER_SCENE {','/* } LETTER_SCENE */'),c);
  return {c,R,$,css,L,get created(){return created;},get closed(){return closed;},get done(){return done;},get lost(){return lost;},suns,run:x=>vm.runInContext(x,c),step(ms=16){now+=ms;log=[];vm.runInContext('frame('+now+','+ms/1000+')',c);return log;},get now(){return now;}};
}
// reading page: a long letter goes on to more sheets, no word lost, none cut in two, and it always ends
assert(/html\.gl\.dm \.leaf \.ptext\{background:none\}/.test(html)&&html.indexOf('html.gl.dm .leaf .ptext{')>html.indexOf('html.dm #cSheet,html.dm .ptext{'),'dark theme lets the marks on the paper show');
{const c=vm.createContext({Intl});vm.runInContext('const PAGES_MAX=8;'+fn('splitPages'),c);const split=(t,n)=>[...c.splitPages(t,(k,x)=>x.length<=n-(k?0:20))],flat=t=>t.replace(/\s/g,'');
  const words='คิดถึงร้านกาแฟหน้าปากซอย ',long=words.repeat(60).slice(0,1100),p=split(long,450);
  assert.equal(p.length,3);assert.equal(flat(p.join('')),flat(long));assert(p.slice(1).every(x=>x.trim()===x.trimStart()||x[0]!=='\n'));
  const edges=new Set([...new Intl.Segmenter('th',{granularity:'word'}).segment(long)].map(x=>x.index));let at=0;for(const x of p.slice(0,-1)){at=long.indexOf(x,at)+x.length;assert(edges.has(at),'cut at a word edge');}
  assert.deepEqual(split('สั้น',450),['สั้น']);assert.deepEqual(split('',450),['']);
  assert.equal(split('a'.repeat(1100),450).join(''),'a'.repeat(1100),'one endless word still turns the page');
  const blank=split('ก\n'.repeat(550),12);assert(blank.length<=8);assert.equal(flat(blank.join('')).length,550);assert(split('ก'.repeat(30),0).length<=8,'nothing fits: still ends');}
{const open=fn('openRead');assert(/sheet=GL_VIEW&&/.test(open));assert(open.includes('if(sheet) layoutSheets(L)'));assert(open.includes('id="rCanvas"'),'without ?gl=1 the old page stays');}
// off: no ?gl=1, no WebGL2, or reduced motion → the old scenes, nothing on top of them
for(const o of [{gl:false},{ok:false},{reduced:true}]){const a=app(o);a.c.dPHASE='wait';assert.deepEqual(a.step(),['old release']);a.c.dPHASE='off';a.c.aPHASE='globe';assert.deepEqual(a.step(),['old arrival']);
  assert(!a.$('#drift').cl.has('gl-scene'));assert(!a.$('#flycv').style.visibility);if(o.gl===false)assert.equal(a.created,0);}
// release: hold, let go early, no jump, one ending
{const a=app();a.c.dPHASE='wait';for(let i=0;i<40;i++)assert(!a.step().includes('old release'));assert.equal(a.R.papers,1);assert(a.$('#drift').cl.has('gl-scene'));
  a.c.dProg=.8;for(let i=0;i<4;i++)a.step();a.run('dLaunch()');assert.equal(a.c.dPHASE,'fly');
  let p=a.R.shots.at(-1).shot.paper,globe=0;
  for(let i=0;i<480&&a.c.dPHASE==='fly';i++){const l=a.step();if(l.includes('globe'))globe++;const q=a.R.shots.at(-1).shot.paper;if(i<60)for(const k of ['rx','yaw','bank'])assert(Math.abs(q[k]-p[k])<.05,k+' jumps on letting go');p=q;}
  assert(globe>30,'the globe draws while it opens');assert.equal(a.c.dPHASE,'off');assert.equal(a.closed,1);assert(!a.$('#drift').cl.has('gl-scene'));
  assert(a.R.shots.every(f=>Number.isFinite(f.el)&&f.wx===1),'storm leg gives storm light');}
{const a=app();a.c.dPHASE='wait';a.step();a.c.dHold=true;for(let i=0;i<200&&a.c.dPHASE==='wait';i++)a.step();assert.equal(a.c.dPHASE,'fly','holding the key releases');
  a.step(1000);assert.equal(a.$('#sceneSkip').hidden,false);a.$('#sceneSkip').onclick();assert.equal(a.closed,0,'a second tap must not land on what opens next');assert.equal(a.$('#sceneSkip').disabled,true);a.$('#sceneSkip').onclick();for(let i=0;i<40;i++)a.step();assert.equal(a.closed,1,'skip ends it once');}
// the GPU fails in mid-flight: the old scene takes the same frame, and only the old scene from then on
for(const mode of ['throw','lost']){const a=app();a.c.dPHASE='fly';a.c.dFlyStart=a.now;a.step();a.R.mode=mode;assert.deepEqual(a.step(),['old release']);assert.equal(a.$('#flycv').style.visibility,'');assert(a.R.gone);a.R.mode='ok';assert.deepEqual(a.step(),['old release']);assert.equal(a.closed,0);assert.equal(a.created,1);}
// arrival: early taps do nothing, the button lies on the paper, one pick
{const a=app();a.c.aPHASE='globe';a.c.aStart=a.now;a.run('pickArrival()');assert.equal(a.c.aPHASE,'globe');
  for(let i=0;i<700&&a.c.aPHASE!=='wait';i++){a.step();a.run('pickArrival()');if(a.c.aPHASE==='pick')break;if(a.c.aPHASE!=='wait')assert.equal(a.$('#arrivalPick').disabled,true);}
  assert.equal(a.c.aPHASE,'pick','the first tap after it rests picks it up');a.run('pickArrival()');for(let i=0;i<120;i++)a.step();assert.equal(a.done,1);assert.equal(a.c.aPHASE,'off');}
{const a=app();a.c.aPHASE='globe';a.c.aStart=a.now;a.step(500);assert.equal(a.$('#sceneSkip').hidden,false);a.$('#sceneSkip').onclick();a.step();a.step();assert.equal(a.c.aPHASE,'wait','skip goes to the resting letter, not past it');assert.equal(a.done,0);
  const s=a.$('#arrivalPick').style;assert.deepEqual([s.left,s.top,s.width,s.height],['100px','300px','190px','180px']);assert.equal(a.$('#sceneSkip').hidden,true);
  a.R.mode='throw';assert.deepEqual(a.step(),['old arrival']);assert.equal(a.$('#arrivalPick').style.cssText,'');}
// the globe zooms in from where it was, its size follows, and it is handed back as the app wants it
for(const how of ['finish','leave']){const a=app();a.c.aPHASE='globe';a.c.aStart=a.now;a.step();assert(Math.abs(a.c.G.zoom-3)<.1,'no jump on opening: '+a.c.G.zoom);let z=a.c.G.zoom;
  for(let i=0;i<60;i++){a.step();assert(a.c.G.zoom>=z-1e-9);assert(Math.abs(a.c.G.R-a.c.G.R0*a.c.G.zoom)<1e-6,'size follows zoom');z=a.c.G.zoom;}assert(z>12);
  if(how==='leave')a.run('resetHero()');else{a.step(9000);a.step();a.run('pickArrival()');a.step(2000);assert.equal(a.done,1);}
  assert.equal(a.run('SCENE.on'),false);assert.equal(a.c.G.zoom,12);assert.equal(a.c.G.zTarget,12);assert.equal(a.c.G.R,1200);}
// while the globe covers everything the scene is not drawn, but a lost context is still noticed
{const a=app();a.c.aPHASE='globe';a.c.aStart=a.now;for(let i=0;i<10;i++)a.step();assert.equal(a.R.shots.length,1);a.R.lost=true;assert.deepEqual(a.step(),['old arrival']);}
// a context lost in an act: the old scene plays that act to its end; the next act is WebGL again, on a new canvas, with its paper set. One lost between acts costs no act at all
{const a=app();a.c.dPHASE='wait';a.step();const cv=a.$('#scenecv'),skip=a.$('#sceneSkip');a.R.lost=true;a.R.mode='lost';a.step();a.R.lost=false;a.R.mode='ok';for(let i=0;i<5;i++)assert.deepEqual(a.step(1000),['old release'],'no change of picture in mid-act');
  a.c.dTEX={};assert(!a.step().includes('old release'));assert.equal(a.created,2);assert.equal(a.R.papers,2);assert(cv.gone);assert.equal(a.$('#sceneSkip'),skip,'one skip button');
  a.R.lost=true;a.c.dTEX={};a.R.setPaper=()=>{a.R.papers++;a.R.lost=false;};a.step();assert.equal(a.created,3);assert(a.run('SCENE.on'));}
// a letter without legs or coordinates still plays
{const a=app();a.c.aLET={id:'x',t:{}};a.c.aPHASE='globe';a.c.aStart=a.now;a.step();assert(Number.isFinite(a.R.shots[0].el)&&Number.isFinite(a.R.shots[0].dir));}
// lost: the sky, hour and gust of the leg that took it, however late it is opened; no button; the globe is handed back; ends once
const lostLetter={id:'l',s:5e6,lo:1,lg:[[4,1,10,30,0,0,0,12,0],[2,0,31,210,0,6,3,40,95],[9,0,3,90,0,0,0,4,0]],f:{la:13,lo:100},t:{la:18,lo:99}};
{const a=app();a.c.xLET=lostLetter;a.c.xPHASE='globe';a.c.xT0=a.now;let word='';for(let i=0;i<700&&!a.lost;i++){const l=a.step();assert(!l.includes('lost'),'the old scene stays out');if(!a.lost){assert(a.$('#sceneSkip').hidden,'nothing to press');word=a.$('#driftWord').textContent||word;}}
  assert.equal(a.lost,1);a.step();assert.equal(a.lost,1);assert.equal(word,'สายลมพัดหลงทาง');assert.equal(a.$('#driftWord').textContent,'');
  assert(a.suns.length&&a.suns.every(x=>x===5e6+6*3600000),'the hour it was taken');assert(a.R.shots.length&&a.R.shots.every(f=>f.dir===210&&f.w>.85&&f.wx===1));
  assert.equal(a.c.xPHASE,'off');assert.equal(a.run('SCENE.on'),false);assert.equal(a.c.G.zoom,a.c.G.zTarget);assert.equal(a.c.G.zoom,3);assert.equal(a.c.stage.style.opacity,'1');}
for(const mode of ['throw','lost']){const a=app();a.c.xLET=lostLetter;a.c.xPHASE='globe';a.c.xT0=a.now;a.step();for(let i=0;i<340;i++)a.step();a.R.mode=mode;assert.deepEqual(a.step(),['lost']);assert.equal(a.$('#driftWord').textContent,'');assert.equal(a.$('#flycv').style.visibility,'');assert.equal(a.lost,0);}
for(const o of [{gl:false},{ok:false},{reduced:true}]){const a=app(o);a.c.xLET=lostLetter;a.c.xPHASE='globe';a.c.xT0=a.now;assert.deepEqual(a.step(),['lost']);}
{const a=app();a.c.xLET={id:'x',t:{}};a.c.xPHASE='globe';a.c.xT0=a.now;a.step();assert(Number.isFinite(a.R.shots[0].el)&&Number.isFinite(a.R.shots[0].dir));}
// openLost: opened days later it still takes the wind and the marks of the leg where it was lost (decision 120.2)
{const seen={};const c=vm.createContext({GL_VIEW:true,REDUCED:false,CFG:{REVEAL_MIN:1},G:{focus(){},fitZoom:()=>1},RENDER:{now:()=>0,start(){}},$:()=>({classList:{add(){}}}),document:{body:{classList:{add(){}}}},resetHero(){},sizeStage(){},posAt:()=>({}),letterState:()=>({legIdx:2,prog:.5,gone:true}),tracesOf:(L,i)=>(seen.marks=i,{}),dBuildTex(){}});
  vm.runInContext('let xPHASE,xT0,xLET,xSPD,xDIR,xDone,dT,dTEX,selected;'+fn('openLost')+html.match(/function lostLeg.*/)[0]+'const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));',c);c.L=lostLetter;vm.runInContext('openLost(L);globalThis.w=[xSPD,xDIR]',c);assert.deepEqual([...c.w,seen.marks],[31,210,1]);}
console.log('gl letter scene app ok');
