'use strict';
// node tools/test_sky_trials.cjs : the rules of the three trials, worked out from the weather already in a letter's legs.
const assert=require('node:assert/strict'),T=require('./sky-trials.js');
const leg=(h,mm,wc,o={})=>[h,o.hold||0,o.wind||8,200,mm,0,0,12,wc],day=()=>.7,night=()=>-.7;
const fly=(lg,o={})=>({s:0,ct:0,lg,th:lg.reduce((a,l)=>a+l[0]+l[1],0),...o}),at=(L,h,sun=day)=>T.scene(L,h,sun);

// wet and heavy, dry and light
{ const L=fly([leg(1,0,1),leg(1,8,82),leg(1,8,82),leg(1,0,0),leg(1,0,0),leg(1,0,0)]);
  assert.equal(at(L,.5).load,0,'dry before the rain');
  const a=at(L,1.5).load,b=at(L,3).load;assert(a>.2&&b>a&&b>.7&&b<=1,'heavier the longer it rains: '+a+' '+b);
  const c=at(L,4).load,d=at(L,6).load;assert(c<b&&d<c&&d<.12,'the sun dries it: '+c+' '+d);assert.equal(at(L,3.5).drying,true);assert.equal(at(L,2.5).drying,false);
  assert(at(L,4,night).load>c,'slower at night');
  assert.equal(at({...L,ct:1},3).load,0,'a coated letter stays dry');
  assert(at(fly([leg(1,8,75),leg(1,8,75)]),2).load<at(fly([leg(1,8,82),leg(1,8,82)]),2).load,'snow wets less than rain');
  assert(at(fly([leg(3,.2,51)]),3).load<.12,'a drizzle is hardly felt');
  const s=T.slowed(L,day),sum=x=>x.reduce((n,l)=>n+l[0],0);assert(sum(s)>sum(L.lg)&&sum(s)<sum(L.lg)*1.25,'heavy is slower, never by more than a quarter');
  assert.equal(L.lg[2][0],1,'the letter that was sent is not touched');assert.deepEqual(T.slowed({...L,ct:1},day).map(l=>l[0]),L.lg.map(l=>l[0]));
  for(let h=0;h<6;h+=.05)assert(Math.abs(at(L,h+.05).load-at(L,h).load)<.09,'no jumps'); }

// fog over the place it is going to
{ const L=fly([leg(1,0,3),leg(1,0,45,{hold:1.5})]);
  assert.equal(at(L,.5).fog,0);assert.equal(at(L,.5).circle,0);assert.equal(at(L,1.9).fog,1);assert.equal(at(L,1.6).circle,0,'still on its way');
  assert.equal(at(L,2.6).circle,1,'there, and cannot see the ground');assert(at(L,3.45).fog<.5,'it thins before the letter goes down');
  assert.equal(T.fogHold([45,48,3,3]),2);assert.equal(T.fogHold([3,45]),0);assert.equal(T.fogHold([45,45,45,45,45,45]),3,'three hours at most');assert.equal(T.fogHold([]),0); }

// up inside the thundercloud
{ const L=fly([leg(1,0,3),leg(1,8,95),leg(1,8,99),leg(1,0,3)]);
  assert.equal(at(L,.9).lift,0);let top=0,prev=0;for(let h=1;h<=3;h+=.02){const x=at(L,h);top=Math.max(top,x.lift);assert(Math.abs(x.lift-prev)<.1);prev=x.lift;}
  assert.equal(top,1,'over the top once');assert(at(L,2).lift>.9,'two stormy legs are one cloud, not two');assert(at(L,1.4).up>.3&&at(L,2).up<.05,'the air rises only on the way up');assert(at(L,3.2).lift===0); }

// broken or old letters
for(const L of [{},{lg:[]},{s:0,lg:[[1,0,3,3,undefined,0,0]]},{s:0,lg:[[NaN,0,0,0,0]]}]){const x=at(L,1);for(const k of ['load','fog','circle','lift','up'])assert(x[k]>=0&&x[k]<=1,k);}
assert.equal(T.scene(fly([leg(1,8,82)]),0,day).load,0);
assert.deepEqual(at(fly([leg(2,5,63),leg(2,0,1)]),3),at(fly([leg(2,5,63),leg(2,0,1)]),3),'same letter, same sky, for sender and receiver');


// a held last leg is a wait for fog only when no gust holds it, and a cyclone keeps its own circling
{ const g=fly([leg(1,0,3),leg(1,0,45,{hold:1.5})]);g.lg[1][6]=1;assert.equal(at(g,2.4).circle,0,'held by a gust, not by fog');
  const c=fly([leg(1,0,3),leg(2,8,95,{hold:2}),leg(1,0,3)]);assert(at(c,2.6).lift>.5);c.lg[1][6]=3;for(let h=0;h<6;h+=.1)assert.equal(at(c,h).lift,0,'a cyclone is not an updraft'); }

