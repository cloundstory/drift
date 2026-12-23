/* Authored pencil-sky studies. No observed or forecast cloud/rain data. */
(function(root){
 'use strict';
 const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 function random(seed){let s=seed>>>0;return()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);}
 const TYPES=['wisp','puff','sheet','rain'];
 const SCENES={
  mixed:['wisp','wisp','sheet','wisp','sheet','puff','puff','puff','puff','sheet','wisp'],
  wisp:['wisp','wisp','wisp','sheet','wisp','wisp','wisp','wisp','sheet'],
  puff:['wisp','sheet','wisp','puff','puff','puff','puff','puff','sheet'],
  sheet:['sheet','sheet','wisp','sheet','sheet','sheet','sheet','wisp','sheet'],
  rain:['sheet','wisp','sheet','rain','rain','rain','puff','rain','sheet']
 };
 function layout(scene='mixed'){
  if(scene==='mixed')return [
   ['wisp',.20,.14,.39,.32],['wisp',.78,.10,.44,.28],['sheet',.51,.28,.48,.24],
   ['puff',.10,.53,.36,.70],['puff',.55,.44,.45,.92],['puff',.99,.62,.38,.76],
   ['sheet',.80,.87,.51,.45],['wisp',.28,.83,.30,.56]
  ].map(([type,x,y,size,depth],i)=>({type,variant:i%2,x,y,size,depth,phase:i*1.71}));
  const rng=random(7019);return (SCENES[scene]||SCENES.mixed).map((type,i)=>({type,variant:i%2,x:(i%4)/3*.91+.03+(rng()-.5)*.12,y:.10+Math.floor(i/4)*.25+(rng()-.5)*.14,size:.32+rng()*.23,depth:i<4?.35:i<8?.72:1,phase:rng()*TAU}));
 }
 function path(points,tension=.19){
  const p=new Path2D();p.moveTo(...points[0]);for(let i=0;i<points.length-1;i++){const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)];p.bezierCurveTo(b[0]+(c[0]-a[0])*tension,b[1]+(c[1]-a[1])*tension,c[0]-(d[0]-b[0])*tension,c[1]-(d[1]-b[1])*tension,c[0],c[1]);}return p;
 }
 function sprite(type,variant,dark){
  const w=768,h=400,c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d'),rng=random(981+variant*519+TYPES.indexOf(type)*141),ink=dark?'202,207,203':'75,80,76',paper=dark?'48,57,62':'249,248,243';
  function stroke(pts,alpha=.3,width=1){
   g.strokeStyle=`rgba(${ink},${alpha})`;g.lineWidth=width;g.lineCap='round';g.stroke(path(pts));
   if(width>1.3){const shifted=pts.map(([x,y])=>[x+(rng()-.5)*1.2,y+(rng()-.5)*1.5]);g.strokeStyle=`rgba(${ink},${alpha*.24})`;g.lineWidth=.65;g.stroke(path(shifted));}
  }
  if(type==='wisp'){
   // Feathered filaments: tapered, curved, no bounded white cloud object.
   for(let group=0;group<3;group++){
    const x=40+group*106,y=115+group*36+(rng()-.5)*25;
    for(let j=0;j<26;j++){
     const shift=j*2.4,tail=130+rng()*240,base=y+shift,alpha=.045+Math.sin(j/26*Math.PI)*.13;
     stroke([[x+rng()*60,base+25],[x+130,base],[x+tail,base-45-rng()*20],[x+tail+110+rng()*90,base-68]],alpha,.7+rng()*1.2);
    }
    for(let j=0;j<12;j++){const xx=x+j*21,yy=y-j*4+50;stroke([[xx,yy],[xx+25,yy-4],[xx+55,yy-22]],.09,.8);}
   }
  }else if(type==='sheet'){
   // Long drifting strata, with openings between pencil strokes.
   for(let band=0;band<4;band++){
    const x=30+rng()*90,y=83+band*53;
    for(let j=0;j<22;j++){
     const xx=x+rng()*100,yy=y+j*1.5,len=300+rng()*280;
     stroke([[xx,yy],[xx+len*.30,yy-9],[xx+len*.65,yy-4],[xx+len,yy-18]],.055+rng()*.085,.65+rng()*1.2);
    }
   }
  }else{
   const storm=type==='rain',mask=document.createElement('canvas');mask.width=w;mask.height=h;const m=mask.getContext('2d'),lobes=[];
   for(let i=0;i<7;i++){
    const peak=Math.sin((i+.6)/7*Math.PI),x=95+i*89+(rng()-.5)*16,ry=storm?48+peak*68+rng()*20:32+peak*57+rng()*25,y=248-ry*.49-(storm?18:0);
    lobes.push({x,y,rx:60+rng()*26,ry});m.beginPath();m.ellipse(x,y,lobes.at(-1).rx,ry,0,0,TAU);m.fill();
   }
   m.beginPath();m.ellipse(384,255,294,storm?48:28,0,0,TAU);m.fill();
   g.fillStyle=`rgba(${paper},${storm?.94:.96})`;g.fillRect(0,0,w,h);
   // Graphite pressure sits below the white crown, not a glossy light gradient.
   for(let i=0;i<(storm?1250:800);i++){
    const x=48+rng()*674,y=185+rng()*135,belly=clamp((y-180)/105),len=9+rng()*30;
    if(rng()>belly*.92+.04)continue;
    stroke([[x,y],[x+len*.55,y-1.5-rng()*2],[x+len,y-4-rng()*3]],(storm?.15:.08)+belly*(storm?.24:.14),.6+rng()*1.1);
   }
   g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);g.globalCompositeOperation='source-over';
   // Follow the union silhouette: no overlapping interior dome outlines.
   const crown=[];for(let x=30;x<740;x+=5){let y=Infinity;for(const l of lobes){const d=(x-l.x)/l.rx;if(Math.abs(d)<1)y=Math.min(y,l.y-l.ry*Math.sqrt(1-d*d));}crown.push(Number.isFinite(y)?[x,y]:null);}
   let fragment=[];for(let i=0;i<crown.length;i++){const p=crown[i];if(!p||Math.sin(i*.17+variant*2)>.78){if(fragment.length>2)stroke(fragment,.28,1.25);fragment=[];}else fragment.push(p);}if(fragment.length>2)stroke(fragment,.28,1.25);
   // Inner contours only in shaded folds. The unmarked paper completes the form.
   for(let i=0;i<lobes.length;i++){
    const l=lobes[i];
    if(i%2===0){const pts=[];for(let a=.2;a<1.6;a+=.12)pts.push([l.x+Math.cos(a)*l.rx*.78,l.y+Math.sin(a)*l.ry*.75]);stroke(pts,.16,1);}
   }
   for(let i=0;i<9;i++){const x=105+i*57,y=270+(rng()-.5)*12;stroke([[x,y],[x+20,y+3],[x+46,y-2]],storm?.32:.20,1.2);}
  }
  return c;
 }
 function paperPosition(t,width,height,reduced=false){
  const u=((t/48+.49)%1),x=-70+u*(width+140),y=height*.57+Math.sin(t*.13)*height*.055+Math.sin(t*.043+1)*height*.035;
  return {x,y,opacity:clamp(Math.min(u,1-u)*14)};
 }
 function create(){
  const atlas=createAtlas();let visible=0,overlay=null;
  function draw(ctx,{width,height,time=0,driftTime=time,dark=false,scene='mixed',wind=1,paper=null,reveal=true}){
   if(!overlay)overlay=document.createElement('canvas');const dpr=Math.min(2,root.devicePixelRatio||1),ow=Math.ceil(width*dpr),oh=Math.ceil(height*dpr);if(overlay.width!==ow||overlay.height!==oh){overlay.width=ow;overlay.height=oh;}
   const g=overlay.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,width,height);visible=0;
   for(const cloud of layout(scene)){
    const span=width+width*.65,drift=driftTime*(1+cloud.depth*2),x=((cloud.x*width+drift+width*.32)%span)-width*.32,y=cloud.y*height+Math.sin(time*.018+cloud.phase)*height*.009,size=Math.max(210,width*cloud.size),h=size*(400/768);
    g.globalAlpha=.32+cloud.depth*.59;g.drawImage(atlas.get(cloud.type,cloud.variant,dark),x-size*.5,y-h*.5,size,h);visible++;
   }
   g.globalAlpha=1;
   if(paper&&reveal)root.DriftCloudLight.illuminate(g,paper,root.DriftCloudLight.radius(width,height),dark);
   ctx.drawImage(overlay,0,0,overlay.width,overlay.height,0,0,width,height);
   if(paper&&reveal)root.DriftCloudLight.glow(ctx,paper,root.DriftCloudLight.radius(width,height),dark);
  }
  return {draw,snapshot:()=>({illustration:true,cloudDataKnown:false,rainDataKnown:false,cacheCount:atlas.count(),cacheLimit:16,visible,types:TYPES,revealMode:'current-light-only',trailCount:0})};
 }
 function createAtlas(){const cache=new Map();return {get(type,variant,dark){if(!TYPES.includes(type))type='sheet';variant=variant%2;const key=[type,variant,!!dark].join(':');if(!cache.has(key))cache.set(key,sprite(type,variant,dark));return cache.get(key);},count:()=>cache.size};}
 const api={layout,paperPosition,createAtlas,create};if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftPencilSky=api;
})(typeof globalThis==='object'?globalThis:this);
