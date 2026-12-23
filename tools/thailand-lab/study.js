(function(){
 'use strict';
 const $=s=>document.querySelector(s),iframe=$('#app'),layout=DriftShortLayout,weather=DriftShortWeather;
 document.body.classList.toggle('mobile',new URLSearchParams(location.search).has('mobile'));
 let view='B',dark=false,reduced=matchMedia('(prefers-reduced-motion:reduce)').matches,bridge=null,letter=null,localWeather=null,cache=null,metrics={},apiAttempts=0,snapshot=null,context=null,weatherCache=null,weatherBuilds=0,streamBuilds=0;
 const localActive=()=>view!=='A'&&$('#weatherScale').value==='local'&&$('#coverage').value==='field'&&metrics.weight>0;
 const savedWeather=()=>snapshot&&$('#weatherScale').value==='local'&&$('#coverage').value==='field';
 const weatherHour=()=>Number($('#weatherHour').value)||0;
 let forecastField=()=>null;
 const routes={near:[13.86,100.515,'นนทบุรี'],province:[14.353,100.568,'อยุธยา']};
 const originalFetch=fetch.bind(window);
 window.shortStudyFetch=async(input,options)=>{
   const url=new URL(typeof input==='string'?input:input.url,location.href);
   if(url.origin!==location.origin){apiAttempts++;return new Response(JSON.stringify({results:[],hourly:{},address:{}}),{headers:{'Content-Type':'application/json'}});}
   return originalFetch(url,options);
 };
 function command(code){return iframe.contentWindow.eval(code);}
 function update(){
   if(!bridge)return;
   if(savedWeather())forecastField=weather.sampler(snapshot,context,weatherHour());
   const target=routes[$('#route').value],progress=Number($('#progress').value)/100;
   $('h1').textContent='ประเทศไทย · กรุงเทพฯ → '+target[2];
   // The night study also shifts the fixture's solar time by twelve hours.
   // A/B retain identical records within each selected day/night preset.
   letter={id:'thailand-lab-'+$('#route').value,dir:'out',f:{n:'ผู้เขียนตัวอย่าง',p:'กรุงเทพ',la:13.756,lo:100.501},t:{n:'ผู้รับตัวอย่าง',p:target[2],la:target[0],lo:target[1]},s:Date.UTC(2026,9,8,dark?12:0),th:12,ct:0,lo:-1,lg:Array.from({length:12},(_,i)=>[1,0,12+i*.4,210+i*1.5,0,0,0,22,0]),bd:'จดหมายตัวอย่างในสายลมระยะใกล้'};
   const a=bridge.A(letter),b=bridge.B(letter),reference={lat:13.8,lng:100.5};
   const broad=layout.fixtureField(layout.fieldPlan({a,b,local:false},bridge.geo),reference,bridge.geo);
   localWeather=layout.fixtureField(layout.fieldPlan({a,b,local:true},bridge.geo),reference,bridge.geo);
   if(savedWeather()){
     // Same saved forecast and record in A/B. Never shrink v4 broad field bounds.
     // Position slider is a visual study, not twelve hours of new weather.
     // Hold the selected forecast instant; night is a lighting comparison.
     letter.s=Date.parse(snapshot.times[weatherHour()]+'Z')-12*progress*3600000+(dark?12*3600000:0);
     letter.lg=letter.lg.map((l,i)=>{
       const p=bridge.mix(a,b,i/11),w=forecastField(p);
       if(!w)throw Error('เส้นทางอยู่นอกพยากรณ์ที่บันทึก');
       return [1,0,w.spd,(Math.atan2(w.e,w.n)*180/Math.PI+540)%360,w.rain,w.rain>.05?2:0,0,w.gust,0];
     });
   }else if($('#coverage').value==='field')letter.wf=command('wfEncode('+JSON.stringify(broad.slices.flat().map(w=>({spd:w.spd,dir:(Math.atan2(w.e,w.n)*180/Math.PI+540)%360})))+')');
   iframe.contentWindow.shortFixture=letter;
   command(`{
     const L=shortFixture;
     store.saveAll([L]);
     closeSheet();resetHero();selected=L.id;PREVIEW={id:L.id,h:L.th*${progress},play:false};
     _windEpoch++;_windUntil=Date.now()+86400000;_windRequest=null;WIND_HERE=16;WIND_DIR=215;WIND_GUST=24;RAIN_HERE=0;WC_HERE=0;
     DUST.length=RAIN.length=SNOW.length=SPLASH.length=0;PILE.fill(0);
     setSchemePref('${dark?'dark':'light'}');setMotionPreference(${reduced});
     for(const selector of ['#play','#dock','header','#btnWrite','#status']){
       const el=document.querySelector(selector);if(el)el.style.display='none';
     }
     RENDER.start();
   }`);
   letter=iframe.contentWindow.shortFixture;cache=null;weatherCache=null;
   fit();$('#distance').textContent=Math.round(bridge.distance(bridge.A(letter),bridge.B(letter)))+' กม.';
   $('#caption').textContent=view==='A'?'ภาพเดิมของการเดินทาง':'กระดาษร่อนผ่านอากาศของพื้นที่';
   describe();
   document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
 }
 function fit(){
   if(!bridge||!letter)return;
   const a=bridge.A(letter),b=bridge.B(letter),d=bridge.distance(a,b),span=bridge.span(letter),box=bridge.G.fitBox();
   let region=layout.camera({distance:d,span,box,radius:bridge.G.R0});
   const blend=view!=='A'?region.weight:0,p=bridge.position(letter,Number($('#progress').value)/100);
   bridge.G.CX=bridge.G.W*(bridge.centerX+(.5-bridge.centerX)*blend);
   bridge.G.CY=bridge.G.H*(bridge.centerY+(.5-bridge.centerY)*blend);bridge.G._key=null;
   region=layout.camera({distance:d,span,box:bridge.G.fitBox(),radius:bridge.G.R0});
   const center=bridge.mix(p,bridge.mix(a,b,.5),blend*.84);
   command('CFG.ZOOM_MAX=60');
   const original=bridge.nativeFit(span),zoom=original+(region.zoom-original)*blend;
   command('CFG.ZOOM_MAX='+(blend>0?520:60));bridge.G.focus(center,zoom);cache=null;
   const local=view!=='A'&&$('#weatherScale').value==='local'&&$('#coverage').value==='field'&&blend>0;
   const plan=layout.fieldPlan({a,b,local},bridge.geo);
   const full=$('#coverage').value==='field';
   metrics={distance:d,span,weight:blend,targetZoom:zoom,coverage:$('#coverage').value,view,progress:Number($('#progress').value),weatherScale:local?'local':'broad',fieldWidth:full?2*plan.half:null,fieldSpacing:full?plan.spacing:null,fieldLocations:full?plan.points.length:letter.lg.length};
   if(savedWeather())Object.assign(metrics,{source:snapshot.kind,provider:snapshot.provider,model:snapshot.model,modelRun:snapshot.run,capturedAt:snapshot.capturedAt,contextIssued:context?.issued??null,weatherTime:snapshot.times[weatherHour()]+'Z',fieldLocations:snapshot.requestedLocations,fieldSpacing:snapshot.nominalModelKm,fieldWidth:snapshot.bounds?(snapshot.bounds.north-snapshot.bounds.south)*111:snapshot.step*(snapshot.size-1)*111,interpolation:snapshot.interpolation,missingVariables:snapshot.unavailable??[]});
   describe();
 }
 function describe(){
   $('#weatherScale').disabled=$('#coverage').value!=='field';
   $('#weatherHour').disabled=!savedWeather();
   const detail=savedWeather()?'กรมอุตุฯ · กริด 3 กม. · ลมและฝนรายชั่วโมง · '+$('#weatherHour').selectedOptions[0]?.textContent:$('#coverage').value==='field'?'สนามลมจำลอง · ไม่ใช่อากาศจริง':'ลมจำลองเฉพาะแนวเดินทาง';
   $('#description').textContent=detail;
 }
 function adaptive(L,progress){
   const live=bridge.G,g={...live,rotX:live.target?.x??live.rotX,rotY:live.target?.y??live.rotY,R:live.R0*live.zTarget,zoom:live.zTarget},center={lat:g.rotX*180/Math.PI,lng:g.rotY*180/Math.PI},kmPerPixel=6371/g.R;
   const scale=6371/(g.R0*metrics.targetZoom),halfView=Math.hypot(g.W,g.H)*scale*.5,quant=Math.max(.002,halfView/6371*180/Math.PI*.08);
   const key=[L.id,$('#coverage').value,metrics.weatherScale,Math.round(progress*6),Math.round(center.lat/quant),Math.round(center.lng/quant),Math.round(g.zoom/5),g.W,g.H].join(':');
   if(cache?.key===key){Object.assign(metrics,cache.stats);return cache.lines;}
   const field=bridge.field(L),local=localActive(),a=bridge.A(L),b=bridge.B(L),dist=bridge.distance(a,b);
   const mid=local?localWeather.mid:field?field.pts.mid:bridge.mix(a,b,.5),brg=local?localWeather.bearing:field?field.pts.brg:bridge.bearing(a,b),half=local?localWeather.half:field?.pts.half;
   const nodes=field?null:bridge.nodes(a,b,L.lg.map(l=>({spd:l[2],dir:l[3]})));
   const real=savedWeather(),area=real||!!field,spacing=Math.pow(2,Math.round(Math.log2(scale*46)));
   const dataMid=real?(snapshot.center??{lat:snapshot.lat0+snapshot.step*4,lng:snapshot.lng0+snapshot.step*4}):mid;
   const result=layout.streams({center,mid:dataMid,bearing:real?0:brg,alongLimit:real?400:area?half:dist*.5,acrossLimit:real?400:area?half:dist*.16,
     halfView,kmPerPixel:scale,spacing:area?spacing:Math.min(spacing,dist/6),spacingAcross:area?spacing:Math.min(spacing,dist*.16*.65),
     confidence:p=>area?1:Math.pow(Math.max(0,1-Math.pow(layout.coordinates(p,mid,brg,bridge.geo).across/(dist*.16),2)),.9),
     acceptSeed:p=>{const q=g.pipe(p.lat,p.lng);return q.z>.1&&q.x>-180&&q.x<g.W+100&&q.y>-180&&q.y<g.H+100;},
     rows:Math.min(16,Math.max(7,Math.ceil(g.H/46))),cols:Math.min(22,Math.max(6,Math.ceil(g.W/50))),maxSteps:64,
     sample:p=>real?forecastField(p):local?layout.fieldSample(localWeather,p,Math.round(progress*6)/6,bridge.geo):field?bridge.sample(field,p.lat,p.lng,Math.round(progress*6)/6):bridge.nodeWind(nodes,p.lat,p.lng)},bridge.geo);
   const lines=result.lines.map(line=>{const points=line.map(p=>bridge.xyz(p.lat,p.lng));points.w=line.w;points.spd=line.spd;points.phase=(Math.sin(line[0].lat*131+line[0].lng*47)+1)*.5;return points;});
   const stats={streams:lines.length,sampleCalls:result.samples,clipped:result.outside,presentation:'geographic-weather-flow'};
   streamBuilds++;cache={key,lines,stats};Object.assign(metrics,stats);return lines;
 }
 function drawFlow(ctx,lines,alpha,time){
   const g=bridge.G,batches=new Map(),pose=[g.rotX,g.rotY,g.R,g.CX,g.CY].join(':');
   const cy=Math.cos(g.rotY),sy=Math.sin(g.rotY),cx=Math.cos(g.rotX),sx=Math.sin(g.rotX);
   let segments=0;
   for(const line of lines){
     if(line.pose!==pose){
       if(!line.projected)line.projected=line.map(()=>({x:0,y:0,z:0}));if(!line.distance)line.distance=new Array(line.length);line.distance[0]=0;
       for(let i=0;i<line.length;i++){const v=line[i],p=line.projected[i],x=v.x*cy-v.z*sy,z=v.x*sy+v.z*cy;p.x=g.CX+x*g.R;p.y=g.CY-(v.y*cx-z*sx)*g.R;p.z=v.y*sx+z*cx;}
       for(let i=1;i<line.length;i++)line.distance[i]=line.distance[i-1]+Math.hypot(line.projected[i].x-line.projected[i-1].x,line.projected[i].y-line.projected[i-1].y);
       line.pose=pose;
     }
     const length=line.distance.at(-1),pulse=weather.pulse({time,speed:line.spd,phase:line.phase,length,reduced});
     for(let i=1;i<line.length;i++){
       const a=line.projected[i-1],b=line.projected[i];if(a.z<.02||b.z<.02)continue;
       if((a.x<0&&b.x<0)||(a.x>g.W&&b.x>g.W)||(a.y<0&&b.y<0)||(a.y>g.H&&b.y>g.H))continue;
       const k=weather.traceAlpha(line.distance[i],pulse,length);
       const opacity=alpha*k*.32*line.w;
       if(opacity<.006)continue;const bin=Math.round(opacity*64),points=batches.get(bin)||[];
       if(!batches.has(bin))batches.set(bin,points);points.push(a.x,a.y,b.x,b.y);segments++;
     }
   }
   ctx.save();ctx.lineCap='round';ctx.lineWidth=.85;
   for(const [bin,pts]of batches){ctx.strokeStyle='rgba('+(dark?'202,214,211':'78,94,98')+','+(bin/64).toFixed(3)+')';ctx.beginPath();for(let i=0;i<pts.length;i+=4){ctx.moveTo(pts[i],pts[i+1]);ctx.lineTo(pts[i+2],pts[i+3]);}ctx.stroke();}
   ctx.restore();metrics.flowSegments=segments;metrics.flowTime=reduced?0:time;
 }
 function weatherLayer(){
   const live=bridge.G,g={...live,rotX:live.target?.x??live.rotX,rotY:live.target?.y??live.rotY,R:live.R0*live.zTarget},key=[weatherHour(),dark,g.W,g.H,Math.round(g.rotX*1e5),Math.round(g.rotY*1e5),Math.round(g.R),g.CX,g.CY].join(':');
   if(weatherCache?.key===key)return weatherCache;
   const columns=40,rows=Math.min(48,Math.max(16,Math.round(columns*g.H/g.W))),canvas=document.createElement('canvas');canvas.width=columns;canvas.height=rows;
   const ctx=canvas.getContext('2d'),image=ctx.createImageData(columns,rows),hatch=[],fall=[];let rainCells=0,knownCells=0,maxRain=0;
   const unproject=(x,y)=>{const vx=(x-g.CX)/g.R,vy=(g.CY-y)/g.R,q=vx*vx+vy*vy;if(q>=1)return null;return g.unrotate({x:vx,y:vy,z:Math.sqrt(1-q)});};
   for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){
     const x=(j+.5)/columns*g.W,y=(i+.5)/rows*g.H,v=unproject(x,y);if(!v)continue;
     const p=bridge.ll(v),w=forecastField(p);if(!w)continue;knownCells++;
     const rain=Math.max(0,w.rain),cloud=Math.max(0,w.cloud)/100,k=(i*columns+j)*4;
     const coverage=1,shade=Math.min(.30,cloud*.035+Math.sqrt(rain)*.13);
     image.data[k]=dark?168:57;image.data[k+1]=dark?185:70;image.data[k+2]=dark?183:77;image.data[k+3]=Math.round(shade*255);
     if(rain<.03)continue;rainCells++;maxRain=Math.max(maxRain,rain);
     const n=i*97+j*31,h=(Math.sin(n*1.17)+1)*.5,ox=(h-.5)*g.W/columns,oy=(Math.sin(n*.71)*.5)*g.H/rows;
     const a=unproject(x+ox-7,y+oy+3),b=unproject(x+ox+7,y+oy-3);
     if(a&&b)hatch.push({a,b,w:Math.min(1.4,Math.sqrt(rain)*.62)*coverage});
     if(h>Math.min(.75,rain*.55))continue;
     const target=bridge.destination(p,Math.atan2(w.e,w.n)*180/Math.PI,1),q=g.pipe(target.lat,target.lng);
     const lean=Math.max(-20,Math.min(20,(q.x-x)*.035)),track=[];
     for(let t=0;t<=8;t++){const v=unproject(x+ox+lean*t/8,y+oy-24+t*6);if(v)track.push(v);}
     if(track.length===9)fall.push({p:track,sp:.28+.18*h,ph:h,w:Math.min(1,Math.sqrt(rain)*.7)*coverage});
   }
   weatherBuilds++;ctx.putImageData(image,0,0);weatherCache={key,canvas,marks:{hatch,fall},stats:{rainCells,knownCells,maxRain,cloudHatches:hatch.length,rainTracks:fall.length}};
   return weatherCache;
 }
 function drawWeather(frame){
   if(!savedWeather()||view!=='B'||!metrics.weight)return false;
   const g=bridge.G,layer=weatherLayer(),ctx=frame.ctx;
   if(!g.target&&Math.abs(g.zoom-g.zTarget)<.01){ctx.save();ctx.beginPath();ctx.arc(g.CX,g.CY,g.R,0,Math.PI*2);ctx.clip();ctx.imageSmoothingEnabled=true;ctx.drawImage(layer.canvas,0,0,g.W,g.H);ctx.restore();}
   g.hatchClouds(ctx,layer.marks,.85);g.fall(ctx,layer.marks,reduced?0:1);
   Object.assign(metrics,layer.stats);return true;
 }
 function install(){
   const w=iframe.contentWindow;
   bridge=w.eval(`({G,hits:HITS,nativeFit:G.fitZoom.bind(G),distance:gcDist,bearing,destination:destPoint,mix:slerpLL,position:posAt,span:fitKm,field:wfOf,sample:wfAt,nodes:driftNodes,nodeWind:windAtNodes,xyz:toXYZ,ll:fromXYZ,A:L=>llOf(L.f),B:L=>llOf(L.t),geo:{distance:gcDist,bearing,destination:(p,b,d)=>destPoint(p.lat,p.lng,b,d)}})`);
   bridge.centerX=bridge.G.CX/bridge.G.W;bridge.centerY=bridge.G.CY/bridge.G.H;
   const nativeStep=bridge.G.step;
   bridge.G.step=function(dt){
     const target=this.target,result=nativeStep.call(this,dt);
     if(target&&view!=='A'&&metrics.weight>0&&!this.drag){
       if(layout.focusError(this,target)>.35)this.target=target;
       else{this.rotX=target.x;this.rotY=target.y;this.target=null;}
     }return result;
   };
   const nativeRender=w.renderGlobe;
   w.renderGlobe=function(dt){const blend=view!=='A'?metrics.weight||0:0;bridge.G.CX=bridge.G.W*(bridge.centerX+(.5-bridge.centerX)*blend);bridge.G.CY=bridge.G.H*(bridge.centerY+(.5-bridge.centerY)*blend);return nativeRender(dt);};
   const nativeStreams=w.driftStreams,nativeLetters=w.renderGlobeLetters,nativeRoutes=w.renderGlobeRoutes,nativeFlutter=w.drawFlutter;
   const nativeWind=w.globeLetterWind;
   w.globeLetterWind=function(L,st,position){
     if(localActive()){
       const wind=savedWeather()?forecastField(bridge.ll(position)):layout.fieldSample(localWeather,bridge.ll(position),st.prog,bridge.geo);
       if(wind)return {...wind,gust:wind.gust??L.lg?.[st.legIdx]?.[7]??22,source:savedWeather()?'saved-forecast':'study-local-fixture'};
     }return nativeWind(L,st,position);
   };
   const mesh=w.meshPoints;
   const nativeDrawStreams=bridge.G.streams,nativeWeather=w.renderGlobeWeather;
   bridge.G.streams=function(ctx,lines,alpha){if(view==='B'&&metrics.weight)return drawFlow(ctx,lines,alpha,bridge.visualTime||0);return nativeDrawStreams.call(this,ctx,lines,alpha);};
   w.renderGlobeWeather=function(frame){if(!drawWeather(frame))nativeWeather(frame);};
   w.driftStreams=(L,p)=>view==='B'&&metrics.weight>0?adaptive(L,p):nativeStreams(L,p);
   w.renderGlobeLetters=function(frame){
     if(view!=='B'||!metrics.weight)return nativeLetters(frame);
     // Study-only semantic scale for the paper; actual geographic position,
     // glide, condition and hit targets still use the native renderer.
     const fit=bridge.G.fitZoom;bridge.G.fitZoom=()=>bridge.G.zoom/(1.3+.9*metrics.weight);
     try{return nativeLetters(frame);}finally{bridge.G.fitZoom=fit;}
   };
   w.drawFlutter=function(ctx,cx,cy,width,height,t,wind,age,traces,motion){
     if(view==='A'||!metrics.weight||motion?.profile!=='globe')return nativeFlutter(...arguments);
     const cols=8,rows=10,{pts}=mesh(width,height,t,wind,cols,rows,motion);
     ctx.save();ctx.fillStyle=dark?'rgba(8,15,23,.15)':'rgba(73,83,88,.10)';
     ctx.beginPath();ctx.ellipse(cx+motion.x*.25,cy+height*.42+motion.y*.12,width*.37,height*.09,motion.roll,0,Math.PI*2);ctx.fill();
     ctx.translate(cx+motion.x,cy+motion.y);ctx.rotate(motion.roll);
     const outline=()=>{ctx.beginPath();for(let c=0;c<=cols;c++){const p=pts[0][c];c?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);}for(let r=1;r<=rows;r++){const p=pts[r][cols];ctx.lineTo(p.x,p.y);}for(let c=cols-1;c>=0;c--){const p=pts[rows][c];ctx.lineTo(p.x,p.y);}for(let r=rows-1;r>0;r--){const p=pts[r][0];ctx.lineTo(p.x,p.y);}ctx.closePath();};
     const light=ctx.createLinearGradient(-width*.5,-height*.5,width*.5,height*.5);
     light.addColorStop(0,'#fdfdfb');light.addColorStop(.65,'#f4f5f2');light.addColorStop(1,'#e8ecea');outline();ctx.fillStyle=light;ctx.fill();
     ctx.strokeStyle='rgba(105,113,112,.21)';ctx.lineWidth=.55;ctx.stroke();
     ctx.strokeStyle='rgba(113,122,125,.33)';ctx.lineWidth=.65;
     for(let r=3;r<rows-2;r+=2){ctx.beginPath();for(let c=1;c<=cols-2-(r%3);c++){const p=pts[r][c];c===1?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y);}ctx.stroke();}
     ctx.restore();
   };
   w.renderGlobeRoutes=function(frame){
     bridge.visualTime=frame.visualTime;
     nativeRoutes(frame);if(view!=='B'||!metrics.weight||!frame.sel)return;
     const ctx=frame.ctx,L=frame.sel.L;ctx.save();ctx.font='12px system-ui';ctx.textAlign='center';
     ctx.fillStyle=dark?'rgba(220,225,222,.68)':'rgba(74,85,91,.62)';
     for(const [pt,name,side]of [[bridge.A(L),L.f.p,-1],[bridge.B(L),L.t.p,1]]){
       const p=bridge.G.pipe(pt.lat,pt.lng);ctx.textAlign=side<0?'right':'left';
       if(p.z>.1&&p.x>80&&p.x<bridge.G.W-80&&p.y>24&&p.y<bridge.G.H-24)ctx.fillText(name,p.x+side*42,p.y+4);
     }ctx.restore();
   };
   update();
 }
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;update();});
 $('#route').onchange=update;$('#coverage').onchange=update;$('#weatherScale').onchange=update;$('#weatherHour').onchange=update;$('#reset').onclick=fit;
 $('#progress').oninput=update;
 $('#theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);$('#theme').setAttribute('aria-pressed',dark);update();};
 $('#motion').onclick=()=>{reduced=!reduced;$('#motion').setAttribute('aria-pressed',reduced);update();};
 addEventListener('resize',()=>{setTimeout(fit,100);});
 setInterval(()=>{if(!bridge)return;try{
   const state=command(`JSON.stringify({clock:RENDER.snapshot(),quality:QUALITY.snapshot(),camera:{zoom:G.zoom,target:G.zTarget,settled:!G.target&&Math.abs(G.zoom-G.zTarget)<.01,x:G.rotX,y:G.rotY,w:G.W,h:G.H},letter:store.letters()[0],paper:[...GLOBE_PAPER_STATES.values()].map(s=>s.motion),world:PENCIL_WORLD.snapshot(),endpoints:store.letters().map(L=>({a:G.pipe(L.f.la,L.f.lo),b:G.pipe(L.t.la,L.t.lo)}))})`);
   $('#evidence').textContent=JSON.stringify({view,reduced,dark,apiAttempts,weatherBuilds,streamBuilds,...metrics,...JSON.parse(state)});
   $('#evidence').dataset.case=[view,$('#route').value,$('#coverage').value,dark,reduced,metrics.weatherScale].join(':');
   $('#evidence').dataset.progress=metrics.progress;
   $('#evidence').dataset.weatherHour=weatherHour();
   $('#evidence').dataset.settled=JSON.parse(state).camera.settled;
   }catch(e){$('#evidence').textContent=JSON.stringify({view,...metrics,error:e.message});}},300);
 iframe.addEventListener('load',()=>{try{install();}catch(e){$('#error').hidden=false;$('#error').textContent='เปิดภาพศึกษาไม่สำเร็จ · '+e.message;console.error(e);}});
 Promise.all([originalFetch('tools/thailand-lab/app-baseline.html').then(r=>{if(!r.ok)throw Error('โหลดแอพไม่ได้');return r.text();}),originalFetch('tools/thailand-lab/weather-snapshot.json').then(r=>{if(!r.ok)throw Error('อ่านพยากรณ์กรมอุตุฯ ไม่ได้');return r.json();})]).then(([html,data])=>{
   context=null;
   snapshot=data;$('#weatherHour').replaceChildren(...data.times.map((t,i)=>{const option=document.createElement('option');option.value=i;option.textContent=new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(t+'Z'));return option;}));
   // Start at capture hour, not the rainiest hour; the viewer can compare times.
   const capture=Date.parse(data.capturedAt);$('#weatherHour').value=Math.max(0,data.times.findLastIndex(t=>Date.parse(t+'Z')<=capture));
   const base=new URL('./',location.href).href;
   iframe.srcdoc=html.replace('<head>','<head><base href="'+base+'">')
     .replace("const PENCIL_WORLD=(!DRIFT_IS_STUDY||new URLSearchParams(location.search).get('renderer')==='production')?installPencilWorld():null;","const PENCIL_WORLD=installPencilWorld();")
     .replace("const appStart=new URL('./',location.href).href;","const appStart=new URL('./',document.baseURI).href;")
     .replace('<script>','<script>window.fetch=(...args)=>parent.shortStudyFetch(...args);<\/script><script>');
 }).catch(e=>{$('#error').hidden=false;$('#error').textContent=e.message;});
})();
