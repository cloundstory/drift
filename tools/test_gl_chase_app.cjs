'use strict';
// GL chase view wired into the app (phase 2, task 4): the "ตามหลัง / มุมบน" toggle behind ?gl=1.
// Loads the app's own frame loop + chase block out of index.html into a vm with a fake DOM and a fake renderer.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const Model=require('./gl-chase-model.js');
function between(start,end){const a=html.indexOf(start),b=html.indexOf(end,a+start.length);assert(a>=0&&b>a,start);return html.slice(a,b);}
function fn(name){const a=html.indexOf('function '+name+'(');assert(a>=0,name);return html.slice(a,html.indexOf('\n}',a)+2);}
// The loop slice (frame + chase block) is the same slice test_render_runtime.cjs runs.
const LOOP=between('function frame(now,dt){','const RENDER=');
assert(LOOP.includes('CHASE_VIEW'),'chase block sits between frame() and RENDER');

const HOUR=3600000;
// Two legs of 5 h each; the second leg is held for 2 h (a storm, sev 3) before it moves on.
const LEGS=[[5,2,20,90,0,6,3,25,95],[5,0,20,90,0,1,0,25,2]];
function letter(id){return {id,dir:'out',s:0,th:12,lo:-1,lg:LEGS,f:{la:13,lo:100,n:'ก'},t:{la:14,lo:101,n:'ข',p:'x'}};}

function app({search='',webgl2=true,throwOnCreate=false,extra=[]}={}){
  const nodes=new Map(),log=[],frames=[];const cls=new Set(),sun={v:{x:0,y:0,z:0}};let created=0,disposed=0,refresh=0,NOW=0,elements=0;
  function el(tag){const h={};return {tag,id:'',hidden:false,textContent:'',innerHTML:'',className:'',attrs:{},handlers:h,
    setAttribute(k,v){this.attrs[k]=v;},addEventListener(t,f){h[t]=f;},setPointerCapture(){},
    after(n){nodes.set('#'+n.id,n);},remove(){this.gone=true;},querySelector(){const m=/<i>(.*?)<\/i>/.exec(this.innerHTML);return m?{textContent:m[1]}:null;}};}
  const stage=el('canvas');stage.id='stage';nodes.set('#stage',stage);
  const status=el('button');status.id='status';nodes.set('#status',status);let reads=0,top=570;
  const play=el('div');play.id='play';play.hidden=true;nodes.set('#play',play);
  status.getBoundingClientRect=()=>{reads++;return status.hidden?{top:0,height:0}:{top,height:52};};
  Object.defineProperty(status,'textContent',{get(){return status.innerHTML.replace(/<[^>]*>/g,'');}});
  const R={ok:true,lost:false,throws:false,draw(f){if(this.throws)throw new Error('boom');frames.push(f);log.push('chase');return !(this.lost||this.drawFalse);},dispose(){disposed++;}};
  const letters=[letter('a1'),letter('b2'),...extra];
  const c=vm.createContext({Math,Map,Number,Array,Object,String,JSON,Error,
    Date:{now:()=>NOW},location:{search},
    document:{createElement:t=>{elements++;return el(t);},documentElement:{classList:{add:n=>cls.add(n),toggle:(n,on)=>{on?cls.add(n):cls.delete(n);}}}},
    G:{CX:195,CY:388,R:2000,rotX:.2,rotY:1.7},sunVec:()=>sun.v,
    $:s=>nodes.get(s)||null,stage,
    DriftGLGlobe:{wantsGL:require('./gl-globe.js').wantsGL,reviver:require('./gl-globe.js').reviver},
    DriftChaseModel:Model,DriftSkyTrials:require('./sky-trials.js'),sunAt:()=>({x:0,y:0,z:1}),
    DriftGLChase:{create(cv){created++;assert.equal(cv,nodes.get('#chasecv'),'renders into #chasecv');if(throwOnCreate)throw new Error('no gl');return webgl2?R:{ok:false,dispose(){}};}},
    store:{letters:()=>letters.map(L=>({...L}))},
    T:0,REDUCED:false,PREVIEW:null,PLAY_SEC:40,sheetOpen:null,selected:null,dPHASE:'off',aPHASE:'off',xPHASE:'off',dLET:null,aLET:null,dTEX:null,
    W:390,H:844,DPR:3,schemeNow:true,
    COAST:[[{x:0,y:0,z:1},{x:.1,y:0,z:.99},{x:.1,y:.1,z:.98}]],SEA_BOX:[92,-12,142,24],
    airMap:()=>null,
    COAST_OUT:[[{x:0,y:0,z:1},{x:.1,y:0,z:.99}]],COAST_SEA:[[{x:0,y:.2,z:.98},{x:.1,y:.2,z:.97}]],
    RAD:Math.PI/180,DEG:180/Math.PI,
    syncPlay(){},previewOff(){c.PREVIEW=null;},refreshDock(){refresh++;status.innerHTML='<b>top</b><i>dock</i>';},
    renderGlobe:()=>log.push('globe'),renderSky:()=>log.push('sky'),writeLoop(){},candleStep(){},
    dTick:()=>log.push('release'),aTick:()=>log.push('arrival'),xTick:()=>log.push('lost'),
    posAt:(L,p)=>({lat:L.f.la+(L.t.la-L.f.la)*p,lng:L.f.lo+(L.t.lo-L.f.lo)*p}),
    globeLetterWind:()=>({e:3,n:-4,gust:9}),
    globePaperCondition:(L,st,cache)=>({cache:cache||{n:0},condition:{wet:.25,crease:.5,age:0}}),
    letterWho:L=>'ถึง '+L.t.n,esc:s=>String(s)});
  vm.runInContext('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));'+fn('toXYZ')+fn('fromXYZ')+fn('letterState')+fn('nowFor')+fn('heroActive')+fn('holdWord')+'const SKY_RULES=1;'+LOOP,c);
  const run=code=>vm.runInContext(code,c);
  return {cls,sun,c,run,nodes,log,frames,R,
    get created(){return created;},get disposed(){return disposed;},get refresh(){return refresh;},get elements(){return elements;},get reads(){return reads;},set top(v){top=v;},play,status,
    at(h){NOW=h*HOUR;},
    step(){log.length=0;run('frame(1000,.016)');return [...log];},
    btn:()=>nodes.get('#btnView'),cv:()=>nodes.get('#chasecv'),
    chase:()=>run('VIEW_CHASE')};
}

