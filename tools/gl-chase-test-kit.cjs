'use strict';
// Shared by the test_gl_chase*.cjs files (split so they can run side by side): the fake WebGL2, one letter's inputs, camera maths.
const fs=require('node:fs'),assert=require('node:assert/strict');
const GLC=require('./gl-chase.js');
const {chaseScene,PAPER_ALT_MAX}=require('./gl-chase-model.js');
function fakeCanvas(getContext){const ls={};return {width:0,height:0,ls,getContext,addEventListener(t,f){ls[t]=f;},removeEventListener(t){delete ls[t];}};}
// keep=false: do not record calls (long runs that read their own captures would hold every argument of every frame).
function fakeGL(over={},keep=true){
  const calls=[],state={lost:false},made={};
  const gl=new Proxy({},{get(o,k){
    if(k in over)return over[k];
    if(typeof k!=='string')return undefined;
    if(k in made)return made[k];
    if(k==='calls')return calls;
    if(k==='state')return state;
    if(/^[A-Z0-9_]+$/.test(k))return made[k]=k.length;
    if(/^get(Shader|Program)Parameter$/.test(k))return ()=>true;
    if(k==='getParameter')return p=>[0,0,780,1688];
    if(k==='isContextLost')return ()=>state.lost;
    if(k==='isEnabled')return ()=>true;
    if(k==='getError')return ()=>0;
    if(k==='getExtension')return ()=>null;
    return made[k]=keep?(...args)=>{calls.push([k,...args]);return {};}:()=>({});
  }});
  return gl;
}
// Every number handed to a uniform* or bufferData call must be finite.
function nanCheck(calls,label){
  for(const c of calls){
    if(!/^uniform/.test(c[0])&&c[0]!=='bufferData'&&c[0]!=='bufferSubData')continue;
    for(const a of c.slice(1)){
      if(typeof a==='number')assert(Number.isFinite(a),label+': '+c[0]+' got '+a);
      else if(a&&ArrayBuffer.isView(a))for(let i=0;i<a.length;i++)assert(Number.isFinite(a[i]),label+': '+c[0]+' array['+i+']='+a[i]);
      else if(Array.isArray(a))for(const x of a)assert(Number.isFinite(x),label+': '+c[0]+' array has '+x);
    }
  }
}

