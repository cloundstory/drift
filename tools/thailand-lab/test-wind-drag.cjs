'use strict';
const assert=require('node:assert/strict'),ink=require('./pencil-wind-ink.js');
const line={length:6000,phase:.36,speed:3},scale=.16;
let clock=null;const dt=1/60;
for(let i=0;i<60;i++)clock=ink.stepClock(clock,dt,scale);
const one=ink.ink(700,line,{time:clock.time,scale});
for(let i=0;i<60;i++)clock=ink.stepClock(clock,dt,scale);
const two=ink.ink(700,line,{time:clock.time,scale});
const period=920+line.phase*580,advance=(two.head-one.head+period)%period,pixels=advance*scale/3.3666666666666667;
assert(pixels>10&&pixels<25,'low-speed country wind visibly travels in one second');
const before=clock.time,changed=ink.stepClock(clock,0,4.4);assert.equal(changed.time,before,'zoom never resets or recomputes a head phase');
const zoomed=ink.stepClock(clock,dt,4.4);assert(zoomed.time>clock.time&&zoomed.rate<clock.rate&&zoomed.rate>3.3666666666666667/4.4,'zoom smoothly adjusts display velocity');
const reducedA=ink.ink(200,line,{time:0,scale,reduced:true}),reducedB=ink.ink(200,line,{time:20,scale,reduced:true});assert.equal(reducedA.alpha,reducedB.alpha);assert.equal(reducedA.tip,0);
const head=two.head,nearHead=ink.ink((head-two.tail*.10+period)%period,line,{time:clock.time,scale}),nearTail=ink.ink((head-two.tail*.90+period)%period,line,{time:clock.time,scale});assert(nearHead.alpha>nearTail.alpha+.1,'wake darkens toward its leading end and fades downstream behind it');
const slow=ink.ink(200,line,{scale}),fast=ink.ink(200,{...line,speed:24},{scale});assert(fast.pace>slow.pace,'actual wind still ranks visual speeds');
for(const phase of [.12,.36,.8])for(const gust of [3,12,36]){
 const gustLine={...line,phase,gust},period=ink.passage(gustLine,{scale}).period;let last=ink.passage(gustLine,{scale,time:0}).head;
 for(let time=.5;time<1500;time+=.5){const p=ink.passage(gustLine,{scale,time}),advance=(p.head-last+period)%period;assert(advance>0&&advance<25,'gust easing always travels forward without phase jumps');last=p.head;}
}
const widths=new Set();for(let distance=0;distance<line.length;distance+=7)for(const phase of [.36,.8]){const l={...line,phase},v=ink.ink(distance,l,{scale,time:29});widths.add(v.width);assert(v.alpha>=v.base&&v.alpha<1);}
assert(widths.size<=5,'variable pencil pressure remains within the batching budget');
const l={...line,phase:.8,gust:24},prepared=ink.passage(l,{scale,time:29});assert.deepEqual(ink.ink(777,l,{scale,time:29}),ink.ink(777,l,{scale,prepared}),'per-line preparation preserves the exact visual result');
const outside=(prepared.head+prepared.period*.1)%prepared.period,quiet=ink.ink(outside,l,{scale,prepared,near:2});assert.equal(quiet.alpha,quiet.base,'paper emphasis never lights the static path between moving passages');
console.log(JSON.stringify({passed:true,countryLowWindPixelsPerSecond:pixels,checks:['visible low-speed drift at country scale','phase continuity on zoom','smooth velocity adaptation','reduced motion static ink','tapered moving wake','weather speed ranking','positive integrated gust velocity','five-width pressure budget','per-line preparation exact parity']}));
