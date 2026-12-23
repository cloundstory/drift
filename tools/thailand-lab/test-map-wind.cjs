'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),geo=require('./map-projection.js'),wind=require('./map-wind.js'),weather=require('./weather-flow.js');
const options={geo,camera:{center:geo.project({lat:14.0545,lng:100.5345}),scale:3.3666666667},width:1280,height:544};
const east=wind.build({...options,sample:()=>({e:10,n:0})});assert(east.lines.length>0);assert(east.stats.medianPixels>600);assert.equal(east.stats.endReasons.data,0);assert.equal(east.stats.endReasons.loop,0);
for(const line of east.lines)for(let i=1;i<line.points.length;i++){assert(line.points[i].x>line.points[i-1].x,'points are ordered downwind');assert(Math.abs(line.points[i].y-line.points[0].y)<1e-7,'constant east wind stays straight');}
for(const sample of [()=>null,()=>({e:0,n:0})])assert.equal(wind.build({...options,sample}).lines.length,0);
const narrowSample=p=>p.lng>100&&p.lng<101?{e:10,n:0}:null;
const bounded=wind.build({...options,sample:narrowSample});assert(bounded.lines.length>0);for(const line of bounded.lines)for(const point of line.points)assert(narrowSample(geo.unproject(point)),'no invented wind outside known data');
assert.deepEqual(bounded,wind.build({...options,sample:narrowSample}),'stable seeded geometry');
const args={length:800,speed:12,phase:.2,reduced:false,time:0};assert.equal(wind.alpha(0,args),0);assert.equal(wind.alpha(800,args),0);assert(wind.alpha(600,args)>0,'a faint connected path remains between pulses');assert.equal(wind.alpha(200,{...args,reduced:true,time:0}),wind.alpha(200,{...args,reduced:true,time:100}));
const local=JSON.parse(fs.readFileSync(__dirname+'/weather-snapshot.json')),wide=JSON.parse(fs.readFileSync(__dirname+'/weather-wide-snapshot.json'));assert.equal(local.run,wide.run);assert.deepEqual(local.times,wide.times);
const index=new Map(wide.points.map((p,i)=>[p.row+':'+p.col,i]));let shared=0;
for(let i=0;i<local.points.length;i++){const p=local.points[i],j=index.get(p.row+':'+p.col);assert.notEqual(j,undefined);assert.deepEqual(wide.points[j],p);for(let t=0;t<local.times.length;t++)for(const key of ['u','v','rain'])assert.equal(wide.slices[t][key][j],local.slices[t][key][i]);shared++;}
const checks=[];for(const data of [local,wide]){const sample=weather.nativeSampler(data,7),result=wind.build({...options,sample});checks.push({nodes:data.points.length,...result.stats});}
assert(checks[1].endReasons.data<checks[0].endReasons.data,'wider actual data reduces boundary termination at the same camera/time');assert(checks[1].medianPixels>checks[0].medianPixels);
console.log(JSON.stringify({passed:true,sharedNativeNodeHours:shared*72,checks:['constant wind direction and continuous long geometry','missing/calm stops','actual data support only','stable seeded geometry','continuous faint path and reduced motion','same run/timestamps and identical original U/V/rain values','wider field reduces data-boundary termination'],comparison:checks}));
