/* Original pencil rain grammar on the flat map; weather stays in the native sampler. */
(function(root){
 'use strict';const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),hash=n=>{const x=Math.sin(n*12.9898)*43758.5453;return x-Math.floor(x);};
 const LAYERS=[[-28,.10,.55,.85,0,0],[-28,.22,.60,.45,.50,991],[-13,.30,.70,.40,.25,557],[46,.55,.80,.35,0,313],[-28,1.20,1.50,.50,.25,137],[13,2.50,2.50,.50,.75,701]];
 function smooth(v,a,b){const t=clamp((v-a)/(b-a));return t*t*(3-2*t);}
 function life(u){return smooth(u,0,.28)*(1-smooth(u,.5,1));}
 function mix(a,b,t){return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};}
 function* buildSteps({sample,geo,bounds,camera,width,height}){
  const top=geo.project({lat:bounds.north,lng:bounds.west}),bottom=geo.project({lat:bounds.south,lng:bounds.east}),scale=camera.scale,latitude=geo.unproject(camera.center).lat;
  const step=3*Math.pow(2,clamp(Math.round(Math.log2(18*Math.cos(latitude*Math.PI/180)/scale/3)),0,4))/Math.cos(latitude*Math.PI/180),hatch=[],fall=[];
  const x0=Math.max(top.x,camera.center.x-width/(2*scale)-step),x1=Math.min(bottom.x,camera.center.x+width/(2*scale)+step),y0=Math.max(bottom.y,camera.center.y-height/(2*scale)-step),y1=Math.min(top.y,camera.center.y+height/(2*scale)+step);let sampled=0,wet=0,maxRain=0;
  // The old renderer fills with close parallel passes, not isolated scratches.
  // More drawing samples interpolate the same forecast; they add no weather cells.
  const crossStep=step*46/340;
  if(x1>=x0&&y1>=y0)for(const [angle,threshold,gain,base,offset,layerSeed]of LAYERS){
   const rad=angle*Math.PI/180,ca=Math.cos(rad),sa=Math.sin(rad),corners=[[x0,y0],[x0,y1],[x1,y0],[x1,y1]],us=corners.map(([x,y])=>x*ca+y*sa),vs=corners.map(([x,y])=>-x*sa+y*ca);
   for(let row=Math.floor(Math.min(...vs)/crossStep);row<=Math.ceil(Math.max(...vs)/crossStep);row++){for(let col=Math.floor(Math.min(...us)/step);col<=Math.ceil(Math.max(...us)/step);col++){
    if(col%8===0)yield;
    const seed=row*131.7+col*7.3+layerSeed,u=(col+.5)*step,v=(row+.5+offset)*crossStep,a={x:u*ca-v*sa,y:u*sa+v*ca};if(a.x<x0||a.x>x1||a.y<y0||a.y>y1)continue;
    const w=sample(geo.unproject(a));if(!w||w.rain<threshold)continue;
    const d=base+(1-base)*Math.min(1,Math.pow((w.rain-threshold)/gain,.7));if(hash(seed)>d)continue;
    const tilt=rad+(hash(seed*1.7)-.5)*.06,length=step*(1.5+hash(seed*3.1)*.8),end={x:a.x+Math.cos(tilt)*length,y:a.y+Math.sin(tilt)*length};
    // Shorten the stroke at the dry edge instead of drawing into an empty cell.
    let extent=0;for(let i=1;i<=6;i++){const q=sample(geo.unproject(mix(a,end,i/6)));if(!q||q.rain<.03)break;extent=i/6;}
    if(extent)hatch.push({a,b:mix(a,end,extent),w:.5+.5*d});
   }yield;}
  }
  for(let row=Math.floor(y0/step);row<=Math.ceil(y1/step);row++){for(let col=Math.floor(x0/step);col<=Math.ceil(x1/step);col++){
   if(col%4===0)yield;
   const seed=row*97+col*31,p={x:(col+.5+(hash(seed*3.3)-.5)*.7)*step,y:(row+.5+(hash(seed*7.7)-.5)*.7)*step},w=sample(geo.unproject(p));sampled++;if(!w||w.rain<.03)continue;wet++;maxRain=Math.max(maxRain,w.rain);
   if(w.rain<.62||Math.hypot(w.e,w.n)<.5)continue;
   const d=clamp((w.rain-.62)/1.3);if(hash(seed)> .30+.55*d)continue;
   const speed=Math.hypot(w.e,w.n),length=step*4.4,e=w.e/speed,n=w.n/speed,a={x:p.x-e*length*.5,y:p.y-n*length*.5},b={x:p.x+e*length*.5,y:p.y+n*length*.5},intervals=[];let begin=null;
   // Clip each rail to actual rainy samples once; playback does no provider work.
   for(let i=0;i<=32;i++){const u=i/32,q=sample(geo.unproject(mix(a,b,u))),valid=q&&q.rain>=.03;if(valid&&begin===null)begin=u;if((!valid||i===32)&&begin!==null){const end=valid?u:(i-1)/32;if(end>begin)intervals.push([begin,end]);begin=null;}}
   if(intervals.length)fall.push({a,b,intervals,sp:.28+.22*hash(seed*9.1),ph:hash(seed*11.3),w:.5+.5*d});
  }yield;}
  return {hatch,fall,stats:{sampled,wet,maxRain,stepKm:step*Math.cos(latitude*Math.PI/180),hatches:hatch.length,rainTracks:fall.length}};
 }
 function draw(ctx,marks,{screenProjected,time,reduced,dark,hatch=true,fall=true}){
  if(!marks)return;ctx.save();ctx.lineCap='round';ctx.lineWidth=.85;
  if(hatch)for(const h of marks.hatch){const a=screenProjected(h.a),b=screenProjected(h.b);ctx.strokeStyle=`rgba(${dark?'168,185,183':'57,70,77'},${.85*h.w*.17})`;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
  ctx.lineWidth=.95;
  if(fall)for(const track of marks.fall){const u=((reduced?0:time)*track.sp+track.ph)%1,alpha=Math.min(.38,track.w*life(u)*.46);if(alpha<=.008)continue;ctx.strokeStyle=`rgba(${dark?'202,216,221':'67,91,103'},${alpha})`;
   for(const [start,end] of track.intervals){const lo=Math.max(start,u-.17,0),hi=Math.min(end,u);if(hi<=lo)continue;const a=screenProjected(mix(track.a,track.b,lo)),b=screenProjected(mix(track.a,track.b,hi));ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
  }ctx.restore();
 }
 function build(options){const job=buildSteps(options);let step;do{step=job.next();}while(!step.done);return step.value;}
 const api={build,buildSteps,draw,life,mix};if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftMapRain=api;
})(typeof globalThis==='object'?globalThis:this);