// 1. ?gl=0: no button, no canvas, no renderer, globe draws every frame — at every stage of the journey.
{
  const a=app({search:'?gl=0'});
  a.c.selected='a1';
  for(const h of [0,1,6,8,11,13]){a.at(h);assert.deepEqual(a.step(),['globe']);}
  a.c.PREVIEW={id:'a1',h:3,play:false};assert.deepEqual(a.step(),['globe']);
  assert.equal(a.btn(),undefined);assert.equal(a.cv(),undefined);assert.equal(a.elements,0,'no elements created');
  assert.equal(a.created,0,'DriftGLChase.create never called');assert.equal(a.chase(),false);
}
// Other query values do not count.
{const a=app({search:'?x=1'});a.c.selected='a1';a.at(1);a.step();assert(a.btn()&&!a.btn().hidden,'on without asking');}

// 2. ?gl=1 without WebGL2 (create().ok false, or create throws): the button stays hidden.
for(const opt of [{webgl2:false},{throwOnCreate:true}]){
  const a=app({search:'?gl=1',...opt});a.c.selected='a1';a.at(1);
  for(let i=0;i<3;i++)assert.deepEqual(a.step(),['globe']);
  assert.equal(a.btn().hidden,true);assert.equal(a.cv().hidden,true);assert.equal(a.created,1,'tries once, not every frame');
  a.btn().onclick();assert.equal(a.chase(),false);assert.deepEqual(a.step(),['globe']);
}

