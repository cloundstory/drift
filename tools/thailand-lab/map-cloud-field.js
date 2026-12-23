/* Continuous illustrative cloud veil in projected kilometres, not cloud forecasts. */
(function(root){
 'use strict';const light=root.DriftCloudLight;
 function cellVariant(x,y){let n=Math.imul(x,73856093)^Math.imul(y,19349663);return ((n>>>0)%4);}
 function create(){
  const atlas=root.DriftPencilSky.createAtlas(),tiles=new Map();let overlay=null,base=null,baseKey='',visible=0,lens=null;
  function tile(variant,dark){
   const key=variant+':'+dark;if(tiles.has(key))return tiles.get(key);
   const c=document.createElement('canvas');c.width=960;c.height=704;const g=c.getContext('2d');
   // All four families blend over a continuous veil; no isolated sticker gaps.
   const styles=[['sheet',0,15,45,930,400],['wisp',variant%2,80,110,760,400],['puff',variant%2,90+variant*13,120-variant*13,760,470],['sheet',1,20,400,900,300]];
   if(variant===3)styles[2][0]='rain';
   for(const [type,v,x,y,w,h] of styles){g.globalAlpha=type==='sheet'?.45:type==='wisp'?.36:.78;g.drawImage(atlas.get(type,v,dark),x,y,w,h);}
   // Tiles overlap beyond their geographic cells and fade at their outer edges.
   g.globalAlpha=1;g.globalCompositeOperation='destination-in';for(const vertical of [false,true]){const size=vertical?c.height:c.width,gradient=g.createLinearGradient(0,0,vertical?0:size,vertical?size:0);gradient.addColorStop(0,'rgba(0,0,0,0)');gradient.addColorStop(.13,'#000');gradient.addColorStop(.87,'#000');gradient.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gradient;g.fillRect(0,0,c.width,c.height);}g.globalCompositeOperation='source-over';tiles.set(key,c);return c;
  }
  function draw(ctx,{screen,scale,width,height,dark,pointAt,project,unproject,paper,enabled=true,coverage=.90}){
   if(!overlay){overlay=document.createElement('canvas');base=document.createElement('canvas');}const dpr=Math.min(2,root.devicePixelRatio||1),ow=Math.ceil(width*dpr),oh=Math.ceil(height*dpr);if(overlay.width!==ow||overlay.height!==oh){overlay.width=base.width=ow;overlay.height=base.height=oh;baseKey='';}
   const g=overlay.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,width,height);
   const tw=240,th=168,top=project(pointAt(0,0)),bottom=project(pointAt(width,height)),x0=Math.floor(top.x/tw),x1=Math.floor(bottom.x/tw),y0=Math.floor(bottom.y/th),y1=Math.floor(top.y/th);visible=0;
   const key=[width,height,scale,top.x,top.y,dark,coverage].join(':');if(key!==baseKey){
    const b=base.getContext('2d');b.setTransform(dpr,0,0,dpr,0,0);b.clearRect(0,0,width,height);b.fillStyle=dark?`rgba(43,53,58,${coverage})`:`rgba(235,236,229,${coverage})`;b.fillRect(0,0,width,height);
    b.globalAlpha=Math.min(1,coverage/.90);for(let y=y0-1;y<=y1+1;y++)for(let x=x0-1;x<=x1+1;x++){const p=screen(unproject({x:x*tw-60,y:(y+1)*th+48}));b.drawImage(tile(cellVariant(x,y),dark),p.x,p.y,(tw+120)*scale,(th+96)*scale);}b.globalAlpha=1;
    baseKey=key;
   }
   visible=(x1-x0+1)*(y1-y0+1);g.drawImage(base,0,0,base.width,base.height,0,0,width,height);
   lens=paper&&enabled?{x:paper.x,y:paper.y,radiusPx:light.radius(width,height)}:null;
   if(lens)light.illuminate(g,lens,lens.radiusPx,dark);
   ctx.drawImage(overlay,0,0,overlay.width,overlay.height,0,0,width,height);if(lens)light.glow(ctx,lens,lens.radiusPx,dark);
  }
  return {draw,step(){},reset(){lens=null;},snapshot:()=>({illustration:true,style:'continuous-pencil-cloud-field',cloudCoverKnown:false,windHeight:null,visualTimeScale:null,cloudMotion:'static-authored-field',visibleTiles:visible,cachedTiles:tiles.size,cachedSprites:atlas.count(),cacheLimit:24,coverage:'continuous',types:['wisp','puff','sheet','rain'],reveal:{mode:'current-light-only',trailCount:0,lens}})};
 }
 const api={cellVariant,create};if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftMapCloudField=api;
})(typeof globalThis==='object'?globalThis:this);
