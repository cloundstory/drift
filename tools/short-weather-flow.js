/* Local study only. Forecast samples are separate from visual stream density. */
(function(root){
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const meshes=new WeakMap();
 function mesh(data){
  if(meshes.has(data))return meshes.get(data);
  const step=.05,bins=new Map();
  const triangles=data.triangles.map(ids=>{
   const [a,b,c]=ids.map(i=>data.points[i]);
   const den=(b.lat-c.lat)*(a.lng-c.lng)+(c.lng-b.lng)*(a.lat-c.lat);
   const t={ids,a,b,c,den};
   for(let y=Math.floor(Math.min(a.lat,b.lat,c.lat)/step);y<=Math.floor(Math.max(a.lat,b.lat,c.lat)/step);y++)for(let x=Math.floor(Math.min(a.lng,b.lng,c.lng)/step);x<=Math.floor(Math.max(a.lng,b.lng,c.lng)/step);x++){const key=y+':'+x;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(t);}
   return t;
  });
  const out={bins,step,triangles};meshes.set(data,out);return out;
 }
 function nativeSampler(data,hour){
  if(!Number.isFinite(hour)||hour<0||hour>data.times.length-1)return ()=>null;
  const lo=Math.floor(hour),hi=Math.min(data.times.length-1,lo+1),ft=hour-lo,grid=mesh(data),a=data.slices[lo],b=data.slices[hi];
  const values=data.points.map((_,i)=>({e:(a.u[i]*(1-ft)+b.u[i]*ft)*3.6,n:(a.v[i]*(1-ft)+b.v[i]*ft)*3.6,rain:a.rain[i]*(1-ft)+b.rain[i]*ft}));
  return p=>{
   if(!p||![p.lat,p.lng].every(Number.isFinite))return null;
   const candidates=grid.bins.get(Math.floor(p.lat/grid.step)+':'+Math.floor(p.lng/grid.step))||[];
   for(const t of candidates){
    const wa=((t.b.lat-t.c.lat)*(p.lng-t.c.lng)+(t.c.lng-t.b.lng)*(p.lat-t.c.lat))/t.den;
    const wb=((t.c.lat-t.a.lat)*(p.lng-t.c.lng)+(t.a.lng-t.c.lng)*(p.lat-t.c.lat))/t.den,wc=1-wa-wb;
    if(Math.min(wa,wb,wc)<-1e-8)continue;
    const v=t.ids.map(i=>values[i]),out={};for(const k of ['e','n','rain'])out[k]=v[0][k]*wa+v[1][k]*wb+v[2][k]*wc;
    out.rain=Math.max(0,out.rain);out.spd=Math.hypot(out.e,out.n);
    // Gust/cloud are absent in this capture. Do not invent an extra gust force.
    out.gust=out.spd;out.cloud=0;out.gustKnown=false;out.cloudKnown=false;return out;
   }
   return null;
  };
 }
 function sample(data,p,hour){
  if(data?.kind==='tmd-native-grid')return nativeSampler(data,hour)(p);
  if(!data||!p||![p.lat,p.lng,hour].every(Number.isFinite)||hour<0||hour>data.times.length-1)return null;
  const row=(p.lat-data.lat0)/data.step,col=(p.lng-data.lng0)/data.step;
  if(row< -1e-8||col< -1e-8||row>data.size-1+1e-8||col>data.size-1+1e-8)return null;
  const i=clamp(row,0,data.size-1),j=clamp(col,0,data.size-1);
  const i0=Math.floor(i),j0=Math.floor(j),i1=Math.min(data.size-1,i0+1),j1=Math.min(data.size-1,j0+1),u=i-i0,v=j-j0;
  const t0=Math.floor(hour),t1=Math.min(data.times.length-1,t0+1),ft=hour-t0,out={};
  for(const key of ['e','n','gust','rain','cloud']){
   const at=(r,c)=>(data.slices[t0][r*data.size+c][key]??0)*(1-ft)+(data.slices[t1][r*data.size+c][key]??0)*ft;
   out[key]=(at(i0,j0)*(1-u)+at(i1,j0)*u)*(1-v)+(at(i0,j1)*(1-u)+at(i1,j1)*u)*v;
  }
  out.spd=Math.hypot(out.e,out.n);return out;
 }
 // Speed changes the pace, not the topology. A zero vector has no moving trace.
 function pulse({time,speed,phase,length,reduced}){
  if(speed<.5||length<=0)return null;
  const pixelsPerSecond=clamp(speed*1.8,4,42),tail=clamp(25+speed*1.5,25,58);
  const head=reduced?length*.57:((time*pixelsPerSecond+phase*(length+tail))%(length+tail));
  return {head,tail,speed:pixelsPerSecond};
 }
 function traceAlpha(distance,pulse,length){
  if(!pulse)return 0;
  const behind=pulse.head-distance;
  if(behind<0||behind>pulse.tail)return 0;
  const body=Math.sin(Math.PI*(1-behind/pulse.tail))**.75;
  return body*clamp(distance/14)*clamp((length-distance)/14);
 }
 // Fade the display at the known-data boundary; never extrapolate weather.
 function coverageWeight(data,p){
  const r=(p.lat-data.lat0)/data.step,c=(p.lng-data.lng0)/data.step;
  const t=clamp(Math.min(r,c,data.size-1-r,data.size-1-c)/1.4);return t*t*(3-2*t);
 }
 function contextualSample(fine,context,p,hour){
  const local=sample(fine,p,hour),start=Date.parse(fine.times[0]+'Z'),time=start+hour*3600000;
  const coarseHour=(time-Date.parse(context.times[0]+'Z'))/(Date.parse(context.times[1]+'Z')-Date.parse(context.times[0]+'Z'));
  const broad=sample(context,p,coarseHour);
  if(!broad)return local;if(!local)return broad;
  const weight=coverageWeight(fine,p),out={};for(const k of ['e','n','gust','rain','cloud'])out[k]=broad[k]*(1-weight)+local[k]*weight;
  out.spd=Math.hypot(out.e,out.n);return out;
 }
 function sampler(fine,context,hour){
  if(fine?.kind==='tmd-native-grid')return nativeSampler(fine,hour);
  const time=Date.parse(fine.times[0]+'Z')+hour*3600000;
  const coarseHour=(time-Date.parse(context.times[0]+'Z'))/(Date.parse(context.times[1]+'Z')-Date.parse(context.times[0]+'Z'));
  const prepare=(data,h)=>{
   if(h<0||h>data.times.length-1)return ()=>null;
   const lo=Math.floor(h),hi=Math.min(data.times.length-1,lo+1),ft=h-lo;
   const cells=data.slices[lo].map((v,i)=>{const out={};for(const k of ['e','n','rain','gust','cloud'])out[k]=(v[k]??0)*(1-ft)+(data.slices[hi][i][k]??0)*ft;return out;});
   return p=>{
    const row=(p.lat-data.lat0)/data.step,col=(p.lng-data.lng0)/data.step;
    if(row< -1e-8||col< -1e-8||row>data.size-1+1e-8||col>data.size-1+1e-8)return null;
    const r=clamp(row,0,data.size-1),c=clamp(col,0,data.size-1),r0=Math.floor(r),c0=Math.floor(c),r1=Math.min(data.size-1,r0+1),c1=Math.min(data.size-1,c0+1),u=r-r0,v=c-c0;
    const a=cells[r0*data.size+c0],b=cells[r1*data.size+c0],cc=cells[r0*data.size+c1],d=cells[r1*data.size+c1],out={};
    for(const k of ['e','n','rain','gust','cloud'])out[k]=(a[k]*(1-u)+b[k]*u)*(1-v)+(cc[k]*(1-u)+d[k]*u)*v;
    out.spd=Math.hypot(out.e,out.n);return out;
   };
  };
  const near=prepare(fine,hour),far=prepare(context,coarseHour);
  return p=>{const a=near(p),b=far(p);if(!b)return a;if(!a)return b;const w=coverageWeight(fine,p),out={};for(const k of ['e','n','rain','gust','cloud'])out[k]=a[k]*w+b[k]*(1-w);out.spd=Math.hypot(out.e,out.n);return out;};
 }
 const api={sample,pulse,traceAlpha,coverageWeight,contextualSample,sampler,nativeSampler};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftShortWeather=api;
})(typeof globalThis==='object'?globalThis:this);