// 3. ?gl=1 + GL + a travelling letter: the button shows; tapping it turns on the chase view.
const A=app({search:'?gl=1'});
{
  A.at(1);A.step();
  assert.equal(A.btn().hidden,true,'nothing selected → no button');assert.equal(A.created,0,'no GL before there is something to show');
  A.c.selected='a1';A.step();
  assert.equal(A.btn().hidden,false);assert.equal(A.btn().textContent,'ตามหลัง');assert.equal(A.btn().attrs['aria-label'],'มุมมอง');
  assert.equal(A.cv().hidden,true);
  A.btn().onclick();
  assert.equal(A.chase(),true);assert.equal(A.cv().hidden,false);assert.equal(A.btn().textContent,'มุมบน');
  assert.deepEqual(A.step(),['chase'],'globe stops drawing while chasing');
  const f=A.frames.at(-1);
  assert.equal(f.W,390);assert.equal(f.H,844);assert(f.dpr<=2,'DPR capped at 2');assert.equal(f.dark,true);assert.equal(f.reduced,false);
  assert.equal(f.seed,'a1');assert.equal(f.sunMs,1*HOUR);
  assert(Math.abs(f.scene.prog-.1)<1e-9,'prog from letterState at real time');assert.equal(f.scene.wet,.25);assert.equal(f.scene.sky.code,95);
  assert.deepEqual({...f.route.posAt(.5)},{lat:13.5,lng:100.5});
  const w=f.wind(13,100);assert.deepEqual({...w},{e:3,n:-4,g:9});
  assert(Array.isArray(f.coast)&&f.coast.length===2&&Number.isFinite(f.coast[0][0].lat)&&Number.isFinite(f.coast[0][0].lng));
  A.step();assert.equal(A.frames.at(-1).coast,f.coast,'coast is one stable array (renderer rebuilds on identity)');
  assert.deepEqual(f.land.box,[92,-12,142,24]);assert(Number.isFinite(f.land.world[0][0].lat)&&Number.isFinite(f.land.sea[0][0].lng));
  assert.equal(A.frames.at(-1).land,f.land,'land is one stable object (the maps are filled once)');
  // Drag turns yaw, wheel/pinch zoom k (the study's values and clamps).
  const H=A.cv().handlers;
  H.pointerdown({pointerId:1,clientX:100,clientY:100});H.pointermove({pointerId:1,clientX:50,clientY:100});H.pointerup({pointerId:1});
  A.step();assert(Math.abs(A.frames.at(-1).yaw-.3)<1e-9,'drag left 50 px → yaw .3');
  H.pointerdown({pointerId:1,clientX:0,clientY:0});H.pointermove({pointerId:1,clientX:-1000,clientY:0});H.pointerup({pointerId:1});
  A.step();assert.equal(A.frames.at(-1).yaw,1.3,'yaw clamped');
  let prevented=0;H.wheel({deltaY:200,preventDefault(){prevented++;}});A.step();
  assert.equal(prevented,1);assert(Math.abs(A.frames.at(-1).k-Math.exp(.3))<1e-9);
  H.pointerdown({pointerId:1,clientX:0,clientY:0});H.pointerdown({pointerId:2,clientX:100,clientY:0});
  H.pointermove({pointerId:2,clientX:200,clientY:0});H.pointerup({pointerId:1});H.pointerup({pointerId:2});
  A.step();assert(Math.abs(A.frames.at(-1).k-Math.exp(.3)/2)<1e-9,'pinch apart zooms in (k down)');
  // Tap again → back to the top view.
  A.btn().onclick();assert.equal(A.chase(),false);assert.equal(A.cv().hidden,true);assert.equal(A.btn().textContent,'ตามหลัง');
  assert.deepEqual(A.step(),['globe']);
}

