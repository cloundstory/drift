'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),geo=require('./map-projection.js'),weather=require('./weather-flow.js'),wind=require('./map-wind.js'),national=require('./national-wind.js');
const m=JSON.parse(fs.readFileSync(__dirname+'/national-wind/manifest.json')),local=JSON.parse(fs.readFileSync(__dirname+'/weather-wide-snapshot.json'));
assert.equal(m.run,local.run);assert.deepEqual(m.times,local.times);assert.equal(m.httpRequests,3);assert.equal(m.nodeCount,191649);
for(const axis of [m.lats,m.lons])for(let i=1;i<axis.length;i++)assert(axis[i]>axis[i-1]);
const latIndex=new Map(m.lats.map((v,i)=>[v,i])),lonIndex=new Map(m.lons.map((v,i)=>[v,i]));let compared=0;
for(const [h,file]of m.hours.entries()){const bytes=fs.readFileSync(__dirname+'/national-wind/'+file.file);assert.equal(bytes.length,file.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),file.sha256);
 for(let i=0;i<local.points.length;i++){const p=local.points[i],id=latIndex.get(p.lat)*m.cols+lonIndex.get(p.lng);assert.equal(bytes.readInt16LE(id*4)/100,local.slices[h].u[i]);assert.equal(bytes.readInt16LE(id*4+2)/100,local.slices[h].v[i]);compared++;}}
const b=fs.readFileSync(__dirname+'/national-wind/'+m.hours[7].file),sample=national.sampler(m,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),near=weather.nativeSampler(local,7);
const rm=JSON.parse(fs.readFileSync(__dirname+'/regional-rain/manifest.json'));
let rainCompared=0;const rainLat=new Map(rm.lats.map((v,i)=>[v,i])),rainLon=new Map(rm.lons.map((v,i)=>[v,i]));
for(const [h,file]of rm.hours.entries()){const bytes=fs.readFileSync(__dirname+'/regional-rain/'+file.file);assert.equal(bytes.length,file.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),file.sha256);for(let i=0;i<local.points.length;i++){const p=local.points[i],id=rainLat.get(p.lat)*rm.cols+rainLon.get(p.lng);assert.equal(bytes.readDoubleLE(id*8),local.slices[h].rain[i]);rainCompared++;}}
const rb=fs.readFileSync(__dirname+'/regional-rain/'+rm.hours[7].file),rainSample=national.rainSampler(rm,rb.buffer.slice(rb.byteOffset,rb.byteOffset+rb.byteLength));
for(const p of [{lat:14,lng:100.5},{lat:14.354,lng:100.56},{lat:13.78,lng:100.51}])assert(Math.abs(rainSample(p)-near(p).rain)<1e-7);assert.equal(rainSample({lat:18,lng:99}),null,'unknown national rain is not fabricated');assert.equal(rainCompared,1753920);
for(const p of [{lat:14,lng:100.5},{lat:14.354,lng:100.56},{lat:13.78,lng:100.51}]){const a=sample(p),b=near(p);assert(Math.abs(a.e-b.e)<1e-7&&Math.abs(a.n-b.n)<1e-7,'native triangle interpolation matches original reader');}
for(const p of [{lat:18.79,lng:98.98},{lat:6.99,lng:100.47},{lat:15.23,lng:104.85}])assert(sample(p)?.spd>0,'north/south/east actually covered');
assert.equal(sample({lat:25,lng:100}),null);assert.throws(()=>national.sampler(m,new ArrayBuffer(4)));
const options={sample,geo,bounds:m.bounds,...m.windLayout,camera:{center:geo.project({lat:14,lng:100}),scale:.4},width:733,height:665},field=wind.build(options);
assert.equal(field.lines.length,450);for(const line of field.lines)for(const p of line.points)assert(sample(geo.unproject(p)),'every path uses known wind');
assert.deepEqual(field,wind.build({...options,camera:{center:geo.project({lat:14.05,lng:100.53}),scale:4.375}}),'national field stays identical on zoom');
console.log(JSON.stringify({passed:true,sharedNodeHours:compared,nodes:m.nodeCount,lines:field.lines.length,points:field.lines.reduce((n,l)=>n+l.points.length,0),checks:['all 72 binary hour hashes/lengths','lossless U/V parity with existing regional snapshot','native interpolation parity','north/south/east real coverage','missing/outside data rejected','zoom keeps national geometry']}));
