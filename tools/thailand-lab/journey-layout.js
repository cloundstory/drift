/* Study-only layout. All distances are km; no fetching or journey mutation. */
(function(root){
 'use strict';const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function camera({distance,span,box,radius}){
   const weight=1-clamp((distance-650)/550,0,1);
   const framed=Math.max(18,span*1.12),chord=2*Math.sin(framed/6371/2);
   return {weight,zoom:clamp(.56*box/(chord*radius),1,520),framed};
 }
 function focusError(g,target){let dy=target.y-g.rotY;while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;return g.R*Math.hypot(dy,target.x-g.rotX);}
 function storyComposition({width,height,span,radius}){
   const compact=width<600;
   return {globeX:width*(compact?.46:.42),globeY:height*.54,zoom:Math.min(width*.43,height*.43)/radius,
     x:width*(compact?.52:.59),y:height*.45,scale:Math.min(width*.58,height*.53)/Math.max(18,span*1.12),paper:Math.min(compact?91:108,Math.max(58,height*.27))};
 }
 function coordinates(p,mid,bearing,geo){
   const d=geo.distance(mid,p),angle=(geo.bearing(mid,p)-bearing)*Math.PI/180;
   return {along:d*Math.cos(angle),across:d*Math.sin(angle)};
 }
 function point(along,across,mid,bearing,geo){
   const c=geo.destination(mid,along>=0?bearing:bearing+180,Math.abs(along));
   return geo.destination(c,bearing+90,across);
 }
 // A separate local view field; never reinterpret a recorded v4 field's bounds.
 function fieldPlan({a,b,local},geo){
   const distance=geo.distance(a,b),mid=geo.destination(a,geo.bearing(a,b),distance*.5),bearing=geo.bearing(a,b);
   const half=local?clamp(distance*.65+15,30,450):clamp(distance*1.1,750,6000);
   const size=local?Math.min(15,Math.max(7,2*Math.ceil(half/25)+1)):15;
   const points=[];for(let i=0;i<size;i++)for(let j=0;j<size;j++)points.push(point((i/(size-1)*2-1)*half,(j/(size-1)*2-1)*half,mid,bearing,geo));
   return {mid,bearing,half,size,points,spacing:2*half/(size-1)};
 }
 // Analytic synthetic fixture sampled at actual geographic coordinates.
 // Both scales sample the same function; this is not measured weather.
 function fixtureWind(p,tf,reference,geo){
   const q=coordinates(p,reference,0,geo),u=q.across,v=q.along;
   const speed=14+3*Math.sin(u/45+tf*.4)+2*Math.cos(v/36-tf*.3);
   const from=215+16*Math.sin(u/55+v/48+tf*.25);
   const quantSpeed=Math.round(speed/2)*2,angle=(Math.round(from/5.625)*5.625+180)*Math.PI/180;
   return {e:Math.sin(angle)*quantSpeed,n:Math.cos(angle)*quantSpeed,spd:quantSpeed};
 }
 function fixtureField(plan,reference,geo){return {...plan,slices:[0,.5,1].map(tf=>plan.points.map(p=>fixtureWind(p,tf,reference,geo)))};}
 function fieldSample(field,p,tf,geo){
   const q=coordinates(p,field.mid,field.bearing,geo);if(Math.abs(q.along)>field.half||Math.abs(q.across)>field.half)return null;
   const size=field.size,i=clamp((q.along/field.half+1)*.5*(size-1),0,size-1),j=clamp((q.across/field.half+1)*.5*(size-1),0,size-1);
   const i0=Math.floor(i),i1=Math.min(size-1,i0+1),j0=Math.floor(j),j1=Math.min(size-1,j0+1),fi=i-i0,fj=j-j0;
   const u=clamp(tf,0,1)*2,t0=Math.floor(u),t1=Math.min(2,t0+1),ft=u-t0;
   const result={};for(const k of ['e','n','spd']){
     const at=(r,c)=>field.slices[t0][r*size+c][k]*(1-ft)+field.slices[t1][r*size+c][k]*ft;
     result[k]=(at(i0,j0)*(1-fi)+at(i1,j0)*fi)*(1-fj)+(at(i0,j1)*(1-fi)+at(i1,j1)*fi)*fj;
   }return result;
 }
 function streams({center,mid,bearing,alongLimit,acrossLimit,halfView,kmPerPixel,rows=11,cols=9,sample,spacing,spacingAcross=spacing,acceptSeed,confidence,shortStrokes=false,maxSteps=34},geo){
   const c=coordinates(center,mid,bearing,geo),pad=halfView*1.22;
   const loA=Math.max(-alongLimit,c.along-pad),hiA=Math.min(alongLimit,c.along+pad);
   const loC=Math.max(-acrossLimit,c.across-pad),hiC=Math.min(acrossLimit,c.across+pad);
   const lines=[];let outside=0,samples=0;
   if(loA>=hiA||loC>=hiC)return {lines,outside,samples};
   const inside=p=>{const q=coordinates(p,mid,bearing,geo);return Math.abs(q.along)<=alongLimit*.999&&Math.abs(q.across)<=acrossLimit*.999;};
   const step=kmPerPixel*(shortStrokes?4:5),steps=Math.min(72,Math.max(8,maxSteps));
   const seeds=[];
   if(spacing){
     for(let i=Math.floor(loA/spacing);i<=Math.ceil(hiA/spacing);i++)for(let j=Math.floor(loC/spacingAcross);j<=Math.ceil(hiC/spacingAcross);j++){
       const seed=i*41+j*19;
       const p=point(i*spacing+Math.sin(seed*1.71)*spacing*.22,j*spacingAcross+Math.cos(seed*.91)*Math.min(spacingAcross,acrossLimit)*.22,mid,bearing,geo);
       if(inside(p)&&(!acceptSeed||acceptSeed(p)))seeds.push(p);
     }
   }else for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
     const seed=i*41+j*19,ja=Math.sin(seed*1.71)*.28,jc=Math.cos(seed*.91)*.28;
     seeds.push(point(loA+(i+.5+ja)/rows*(hiA-loA),loC+(j+.5+jc)/cols*(hiC-loC),mid,bearing,geo));
   }
   if(seeds.length>rows*cols){const ordered=seeds.map(p=>({p,d:geo.distance(p,center)})).sort((a,b)=>a.d-b.d);seeds.splice(0,seeds.length,...ordered.slice(0,rows*cols).map(x=>x.p));}
   for(const seed of seeds){
     let p=seed;
     const pts=[];let speed=0;
     const length=shortStrokes?8+Math.floor((Math.sin(seed.lat*170+seed.lng*81)+1)*4):steps;
     for(let k=0;k<length;k++){
       if(!inside(p)){outside++;break;}
       const w=sample(p);samples++;
       if(!w)break;const sp=Math.hypot(w.e,w.n);if(!Number.isFinite(sp)||sp<.5)break;
       pts.push(p);speed=Math.max(speed,sp);
       p=geo.destination(p,Math.atan2(w.e,w.n)*180/Math.PI,step);
     }
     if(pts.length>3){
       pts.w=.66*(confidence?confidence(seed):1);pts.spd=speed;lines.push(pts);
     }
   }
   return {lines,outside,samples};
 }
 // Match the original app's trailUpto visibility rule: travelled progress
 // only, no future segment; hide the trail once the journey has arrived.
 function travelled(a,b,progress,geo){
  const end=clamp(progress,0,1);if(end===0||end===1)return [];
  const count=Math.max(1,Math.ceil(end*50));return Array.from({length:count+1},(_,i)=>geo.mix(a,b,end*i/count));
 }
 // Isolated adaptation of index.html driftRun, posAt and letterState.
 // The selected forecast slice is frozen for this study: drawing and route
 // read exactly the same sampler. These are product rules, not paper physics.
 const TRAVEL={speed:20000/48,gain:10,steps:1600,segs:12};
 // One shared playback rate preserves differences between departure times.
 const PREVIEW_RATE=120;
 const previewHours=seconds=>Math.max(0,seconds)*PREVIEW_RATE/3600;
 const previewSeconds=journey=>journey.hours*3600/PREVIEW_RATE;
 function holdHours(gust){
  if(!Number.isFinite(gust)||gust<50)return 0;
  const moderate=g=>clamp((g-50)/9+.5,.5,6);
  return gust<95?moderate(gust):clamp((gust-95)/9+moderate(95),moderate(95),12);
 }
 function pathPosition(journey,progress,geo){
  const want=clamp(progress,0,1)*journey.length;let lo=0,hi=journey.points.length-1;
  while(lo<hi-1){const m=(lo+hi)>>1;if(journey.cumulative[m]<=want)lo=m;else hi=m;}
  const span=journey.cumulative[hi]-journey.cumulative[lo];
  return geo.mix(journey.points[lo],journey.points[hi],span?(want-journey.cumulative[lo])/span:0);
 }
 function buildJourney(a,b,sample,geo){
  const direct=geo.distance(a,b),dt=clamp(direct/TRAVEL.speed/100,.0005,.3),near=clamp(direct*.04,.5,60),points=[{...a}],legT=Array(TRAVEL.segs).fill(0);
  let p={...a},elapsed=0,far=0,capped=false,missing=0;
  for(let i=0;i<TRAVEL.steps;i++){
   const left=geo.distance(p,b);if(left<near)break;
   const w=sample(p);if(!w)missing++;const angle=geo.bearing(p,b)*Math.PI/180;
   const e=Math.sin(angle)*TRAVEL.speed+(w?.e||0)*TRAVEL.gain,n=Math.cos(angle)*TRAVEL.speed+(w?.n||0)*TRAVEL.gain,speed=Math.hypot(e,n),step=Math.min(speed*dt,left),used=step/Math.max(1,speed);
   far=Math.max(far,direct?(direct-left)/direct:0);legT[clamp(Math.floor(far*TRAVEL.segs),0,TRAVEL.segs-1)]+=used;
   p=geo.destination(p,Math.atan2(e,n)*180/Math.PI,step);elapsed+=used;points.push(p);if(i===TRAVEL.steps-1)capped=true;
  }
  const gap=geo.distance(p,b);legT[TRAVEL.segs-1]+=gap/TRAVEL.speed;elapsed+=gap/TRAVEL.speed;points.push({...b});
  if(legT.some(v=>v<=0))legT.fill(elapsed/TRAVEL.segs);
  const cumulative=[0];for(let i=1;i<points.length;i++)cumulative.push(cumulative[i-1]+geo.distance(points[i-1],points[i]));
  const journey={points,cumulative,length:cumulative.at(-1),direct,capped,missing};
  const base=Math.max(6*Math.min(1,Math.sqrt(direct/600)),direct/TRAVEL.speed);let factor=direct?Math.max(1,base/(direct/TRAVEL.speed)):1;
  const holds=legT.map((_,i)=>holdHours(sample(pathPosition(journey,(i+.5)/TRAVEL.segs,geo))?.gust));
  const raw=elapsed*factor+holds.reduce((s,v)=>s+v,0);if(raw>0&&raw<.5)factor*=.5/raw;
  journey.legs=legT.map((duration,i)=>({duration:duration*factor,hold:holds[i]}));
  journey.hours=journey.legs.reduce((s,l)=>s+l.duration+l.hold,0);journey.holdHours=holds.reduce((s,v)=>s+v,0);
  return journey;
 }
 function journeyState(journey,elapsed,geo){
  let accumulated=0,progress=0,parked=false,legIndex=0;
  for(let i=0;i<journey.legs.length;i++){
   const leg=journey.legs[i];legIndex=i;
   if(elapsed<accumulated+leg.duration){progress=(i+clamp((elapsed-accumulated)/Math.max(1e-10,leg.duration),0,1))/journey.legs.length;break;}
   accumulated+=leg.duration;progress=(i+1)/journey.legs.length;
   if(elapsed<accumulated+leg.hold){parked=true;break;}accumulated+=leg.hold;
  }
  const arrived=elapsed>=journey.hours;
  return {progress,parked,arrived,legIndex,position:pathPosition(journey,progress,geo),remaining:Math.max(0,journey.hours-elapsed)};
 }
 function journeyTrail(journey,progress,geo,arrived=progress>=1){
  if(progress<=0||arrived)return [];const want=clamp(progress,0,1)*journey.length,out=[];
  for(let i=0;i<journey.points.length&&journey.cumulative[i]<=want;i++)out.push(journey.points[i]);
  const tip=pathPosition(journey,progress,geo);if(!out.length||geo.distance(out.at(-1),tip)>1e-8)out.push(tip);return out;
 }
 const api={camera,focusError,storyComposition,coordinates,fieldPlan,fixtureWind,fixtureField,fieldSample,streams,travelled,buildJourney,journeyState,journeyTrail,pathPosition,holdHours,PREVIEW_RATE,previewHours,previewSeconds};if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftShortLayout=api;
})(typeof globalThis==='object'?globalThis:this);