// 3b. The line over the map turns light where the map behind it is in the night, in both views, and never with ?gl=0.
{ const a=app({search:'?gl=1'}),plain=app({search:'?gl=0'});a.at(1);a.c.selected='a1';
  const neg=v=>({x:-v.x,y:-v.y,z:-v.z});
  /* the point of the globe behind the text, worked out the other way: rotate(v) must land on it */
  const y=(388-570-24)/2000,z=Math.sqrt(1-y*y),R=v=>{const x=v.x*Math.cos(1.7)-v.z*Math.sin(1.7),q=v.x*Math.sin(1.7)+v.z*Math.cos(1.7);return {x,y:v.y*Math.cos(.2)-q*Math.sin(.2),z:v.y*Math.sin(.2)+q*Math.cos(.2)};};
  let best=null;for(let la=-90;la<=90;la+=.5)for(let lo=80;lo<=115;lo+=.5){const v=a.run('toXYZ('+la+','+lo+')'),r=R(v),d=r.y*y+r.z*z;if(!best||d>best.d)best={d,v};}
  a.sun.v=best.v;a.step();assert(a.cls.has('gl')&&!a.cls.has('night-ground'),'day behind the text');
  a.sun.v=neg(best.v);a.step();assert(a.cls.has('night-ground'),'night behind the text');
  a.c.G.R=100;a.step();assert(!a.cls.has('night-ground'),'text beside a small globe lies on the sky');
  a.btn().onclick();a.sun.v=neg(a.run('toXYZ(13.1,100.1)'));a.step();assert(a.chase()&&a.cls.has('night-ground')&&a.cls.has('dark-sky'),'letter view: night where the letter is');
  a.sun.v=a.run('toXYZ(13.1,100.1)');a.step();assert(a.cls.has('night-ground')&&a.cls.has('dark-sky'),'storm by day: dark sky, light words');
  a.at(8);a.step();assert(a.chase()&&!a.cls.has('night-ground')&&!a.cls.has('dark-sky'),'past the storm: dark words again');
  a.at(1);a.btn().onclick();a.step();assert(!a.chase()&&!a.cls.has('dark-sky'),'the globe keeps its own header');
  plain.step();assert.equal(plain.cls.size,0,'no class with ?gl=0');
}

// 4. Held by a storm (parked) → #status says so in the app's own hold words; moving again gives the dock back.
{
  A.btn().onclick();A.at(6);A.step();
  assert.equal(A.frames.at(-1).scene.parked,true);
  assert.equal(A.nodes.get('#status').querySelector('i').textContent,A.run('holdWord(3)'));
  const r0=A.refresh;A.step();assert.equal(A.refresh,r0,'no rewrite while it stays parked');
  A.c.refreshDock();A.step();assert.equal(A.nodes.get('#status').querySelector('i').textContent,A.run('holdWord(3)'),'caption survives a dock refresh');
  const r1=A.refresh;A.at(8);A.step();assert.equal(A.frames.at(-1).scene.parked,false);assert.equal(A.refresh,r1+1,'dock restored once');
  assert.equal(A.nodes.get('#status').querySelector('i').textContent,'dock');
}

// 5. Another letter selected → back to the top view at once.
{
  assert.equal(A.chase(),true);A.c.selected='b2';assert.deepEqual(A.step(),['globe']);assert.equal(A.chase(),false);
  assert.equal(A.btn().hidden,false,'b2 travels too, so the button stays');
}

// 6. The letter arrives → top view; the arrival act then runs exactly as without GL.
{
  const B=app({search:'?gl=0'});
  for(const x of [A,B]){x.c.selected='a1';x.c.PREVIEW=null;}
  A.at(8);A.step();A.btn().onclick();assert.equal(A.chase(),true);
  const seq=x=>{const out=[];x.at(12.5);out.push(x.step());x.c.aPHASE='fall';out.push(x.step());out.push(x.step());x.c.aPHASE='off';out.push(x.step());return out;};
  const ga=seq(A),gb=seq(B);
  assert.deepEqual(ga,gb,'same frame dispatch as the app without GL');
  assert.deepEqual(ga,[['globe'],['arrival'],['arrival'],['globe']]);
  assert.equal(A.chase(),false);assert.equal(A.cv().hidden,true);assert.equal(A.btn().hidden,true,'arrived → no button');
}
// A hero act (release/arrival/lost) while chasing turns the chase view off.
{
  const a=app({search:'?gl=1'});a.c.selected='a1';a.at(1);a.step();a.btn().onclick();assert.equal(a.chase(),true);
  a.c.dPHASE='fly';assert.deepEqual(a.step(),['release']);assert.equal(a.chase(),false);assert.equal(a.cv().hidden,true);assert.equal(a.btn().hidden,true);
}

