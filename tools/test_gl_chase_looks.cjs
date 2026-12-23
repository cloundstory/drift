'use strict';
// GL chase view: the five approved looks. No real GPU: see gl-chase-test-kit.cjs.
const fs=require('node:fs'),assert=require('node:assert/strict');
const GLC=require('./gl-chase.js');
const {chaseScene,PAPER_ALT_MAX}=require('./gl-chase-model.js');
const {fakeCanvas,fakeGL,nanCheck,gpu,gcRoute,limbY,limbAt,A,B,route,wind,coast,L,sceneOf,DAY,NIGHT,frameIn,clear,rain,storm,cloudy,ER,RAD,mulM,len,dot,unit,smooth}=require('./gl-chase-test-kit.cjs');
const html=fs.readFileSync('index.html','utf8');
// ---- the five approved looks (22 Dec): cloud bank, wind, land and sea, daylight, paper size.
function lookRun(scene,over={},n=1){
  const cap={u:{},clouds:[],seg:[],tex:0,paper:[]},set=(k,v)=>{cap.u[k]=v;};
  const gl=fakeGL({getUniformLocation:(p,k)=>k,uniform1i:set,uniform1f:set,uniform2f:(k,x,y)=>set(k,[x,y]),uniform4f:(k,...v)=>set(k,v),uniform3fv:(k,v)=>set(k,[...v]),uniformMatrix3fv:(k,t,v)=>set(k,[...v]),
    texImage2D:(...a)=>{if(a.length===6)cap.tex++;},
    bufferData:(t,a)=>{if(a&&a.buffer&&a.buffer.byteLength===11*80*4&&a.length){cap.clouds=[];for(let o=0;o<a.length;o+=11)cap.clouds.push(Array.from(a.slice(o,o+11)));}},
    drawArraysInstanced:(m,a,b,c)=>{if(cap.u.uMode===5)cap.seg.push({n:c,a:cap.u.uFade});},
    drawElements:()=>{cap.paper.push({...cap.u});}},false);
  const R=GLC.create(fakeCanvas(()=>gl));
  for(let i=0;i<n;i++){cap.seg=[];cap.paper=[];cap.skyH=null;assert.equal(R.draw(frameIn(scene,{dpr:2,now:DAY+i*16.7,...over,...(over.now?{now:over.now+i*16.7}:{})})),true);}
  cap.all=R.clouds();R.dispose();return cap;
}
const bankOf=c=>c.clouds.filter(a=>a[5]>=10&&a[7]<4);
{
  // 1 bank: clouds stand on the horizon by weather code: few on a clear day, masses on code 2, closed on code 3. Never crowds out the 80 slots.
  const mean=code=>{let s=0;for(let i=1;i<=20;i++)for(const [W,H] of [[390,747],[1280,800]]){const c=lookRun(sceneOf(code===3?5:code===2?3:4,.4),{seed:'bank-'+i,W,H});assert(c.clouds.length<80,'cloud slots left: '+c.clouds.length);s+=bankOf(c).length;
    for(const a of bankOf(c)){const E=c.u.uE,M=c.u.uM,q=mulM(M,[0,1,2].map(j=>a[j]-E[j])),y=H/2-q[1]*c.u.uF/-q[2]+a[3]*a[9]*.4*c.u.uF/-q[2],x=W/2+q[0]*c.u.uF/-q[2];if(x<0||x>W)continue;const hy=limbAt(c.u,W,H,x);assert(y>hy-.02*H&&y<hy+.13*H,'foot of a bank cloud at the horizon: '+y.toFixed(0)+' vs '+hy.toFixed(0));}}return s/40;};
  const m1=mean(1),m2=mean(2),m3=mean(3);assert(m1<m2*.5&&m2<m3&&m3>8,`bank grows with the sky: ${m1} ${m2} ${m3}`);
  const a=lookRun(cloudyScene(),{seed:'x'}),b=lookRun(cloudyScene(),{seed:'x'});assert.deepEqual(a.clouds,b.clouds,'same seed, same bank');
}
function cloudyScene(){return sceneOf(3,.4);}
{
  // 2 wind: air lines follow the wind; none in still air; quieter when it rains.
  const dry=lookRun(cloudyScene(),{},120),still=lookRun(cloudyScene(),{wind:()=>({e:0,n:0})},120),wet=lookRun(sceneOf(1,.4),{},120);
  const n=c=>Math.max(0,...c.seg.map(s=>s.n)),al=c=>Math.max(0,...c.seg.map(s=>s.a));
  assert(n(dry)>200,'wind lines drawn: '+n(dry));assert.equal(n(still),0,'still air has no lines');assert(n(wet)>0&&al(wet)<al(dry)*.7,`quieter in rain: ${al(wet)} vs ${al(dry)}`);
}
{
  // 3 land and sea come from the coast lines themselves, so colour and line agree all over the world.
  const src=n=>html.match(new RegExp('const '+n+"='([^']+)'"))[1],B='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',v=(r,i)=>B.indexOf(r[i])*64+B.indexOf(r[i+1]);
  const dec=(raw,f)=>raw.split('|').map(r=>{const o=[];for(let i=0;i<r.length;i+=4)o.push(f(v(r,i),v(r,i+2)));return o;});
  const box=[92,-12,142,24],world=dec(src('COAST_RAW'),(x,y)=>({lng:x*.25-180,lat:y*.25-90})),sea=dec(src('COAST_SEA_RAW'),(x,y)=>({lng:92+x*50/4095,lat:-12+y*36/4095}));
  const inside=(rings,lat,lng)=>{let k=false;for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++){const [x1,y1]=r[i],[x2,y2]=r[j];if((y1>lat)!==(y2>lat)&&lng<(x2-x1)*(lat-y1)/(y2-y1)+x1)k=!k;}return k;};
  const fine=GLC.landRings(sea,box),all=GLC.landRings(world,null);
  for(const [n,lat,lng,want] of [['Bangkok',13.9,100.5,1],['Gulf of Thailand',10,101.2,0],['Chiang Mai',18.79,98.98,1],['Andaman Sea',9,96.5,0],['Taiwan',23.7,121,1],['Taiwan south',22.4,120.75,1],['Luzon',16.5,121.2,1],['New Guinea west',-4,138,1],['Borneo',1,114,1],['South China Sea',14,114,0],['Hanoi',21,105.8,1],['Philippine Sea',18,132,0]])assert.equal(inside(fine,lat,lng),!!want,'fine map: '+n);
  for(const [n,lat,lng,want] of [['Moscow',55.7,37.6,1],['Delhi',28.6,77.2,1],['Atlantic',30,-40,0],['Pacific',20,-160,0],['Kansas',38.5,-98,1],['Brazil',-10,-52,1],['Indian Ocean',-20,80,0],['Alice Springs',-23.7,133.9,1],['Siberia',65,120,1],['Chukotka west of the line',67,178,1],['Chukotka east of it',66.5,-173,1],['Bering Sea',58,-178,0],['Antarctica',-85,10,1],['Antarctica',-80,-120,1],['Southern Ocean',-60,150,0],['Arctic',86,-40,0],['Greenland',72,-40,1],['Alaska',65,-150,1],['Sahara',23,10,1],['Tokyo Bay side',36.5,139,1]])assert.equal(inside(all,lat,lng),!!want,'world map: '+n);
  // built once, and only where a canvas exists
  // At night land and sea stay apart, land the lighter one as by day; fully lit ground is untouched.
  {const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'gl-chase.js'),'utf8'),v=n=>{const m=src.match(new RegExp(n+'=vec3\\(([\\d.,]+)\\)'));assert(m,n);return m[1].split(',').map(Number);};
   const Y=c=>.3*c[0]+.59*c[1]+.11*c[2],s=v('nSea'),l=v('nLand');assert(Y(l)>Y(s)*1.5,'night land lighter than night sea');assert(s[2]>s[0]*2&&l[2]<l[0]*1.2,'sea cool, land neutral');
   assert(src.includes('nw=1.-dy'),'the night colours fade out with daylight');}
  const land={world,sea,box};
  let c=lookRun(cloudyScene(),{land},3);assert(!c.u.uGr,'no document: plain ground, no error');
  let made=0;global.document={createElement:()=>{made++;return {width:0,height:0,getContext:()=>new Proxy({},{get:()=>()=>{},set:()=>true})};}};
  try{c=lookRun(cloudyScene(),{land},3);assert.equal(c.u.uGr,1);assert.equal(made,2);assert.equal(c.tex,2,'two maps, uploaded once');
    c=lookRun(cloudyScene(),{},3);assert(!c.u.uGr,'no land data: plain ground');}finally{delete global.document;}
}
{
  // 5 paper is drawn 28% larger
  const c=lookRun(cloudyScene(),{});assert(Math.abs(c.paper.at(-1).uSize[1]-390*.19*1.28)<.5,'paper size '+c.paper.at(-1).uSize);
}
// ---- final review
// bakes per frame: [area in device pixels], for a run of frames
// frame time answers to the width the renderer chose
function loop(n,ms){return bakeRun(n,{adapt:true},undefined,i=>({step:ms(i?bakeRun.last:780)}));}
function bakeRun(n,over,at=()=>cloudyScene(),vary=()=>({})){
  let live=0;const size=new Map();let bound=null;
  const cap={u:{},frames:[]},set=(k,v)=>{cap.u[k]=v;};let now=null;const cv=fakeCanvas(()=>gl);
  const gl=fakeGL({getUniformLocation:(p,k)=>k,uniform1i:set,uniform1f:set,bindTexture:(t,x)=>{bound=x;},deleteTexture:x=>{live-=size.get(x)||0;size.delete(x);},
    texImage2D:(...a)=>{if(a.length===9&&a[8]===null){live+=a[3]*a[4]*4-(size.get(bound)||0);size.set(bound,a[3]*a[4]*4);}if(a.length===6)now.maps++;else if(a.length===9&&a[8]===null)now.px.push(a[3]*a[4]);},
    drawArraysInstanced:(m,a,b,c)=>{if(cap.u.uMode===5)now.seg.push([cap.u.uFade,cap.u.uT,c]);cap.u.uMode=-1;}},false);
  const R=GLC.create(cv);
  let t=DAY;for(let i=0;i<n;i++){now={px:[],seg:[],maps:0};const v=vary(i);t+=v.step||over.step||16.7;assert.equal(R.draw(frameIn(at(i),{dpr:2,...over,...v,now:t})),true);now.w=bakeRun.last=cv.width;now.mb=live/1048576;cap.frames.push(now);}
  R.dispose();return cap.frames;
}
{
  // Clouds are baked a screenful at a time, on opening and when a leg brings other weather, and never when off screen.
  const screen=390*844*4,fr=bakeRun(160,{},i=>i<80?cloudyScene():sceneOf(5,.4)),area=f=>f.px.reduce((a,x)=>a+x,0)/2;
  fr.forEach((f,i)=>assert(area(f)<=screen||f.px.length===2,`frame ${i} bakes ${(area(f)/screen).toFixed(1)} screens`));
  assert(fr.slice(0,80).some(f=>f.px.length)&&fr.slice(80).some(f=>f.px.length),'both skies are baked');assert(fr.slice(60,80).every(f=>!f.px.length),'and settle');
  const wide=bakeRun(120,{W:1280,H:800}).reduce((a,f)=>a+area(f),0)/(1280*800*4);assert(wide<6,'only clouds on screen: '+wide.toFixed(1)+' screens');
}
{
  // Journey replay moves a 40th of the way each second: a new set of wind lines waits for the last to finish fading in.
  const fr=bakeRun(1200,{},i=>sceneOf(3,.1+i*16.7/40000)).map(f=>f.seg);let swaps=0;
  for(let i=1;i<fr.length;i++){const a=fr[i-1].at(-1),b=fr[i].at(-1);if(a&&b&&b[0]<a[0]-.05){swaps++;assert(a[0]>.499,'wind set cut short at '+a[0].toFixed(2));}}
  assert(swaps>=3,'wind follows the letter: '+swaps);
  const still=bakeRun(200,{reduced:true}).flatMap(f=>f.seg.map(s=>s[1]));assert(still.length>20&&still.every(t=>t===still[0]),'reduced motion: wind lines stand still');
}
{
  // A live letter hardly moves for minutes: a cloud in front of it is there or gone, never left half faded.
  let hidden=0;for(let s=1;s<=12;s++){const u=[],gl=fakeGL({getUniformLocation:(p,k)=>k,uniform1f:(k,v)=>{if(k==='uIn')u.push(v);}},false),R=GLC.create(fakeCanvas(()=>gl));let near=0;
    for(let i=0;i<300;i++){u.length=0;R.draw(frameIn(cloudyScene(),{dpr:2,seed:'n'+s,k:s%2?1:2,now:DAY+i*16.7}));}
    near=R.clouds().filter(c=>c.hid).length;hidden+=near;assert(u.length>3&&u.every(a=>a===1),'half faded: '+u.filter(a=>a!==1).map(a=>a.toFixed(2)));R.dispose();}
  assert(hidden>0,'some cloud was in the way');
}
{
  // Frame rate capped at 30 from outside (iPhone low power mode): fewer pixels change nothing, so the sharp picture comes back and stays.
  const cap30=bakeRun(1500,{step:33.3,adapt:true}).map(f=>f.w);assert(cap30.some(w=>w<780),'it tries');assert(cap30.slice(900).every(w=>w===780),'and gives the pixels back: '+cap30.at(-1));
  // A phone that is really slow: less work, more frames. It keeps what helped; the wind lines thin out too, without waiting for the letter to move.
  const slow=loop(1500,w=>w>=780?40:w>=680?32:20);assert(slow.slice(600).every(f=>f.w<780&&f.w>=580),'settles where it runs well');
  const crawl=loop(1500,w=>w>=580?60:50),lines=f=>Math.max(0,...f.seg.map(x=>x[2]));assert(crawl.at(-1).w<500,'a little better is still better');
  assert(lines(crawl.at(-1))<lines(crawl[60])*.8,`fewer wind lines: ${lines(crawl.at(-1))} of ${lines(crawl[60])}`);
  // Slow for a while (a hot phone), then well again: the picture comes back.
  const heal=bakeRun(3600,{adapt:true},undefined,i=>({step:i<400?30:15})).map(f=>f.w);assert(Math.min(...heal)<780);assert.equal(heal.at(-1),780);
}
{
  // Bakes out of view are let go: turning and zooming for 40 s does not pile them up.
  const mb=bakeRun(2400,{},()=>sceneOf(5,.4),i=>({yaw:1.3*Math.sin(i/90),k:1.3+.8*Math.sin(i/140)})).map(f=>f.mb);assert(Math.max(...mb)<130,'peak '+Math.max(...mb).toFixed(0)+' MB');assert(mb.at(-1)>0);
}
{
  // More clouds than slots (a very wide window): the near ones stay, far horizon ones give way.
  let full=0;
  for(let i=1;i<=6;i++){const c=lookRun(sceneOf(5,.4),{seed:'w'+i,W:5120,H:900}),kept=new Set(c.clouds.map(a=>a[4].toFixed(3))),all=c.all.filter(x=>!x.giant&&x.d>0).sort((p,q)=>p.d-q.d);
    if(c.clouds.length===80)full++;all.slice(0,10).forEach((x,k)=>assert(kept.has(Math.fround(x.seed).toFixed(3)),`cloud ${k} from the camera is drawn`));}
  assert(full>0,'the case is reached');
}
{
  // A phone that cannot keep up gets fewer pixels, then gets them back; only when the app asks for it.
  const slow=bakeRun(400,{step:33,adapt:true}),fixed=bakeRun(400,{step:33});assert.equal(slow[0].w,780);assert(slow.at(-1).w<=390*1.25+1,'slow: '+slow.at(-1).w);assert.equal(fixed.at(-1).w,780);
  assert.equal(bakeRun(400,{adapt:true}).at(-1).w,780,'fast enough: full resolution');
}
{
  global.document={createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:()=>()=>{},set:()=>true})})};
  try{const dec=[[{lat:0,lng:95},{lat:5,lng:95},{lat:5,lng:100},{lat:0,lng:95}]],fr=bakeRun(5,{land:{world:dec,sea:dec,box:[92,-12,142,24]}});
    assert.equal(fr[0].maps,2);assert.equal(fr[0].px.length,0,'maps and bakes never share a frame');assert(fr[1].px.length>0);
    bakeRun(3,{land:{}});   // odd land data: plain ground, the view stays
  }finally{delete global.document;}
}
assert(!/LOOK\b/.test(fs.readFileSync('tools/gl-chase.js','utf8')),'no lab switches in the app');
console.log('gl chase looks ok');
