'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib');
const geo=require('./map-projection.js'),layout=require('./journey-layout.js'),cache=require('./regional-cache.js');
const a={lat:13.756,lng:100.501},b={lat:14.353,lng:100.568},near={lat:13.86,lng:100.515};
const original=fs.readFileSync('index.html','utf8');
const runSource=original.slice(original.indexOf('function driftRun('),original.indexOf('/* เส้นทางของจดหมายหนึ่งฉบับ'));
const originalContext={CFG:{SPEED:20000/48},DRIFT:{GAIN:10,STEPS:1600},RAD:Math.PI/180,DEG:180/Math.PI,clamp:(v,l,h)=>Math.max(l,Math.min(h,v)),r4:v=>Math.round(v*1e4)/1e4,gcDist:geo.distance,bearing:geo.bearing,destPoint:(lat,lng,angle,d)=>geo.destination({lat,lng},angle,d),driftStep:d=>({dt:Math.max(.0005,Math.min(.3,d/(20000/48)/100)),near:Math.max(.5,Math.min(60,d*.04))})};
vm.createContext(originalContext);vm.runInContext(runSource,originalContext);
const constant=(e,n,gust=Math.hypot(e,n))=>()=>({e,n,gust});
for(const end of [b,near])for(const [e,n] of [[0,0],[15,0],[-15,0],[0,15],[0,-15],[50,0],[0,-50]]){
 const sample=constant(e,n),journey=layout.buildJourney(a,end,sample,geo);originalContext.wfAt=()=>sample();
 const ref=originalContext.driftRun(a,end,null,12,{});
 assert.equal(journey.points.length,ref.pts.length,'same step count as original driftRun');assert.equal(journey.capped,ref.capped);
 for(let i=0;i<ref.pts.length;i++)assert(geo.distance(ref.pts[i],journey.points[i])<1e-8,'route agrees with original implementation');
 assert(journey.points.length<=1602);assert(geo.distance(journey.points.at(-1),end)<1e-7);assert(journey.hours>=.5-1e-9);
 let previous=0;for(let step=0;step<=100;step++){
  const state=layout.journeyState(journey,journey.hours*step/100,geo);assert(state.progress>=previous);previous=state.progress;
  const trail=layout.journeyTrail(journey,state.progress,geo);if(trail.length)assert(geo.distance(trail.at(-1),state.position)<1e-8);
  assert(trail.length<=journey.points.length+1);assert([state.position.lat,state.position.lng].every(Number.isFinite));
 }
 assert.deepEqual(layout.journeyTrail(journey,0,geo),[]);assert.deepEqual(layout.journeyTrail(journey,1,geo),[]);
}
const calm=layout.buildJourney(a,b,constant(0,0),geo),tail=layout.buildJourney(a,b,constant(0,15),geo),head=layout.buildJourney(a,b,constant(0,-15),geo),cross=layout.buildJourney(a,b,constant(15,0),geo);
assert(tail.hours<calm.hours&&calm.hours<head.hours,'wind changes travel time');assert(geo.distance(layout.pathPosition(cross,.5,geo),geo.mix(a,b,.5))>1,'crosswind genuinely bends geographic path');
assert.equal(layout.previewHours(30),1,'same 120x rate advances one journey hour in 30 playback seconds');
assert(layout.previewSeconds(tail)<layout.previewSeconds(calm)&&layout.previewSeconds(calm)<layout.previewSeconds(head),'playback retains wind-driven differences instead of fitting all trips to 70 seconds');
const sameElapsed=layout.previewHours(15);assert(layout.journeyState(tail,sameElapsed,geo).progress>layout.journeyState(head,sameElapsed,geo).progress,'same playback time shows different journey progress');
assert.equal(layout.holdHours(49.9),0);assert.equal(layout.holdHours(50),.5);assert(layout.holdHours(95)>=layout.holdHours(94.9));assert.equal(layout.holdHours(300),12);
const held=layout.buildJourney(a,b,constant(5,0,60),geo),first=held.legs[0],s1=layout.journeyState(held,first.duration+first.hold*.25,geo),s2=layout.journeyState(held,first.duration+first.hold*.75,geo);
assert(s1.parked&&s2.parked);assert.deepEqual(s1.position,s2.position,'holds stop geographic progress');assert(Math.abs(held.holdHours-12*layout.holdHours(60))<1e-10,'floor factor never stretches hold time');
assert(layout.journeyState(held,held.hours,geo).arrived);assert(!layout.journeyState(held,held.hours,geo).parked);
assert(layout.journeyTrail(held,1,geo,false).length>1,'last hold keeps already travelled trail until actual arrival');
const man=JSON.parse(fs.readFileSync('wind/index.json','utf8')),data=cache.metadata(man),bytes=zlib.inflateSync(fs.readFileSync('wind/'+data.tile.file)),results=[];
for(let h=0;h<data.times.length;h++)for(const end of [b,near]){
 const sample=cache.sampler(data,bytes,h),started=performance.now(),j=layout.buildJourney(a,end,sample,geo);
 assert.equal(j.missing,0);assert(!j.capped,'actual local cache reaches receiver without fallback');assert(j.points.length<1602);
 results.push({hour:h,direct:j.direct,hours:j.hours,length:j.length,points:j.points.length,buildMs:performance.now()-started});
}
const report={passed:true,checks:['parity with original driftRun in seven wind directions at two distances','wind changes duration and bends geographic route','monotonic elapsed-time state and past-only trail','holds freeze position without stretching waiting duration','bounded integration and arrival','all 48 cached route/hour combinations without provider calls'],realCache:{cases:results.length,maxBuildMs:Math.max(...results.map(r=>r.buildMs)),maxPoints:Math.max(...results.map(r=>r.points)),minHours:Math.min(...results.map(r=>r.hours)),maxHours:Math.max(...results.map(r=>r.hours))},results};
const province=results.filter(r=>r.direct>60).sort((a,b)=>a.hours-b.hours);assert(province.at(-1).hours-province[0].hours>.5,'different cached departures to Ayutthaya have materially different travel times');
report.checks.push('one 120x playback rate preserves differences between departures');report.previewRate=layout.PREVIEW_RATE;report.ayutthaya={fastest:province[0],slowest:province.at(-1)};
fs.writeFileSync(__dirname+'/wind-journey-tests.json',JSON.stringify(report,null,2));console.log(JSON.stringify({...report,results:undefined}));