// 7. PREVIEW halfway → scene.prog follows letterState at the preview hour, not the real clock.
{
  const a=app({search:'?gl=1'});a.c.selected='a1';a.at(500);a.step();
  assert.equal(a.btn().hidden,true,'arrived in real time → no button');
  a.c.PREVIEW={id:'a1',h:8,play:false};a.step();assert.equal(a.btn().hidden,false,'previewing mid-journey → button');
  a.btn().onclick();a.step();
  const f=a.frames.at(-1),st=a.run('letterState(store.letters()[0],8*3600000)');
  assert(Math.abs(f.scene.prog-st.prog)<1e-9);assert(Math.abs(f.scene.prog-.6)<1e-9);assert.equal(f.sunMs,8*HOUR);
  a.c.PREVIEW.h=12;a.step();assert.equal(a.chase(),false,'preview reaches the end → top view');
}

// 8. Context lost (draw → false), draw throws, or .lost seen in top view → top view, button hidden, renderer disposed.
{
  const a=app({search:'?gl=1'});a.c.selected='a1';a.at(1);a.step();a.btn().onclick();a.step();
  a.R.drawFalse=true;assert.deepEqual(a.step(),['chase','globe'],'draw false → globe in the same frame');
  assert.equal(a.chase(),false);assert.equal(a.btn().hidden,true);assert.equal(a.cv().hidden,true);assert.equal(a.disposed,1);
  a.step();a.step();assert.equal(a.btn().hidden,true,'stays hidden');assert.equal(a.created,1,'no re-create loop');
}
{
  const a=app({search:'?gl=1'});a.c.selected='a1';a.at(1);a.step();a.btn().onclick();a.step();
  a.R.lost=true;assert.deepEqual(a.step(),['globe'],'context lost event → next frame is the globe');
  assert.equal(a.chase(),false);assert.equal(a.btn().hidden,true);assert.equal(a.disposed,1);
}
{
  const a=app({search:'?gl=1'});a.c.selected='a1';a.at(1);a.step();a.btn().onclick();a.step();
  a.R.throws=true;assert.deepEqual(a.step(),['globe']);assert.equal(a.chase(),false);assert.equal(a.btn().hidden,true);assert.equal(a.disposed,1);
}
{
  const a=app({search:'?gl=1'});a.c.selected='a1';a.at(1);a.step();assert.equal(a.btn().hidden,false);
  a.R.lost=true;a.step();assert.equal(a.btn().hidden,true);assert.equal(a.disposed,1);
}

// 8a. A lost context comes back by itself: after a rest, on a new canvas that still turns and zooms. A drawing fault does not.
{
  const a=app({search:'?gl=1'});a.c.selected='a1';a.at(1);a.step();a.btn().onclick();a.step();const old=a.cv();
  a.R.lost=true;a.step();a.step();assert.equal(a.btn().hidden,true);assert.equal(a.created,1);a.R.lost=false;
  a.at(1+2/3600);a.step();assert.equal(a.btn().hidden,false,'the button is back');assert.equal(a.created,2);assert.notEqual(a.cv(),old);assert(old.gone,'the dead canvas leaves the page');
  a.btn().onclick();assert.deepEqual(a.step(),['chase']);const H=a.cv().handlers;H.pointerdown({pointerId:1,clientX:100,clientY:100});H.pointermove({pointerId:1,clientX:50,clientY:100});a.step();assert(Math.abs(a.frames.at(-1).yaw-.3)<1e-9);
  const b=app({search:'?gl=1'});b.c.selected='a1';b.at(1);b.step();b.btn().onclick();b.R.throws=true;b.step();b.at(1.1);b.step();assert.equal(b.created,1);assert.equal(b.btn().hidden,true);
}

