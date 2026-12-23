'use strict';
// GL chase view: storm giants on the horizon. No real GPU: see gl-chase-test-kit.cjs.
const fs=require('node:fs'),assert=require('node:assert/strict');
const GLC=require('./gl-chase.js');
const {chaseScene,PAPER_ALT_MAX}=require('./gl-chase-model.js');
const {parts,fakeCanvas,fakeGL,nanCheck,gpu,gcRoute,limbY,limbAt,A,B,route,wind,coast,L,sceneOf,DAY,NIGHT,frameIn,clear,rain,storm,cloudy,ER,RAD,mulM,len,dot,unit,smooth}=require('./gl-chase-test-kit.cjs');
// ---- task 6 fix F1: a storm sky always shows a giant at the horizon (spec §6, codes 95-99).
const SHAPE={1:[1.6,1.72,.9],2:[1.5,1.54,1.2],3:[1.42,1.51,.84],4:[1.23,1.37,.8],5:[1.39,1.46,.95]};
// One giant as the player sees it. gap: foot above (+) or below (-) the horizon, in H.
function seen(g,cap,W,H){
  const E=cap.u.uE,q=mulM(cap.u.uM,g.P.map((x,i)=>x-E[i])),F=cap.u.uF,x=W/2+q[0]*F/-q[2],y=H/2-q[1]*F/-q[2],rp=g.r*F/-q[2],[lo,hi,hw]=SHAPE[g.gv],foot=y+.42*g.ay*rp;
  return {seed:g.seed,gv:g.gv,x,y,rp,foot,front:q[2]<0,gap:(limbAt(cap.u,W,H,x)-foot)/H,top:(foot-hi*g.ay*rp)/H,body:[lo*g.ay*rp/H,hi*g.ay*rp/H],hw:hw*g.ax*rp,on:q[2]<0&&x>=0&&x<=W,dist:len(g.P.map((x,i)=>x-E[i])),alpha:g.dens};
}
const SCREENS=[[390,664],[390,747],[390,844],[1280,800]],PROGS=[.05,.2,.4,.6,.8,.95];
const ROUTES={'60 km':gcRoute([13.69,101.07],[13.75,100.52]),'580 km':gcRoute([13.69,101.07],[18.79,98.98]),'9500 km':gcRoute([13.75,100.5],[51.5,-.13]),'1500 km bent':(()=>{const g=gcRoute([13.75,100.5],[1.35,103.8]);return {km:g.km,posAt:p=>{const q=g.posAt(p);return {lat:q.lat,lng:q.lng+1.2*Math.sin(p*Math.PI)};}};})()};
const stormAt=(prog,legIdx=2)=>chaseScene(L,{legIdx,prog,parked:false},{wet:0,crease:0});
L.lg.push([0,0,10,200,6,5,1,0,99]);
parts(__filename,[...Object.keys(ROUTES),'rest'],part=>{
if(part!=='rest'){
// A far mountain of cloud in every view: foot at the horizon, whole silhouette on screen, one centre on screen at least.
{
  const bad={},shapes=new Set(),counts=new Set();let cases=0;const fail=(why,at)=>{(bad[why]=bad[why]||[]).push(at);};
  const VIEWS=[[1,0],[1,-1.3],[1,-.6],[1,.6],[1,1.3],[.5,0],[2.2,0]];
  const name=part,r=ROUTES[part];for(const [W,H] of SCREENS)for(let s=1;s<=20;s++)for(const prog of PROGS)for(const [k,yaw] of VIEWS){
    if((s+PROGS.indexOf(prog))%(k!==1?10:yaw?4:1))continue; // turned views: a quarter of the matrix, zoomed views (many frames each): a tenth
    const {gl,cap}=gpu(),R=GLC.create(fakeCanvas(()=>gl)),f=frameIn(stormAt(prog,s%4?2:6),{route:r,W,H,dpr:2,k,yaw,seed:'storm-'+s,safeBottom:s%2?undefined:H*.76}),at=`${name} ${W}x${H} seed ${s} prog ${prog} k ${k} yaw ${yaw}`;
    for(let i=0;i<(k===1?1:40);i++)assert.equal(R.draw({...f,now:DAY+i*50}),true);cases++;
    counts.add(R.clouds().filter(c=>c.giant).length);
    const v=cap.giants.map(g=>seen(g,cap,W,H));cap.giants.forEach(g=>shapes.add(g.gv));
    if(!v.some(x=>x.on))fail('none on screen',at);
    for(const x of v){
      if(!x.front||x.x+x.hw*2<0||x.x-x.hw*2>W)fail('off-screen giant drawn',at);
      if(!x.on)continue;
      if(x.alpha<.9)fail('faded',at);
      if(x.gap>.012||x.gap<-.03)fail('foot off the horizon',at+' gap '+x.gap.toFixed(3));
      if(k!==1)continue;
      if(x.top<-.035)fail('top cut off',at+' gv '+x.gv+' top '+x.top.toFixed(3));
      if(x.body[0]<.165||x.body[1]>.27)fail('body height',at+' gv '+x.gv+' '+x.body.map(b=>b.toFixed(3)));
    }
    v.sort((a,b)=>a.x-b.x);for(let i=1;i<v.length;i++){const a=v[i-1],b=v[i],o=a.x+a.hw-(b.x-b.hw);if(o>(k>1?.45:.35)*2*Math.min(a.hw,b.hw)) /* pinched all the way in, neighbours may stand a little closer */fail('heavy overlap',at);}
    R.dispose();
  }
  assert.equal(Object.keys(bad).length,0,cases+' storm views: '+Object.entries(bad).map(([w,l])=>w+' '+l.length+', e.g. '+l[0]).join(' | '));
  assert.equal(shapes.size,5,'all five giant shapes turn up');
  assert.equal(counts.size,2,'code 99 has a denser ring than 95');
}
return;}
// The shader's cull (v.E > v.v) and distance fade are for points near the ground; a giant stands on the limb itself.
assert(/bool big=aT\.x>3\.5;[^\n]*if\(!big&&dot\(aP,uE\)<dot\(aP,aP\)-\.0015\)/.test(fs.readFileSync('tools/gl-chase.js','utf8')),'giants skip the ground-point horizon cull');
// The ring over a whole long journey: constant size (so no new bakes), slow slide, in and out only at the screen edge, behind the letter.
for(const [W,H] of [[390,747],[1280,800]]){
  const {gl,cap}=gpu(),R=GLC.create(fakeCanvas(()=>gl)),r=ROUTES['9500 km'],size=new Map();let prev=null;
  for(let i=0;i<=800;i++){const prog=i/800,p=r.posAt(prog),l=unit(p.lat,p.lng);
    R.draw(frameIn(stormAt(prog),{route:r,W,H,dpr:2,seed:'storm-7',now:DAY+i*50}));
    const by=new Map(cap.giants.map(g=>[g.seed,seen(g,cap,W,H)])),letD=len(l.map((x,j)=>x-cap.u.uE[j]));
    for(const [id,x] of by){if(!size.has(id))size.set(id,x.rp);assert(Math.abs(x.rp/size.get(id)-1)<.002,'giant size is constant');assert(x.dist>letD*1.5,'far behind the letter');
      if(prev&&prev.has(id))assert(Math.abs(prev.get(id).x-x.x)<12,'giant jumps at prog '+prog);else if(prev)assert(!x.on,'giant pops in at prog '+prog);}
    if(prev)for(const [id,x] of prev)if(!by.has(id))assert(!x.on,'giant pops out at prog '+prog);
    prev=by;}
  R.dispose();
}
// Fixed in compass bearing: turning the view slides the giants, it does not carry them along.
{
  const at=yaw=>{const {gl,cap}=gpu(),R=GLC.create(fakeCanvas(()=>gl));R.draw(frameIn(stormAt(.4),{W:1280,H:800,yaw,seed:'storm-3'}));const m=new Map(cap.giants.map(g=>[g.seed,seen(g,cap,1280,800).x]));R.dispose();return m;};
  const a=at(0),b=at(.2),both=[...a.keys()].filter(k=>b.has(k));assert(both.length>=1);for(const k of both)assert(b.get(k)<a.get(k)-100,'yaw right slides giants left');
}
// Lightning: a giant in view flashes, its bolt runs inside the body down to the horizon; the rain shaft is there too.
{
  let bolts=0,flash=0,shaft=0;
  for(let s=1;s<=6;s++){const {gl,cap}=gpu(),R=GLC.create(fakeCanvas(()=>gl)),W=390,H=747;
    for(let i=0;i<600;i++){cap.lines=[];cap.u.uCol=null;R.draw(frameIn(stormAt(.4),{W,H,dpr:2,seed:'bolt-'+s,now:DAY+i*33}));
      if(R.clouds().some(c=>c.giant&&c.vis))flash++;
      const v=cap.giants.map(g=>seen(g,cap,W,H)).filter(x=>x.on);
      if(i%50===0&&cap.lines[0]){const a=cap.lines[0];for(let o=0;o<a.length;o+=6)if(v.some(x=>Math.abs(a[o]-x.x)<x.hw&&Math.abs(a[o+3]-x.foot)<.06*H&&Math.hypot(a[o+2]-a[o],a[o+3]-a[o+1])<17&&a[o+5]>.84&&a[o+5]<.86))shaft++;}
      if(cap.lines.length>1){bolts++;const a=cap.lines[1];let lo=-1e9,hi=1e9;for(let o=0;o<a.length;o+=6){lo=Math.max(lo,a[o+3]);hi=Math.min(hi,a[o+1]);}
        assert(v.some(x=>Math.abs(lo-x.foot)<.03*H&&hi>x.top*H),'bolt ends at the horizon, '+lo.toFixed(0));}}
    R.dispose();}
  assert(flash>3000,'a giant in view can flash ('+flash+'/3600)');assert(bolts>0,'bolts are drawn');assert(shaft>0,'rain shaft under the giant');
}
// Lifted above the storm: the lightning is in the cloud below. Never from under the cloud, never in a clear sky, never a strobe.
{
  const run=(scene,over={})=>{const {gl,cap}=gpu(),R=GLC.create(fakeCanvas(()=>gl)),on=[];let max=0,was=0,veins=0;
    for(let i=0;i<900;i++){cap.lines=[];cap.u.uStk=[0,0,0,0];R.draw(frameIn(scene,{W:390,H:747,dpr:2,seed:'above',now:DAY+i*33,...over}));
      const z=cap.u.uStk[2];assert(cap.u.uStk.every(Number.isFinite));if(z>max)max=z;if(z>.3&&was<=.02)on.push(i*.033);if(z>.3&&cap.lines.some(a=>a.length>=6*40))veins++;was=z;}
    R.dispose();return {on,max,veins};};
  const lifted=s=>({...s,tr:{lift:1}}),a=run(lifted(stormAt(.4)));
  assert(a.on.length>=4,'strikes below in 30 s: '+a.on.length);assert(a.max>.85);assert(a.veins>0,'branches are drawn');
  for(let i=1;i<a.on.length;i++)assert(a.on[i]-a.on[i-1]>=1.4,'strikes keep their distance');
  assert.equal(run(stormAt(.4)).max,0,'under the cloud: none');
  assert.equal(run(lifted(clear)).max,0,'clear sky: none');
  assert(run(lifted(stormAt(.4)),{reduced:true}).max<=.5,'reduced motion: one soft glow');
}
},'gl chase giants ok');
