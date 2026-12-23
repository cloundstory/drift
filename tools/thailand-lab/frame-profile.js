/* Opt-in bounded RAF/CPU sampling; absent from the ordinary user flow. */
(function(root){
 'use strict';
 const quantile=(xs,p)=>{const a=xs.slice().sort((a,b)=>a-b);return a[Math.min(a.length-1,Math.floor((a.length-1)*p))]||0;};
 const stats=xs=>({mean:xs.reduce((a,b)=>a+b,0)/(xs.length||1),p50:quantile(xs,.5),p95:quantile(xs,.95),max:Math.max(0,...xs)});
 function create({warmup=60,frames=360}={}){
  let count=0,intervals=[],phases={},key=null,done=false;
  function reset(next){count=0;intervals=[];phases={};key=next;done=false;}
  function record(next,interval,costs){
   if(key!==next)reset(next);if(done||!Number.isFinite(interval)||interval<=0)return;
   if(count++<warmup)return;
   intervals.push(interval);for(const [name,ms]of Object.entries(costs)){if(!phases[name])phases[name]=[];phases[name].push(ms);}
   done=intervals.length>=frames;
  }
  function report(){const elapsed=intervals.reduce((a,b)=>a+b,0);return {status:done?'complete':count<warmup?'warming':'sampling',samples:intervals.length,targetFrames:frames,warmupFrames:warmup,elapsedMs:elapsed,fps:elapsed?intervals.length*1000/elapsed:0,intervalMs:stats(intervals),over25ms:intervals.filter(x=>x>25).length,over33ms:intervals.filter(x=>x>33.34).length,over50ms:intervals.filter(x=>x>50).length,cpuMs:Object.fromEntries(Object.entries(phases).map(([name,values])=>[name,stats(values)]))};}
  return {record,report,reset,sampleCount:()=>intervals.length};
 }
 const api={create,stats};if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftFrameProfile=api;
})(typeof globalThis==='object'?globalThis:this);
