/* Procedural illustration clouds. They are not cloud-cover observations. */
(function(root){
 'use strict';const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 function random(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
 function insideRing(p,ring){let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p.lat)!==(b[1]>p.lat)&&p.lng<(b[0]-a[0])*(p.lat-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
 function inside(p,polygons){return polygons.some(poly=>insideRing(p,poly[0])&&!poly.slice(1).some(r=>insideRing(p,r)));}
 function seeds(polygons,geo){
  const rng=random(14032026),all=polygons.flatMap(p=>p.flat()),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),bounds={west:Math.min(...xs),east:Math.max(...xs),south:Math.min(...ys),north:Math.max(...ys)},out=[];
  function add(p,local=false){const i=out.length;out.push({id:i,p:{...p},anchor:{...p},widthKm:local?54+rng()*16:38+rng()*30,aspect:.54+rng()*.10,variant:i%6,phase:rng(),wind:null,sampleAge:2});}
  for(let k=0;k<1800&&out.length<35;k++){const p={lat:bounds.south+rng()*(bounds.north-bounds.south),lng:bounds.west+rng()*(bounds.east-bounds.west)};if(inside(p,polygons)&&out.every(c=>geo.distance(c.p,p)>45))add(p);}
  // Additional study shapes near the route; size/location are authored, not forecasts.
  for(const p of [{lat:13.70,lng:100.22},{lat:13.85,lng:100.74},{lat:14.06,lng:100.29},{lat:14.27,lng:100.80},{lat:14.50,lng:100.43},{lat:14.15,lng:100.57}])if(inside(p,polygons))add(p,true);
  return out;
 }
 function advance(cloud,wind,dt,geo,reduced=false){
  if(reduced||!wind||!Number.isFinite(dt)||dt<=0||![wind.e,wind.n].every(Number.isFinite))return cloud.p;
  const speed=Math.hypot(wind.e,wind.n);if(speed<.05)return cloud.p;
  // 90x visual time, using surface wind as an illustration cue, not cloud-altitude wind.
  cloud.p=geo.destination(cloud.p,Math.atan2(wind.e,wind.n)*180/Math.PI,speed*Math.min(dt,.1)*90/3600);return cloud.p;
 }
 function noise(x,y,seed){
  const hash=(i,j)=>{const v=Math.sin(i*127.1+j*311.7+seed*19.19)*43758.5453;return v-Math.floor(v);};
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,s=u*u*(3-2*u),t=v*v*(3-2*v);
  return (hash(i,j)*(1-s)+hash(i+1,j)*s)*(1-t)+(hash(i,j+1)*(1-s)+hash(i+1,j+1)*s)*t;
 }
 function sprite(variant,dark){
  // Flat, broken graphite strokes on paper, not lit volumetric objects.
  const w=640,h=340,rng=random(variant*331+17),canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d'),mask=document.createElement('canvas');mask.width=w;mask.height=h;
  const m=mask.getContext('2d'),img=m.createImageData(w,h),lobes=[];
  for(let i=0;i<7;i++)lobes.push({x:.16+i*.108,y:.43+(rng()-.5)*.19,rx:.10+rng()*.05,ry:.19+rng()*.10});
  function density(u,v){let f=0;for(const l of lobes){const dx=(u-l.x)/l.rx,dy=(v-l.y)/l.ry;f+=Math.exp(-(dx*dx+dy*dy)*2.8);}return f+(noise(u*16,v*11,variant)-.5)*.12;}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=clamp((density(x/w,y/h)-.16)/.24),k=(y*w+x)*4;img.data[k]=img.data[k+1]=img.data[k+2]=255;img.data[k+3]=Math.round(a*255);}
  m.putImageData(img,0,0);
  ctx.fillStyle=dark?'rgba(48,59,62,.90)':'rgba(247,246,240,.90)';ctx.fillRect(0,0,w,h);
  // Tapered, interrupted strokes suggest cloud wisps and an underside.
  for(let row=0;row<44;row++){
   const y=35+row*6.1;for(let x=20+rng()*17;x<w-25;x+=13+rng()*30){
    const v=y/h,shade=.08+Math.max(0,v-.30)*.44;
    ctx.strokeStyle=dark?`rgba(206,211,202,${shade*.92})`:`rgba(76,83,76,${shade})`;ctx.lineWidth=1.1+rng()*.85;
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+10,y-3-rng()*3,x+19+rng()*21,y-8-rng()*4);ctx.stroke();
   }
  }
  // Broken outer contours follow the same silhouette as the cover mask.
  for(const bottom of [false,true]){
   const edge=[];for(let x=15;x<w-15;x+=4){let y=bottom?h-1:0;while(y>=0&&y<h&&img.data[(y*w+x)*4+3]<170)y+=bottom?-1:1;edge.push(y>=0&&y<h?{x,y}:null);}
   ctx.strokeStyle=dark?'rgba(206,215,203,.32)':'rgba(79,87,78,.30)';ctx.lineWidth=1.45;
   let active=false;for(let i=0;i<edge.length;i++){const p=edge[i],gap=noise(i*.14,bottom?7:3,variant)<(bottom?.26:.40);if(!p||gap){active=false;continue;}const ys=edge.slice(Math.max(0,i-2),i+3).filter(Boolean).map(q=>q.y),y=ys.reduce((a,b)=>a+b,0)/ys.length;if(!active){ctx.beginPath();ctx.moveTo(p.x,y);active=true;}else{ctx.lineTo(p.x,y);ctx.stroke();ctx.beginPath();ctx.moveTo(p.x,y);}}
  }
  // A few incomplete internal contours: leave tops as untouched paper.
  for(let i=0;i<18;i++){
   const x=35+rng()*540,y=105+rng()*150;ctx.strokeStyle=dark?'rgba(209,214,203,.27)':'rgba(77,85,78,.27)';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+9,y+4,x+23,y+5,x+43+rng()*24,y-2);ctx.stroke();
  }
  ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);ctx.globalCompositeOperation='source-over';
  return canvas;
 }
 function clearingAlpha(age){return clamp(1-age/24)*.92;}
 function createReveal(geo){
  const trail=[];let elapsed=0,current=null;
  function step(p,dt,reduced){
   if(!p)return;current={...p};if(reduced)return;
   elapsed+=Math.max(0,Math.min(.1,dt));while(trail.length&&elapsed-trail[0].time>=24)trail.shift();
   if(!trail.length||geo.distance(trail.at(-1).p,p)>=1.2){trail.push({p:{...p},time:elapsed});if(trail.length>64)trail.shift();}
  }
  function erase(ctx,{screen,scale}){
   if(!current)return;ctx.save();ctx.globalCompositeOperation='destination-out';
   const stamps=trail.map(s=>({...s,alpha:clearingAlpha(elapsed-s.time)}));stamps.push({p:current,alpha:1});
   for(const s of stamps){const p=screen(s.p),r=9/Math.cos(s.p.lat*Math.PI/180)*scale;if(r<1)continue;
    const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);g.addColorStop(0,`rgba(0,0,0,${s.alpha})`);g.addColorStop(.35,`rgba(0,0,0,${s.alpha*.96})`);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(p.x-r,p.y-r,r*2,r*2);
   }ctx.restore();
  }
  return {step,erase,reset(){trail.length=0;current=null;elapsed=0;},snapshot:()=>({clearRadiusKm:9,trailCount:trail.length,trailMax:64,recloseSeconds:24})};
 }
 function create(polygons,geo){
  const clouds=seeds(polygons,geo),sprites=new Map(),reveal=createReveal(geo);let draws=0,windDriven=0,overlay=null;
  function step(dt,sample,reduced){windDriven=0;for(const cloud of clouds){cloud.sampleAge+=dt;if(cloud.sampleAge>=1){cloud.wind=sample(cloud.p);cloud.sampleAge=0;}if(cloud.wind)windDriven++;advance(cloud,cloud.wind,dt,geo,reduced);}}
  function reset(){for(const c of clouds){c.p={...c.anchor};c.wind=null;c.sampleAge=2;}reveal.reset();}
  function draw(ctx,{screen,scale,width,height,dark}){
   if(!overlay)overlay=document.createElement('canvas');const dpr=2,ow=Math.ceil(width*dpr),oh=Math.ceil(height*dpr);if(overlay.width!==ow||overlay.height!==oh){overlay.width=ow;overlay.height=oh;}
   const g=overlay.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,width,height);
   let visible=0;for(const cloud of clouds){
    const p=screen(cloud.p),size=cloud.widthKm/Math.cos(cloud.p.lat*Math.PI/180)*scale,h=size*cloud.aspect;
    if(p.x+size/2<0||p.x-size/2>width||p.y+h/2<0||p.y-h/2>height)continue;visible++;
    const key=cloud.variant+':'+dark;if(!sprites.has(key))sprites.set(key,sprite(cloud.variant,dark));const s=sprites.get(key);
    g.drawImage(s,p.x-size/2,p.y-h/2,size,h);
   }
   reveal.erase(g,{screen,scale});ctx.drawImage(overlay,0,0,overlay.width,overlay.height,0,0,width,height);draws=visible;
  }
  return {step,reset,draw,reveal,snapshot:()=>({illustration:true,style:'broken-graphite-veil',count:clouds.length,visible:draws,windDriven,cachedSprites:sprites.size,cloudCoverKnown:false,windHeight:'10 m surface proxy',visualTimeScale:90,reveal:reveal.snapshot()})};
 }
 const api={inside,seeds,advance,clearingAlpha,createReveal,create};if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftPencilClouds=api;
})(typeof globalThis==='object'?globalThis:this);
