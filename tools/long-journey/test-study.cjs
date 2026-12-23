'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const geo=require('../thailand-lab/map-projection.js'),layout=require('../thailand-lab/journey-layout.js'),cache=require('../thailand-lab/regional-cache.js'),wind=require('./map-wind.js'),rain=require('./map-rain.js');
const man=JSON.parse(fs.readFileSync(__dirname+'/weather-index.json','utf8')),d=cache.metadata(man,man.tiles[0]),bytes=zlib.inflateSync(fs.readFileSync(__dirname+'/weather.bin')),a={lat:13.756,lng:100.501},b={lat:35.6762,lng:139.6503};
d.bounds={south:8,north:42,west:94,east:146};assert.equal(man.httpRequests,1);assert.equal(man.requestedLocations,486);assert.equal(man.clippedValues,0);assert.equal(bytes.length,d.expectedBytes);
const camera={center:geo.project(geo.mix(a,b,.5)),scale:.055},results=[];
for(let h=0;h<d.times.length;h++){
 const sample=cache.sampler(d,bytes,h),j=layout.buildJourney(a,b,sample,geo);assert.equal(j.missing,0);assert(!j.capped);assert(geo.distance(j.points.at(-1),b)<1e-7);assert(j.points.length<=1602);
 for(const progress of [.05,.45,.95]){const trail=layout.journeyTrail(j,progress,geo);assert(geo.distance(trail.at(-1),layout.pathPosition(j,progress,geo))<1e-8);for(const p of trail.slice(0,-1))assert(j.cumulative[j.points.indexOf(p)]<=j.length*progress);}
 results.push({hour:h,time:d.times[h],hours:j.hours,previewSeconds:j.hours*3600/600,points:j.points.length,length:j.length});
}
assert(Math.max(...results.map(r=>r.hours))-Math.min(...results.map(r=>r.hours))>4,'different departure weather changes duration');
const sample=cache.sampler(d,bytes,1),options={sample,geo,bounds:d.bounds,camera,width:390,height:500,fieldSpacing:160,fieldNear:80,geometryScale:.2,maxLines:260},field=wind.build(options),zoomed=wind.build({...options,camera:{center:geo.project(b),scale:.8},width:800,height:800});
assert.deepEqual(field,zoomed,'geographic wind geometry independent of zoom and viewport');assert(field.lines.length>30&&field.lines.length<=260);assert(field.lines.some(l=>l.length>3000),'long wind lines span weather regions');
assert(field.lines.every(l=>l.points.length<=1280));const marks=rain.build({...options});assert(marks.stats.stepKm>100&&marks.hatch.length<30000,'overview rain adapts geographic drawing density rather than exploding work');
const coast=JSON.parse(fs.readFileSync(__dirname+'/east-asia.geojson','utf8'));assert(coast.geometry.coordinates.flat(2).every(([lng,lat])=>Number.isFinite(geo.project({lng,lat}).y)));
for(const original of JSON.parse(fs.readFileSync(__dirname+'/source-baseline.json','utf8')))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(original.file)).digest('hex'),original.sha256,'original unchanged: '+original.file);
const source=fs.readFileSync(__dirname+'/study.js','utf8');assert(!/api\.open-meteo\.com/.test(source));assert(source.includes('DriftShortLayout.previewHours(dt)*5'));assert(!source.includes('dt*journey.hours/70'));
const report={passed:true,checks:['one saved weather capture, no provider calls in viewer','24 departures reach Tokyo with complete weather coverage','departure time changes duration by more than four hours','past-only trail ends at actual drift position','wind geographic paths stable through zoom and resize','bounded wind and scale-aware rain','Thailand lab and production source hashes unchanged'],cacheBytes:man.tiles[0].bytes+fs.statSync(__dirname+'/weather-index.json').size,decodedBytes:bytes.length,directKm:geo.distance(a,b),wind:{...field.stats,points:field.lines.reduce((n,l)=>n+l.points.length,0)},rain:marks.stats,results};
fs.writeFileSync(__dirname+'/tests.json',JSON.stringify(report,null,2));console.log(JSON.stringify({...report,results:undefined}));
