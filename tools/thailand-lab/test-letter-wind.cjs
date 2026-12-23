'use strict';
const assert=require('node:assert/strict'),geo=require('./map-projection.js'),layout=require('./journey-layout.js'),paper=require('./paper-motion.js');
const a={lat:13.756,lng:100.501},b={lat:14.353,lng:100.568},distance=geo.distance(a,b);
for(const progress of [.01,.05,.45,.95]){
 const trail=layout.travelled(a,b,progress,geo);assert(trail.length>1);
 for(const p of trail)assert(geo.distance(a,p)<=distance*progress+1e-7,'trail never exposes a future portion of the route');
 assert(geo.distance(trail.at(-1),geo.mix(a,b,progress))<1e-7,'trail ends at current journey progress');
}
assert.deepEqual(layout.travelled(a,b,0,geo),[]);assert.deepEqual(layout.travelled(a,b,1,geo),[],'original app hides trail on arrival');
const size=paper.presentation(3),center={x:195,y:280};
for(const wind of [{e:15,n:0},{e:-9,n:12},{e:0,n:-15}])for(let time=0;time<15;time+=.2){
 const args={center,size,wind,time,motion:{kick:.2,flap:time*2}},result=paper.supportStrokes(args),speed=Math.hypot(wind.e,wind.n);
 assert.deepEqual(result,paper.supportStrokes(args),'strokes deterministic, no frame randomness');assert(result.segments.length<=54,'bounded local work');
 for(const s of result.segments){const dx=s.b.x-s.a.x,dy=s.b.y-s.a.y;assert(dx*wind.e/speed-dy*wind.n/speed>0,'strokes follow the local weather travel direction');assert(s.alpha>0&&s.alpha<1);assert(Math.hypot(s.b.x-center.x,s.b.y-center.y)<120,'support wind remains local');}
}
assert.deepEqual(paper.supportStrokes({center,size,wind:{e:0,n:0}}).segments,[],'calm weather gets no invented sending wind');
assert.deepEqual(paper.supportStrokes({center,size,wind:{e:15,n:0},reduced:true}).segments,[]);
console.log(JSON.stringify({passed:true,checks:['past progress only','tip at current position','trail hidden on arrival','real wind direction in three quadrants','deterministic bounded local artwork','calm and reduced motion respected']}));
