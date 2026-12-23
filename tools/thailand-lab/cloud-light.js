/* A moving light lens, never a stored exploration/erasure trail. */
(function(root){
 'use strict';
 function strength(distance,radius){if(!Number.isFinite(distance)||!Number.isFinite(radius)||radius<=0||distance>=radius)return 0;const t=Math.max(0,distance)/radius;return .78*(1-t*t*(3-2*t));}
 function radius(width,height){return Math.max(44,Math.min(112,Math.min(width,height)*.20));}
 function illuminate(g,p,r,dark){
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||r<=0)return;
  g.save();
  g.beginPath();g.arc(p.x,p.y,r,0,Math.PI*2);g.clip();
  // Brighten the graphite itself before reducing the veil's opacity.
  g.globalCompositeOperation='source-atop';let light=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
  light.addColorStop(0,`rgba(255,253,240,${dark?.37:.25})`);light.addColorStop(.45,`rgba(255,254,246,${dark?.20:.12})`);light.addColorStop(1,'rgba(255,255,250,0)');g.fillStyle=light;g.fillRect(p.x-r,p.y-r,r*2,r*2);
  // Keep some cloud in the brightest part; outside the circle nothing changes.
  g.globalCompositeOperation='destination-out';light=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
  for(let i=0;i<=16;i++){const t=i/16;light.addColorStop(t,`rgba(0,0,0,${strength(t*r,r)})`);}g.fillStyle=light;g.fillRect(p.x-r,p.y-r,r*2,r*2);g.restore();
 }
 function glow(ctx,p,r,dark){if(!p)return;ctx.save();ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.clip();const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);g.addColorStop(0,`rgba(255,252,233,${dark?.095:.065})`);g.addColorStop(.65,`rgba(255,254,242,${dark?.025:.01})`);g.addColorStop(1,'rgba(255,255,250,0)');ctx.fillStyle=g;ctx.fillRect(p.x-r,p.y-r,r*2,r*2);ctx.restore();}
 const api={strength,radius,illuminate,glow};if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftCloudLight=api;
})(typeof globalThis==='object'?globalThis:this);
