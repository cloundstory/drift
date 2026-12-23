/* Pencil detail changes ink, never wind vectors or geographic paths. */
(function(root){
 'use strict';const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function stepClock(state,dt,scale){
  const target=clamp(3.3666666666666667/Math.max(.08,scale),.2,70);
  if(!state)state={time:0,rate:target};
  const elapsed=clamp(dt,0,.1),rate=state.rate+(target-state.rate)*(1-Math.exp(-elapsed*4));
  // Integrate the display clock: zoom changes velocity, never a head's phase.
  return {time:state.time+elapsed*(state.rate+rate)*.5,rate};
 }
 function passage(line,{time=0,reduced=false,scale=1}={}){
  const detail=line.detail||'field',primary=line.phase>.68,fade=detail==='local'?clamp((scale-.48)/.9,0,1):1;
  const period=detail==='local'?Math.min(330+line.phase*180,line.length+100):920+line.phase*580;
  const screenRatio=Math.max(.024,scale/3.3666666666666667);
  const tail=Math.min(period*(primary?.68:.53),(primary?86:58)/screenRatio),tip=Math.min(tail*.19,(primary?9:6)/screenRatio);
  const pace=clamp(6+Math.sqrt(Math.max(0,line.speed))*3.4,6,32);
  const gust=clamp(((line.gust||line.speed)-line.speed)/Math.max(8,line.speed),0,1.5),strength=.05+gust*.16;
  const frequency=.005+line.phase*.003,phase=line.phase*Math.PI*2;
  // Integrated positive velocity: saved gust controls strength, while the
  // timing is art direction rather than an extra weather measurement.
  const travel=time+strength*(Math.sin(time*frequency+phase)-Math.sin(phase))/frequency;
  const head=(travel*pace+line.phase*period)%period;
  return {detail,primary,fade,period,tail,tip,pace,head,reduced,breath:reduced?1:.88+.12*Math.sin(time*frequency*.63+phase),gust};
 }
 function ink(distance,line,{time=0,reduced=false,scale=1,near=1,prepared}={}){
  const detail=line.detail||'field',primary=line.phase>.68,fade=detail==='local'?clamp((scale-.48)/.9,0,1):1;
  const edge=clamp(distance/48,0,1)*clamp((line.length-distance)/48,0,1);
  const grain=.90+.06*Math.sin(distance*.21+line.phase*13)+.04*Math.sin(distance*.73);
  const base=(primary?.022:.012)*edge*grain*fade;
  const {period,tail,tip,pace,head,breath}=prepared||passage(line,{time,reduced,scale});
  const behind=((head-distance)%period+period)%period,u=behind/tail;
  const onset=clamp(behind/Math.max(1,tip*.30),0,1),wake=!reduced&&u<=1?(1-u)*Math.sqrt(1-u)*onset:0;
  const nib=!reduced&&behind<=tip?Math.sin(Math.PI*behind/tip):0;
  const pulse=reduced?(primary?.10:.055):((primary?.46:.28)*wake+.08*nib)*breath;
  const pressure=clamp(wake*.7+nib*.5,0,1)*(detail==='local'?.6:primary?1:.72);
  // Five widths keep a pointed nib, full shoulder and fine tail, with bounded batching.
  const width=reduced?(primary?.9:.65):pressure>.78?1.4:pressure>.55?1.15:pressure>.31?.9:pressure>.10?.65:.45;
  return {base,baseWidth:detail==='local'?.45:primary?.9:.65,alpha:base+pulse*edge*grain*fade*(near||1),width,tip:nib*edge*fade,head,tail,pace};
 }
 const api={ink,stepClock,passage};if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftPencilWindInk=api;
})(typeof globalThis==='object'?globalThis:this);
