/* Approved B paper: deterministic baked detail with a bounded surface cache. */
(function(root){
 'use strict';
 function pixelScale(w,h,dpr=1){return Math.min(Math.max(1,dpr||1),2,8192/Math.max(w,h),Math.sqrt(6000000/(w*h)));}
 function material(canvas){
   const w=canvas.clientWidth,h=canvas.clientHeight,g=canvas.getContext('2d');if(!w||!h)return;
   // Deterministic, normalized coordinates: fibers stay attached to the sheet,
   // including after a resize. All marks bake once; none are made in a frame.
   let seed=812931;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
   g.save();
   const wash=g.createLinearGradient(0,0,w,h*.6);
   wash.addColorStop(0,'rgba(255,255,255,.20)');wash.addColorStop(.45,'rgba(255,255,255,0)');wash.addColorStop(1,'rgba(94,101,110,.035)');g.fillStyle=wash;g.fillRect(0,0,w,h);
   for(let i=0;i<6500;i++){
     const x=rnd()*w,y=rnd()*h,a=.025+rnd()*.065;
     g.fillStyle=i%3===0?'rgba(255,255,255,'+a+')':'rgba(99,104,112,'+(a*.4)+')';
     g.fillRect(x,y,.35+rnd()*.75,.3+rnd()*.65);
   }
   for(let i=0;i<1250;i++){
     const x=rnd()*w,y=rnd()*h,len=.8+rnd()*4.5,angle=rnd()*Math.PI;
     g.strokeStyle=i%3===0?'rgba(255,255,255,.17)':'rgba(99,104,112,.034)';g.lineWidth=.28+rnd()*.35;
     g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(angle)*len*.5,y+Math.sin(angle)*len*.7,x+Math.cos(angle)*len,y+Math.sin(angle)*len);g.stroke();
   }
   // Subtle compressed fibers near the edge, not printed lines over the text.
   const edge=g.createLinearGradient(0,0,w,0);edge.addColorStop(0,'rgba(97,82,56,.13)');edge.addColorStop(.013,'rgba(97,82,56,0)');edge.addColorStop(.975,'rgba(97,82,56,0)');edge.addColorStop(1,'rgba(88,74,51,.16)');g.fillStyle=edge;g.fillRect(0,0,w,h);
   const rim=g.createLinearGradient(0,0,0,h);rim.addColorStop(0,'rgba(255,255,244,.46)');rim.addColorStop(.012,'rgba(255,255,244,0)');rim.addColorStop(.984,'rgba(102,84,56,0)');rim.addColorStop(1,'rgba(102,84,56,.15)');g.fillStyle=rim;g.fillRect(0,0,w,h);
   // Tiny, irregular deckle silhouette. Bake alpha on both sides of the same
   // paper. A fresh letter has no invented aging / weather / folding scars.
   g.globalCompositeOperation='destination-in';g.fillStyle='#000';g.beginPath();
   for(let i=0;i<=80;i++){const x=w*i/80,y=.45+(.5+.5*Math.sin(i*2.31))*.9;i?g.lineTo(x,y):g.moveTo(x,y);}
   for(let i=0;i<=110;i++)g.lineTo(w-.45-(.5+.5*Math.sin(i*2.43))*.8,h*i/110);
   for(let i=80;i>=0;i--)g.lineTo(w*i/80,h-.55-(.5+.5*Math.sin(i*1.93))*.8);
   for(let i=110;i>=0;i--)g.lineTo(.4+(.5+.5*Math.sin(i*2.17))*.8,h*i/110);
   g.closePath();g.fill();g.restore();
 }

 function createCache(maxEntries=3,maxPixels=6000000){
   const entries=new Map();let pixels=0,hits=0,builds=0;
   function release(c){pixels-=c.width*c.height;c.width=c.height=0;}
   return {
     paint(canvas,key,build,scale=Math.min(root.devicePixelRatio||1,2)){
       const cached=entries.get(key);
       if(cached){
         hits++;entries.delete(key);entries.set(key,cached);
         canvas.width=cached.width;canvas.height=cached.height;
         const ctx=canvas.getContext('2d');ctx.drawImage(cached,0,0);
         ctx.setTransform(cached.driftScale,0,0,cached.driftScale,0,0);return;
       }
       builds++;build();const size=canvas.width*canvas.height;
       if(!size||size>maxPixels)return;
       while(entries.size&&(entries.size>=maxEntries||pixels+size>maxPixels)){
         const oldest=entries.keys().next().value;release(entries.get(oldest));entries.delete(oldest);
       }
       const copy=canvas.ownerDocument.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.driftScale=scale;copy.getContext('2d').drawImage(canvas,0,0);
       entries.set(key,copy);pixels+=size;
     },
     snapshot:()=>({entries:entries.size,pixels,hits,builds,maxEntries,maxPixels}),
     clear(){for(const c of entries.values())release(c);entries.clear();}
   };
 }
 const api={material,createCache,pixelScale};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftPaper=api;
})(typeof globalThis!=='undefined'?globalThis:this);
