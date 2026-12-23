/* Three trials a letter meets in real weather, all worked out from the legs it already carries: [travel h, hold h, wind, from, rain mm/h, kind, sev, gust, WMO code].
   Pure numbers, no canvas, no clock of its own, so sender and receiver see the same thing and the link does not grow. */
(function(root){
 'use strict';
 const fin=(x,d)=>typeof x==='number'&&isFinite(x)?x:d,clamp=(v,a,b)=>v<a?a:v>b?b:v,ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
 const SOAK=.14,SNOW=.3,DRY=.28,SUN=.85,WIND=.012,SLOW=.25,FOG_MAX=3;   // per mm, share for snow, per hour, per hour in full sun, per km/h; paper-scale choices, not measurements
 const snowy=c=>(c>=71&&c<=77)||c===85||c===86,foggy=c=>c===45||c===48,stormy=c=>c>=95&&c<=99;
 const up=l=>stormy(l.c)&&l.sev<3;   // a cyclone holds the letter in its own circling, it is not an updraft
 const legsOf=L=>Array.isArray(L&&L.lg)?L.lg.map(l=>({h:Math.max(0,fin(l[0],0)),hold:Math.max(0,fin(l[1],0)),wind:Math.max(0,fin(l[2],0)),mm:Math.max(0,fin(l[4],0)),sev:fin(l[6],0),c:fin(l[8],2)})):[];
 // how wet the sheet is after h hours in one leg's weather. sun = sine of the sun's height there
 function soak(m,l,h,sun){
  if(l.mm>=.1) return 1-(1-m)*Math.exp(-SOAK*l.mm*h*(snowy(l.c)?SNOW:1));
  return m*Math.exp(-(DRY+(l.c<=2?SUN:l.c===3?SUN*.35:0)*clamp(sun*1.6,0,1)+WIND*l.wind)*h);
 }
 // sun(hours since it left) -> sine of the sun's height over the letter
 function scene(L,elapsed,sun){
  const A=legsOf(L),o={load:0,drying:false,fog:0,circle:0,lift:0,up:0},t=Math.max(0,fin(elapsed,0)),coat=fin(L&&L.ct,0)>=1;let acc=0;
  for(let i=0;i<A.length;i++){
   const l=A[i],len=l.h+l.hold,here=clamp(t-acc,0,len);
   if(!coat) for(let q=0;q<4;q++) o.load=soak(o.load,l,here/4,fin(sun&&sun(acc+here*(q+.5)/4),0));
   if(t<acc+len||i===A.length-1){
    o.drying=o.load>.08&&l.mm<.1;
    if(foggy(l.c)){ const last=i===A.length-1,before=i>0&&foggy(A[i-1].c);
     o.fog=(before?1:ease(0,Math.min(.5,l.h*.6)||.1,here))*(last&&l.hold?1-ease(len-Math.min(.5,l.hold*.4),len,here):!last&&!foggy(A[i+1].c)?1-ease(l.h*.6,Math.max(len,.01),here):1);
     o.circle=last&&here>l.h&&!(l.sev>0)?ease(0,Math.min(.2,l.hold*.2)||.1,here-l.h):0; }
    if(up(l)){ let a=i,b=i,t0=acc,span=len;while(a>0&&up(A[a-1])){a--;t0-=A[a].h+A[a].hold;span+=A[a].h+A[a].hold;}while(b<A.length-1&&up(A[b+1])){b++;span+=A[b].h+A[b].hold;}
     const x=span>0?(t-t0)/span:0; o.lift=ease(.10,.46,x)*(1-ease(.74,1,x)); o.up=ease(.02,.14,x)*(1-ease(.34,.48,x)); }
    break;
   }
   acc+=len;
  }
  return o;
 }
 // the legs of a NEW letter, slowed by the water it carries. A letter already on its way keeps the legs in its link
 function slowed(L,sun){ let acc=0;return (L.lg||[]).map(l=>{ const len=fin(l[0],0)+fin(l[1],0),w=scene(L,acc+len/2,sun).load,n=l.slice();acc+=len;n[0]=Math.round(fin(l[0],0)*(1+SLOW*w)*100)/100;return n;}); }
 // whole hours of fog left over the destination, from the hourly forecast codes that start at the hour of arrival
 function fogHold(codes){ let n=0;while(n<FOG_MAX&&n<codes.length&&foggy(codes[n]))n++;return n; }
 const words=x=>x.circle>.3?'ถึงแล้ว แต่หมอกบังที่ลงอยู่':x.lift>.8?'ลอยอยู่เหนือเมฆ':x.up>.25?'เมฆฝนดูดขึ้นไปข้างบน':x.lift>.1?'กำลังร่วงกลับลงมา':x.load>.35&&!x.drying?'เปียกจนหนัก บินต่ำลง':x.load>.2&&x.drying?'ฝนผ่านไปแล้ว กำลังแห้ง':x.fog>.6?'กำลังผ่านทะเลหมอก':null;
 const api={scene,slowed,fogHold,words};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftSkyTrials=api;
})(typeof globalThis!=='undefined'?globalThis:this);
