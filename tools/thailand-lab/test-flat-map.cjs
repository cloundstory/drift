'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const geo=require('./map-projection.js'),paper=require('./paper-motion.js'),country=JSON.parse(fs.readFileSync(__dirname+'/thailand.geojson','utf8')),manifest=require('./baseline-manifest.json');
const polygons=country.geometry.coordinates,points=polygons.flatMap(poly=>poly.flat());
for(const [lng,lat]of points){const p=geo.unproject(geo.project({lat,lng}));assert(Math.abs(p.lat-lat)<1e-10);assert(Math.abs(p.lng-lng)<1e-10);}
const a={lat:13.756,lng:100.501},b={lat:14.353,lng:100.568};assert(Math.abs(geo.distance(a,b)-66.775606)<.001);
for(const lat of [6,14,20])for(const scale of [.1,.34,2,15]){
 const bar=geo.scaleBar(scale,lat),p=geo.project({lat,lng:100}),end=geo.unproject({x:p.x+bar.pixels/scale,y:p.y});assert(Math.abs(geo.distance({lat,lng:100},end)-bar.km)/bar.km<.001,'scale bar matches geographic horizontal distance');
}
assert(geo.project(geo.destination(a,90,10)).x>geo.project(a).x);assert(geo.project(geo.destination(a,0,10)).y>geo.project(a).y);
for(const t of [0,.5,1])assert(Math.abs(geo.distance(a,geo.mix(a,b,t))-geo.distance(a,b)*t)<1e-7);
let state=null;for(let i=0;i<300;i++){const result=paper.step(state,{e:-10,n:4,gust:Math.hypot(10,4)},i/60,5.054,false);state=result.state;const m=paper.mesh(36,51,i/60,result.motion.drive,8,10,result.motion);assert(m.pts.flat().every(p=>[p.x,p.y,p.z].every(Number.isFinite)));}
const stillA=paper.step(null,{e:10,n:4,gust:11},2,5.054,true),stillB=paper.step(null,{e:10,n:4,gust:11},8,5.054,true);assert.deepEqual(stillA.motion,stillB.motion,'reduced paper stays static');
assert(paper.presentation(.28).w<16&&paper.presentation(3).w<36,'paper is smaller in country and close views');
let lastWidth=0;for(let scale=.08;scale<22;scale+=.01){const size=paper.presentation(scale);assert(size.w>=lastWidth&&size.w>=13&&size.w<=29);assert(size.h>=19&&size.h<=42);assert(size.w-lastWidth<.2||lastWidth===0,'small zoom gestures cannot jump paper size');lastWidth=size.w;}
for(const original of manifest.originals){const actual=crypto.createHash('sha256').update(fs.readFileSync(original.path)).digest('hex');assert.equal(actual,original.sha256,'original study/app untouched: '+original.path);}
const entry=fs.readFileSync('thailand-weather-lab.html','utf8');assert(!entry.includes('<iframe'));assert(!entry.includes('src="tools/thailand-lab/study.js"'));assert(!entry.includes('src="tools/thailand-lab/study-storage.js"'));
console.log(JSON.stringify({passed:true,countryCoordinates:points.length,projection:'flat-mercator',checks:['native country coordinate round trip','67 km route preserved','scale bar verified against geodesic distance at 6/14/20 degrees','east/north and route interpolation','existing paper dynamics finite and reduced static','7 original source hashes unchanged','no globe iframe/runtime loaded']}));
