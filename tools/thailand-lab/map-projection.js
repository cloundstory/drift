/* Flat map coordinates in projected km; geographic routes stay in lat/lon. */
(function(root){
 'use strict';const R=6371,rad=Math.PI/180;
 const project=p=>({x:R*p.lng*rad,y:R*Math.log(Math.tan(Math.PI/4+p.lat*rad/2))});
 const unproject=p=>({lng:p.x/R/rad,lat:(2*Math.atan(Math.exp(p.y/R))-Math.PI/2)/rad});
 function distance(a,b){const y=(b.lat-a.lat)*rad,x=(b.lng-a.lng)*rad,q=Math.sin(y/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(x/2)**2;return 2*R*Math.asin(Math.sqrt(Math.min(1,q)));}
 function bearing(a,b){const x=(b.lng-a.lng)*rad;return Math.atan2(Math.sin(x)*Math.cos(b.lat*rad),Math.cos(a.lat*rad)*Math.sin(b.lat*rad)-Math.sin(a.lat*rad)*Math.cos(b.lat*rad)*Math.cos(x))/rad;}
 function destination(p,angle,km){const d=km/R,b=angle*rad,lat=p.lat*rad,lng=p.lng*rad,y=Math.asin(Math.sin(lat)*Math.cos(d)+Math.cos(lat)*Math.sin(d)*Math.cos(b));return {lat:y/rad,lng:(lng+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(lat),Math.cos(d)-Math.sin(lat)*Math.sin(y)))/rad};}
 function mix(a,b,t){return destination(a,bearing(a,b),distance(a,b)*t);}
 function scaleBar(pxPerKm,latitude,targetPx=110){const kmPerPixel=Math.cos(latitude*rad)/pxPerKm,ideal=kmPerPixel*targetPx,power=10**Math.floor(Math.log10(ideal)),km=[1,2,5,10].map(v=>v*power).filter(v=>v<=ideal).at(-1)||power;return {km,pixels:km/kmPerPixel};}
 const api={project,unproject,distance,bearing,destination,mix,scaleBar};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftThaiMap=api;
})(typeof globalThis==='object'?globalThis:this);
