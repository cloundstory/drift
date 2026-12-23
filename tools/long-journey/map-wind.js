/* Study-only continuous streamlines. Actual U/V determine every turn. */
(function(root){
 'use strict';
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),hash=n=>{const v=Math.sin(n*12.9898)*43758.5453;return v-Math.floor(v);};
 function* buildSteps({sample,geo,camera,width,height,bounds,fieldSpacing,fieldNear,geometryScale=3.3666666666666667,maxLines=150}){
  // A weather field has one geographic geometry, independent of its viewport.
  const scale=bounds?geometryScale:camera.scale,stepPx=4,spacing=fieldSpacing||46/scale,near=fieldNear||18/scale,pad=36/scale;
  const top=bounds&&geo.project({lat:bounds.north,lng:bounds.west}),bottom=bounds&&geo.project({lat:bounds.south,lng:bounds.east});
  const box=bounds?{left:top.x,right:bottom.x,bottom:bottom.y,top:top.y}:{left:camera.center.x-width/(2*scale)-pad,right:camera.center.x+width/(2*scale)+pad,bottom:camera.center.y-height/(2*scale)-pad,top:camera.center.y+height/(2*scale)+pad};
  const inside=p=>p.x>=box.left&&p.x<=box.right&&p.y>=box.bottom&&p.y<=box.top;
  const seeds=[],lines=[],occupied=new Map(),reasons={data:0,calm:0,viewport:0,loop:0,limit:0};let reads=0,rejected=0;
  const read=p=>{reads++;const w=sample(p);return w&&[w.e,w.n].every(Number.isFinite)?w:null;};
  const cell=p=>[Math.floor(p.x/near),Math.floor(p.y/near)];
  const crowded=p=>{const [x,y]=cell(p);for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++)for(const q of occupied.get(i+':'+j)||[])if(Math.hypot(p.x-q.x,p.y-q.y)<near)return true;return false;};
  const remember=p=>{const [x,y]=cell(p),key=x+':'+y;if(!occupied.has(key))occupied.set(key,[]);occupied.get(key).push(p);};
  for(let row=Math.floor(box.bottom/spacing);row<=Math.ceil(box.top/spacing);row++)for(let col=Math.floor(box.left/spacing);col<=Math.ceil(box.right/spacing);col++){
   const seed=row*41+col*19,p={x:(col+.5+(hash(seed)-.5)*.4)*spacing,y:(row+.5+(hash(seed*3.1)-.5)*.4)*spacing};if(inside(p))seeds.push({p,seed,order:hash(seed*7.7)});
  }
  seeds.sort((a,b)=>a.order-b.order);
  const maxSteps=bounds?Math.min(640,Math.ceil(Math.max(box.right-box.left,box.top-box.bottom)*scale/stepPx)):Math.min(320,Math.ceil(Math.max(width,height)/stepPx));
  function* trace(start,sign){
   let p=start,speedSum=0,gustSum=0,count=0;const pts=[],visited=new Map();let reason='limit';
   for(let k=0;k<maxSteps;k++){
    if(k%16===0)yield;
    const projected=geo.project(p);if(!inside(projected)){reason='viewport';break;}
    const w=read(p);if(!w){reason='data';break;}const speed=Math.hypot(w.e,w.n);if(speed<.5){reason='calm';break;}
    const key=Math.round(projected.x/(stepPx/scale))+':'+Math.round(projected.y/(stepPx/scale)),lastVisit=visited.get(key);if(lastVisit!==undefined&&k-lastVisit>4){reason='loop';break;}visited.set(key,k);
    pts.push(projected);speedSum+=speed;gustSum+=Number.isFinite(w.gust)?Math.max(speed,w.gust):speed;count++;
    // Midpoint integration avoids the angular corners of forward Euler paths.
    // Mercator preserves local angles, so normalized e/n are its tangent.
    const step=stepPx/scale,mid=geo.unproject({x:projected.x+sign*w.e/speed*step*.5,y:projected.y+sign*w.n/speed*step*.5}),mw=read(mid);
    if(!mw){reason='data';break;}if(Math.hypot(mw.e,mw.n)<.5){reason='calm';break;}
    const ms=Math.hypot(mw.e,mw.n);p=geo.unproject({x:projected.x+sign*mw.e/ms*step,y:projected.y+sign*mw.n/ms*step});
   }
   return {pts,speedSum,gustSum,count,reason};
  }
  for(const {p,seed}of seeds){
   yield;
   if(crowded(p)){rejected++;continue;}const start=geo.unproject(p),w=read(start);if(!w||Math.hypot(w.e,w.n)<.5)continue;
   const backward=yield* trace(start,-1),forward=yield* trace(start,1),points=backward.pts.reverse().slice(0,-1).concat(forward.pts);if(points.length<14)continue;
   const probes=points.filter((_,i)=>i%4===0);if(probes.filter(crowded).length>probes.length*.45){rejected++;continue;}
   const distance=[0];for(let i=1;i<points.length;i++)distance[i]=distance[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
   if(distance.at(-1)*scale<60)continue;
   for(const q of probes)remember(q);reasons[backward.reason]++;reasons[forward.reason]++;
   lines.push({id:rowId(p),points,distance,length:distance.at(-1),speed:(backward.speedSum+forward.speedSum)/(backward.count+forward.count),gust:(backward.gustSum+forward.gustSum)/(backward.count+forward.count),phase:hash(seed*11.3),flowScale:scale});
   if(lines.length>=maxLines)break;
  }
  const lengths=lines.map(l=>l.length*scale).sort((a,b)=>a-b);
  return {lines,stats:{anchored:!!bounds,seeds:seeds.length,reads,lines:lines.length,rejected,endReasons:reasons,medianPixels:lengths[Math.floor(lengths.length/2)]||0,maxPixels:lengths.at(-1)||0}};
 }
 const rowId=p=>p.x.toFixed(6)+':'+p.y.toFixed(6);
 function visibleSegments(lines,camera,width,height){
  const project=p=>({x:width/2+(p.x-camera.center.x)*camera.scale,y:height/2-(p.y-camera.center.y)*camera.scale}),visible=[];
  for(const line of lines){const segments=[],flowScale=line.flowScale||camera.scale;let previous=project(line.points[0]);
   for(let i=1;i<line.points.length;i++){const p=project(line.points[i]);if(i<line.points.length-1&&Math.hypot(p.x-previous.x,p.y-previous.y)<3)continue;
    if(Math.max(previous.x,p.x)>=-4&&Math.min(previous.x,p.x)<=width+4&&Math.max(previous.y,p.y)>=-4&&Math.min(previous.y,p.y)<=height+4)segments.push({a:previous,b:p,d:line.distance[i]*flowScale,p:line.points[i]});
    previous=p;
   }
   if(segments.length)visible.push({id:line.id,segments,length:line.length*flowScale,speed:line.speed,gust:line.gust,phase:line.phase,detail:line.detail});
  }return visible;
 }
 function alpha(distance,{length,time,speed,phase,reduced}){
  const edge=clamp(distance/30,0,1)*clamp((length-distance)/30,0,1);
  const tail=clamp(length*.34,85,180),pace=clamp(speed*1.8,4,42),head=reduced?length*.57:(time*pace+phase*(length+tail))%(length+tail),behind=head-distance;
  const pulse=behind>=0&&behind<=tail?Math.sin(Math.PI*(1-behind/tail))**.75:0;
  return edge*(.065+.20*pulse);
 }
 function build(options){const job=buildSteps(options);let step;do{step=job.next();}while(!step.done);return step.value;}
 const api={build,buildSteps,visibleSegments,alpha};if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftMapWind=api;
})(typeof globalThis==='object'?globalThis:this);
