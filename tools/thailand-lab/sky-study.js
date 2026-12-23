(function(){
 'use strict';const $=s=>document.querySelector(s),canvas=$('#skyCanvas'),ctx=canvas.getContext('2d'),sky=DriftPencilSky.create(),paper=DriftThaiPaper;
 const descriptions={mixed:['เมฆหลายชั้น','ริ้วบางไกล ๆ ก้อนขาวตรงกลาง และแถบเมฆใกล้ตัว เว้นพื้นที่ให้กระดาษได้หายใจ'],wisp:['เมฆริ้ว · เบาและยาว','วาดตามแนวลมด้วยเส้นที่ค่อย ๆ บางลง ให้ท้องฟ้ายังมีพื้นที่ว่าง'],puff:['เมฆก้อน · ขาวด้วยการเว้น','เว้นยอดเมฆไว้เป็นกระดาษขาว ใช้เส้นโค้งขาดช่วงและแรเงาใต้ก้อน'],sheet:['เมฆเป็นผืน · ซ้อนเป็นชั้น','แถบดินสอทอดยาว ความเข้มต่างกันเล็กน้อย ไม่มีเส้นรอบก้อนปิดสนิท'],rain:['ครึ้มฝน · น้ำหนักอยู่ข้างใต้','ยอดยังเว้นขาว ใต้ก้อนแรเงาแน่นขึ้น ฝนเป็นรอยดินสอสั้นเอียงตามลม']};
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
 let width=1,height=1,dark=false,scene='mixed',paused=reduced,time=0,windTime=0,travelTime=0,windValue=1,last=0,raf=null,paperState=null,grain=null,report=-1;
 document.body.classList.toggle('mobile',new URLSearchParams(location.search).has('mobile'));$('#pause').setAttribute('aria-pressed',paused);
 function texture(){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),rng=(function(){let s=317;return()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);})();
  for(let i=0;i<2400;i++){g.fillStyle=dark?'rgba(199,209,193,.025)':'rgba(81,82,69,.035)';g.fillRect(rng()*256,rng()*256,.6,.6);}grain=ctx.createPattern(c,'repeat');
 }
 function resize(){const b=canvas.getBoundingClientRect();width=b.width;height=b.height;const dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);texture();wake();}
 function prepareLetter(p){
  const wind={e:14*windValue,n:2,spd:14*windValue,gust:19*windValue},result=paper.step(paperState,wind,time,4.17,reduced);paperState=result.state;
  const motion=result.motion,size=width<500?{w:29,h:42}:{w:39,h:56},{pts}=paper.mesh(size.w,size.h,time,motion.drive,8,10,motion);
  return {wind,pts,opacity:p.opacity,center:{x:p.x+motion.x*.45,y:p.y-motion.y*.45},roll:-motion.roll};
 }
 function drawLetter(pose){
  const {pts}=pose;ctx.save();ctx.globalAlpha=pose.opacity;ctx.translate(pose.center.x,pose.center.y);ctx.rotate(pose.roll);ctx.beginPath();for(let c=0;c<=8;c++)c?ctx.lineTo(pts[0][c].x,pts[0][c].y):ctx.moveTo(pts[0][c].x,pts[0][c].y);for(let r=1;r<=10;r++)ctx.lineTo(pts[r][8].x,pts[r][8].y);for(let c=7;c>=0;c--)ctx.lineTo(pts[10][c].x,pts[10][c].y);for(let r=9;r>0;r--)ctx.lineTo(pts[r][0].x,pts[r][0].y);ctx.closePath();ctx.shadowColor=dark?'rgba(0,0,0,.13)':'rgba(74,81,74,.12)';ctx.shadowBlur=5;ctx.shadowOffsetY=3;ctx.fillStyle='#fdfcf8';ctx.fill();ctx.shadowColor='transparent';ctx.strokeStyle='rgba(91,104,95,.29)';ctx.lineWidth=.65;ctx.stroke();ctx.strokeStyle='rgba(110,119,110,.25)';for(let r=3;r<9;r+=2){ctx.beginPath();for(let c=1;c<7;c++)c===1?ctx.moveTo(pts[r][c].x,pts[r][c].y):ctx.lineTo(pts[r][c].x,pts[r][c].y);ctx.stroke();}ctx.restore();
 }
 function paint(dt=0){
  ctx.clearRect(0,0,width,height);ctx.fillStyle=dark?'#2e393e':'#f8f7f1';ctx.fillRect(0,0,width,height);ctx.fillStyle=grain;ctx.fillRect(0,0,width,height);
  const p=DriftPencilSky.paperPosition(travelTime,width,height),pose=prepareLetter(p),wind=windValue;
  sky.draw(ctx,{width,height,time,driftTime:windTime,dark,scene,wind,paper:pose.center,reveal:$('#reveal').getAttribute('aria-pressed')==='true'});
  if(scene==='rain'){
   ctx.strokeStyle=dark?'rgba(180,195,183,.19)':'rgba(98,107,99,.20)';ctx.lineWidth=.65;
   for(let i=0;i<100;i++){const x=((Math.sin(i*17.12)+1)*.5*width+windTime*5)%width,y=height*.27+((Math.sin(i*29.7)+1)*.5*height*.46+time*(17+i%13))%(height*.47);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+wind*2,y+5+i%5);ctx.stroke();}
  }
  drawLetter(pose);if(time-report>.3||dt===0){report=time;$('#evidence').textContent=JSON.stringify({scene,dark,paused,width,height,visualTime:time,reveal:$('#reveal').getAttribute('aria-pressed')==='true',wind,paperWind:pose.wind,letter:pose.center,...sky.snapshot(),providerAttempts:0});}
 }
 function tick(now){raf=null;const dt=last?Math.min(.05,(now-last)/1000):1/60;last=now;if(!paused){time+=dt;windValue+=(Number($('#wind').value)-windValue)*(1-Math.exp(-dt*1.4));windTime+=dt*windValue;travelTime+=dt*(.45+.55*windValue);}paint(dt);if(!paused&&!document.hidden)raf=requestAnimationFrame(tick);}
 function wake(){paint();if(raf===null&&!paused&&!document.hidden)raf=requestAnimationFrame(tick);}
 document.querySelectorAll('[data-sky]').forEach(b=>b.onclick=()=>{scene=b.dataset.sky;document.querySelectorAll('[data-sky]').forEach(el=>el.setAttribute('aria-pressed',el===b));$('#skyName').textContent=descriptions[scene][0];$('#skyDescription').textContent=descriptions[scene][1];wake();});
 $('#theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);$('#theme').setAttribute('aria-pressed',dark);texture();wake();};$('#reveal').onclick=()=>{$('#reveal').setAttribute('aria-pressed',$('#reveal').getAttribute('aria-pressed')!=='true');wake();};$('#pause').onclick=()=>{paused=!paused;$('#pause').setAttribute('aria-pressed',paused);last=0;wake();};$('#wind').onchange=()=>{wake();};
 addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(document.hidden&&raf!==null){cancelAnimationFrame(raf);raf=null;}last=0;if(!document.hidden)wake();});resize();
})();
