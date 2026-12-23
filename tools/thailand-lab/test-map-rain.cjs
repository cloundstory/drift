'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const rain=require('./map-rain.js'),geo=require('./map-projection.js'),weather=require('./weather-flow.js');
const bounds={south:13,north:15.1,west:99.5,east:101.6},camera={center:geo.project({lat:14.05,lng:100.53}),scale:3.3667},options={geo,bounds,camera,width:1280,height:544};
for(const sample of [()=>null,()=>({e:10,n:0,rain:0})]){
 const marks=rain.build({...options,sample});assert.equal(marks.hatch.length,0);assert.equal(marks.fall.length,0);
}
const synthetic=p=>p.lat>13.7&&p.lat<14.3&&p.lng>100.1&&p.lng<100.9?{e:9,n:3,rain:2}:null;
const marks=rain.build({...options,sample:synthetic});assert(marks.hatch.length>0&&marks.fall.length>0);assert.deepEqual(marks,rain.build({...options,sample:synthetic}));
for(const track of marks.fall){
 const dx=track.b.x-track.a.x,dy=track.b.y-track.a.y;assert(dx>0&&dy>0);assert(Math.abs(dy/dx-1/3)<1e-8,'rain travels with east/north wind');
 for(const [start,end]of track.intervals)for(let u=start;u<=end+1e-9;u+=1/32)assert(synthetic(geo.unproject(rain.mix(track.a,track.b,u))),'rail stays inside wet support');
}
for(const hatch of marks.hatch)for(const p of [hatch.a,hatch.b])assert(synthetic(geo.unproject(p)),'hatch endpoints stay inside wet support');
assert.equal(rain.life(0),0);assert.equal(rain.life(1),0);assert(rain.life(.35)>.99);assert(rain.life(.99)<.01);
function commands(time,reduced){
 const out=[],ctx={save(){},restore(){},beginPath(){},moveTo(x,y){out.push(['a',x,y]);},lineTo(x,y){out.push(['b',x,y]);},stroke(){out.push(['s',this.strokeStyle]);}};
 rain.draw(ctx,marks,{screenProjected:p=>p,time,reduced,dark:false});return out;
}
assert.deepEqual(commands(0,true),commands(4,true),'reduced motion holds rain still');assert.notDeepEqual(commands(0,false),commands(1,false),'rain advances while hatching stays seeded');
const snapshotBytes=fs.readFileSync(__dirname+'/weather-snapshot.json'),snapshot=JSON.parse(snapshotBytes),before=crypto.createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
const dry=rain.build({...options,bounds:snapshot.bounds,sample:weather.nativeSampler(snapshot,0)}),wet=rain.build({...options,bounds:snapshot.bounds,sample:weather.nativeSampler(snapshot,7)});
assert.equal(dry.hatch.length,0);assert.equal(dry.fall.length,0);assert(wet.hatch.length>0&&wet.fall.length>0);assert.equal(crypto.createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'),before,'drawing does not alter the native forecast');
const entry=fs.readFileSync('thailand-weather-lab.html','utf8');for(const script of ['pencil-clouds.js','map-cloud-field.js','pencil-sky.js','cloud-light.js'])assert(!entry.includes(script),'rejected cloud runtime is absent');
console.log(JSON.stringify({passed:true,checks:['dry and missing data show no rain','stable seeded hatching','wind direction and wet support','smooth appearance/disappearance','reduced motion static','native dry/wet forecast and unchanged snapshot','cloud/sky/light runtime removed'],native:{dry:dry.stats,wet:wet.stats}}));
