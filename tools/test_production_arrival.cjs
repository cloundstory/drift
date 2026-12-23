'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),motion=require('./arrival-choreography.js');
const block=html.split('/* BEGIN ARRIVAL_CHOREOGRAPHY */')[1].split('/* END ARRIVAL_CHOREOGRAPHY */')[0];
assert.equal(block.trim(),fs.readFileSync('tools/arrival-choreography.js','utf8').trim());
function fn(name){const s=html.indexOf('function '+name+'(');assert(s>=0,name);return html.slice(s,html.indexOf('\n}',s)+2);}
const cases=[];
for(const size of [[1280,669],[390,793],[844,339]])for(const speed of [5,34])for(const hz of [30,60,120]){
 let now=0,done=0;const nodes=new Map(),stage={style:{}},poses=[];
 const $=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',disabled:true,hidden:false,classList:{remove(){}},focus(){}});return nodes.get(id);};
 const c=vm.createContext({Math,DriftArrival:motion,REDUCED:false,RENDER:{now:()=>now},aPHASE:'globe',aT0:0,aStart:0,aFrame:null,aBaseZoom:1.2,aSPD:speed,aRAF:null,dT:0,aDone:()=>done++,stage,$,document:{body:{classList:{remove(){}}}},G:{zTarget:1.2},renderGlobe(){},aPaint(){poses.push({...c.aFrame});}});
 vm.runInContext(fn('readyArrival')+fn('aTick')+fn('pickArrival')+fn('aFinish'),c);
 let previous=null,overlap=false;
 for(let i=0;i<=Math.ceil(8*hz);i++){
   now=i*1000/hz;vm.runInContext(`aTick(${1/hz})`,c);const p=c.aFrame;
   for(const [k,v]of Object.entries(p))if(k!=='phase')assert(Number.isFinite(v),k);
   if(p.world>0&&p.op>0)overlap=true;
   if(previous){assert(p.z<=previous.z+1e-7);assert(Math.abs(p.x-previous.x)<.025);assert(p.world<=previous.world+1e-7);}
   const ratio=1079/760,bw=Math.min(size[0]*.68,380,size[1]*.61/ratio),persp=820/(820+p.z),x=size[0]/2+p.x*size[0]*persp,y=size[1]/2+p.y*size[1]*persp;
   assert(x>0&&x<size[0]);assert(y>0&&y<size[1]);assert(bw>0);
   previous=p;
 }
 assert(overlap,'paper appears before globe disappears');assert.equal(done,0);assert.equal(c.aPHASE,'wait');assert.equal($('#arrivalPick').disabled,false);
 const resting={...c.aFrame};now+=30000;vm.runInContext('aTick()',c);assert.deepEqual(c.aFrame,resting,'no idle hover');
 vm.runInContext('pickArrival();pickArrival()',c);const pickedAt=c.aT0;
 for(let i=0;i<=Math.ceil(1.7*hz);i++){now=pickedAt+i*1000/hz;vm.runInContext(`aTick(${1/hz})`,c);}
 assert.equal(c.aPHASE,'off');assert.equal(done,1);assert.equal(stage.style.opacity,'1');assert.equal($('#arrivalActions').hidden,true);
 cases.push({size,speed,hz,passed:true});
}
// Actual mesh drawing: inspect projected corners, not only the sheet center.
for(const [W,H]of [[1280,669],[390,793],[844,339]]){
 const points=[],calls=[];let gradients=0;
 const g=new Proxy({createRadialGradient(){return{addColorStop(){}}},createLinearGradient(...args){gradients++;calls.push(['gradient',...args]);return{addColorStop(){}}},moveTo(x,y){points.push([x,y]);calls.push(['move',x,y]);},lineTo(x,y){points.push([x,y]);calls.push(['line',x,y]);}},{get:(o,k)=>k in o?o[k]:(...a)=>calls.push([k,...a])});
 const canvas={width:W,height:H,getContext:()=>g},light=[.34,-.46,-.82],norm=Math.hypot(...light);
 const c=vm.createContext({Math,innerWidth:W,innerHeight:H,devicePixelRatio:1,$:()=>canvas,dTW:760,dTH:1079,dTEX:{},dTEX_BACK:{},dT:8,aSPD:34,aFrame:motion.sample(8,34),schemeNow:false,DRIFT_FOC:820,DRIFT_LIGHT:light.map(x=>x/norm),DriftArrival:motion,REDUCED:false,dWindOf:s=>s/45,dStreaks(){}});
 vm.runInContext(fn('meshPoints')+fn('dWarp')+fn('aPaint')+'aPaint()',c);
 assert.equal(gradients,1,'one whole-sheet light pass instead of triangle seams');
 for(const [x,y]of points){assert(x>=0&&x<=W,`edge stays inside ${W} px viewport`);assert(y>=0&&y<=H,'sheet stays inside vertical bounds');}
 const first=JSON.stringify(calls);calls.length=0;points.length=0;gradients=0;c.dT=80;vm.runInContext('aPaint()',c);assert.equal(JSON.stringify(calls),first,'resting mesh does not keep rippling');
}
// Actual openRead branch: cancellation/entry cannot persist pickup early.
let callback=null,writes=0,reads=0;const L={dir:'in',pk:0,id:'incoming'};
const c=vm.createContext({letterState:()=>({arrived:true,gone:false}),Date,store:{put:()=>writes++},closeSheet(){},openArrive:(letter,done)=>callback=done,$:()=>({classList:{add(){}}})});
vm.runInContext(fn('openRead'),c);c.L=L;vm.runInContext('openRead(L)',c);assert.equal(L.pk,0);assert.equal(writes,0);
c.openRead=()=>reads++;callback();assert.equal(L.pk,1);assert.equal(writes,1);assert.equal(reads,1);
const report={date:new Date().toISOString(),passed:true,cases,checks:['shipped aTick at 30/60/120 Hz and three viewports','weak/strong destination wind','paper/globe overlap and continuous approach','ground rest and actual mesh stay still indefinitely','projected sheet corners fit three viewports','whole-sheet lighting avoids repeated triangle overlays','pickup starts only after user action and completes once','full opacity and controls reset','openRead persists pk only after successful pickup','embedded offline source parity']};
fs.writeFileSync('PRODUCTION_CINEMATIC_ARRIVAL_TESTS.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