/* ---------- in the app: a new letter gets the trials when it is released, an old one keeps what its link says ---------- */
const vm=require('node:vm'),{sandbox:s,html}=require('./audit_phase0.cjs');
assert(html.includes('/* BEGIN SKY_TRIALS */'),'rules embedded in the app');
s.DriftSkyTrials=T;
if(vm.runInContext('typeof sunAt',s)==='undefined')vm.runInContext(html.slice(html.indexOf('function sunAt(ms){'),html.indexOf('let SUN_MS=null;')),s);
const app=vm.runInContext(`(()=>{
  const A={lat:13.69,lng:101.07},B={lat:18.79,lng:98.98},pts=wfPoints(A,B),dist=gcDist(A,B),n=pts.length;
  const time=Array.from({length:96},(_,i)=>new Date(Math.floor(Date.now()/36e5)*36e5+i*36e5).toISOString().slice(0,16));
  const wx=(at)=>pts.map((p,i)=>({hourly:Object.fromEntries([['time',time],['wind_speed_10m',0],['wind_direction_10m',1],['precipitation',2],['wind_gusts_10m',3],['weather_code',4],['pressure_msl',5]].map(([k,q])=>[k,k==='time'?q:time.map((_,h)=>at(i,h)[q])]))}));
  const clear=[8,200,0,12,1,1013],rain=[10,200,8,18,82,1013],fog=[4,200,0,6,45,1013],gust=[30,200,0,70,45,1013],storm=[50,100,4,140,95,980];
  const pair=(at,ct,id='sky')=>{const w=wx(at),a=simulate(pts,w,dist,ct,id),b=simulateSky(pts,w,dist,ct,id,Date.now()),c=simulateSky(pts,w,dist,ct,id,Date.now());return {a,b,same:JSON.stringify(b)===JSON.stringify(c)};};
  const rec=(sim,ct)=>({id:'x',f:{n:'a',la:A.lat,lo:A.lng,p:'p'},t:{n:'b',la:B.lat,lo:B.lng,p:'q'},s:Date.now(),th:sim.total,ct,lg:sim.legs,lo:sim.lost,wf:sim.wf,bd:'t',...(sim.sk?{sk:sim.sk}:{})});
  const last=i=>i===n-1;
  const lost=[];for(let i=0;i<40;i++){const p=pair(()=>storm,0,'l'+i);if(p.b.lost>=0)lost.push(p);}
  return {clear:pair(()=>clear,0),rain:pair(()=>rain,0),coat:pair(()=>rain,1),fog:pair(i=>last(i)?fog:clear,0),fogCoat:pair(i=>last(i)?fog:clear,2),gust:pair(()=>gust,0),wetFog:pair(i=>last(i)?fog:rain,0),lost,rec,
    clean:(sim,ct)=>sanitizeRec(JSON.parse(JSON.stringify(rec(sim,ct)))),state:(r,h)=>letterState(r,r.s+h*36e5),word:holdWord,wait:fogWait,junk:v=>sanitizeRec({...rec(pair(()=>clear,0).a,0),sk:v}).sk};
})()`,s);
const plain=x=>JSON.parse(JSON.stringify(x)),sum=x=>Math.round(x.legs.reduce((n,l)=>n+l[0]+l[1],0)*100)/100;
for(const k of ['clear','rain','coat','fog','fogCoat','gust','wetFog']){const {a,b,same}=app[k];assert(same,k);assert.equal(b.sk,1);assert.equal(a.sk,undefined);assert.equal(b.total,sum(b),k+': total is the sum of the legs');
  const got=app.clean(b,0);assert(got,k+': the receiver accepts it');assert.deepEqual(plain(got.lg),plain(b.legs),k+': the receiver flies the same legs');assert.equal(got.sk,1);}
assert.deepEqual(plain(app.clear.b.legs),plain(app.clear.a.legs),'a clear sky changes nothing');
assert(app.rain.b.total>app.rain.a.total*1.03&&app.rain.b.total<=app.rain.a.total*1.26,'rain slows it');
assert.deepEqual(plain(app.coat.b.legs),plain(app.coat.a.legs),'a coated letter does not soak');
for(const k of ['fog','fogCoat']){const l=app[k].b.legs.at(-1);assert.equal(l[1],3);assert.equal(l[8],45);assert.equal(app[k].b.fog,3);assert.equal(app[k].b.total,Math.round((app[k].a.total+3)*100)/100);}
assert.equal(app.gust.b.fog,0,'a gust holds it already');assert.equal(app.wetFog.b.fog,0,'rain on the last leg stays rain');
assert(app.lost.length>0);for(const {b} of app.lost)assert.equal(b.fog,0,'a lost letter never waits to land');
{ const r=app.clean(app.fog.b,0),st=app.state(r,r.th-1);assert(st.parked&&!st.arrived);assert.equal(app.wait(st),true);assert.equal(app.word(st.sev,st.wc),'ถึงแล้ว แต่หมอกบังที่ลงอยู่');assert(app.state(r,r.th+.01).arrived); }
assert.equal(app.wait({parked:true,sev:1,wc:45}),false);assert.equal(app.word(1,45),app.word(1));
for(const v of [undefined,0,2,'1',{},true])assert.equal(app.junk(v),undefined,'only a known set of rules is accepted');
assert.match(html,/GL_VIEW\?simulateSky/,'only behind ?gl=1');
console.log('sky trials ok');
