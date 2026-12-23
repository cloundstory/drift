// Isolated copies of the existing paper spring, glide and mesh; no globe renderer.
(function(root){'use strict';const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function globePaperMotion(speed,gust,t,phase,reduced,kinematics){
  const mean=clamp(Number.isFinite(speed)?speed:18,0,120);
  const peak=clamp(Number.isFinite(gust)?gust:mean,mean,140);
  const time=reduced?0:t;
  // Recorded gust is a peak, not a live sample. These smooth, offset waves
  // express intermittent gusts without changing the journey's physical path.
  const envelope=(.5+.5*Math.sin(time*.73+phase))*(.6+.4*Math.sin(time*1.17+phase*1.7));
  const kick=reduced?0:(peak-mean)/100*envelope;
  const drive=clamp(Math.sqrt(mean/90)+kick*.65,0,1);
  // Smooth seeded noise changes the size and drift of each turn. No random
  // frame samples, fixed circular loop, or changes to the recorded route.
  const noise=(time,channel)=>{
    const i=Math.floor(time),f=time-i,s=f*f*f*(f*(f*6-15)+10);
    const hash=n=>{const v=Math.sin(n*127.1+phase*93.7+channel*311.7)*43758.5453;return (v-Math.floor(v))*2-1;};
    return hash(i)*(1-s)+hash(i+1)*s;
  };
  const glideAt=time=>{
    const n=noise(time*.19,1),m=noise(time*.137,2);
    const angle=(kinematics?kinematics.orbitPhase:time*(.48+Math.sqrt(mean/90)*.52))+phase*3
      +1.5*Math.sin(time*.113+phase)+noise(time*.097,3)*2.8;
    const turn=.15+.85*(noise(time*.121,4)*.5+.5);
    const radius=(7+drive*24)*(.65+.35*(noise(time*.163,5)*.5+.5));
    return {x:radius*(n*.40+Math.cos(angle)*turn*.65),
      y:radius*(m*.36+Math.sin(angle)*turn*.52),angle,turn};
  };
  const glide=glideAt(time);
  return {profile:'globe',phase,reduced,drive,kick,
    flap:reduced?0:(kinematics?kinematics.flapPhase:time*(1+Math.sqrt(mean/90)*3.6)),
    x:reduced?0:glide.x,y:reduced?0:glide.y,
    roll:(drive-.35)*.12+(reduced?0:Math.sin(glide.angle)*glide.turn*(.22+drive*.54)+noise(time*.23,6)*.16),
    pitch:reduced?0:Math.sin(time*(.9+drive*.8)+phase*1.9)*(.08+drive*.28)};
}
function paperSpring(position,velocity,target,omega,dt){
  const q=position-target,c=velocity+omega*q,decay=Math.exp(-omega*dt);
  return {position:target+(q+c*dt)*decay,velocity:(velocity-omega*c*dt)*decay};
}
function stepGlobePaper(state,wind,t,phase,reduced,condition={wet:0,crease:0,age:0}){
  const e=Number.isFinite(wind.e)?wind.e:0,n=Number.isFinite(wind.n)?wind.n:0;
  const gust=Number.isFinite(wind.gust)?wind.gust:Math.hypot(e,n);
  if(!state||reduced||state.reduced||t<state.time){
    state={time:t,e,n,gust,x:0,y:0,vx:0,vy:0,bank:0,bankV:0,pitch:0,pitchV:0,
      orbitPhase:0,flapPhase:0,wet:condition.wet,crease:condition.crease,reduced};
  }
  const elapsed=clamp(t-state.time,0,.1),steps=Math.max(1,Math.ceil(elapsed*120-1e-8)),h=elapsed/steps;
  let motion;
  for(let i=0;i<steps;i++){
    const u=reduced?0:state.time+(i+1)*h,k=1-Math.exp(-h/1.1);
    state.e+=(e-state.e)*k;state.n+=(n-state.n)*k;state.gust+=(gust-state.gust)*k;
    const materialK=1-Math.exp(-h/1.8);
    state.wet+=(condition.wet-state.wet)*materialK;state.crease+=(condition.crease-state.crease)*materialK;
    const response=1+state.wet*.65+state.crease*.20;
    const speed=Math.hypot(state.e,state.n),strength=clamp(Math.sqrt(speed/90),0,1);
    state.orbitPhase+=(.48+strength*.52)*h/Math.sqrt(response);
    state.flapPhase+=(1+strength*3.6)*h*(1-state.wet*.28-state.crease*.12);
    motion=globePaperMotion(speed,state.gust,u,phase,reduced,state);
    const norm=speed>1e-6?speed:1,alongE=state.e/norm,alongN=state.n/norm;
    // The same gust drives drift, bank and edge deformation. A small downstream
    // bias lets a turn open out into a glide instead of circling a fixed center.
    const along=(motion.y+motion.drive*(5+motion.kick*12))*(1+state.wet*.12),cross=motion.x;
    const targetE=alongE*along+alongN*cross,targetN=alongN*along-alongE*cross;
    const beforeX=state.vx,beforeY=state.vy;
    const omega=3.2/Math.sqrt(response);
    const sx=paperSpring(state.x,state.vx,targetE,omega,h),sy=paperSpring(state.y,state.vy,targetN,omega,h);
    state.x=sx.position;state.vx=sx.velocity;state.y=sy.position;state.vy=sy.velocity;
    const crossVelocity=state.vx*alongN-state.vy*alongE;
    const crossAcceleration=h>0?((state.vx-beforeX)*alongN-(state.vy-beforeY)*alongE)/h:0;
    const bankTarget=clamp(crossVelocity*.032+crossAcceleration*.012,-.70,.70);
    const bank=paperSpring(state.bank,state.bankV,bankTarget,4.5,h);
    state.bank=bank.position;state.bankV=bank.velocity;
    const pitch=paperSpring(state.pitch,state.pitchV,clamp((state.vx*alongE+state.vy*alongN)*.017+motion.kick*.35,-.30,.30),4.5,h);
    state.pitch=pitch.position;state.pitchV=pitch.velocity;
  }
  state.time=t;
  motion.x=reduced?0:state.x;motion.y=reduced?0:state.y;
  motion.roll=reduced?0:state.bank;motion.pitch=reduced?0:state.pitch;
  motion.velocity={e:state.vx,n:state.vy};
  motion.condition={wet:state.wet,crease:state.crease,age:condition.age};
  return {state,motion};
}
function meshPoints(W,H,t,wind,cols,rows,motion){
  if(motion&&motion.profile==='globe'){
    const drive=motion.drive,kick=motion.kick;
    const wet=motion.condition?.wet||0,crease=motion.condition?.crease||0;
    const sway=Math.min(W,H)*(.14+.66*drive+.12*kick)*(1-wet*.22-crease*.16),flap=motion.flap+motion.phase;
    const pts=[];
    for(let r=0;r<=rows;r++){
      const row=[],v=r/rows;
      for(let c=0;c<=cols;c++){
        const u=c/cols,edge=u*u;
        const wave=Math.sin(u*(1.05+drive*.65)*Math.PI*2-v*1.1-flap);
        const twist=Math.sin(flap*.47+v*3.2-u*1.7);
        const tip=Math.sin(flap*.83-u*5.3+v*4.1);
        const foldAxis=.38+.10*Math.sin(motion.phase)+v*.16;
        const fold=(Math.abs(u-foldAxis)-Math.abs(.5-foldAxis))*crease*W*.14;
        const droop=wet*H*.065*(v*v-.25);
        const z=sway*(wave*.55*edge+twist*.24*Math.sin(v*Math.PI)*(u-.5)+tip*.21*edge*Math.abs(v-.5)*2)+fold+droop;
        const x=(u-.5)*W+wave*sway*.07*(.15+edge);
        const y=(v-.5)*H+z*.46+(u-.5)*motion.pitch*H*.22;
        row.push({x,y,z,u,v});
      }
      pts.push(row);
    }
    return {pts,sway};
  }
  const sway=8+wind*46, freq=1.2+wind*3.2, speed=.6+wind*2.6, flap=wind*wind;
  const pts=[];
  for(let r=0;r<=rows;r++){
    const row=[], v=r/rows;
    for(let c=0;c<=cols;c++){
      const u=c/cols;
      let x=(u-.5)*W, y=(v-.5)*H;
      const ripple=Math.sin(u*freq*Math.PI*2+v*1.5-t*speed);
      const edge=Math.pow(u,1.6);
      const cornerBoost=1+flap*edge*Math.abs(v-.5)*2.4;
      x+=ripple*sway*.25*(.4+edge);
      const z=ripple*(sway*.5)*edge*cornerBoost;
      y+=z*.35;
      x+=Math.sin(v*Math.PI)*-sway*.15;
      row.push({x,y,z,u,v});
    }
    pts.push(row);
  }
  return {pts,sway};
}

// Screen presentation grows continuously with camera scale, including custom
// zoom. A small gesture must not switch from the country size to the close size.
function presentation(scale){
 const u=clamp((scale-.30)/1.5,0,1),k=u*u*(3-2*u);
 return {w:13+16*k,h:19+23*k,motionScale:.32+.46*k,shadow:4+2*k};
}
// Short pencil passages express the local measured wind under the paper.
// They are screen artwork; neither a forecast grid nor an extra route force.
function supportStrokes({center,size,wind,time=0,motion,reduced=false}){
 const speed=Math.hypot(wind.e||0,wind.n||0);
 if(reduced||!Number.isFinite(speed)||speed<.5)return {segments:[],speed};
 const e=wind.e/speed,n=wind.n/speed,span=25+size.h*1.4,tail=18+size.w*.65,period=span+tail;
 const pace=8+Math.sqrt(Math.min(speed,90))*3,segments=[];
 const kick=motion?.kick||0,flap=motion?.flap||0;
 for(let lane=0;lane<3;lane++){
  const head=(time*pace+lane*.337*period)%period,offset=(lane-1)*size.w*.68;
  const point=d=>{const u=d/span,cross=offset+Math.sin(u*Math.PI)*Math.sin(flap*.16+lane*1.9)*size.w*.07;return {x:center.x+e*(d-span*.62)+n*cross,y:center.y-n*(d-span*.62)+e*cross};};
  let a=point(0);
  for(let i=1;i<=18;i++){
   const d=span*i/18,b=point(d),behind=head-d,u=behind/tail;
   if(u>0&&u<1){const onset=clamp(behind/4,0,1),pressure=(1-u)*Math.sqrt(1-u)*onset,edge=Math.sin(Math.PI*d/span),alpha=(lane===1?.34:.24)*pressure*edge*(1+Math.min(.2,kick));if(alpha>.015)segments.push({a,b,alpha,width:pressure>.6?.9:.55});}
   a=b;
  }
 }
 return {segments,speed,direction:{x:e,y:-n}};
}
const api={step:stepGlobePaper,mesh:meshPoints,presentation,supportStrokes};if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftThaiPaper=api;})(typeof globalThis==='object'?globalThis:this);
