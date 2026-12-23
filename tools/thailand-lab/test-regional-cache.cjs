'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path'),cache=require('./regional-cache.js'),geo=require('./map-projection.js'),wind=require('./map-wind.js'),ink=require('./pencil-wind-ink.js');
(async()=>{
 const man=JSON.parse(fs.readFileSync(path.join(__dirname,'../../wind/index.json'))),data=cache.metadata(man),t=data.tile,raw=fs.readFileSync(path.join(__dirname,'../../wind',t.file)),values=zlib.inflateSync(raw),copy=Buffer.from(values);
 assert.deepEqual(Buffer.from(await cache.inflate(raw,data.expectedBytes)),values);
 await assert.rejects(cache.inflate(raw,data.expectedBytes-1));assert.throws(()=>cache.sampler(data,values.subarray(1),0));
 let nodes=0;const n=t.nx*t.ny,at=(v,h,i)=>values[(v*t.slices+h)*n+i];
 for(let h=0;h<t.slices;h++){
  const sample=cache.sampler(data,values,h);
  for(let y=0;y<t.ny;y++)for(let x=0;x<t.nx;x++){
   const i=y*t.nx+x,w=sample({lat:t.la0+y*t.step,lng:t.lo0+x*t.step}),a=at(1,h,i)*5.625*Math.PI/180,s=at(0,h,i)*2;
   assert(Math.abs(w.e+s*Math.sin(a))<.00002);assert(Math.abs(w.n+s*Math.cos(a))<.00002);
   assert(Math.abs(w.rain-at(2,h,i)*.1)<.00001);assert.equal(w.gust,at(3,h,i)*2);
   if(t.nv===6)assert.equal(w.weatherCode,at(4,h,i));nodes++;
  }
  assert.equal(sample({lat:60,lng:0}),null);
 }
 const sample=cache.sampler(data,values,12),left=sample({lat:14.05,lng:100.999999}),right=sample({lat:14.05,lng:101.000001});assert(Math.hypot(left.e-right.e,left.n-right.n)<.001,'continuous across coarse cell boundaries');
 const options={geo,bounds:data.bounds,sample,...data.windLayout,camera:{center:geo.project({lat:14,lng:101}),scale:.32},width:733,height:623},a=wind.build(options),b=wind.build({...options,camera:{center:geo.project({lat:14.05,lng:100.53}),scale:4.5},width:390,height:650});
 assert.deepEqual(a,b,'all geographic points and phases identical across zoom, pan and resize');assert(a.lines.length>100);
 const line={length:6000,phase:.8,speed:12};let active=0;for(let d=50;d<5950;d+=20){const v=ink.ink(d,line,{time:14,scale:.32});assert(v.alpha>=v.base&&v.alpha<1);if(v.alpha>.18)active++;}assert(active>60,'long country paths have several readable passages');
 assert.equal(ink.ink(100,{...line,detail:'local'},{scale:.3}).alpha,0,'fine strokes hidden at country scale');assert(ink.ink(100,{...line,detail:'local'},{scale:4}).alpha>0);
 assert.deepEqual(values,copy,'interpretation never mutates stored weather');
 const controller=fs.readFileSync(path.join(__dirname,'map-study.js'),'utf8');assert(!controller.includes('api.open-meteo.com'));assert(!controller.includes('hpc.tmd.go.th'));
 const result={passed:true,nativeNodeHours:nodes,weatherBytes:raw.length+fs.statSync(path.join(__dirname,'../../wind/index.json')).size,lines:a.lines.length,points:a.lines.reduce((n,l)=>n+l.points.length,0),checks:['existing deflate cache exact decode','all 24 slices preserve node wind/rain/gust/code values','continuous vector interpolation','geographic paths stable across zoom/pan/resize','multiple broad wind passages','detail LOD','source data unchanged','no provider endpoint in viewer']};
 fs.writeFileSync(path.join(__dirname,'regional-cache-tests.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1;});