// ---- a letter Bangkok → Chiang Mai
const A={lat:13.75,lng:100.5},B={lat:18.79,lng:98.98};
const route={posAt:p=>{p=Math.min(1,Math.max(0,p));return {lat:A.lat+(B.lat-A.lat)*p,lng:A.lng+(B.lng-A.lng)*p+.4*Math.sin(p*Math.PI)};}};
const wind=(lat,lng)=>({e:6*Math.sin(lat*.3)+2,n:3*Math.cos(lng*.2)});
const coast=[[{lat:13.4,lng:100.0},{lat:13.5,lng:100.6},{lat:13.2,lng:100.9},{lat:12.6,lng:101.2}],[{lat:12.5,lng:99.9},{lat:11.5,lng:99.6}]];
const L={lg:[[0,0,10,200,0,0,0,0,0],[0,0,10,200,2.4,2,0,0,61],[0,0,10,200,6,5,1,0,95],[0,0,10,200,0,0,0,0,2],[0,0,10,200,0,0,0,0,1],[0,0,10,200,0,0,0,0,3]]};
const sceneOf=(legIdx,prog,parked,cond)=>chaseScene(L,{legIdx,prog,parked:!!parked},cond||{wet:0,crease:0});
const DAY=Date.parse('2026-12-17T04:00:00Z'),NIGHT=Date.parse('2026-12-17T15:30:00Z');
const frameIn=(scene,over={})=>({W:390,H:844,dpr:3,now:DAY,dark:false,reduced:false,route,scene,wind,coast,k:1,yaw:0,seed:'letter-1',...over});
const clear=sceneOf(0,.3),rain=sceneOf(1,.45,false,{wet:.6,crease:.2}),storm=sceneOf(2,.6,true,{wet:.8,crease:.4}),cloudy=sceneOf(3,.5);
const ER=6371,RAD=Math.PI/180;
function gpu(){
  const cap={u:{},giants:[],lines:[],paper:[],mesh:null};
  const set=(n,v)=>{cap.u[n]=v;};
  const gl=fakeGL({
    getUniformLocation:(p,n)=>n,
    uniform1f:set,uniform2f:(n,x,y)=>set(n,[x,y]),uniform3fv:(n,v)=>set(n,[...v]),uniform4f:(n,x,y,z,w)=>set(n,[x,y,z,w]),uniformMatrix3fv:(n,t,v)=>set(n,[...v]),
    bufferData:(t,a)=>{if(a&&a.buffer&&a.buffer.byteLength===6*1200*4&&a.length)cap.lines.push(Float32Array.from(a));
      if(a&&a.buffer&&a.buffer.byteLength===11*80*4&&a.length){cap.giants=[];for(let o=0;o<a.length;o+=11)if(a[o+7]===4)cap.giants.push({seed:a[o+4],P:[a[o],a[o+1],a[o+2]],r:a[o+3],dens:a[o+5],ax:a[o+8],ay:a[o+9],gv:Math.floor(a[o+10])});}},
    bufferSubData:(t,o,a)=>{cap.mesh=Float32Array.from(a);},
    drawElements:()=>{cap.paper.push({...cap.u});}
  },false);
  return {gl,cap};
}
const mulM=(m,v)=>[m[0]*v[0]+m[3]*v[1]+m[6]*v[2],m[1]*v[0]+m[4]*v[1]+m[7]*v[2],m[2]*v[0]+m[5]*v[1]+m[8]*v[2]];
const len=v=>Math.hypot(...v),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=(lat,lng)=>[Math.cos(lat*RAD)*Math.sin(lng*RAD),Math.sin(lat*RAD),Math.cos(lat*RAD)*Math.cos(lng*RAD)];
function gcRoute(A,B){const a=unit(...A),b=unit(...B),w=Math.acos(dot(a,b));return {km:w*ER,posAt:p=>{const s=Math.sin(w),x=Math.sin((1-p)*w)/s,y=Math.sin(p*w)/s,v=a.map((q,i)=>q*x+b[i]*y);return {lat:Math.asin(v[1])/RAD,lng:Math.atan2(v[0],v[2])/RAD};}};}
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
// Screen y of the horizon straight ahead, from the camera itself (about 22% of H from the top; it varies with the route).
function limbY(u,H){const E=u.uE,M=u.uM,l=len(E),Ue=E.map(x=>x/l),f=[-M[2],-M[5],-M[8]],h=f.map((x,i)=>x-Ue[i]*dot(f,Ue)),hl=len(h),dip=Math.acos(1/l),q=mulM(M,h.map((x,i)=>x/hl*Math.cos(dip)-Ue[i]*Math.sin(dip)));return H/2-q[1]*u.uF/-q[2];}
// The horizon in the screen column x: the first pixel, going down, whose ray meets the globe (the limb curves on wide screens).
function limbAt(u,W,H,x){const E=u.uE,M=u.uM,EE=dot(E,E),hit=y=>{const q=[(x-W/2)/u.uF,(H/2-y)/u.uF,-1],v=[0,1,2].map(i=>M[i*3]*q[0]+M[i*3+1]*q[1]+M[i*3+2]*q[2]),b=dot(v,E)/len(v);return b<0&&b*b>EE-1;};
  let a=-H,b=H;for(let i=0;i<40;i++){const m=(a+b)/2;if(hit(m))b=m;else a=m;}return b;}
// Silhouette of each shape, measured from cloudPuffs: top above the foot in ay (lowest..highest over cloud seeds), half width in ax. The flat foot is at -.42 ay.
// A long test cut into parts that share nothing: run plainly it starts one process per part and fails if any part fails;
// `node <file> <part>` runs one part.
function parts(file,names,body,done){
  const {spawn}=require('node:child_process'),one=process.argv[2];
  if(one!==undefined){assert(names.includes(one),'unknown part '+one);body(one);return;}
  Promise.all(names.map(n=>new Promise(ok=>{let out='';const c=spawn(process.execPath,[file,n],{stdio:['ignore','pipe','pipe']});
    c.stdout.on('data',d=>out+=d);c.stderr.on('data',d=>out+=d);c.on('error',e=>ok([n,1,String(e)]));c.on('close',code=>ok([n,code,out]));}))).then(rs=>{
    const bad=rs.filter(r=>r[1]!==0);for(const [n,code,out] of bad)console.error(`part ${n} failed (${code})\n${out}`);
    if(bad.length)process.exitCode=1;else console.log(done);});
}
module.exports={parts,fakeCanvas,fakeGL,nanCheck,gpu,gcRoute,limbY,limbAt,A,B,route,wind,coast,L,sceneOf,DAY,NIGHT,frameIn,clear,rain,storm,cloudy,ER,RAD,mulM,len,dot,unit,smooth};
