(function(){
 'use strict';
 const $=s=>document.querySelector(s),canvas=$('#mapCanvas'),ctx=canvas.getContext('2d'),geo=DriftThaiMap,weather=DriftShortWeather,paper=DriftThaiPaper;
 const A={lat:13.756,lng:100.501},routes={province:{lat:14.353,lng:100.568,name:'อยุธยา'},near:{lat:13.86,lng:100.515,name:'นนทบุรี'}};
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),view={center:{x:0,y:0},scale:1,target:null};
 const params=new URLSearchParams(location.search),legacyWind=params.get('wind')==='legacy',weatherCache=new Map(),nationalHours=new Map(),nationalPending=new Map(),rainHours=new Map(),rainPending=new Map(),localReads={wind:0,rain:0,bytes:0},cacheReads={requests:0,bytes:0};let weatherRevision=0,pencilInk=params.get('ink')!=='plain';
 const profile=params.has('perf')?DriftFrameProfile.create(params.get('probe')==='cpu'?{warmup:5,frames:30}:undefined):null,uncached=params.get('render')==='uncached',profileOutput=profile?document.body.appendChild(document.createElement('output')):null;
 if(profileOutput){profileOutput.id='profileEvidence';profileOutput.style.display='none';}
 const profileBadge=profile?$('main').appendChild(document.createElement('output')):null;
 if(profileBadge){profileBadge.style.cssText='position:absolute;top:14px;left:14px;max-width:95%;padding:9px 12px;border:1px solid #b9c3bd;border-radius:12px;background:rgba(246,246,240,.94);color:#465651;font:12px system-ui;pointer-events:none';profileBadge.textContent='กำลังเตรียมวัดเฟรมเรท…';}
 let frameCosts={},buildCosts={},lastProfileSamples=-1,renderRevision=0,renderCache=null,geometryRevision=0,geometryPending=false,geometryTimer=null,windClock=null,paperFocus=null;
 const taskChannel=new MessageChannel(),taskQueue=[];taskChannel.port1.onmessage=()=>taskQueue.shift()?.();
 const yieldTask=()=>new Promise(resolve=>{taskQueue.push(resolve);taskChannel.port2.postMessage(0);});
 async function warmGeometry(job,revision,costs){
  while(revision===geometryRevision){const at=performance.now();let step;do{step=job.next();if(step.done){costs.maxChunkMs=Math.max(costs.maxChunkMs||0,performance.now()-at);return step.value;}}while(performance.now()-at<5);costs.maxChunkMs=Math.max(costs.maxChunkMs||0,performance.now()-at);await yieldTask();}
  job.return();return null;
 }
 let area=['local','wide','country'].includes(params.get('area'))?params.get('area'):'cache',windStats=null,windField=null,windBuilds=0;
 $('#coverage').value=area;
 $('#windDrawing').value=pencilInk?'pencil':'plain';
 let data,country,sample,polygons=[],width=1,height=1,dark=false,reduced=matchMedia('(prefers-reduced-motion:reduce)').matches,mode='country',hour=0,streams=[],tile=null,rainMarks=null,paperState=null,raf=null,last=0,time=0,reportAt=-1,drag=null;
 let journey=null,journeyBuilds=0,journeyBuildMs=0,journeyState=null,journeyElapsed=0,playing=false;
 const B=()=>routes[$('#route').value],timeline=()=>Number($('#progress').value)/100,progress=()=>journeyState?.progress||0;
 function setPlaying(value){playing=value&&!reduced&&!!journey;$('#playJourney').setAttribute('aria-pressed',String(playing));$('#playJourney').textContent=playing?'หยุดชั่วคราว':journeyState?.arrived?'เล่นอีกครั้ง':'เล่นการเดินทาง';}
 function rebuildJourney(){
  if(!sample)return;const started=performance.now();journey=DriftShortLayout.buildJourney(A,B(),sample,geo);journeyBuildMs=performance.now()-started;journeyBuilds++;
  journeyElapsed=timeline()*journey.hours;journeyState=DriftShortLayout.journeyState(journey,journeyElapsed,geo);paperState=null;setPlaying(false);
 }
 document.body.classList.toggle('mobile',new URLSearchParams(location.search).has('mobile'));
 function screen(p){const q=geo.project(p);return {x:width/2+(q.x-view.center.x)*view.scale,y:height/2-(q.y-view.center.y)*view.scale};}
 function pointAt(x,y,camera=view){return geo.unproject({x:camera.center.x+(x-width/2)/camera.scale,y:camera.center.y-(y-height/2)/camera.scale});}
 function fit(which,instant=false){
  mode=which;const points=which==='country'?polygons.flatMap(p=>p.flat()).map(c=>geo.project({lng:c[0],lat:c[1]})):[geo.project(A),geo.project(B())];
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const dx=Math.max(which==='country'?1:120,x1-x0),dy=Math.max(which==='country'?1:120,y1-y0),pad=which==='country'?44:70;
  const camera={center:{x:(x0+x1)/2,y:(y0+y1)/2},scale:Math.min(Math.max(100,width-pad*2)/dx,Math.max(130,height-pad*2)/dy)};
  if(instant||reduced){view.center=camera.center;view.scale=camera.scale;view.target=null;}else view.target=camera;
  document.querySelectorAll('[data-map-view]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.mapView===which));buildStreams(camera);wake();
 }
 function resize(){
  const box=canvas.getBoundingClientRect();width=box.width;height=box.height;const dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  if(country)fit(mode,true);
 }
 function path(){const p=new Path2D();for(const poly of polygons)for(const ring of poly){for(let i=0;i<ring.length;i++){const q=screen({lng:ring[i][0],lat:ring[i][1]});i?p.lineTo(q.x,q.y):p.moveTo(q.x,q.y);}p.closePath();}return p;}
 function buildTile(){
  const started=performance.now();
  const b=data.rainBounds||data.bounds,cols=clamp(Math.ceil(geo.distance({lat:(b.south+b.north)/2,lng:b.west},{lat:(b.south+b.north)/2,lng:b.east})/3),16,256),rows=clamp(Math.ceil(geo.distance({lat:b.south,lng:b.west},{lat:b.north,lng:b.west})/3),16,256),c=document.createElement('canvas');c.width=cols;c.height=rows;const g=c.getContext('2d'),img=g.createImageData(cols,rows),marks=[];
  const top=geo.project({lat:b.north,lng:b.west}),bottom=geo.project({lat:b.south,lng:b.east});
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
   const p=geo.unproject({x:top.x+(bottom.x-top.x)*(j+.5)/cols,y:top.y+(bottom.y-top.y)*(i+.5)/rows}),w=sample(p);if(!w||w.rain<.03)continue;
   const k=(i*cols+j)*4;img.data[k]=dark?168:57;img.data[k+1]=dark?185:70;img.data[k+2]=dark?183:77;img.data[k+3]=Math.round(Math.min(.30,Math.sqrt(w.rain)*.13)*255);
   const seed=i*97+j*31;if(Math.sin(seed*1.17)>.05)marks.push({p,w,phase:(Math.sin(seed*.71)+1)/2});
  }
  g.putImageData(img,0,0);tile={canvas:c,top,bottom,marks};renderRevision++;buildCosts.rainTileMs=performance.now()-started;
 }
 async function buildStreams(camera=view){
  if(!sample)return;clearTimeout(geometryTimer);geometryTimer=null;const revision=++geometryRevision,sourceSample=sample,sourceData=data,buildCamera={center:{...camera.center},scale:camera.scale},costs={};geometryPending=true;
  if(profile){profile.reset();lastProfileSamples=-1;profileOutput.dataset.complete='false';profileBadge.textContent='กำลังจัดภาพก่อนวัดเฟรมเรท…';}
  const started=performance.now(),center=geo.unproject(buildCamera.center),kmPerPixel=Math.cos(center.lat*Math.PI/180)/buildCamera.scale;let nextStreams,nextWindStats;
  if(legacyWind){const result=DriftShortLayout.streams({center,mid:data.center,bearing:0,alongLimit:400,acrossLimit:400,halfView:Math.hypot(width,height)*kmPerPixel/2,kmPerPixel,spacing:clamp(kmPerPixel*38,2,35),rows:12,cols:18,maxSteps:42,acceptSeed:p=>!!sample(p),sample},geo);
   nextStreams=result.lines.map(line=>({points:line.map(geo.project),speed:line.spd,phase:(Math.sin(line[0].lat*131+line[0].lng*47)+1)/2}));nextWindStats={style:'legacy',lines:nextStreams.length};
  }else{let result=windField?.data===sourceData&&windField.hour===hour?windField.result:null;
   if(!result){const options={sample:sourceSample,geo,camera:buildCamera,width,height,bounds:sourceData.bounds,...sourceData.windLayout};result=uncached?DriftMapWind.build(options):await warmGeometry(DriftMapWind.buildSteps(options),revision,costs);if(!result)return;
    if(sourceData.kind==='open-meteo-regional-cache'){
     const detailOptions={...options,bounds:{south:13.2,north:14.9,west:99.9,east:101.2},fieldSpacing:6,fieldNear:3,maxLines:90},detail=uncached?DriftMapWind.build(detailOptions):await warmGeometry(DriftMapWind.buildSteps(detailOptions),revision,costs);if(!detail)return;
     result={lines:result.lines.concat(detail.lines.map(l=>({...l,id:'local:'+l.id,detail:'local'}))),stats:{...result.stats,detailLines:detail.lines.length,detailSampling:'same regional cache',lines:result.lines.length+detail.lines.length}};
    }
    windBuilds++;windField={data:sourceData,hour,result};}
   nextStreams=result.lines;nextWindStats={style:'continuous',...result.stats,builds:windBuilds,geometryKey:result.lines.map(l=>l.id+':'+l.points.length+':'+l.length.toFixed(6)).join('|')};}
  costs.windMs=performance.now()-started;const rainStarted=performance.now(),rainOptions={sample:sourceSample,geo,bounds:sourceData.rainBounds||sourceData.bounds,camera:buildCamera,width,height},nextRain=uncached?DriftMapRain.build(rainOptions):await warmGeometry(DriftMapRain.buildSteps(rainOptions),revision,costs);if(!nextRain||revision!==geometryRevision)return;
  streams=nextStreams;windStats=nextWindStats;rainMarks=nextRain;renderRevision++;geometryPending=false;buildCosts={...buildCosts,...costs,rainMarksMs:performance.now()-rainStarted};wake();
 }
 function scheduleStreams(){clearTimeout(geometryTimer);geometryRevision++;geometryPending=true;geometryTimer=setTimeout(()=>buildStreams(),120);}
 const screenProjected=p=>({x:width/2+(p.x-view.center.x)*view.scale,y:height/2-(p.y-view.center.y)*view.scale});
 function prepareRenderCache(){
  if(uncached)return null;if(view.target||drag||geometryPending)return renderCache;
  const key=[renderRevision,width,height,canvas.width,view.scale,view.center.x,view.center.y,dark].join(':');if(renderCache?.key===key)return renderCache;
  const started=performance.now(),dpr=Math.min(canvas.width/width,Math.sqrt(4000000/(width*height))),make=existing=>{const c=existing||document.createElement('canvas');c.width=Math.ceil(width*dpr);c.height=Math.ceil(height*dpr);const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);return {canvas:c,ctx:g};};
  // Exactly two reusable layers; replace them rather than retaining past cameras.
  const hatch=make(renderCache?.hatch),wind=make(renderCache?.wind);DriftMapRain.draw(hatch.ctx,rainMarks,{screenProjected,time:0,reduced:true,dark,fall:false});
  const prepared=legacyWind?streams.map(line=>{const points=line.points.map(screenProjected),distance=[0];for(let i=1;i<points.length;i++)distance[i]=distance[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);return {...line,points,distance,length:distance.at(-1)};}):DriftMapWind.visibleSegments(streams,view,width,height);
  if(!legacyWind){const g=wind.ctx;g.lineCap='round';for(const line of prepared){if(area==='cache'&&line.detail==='local'&&(!pencilInk||view.scale<=.48))continue;for(const s of line.segments){const ink=area==='cache'&&pencilInk?DriftPencilWindInk.ink(s.d,line,{scale:view.scale}):null,base=ink?ink.base:.065*(area==='country'?.9:1)*clamp(s.d/30,0,1)*clamp((line.length-s.d)/30,0,1);if(base<.008)continue;g.lineWidth=ink?ink.baseWidth:.8;g.strokeStyle=dark?`rgba(205,218,213,${base})`:`rgba(73,94,91,${base})`;g.beginPath();g.moveTo(s.a.x,s.a.y);g.lineTo(s.b.x,s.b.y);g.stroke();}}}
  renderCache={key,hatch:hatch.canvas,wind:wind.canvas,prepared,camera:{center:{...view.center},scale:view.scale,width,height},bytes:(hatch.canvas.width*hatch.canvas.height+wind.canvas.width*wind.canvas.height)*4};buildCosts.staticCacheMs=performance.now()-started;return renderCache;
 }
 function cacheAtView(c){return c.camera.scale===view.scale&&c.camera.center.x===view.center.x&&c.camera.center.y===view.center.y&&c.camera.width===width&&c.camera.height===height;}
 function drawCachedLayer(layer,c){const ratio=view.scale/c.camera.scale,x=width/2+(c.camera.center.x-view.center.x)*view.scale-c.camera.width*ratio/2,y=height/2-(c.camera.center.y-view.center.y)*view.scale-c.camera.height*ratio/2;ctx.drawImage(layer,x,y,c.camera.width*ratio,c.camera.height*ratio);}
 function drawWind(){
  if(!legacyWind){drawAnchoredWind();return;}
  const cached=prepareRenderCache(),prepared=cached&&cacheAtView(cached);if(cached&&!legacyWind)drawCachedLayer(cached.wind,cached);
  ctx.lineCap='round';ctx.lineWidth=.8;
  for(const line of prepared?cached.prepared:streams){
   const pts=prepared?line.points:line.points.map(screenProjected),dist=prepared?line.distance:[0];if(!prepared)for(let i=1;i<pts.length;i++)dist[i]=dist[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);
   const pulse=legacyWind?weather.pulse({time,speed:line.speed,phase:line.phase,length:dist.at(-1),reduced}):null;
   for(let i=1;i<pts.length;i++){let a=legacyWind?weather.traceAlpha(dist[i],pulse,dist.at(-1))*.27:DriftMapWind.alpha(dist[i],{time,speed:line.speed,phase:line.phase,length:dist.at(-1),reduced});if(cached&&!legacyWind){const base=.065*clamp(dist[i]/30,0,1)*clamp((dist.at(-1)-dist[i])/30,0,1);a=(a-base)/(1-base);}if(a<.008)continue;ctx.strokeStyle=dark?`rgba(205,218,213,${a})`:`rgba(73,94,91,${a})`;ctx.beginPath();ctx.moveTo(pts[i-1].x,pts[i-1].y);ctx.lineTo(pts[i].x,pts[i].y);ctx.stroke();}
  }
 }
 function drawAnchoredWind(){
  const cached=prepareRenderCache(),lines=cached?cached.prepared:DriftMapWind.visibleSegments(streams,view,width,height);
  if(cached)drawCachedLayer(cached.wind,cached);ctx.save();
  const ratio=cached&&!cacheAtView(cached)?view.scale/cached.camera.scale:1;
  if(ratio!==1){ctx.translate(width/2+(cached.camera.center.x-view.center.x)*view.scale-cached.camera.width*ratio/2,height/2-(cached.camera.center.y-view.center.y)*view.scale-cached.camera.height*ratio/2);ctx.scale(ratio,ratio);}
  if(area==='cache'&&pencilInk){drawPencilWind(lines,cached,ratio);ctx.restore();return;}
  const letter=geo.project(geo.mix(A,B(),progress()));ctx.lineCap='round';for(const line of lines){if(area==='cache'&&line.detail==='local'&&(!pencilInk||view.scale<=.48))continue;for(const s of line.segments){
   const dx=s.p.x-letter.x,dy=s.p.y-letter.y,ink=area==='cache'&&pencilInk?DriftPencilWindInk.ink(s.d,line,{time,reduced,scale:cached?.camera.scale||view.scale,near:1+.2*Math.exp(-(dx*dx+dy*dy)/8100)}):null;
   let a=ink?ink.alpha:DriftMapWind.alpha(s.d,{time,speed:line.speed,phase:line.phase,length:line.length,reduced});if(area==='country')a*=.9+.8*Math.exp(-(dx*dx+dy*dy)/8100);
   if(cached){const base=ink?ink.base:.065*(area==='country'?.9:1)*clamp(s.d/30,0,1)*clamp((line.length-s.d)/30,0,1);a=(a-base)/(1-base);}if(a<.008)continue;ctx.lineWidth=(ink?ink.width:.8)/ratio;ctx.strokeStyle=dark?`rgba(205,218,213,${a})`:`rgba(73,94,91,${a})`;ctx.beginPath();ctx.moveTo(s.a.x,s.a.y);ctx.lineTo(s.b.x,s.b.y);ctx.stroke();
  }}ctx.restore();
 }
 function drawPencilWind(lines,cached,ratio){
  // Group five widths and 40 pencil tones into at most 200 paths, rather than thousands
  // of independent strokes. Geographic points and moving passages stay intact.
  const buckets=new Map(),letter=paperFocus?.p||geo.project(geo.mix(A,B(),progress())),scale=cached?.camera.scale||view.scale;
  ctx.lineCap='round';
  for(const line of lines){if(line.detail==='local'&&view.scale<=.48)continue;
   const prepared=DriftPencilWindInk.passage(line,{time:windClock?.time||0,reduced,scale});
   for(const s of line.segments){const dx=(s.p.x-letter.x)*view.scale,dy=(s.p.y-letter.y)*view.scale,along=paperFocus?(dx*paperFocus.e+dy*paperFocus.n)/paperFocus.along:0,cross=paperFocus?(dx*paperFocus.n-dy*paperFocus.e)/paperFocus.cross:0,near=paperFocus?1+paperFocus.strength*Math.exp(-along*along-cross*cross):1,ink=DriftPencilWindInk.ink(s.d,line,{prepared,reduced,scale,near}),a=cached?(ink.alpha-ink.base)/(1-ink.base):ink.alpha,width=ink.width;
    if(a<.008)continue;const tone=Math.min(40,Math.max(1,Math.round(a*80))),key=width+':'+tone;let bucket=buckets.get(key);
    if(!bucket){bucket={path:new Path2D(),width,alpha:tone/80};buckets.set(key,bucket);}bucket.path.moveTo(s.a.x,s.a.y);bucket.path.lineTo(s.b.x,s.b.y);
   }
  }
  for(const bucket of buckets.values()){ctx.lineWidth=bucket.width/ratio;ctx.strokeStyle=dark?`rgba(205,218,213,${bucket.alpha})`:`rgba(73,94,91,${bucket.alpha})`;ctx.stroke(bucket.path);}
 }
 function drawRain(){
  const a={x:width/2+(tile.top.x-view.center.x)*view.scale,y:height/2-(tile.top.y-view.center.y)*view.scale},b={x:width/2+(tile.bottom.x-view.center.x)*view.scale,y:height/2-(tile.bottom.y-view.center.y)*view.scale};
  ctx.drawImage(tile.canvas,a.x,a.y,b.x-a.x,b.y-a.y);
  const cached=prepareRenderCache();ctx.save();ctx.beginPath();ctx.rect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.clip();if(cached)drawCachedLayer(cached.hatch,cached);DriftMapRain.draw(ctx,rainMarks,{screenProjected,time,reduced,dark,hatch:!cached});ctx.restore();
 }
 function preparePaper(p,w,state){
  if(!w){paperFocus=null;return null;}
  const result=paper.step(paperState,w,time,5.054,reduced);paperState=result.state;const motion={...result.motion,y:-result.motion.y,roll:-result.motion.roll};
  const size=paper.presentation(view.scale),cols=8,rows=10,{pts}=paper.mesh(size.w,size.h,time,motion.drive,cols,rows,motion),travelMotion=state?.arrived?0:(state?.parked ? .35 : 1),center={x:p.x+motion.x*size.motionScale*travelMotion,y:p.y+motion.y*size.motionScale*travelMotion},speed=Math.hypot(paperState.e,paperState.n);
  // Emphasize only existing passages, along the actual local wind, at the
  // gliding paper position. No new curves, attraction or weather samples.
  paperFocus={p:{x:view.center.x+(center.x-width/2)/view.scale,y:view.center.y-(center.y-height/2)/view.scale},e:speed>0?paperState.e/speed:0,n:speed>0?paperState.n/speed:0,along:40+size.w,cross:10+size.w*.3,strength:speed<.5?0:.38*clamp(Math.sqrt(speed/40),.2,1)};
  const support=paper.supportStrokes({center,size,wind:paperState,time,motion,reduced:reduced||state?.arrived});
  return {center,roll:motion.roll*travelMotion,size,cols,rows,pts,support};
 }
 function drawSupportWind(pose){
  if(!pose?.support.segments.length)return;const buckets=new Map();
  for(const s of pose.support.segments){const tone=Math.max(1,Math.round(s.alpha*40)),key=s.width+':'+tone;let bucket=buckets.get(key);if(!bucket){bucket={path:new Path2D(),width:s.width,alpha:tone/40};buckets.set(key,bucket);}bucket.path.moveTo(s.a.x,s.a.y);bucket.path.lineTo(s.b.x,s.b.y);}
  ctx.save();ctx.lineCap='round';for(const b of buckets.values()){ctx.lineWidth=b.width;ctx.strokeStyle=dark?`rgba(205,218,213,${b.alpha})`:`rgba(73,94,91,${b.alpha})`;ctx.stroke(b.path);}ctx.restore();
 }
 function drawPaper(pose){
  if(!pose)return;const {center,size,cols,rows,pts}=pose;
  ctx.save();ctx.translate(center.x,center.y);ctx.rotate(pose.roll);ctx.shadowColor=dark?'rgba(0,0,0,.16)':'rgba(58,62,59,.12)';ctx.shadowBlur=size.shadow;ctx.shadowOffsetY=2.5;
  ctx.beginPath();for(let c=0;c<=cols;c++){const p=pts[0][c];c?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);}for(let r=1;r<=rows;r++)ctx.lineTo(pts[r][cols].x,pts[r][cols].y);for(let c=cols-1;c>=0;c--)ctx.lineTo(pts[rows][c].x,pts[rows][c].y);for(let r=rows-1;r>0;r--)ctx.lineTo(pts[r][0].x,pts[r][0].y);ctx.closePath();
  const light=ctx.createLinearGradient(-size.w/2,-size.h/2,size.w/2,size.h/2);light.addColorStop(0,'#fdfdfb');light.addColorStop(.65,'#f4f5f2');light.addColorStop(1,'#e8ecea');ctx.fillStyle=light;ctx.fill();ctx.shadowColor='transparent';ctx.strokeStyle='rgba(105,113,112,.28)';ctx.lineWidth=.55;ctx.stroke();
  ctx.strokeStyle='rgba(113,122,125,.28)';for(let r=3;r<rows-2;r+=2){ctx.beginPath();for(let c=1;c<=cols-2-(r%3);c++){const p=pts[r][c];c===1?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y);}ctx.stroke();}ctx.restore();
 }
 function drawTravelled(pose){
  const b=B(),trail=journey?DriftShortLayout.journeyTrail(journey,progress(),geo,journeyState.arrived):[];ctx.strokeStyle=dark?'rgba(197,185,151,.30)':'rgba(131,115,81,.30)';ctx.lineWidth=.65;ctx.lineCap='round';
  if(trail.length){ctx.beginPath();for(let i=0;i<trail.length;i++){const q=screen(trail[i]);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);}if(pose)ctx.lineTo(pose.center.x,pose.center.y);ctx.stroke();}
  for(const [point,name,end]of [[A,'กรุงเทพฯ',false],[b,b.name,true]]){const q=screen(point);ctx.fillStyle=dark?'#d0d8d0':'#5d6965';ctx.beginPath();ctx.arc(q.x,q.y,2.6,0,Math.PI*2);ctx.fill();ctx.font='11px system-ui';ctx.textAlign='left';ctx.fillText(name,q.x+10,q.y+(end?-8:15));}
 }
 function drawScale(){
  const latitude=geo.unproject(view.center).lat,bar=geo.scaleBar(view.scale,latitude,95),x=22,y=height-27;ctx.strokeStyle=dark?'#a4b2ac':'#7b8982';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x,y);ctx.lineTo(x+bar.pixels,y);ctx.lineTo(x+bar.pixels,y-4);ctx.stroke();ctx.fillStyle=dark?'#b4c0b9':'#707d76';ctx.font='11px system-ui';ctx.textAlign='left';ctx.fillText(bar.km+' กม.',x,y-8);return bar;
 }
 function paint(dt=0){
  const started=profile?performance.now():0;
  if(!country||!sample||!tile)return;if(view.target){const k=reduced?1:1-Math.exp(-dt*9),t=view.target;view.center.x+=(t.center.x-view.center.x)*k;view.center.y+=(t.center.y-view.center.y)*k;view.scale+=(t.scale-view.scale)*k;if(Math.abs(view.scale-t.scale)<.00001&&Math.hypot(view.center.x-t.center.x,view.center.y-t.center.y)<.02){view.center=t.center;view.scale=t.scale;view.target=null;}}
  if(!journey)return;journeyState=DriftShortLayout.journeyState(journey,journeyElapsed,geo);
  const route={p:journeyState.position};route.w=sample(route.p);const pose=preparePaper(screen(route.p),route.w,journeyState);
  ctx.clearRect(0,0,width,height);const outline=path();ctx.fillStyle=dark?'#303b3e':'#f5f4ee';ctx.save();ctx.shadowColor=dark?'rgba(0,0,0,.14)':'rgba(96,99,89,.07)';ctx.shadowBlur=18;ctx.shadowOffsetY=6;ctx.fill(outline,'evenodd');ctx.restore();
  const mapAt=profile?performance.now():0;ctx.save();ctx.clip(outline,'evenodd');drawRain();const rainAt=profile?performance.now():0;drawWind();const windAt=profile?performance.now():0;ctx.restore();ctx.strokeStyle=dark?'rgba(177,192,181,.65)':'rgba(97,111,100,.58)';ctx.lineWidth=.95;ctx.stroke(outline);ctx.save();ctx.translate(.6,-.35);ctx.strokeStyle=dark?'rgba(173,186,177,.15)':'rgba(102,109,100,.16)';ctx.lineWidth=.45;ctx.stroke(outline);ctx.restore();
  ctx.save();ctx.clip(outline,'evenodd');drawSupportWind(pose);ctx.restore();drawTravelled(pose);drawPaper(pose);
  const bar=drawScale();if(time-reportAt>.2||dt===0){reportAt=time;$('#caption').textContent=(journeyState.arrived?'ถึงปลายทางแล้ว':journeyState.parked?'รอลมกระโชกผ่านไป':'ฝากไปกับสายลม')+' · '+Math.round(journey.hours*60)+' นาที'+(playing?' · เร่งเวลา 120 เท่า':'');$('#evidence').textContent=JSON.stringify({projection:'flat-mercator',globe:false,mode,settled:!view.target&&!geometryPending,preparing:geometryPending,width,height,scale:view.scale,scaleBar:bar,source:data.kind,model:data.model,fieldSpacing:data.spacingKm||3,sourceTimeStepHours:data.tile?.stepH||1,cacheReads:{...cacheReads},ink:pencilInk?'pencil':'plain',windMotion:{style:'moving-pencil-wake',clock:windClock?.time||0,rate:windClock?.rate||0,paused:reduced},routeFresh:false,fieldLocations:data.nodeCount||data.points.length,rainBounds:data.rainBounds||data.bounds,nationalHourCache:nationalHours.size,rainHourCache:rainHours.size,localHourReads:{...localReads},weatherTime:data.times[hour]+'Z',weatherBounds:data.bounds,area,wind:windStats,providerAttempts:0,progress:progress(),journey:{...journeyState,elapsed:journeyElapsed,hours:journey.hours,holdHours:journey.holdHours,length:journey.length,direct:journey.direct,capped:journey.capped,missing:journey.missing,points:journey.points.length,builds:journeyBuilds,buildMs:journeyBuildMs,playing,timeline:timeline(),previewSeconds:DriftShortLayout.previewSeconds(journey),previewRate:DriftShortLayout.PREVIEW_RATE,weatherMode:'frozen-selected-slice',rules:'original-driftRun-letterState'},paperWind:route.w,trail:{kind:'travelled-only',upto:progress(),arrived:journeyState.arrived},supportWind:pose?{segments:pose.support.segments.length,direction:pose.support.direction,speed:pose.support.speed}:null,paperVisual:pose?{width:pose.size.w,height:pose.size.h,center:pose.center,windAligned:true}:null,paperMotion:paperState?{x:paperState.x,y:paperState.y,bank:paperState.bank}:null,rainCells:tile.marks.length,rain:rainMarks?.stats,streams:streams.length,dark,reduced,distance:geo.distance(A,B())});$('#evidence').dataset.settled=String(!view.target&&!geometryPending);$('#evidence').dataset.hour=String(hour);$('#evidence').dataset.mode=mode;}
  if(profile){const end=performance.now();frameCosts={total:end-started,map:mapAt-started,rain:rainAt-mapAt,wind:windAt-rainAt,rest:end-windAt};}
 }
 function recordProfile(interval){
  const key=[area,hour,mode,width,height,view.scale,view.center.x,view.center.y,dark,pencilInk,uncached,playing].join(':');profile.record(key,interval,frameCosts);const n=profile.sampleCount();if(n%30||n===lastProfileSamples)return;lastProfileSamples=n;
  const summary={...profile.report(),scene:{area,hour,mode,width,height,journeyPlaying:playing,scale:view.scale,dpr:canvas.width/width,uncached,windStyle:legacyWind?'legacy':area==='cache'&&pencilInk?'pencil-cache':'continuous',hatches:rainMarks?.hatch.length,windPoints:streams.reduce((count,l)=>count+l.points.length,0),cacheBytes:renderCache?.bytes||0},buildCosts};summary.throttled=summary.samples>0&&summary.intervalMs.p50>200;profileOutput.textContent=JSON.stringify(summary);profileOutput.dataset.complete=String(summary.status==='complete');profileBadge.textContent=summary.samples?`${summary.throttled?'เบราว์เซอร์จำกัดรอบภาพ':summary.fps.toFixed(1)+' FPS'} · วาด ${summary.cpuMs.total.mean.toFixed(1)} ms/เฟรม · ${summary.samples}/${summary.targetFrames} เฟรม${summary.status==='complete'?' · วัดเสร็จแล้ว':''}`:'กำลังอุ่นฉากก่อนวัดเฟรมเรท…';
 }
 function tick(now){raf=null;const interval=last?now-last:0,dt=last?Math.min(.1,interval/1000):1/60;last=now;if(!reduced){time+=dt;windClock=DriftPencilWindInk.stepClock(windClock,dt,view.scale);
   if(playing&&!geometryPending&&journey){journeyElapsed=Math.min(journey.hours,journeyElapsed+DriftShortLayout.previewHours(dt));$('#progress').value=journey.hours?100*journeyElapsed/journey.hours:100;}
  }paint(dt);if(journeyState?.arrived&&playing)setPlaying(false);if(profile&&!document.hidden&&!view.target&&!drag&&!geometryPending&&!reduced&&sample)recordProfile(interval);if(!document.hidden&&(!reduced||view.target))raf=requestAnimationFrame(tick);}
 function wake(){if(!country||!sample||!tile)return;paint();if(raf===null&&!document.hidden&&(!reduced||view.target))raf=requestAnimationFrame(tick);}
 async function savedHour(snapshot,h,folder,cache,pending){
  const key=snapshot.run+':'+h;if(cache.has(key)){const value=cache.get(key);cache.delete(key);cache.set(key,value);return value;}if(pending.has(key))return pending.get(key);
  const job=(async()=>{localReads[folder==='national-wind'?'wind':'rain']++;const r=await fetch('tools/thailand-lab/'+folder+'/'+snapshot.hours[h].file);if(!r.ok)throw Error('อ่านอากาศชั่วโมงนี้ไม่ได้');const bytes=await r.arrayBuffer();localReads.bytes+=bytes.byteLength;if(bytes.byteLength!==snapshot.hours[h].bytes)throw Error('ข้อมูลอากาศไม่ครบ');cache.set(key,bytes);while(cache.size>3)cache.delete(cache.keys().next().value);return bytes;})();pending.set(key,job);try{return await job;}finally{pending.delete(key);}
 }
 async function updateWeather(){
  const revision=++weatherRevision,snapshot=data,selectedHour=Number($('#weatherHour').value);geometryRevision++;geometryPending=true;
  $('#description').textContent='กำลังเตรียมภาพอากาศ…';
  try{let nextSample;if(snapshot.kind==='open-meteo-regional-cache')nextSample=DriftRegionalCache.sampler(snapshot,snapshot.values,selectedHour);
   else if(snapshot.kind==='tmd-native-wind-grid'){const [bytes,rainBytes]=await Promise.all([savedHour(snapshot,selectedHour,'national-wind',nationalHours,nationalPending),savedHour(snapshot.rainData,selectedHour,'regional-rain',rainHours,rainPending)]);if(revision!==weatherRevision)return;const wind=DriftNationalWind.sampler(snapshot,bytes),rain=DriftNationalWind.rainSampler(snapshot.rainData,rainBytes);nextSample=p=>{const w=wind(p);if(!w)return null;const r=rain(p);return {...w,rain:r??0,rainKnown:r!==null};};}else nextSample=weather.nativeSampler(snapshot,selectedHour);
   if(revision!==weatherRevision)return;hour=selectedHour;sample=nextSample;rebuildJourney();buildTile();buildStreams(view.target||view);paperState=null;$('#error').hidden=true;$('#description').textContent=(area==='cache'?'ลมและฝนจากแคชเดิม · เกลี่ยภาพจากจุดห่างประมาณ 111 กม.':area==='country'?'ลมทั่วประเทศไทย 3 กม. · ฝนเฉพาะพื้นที่ศึกษาเดิม': 'ลมและฝน 3 กม. '+(area==='wide'?'กรุงเทพฯ–อยุธยาและพื้นที่รอบข้าง':'รอบกรุงเทพฯ–อยุธยา'))+' · '+$('#weatherHour').selectedOptions[0].textContent+' · ตรึงอากาศช่วงนี้';wake();
  }catch(e){if(revision!==weatherRevision)return;geometryPending=false;$('#weatherHour').value=hour;$('#error').hidden=false;$('#error').textContent=e.message;wake();}
 }
 async function loadWeather(which){
  if(weatherCache.has(which))return weatherCache.get(which);
  if(which==='cache'){
   const r=await fetch('wind/index.json');if(!r.ok)throw Error('อ่านรายการแคชเดิมไม่ได้');const text=await r.text();cacheReads.requests++;cacheReads.bytes+=new TextEncoder().encode(text).length;
   const snapshot=DriftRegionalCache.metadata(JSON.parse(text)),raw=await fetch('wind/'+snapshot.tile.file+'?v='+encodeURIComponent(snapshot.issued));if(!raw.ok)throw Error('อ่านไฟล์แคชเดิมไม่ได้');const bytes=await raw.arrayBuffer();cacheReads.requests++;cacheReads.bytes+=bytes.byteLength;snapshot.values=await DriftRegionalCache.inflate(bytes,snapshot.expectedBytes);weatherCache.set(which,snapshot);return snapshot;
  }
  const file=which==='country'?'national-wind/manifest.json':which==='wide'?'weather-wide-snapshot.json':'weather-snapshot.json',response=await fetch('tools/thailand-lab/'+file);if(!response.ok)throw Error('อ่านพยากรณ์ไม่ได้');const snapshot=await response.json();
  if(which==='country'){const r=await fetch('tools/thailand-lab/regional-rain/manifest.json');if(!r.ok)throw Error('อ่านรายการฝนไม่ได้');snapshot.rainData=await r.json();if(snapshot.rainData.run!==snapshot.run||JSON.stringify(snapshot.times)!==JSON.stringify(snapshot.rainData.times))throw Error('รอบฝนกับลมไม่ตรงกัน');}weatherCache.set(which,snapshot);return snapshot;
 }
 function weatherOptions(snapshot,preferred=Date.parse(snapshot.capturedAt)){
  $('#windDrawing').disabled=snapshot.kind!=='open-meteo-regional-cache';
  $('#weatherHour').replaceChildren(...snapshot.times.map((t,i)=>{const o=document.createElement('option');o.value=i;o.textContent=new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(t+'Z'));return o;}));
  $('#weatherHour').value=Math.max(0,snapshot.times.findLastIndex(t=>Date.parse(t+'Z')<=preferred));
  const format=t=>new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(t+'Z'));
  $('#sourceDescription').textContent=snapshot.kind==='open-meteo-regional-cache'?'แคชเดิม Open-Meteo · ชุด '+format(snapshot.issued)+' · พยากรณ์ทุก 3 ชั่วโมง · ภาพศึกษา ไม่ดึงอากาศสด':'ข้อมูลกรมอุตุฯ WRFDA 3 กม. · ชุด 8 ต.ค. 2569 เวลา 07:00 น. · คนละชุดข้อมูลกับแคชเดิม';
 }
 $('#coverage').onchange=async()=>{const control=$('#coverage'),previous=area,preferred=Date.parse(data.times[hour]+'Z');control.disabled=true;try{const next=control.value,snapshot=await loadWeather(next);data=snapshot;area=next;weatherOptions(snapshot,preferred);$('#error').hidden=true;await updateWeather();}catch(e){control.value=previous;$('#error').hidden=false;$('#error').textContent=e.message;}finally{control.disabled=false;}};
 $('#windDrawing').onchange=()=>{pencilInk=$('#windDrawing').value==='pencil';renderRevision++;wake();};
 function zoom(factor,x=width/2,y=height/2){
  const before=pointAt(x,y),q=geo.project(before),scale=clamp(view.scale*factor,.08,22);view.target=null;view.center={x:q.x-(x-width/2)/scale,y:q.y+(y-height/2)/scale};view.scale=scale;mode='custom';document.querySelectorAll('[data-map-view]').forEach(el=>el.setAttribute('aria-pressed','false'));uncached?buildStreams():scheduleStreams();wake();
 }
 document.querySelectorAll('[data-map-view]').forEach(el=>el.onclick=()=>fit(el.dataset.mapView));$('#reset').onclick=()=>fit('country');$('#zoomIn').onclick=()=>zoom(1.5);$('#zoomOut').onclick=()=>zoom(1/1.5);$('#weatherHour').onchange=updateWeather;
 $('#route').onchange=()=>{$('h1').textContent='ประเทศไทย · กรุงเทพฯ → '+B().name;$('#distance').textContent=Math.round(geo.distance(A,B()))+' กม.';rebuildJourney();fit(mode==='country'?'country':'route');};$('#progress').oninput=()=>{setPlaying(false);journeyElapsed=timeline()*(journey?.hours||0);paperState=null;wake();setPlaying(false);};
 $('#playJourney').onclick=()=>{if(reduced)return;if(journeyState?.arrived){journeyElapsed=0;$('#progress').value=0;paperState=null;}setPlaying(!playing);wake();};
 $('#theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);$('#theme').setAttribute('aria-pressed',dark);buildTile();wake();};$('#motion').onclick=()=>{reduced=!reduced;$('#motion').setAttribute('aria-pressed',reduced);$('#playJourney').disabled=reduced;if(reduced)setPlaying(false);paperState=null;last=0;wake();};
 canvas.addEventListener('wheel',e=>{e.preventDefault();const b=canvas.getBoundingClientRect();zoom(Math.exp(-e.deltaY*.0015),e.clientX-b.left,e.clientY-b.top);},{passive:false});
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,center:{...view.center}};view.target=null;canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(!drag)return;view.center.x=drag.center.x-(e.clientX-drag.x)/view.scale;view.center.y=drag.center.y+(e.clientY-drag.y)/view.scale;mode='custom';wake();});canvas.addEventListener('pointerup',()=>{drag=null;buildStreams();wake();});canvas.addEventListener('pointercancel',()=>{drag=null;buildStreams();wake();});
 addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(document.hidden&&raf!==null){cancelAnimationFrame(raf);raf=null;}last=0;if(profile){profile.reset();profileOutput.dataset.complete='false';}if(!document.hidden)wake();});
 Promise.all([fetch('tools/thailand-lab/thailand.geojson').then(r=>{if(!r.ok)throw Error('อ่านแผนที่ไม่ได้');return r.json();}),loadWeather(area)]).then(([map,snapshot])=>{
  country=map;data=snapshot;polygons=map.geometry.type==='MultiPolygon'?map.geometry.coordinates:[map.geometry.coordinates];weatherOptions(data);$('#motion').setAttribute('aria-pressed',reduced);$('#playJourney').disabled=reduced;resize();updateWeather();$('#distance').textContent=Math.round(geo.distance(A,B()))+' กม.';fit('country',true);
 }).catch(e=>{$('#error').hidden=false;$('#error').textContent=e.message;});
})();
