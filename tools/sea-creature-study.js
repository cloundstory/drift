(function(){
 'use strict';
 const $=s=>document.querySelector(s),app=$('#app'),specimen=$('#specimen');
 const art=DriftSeaCreature;
 let bridge=null,variant='pencil',anchor=art.ocean.indian,span=.34,dark=false,shown=true,model=art.compile(anchor,span),interval=null;
 let paintCount=0,costs=[],placementBuilds=1,back=false;
 DriftStudy.local.setItem('lw.v1.scheme','light');
 function command(code){return app.contentWindow.eval(code);}
 function layerList(){return variant==='outline'?['outline','water']:['outline','detail','hatch','water'];}
 function plate(){
   const w=specimen.clientWidth,h=specimen.clientHeight;if(!w||!h)return;
   const dp=Math.min(devicePixelRatio||1,2);specimen.width=Math.round(w*dp);specimen.height=Math.round(h*dp);
   const g=specimen.getContext('2d');g.setTransform(dp,0,0,dp,0,0);
   const scale=Math.min(w/244,h/118);g.translate(w*.5+3*scale,h*.49);g.scale(scale,scale);
   for(const key of layerList()){
     for(const [k,pts]of art.ink[key].entries()){
       for(let i=1;i<pts.length;i++){
         const a=pts[i-1],b=pts[i],weight=variant==='outline'?1:(a.pencilWeight+b.pencilWeight)*.5;
         const alpha=key==='hatch'?(variant==='atlas'?.36:.21):key==='water'?.28:key==='detail'?.50:.68;
         g.strokeStyle='rgba(73,66,52,'+(alpha*weight)+')';g.lineWidth=(key==='outline'?1.05:.70)*weight;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
       }
     }
   }
 }
 function build(){model=art.compile(anchor,span);placementBuilds++;}
 function paint(ctx,G){
   if(!shown)return;
   const began=performance.now(),painter=bridge.painter;
   const limb=z=>Math.max(0,Math.min(1,(z-.025)/.23));
   const day=(v,z)=>limb(z)*(.08+.92*G.shadeDay(v,z)),night=(v,z)=>limb(z)*G.shadeNight(v,z);
   ctx.save();ctx.beginPath();ctx.arc(G.CX,G.CY,G.R,0,Math.PI*2);ctx.clip();
   // Fixed surface geometry, exact world projection. Pressure belongs to each
   // authored vertex, not to time, distance, screen noise or drag/rest LOD.
   for(const key of layerList()){
     const alpha=key==='outline'?(variant==='outline'?.35:.57):key==='detail'?.42:key==='hatch'?(variant==='atlas'?.28:.17):.22;
     const width=key==='outline'?.93:key==='hatch'?.54:.62;
     painter(G,ctx,model[key],alpha*(dark?.88:1),width,true,dark?'38,47,59':'49,55,59',day,{pressure:variant!=='outline'});
     painter(G,ctx,model[key],alpha*(dark?1:.72),width,true,'171,187,200',night,{pressure:variant!=='outline'});
   }
   ctx.restore();paintCount++;costs.push(performance.now()-began);if(costs.length>600)costs.shift();
 }
 function camera(close=false,behind=false){
   if(!bridge)return;back=behind;
   bridge.camera(anchor.lat,anchor.lng+(behind?180:0),close?2.85:1.18);
   $('#status').textContent=behind?'ด้านหลังโลกบังภาพงูทะเล · หมุนกลับเพื่อค้นพบ':close?'ดูน้ำหนักเส้นใกล้ ๆ · ภาพยึดกับพิกัดเดิม':'ลากโลกเพื่อดูว่าเส้นติดกับผิว · เลื่อนเพื่อซูม';
 }
 function evidence(){
   if(!bridge)return;const sorted=costs.slice().sort((a,b)=>a-b);
   const marker=bridge.G.pipe(anchor.lat,anchor.lng);
   const report={variant,shown,dark,anchor,span,back,anchorProjected:marker,placementBuilds,vertices:art.count(model),paintCount,
     creatureCost:{samples:sorted.length,p95:sorted[Math.floor((sorted.length-1)*.95)]||0,max:sorted.at(-1)||0},
     storage:'study-memory',...bridge.snapshot()};
   $('#evidence').textContent=JSON.stringify(report);
 }
 document.querySelectorAll('[data-style]').forEach(b=>b.onclick=()=>{
   variant=b.dataset.style;document.querySelectorAll('[data-style]').forEach(el=>el.setAttribute('aria-pressed',el===b));plate();evidence();
 });
 $('#ocean').onchange=e=>{anchor=art.ocean[e.target.value];build();camera();evidence();};
 $('#size').onchange=e=>{span=Number(e.target.value);build();plate();evidence();};
 $('#show').onclick=()=>{shown=!shown;$('#show').textContent=shown?'มีงูทะเล':'แบบเดิม';$('#show').setAttribute('aria-pressed',shown);evidence();};
 $('#focus').onclick=()=>camera(true);$('#world').onclick=()=>camera();$('#back').onclick=()=>camera(false,true);
 $('#theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);$('#theme').textContent=dark?'กลางคืน':'กลางวัน';$('#theme').setAttribute('aria-pressed',dark);bridge?.scheme(dark?'dark':'light');plate();evidence();};
 $('#measure').onclick=()=>{
   if(!bridge)return;const b=$('#measure');b.disabled=true;b.textContent='กำลังวัด…';costs=[];bridge.resetMetrics();
   setTimeout(()=>{b.disabled=false;b.textContent='วัด 5 วินาที';evidence();$('#evidence').dataset.measurement=$('#evidence').textContent;
     const p=costs.slice().sort((a,b)=>a-b),p95=p[Math.floor((p.length-1)*.95)]||0;$('#status').textContent='ภาพสัตว์ · p95 '+p95.toFixed(2)+' ms / draw callback · '+p.length+' samples';},5000);
 };
 const ro=new ResizeObserver(()=>plate());ro.observe(specimen);
 app.addEventListener('load',()=>{
   try{
     bridge=command(`(()=>{const painter=DriftStudyLines.createPainter({projectInto:DriftStudyLines.createProjector()});return {
       G,painter,scheme:setSchemePref,stop:()=>RENDER.stop(),resetMetrics:()=>QUALITY.resetMetrics(),
       camera(lat,lng,z){G.target=null;G.rotY=lng*RAD;G.rotX=lat*RAD;G.vX=G.vY=0;G.zoom=G.zTarget=z;G.R=G.R0*z;G._key=null;RENDER.start();},
       snapshot:()=>({quality:QUALITY.snapshot(),runtime:RENDER.snapshot(),camera:{lat:G.rotX*DEG,lng:G.rotY*DEG,zoom:G.zoom,r:G.R,cx:G.CX,cy:G.CY},viewport:{w:W,h:H}})
     };})()`);
     command("closeSheet();resetHero();previewOff();selected=null;_windEpoch++;_windUntil=Date.now()+86400000;_windRequest=null;WIND_HERE=12;WIND_DIR=210;WIND_GUST=17;RAIN_HERE=0;WC_HERE=0;DUST.length=RAIN.length=SNOW.length=SPLASH.length=0;PILE.fill(0);");
     // Render on the world before real fog/weather/routes/letters; the sphere
     // itself owns clipping and lighting. This adds no animation-frame owner.
     const sphere=bridge.G.sphere;bridge.G.sphere=function(ctx){sphere.call(this,ctx);paint(ctx,this);};
     const d=app.contentDocument,style=d.createElement('style');style.textContent='.veil,#toast,.play{display:none!important}';d.head.appendChild(style);
     camera();plate();$('#error').hidden=true;interval=setInterval(evidence,500);evidence();
   }catch(error){$('#error').textContent='เปิดแบบศึกษาไม่สำเร็จ · '+error.message;console.error(error);}
 });
 addEventListener('pagehide',()=>{clearInterval(interval);ro.disconnect();bridge?.stop();});
 app.src='index.html?qa=living-world-study&renderer=production';
})();
