'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const flow=require('./short-weather-flow.js'),layout=require('./short-journey-layout.js'),data=require('./fixtures/short-weather-snapshot.json');
const {sandbox:s,root}=require('./audit_phase0.cjs'),geo={distance:s.gcDist,bearing:s.bearing,destination:(p,b,d)=>s.destPoint(p.lat,p.lng,b,d)};
assert.equal(data.requestedLocations,81);assert.equal(data.httpRequests,1);assert.equal(data.times.length,48);assert.equal(data.slices.length,48);
const before=JSON.stringify(data);
const context=require('./fixtures/short-weather-context.json'),contextBefore=JSON.stringify(context);
// The context fixture was captured from this exact tile; wind/ is rewritten by the bot every 6 hours.
const tile={la0:-5.5,la1:30.5,lo0:80,lo1:119,step:1,nx:40,ny:37,t0:context.times[0],stepH:3,slices:24,nv:6},raw=require('node:zlib').inflateSync(fs.readFileSync(path.join(__dirname,'fixtures/short-weather-tile.bin')));
for(let i=0;i<context.points.length;i++){
 const p=context.points[i],native=s.wcSeries(tile,raw,p.lat,p.lng).hourly;
 for(let t=0;t<context.times.length;t++){
  const w=context.slices[t][i];assert.equal(w.spd,native.wind_speed_10m[t]);assert.equal(w.gust,native.wind_gusts_10m[t]);assert(Math.abs(w.rain-native.precipitation[t])<1e-7);
  const dir=(Math.atan2(w.e,w.n)*180/Math.PI+540)%360;if(w.spd>.5)assert(Math.abs(dir-native.wind_direction_10m[t])<.005);
 }
}
for(let t=0;t<data.times.length;t++)for(let i=0;i<data.size;i++)for(let j=0;j<data.size;j++){
 const point={lat:data.lat0+i*data.step,lng:data.lng0+j*data.step},sample=flow.sample(data,point,t),truth=data.slices[t][i*data.size+j];
 assert(sample);for(const key of ['e','n','gust','rain','cloud'])assert(Math.abs(sample[key]-truth[key])<1e-8,'exact saved grid values');
}
const p={lat:13.8,lng:100.5};
for(const h of [-1,48,Infinity])assert.equal(flow.sample(data,p,h),null);
for(const q of [{lat:data.lat0-.01,lng:data.lng0},{lat:data.lat0,lng:data.lng0-.01},{lat:data.lat0+data.step*8+.01,lng:data.lng0},{lat:data.lat0,lng:data.lng0+data.step*8+.01}])assert.equal(flow.sample(data,q,8),null);
assert.equal(flow.sample(data,p,0).rain,0,'no invented rain in dry snapshot');
assert.equal(flow.coverageWeight(data,{lat:data.lat0,lng:data.lng0}),0);assert.equal(flow.coverageWeight(data,{lat:data.lat0+data.step*4,lng:data.lng0+data.step*4}),1);
assert(data.slices[9].some(w=>w.rain>1),'wet forecast available');
const a=flow.sample(data,p,8),b=flow.sample(data,p,9),mid=flow.sample(data,p,8.5);
for(const k of ['e','n','rain','gust','cloud'])assert(Math.abs(mid[k]-(a[k]+b[k])*.5)<1e-9);
assert.equal(flow.pulse({time:3,speed:0,phase:.2,length:300}),null);
const slow=flow.pulse({time:1,speed:3,phase:0,length:300}),fast=flow.pulse({time:1,speed:15,phase:0,length:300});assert(fast.head>slow.head);assert(fast.speed>slow.speed);
const still=flow.pulse({time:1,speed:10,phase:.3,length:300,reduced:true});assert.deepEqual(still,flow.pulse({time:70,speed:10,phase:.3,length:300,reduced:true}));
assert.equal(flow.traceAlpha(still.head+1,still,300),0);assert.equal(flow.traceAlpha(still.head-still.tail-1,still,300),0);
const center={lat:13.82,lng:100.515},fieldCenter={lat:data.lat0+data.step*4,lng:data.lng0+data.step*4};
let calls=0;const opts={center,mid:fieldCenter,bearing:0,alongLimit:65,acrossLimit:65,halfView:50,kmPerPixel:.08,spacing:4,rows:16,cols:22,maxSteps:64,sample:p=>{calls++;return flow.sample(data,p,8);}};
const streams=layout.streams(opts,geo);assert(streams.lines.length>100&&streams.lines.length<=352);assert(calls<=352*64);assert(streams.lines.every(l=>l.length<=64));
for(const line of streams.lines)for(const p of line)assert(flow.sample(data,p,8),'never draws beyond saved forecast bounds');
assert.equal(JSON.stringify(data),before,'sampling and tracing never mutate forecast');
const centerFine={lat:data.lat0+data.step*4,lng:data.lng0+data.step*4};
assert.deepEqual(flow.contextualSample(data,context,centerFine,8),flow.sample(data,centerFine,8),'detailed forecast wins in center');
const far={lat:14,lng:102};assert(flow.contextualSample(data,context,far,8),'native saved forecast continues outside fine patch');
assert.equal(flow.contextualSample(data,context,{lat:45,lng:10},8),null,'no invented weather outside both sources');
for(const h of [0,8,47])assert(flow.contextualSample(data,context,far,h),'context covers every displayed forecast instant');
const edge={lat:data.lat0+data.step*.8,lng:data.lng0+data.step*4},left=flow.contextualSample(data,context,{...edge,lat:edge.lat-.00001},8),right=flow.contextualSample(data,context,{...edge,lat:edge.lat+.00001},8);
assert(Math.abs(left.rain-right.rain)<.001&&Math.abs(left.e-right.e)<.001,'continuous transition between dated sources');
assert.equal(JSON.stringify(context),contextBefore);
for(const h of [0,8,8.5,47]){
 const prepared=flow.sampler(data,context,h);
 for(const p of [...data.points,far,{lat:45,lng:10}]){
  const actual=prepared(p),expected=flow.contextualSample(data,context,p,h);if(!expected){assert.equal(actual,null);continue;}
  for(const k of ['e','n','rain','gust','cloud','spd'])assert(Math.abs(actual[k]-expected[k])<1e-8,'prepared forecast parity');
 }
}
const source=fs.readFileSync(path.join(root,'tools/short-journey-study.js'),'utf8'),html=fs.readFileSync(path.join(root,'short-journey-studies.html'),'utf8');
new vm.Script(source);assert(!source.includes('drawStory'));assert(!html.includes('data-view="C"'));assert(!html.includes('value="overseas"'));assert(!source.includes('requestAnimationFrame('));
const report={date:new Date().toISOString(),passed:true,checks:['81-location one-shot forecast snapshot; 48 complete hours','exact grid values and vector/time interpolation','strict spatial/time bounds; dry forecast stays dry','wind speed controls visual pace; reduced motion remains static','continuous world-anchored traces within known data with <=352*64 sample calls','forecast stays immutable; no extra render loop; rejected diagram removed; Thai-only viewer'],snapshot:{capturedAt:data.capturedAt,model:data.model,locations:81,httpRequests:1,estimatedWeightedCalls:81},streams:streams.lines.length,samples:calls};
fs.writeFileSync(path.join(root,'SHORT_WEATHER_FLOW_TESTS.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