// 8b. safeBottom = top of #status, read once and again only when size, text or visibility changes (a layout read is dear).
{
  const a=app({search:'?gl=1'});a.c.selected='a1';a.at(1);a.c.refreshDock();a.step();a.step();
  for(let i=0;i<20;i++)a.step();assert(a.reads<=2,'top view reads layout only when the text changes');
  a.btn().onclick();a.step();assert.equal(a.frames.at(-1).safeBottom,570);
  const n=a.reads;for(let i=0;i<20;i++)a.step();assert.equal(a.reads,n,'no layout read per frame');
  a.top=500;a.step();assert.equal(a.frames.at(-1).safeBottom,570,'nothing changed → cached');
  a.c.H=664;a.step();assert.equal(a.frames.at(-1).safeBottom,500,'size change → read again');
  a.top=480;a.status.innerHTML='<b>longer</b><i>text on two lines</i>';a.step();assert.equal(a.frames.at(-1).safeBottom,480,'text change → read again');
  a.top=440;a.play.hidden=false;a.step();assert.equal(a.frames.at(-1).safeBottom,440,'the play bar pushes the text up → read again');
  a.status.hidden=true;a.step();assert.equal(a.frames.at(-1).safeBottom,undefined,'hidden text → no limit');
  a.status.hidden=false;a.step();assert.equal(a.frames.at(-1).safeBottom,440);
  const m=a.reads;a.btn().onclick();a.step();a.top=430;a.btn().onclick();a.step();assert(a.reads>m);assert.equal(a.frames.at(-1).safeBottom,430,'entering the view reads afresh');
}
{const a=app({search:'?gl=0'});a.c.selected='a1';a.at(1);a.step();a.step();assert.equal(a.reads,0,'without ?gl=1 nothing is read');}

// 9. Markup/CSS: the hidden canvas must really be hidden (an id rule with display would beat [hidden]).
assert(/#chasecv\[hidden\]\{display:none\}/.test(html));assert(/#btnView\[hidden\]\{display:none\}/.test(html));
assert(!/id="btnView"|id="chasecv"/.test(html),'no static markup: without ?gl=1 the DOM is unchanged');

// The three trials of a new letter (sk): scene and words agree. A letter without sk is drawn and worded as before.
{
  const lg=[[2,0,10,90,0,0,0,15,1],[2,0,10,90,10,3,0,15,82],[2,0,10,90,0,0,0,15,1],[2,0,10,90,5,5,0,20,95],[2,0,10,90,0,0,0,15,1],[1,2,4,90,0,0,0,6,45]];
  const mk=(id,o)=>({...letter(id),lg,th:13,...o}),see=(L,h)=>{const a=app({search:'?gl=1',extra:[L]});a.c.selected=L.id;a.at(h);a.step();a.btn().onclick();a.step();const q=a.nodes.get('#status').querySelector('i');return {tr:a.frames.at(-1).scene.tr,storm:a.frames.at(-1).scene.storm,word:q&&q.textContent,dark:(a.step(),a.cls.has('dark-sky'))};};
  const N=mk('n1',{sk:1}),wet=see(N,3.8),up=see(N,7.2),fog=see(N,12.2);
  assert(wet.tr.load>.5);assert.equal(wet.word,'เปียกจนหนัก บินต่ำลง');
  assert(up.tr.lift>.8);assert.equal(up.word,'ลอยอยู่เหนือเมฆ');assert.equal(up.dark,false,'clear sky above the cloud: dark words');
  assert(fog.tr.circle>.9);assert.equal(fog.storm,false);assert.equal(fog.word,'ถึงแล้ว แต่หมอกบังที่ลงอยู่');
  for(const h of [3.8,7.2]){const o=see(mk('o1',{}),h);assert.equal(o.tr,null);assert.equal(o.word,null,'no new words');}
  assert.equal(see(mk('o1',{}),7.2).dark,true,'an older letter flies under the storm as before');
}
// Replaying at another hour: the words take their colour from the hour on screen, not from the clock on the wall.
{
  const a=app({search:'?gl=1'});a.c.selected='b2';a.at(8);a.sun.v=a.run('toXYZ(13.5,100.5)');const day=a.sun.v;a.step();a.btn().onclick();a.step();assert(!a.cls.has('dark-sky'));
  a.c.sunAt=()=>({x:-day.x,y:-day.y,z:-day.z});a.c.PREVIEW={id:'b2',h:8,play:false};a.step();assert(a.cls.has('dark-sky'),'night on screen, day outside');
}
console.log('gl chase app ok');
