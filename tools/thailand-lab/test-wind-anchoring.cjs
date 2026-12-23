'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),geo=require('./map-projection.js'),wind=require('./map-wind.js'),weather=require('./weather-flow.js');
const wide=JSON.parse(fs.readFileSync(__dirname+'/weather-wide-snapshot.json'));
const options={geo,bounds:wide.bounds,sample:weather.nativeSampler(wide,7),camera:{center:geo.project({lat:14.0545,lng:100.5345}),scale:3.3666666667},width:1280,height:544};
const anchored=wind.build(options),changed={camera:{center:geo.project({lat:14.5,lng:100.8}),scale:5.05},width:390,height:700};
assert.deepEqual(anchored,wind.build({...options,...changed}),'zoom/pan/resize preserve every geographic point, ID and phase');
assert.deepEqual(anchored,wind.build({...options,camera:{...options.camera,scale:.2}}),'country view does not reseed wind');
const projected=wind.visibleSegments(anchored.lines,options.camera,options.width,options.height);assert(projected.length>0);
assert(projected.reduce((n,l)=>n+l.segments.length,0)<anchored.lines.reduce((n,l)=>n+l.points.length,0),'offscreen segments are culled');
for(const line of wind.visibleSegments(anchored.lines,changed.camera,changed.width,changed.height)){const source=anchored.lines.find(l=>l.id===line.id);assert(source);assert.equal(line.phase,source.phase);assert.equal(line.length,source.length*source.flowScale);}
assert.notDeepEqual(anchored.lines,wind.build({...options,sample:weather.nativeSampler(wide,8)}).lines,'new forecast may change paths');
console.log(JSON.stringify({passed:true,lines:anchored.lines.length,points:anchored.lines.reduce((n,l)=>n+l.points.length,0),visibleSegments:projected.reduce((n,l)=>n+l.segments.length,0),checks:['exact geographic geometry across zoom/pan/resize/country','stable pulse phase and geographic distance','offscreen culling','weather time still changes geometry']}));
