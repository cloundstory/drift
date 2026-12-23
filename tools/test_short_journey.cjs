'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {sandbox:s,root}=require('./audit_phase0.cjs'),layout=require('./short-journey-layout.js');
const run=code=>vm.runInContext(code,s),geo={distance:s.gcDist,bearing:s.bearing,destination:(p,b,d)=>s.destPoint(p.lat,p.lng,b,d)};
const starts={lat:13.756,lng:100.501},destinations=[[13.86,100.515],[14.353,100.568],[18.788,98.985],[35.68,139.76]];
let count=0;const cases=[];
for(const [width,height]of [[1280,545],[390,455],[640,260]])for(const span of [12,67,582]){
 const c=layout.storyComposition({width,height,span,radius:Math.min(width,height)*.32});
 assert(c.zoom>=1&&c.zoom<2);assert(c.paper>=58&&c.paper<=110&&c.paper<height*.5);
 assert(c.scale>0&&Number.isFinite(c.scale));
 const r=c.zoom*Math.min(width,height)*.32;
 assert(c.globeY-r>=0&&c.globeY+r<=height);assert(c.globeX-r>=0&&c.globeX+r<=width);
 assert(c.scale*span<=Math.min(width*.58,height*.53));
}
assert(layout.focusError({R:90000,rotX:0,rotY:0},{x:0,y:.001})>80);
assert(layout.focusError({R:200,rotX:0,rotY:0},{x:0,y:.001})<.35);
assert(layout.focusError({R:90000,rotX:.2,rotY:Math.PI-.000001},{x:.2,y:-Math.PI+.000001})<.35);
for(const [lat,lng]of destinations)for(const [width,height]of [[1280,545],[390,600]])for(const full of [false,true]){
 const end={lat,lng},distance=geo.distance(starts,end),mid=s.slerpLL(starts,end,.5),bearing=geo.bearing(starts,end);
 const camera=layout.camera({distance,span:distance,box:Math.min(width,height),radius:Math.min(width,height)*.36});
 assert(Number.isFinite(camera.zoom)&&camera.zoom>=1&&camera.zoom<=520);
 if(distance>1200)assert.equal(camera.weight,0);if(distance<650)assert.equal(camera.weight,1);
 const half=full?Math.max(750,distance*1.1):distance*.5,across=full?half:distance*.16;
 let sampled=0;const opts={center:mid,mid,bearing,alongLimit:half,acrossLimit:across,halfView:35,kmPerPixel:.06,rows:11,cols:9,
   sample:p=>{const c=layout.coordinates(p,mid,bearing,geo);assert(Math.abs(c.along)<half&&Math.abs(c.across)<across);sampled++;return {e:12,n:15};}};
 const result=layout.streams(opts,geo);assert(result.lines.length>0);assert(result.lines.length<=99);assert.equal(result.samples,sampled);assert(sampled<=99*34);
 assert.deepEqual(result,layout.streams(opts,geo));
 for(const line of result.lines){assert(line.length<=34);assert.equal(line.spd,Math.hypot(12,15));for(const p of line){assert(Number.isFinite(p.lat)&&Number.isFinite(p.lng));}}
 cases.push({distance,width,height,full,zoom:camera.zoom,lines:result.lines.length,samples:result.samples});count++;
}
const zero=layout.streams({center:starts,mid:starts,bearing:0,alongLimit:750,acrossLimit:750,halfView:30,kmPerPixel:.06,sample:()=>({e:0,n:0})},geo);assert.equal(zero.lines.length,0);
const remote=layout.streams({center:{lat:50,lng:-100},mid:starts,bearing:0,alongLimit:5,acrossLimit:2,halfView:10,kmPerPixel:.06,sample:()=>{throw Error('Must not sample outside measured area');}},geo);assert.equal(remote.lines.length,0);
const anchored={mid:starts,bearing:0,alongLimit:750,acrossLimit:750,halfView:35,kmPerPixel:.06,spacing:8,sample:()=>({e:12,n:15})};
const anchorA=layout.streams({...anchored,center:starts},geo),anchorB=layout.streams({...anchored,center:geo.destination(starts,90,1)},geo);
const seedKeys=lines=>new Set(lines.map(l=>JSON.stringify(l[0]))),shared=[...seedKeys(anchorA.lines)].filter(k=>seedKeys(anchorB.lines).has(k));
assert(shared.length>anchorA.lines.length*.8,'pan keeps world-anchored seed positions');assert(anchorA.samples<=11*9*34);
// A local field has its own coordinates and metadata, not a shrunken v4 record.
for(const [lat,lng]of destinations){
 const b={lat,lng},small=layout.fieldPlan({a:starts,b,local:true},geo),wide=layout.fieldPlan({a:starts,b,local:false},geo);
 assert(small.points.length>=49&&small.points.length<=225);assert(small.size%2===1);assert(small.spacing<wide.spacing);assert.equal(wide.points.length,225);assert(small.half>=30&&small.half<=450);assert(wide.half>=750);
 const field=layout.fixtureField(small,starts,geo),before=JSON.stringify(field);
 const atCenter=layout.fieldSample(field,small.mid,.5,geo),truth=layout.fixtureWind(small.mid,.5,starts,geo);
 assert(Math.abs(atCenter.e-truth.e)<1e-8&&Math.abs(atCenter.n-truth.n)<1e-8);
 assert.equal(layout.fieldSample(field,geo.destination(small.mid,small.bearing,small.half*1.1),.5,geo),null);
 const strands=layout.streams({center:small.mid,mid:small.mid,bearing:small.bearing,alongLimit:small.half,acrossLimit:small.half,halfView:35,kmPerPixel:.06,shortStrokes:true,sample:p=>layout.fieldSample(field,p,.5,geo)},geo);
 assert(strands.lines.length>0);assert(strands.lines.every(l=>l.length>=4&&l.length<=16));assert(strands.samples<=99*16);assert.equal(JSON.stringify(field),before);
}
assert.equal(layout.fieldPlan({a:starts,b:{lat:13.86,lng:100.515},local:true},geo).spacing,10);
const html=fs.readFileSync(path.join(root,'short-journey-studies.html'),'utf8'),source=fs.readFileSync(path.join(root,'tools/short-journey-study.js'),'utf8');
for(const m of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);new vm.Script(source);
assert(html.includes('tools/study-storage.js'));assert(!/\b(?:localStorage|sessionStorage)\./.test(source));assert(!/requestAnimationFrame\(/.test(source));
// Compare A/B against the actual recorded-field sampler. Re-seeding must never
// alter the record, decoded weather, route positions or journey timing.
run(`var shortRecord={id:'short-field-test',f:{la:13.756,lo:100.501,n:'Fixture',p:'Fixture'},t:{la:13.86,lo:100.515,n:'Fixture',p:'Fixture'},s:Date.now(),th:12,ct:0,lg:Array.from({length:12},()=>[1,0,16,210,0,0,0,22,0]),lo:-1};shortRecord.wf=wfEncode(Array.from({length:WF.NG*WF.NG*WF.NT},(_,i)=>({spd:14+i%7,dir:210+i%13})));var shortField=wfOf(shortRecord);`);
const field=s.shortField,recordBefore=JSON.stringify(s.shortRecord),pathBefore=JSON.stringify(run('driftPath(shortRecord)'));
const actual=layout.streams({center:field.pts.mid,mid:field.pts.mid,bearing:field.pts.brg,alongLimit:field.pts.half,acrossLimit:field.pts.half,halfView:30,kmPerPixel:.06,sample:p=>s.wfAt(field,p.lat,p.lng,.5)},geo);
assert(actual.lines.length>0);assert.equal(JSON.stringify(s.shortRecord),recordBefore);assert.equal(JSON.stringify(run('driftPath(shortRecord)')),pathBefore);
const report={date:new Date().toISOString(),passed:true,cases:count,checks:['finite bounded adaptive camera at domestic and overseas distances','deterministic visible-area seeds','world-anchored lattice retains seeds during pan','every wind sample remains within field/corridor bounds','bounded geometry and sampling','no strands in still wind or outside known area','actual wfAt sampling preserves record/path/time','separate local 49-to-225-point field with finer spacing, bounds, center interpolation and no data mutation','short local strokes remain deterministic and bounded','one native render owner and memory-only study'],results:cases};
fs.writeFileSync(path.join(root,'SHORT_JOURNEY_TESTS.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:true,cases:count,checks:report.checks}));
