'use strict';
// GL chase view: the paper stays clear of the text. No real GPU: see gl-chase-test-kit.cjs.
const fs=require('node:fs'),assert=require('node:assert/strict');
const GLC=require('./gl-chase.js');
const {chaseScene,PAPER_ALT_MAX}=require('./gl-chase-model.js');
const {parts,fakeCanvas,fakeGL,nanCheck,gpu,gcRoute,limbY,limbAt,A,B,route,wind,coast,L,sceneOf,DAY,NIGHT,frameIn,clear,rain,storm,cloudy,ER,RAD,mulM,len,dot,unit,smooth}=require('./gl-chase-test-kit.cjs');
// ---- task 6 fix F2: safeBottom keeps the paper above the dock text; its shadow fades out before it.
// Lowest/highest screen y of paper and shadow, from the real mesh and uniforms through the paper vertex shader.
function paperY(u,mesh){
  const cr=Math.cos(u.uRoll),sr=Math.sin(u.uRoll),cp=Math.cos(u.uPitch),sp=Math.sin(u.uPitch),se=Math.sin(u.uElev),ce=Math.cos(u.uElev),ca=Math.cos(u.uAng),sa=Math.sin(u.uAng);let lo=-1e9,hi=1e9;
  for(let i=0;i<mesh.length;i+=6){let [x,y,z]=[mesh[i]*u.uSize[1],mesh[i+1]*u.uSize[1],mesh[i+2]*u.uSize[1]];
    [x,z]=[cr*x-sr*z,sr*x+cr*z];[y,z]=[cp*y-sp*z,sp*y+cp*z];if(u.uShadow>.5)z=0;
    const w=1-(-(y*ce-z*se))/420;let px=x/w,py=-(y*se+z*ce)/w;if(u.uShadow>.5){px+=u.uShOff*.35;py=py*.9+u.uShOff;}
    const Y=sa*px+ca*py+u.uPos[1];lo=Math.max(lo,Y);hi=Math.min(hi,Y);}
  return {lo,hi};
}
function paperRun(scene,over,n){
  const {gl,cap}=gpu(),R=GLC.create(fakeCanvas(()=>gl)),ys=[],f0=frameIn(scene,over);
  for(let i=0;i<n;i++){cap.paper=[];assert.equal(R.draw(frameIn(scene,{dpr:2,...over,now:DAY+i*33.3})),true);
    const [sh,pa]=cap.paper;assert.equal(cap.paper.length,2);if(n>=600&&i%3)continue;ys.push({cut:sh.uCut,hy:limbY(cap.u,f0.H),sh:paperY(sh,cap.mesh),pa:paperY(pa,cap.mesh),pos:pa.uPos[1]});}
  R.dispose();return ys;
}
// name: width, height, top of the text, zoom. A phone on its side and a letter zoomed in have the least room.
const DOCKS={664:[390,664,480,1],747:[390,747,570,1],844:[390,844,660,1],side:[844,390,240,1],'side large':[932,430,246,1],close:[390,664,480,.5]};
parts(__filename,[...Object.keys(DOCKS),'rest'],part=>{
if(part!=='rest'){
const [W,H,safe,k]=DOCKS[part];for(const sc of [cloudy,rain,storm])for(let s=1;s<=3;s++){
  const ys=paperRun(sc,{W,H,k,safeBottom:safe,seed:'dock-'+s},600),lab=`${W}x${H} k ${k} safe ${safe} code ${sc.sky.code} seed ${s}`;
  const low=Math.max(...ys.map(y=>y.pa.lo)),top=Math.min(...ys.map(y=>y.pos-y.hy)),edge=Math.min(...ys.map(y=>y.pa.hi));
  assert(low<=safe,lab+': paper reaches '+low.toFixed(0));
  assert.deepEqual(ys.at(-1).cut.map(x=>+x.toFixed(3)),[(H-safe)*2,(H-safe+30)*2],'shadow fades over the last 30 px');
  assert(top>0,lab+': letter above the horizon by '+(-top).toFixed(0));assert(edge>0,lab+': paper leaves the screen');
}
return;}
// Missing, or with room to spare → today's picture, to the bit. The horizon does not move when the letter is raised.
{
  const a=paperRun(cloudy,{H:844},200),b=paperRun(cloudy,{H:844,safeBottom:undefined},200),c=paperRun(cloudy,{H:747,safeBottom:570},5),d=paperRun(cloudy,{H:747},5);
  assert.deepEqual(a,b);assert(a[0].cut[1]<0,'no text → the shadow is not cut');
  assert(/if\(uShadow>\.5\)\{float a=uShA\*uAlpha\*\(1\.-uDark\*\.3\)\*smoothstep\(uCut\.x,uCut\.y,gl_FragCoord\.y\);/.test(fs.readFileSync('tools/gl-chase.js','utf8')),'shadow fade is in the shader');
  // Resting spot = where the letter itself projects (uLetPx), sway aside: as low as the paper allows.
  // 425 and 330 were 450 and 360 before the approved 28% larger paper: a taller sheet has to rest higher to stay clear of the text.
  for(const [H,safe,min] of [[747,570,425],[664,480,330]]){const {gl,cap}=gpu(),R=GLC.create(fakeCanvas(()=>gl));let y=0;for(let i=0;i<30;i++)R.draw(frameIn(rain,{H,safeBottom:safe,now:DAY+i*16.7}));y=cap.u.uLetPx[1];
    assert(y>=min&&y<H*.64,`390x${H}: letter rests at ${y.toFixed(0)}, wanted ${min} or lower`);R.dispose();}
  assert(Math.abs(c[0].hy-d[0].hy)<.02*747,'horizon stays: '+c[0].hy.toFixed(0)+' vs '+d[0].hy.toFixed(0));
  const e=paperRun(cloudy,{H:844,safeBottom:5000},50),g=paperRun(cloudy,{H:844},50);assert(Math.abs(e[49].pos-g[49].pos)<1,'room to spare → same spot');
  // The text appearing mid-flight slides the letter up instead of jumping it.
  const {gl,cap}=gpu(),R=GLC.create(fakeCanvas(()=>gl));let last=null;
  for(let i=0;i<200;i++){cap.paper=[];R.draw(frameIn(cloudy,{H:664,now:DAY+i*16.7,safeBottom:i<100||i>150?undefined:480}));const y=cap.paper[1].uPos[1];if(last!==null)assert(Math.abs(y-last)<30,'frame '+i+' jumps '+(y-last).toFixed(0)+' px');last=y;}
  R.dispose();
}
},'gl chase safe area ok');
