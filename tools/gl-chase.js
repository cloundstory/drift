/* WebGL2 chase view (phase 2): the camera low behind the letter, looking along its way. Ported from studies/webgl/paper/index.html
   (generated build, CLOUD_BAKE on). Shaders, palettes, star/city data and the camera are the study's, copied verbatim by a build script;
   only the inputs changed: route, wind, coast, weather and time come in through FrameInput instead of the study's embedded data and buttons.
   Left out: top view, fly-through-cloud (FOG/gate/PASS), companions/glints, landing/rest phases, UI.
   create(canvas) → {ok, lost, draw(FrameInput)→bool, dispose(), clouds(), chaseD()}
   FrameInput = {W,H,dpr,now(ms, wall clock: animation),dark,reduced,route:{posAt(prog)→{lat,lng}},scene(DriftChaseModel.chaseScene),
     wind(lat,lng)→{e,n[,g]} (km/h; g = gust, optional),coast:[[{lat,lng}]],k(zoom .5..2.2),yaw(drag, rad),
     land? ({world,sea,box}: the coast as rings, for land and sea colour; missing = plain ground),
     seed? (letter id: same seed + same sky = same clouds), sunMs? (letter time for sun/moon/stars, default now), rainMM? (mm/h, default from sky code),
     safeBottom? (CSS px: top edge of the text under the letter; the paper stays above it, its shadow fades out before it. Missing = the study's resting spot),
     adapt? (true = draw fewer pixels, then fewer lines, while the frame rate stays under 45; back up again after a steady stretch over 56)}
   CPU computes, GPU draws. DPR capped at 2. No post-process. */
(function(root){
 'use strict';
 const RAD=Math.PI/180,DEG=180/Math.PI,ER=6371;
 const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
 const fin=(x,d)=>Number.isFinite(x)?x:d;
 const toXYZ=(lat,lng)=>{const a=lat*RAD,o=lng*RAD,c=Math.cos(a);return [c*Math.sin(o),Math.sin(a),c*Math.cos(o)];};
 function gcDist(A,B){const a=A.lat*RAD,b=B.lat*RAD,d=(B.lng-A.lng)*RAD;return ER*Math.acos(clamp(Math.sin(a)*Math.sin(b)+Math.cos(a)*Math.cos(b)*Math.cos(d),-1,1));}
 function bearing(A,B){const a=A.lat*RAD,b=B.lat*RAD,d=(B.lng-A.lng)*RAD;return (Math.atan2(Math.sin(d)*Math.cos(b),Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(d))*DEG+360)%360;}
 function destPoint(lat,lng,brg,km){const d=km/ER,t=brg*RAD,a=lat*RAD,o=lng*RAD;
  const a2=Math.asin(Math.sin(a)*Math.cos(d)+Math.cos(a)*Math.sin(d)*Math.cos(t));
  const o2=o+Math.atan2(Math.sin(t)*Math.sin(d)*Math.cos(a),Math.cos(d)-Math.sin(a)*Math.sin(a2));return {lat:a2*DEG,lng:o2*DEG};}
 const mul=(R,v)=>[R[0][0]*v[0]+R[0][1]*v[1]+R[0][2]*v[2],R[1][0]*v[0]+R[1][1]*v[1]+R[1][2]*v[2],R[2][0]*v[0]+R[2][1]*v[1]+R[2][2]*v[2]];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],scl=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
 const len=a=>Math.hypot(a[0],a[1],a[2]);
 const nrm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const eastV=(lat,lng)=>{const o=lng*RAD;return [Math.cos(o),0,-Math.sin(o)];},northV=(lat,lng)=>{const a=lat*RAD,o=lng*RAD;return [-Math.sin(a)*Math.sin(o),Math.cos(a),-Math.sin(a)*Math.cos(o)];};
 const mixv=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 function sunWorld(ms){
  const d=new Date(ms),start=Date.UTC(d.getUTCFullYear(),0,1),doy=(ms-start)/864e5;
  const dec=-23.44*Math.cos(2*Math.PI/365*(doy+10)),utcH=d.getUTCHours()+d.getUTCMinutes()/60+d.getUTCSeconds()/3600;
  return toXYZ(dec,-(utcH-12)*15);
 }
 // seed: number or string → uint32 (FNV-1a)
 const seedOf=s=>{if(typeof s==='number'&&Number.isFinite(s))return (Math.abs(Math.round(s))>>>0)||1;let h=2166136261;for(const ch of String(s))h=Math.imul(h^ch.charCodeAt(0),16777619);return (h>>>0)||1;};
 const lcg=s=>()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};

/* ---------- study data, verbatim ---------- */
const gmstDeg=ms=>((280.46061837+360.98564736629*(ms/864e5-10957.5))%360+360)%360;
function moonPos(ms){const d=(ms-946728000000)/864e5,R=Math.PI/180;
  const L=218.3165+13.17639648*d,D=297.8502+12.19074912*d,M=357.5291+0.98560028*d,Mm=134.9634+13.06499295*d,F=93.2721+13.22935024*d,s=x=>Math.sin(x*R);
  const lon=L+6.289*s(Mm)+1.274*s(2*D-Mm)+.658*s(2*D)+.214*s(2*Mm)-.186*s(M)-.114*s(2*F)-.059*s(2*D-2*Mm)-.057*s(2*D-M-Mm)+.053*s(2*D+Mm)+.046*s(2*D-M)-.041*s(M-Mm)-.035*s(D)-.031*s(M+Mm);
  const lat=5.128*s(F)+.281*s(Mm+F)+.278*s(Mm-F)+.173*s(2*D-F)+.055*s(2*D-Mm+F)-.046*s(2*D-Mm-F)+.033*s(2*D+F)+.017*s(2*Mm+F);
  const e=23.4393*R,l=lon*R,b=lat*R,x=Math.cos(b)*Math.cos(l),y=Math.cos(e)*Math.cos(b)*Math.sin(l)-Math.sin(e)*Math.sin(b),z=Math.sin(e)*Math.cos(b)*Math.sin(l)+Math.cos(e)*Math.sin(b);
  const i=180-D-6.289*s(Mm)+2.1*s(M)-1.274*s(2*D-Mm)-.658*s(2*D)-.214*s(2*Mm)-.11*s(D);
  return {ra:((Math.atan2(y,x)/R)+360)%360,dec:Math.asin(z)/R,k:(1+Math.cos(i*R))/2};}
const SKYCOL=[[.76,.83,1],[.9,.93,1],[1,1,.97],[1,.96,.87],[1,.86,.7],[1,.78,.62]];
const SKYST=[[101.592,-16.753,-1.44,1],[96.148,-52.709,-0.62,2],[214.222,19.04,-0.05,4],[220.358,-60.944,-0.01,3],[279.457,38.809,0.03,1],[79.683,46.025,0.08,5],[78.967,-8.17,0.18,0],[115.186,5.155,0.4,2],[24.688,-57.103,0.45,0],[89.166,7.412,0.45,5],[211.432,-60.499,0.61,0],[211.432,-60.499,0.61,0],[298.022,8.941,0.76,1],[187.027,-63.244,0.77,0],[69.376,16.564,0.87,4],[201.654,-11.302,0.98,0],[247.763,-26.491,1.06,5],[116.75,27.959,1.16,4],[344.786,-29.481,1.17,1],[344.786,-29.481,1.17,1],[310.582,45.38,1.25,1],[192.326,-59.832,1.25,0],[152.457,11.833,1.36,0],[104.929,-29.008,1.5,0],[104.929,-29.008,1.5,0],[114.088,31.827,1.58,1],[188.168,-57.26,1.59,5],[263.856,-37.122,1.62,0],[81.653,6.374,1.64,0],[82.009,28.63,1.65,0],[138.378,-69.824,1.67,1],[84.404,-1.185,1.69,0],[332.481,-46.833,1.73,0],[85.538,-1.928,1.74,0],[193.804,55.808,1.76,1],[276.487,-34.371,1.79,0],[51.575,49.96,1.79,2],[166.351,61.6,1.81,2],[107.38,-26.435,1.83,2],[207.15,49.174,1.85,0],[207.15,49.174,1.85,0],[125.774,-59.593,1.86,4],[90.388,44.949,1.9,1],[252.874,-69.074,1.91,4],[99.826,16.375,1.93,1],[306.938,-56.65,1.94,0],[47.211,89.381,1.97,2],[95.98,-17.969,1.98,0],[142.234,-8.776,1.99,4],[155.369,19.702,2.01,4],[32.181,23.593,2.01,4],[11.24,-17.839,2.04,4],[284.231,-26.263,2.05,0],[212.067,-36.5,2.06,4],[2.449,29.243,2.07,0],[222.654,74.039,2.07,4],[17.817,35.768,2.07,5],[87.267,-9.66,2.07,0],[2.449,29.243,2.07,0],[264.043,12.54,2.08,1],[47.491,41.062,2.09,0],[31.397,42.463,2.1,0],[177.611,14.419,2.14,1],[121.14,-40.077,2.21,0],[233.955,26.622,2.22,1],[201.252,54.779,2.23,1],[305.794,40.346,2.23,2],[137.253,-43.539,2.23,4],[269.3,51.485,2.24,4],[269.3,51.485,2.24,4],[10.516,56.691,2.24,4],[83.355,-0.279,2.25,0],[2.659,59.304,2.28,2],[165.87,56.232,2.34,1],[221.54,26.958,2.35,1],[326.377,10.001,2.38,4],[6.908,-42.162,2.4,4],[178.814,53.539,2.41,1],[257.978,-15.758,2.43,1],[346.271,28.233,2.44,5],[319.796,62.704,2.45,1],[346.527,15.353,2.49,0],[45.93,4.196,2.54,5],[83.488,-17.803,2.58,2],[184.3,-17.691,2.58,0],[184.3,-17.691,2.58,0],[236.397,6.34,2.63,4],[296.882,10.68,2.72,4],[223.092,-16.153,2.75,1],[266.198,4.556,2.76,4],[258.966,14.359,2.78,5],[82.359,-20.738,2.81,3],[3.66,15.336,2.83,0],[57.281,24.19,2.85,0],[195.881,10.812,2.85,3],[44.829,-40.198,2.88,1],[331.792,-0.188,2.95,3],[59.83,-13.432,2.97,5],[182.88,-22.769,3.02,4],[292.948,28.018,3.05,4],[292.948,28.018,3.05,4],[322.236,70.683,3.23,0],[284.983,32.727,3.25,0],[184.191,56.877,3.32,1],[282.764,33.395,3.52,1],[57.701,24.137,3.62,0],[211.278,64.241,3.67,1],[299.157,6.475,3.71,3],[56.628,24.2,3.72,0],[56.867,24.453,3.87,0],[291.139,-44.408,3.96,0],[291.434,-40.565,3.96,0],[201.576,54.842,3.99,1],[56.991,24.034,4.14,0],[291.287,-44.749,4.27,2],[56.713,24.553,4.3,0]];
const pencilW=v=>.98+.15*Math.sin(v[0]*18+v[1]*13+v[2]*7)+.06*Math.sin(v[2]*31-v[1]*19+v[0]*11);
function segsOf(polys,densify){
  const out=[];
  for(const poly of polys){
    let vs=[];const flush=()=>{for(let i=1;i<vs.length;i++){const a=vs[i-1],b=vs[i];out.push(a[0],a[1],a[2],b[0],b[1],b[2],pencilW(a),pencilW(b),0,0,0,0,0,0);}vs=[];};for(let i=0;i<poly.length;i++){const p=poly[i];if(i&&(Math.abs(p[0]-poly[i-1][0])>5||Math.abs(p[1]-poly[i-1][1])>5)){flush();vs.push(toXYZ(p[0],p[1]));continue;}if(i&&densify){const q=poly[i-1],d=Math.hypot(p[0]-q[0],p[1]-q[1]),m=Math.ceil(d/densify);for(let k=1;k<m;k++)vs.push(toXYZ(q[0]+(p[0]-q[0])*k/m,q[1]+(p[1]-q[1])*k/m));}vs.push(toXYZ(p[0],p[1]));}
    flush();
  }
  return new Float32Array(out);
}
const HATCH=(function(){
  const out=[];
  for(let i=0;i<900;i++){
    const y=1-2*(i+.5)/900,lat=Math.asin(y),lng=i*2.399963229728653;
    const N={x:Math.cos(lat)*Math.sin(lng),y,z:Math.cos(lat)*Math.cos(lng)};
    const E={x:Math.cos(lng),y:0,z:-Math.sin(lng)},No={x:-y*Math.sin(lng),y:Math.cos(lat),z:-y*Math.cos(lng)};
    const ang=.57+.19*Math.sin(i*1.73),len=.015+.023*(.5+.5*Math.sin(i*2.13));
    const T={x:E.x*Math.cos(ang)+No.x*Math.sin(ang),y:No.y*Math.sin(ang),z:E.z*Math.cos(ang)+No.z*Math.sin(ang)};
    const X={x:E.x*Math.sin(ang)-No.x*Math.cos(ang),y:-No.y*Math.cos(ang),z:E.z*Math.sin(ang)-No.z*Math.cos(ang)};
    const vs=[-1,-.28,.28,1].map((t,k)=>{const arc=t*len,bend=.0035*Math.sin(i*.83)*(1-t*t);
      const x=N.x*Math.cos(arc)+T.x*Math.sin(arc)+X.x*bend,yy=N.y*Math.cos(arc)+T.y*Math.sin(arc)+X.y*bend,z=N.z*Math.cos(arc)+T.z*Math.sin(arc)+X.z*bend,n=Math.hypot(x,yy,z);
      return [x/n,yy/n,z/n,[.48,1.04,.98,.36][k]];});
    for(let k=1;k<4;k++){const a=vs[k-1],b=vs[k];out.push(a[0],a[1],a[2],b[0],b[1],b[2],a[3],b[3],0,0,0,0,0,0);}
  }
  return new Float32Array(out);
})();
const CITY=[[13.75,100.5,10],[13.86,100.51,4],[13.6,100.6,4],[14.02,100.53,3],[18.79,98.98,5],[19.91,99.83,2],[18.29,99.49,2],[16.82,100.26,2],[15.7,100.14,2],
  [16.43,102.83,3],[17.41,102.79,3],[14.97,102.1,4],[15.24,104.85,2],[14.35,100.57,2],[14.53,100.91,2],[14.8,100.65,1.5],[14.47,100.12,1.5],[14.02,99.53,1.5],
  [13.54,99.81,1.5],[13.82,100.06,2],[12.57,99.96,2],[13.11,99.94,1.5],[12.93,100.88,3],[13.36,100.98,3],[12.68,101.28,2.5],[13.69,101.07,2],[12.61,102.1,1.5],
  [11.81,99.8,1],[10.49,99.18,1.5],[9.14,99.33,2],[8.43,99.96,2],[7.01,100.47,3],[7.88,98.39,2.5],[17.97,102.63,3],[11.56,104.92,4],[13.36,103.86,2],[16.84,96.17,6],
  [21.96,96.08,4],[3.14,101.69,6],[10.82,106.63,7],[16.88,99.13,1],[16.71,98.57,1],[17.01,99.82,1],[18.14,100.14,1],[18.78,100.78,1],[17.49,101.72,1],[17.88,102.74,1],
  [17.16,104.15,1.5],[16.05,103.65,1.5],[14.88,103.49,1.5],[14.99,103.1,1.5],[16.48,99.52,1],[15.38,100.02,1],[15.19,100.13,1],[21.03,105.85,6],[16.05,108.2,3]];
const LIGHTS=(function(){let sv=9137;const R=()=>{sv=(Math.imul(sv,1664525)+1013904223)>>>0;return sv/4294967296;},o=[];
  for(const [la,lo,w] of CITY){const n=Math.round(5+w*3.2),sg=.05+.035*Math.sqrt(w);
    for(let i=0;i<n;i++){const r=sg*Math.sqrt(-2*Math.log(R()+1e-6))*(i?1:.2),a=R()*6.283,lat=la+r*Math.sin(a),lng=lo+r*Math.cos(a)/Math.cos(la*RAD);
      o.push({v:toXYZ(lat,lng),b:(.45+.55*R())*(i<3?1:.75),w,ph:R()*6.28});}}
  return o;})();
const CDIM=[[.035,.11,1.0,1.5,.8,1.15],[.04,.09,2.4,3.8,.42,.6],[.018,.05,.85,1.3,.55,.75],[.06,.14,2.0,3.4,.28,.45],[.08,.13,1.05,1.35,1.45,1.85]];
const PAL_L=[[-12,[.30,.33,.48],[.36,.37,.52],[.72,.74,.92],[.52,.54,.74],[.5,.46,.62],0],
  [-5,[.46,.5,.72],[.84,.63,.70],[.96,.64,.68],[.52,.54,.78],[.88,.64,.74],.72],
  [0,[.66,.69,.86],[.99,.71,.50],[1,.72,.48],[.62,.6,.86],[.93,.71,.76],.8],
  [6,[.79,.82,.93],[.99,.85,.67],[1,.87,.66],[.72,.74,.93],[.94,.82,.83],.7],
  [20,[.77,.86,.95],[.95,.94,.90],[1,.98,.93],[.80,.85,.97],[.9,.9,.92],.55],
  [90,[.73,.84,.95],[.94,.95,.94],[1,1,.97],[.82,.86,.97],[.9,.9,.92],.5]];
const PAL_D=[[-12,[.07,.08,.13],[.09,.1,.16],[.55,.6,.85],[.32,.35,.55],[.2,.18,.28],0],
  [-5,[.11,.13,.24],[.36,.23,.31],[.92,.58,.64],[.34,.36,.58],[.44,.27,.37],.8],
  [0,[.16,.18,.31],[.56,.33,.22],[1,.64,.40],[.38,.38,.63],[.52,.33,.37],.85],
  [6,[.2,.23,.35],[.5,.38,.28],[1,.81,.58],[.44,.48,.7],[.46,.38,.41],.75],
  [20,[.15,.22,.33],[.27,.29,.33],[.96,.93,.86],[.52,.58,.75],[.3,.3,.35],.6],
  [90,[.14,.21,.33],[.26,.28,.33],[.96,.95,.9],[.52,.58,.75],[.3,.3,.35],.6]];
 function palAt(el,dark,wk){const P=dark?PAL_D:PAL_L;let i=0;while(i<P.length-2&&el>P[i+1][0])i++;
  const a=P[i],b=P[i+1],t=clamp((el-a[0])/(b[0]-a[0]),0,1),L=j=>a[j].map((v,k)=>v+(b[j][k]-v)*t),m=(x,y,k)=>x.map((v,j)=>v+(y[j]-v)*k);
  const o={zen:L(1),hor:L(2),sun:L(3),sh:L(4),belt:L(5),wa:a[6]+(b[6]-a[6])*t};
  if(wk>0){o.zen=m(o.zen,dark?[.19,.22,.23]:[.64,.69,.68],wk);o.hor=m(o.hor,dark?[.28,.31,.33]:[.7,.73,.72],wk*.8);o.sun=m(o.sun,dark?[.85,.88,.9]:[.92,.94,.93],wk*.6);
   o.sh=m(o.sh,dark?[.32,.36,.4]:[.62,.68,.71],wk*.5);o.belt=m(o.belt,o.hor,wk);o.wa=o.wa*(1-wk*.25)+.3*wk;}
  return o;}
function skin(dark){return dark?{
  paper:[.16,.18,.23],night:[18/255,21/255,32/255],nightA:.72,fog:.18,atmo:[198/255,161/255,102/255],rimA:.42,
  dayInk:[84/255,90/255,104/255],nightCoast:[118/255,123/255,131/255],coastA:.62,coastNight:.55,
  hatchDay:[40/255,45/255,56/255],hatchNight:[182/255,192/255,204/255],trail:[210/255,168/255,96/255],
  halo:[247/255,245/255,239/255],dotDark:[40/255,44/255,54/255],gold:[210/255,168/255,96/255],goldHalo:[198/255,154/255,84/255]}
 :{paper:[.918,.914,.886],night:[62/255,72/255,96/255],nightA:.62,fog:.44,atmo:[198/255,165/255,113/255],rimA:.30,
  dayInk:[84/255,90/255,104/255],nightCoast:[222/255,232/255,248/255],coastA:.62,coastNight:.65,
  hatchDay:[40/255,45/255,56/255],hatchNight:[182/255,192/255,204/255],trail:[150/255,128/255,90/255],
  halo:[247/255,245/255,239/255],dotDark:[40/255,44/255,54/255],gold:[210/255,168/255,96/255],goldHalo:[198/255,154/255,84/255]};}
 // Screen rain: the study's RAIN list, drawn from the same seeded sequence (its 75 top-view stars came first: 7 draws each).
 const RAIN=(()=>{const rnd=lcg(4415);for(let i=0;i<75*7;i++)rnd();return Array.from({length:340},(_,i)=>({x:rnd(),y:rnd(),l:i%3,j:rnd()}));})();
 // Giant towers: [width lo, hi, height lo, hi, top of the silhouette above its foot in ay] per shape (study GDIM; top measured from cloudPuffs)
 const GDIM={1:[1.05,1.35,1.6,1.95,1.66],2:[1.5,1.7,1.7,1.9,1.52],3:[1.5,1.8,1.5,1.8,1.46],4:[2.0,2.4,1.05,1.25,1.3],5:[1.4,1.6,1.6,1.9,1.42]};
 // Rain rate (mm/h) when FrameInput.rainMM is absent: WMO code bands, AI-chosen visual values (the study's legs carried real mm).
 function rainOf(sky){const c=sky.code;if(sky.flash)return 6;if(!sky.rain)return 0;if(c<=57)return .5;if(c===61||c===80)return 1.5;if(c===63||c===81)return 4;return 8;}
 /* Soft noise as a tile that repeats: 32 cells, 8 texels each, eased between cells. */
 const noiseTile=()=>{const N=32,Q=8,r=lcg(7331),v=Float32Array.from({length:N*N},r),o=new Uint8Array(N*Q*N*Q),e=x=>x*x*(3-2*x),at=(x,y)=>v[(y%N)*N+x%N];
  for(let y=0;y<N*Q;y++)for(let x=0;x<N*Q;x++){const u=(x+.5)/Q,w=(y+.5)/Q,i=Math.floor(u),j=Math.floor(w),f=e(u-i),g=e(w-j),a=at(i,j)+(at(i+1,j)-at(i,j))*f,b=at(i,j+1)+(at(i+1,j+1)-at(i,j+1))*f;o[y*N*Q+x]=Math.round((a+(b-a)*g)*255);}
  return {size:N*Q,data:o};};
 /* snowfall 0..1 by WMO code */
 const hailOf=c=>c===99?1:c===96?.55:0;
const snowOf=c=>c===71||c===77?.55:c===73||c===85?.8:c===75||c===86?1:0;
 const FLAKES=(()=>{const r=lcg(90210);return Array.from({length:1700},()=>({x:r(),y:r(),z:r(),s:.7+.6*r(),p:r()*6.28}));})();
 const dep=(g,file)=>root[g]||(typeof require==='function'?require(file):null);

 /* The letter's paper, used twice: the chase view and the sheet over the globe (createPaper) draw with one shader, one mesh, one cloth. */
 const progOf=gl=>{
  return function prog(vs,fs){const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh);}
   gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
   const u=new Proxy({},{get:(o,n)=>typeof n!=='string'?undefined:(n in o?o[n]:(o[n]=gl.getUniformLocation(p,n)))});return {p,u};};};
 const PAPER_SH=[`#version 300 es
layout(location=0) in vec2 aUV;layout(location=1) in vec3 aP;layout(location=2) in vec3 aN;
uniform vec2 uRes,uPos,uSize;uniform float uAng,uShadow,uElev,uRoll,uPitch,uFlat,uShOff;uniform vec2 uShV;out vec2 vUV;out vec3 vN;out float vZ,vF;
/* หมุนทั้งแผ่นตามท่าใหญ่ (พลิ้ว ตีลังกา) แล้วมองจากกล้อง */
vec3 rot(vec3 p){float cr=cos(uRoll),sr=sin(uRoll);p=vec3(cr*p.x-sr*p.z,p.y,sr*p.x+cr*p.z);float cp=cos(uPitch),sp=sin(uPitch);return vec3(p.x,cp*p.y-sp*p.z,sp*p.y+cp*p.z);}
vec3 camS(vec3 p){float se=sin(uElev),ce=cos(uElev);return vec3(p.x,p.y*se+p.z*ce,-(p.y*ce-p.z*se));}
void main(){vUV=aUV;vec2 q=aUV-.5;vec3 s=aP*uSize.y;
  /* ถึงผู้รับแล้วนอนราบ มุมม้วนขึ้นนิด */
  float r=length(q*vec2(1.,.8))*1.5;s=mix(s,vec3(q.x*uSize.x,q.y*uSize.y,uSize.x*.035*r*r*r),uFlat);
  vec3 w=rot(s);vZ=w.z;if(uShadow>.5)w.z=0.;
  vec3 c=camS(w),n=camS(rot(normalize(mix(aN,vec3(0,0,1),uFlat))));vF=n.z<0.?1.:0.;if(n.z<0.)n=-n;vN=n;
  vec2 p=vec2(c.x,-c.y)/(1.-c.z/420.);if(uShadow>.5)p=p*vec2(1.,.9)+vec2(uShOff*.35,uShOff);
  float ca=cos(uAng),sa=sin(uAng);p=vec2(ca*p.x-sa*p.y,sa*p.x+ca*p.y);
  p+=uPos+(uShadow>.5?uShV:vec2(0));gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0,1);}`,
`#version 300 es
precision highp float;in vec2 vUV;in vec3 vN;in float vZ,vF;uniform float uAlpha,uShadow,uDark,uBack,uNightP,uWet,uWSeed,uShA,uBleed;uniform vec2 uCut;uniform vec4 uLt;uniform float uSnP,uCap,uLo,uMkA;uniform sampler2D uMk;out vec4 o;
float hp(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
/* รอยหยดน้ำ: แต่ละช่องมีหยดหนึ่งหยด จะปรากฏเมื่อความเปียกถึงเกณฑ์ของหยดนั้น ข้างในหม่นลง ขอบเข้มเป็นคราบน้ำแห้ง */
vec2 drops(vec2 uv,vec2 g,float sd,float big){vec2 q=uv*g,ci=floor(q),f=fract(q);float th=hp(ci+sd),r=(.18+.2*hp(ci+sd+3.1))*big;
  vec2 c=.5+(vec2(hp(ci+sd+1.7),hp(ci+sd+5.3))-.5)*(1.-2.*r);vec2 dd=f-c;float l=length(dd*vec2(1.,1.+.25*sin(th*20.)));
  float on=smoothstep(th,th+.06,uWet);float body=(1.-smoothstep(r*.82,r,l))*on,rim=(1.-smoothstep(.0,.07*big,abs(l-r*.9)))*on;return vec2(body,rim);}
void main(){
  if(uShadow>.5){float a=uShA*uAlpha*(1.-uDark*.3)*smoothstep(uCut.x,uCut.y,gl_FragCoord.y);
    {vec2 e=min(vUV,1.-vUV);float ed=smoothstep(0.,.3,e.x)*smoothstep(0.,.26,e.y),h=abs(fract((gl_FragCoord.x*.55+gl_FragCoord.y*.83)/7.5)-.5);a*=ed*(1.55+1.5*(1.-smoothstep(.1,.24,h)));}o=vec4(vec3(.05,.06,.09)*a,a);return;}
  vec3 L=normalize(vec3(-.45,.55,.7));float sh=.80+.22*max(dot(vN,L),0.)+.12*pow(max(dot(reflect(-L,vN),vec3(0,0,1)),0.),12.);
  vec3 paper=mix(vec3(.972,.955,.915),vec3(.80,.76,.68),uDark)*sh;
  vec2 g=abs(fract(vUV*vec2(7.,9.))-.5);float grid=(1.-smoothstep(.0,.035,min(g.x,g.y)))*.06;
  bool bk=(uBack>.5)!=(vF>.5);vec2 iu=bk?vec2(1.-vUV.x,vUV.y):vUV;
  /* ลายมือจาง ๆ 5 บรรทัด เว้นวรรคเป็นคำ พอเปียกหมึกซึมแผ่ออก ขอบเบลอเป็นปุย และค้างอยู่อย่างนั้นจนถึงมือผู้รับ */
  float ink=0.;for(int i=0;i<5;i++){float fi=float(i),y=.26+.12*fi,x1=i==4?.55:.86;float yy=y+.01*sin(iu.x*13.+fi*2.)+.005*sin(iu.x*95.+fi*7.);float wd=step(.2,hp(vec2(floor(iu.x*9.+fi*3.1),fi+uWSeed)));float d=abs(iu.y-yy),w=.0035*(1.+1.5*uBleed);float core=1.-smoothstep(w,w+.004,d),fz=hp(floor(iu*vec2(70.,90.))+fi),sp=.004+.028*uBleed,halo=exp(-d*d/(sp*sp))*(.55+.45*fz);ink+=(core*(1.-.5*uBleed)+halo*.6*uBleed)*wd*smoothstep(.13,.15,iu.x)*(1.-smoothstep(x1-.02,x1,iu.x));}
  /* ด้านหลังกระดาษ: หมึกซึมทะลุจาง ๆ ไม่มีตาราง สีหม่นกว่าเล็กน้อย */
  vec3 Lp=normalize(uLt.xyz+vec3(0,0,1e-4));float gold=uLt.w,lam=max(dot(vN,Lp),0.),back=max(-Lp.z,0.)*gold;
  /* แดดเย็นส่องผ่านกระดาษจากข้างหน้า: หมึกด้านหน้าซึมให้เห็นชัดขึ้น */
  float seep=bk?.16+.5*back+.5*uWet:.55+.2*uWet;
  vec3 c=bk?paper*.95-vec3(.42,.42,.40)*min(ink,1.)*seep:paper*(1.-grid)-vec3(.42,.42,.40)*min(ink,1.)*.55;
  vec3 warmC=mix(vec3(1.,.8,.52),vec3(1.,.74,.45),uDark);
  c=mix(c,c*warmC*1.1,gold*(.3+.7*lam)*.75)+warmC*back*.18;
  vec2 sd2=Lp.xy;float sl2=length(sd2);float side=sl2>.05?clamp(dot(normalize(vUV-.5),sd2/sl2),0.,1.):0.;
  float edge0=min(min(vUV.x,1.-vUV.x),min(vUV.y,1.-vUV.y));
  c+=warmC*gold*side*(1.-smoothstep(0.,.1,edge0))*.45;
  /* what the journey has left so far: the very marks the reader will find */
  float own=0.;if(uMkA>0.){vec3 m=min(texture(uMk,iu).rgb/.978,vec3(1.03));own=1.;c*=mix(vec3(1.),m,uMkA);
    float st=clamp((m.r-m.b)*11.,0.,1.);c=mix(c,c*vec3(.66,.69,.76),st*uWet*.75);}/* still wet = the same stains, darker */
  if(uSnP>.01){/* gathers along the upper edge, and lies in crumbs on the sheet */
    float ty=uCap>.5?1.-vUV.y:vUV.y,ed=uSnP*(.115+.035*sin(vUV.x*9.+uWSeed*7.)+.022*sin(vUV.x*23.+uWSeed*3.)),cap=1.-smoothstep(ed-.008,ed+.008,ty);
    vec2 sq=vUV*vec2(11.,15.),si=floor(sq),sc0=.5+(vec2(hp(si+uWSeed+1.3),hp(si+uWSeed+4.1))-.5)*.5;float sr=.13+.20*hp(si+uWSeed+8.7),sl0=length(fract(sq)-sc0),on=step(hp(si+uWSeed+2.9),uSnP*(.62-.45*ty));
    float cr=(1.-smoothstep(sr*.8,sr,sl0))*on,ln=max((1.-smoothstep(.004,.016,abs(ty-ed-.004))),(1.-smoothstep(.0,.06,abs(sl0-sr)))*on*.8);
    c=mix(c,mix(vec3(.985,.99,1.),vec3(.86,.89,.94),uDark)*(.9+.1*sh),max(cap,cr));c=mix(c,vec3(.44,.52,.66),ln*(1.-cap*.6)*.62);}
  c=mix(c,c*vec3(.62,.67,.8),uNightP*.75);
  c*=mix(vec3(1.),vec3(.79,.815,.86),uLo*(.68+.32*smoothstep(.1,.9,vUV.y)));
  if(uWet>0.){vec2 a1=drops(vUV,vec2(5.,7.),uWSeed,1.),a2=drops(vUV,vec2(11.,15.),uWSeed+9.,.8);vec2 dw=max(a1,a2*.8)*(1.-own);
    c*=1.-.15*uWet;c=mix(c,c*vec3(.9,.92,.97),uWet*.5);c=mix(c,c*vec3(.8,.82,.86),dw.x*.6);c=mix(c,c*vec3(.66,.68,.74),dw.y*.55);}
  c*=.94+.06*smoothstep(0.,.06,edge0);
  o=vec4(c*uAlpha,uAlpha);}`];
 /* the marks picture on texture unit 4; sent again only when the picture itself changes */
 function marksTex(gl){let t=null,cur=null;return {bind(q,src,a){if(src&&src!==cur){gl.activeTexture(gl.TEXTURE4);if(!t)t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);cur=src;}
   if(t){gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,t);gl.activeTexture(gl.TEXTURE0);}gl.uniform1i(q.uMk,4);gl.uniform1f(q.uMkA,src?a:0);}};}
 function paperMesh(gl,CLO){const NX=24,NY=32,vs=[],ix=[];for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++)vs.push(i/NX,j/NY);
   for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const a=j*(NX+1)+i;ix.push(a,a+1,a+NX+1,a+1,a+NX+2,a+NX+1);}
   const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vs),gl.STATIC_DRAW);
   gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const clb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,clb);gl.bufferData(gl.ARRAY_BUFFER,CLO,gl.DYNAMIC_DRAW);
   gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,24,12);
   const e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);
   gl.bindVertexArray(null);return {vao:v,n:ix.length,clb};}

 /* The same sheet seen from above, for the globe. Its own small canvas, copied into the globe's 2D layer.
    draw(o): {ctx,x,y,ps(height, px),dpr,dt,wind,gust,roll,tilt,pitch,wet,snow,dark,night,gold,light:[x,y,z],seed,reduced} → bool (false = draw the old way) */
 function createPaper(cv){
  const none={ok:false,draw(){return false;}};let gl=null;
  try{gl=cv.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true});if(!gl)return none;return buildPaper(cv,gl);}catch(e){console.warn('gl chase: paper',e);return none;}
 }
 function buildPaper(cv,gl){
  const Paper=dep('DriftPaperCloth','./gl-paper-cloth.js');if(!Paper)throw Error('chase deps missing');
  const PAP=progOf(gl)(...PAPER_SH),cloth=Paper.createCloth(1),paper=paperMesh(gl,cloth.mesh()),MK=marksTex(gl);let ink=0,key=null,snow=0;
  return {ok:true,draw(o){
   if(gl.isContextLost())return false;if(key!==o.seed){key=o.seed;ink=snow=0;cloth.reset();}
   const S=Math.ceil(o.ps*2.1),D=Math.min(o.dpr,3),px=Math.round(S*D),q=PAP.u;if(cv.width!==px)cv.width=cv.height=px;
   cloth.step(Math.min(.05,o.dt),{wind:[o.wind,0,0],gust:o.gust,wet:o.wet,reduced:!!o.reduced});ink=Math.max(ink,o.wet);snow+=(o.snow*.9-snow)*(1-Math.exp(-o.dt*(o.snow?.35:.12)));
   gl.viewport(0,0,px,px);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(PAP.p);
   gl.uniform2f(q.uRes,S,S);gl.uniform2f(q.uPos,S/2,S/2);gl.uniform2f(q.uSize,o.ps*.72,o.ps);gl.uniform4f(q.uLt,o.light[0],o.light[1],o.light[2],o.gold);
   gl.uniform1f(q.uNightP,o.night);/* at this size full wet marks turn into dots, so they are held back */gl.uniform1f(q.uWet,o.wet*.38);gl.uniform1f(q.uBleed,ink*.35);gl.uniform1f(q.uSnP,snow);gl.uniform1f(q.uCap,0);MK.bind(q,o.marks,1);gl.uniform1f(q.uWSeed,(o.seed%97)*.13);
   gl.uniform1f(q.uAng,Math.PI+o.roll);gl.uniform1f(q.uAlpha,1);gl.uniform1f(q.uDark,o.dark?1:0);gl.uniform1f(q.uBack,0);gl.uniform1f(q.uElev,1.2);gl.uniform1f(q.uRoll,o.tilt||0);gl.uniform1f(q.uPitch,o.pitch);
   gl.uniform1f(q.uFlat,0);gl.uniform1f(q.uShOff,0);gl.uniform2f(q.uShV,o.ps*.10,o.ps*.20);gl.uniform1f(q.uShA,.10);gl.uniform2f(q.uCut,-2,-1);
   gl.bindVertexArray(paper.vao);gl.bindBuffer(gl.ARRAY_BUFFER,paper.clb);gl.bufferSubData(gl.ARRAY_BUFFER,0,cloth.mesh());
   gl.uniform1f(q.uShadow,1);gl.drawElements(gl.TRIANGLES,paper.n,gl.UNSIGNED_SHORT,0);gl.uniform1f(q.uShadow,0);gl.drawElements(gl.TRIANGLES,paper.n,gl.UNSIGNED_SHORT,0);
   if(o.under)o.under();o.ctx.drawImage(cv,o.x-S/2,o.y-S/2,S,S);return true;}};
 }
 function create(canvas){
  const dead={ok:false,lost:false,draw(){return false;},dispose(){},clouds(){return [];},chaseD(){return 0;}};
  let gl=null;
  try{gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true});}catch(e){gl=null;}
  if(!gl)return dead;
  try{return build(canvas,gl);}catch(e){console.warn('gl chase: build',e);return dead;}
 }

 function build(cv,gl){
  const Model=dep('DriftChaseModel','./gl-chase-model.js'),Paper=dep('DriftPaperCloth','./gl-paper-cloth.js');
  if(!Model||!Paper)throw Error('chase deps missing');
  const prog=progOf(gl);

/* ---------- shaders, verbatim ---------- */
  let MOONP=null;
  function moonProg(){if(MOONP)return MOONP;
  const p=prog(`#version 300 es
layout(location=0) in vec2 aQ;uniform vec2 uRes,uPos;uniform float uR;out vec2 vU;
void main(){vU=aQ*1.25;vec2 P=uPos+vU*uR;gl_Position=vec4(P.x/uRes.x*2.-1.,1.-P.y/uRes.y*2.,0,1);}`,
`#version 300 es
precision highp float;in vec2 vU;uniform vec2 uDir;uniform float uCosI,uA,uR,uDark;uniform vec3 uLit,uInk;out vec4 o;
float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){float l=length(vU);if(l>1.2)discard;
  /* หมุนให้ทิศดวงอาทิตย์เป็นแกน +x แล้วแบ่งด้านสว่างด้วยเส้นแบ่งแสงรูปวงรี */
  float x=dot(vU,uDir),y=vU.x*uDir.y-vU.y*uDir.x,inD=1.-smoothstep(1.-1.5/uR,1.,l);
  float lit=smoothstep(-.06,.06,x+uCosI*sqrt(max(0.,1.-y*y)))*inD;
  /* ทะเลบนดวงจันทร์จาง ๆ และขอบดินสอ */
  float mare=.12*smoothstep(.55,.25,length(vU-vec2(-.25,.2)))+.08*smoothstep(.4,.15,length(vU-vec2(.25,-.15)));
  float rim=(1.-smoothstep(.0,1.4/uR,abs(l-1.)))*.35;
  vec3 c=uLit*(1.-mare)*lit;float a=max(lit,.10*inD);
  c+=uInk*rim*(1.-lit)*.6;a=max(a,rim*.5);
  /* แสงเรืองรอบดวงจันทร์บาง ๆ */
  float glow=exp(-max(0.,l-1.)*6.)*(1.-inD)*.18*(.3+.7*(uCosI*.5+.5));c+=uLit*glow;a+=glow;
  o=vec4(c*uA,a*uA);}`);
   const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
   gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);MOONP={p:p.p,u:p.u,vao:v};return MOONP;}
const SURF=prog(`#version 300 es
layout(location=0) in vec2 aQ; uniform vec4 uBox; uniform vec2 uRes;
void main(){vec2 p=mix(uBox.xy,uBox.zw,aQ);gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0,1);}`,
`#version 300 es
precision highp float;
uniform vec3 uC;uniform vec2 uRes;uniform float uDpr,uDark,uFog,uHoleIn,uHoleOut,uT,uNightA,uRimA;uniform vec3 uSun,uLet,uPaper,uNight,uAtmo;
uniform float uPersp,uF,uLetVis,uHazeA,uGold,uNightK,uWash,uFlash,uShK,uShE;uniform vec3 uE;uniform mat3 uM;
uniform vec3 uSkyZ,uSkyH,uSunCol,uBelt,uFlashC,uShC,uInkS,uShX,uShY;uniform vec4 uSh[12];uniform int uShN;
uniform float uFg,uDk,uInC;uniform vec4 uStk;uniform float uSt,uSn,uGk;uniform mediump sampler2D uNz;uniform vec2 uDr;uniform sampler2D uLandW,uLandS;uniform float uGr,uWx;uniform vec4 uLBox;uniform vec2 uLL;
out vec4 o;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
/* soft noise, read from a small baked tile (32 cells across): every pencil stroke asks for it four times a pixel */
float vt(vec2 p){return textureLod(uNz,p/32.,0.).r;}
/* pencil strokes on the ground: spacing steps by octave so it stays ~sp px apart at any distance; each stroke breaks and wanders */
float stk(vec2 q,float sc,float w,float lw){float x=q.y/sc+(vt(q/(sc*vec2(9.,5.)))-.5)*1.1,id=floor(x),v=abs(fract(x)-.5)*sc/w;
  float br=smoothstep(.28,.5,vt(vec2(q.x/(sc*7.)+id*17.3,id*3.1)));return (1.-smoothstep(lw,lw+.8,v))*br;}
float pen2(vec2 p,float an,float sp,float lw){float ca=cos(an),sa=sin(an);vec2 q=vec2(ca*p.x+sa*p.y,-sa*p.x+ca*p.y);float w=max(length(vec2(dFdx(q.y),dFdy(q.y))),1e-5)*uDpr,lv=log2(w*sp),fl=floor(lv),k=fract(lv);
  return mix(stk(q,exp2(fl),w,lw),stk(q,exp2(fl+1.),w,lw),smoothstep(.3,.7,k));}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
  vec3 c=vec3(0);float a=0.;
  vec3 n=vec3(0,0,1),V=vec3(0,0,1),rimDir,wdS=vec3(0);float cover=0.,rimS,haze=0.,elS=0.,dipS=0.;
  if(uPersp<.5){
    vec2 q2=(px-uC.xy)/uC.z;q2.y=-q2.y;float q=dot(q2,q2),r=sqrt(q);
    if(r>1.08)discard;
    if(q<1.){n=vec3(q2,sqrt(1.-q));cover=clamp((1.-r)*uC.z*uDpr+.5,0.,1.);}
    rimS=(r-1.)/.022;rimDir=vec3(q2/max(r,1e-4),0);
  }else{
    /* มุมตามหลัง: ยิงรังสีจากตากล้องไปหาลูกโลกทีละพิกเซล ได้ขอบโลกโค้งจริง */
    vec3 dv=normalize(vec3(px.x-uC.x,-(px.y-uC.y),-uF)),wd=dv*uM;
    float EE=dot(uE,uE),b=dot(uE,wd),disc=b*b-(EE-1.);
    vec3 up=uE/sqrt(EE);float el=asin(clamp(dot(wd,up),-1.,1.)),dip=acos(clamp(1./sqrt(EE),-1.,1.)),sH=el+dip;
    float fw=max(fwidth(sH),1e-5);wdS=wd;elS=el;dipS=dip;
    if(sH<fw*1.5&&b<0.){float t=-b-sqrt(max(disc,0.));vec3 h=uE+wd*t;n=normalize(h);V=-wd;cover=clamp(-sH/fw+.5,0.,1.);
      haze=mix(uHazeA,.96,uSn*.8)*smoothstep(mix(.18,.06,uSn),mix(1.,.72,uSn),t/sqrt(EE-1.));}
    rimS=sH/.075;rimDir=normalize(uE+wd*max(-b,0.));
  }
  if(cover>0.){
    vec3 L=uSun;float d=dot(n,L),day=max(0.,d),nz=max(0.,dot(n,V));
    /* กลางคืน */
    float nf=(1.-smoothstep(-.30,.10,d))*uNightA;c=uNight*nf;a=nf;
    /* วัสดุ pencil-detail ของ drift B */
    vec3 h=normalize(L+V);float facing=max(0.,dot(n,h));
    float k=clamp((d+.40)/.25,0.,1.),lit=k*k*(3.-2.*k),diffuse=pow(day,.7);
    float dw=clamp((d+.20)/.40,0.,1.),warm=dw*dw*(3.-2.*dw);
    float refl=(pow(facing,10.)*.36+pow(facing,42.)*.58)*min(1.,day*5.);
    float edge=pow(1.-nz,3.)*day*(1.-uPersp*.7),form=pow(1.-nz,2.1)*(.10+.13*(1.-day))*(1.-uPersp*.6);
    vec3 base=mix(vec3(155,170,181),vec3(68,85,107),uDark),night=mix(vec3(138,146,163),vec3(19,25,39),uDark),gain=mix(vec3(75,66,42),vec3(125,120,107),uDark);
    vec3 body=night+(base-night)*warm+gain*diffuse-edge*vec3(14,8,8);
    /* แสงทอง: พื้นที่ดวงอาทิตย์เพิ่งขึ้นหรือใกล้ตก อุ่นขึ้นเป็นแถบตามแนวกลางวันกลางคืน */
    float gk=exp(-pow((d-.06)/.1,2.));body+=gk*mix(vec3(58,30,-6),vec3(78,44,4),uDark);
    vec3 mc=(body+(vec3(255,250,234)-body)*refl)*(1.-form)/255.;
    float ma=clamp(.88*lit*1.5,0.,1.);
    c=mc*ma+c*(1.-ma);a=ma+a*(1.-ma);
    if(uPersp>.5){
      /* สีน้ำบนพื้น: แดดต่ำย้อมพื้นเป็นสีของแสง ด้านที่หันหาดวงอาทิตย์มีแสงสะท้อนอุ่นเรืองไปถึงขอบฟ้า */
      float gk2=(.1+.32*uGold)*uWash*(1.-uNightK*.8)*(1.-.45*uDark);c=mix(c,c*uSunCol*1.04,gk2*a);
      float gl3=pow(max(dot(wdS,uSun),0.),5.)*smoothstep(.0,1.,haze/max(uHazeA,1e-3))*uGold*uWash;c=mix(c,uSunCol*a,gl3*.5);
      /* เงาเมฆบนพื้นตามแดดจริง: ทอดยาวออกไปฝั่งตรงข้ามดวงอาทิตย์ ข้างในแรเงาเส้นเฉียงสีเย็น */
      if(uShK>.01){float shd=0.;for(int i=0;i<12;i++){if(i>=uShN)break;vec4 S=uSh[i];vec3 dv=n-S.xyz;vec2 q=vec2(dot(dv,uShX)/uShE,dot(dv,uShY))/S.w;
          /* three soft rounds joined, like the heap that casts it */
          float k=S.w*9000.,r=min(length(q*vec2(1.05,1.35)),min(length((q-vec2(.44,.14*sin(k)))*1.55),length((q+vec2(.46,.14*cos(k)))*1.65)));shd=max(shd,1.-smoothstep(.42,1.02,r));}
        shd*=uShK*(1.-smoothstep(.5,1.,haze/max(uHazeA,1e-3)));
        vec2 hq=px+vec2(sin(px.y*.07)*2.,0.);float hh2=abs(fract((hq.x*.8-hq.y*.6)/3.3)-.5),sl=1.-smoothstep(.08,.26,hh2);
        c=mix(c,c*uShC*.8,shd*.8*(1.-.35*uDark));c=mix(c,uInkS*a,shd*sl*.42*(1.-.3*uDark));}
    }
    if(uPersp>.5)c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.80,.86,.90),uWx*.62)*(1.-.30*uWx);
    if(uGr>.5&&uPersp>.5){
      float la=asin(clamp(n.y,-1.,1.))*57.29578,lo=atan(n.x,n.z)*57.29578,dg=max(length(dFdx(n)),length(dFdy(n)))*57.29578;
      vec2 sv=(vec2(lo,la)-uLBox.xy)/uLBox.zw;bool fine=sv.x>0.&&sv.x<1.&&sv.y>0.&&sv.y<1.;
      float lm=fine?textureLod(uLandS,sv,log2(dg*2048./uLBox.z)).r:textureLod(uLandW,vec2(lo/360.+.5,la/180.+.5),log2(dg*2048./360.)).r,land=smoothstep(.38,.62,lm);
      vec2 gp=vec2((mod(lo-uLL.y+540.,360.)-180.)*cos(uLL.x*.0174533),la-uLL.x)*111.;float dy=smoothstep(-.12,.2,d),far=smoothstep(.25,1.,haze/max(uHazeA,1e-3));
      float big=vt(gp/140.+7.)*.6+vt(gp/52.+3.)*.4,tn=smoothstep(.34,.72,big);
      vec3 sea=mix(vec3(.78,.86,.91),vec3(.62,.80,1.06),uDark),lnd=mix(mix(vec3(1.0,.975,.90),vec3(.90,.915,.835),tn),mix(vec3(1.06,1.,.9),vec3(.84,.9,.86),tn),uDark);
      c*=mix(vec3(1),mix(sea,lnd,land),dy*.95+.05);
      /* night: land stays the lighter of the two, as by day. dark theme paints it, light theme only tints so the dawn glow stays */
      float nw=1.-dy;vec3 nSea=vec3(.050,.072,.125),nLand=vec3(.128,.132,.138)*mix(1.05,.92,tn);
      c=mix(c,mix(c*mix(vec3(.84,.915,1.02),vec3(1.07,1.03,.965)*mix(1.03,.95,tn),land),mix(nSea,nLand,land)*a,uDark),nw*mix(1.,.85,uDark));
      float shore=1.-smoothstep(0.,.42,abs(lm-.5));c*=1.-.16*shore*dy;
      float pl1=pen2(gp,.62,6.,.42)*(.25+.75*tn),pl2=pen2(gp,-.5,7.5,.4)*smoothstep(.62,.85,big),ps1=pen2(gp,.04,9.,.4)*smoothstep(.42,.7,vt(gp*vec2(.012,.05)));
      float pn=mix(ps1*.30,max(pl1*.42,pl2*.34),land)*(1.-far)*(.45+.55*dy);
      vec3 ink=mix(mix(vec3(.26,.38,.50),vec3(.36,.36,.30),land),vec3(.62,.68,.78),uDark);c=mix(c,ink*a,pn*mix(.62,.34,uDark));
      vec2 gq=gp/uGk;
      if(uSt>.01){/* the shade of the storm travels over the ground, drawn in the same strokes as every other shade here */
        float cs=vt(gq*2.1+uDr)*.6+vt(gq*5.3+uDr*2.3)*.4,sd=uSt*smoothstep(.30,.60,cs);
        c*=mix(vec3(1),vec3(.78,.81,.86),uSt);c=mix(c,c*vec3(.56,.62,.74),sd);
        c=mix(c,mix(vec3(.13,.17,.27),vec3(.02,.03,.06),uDark)*a,max(pen2(gp,.62,4.2,.5)*sd*.42,pen2(gp,-.5,5.,.45)*smoothstep(.5,1.,sd)*.34)*(1.-far));
        c=mix(c,uFlashC*a,uFlash*.34*(1.-.5*sd));}
      if(uSn>.01){/* snow lies in patches that join; the ground's own strokes show in the gaps, and its edge is a pencil line */
        float sq=vt(gq*3.1+11.)*.42+vt(gq*8.7+2.)*.34+vt(gq*23.)*.24,th=mix(.86,.30,uSn),cv=smoothstep(th,th+.13,sq)*land;
        vec3 sw=mix(mix(vec3(.46,.52,.66),vec3(.965,.972,.985),dy),mix(vec3(.22,.26,.35),vec3(.68,.71,.77),dy),uDark);
        c=mix(c,c*vec3(.86,.90,.95),uSn*(1.-land));c=mix(c,sw*a,cv*.93);
        c=mix(c,mix(vec3(.45,.53,.66),vec3(.34,.40,.52),uDark)*a,(cv*(1.-cv)*4.*.30+pen2(gp,.62,8.,.4)*cv*smoothstep(.5,.75,vt(gq*4.+30.))*.30)*(1.-far));}
    }
    /* หมอก: ปิดฝั่งกลางวัน เปิดเป็นวงรอบจดหมาย มุมตามหลังมีหมอกไกลเพิ่มตามระยะ */
    float cl=dot(n,uLet),hole=smoothstep(uHoleOut,uHoleIn,cl)*uLetVis;
    float fa=max(uFog*(1.-hole)*smoothstep(-.25,.25,d),haze);
    vec3 hz=mix(uPaper,mix(vec3(.24,.27,.37),vec3(.09,.1,.15),uDark),uNightK*uPersp*.9);
    hz=mix(hz,uSkyH,uPersp*uWash*.85*(1.-uNightK*.7)*smoothstep(.2,1.,haze/max(uHazeA,1e-3)));
    hz=mix(hz,uFlashC,uFlash*.5*uPersp);
    c=hz*fa+c*(1.-fa);a=fa+a*(1.-fa);
    if(uPersp>.5&&uFg+uDk>.01){
      float la2=asin(clamp(n.y,-1.,1.))*57.29578,lo2=atan(n.x,n.z)*57.29578,dy2=smoothstep(-.12,.2,d),fr2=smoothstep(.3,1.,haze/max(uHazeA,1e-3));
      vec2 kq=vec2((mod(lo2-uLL.y+540.,360.)-180.)*cos(uLL.x*.0174533),la2-uLL.x)*111.,g2=kq/uGk;
      if(uFg>.01){
        vec2 q1=g2*vec2(1.,1.)+uDr*1.6;float m=vt(q1*1.4)*.40+vt(q1*3.3+vec2(5.,uT*.02))*.30+vt(q1*7.3-uDr*2.+9.)*.19+vt(q1*16.+3.)*.11,m2=vt(q1*1.4+.10)*.40+vt(q1*3.3+vec2(5.,uT*.02)+.10)*.30+vt(q1*7.3-uDr*2.+9.1)*.19+vt(q1*16.+3.1)*.11;
        float th=mix(.80,.20,uFg)-.22*fr2,cv=smoothstep(th,th+.34,m)*uFg,sl2=clamp((m-m2)*5.+.55,0.,1.);
        vec3 fc=mix(mix(vec3(.42,.47,.58),vec3(.955,.955,.945),dy2),mix(vec3(.19,.22,.29),vec3(.46,.49,.545),dy2),uDark),fs=mix(mix(vec3(.31,.36,.48),vec3(.785,.825,.865),dy2),mix(vec3(.11,.135,.20),vec3(.29,.325,.385),dy2),uDark);
        fc=mix(fc,fc*uSunCol*1.06,.30+.5*uGold);fc=mix(fs,fc,smoothstep(.1,.85,sl2*.55+m*.6));
        c=mix(c,fc*a,cv*(.80+.18*fr2));
        vec3 fi=mix(vec3(.42,.48,.56),vec3(.68,.74,.82),uDark);c=mix(c,fi*a,cv*pen2(kq,.05,6.,.42)*(.10+.24*(1.-smoothstep(.2,.6,sl2)))*(1.-fr2));
        c=mix(c,uSkyH*a,fr2*fr2*.9*uFg);}
      if(uDk>.01){
        /* heaps lit from the sun's side; their shade is hatched like every other cloud here */
        vec2 s2=g2+uDr*1.2,ld=normalize(vec2(uSun.x*cos(uLL.y*.0174533)-uSun.z*sin(uLL.y*.0174533),uSun.y)+vec2(1e-4))*.09;
        #define HP(q) (1.-abs(vt((q)*3.2)*2.-1.)*.5-abs(vt((q)*7.4+13.)*2.-1.)*.32-abs(vt((q)*17.+3.)*2.-1.)*.18-(abs(vt((q)*39.+7.)*2.-1.)-.5)*.13-(abs(vt((q)*83.+1.)*2.-1.)-.5)*.07)
        float h0=HP(s2),h1=HP(s2+ld),sl=clamp((h0-h1)*2.6+.5,0.,1.),lo3=1.-smoothstep(.30,.62,h0);
        vec3 top=mix(mix(vec3(.50,.55,.68),vec3(.99,.985,.965),dy2),mix(vec3(.17,.20,.28),vec3(.37,.40,.48),dy2),uDark),shd=mix(mix(vec3(.30,.34,.46),vec3(.70,.755,.835),dy2),mix(vec3(.08,.10,.16),vec3(.15,.18,.26),dy2),uDark);
        top=mix(top,top*uSunCol*1.05,.25+.55*uGold);vec3 dc2=mix(shd,top,clamp(sl*.75+.35-.5*lo3,0.,1.));dc2=mix(dc2,uSkyH,fr2*.62);
        vec3 di=mix(vec3(.33,.38,.50),vec3(.56,.62,.74),uDark);dc2=mix(dc2,di,(pen2(kq,.62,5.,.45)*smoothstep(.55,.2,sl)*.38+pen2(kq,-.5,6.,.42)*lo3*.34)*(1.-fr2));
        dc2=mix(dc2,uFlashC*1.05,uFlash*.3*smoothstep(.35,.7,vt(g2*1.3+30.)));
        /* lightning seen from above: light welling up from one place, held back by the heaps, free in the gaps between them */
        if(uStk.z>.01){float e=length(g2-uStk.xy)/uStk.w+(h0-.5)*.55,gw=uStk.z*exp(-max(e,0.)*max(e,0.)*1.5),co=uStk.z*exp(-max(e,0.)*max(e,0.)*9.);
          dc2=mix(dc2,mix(mix(vec3(.84,.83,.97),vec3(.73,.73,.92),dy2),vec3(.50,.50,.78),uDark),clamp(gw*.95,0.,1.));dc2=mix(dc2,vec3(1.,.98,1.),clamp(co*.9,0.,1.));}
        c=mix(c,dc2*a,uDk);}
    }
    float g=(hash(floor(px*uDpr))-.5)*.035;c+=g*a;
    c*=cover;a*=cover;
  }
  /* ขอบบรรยากาศ ฝั่งโดนแดดอุ่นกว่า */
  float lt=clamp(dot(rimDir,uSun)+.35,0.,1.);
  float ga=uRimA*exp(-rimS*rimS)*(.25+.75*lt)*(1.+.025*sin(uT*.12))*(uPersp>.5?1.25:1.);
  vec3 atm=mix(uAtmo,mix(vec3(.93,.62,.36),vec3(.88,.52,.28),uDark),uGold*.8);atm=mix(atm,mix(vec3(.42,.47,.62),vec3(.25,.29,.4),uDark),uNightK*.7);
  c=atm*ga+c*(1.-ga);a=ga+a*(1.-ga);
  if(uPersp>.5&&a<.999){
    /* ท้องฟ้ามุมตามหลัง: กลางวันเป็นเนื้อกระดาษเดิม เย็นมีแสงทองเรืองตามขอบฟ้าฝั่งดวงอาทิตย์ กลางคืนเป็นหมึกน้ำเงินจาง */
    vec3 upv=normalize(uE);float ca=dot(wdS,uSun),hgt=max(elS+dipS,0.);
    /* สีน้ำบนฟ้า: ขอบฟ้าไล่ขึ้นไปฟ้าบน ฝั่งดวงอาทิตย์เรืองสีแดด ฝั่งตรงข้ามตอนแดดต่ำมีแถบชมพูเหนือเงาโลกสีน้ำเงิน
       ลงสีเป็นเส้นเฉียงห่าง ๆ แบบดินสอสี ไม่ใช่ไล่สีเรียบ */
    vec3 wc=mix(uSkyH,uSkyZ,smoothstep(0.,.2,hgt));
    float anti=pow(max(-ca,0.),1.3);wc=mix(wc,uBelt,anti*exp(-pow((hgt-.045)/.03,2.))*.85);
    wc=mix(wc,uSkyZ*.88,anti*exp(-hgt/.016)*.55*uGold);
    wc=mix(wc,uSunCol,exp(-(1.-ca)*4.)*exp(-hgt*6.)*.6*(1.-.8*uSt));
    /* the underside of the storm: a ragged ceiling low over the horizon */
    vec2 cq=vec2(px.x*.011,hgt*15.)+uDr*3.;float ceil0=uSt*smoothstep(.085,.17,hgt+.085*(vt(cq)-.5)+.035*(vt(cq*2.7+9.)-.5)),ceil1=ceil0*smoothstep(.35,.65,vt(cq*1.6+20.));
    vec2 hp=px+vec2(sin(px.y*.05)*3.,0.);float hx=abs(fract((hp.x*.62+hp.y*.78)/3.6)-.5),pen=1.-smoothstep(.1,.3,hx);
    float wa=uWash*(.76+.24*pen)*(1.-uNightK*.55);
    wc=mix(wc,mix(vec3(.33,.38,.47),vec3(.085,.095,.13),uDark),ceil0*.75);wc=mix(wc,mix(vec3(.17,.21,.30),vec3(.03,.035,.055),uDark),ceil1*(.35+.4*pen));wa=max(wa,ceil0*.95);
    wc=mix(wc,uFlashC,clamp(uFlash*exp(-hgt*2.5),0.,1.));wa=max(wa,uFlash*.75*exp(-hgt*2.5));
    vec3 sc=wc*wa;float sa=wa;
    float nA=uNightK*mix(.86,.6,uDark)*(1.-wa*.45);vec3 nc=mix(vec3(.2,.23,.33),vec3(.05,.06,.1),uDark);
    nc=mix(nc,mix(vec3(.34,.37,.5),vec3(.1,.11,.17),uDark),exp(-hgt*9.)*.6);nc=mix(nc,mix(vec3(.50,.52,.66),vec3(.20,.23,.35),uDark),exp(-hgt*13.)*.85);sc=nc*nA+sc*(1.-nA);sa=nA+sa*(1.-nA);
    float sunH=asin(clamp(dot(uSun,upv),-1.,1.))+dipS;
    float disk=(exp(-(1.-ca)*2600.)*.9+exp(-(1.-ca)*120.)*.35*uGold)*smoothstep(-.01,.012,sunH)*smoothstep(-.004,.004,hgt);
    float ring=(1.-smoothstep(.00006,.00014,abs(1.-ca-.00075)))*smoothstep(-.01,.012,sunH)*smoothstep(-.004,.004,hgt)*.55;
    vec3 dc=mix(vec3(1.,.93,.78),vec3(1.,.82,.55),uGold);sc=dc*disk+sc*(1.-disk);sa=disk+sa*(1.-disk);
    vec3 ink=mix(vec3(.45,.4,.34),vec3(.95,.8,.6),uDark);sc=ink*ring+sc*(1.-ring);sa=ring+sa*(1.-ring);
    c=c+sc*(1.-a);a=a+sa*(1.-a);}
  if(uPersp>.5&&uInC>.01){vec2 ip=px*vec2(.010,.0042);float up=uT*.55,b1=vt(ip*1.6+vec2(0.,up))*.55+vt(ip*4.1+vec2(7.,up*1.7))*.45;
    vec3 ic=mix(mix(vec3(.60,.64,.70),vec3(.82,.84,.86),b1),mix(vec3(.13,.15,.20),vec3(.27,.30,.36),b1),uDark);ic=mix(ic,uFlashC,uFlash*.75);
    float sx=px.x+6.*sin(px.y*.012+uT*.5),st2=1.-smoothstep(.10,.34,abs(fract(sx/5.2)-.5)),br2=smoothstep(.52,.74,vt(vec2(floor(sx/5.2)*3.7,px.y*.012+up*3.)));
    ic=mix(ic,mix(vec3(.38,.43,.52),vec3(.55,.60,.69),uDark),st2*br2*.42);c=mix(c,ic,uInC*.97);a=mix(a,1.,uInC);}
  if(a<.002)discard;
  o=vec4(c,a);
}`);
const SEG=prog(`#version 300 es
layout(location=0) in vec2 aQ;layout(location=1) in vec3 aA;layout(location=2) in vec3 aB;layout(location=3) in vec2 aW;layout(location=4) in vec4 aK;layout(location=5) in vec2 aF;
uniform mat3 uM;uniform vec3 uC;uniform vec2 uRes;uniform vec3 uSun,uLetW;uniform int uMode;uniform float uBaseA,uWidth,uT,uFade,uFog,uHoleIn,uHoleOut,uNightA;uniform vec3 uColA,uColB;
uniform float uPersp,uF,uHor,uAirK,uNearD,uCut,uCutS;uniform vec3 uE;
out float vX;out float vH;out vec4 vCol;
bool occ(vec3 P){vec3 v=P-uE;float t=-dot(uE,v)/dot(v,v);if(t<=0.||t>=1.)return dot(P,P)<1.;vec3 c=uE+v*t;return dot(c,c)<.9999;}
void main(){
  vec2 sa,sb;float z,dm=1.;
  if(uPersp<.5){
    vec3 pa=uM*aA,pb=uM*aB;
    if(uMode==3){if(pa.z<.02||pb.z<.02){gl_Position=vec4(2,2,2,1);return;}}
    else{
      if(pa.z<0.&&pb.z<0.){gl_Position=vec4(2,2,2,1);return;}
      if(pa.z<0.){float t=pa.z/(pa.z-pb.z);vec3 e=mix(pa,pb,t);e.xy=normalize(e.xy);e.z=0.;pa=e;}
      else if(pb.z<0.){float t=pa.z/(pa.z-pb.z);vec3 e=mix(pa,pb,t);e.xy=normalize(e.xy);e.z=0.;pb=e;}
    }
    sa=uC.xy+vec2(pa.x,-pa.y)*uC.z;sb=uC.xy+vec2(pb.x,-pb.y)*uC.z;z=max(0.,(pa.z+pb.z)*.5);
  }else{
    /* มุมตามหลัง: ฉายแบบมีระยะลึก เห็นเฉพาะด้านหน้าขอบฟ้า ไกลออกไปจางลง */
    if(uMode==5){if(occ(aA)||occ(aB)){gl_Position=vec4(2,2,2,1);return;}}
    else if(dot(aA,uE)<1.||dot(aB,uE)<1.){gl_Position=vec4(2,2,2,1);return;}
    vec3 qa=uM*(aA-uE),qb=uM*(aB-uE);float da=-qa.z,db=-qb.z,nr=.0004;
    if(da<nr&&db<nr){gl_Position=vec4(2,2,2,1);return;}
    if(da<nr){qa=mix(qa,qb,(nr-da)/(db-da));da=nr;}else if(db<nr){qb=mix(qb,qa,(nr-db)/(da-db));db=nr;}
    sa=uC.xy+vec2(qa.x,-qa.y)*uF/da;sb=uC.xy+vec2(qb.x,-qb.y)*uF/db;
    dm=(da+db)*.5;if(uMode==5&&((uCutS>.5&&dm<uCut)||(uCutS<-.5&&dm>=uCut))){gl_Position=vec4(2,2,2,1);return;}z=clamp(1.-.5*(length(aA-uE)+length(aB-uE))/(uHor*(uMode==5?1.3:1.)),0.,1.);z=z*z*(3.-2.*z);
  }
  if((sa.x<-20.&&sb.x<-20.)||(sa.x>uRes.x+20.&&sb.x>uRes.x+20.)||(sa.y<-20.&&sb.y<-20.)||(sa.y>uRes.y+20.&&sb.y>uRes.y+20.)){gl_Position=vec4(2,2,2,1);return;}
  vec3 m=normalize(aA+aB);float d=dot(m,uSun),wm=(aW.x+aW.y)*.5;
  float cl=dot(m,uLetW),hole=smoothstep(uHoleOut,uHoleIn,cl),fogMul=1.-uFog*.85*(1.-hole)*smoothstep(-.25,.25,d);
  float alpha=0.,w=uWidth;vec3 col=uColA;
  if(uMode==0){float dk=smoothstep(-.10,.15,d);col=mix(uColB,uColA,dk);alpha=uBaseA*mix(uNightA,1.,dk)*mix(.35,1.,sqrt(z))*wm*fogMul;w=uWidth*(wm<.90?.76:wm<1.07?.95:1.13);}
  else if(uMode==1){float mid=clamp((d+.15)/.45,0.,1.)*(1.-clamp((d-.35)/.65,0.,1.)*.8)*sqrt(z);alpha=uBaseA*mid*wm*fogMul;w=uWidth*(wm<.90?.76:wm<1.07?.95:1.13);}
  else if(uMode==2){float nk=1.-smoothstep(-.20,.10,d);alpha=uBaseA*nk*sqrt(z)*wm;w=uWidth*(wm<.90?.76:wm<1.07?.95:1.13);}
  else if(uMode==3){
    float inten=aK.y,g=aK.w,f=aF.x;
    float head=mod(uT*(.17+inten*.30)+aK.x,1.35),along=pow(1.-f,.75);
    float near=max(0.,1.-abs(f-head)*(4.5+g*3.6));
    if(g>.02){float h2=mod(head+.62,1.35);near=max(near,max(0.,1.-abs(f-h2)*(4.5+g*3.6))*g);}
    float depth=.35+.65*sqrt(z);
    alpha=min(.55,uFade*aK.z*depth*((.20+inten*.42)*along+near*(.30+inten*.55)*along)*(1.+g*1.7));
    w=.7+clamp(((.8+inten*.8)*(1.+near*.6)-.7)*1.6,0.,3.)/1.6;
  }
  else if(uMode==5){
    /* สายอากาศ: หัวที่วิ่งไปตามลมจริง หางจางลงข้างหลัง ใกล้กล้องหนา ไกลบาง */
    float inten=aK.y,g=aK.w,f=mix(aW.x,aW.y,aQ.x);
    float head=mod(uT*(.30+inten*.45)+aK.x,1.7),dh=head-f;
    float tl=dh>=0.?exp(-dh*(1.9-g*.5)):max(0.,1.+dh*28.);
    if(g>.02){float d2=mod(head+.8,1.7)-f;tl=max(tl,(d2>=0.?exp(-d2*4.):max(0.,1.+d2*28.))*g);}
    float ends=smoothstep(0.,.1,f)*(1.-smoothstep(.88,1.,f));
    float nearF=smoothstep(uNearD*.5,uNearD*1.3,dm);
    alpha=min(.62,uFade*ends*nearF*smoothstep(0.,.3,z)*(.05+tl*(.24+inten*.30))*(1.+g*.8));
    w=clamp(uAirK/dm*(.55+.9*aF.y)*(1.+tl*.35+g*.4),.45,3.6);
  }
  else{alpha=uBaseA*mix(.35,1.,sqrt(z));}
  vec2 dd=sb-sa;float len=length(dd);
  if(uMode==5)alpha*=1.-smoothstep(130.,280.,len);
  if(uPersp>.5&&uMode!=5){w*=uMode==3?mix(.55,1.55,z):mix(.7,1.2,z);if(uMode==1||uMode==2)alpha*=1.-smoothstep(26.,70.,len);}
  if(alpha<.004&&uMode!=5){gl_Position=vec4(2,2,2,1);return;}vec2 dir=len>1e-4?dd/len:vec2(1,0),nr=vec2(-dir.y,dir.x);
  float hw=max(w*.5,.5);vH=hw;vX=aQ.y*(hw+1.);
  vec2 P=mix(sa,sb,aQ.x)+dir*(aQ.x*2.-1.)*(uMode==3?.5:0.)+nr*vX;
  vCol=vec4(col,alpha*min(1.,w));
  gl_Position=vec4(P.x/uRes.x*2.-1.,1.-P.y/uRes.y*2.,0,1);
}`,
`#version 300 es
precision highp float;in float vX;in float vH;in vec4 vCol;out vec4 o;
void main(){float a=vCol.a*(1.-smoothstep(vH-.5,vH+.5,abs(vX)));o=vec4(vCol.rgb*a,a);}`);
const SPR=prog(`#version 300 es
layout(location=0) in vec2 aQ;layout(location=1) in vec2 aP;layout(location=2) in float aR;layout(location=3) in float aKind;layout(location=4) in vec4 aCol;
uniform vec2 uRes;out vec2 vU;out float vR,vK;out vec4 vC;
void main(){float e=aR+2.;vU=aQ*e;vR=aR;vK=aKind;vC=aCol;vec2 P=aP+vU;gl_Position=vec4(P.x/uRes.x*2.-1.,1.-P.y/uRes.y*2.,0,1);}`,
`#version 300 es
precision highp float;in vec2 vU;in float vR,vK;in vec4 vC;out vec4 o;
void main(){float l=length(vU),a;
  if(vK<.5)a=1.-smoothstep(vR-.6,vR+.6,l);
  else if(vK<1.5)a=1.-smoothstep(.5,1.2,abs(l-vR));
  else a=exp(-l*l/(vR*vR)*3.);
  a*=vC.a;o=vec4(vC.rgb*a,a);}`);
const PAP=prog(...PAPER_SH);
const CVS=`#version 300 es
layout(location=0) in vec2 aQ;layout(location=1) in vec3 aP;layout(location=2) in vec4 aK;layout(location=3) in vec4 aT;
uniform mat3 uM;uniform vec3 uC,uE;uniform vec2 uRes,uLetPx;uniform float uPersp,uF,uHor,uScr,uLetD;
out vec2 vU;out float vR,vS,vA,vSh,vHz;flat out vec4 vT;
void main(){vec2 c;float rp,fade=1.,dd=1e9;vec2 ext=vec2(aT.y*1.18+.2,aT.z*1.3+.2);
  if(uScr>.5){c=aP.xy;rp=aK.x;}
  else if(uPersp<.5){vec3 p=uM*aP;if(p.z<.08){gl_Position=vec4(2,2,2,1);return;}c=uC.xy+vec2(p.x,-p.y)*uC.z;rp=aK.x*uC.z;fade=smoothstep(.08,.3,p.z);}
  else{bool big=aT.x>3.5;/* giants stand on the horizon line itself */if(!big&&dot(aP,uE)<dot(aP,aP)-.0015){gl_Position=vec4(2,2,2,1);return;}vec3 q=uM*(aP-uE);float d=-q.z;if(d<.001){gl_Position=vec4(2,2,2,1);return;}
    dd=d;c=uC.xy+vec2(q.x,-q.y)*uF/d;rp=aK.x*uF/d;float zz=clamp(1.-length(aP-uE)/uHor,0.,1.);float ex=rp*max(aT.y,aT.z);
    fade=(big?1.:smoothstep(0.,.25,zz))*(1.-smoothstep(.7*uRes.y,.95*uRes.y,ex));}
  float ex2=rp*max(aT.y,aT.z);/* เมฆที่อยู่ระหว่างกล้องกับจดหมาย จางลงมากตรงที่ทับจดหมาย จดหมายจึงยังเห็นชัด เมฆที่อยู่หลังจดหมายจางนิดเดียว */
  if(uScr<.5){float bh=smoothstep(uLetD*.95,uLetD*1.08,dd),lk=.85*bh,sp=length(c-uLetPx);/* clouds nearer than the letter are hidden whole in drawClouds; only the live-drawn high ones still thin out here */if(aT.x<2.5||aT.x>3.5)lk=mix(1.,.85,bh);fade*=lk+(1.-lk)*mix(smoothstep(ex2+50.,ex2*1.15+130.,sp),smoothstep(ex2*.45,ex2+40.,sp),bh);}
  vU=aQ*ext;vR=max(rp,1.);vS=aK.y;vHz=0.;vA=aK.z*fade;if(aK.z>=10.){vHz=aK.z-10.;vA=1.;}vSh=aK.w;vT=aT;
  if(vA<.01){gl_Position=vec4(2,2,2,1);return;}
  vec2 P=c+vU*rp;gl_Position=vec4(P.x/uRes.x*2.-1.,1.-P.y/uRes.y*2.,0,1);}`,CFS=`#version 300 es
precision highp float;in vec2 vU;in float vR,vS,vA,vSh,vHz;uniform vec3 uHz;flat in vec4 vT;uniform float uDpr,uDark,uBase,uGold,uBackL,uFlS,uTK,uUnderK;uniform vec2 uLD;uniform vec3 uInk,uFill,uFillDk,uGoldC,uFlC,uSunT,uShT,uInkSh,uUnder;out vec4 o;
float hs(float n){return fract(sin(n)*43758.5453);}
/* เส้นขนานสองระดับ: ระดับหยาบห่าง sp..2sp พิกเซล ระดับละเอียดแทรกกลางและจางเข้าตามขนาดเมฆบนจอ */
float hl(float x,float sp,float lw,float vr,float k,float fr){float sL=sp*exp2(-k),a=abs(fract(x/sL)-.5)*sL*vr,h=sL*.5,b=abs(fract(x/h)-.5)*h*vr;
  return max(1.-smoothstep(lw,lw+.6,a),(1.-smoothstep(lw,lw+.6,b))*fr);}
/* เมฆแบบภาพร่างท้องฟ้าด้วยปากกา: ก้อนใหญ่ประกอบจากก้อนย่อย แต่ละก้อนมีด้านสว่างและด้านเงาของตัวเอง
   เงาใช้เส้นแรเงาโค้งตามขอบก้อน เงาลึกซ้อนเส้นเฉียง พายุซ้อนไขว้ ขอบด้านแสงขาดเป็นช่วง */
void main(){
  int ty=int(vT.x+.5);float ax=vT.y,ay=vT.z;vec2 u=vec2(vU.x,-vU.y);
  if(ty==3){/* เมฆเส้นสูง: เส้นบางโค้งเป็นกลุ่ม ปลายตวัด */
    float x=u.x/ax;if(abs(x)>1.)discard;float env=pow(max(0.,1.-x*x),1.3),a=0.;
    for(int k=0;k<7;k++){float fk=float(k),h=hs(vS*1.3+fk*7.1);
      float yk=(fk/6.-.5)*ay*1.3*env+ay*.35*sin(x*2.3+vS)+ay*.6*x*x*(h-.5)+.05*ay*sin(x*9.+fk*2.+vS);
      float dpx=abs(u.y-yk)*vR,seg=step(.3,hs(floor(x*5.+fk*1.7+vS*3.))),wd=mix(.35,.8,h)*env+.2;
      a=max(a,(1.-smoothstep(wd,wd+.7,dpx))*env*seg*(.45+.55*h));}
    a*=.5*vA*smoothstep(5.,18.,vR);if(a<.003)discard;o=vec4(uInk*a,a);return;}
  discard;}`,CLIT=`  float fp=f*vR;if(fp>2.5)discard;
  /* ตัวเมฆทึบเหมือนกระดาษ ขอบนุ่มราว 1.5 พิกเซล */
  float inside=clamp(.5-fp/1.6,0.,1.);
  vec2 L=uLD;
  float sl=clamp(.5-.65*dot(lo,L),0.,1.),sg=clamp((ay*.3-u.y)/(ay*.75),0.,1.);
  float sh=clamp(sl*.72+sg*.5+vSh*.35-.12,0.,1.),det=smoothstep(10.,36.,vR*ay);
  /* แรเงา: เส้นเฉียงในเงา ไขว้ซ้อนในเงาลึก */
  float lw=mix(.3,.42,sh);
  /* เส้นเฉียงผูกกับตัวเมฆ ไม่ผูกกับจอ: ซูมแล้วเส้นยืดหดไปกับก้อน เส้นใหม่ค่อย ๆ จางเข้ามาตรงกลางระหว่างเส้นเดิม เมฆจึงไม่ดูเหมือนวาดใหม่ */
  float sp2=mix(4.4,3.1,max(sh,vSh)),lv=log2(vR),kq=floor(lv),fq=fract(lv);vec2 q=vec2(u.x,-u.y);
  float wv=sin(q.y*7.+vS)*.02,xb=q.x*.5+q.y*.866+wv,xc=q.x*.866-q.y*.5;
  float hB=hl(xb,sp2,lw,vR,kq,fq)*smoothstep(.36,.62,sh+.1*hs(floor(xc*5.)+vS));
  float hC=hl(xc,sp2,lw,vR,kq,fq)*smoothstep(.66,.9,sh+.15*vSh);
  vec2 rc=u-vec2(0.,yb*.3);float th=atan(rc.y,rc.x),wob=smoothstep(.1,.8,.5+.5*sin(th*6.+vS*3.)*sin(th*3.7-vS));
  float lit=clamp(dot(normalize(rc+1e-4),L),0.,1.);
  float edge=(1.-smoothstep(.45,1.3,abs(fp)))*mix(1.,.25+.75*wob,lit)*mix(.7,1.,sh);
  float inn=inner*step(fp,-1.5)*det*(.45+.35*sh);
  float hatch=max(hB*.48,hC*.4)*det*inside;
  float ia=max(edge*.66,max(hatch,inn*.55));
  /* ตัวเมฆทึบ มุมตามหลังทึบเกือบเต็ม มุมบนยังเห็นแผนที่ใต้เมฆจาง ๆ ใต้ก้อนเข้มกว่ายอด */
  float fa=inside*mix(.86,.97,uBase);
  vec3 fc=mix(uFill,uFillDk,clamp(sh*.8+vSh*.3-.08,0.,1.));
  /* แสงทอง: ด้านที่หันหาดวงอาทิตย์อุ่นขึ้น ขอบด้านนั้นเรืองเป็นเส้นทอง ด้านเงาเย็นอมม่วง
     ดวงอาทิตย์อยู่หลังเมฆ: ขอบสว่างรอบก้อน (ขอบเงิน) */
  float band=smoothstep(-7.,-1.2,fp)*(1.-smoothstep(-1.2,.6,fp));
  /* สีตามแสงจริง: ด้านโดนแดดเป็นสีของแดดเวลานั้น ด้านเงาเป็นสีฟ้าอมม่วงของท้องฟ้า เส้นแรเงาในเงาเปลี่ยนเป็นหมึกโทนเย็น
     แดดใกล้ขอบฟ้า: ใต้ฐานเมฆได้แสงจากข้างล่าง ติดสีส้มชมพู */
  fc=mix(fc,fc*uSunT,uTK*(1.-sh));fc=mix(fc,fc*uShT,uTK*sh*.6);
  float und=(1.-smoothstep(yb,yb+ay*.38,u.y))*inside;fc=mix(fc,uUnder,und*uUnderK*(1.-.4*vSh));
  float gl2=band*uGold*smoothstep(.15,.85,lit)*(1.-vSh*.5)+band*uBackL*(.55+.45*lit);
  fc=mix(fc,uGoldC,clamp(gl2,0.,1.)*.85);
  /* ฟ้าแลบในเมฆ: แสงวาบจากจุดหนึ่งข้างในก้อน เนื้อเมฆรอบ ๆ สว่างขึ้น เส้นแรเงาจางลงเพราะเงาหายไปชั่วขณะ
     ความแรงฝากมาในส่วนทศนิยมของช่องรูปทรง (0..0.4) */
  float flv=clamp((vT.w-float(gv))/.4,0.,1.);
  if(flv>.01){vec2 gc=vec2((hs(vS*3.7+uFlS)-.5)*ax*.9,yb+ay*(.22+.4*hs(vS*1.9+uFlS))),dq=(u-gc)/vec2(ax*.42+.15,ay*.42);
    float g=clamp(flv*(exp(-dot(dq,dq)*1.4)+.22),0.,1.);fc=mix(fc,uFlC,g*.92);ia*=1.-g*.7;}
  vec3 ik=mix(uInk,uInkSh,clamp(sh*1.3-.1,0.,1.)*clamp(uTK*1.1,0.,1.));
  vec3 col=ik*ia+fc*fa*(1.-ia);float a=ia+fa*(1.-ia);
  if(vHz>0.){float hz=clamp(vHz+.35*smoothstep(ay*.25,-ay*.42,u.y),0.,1.);a=clamp(a/.97,0.,1.);col=mix(col,uHz*a,hz);}
  a*=vA;col*=vA;o=vec4(col,a);}`;
const CLD=prog(CVS,CFS);
  /* Cloud bake (study CLOUD_BAKE): shape baked to two textures, light computed live; both cut from the one cloud shader. */
  const CHEAD=CFS.slice(0,CFS.indexOf('void main(){'));
const CBK=prog(CVS,`#version 300 es
precision highp float;in vec2 vU;in float vR,vS;flat in vec4 vT;uniform vec4 uP[${MAXP}];uniform int uN;uniform vec3 uBody;layout(location=0) out vec4 o;layout(location=1) out vec4 o1;
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
void main(){float ax=vT.y,ay=vT.z,yb=-ay*.42,inner=0.,near=1e3;vec2 u=vec2(vU.x,-vU.y),lc=vec2(0);float lr=1.;
  float f=(length(vec2(u.x,u.y-yb)/uBody.xy)-1.)*uBody.y;/* low body: no gaps along the foot */
  for(int i=0;i<${MAXP};i++){if(i>=uN)break;vec4 P=uP[i];bool body=P.w>=2.;float r=P.z,h=body?P.w-2.:P.w;vec2 d=u-P.xy;
    float an=atan(d.y,d.x),rr=r*(1.+.05*sin(an*4.+h*40.)+.03*sin(an*9.+h*17.)),di=length(d)-rr;
    f=smin(f,body?length(vec2(d.x*(1.+.5*clamp(-d.y/r-.3,0.,1.)),max(d.y,0.)))-rr:di,(body?.035:.02)*ay);
    /* painted over what is behind it: its own light, its own upper pencil line; whatever it covers is gone */
    if(di<0.){near=di;lc=P.xy;lr=r;inner=0.;}else if(near>0.&&di<near){near=di;lc=P.xy;lr=r;}
    float rg=1.-smoothstep(.3,1.1,abs(di*vR));
    inner=max(inner,rg*smoothstep(-.05,.45,d.y/r)*smoothstep(-.35,.25,sin(an*2.6+h*25.)+.35*sin(an*6.1+h*9.)));}
  f=max(f,u.y-uBody.z-.008*ay*sin(u.x*6.+vS));f=max(f,(yb-u.y)+.012*ay*sin(u.x*7.+vS));f+=.015*ay*sin(u.x*13.+vS)*sin(u.y*11.-vS*1.3);
  /* light: half from the puff, half from the whole cloud, so the heap reads as one body */
  float tall=vT.x>3.5?.75:.3;vec2 gc=vec2(clamp(u.x,-ax*.5,ax*.5),yb+ay*tall),lo=(u-lc)/lr;lo*=min(1.,1.1/max(length(lo),1e-3));lo=lo*.5+(u-gc)*.3/ay;
  o=vec4(clamp((f*vR+16.)/20.,0.,1.),1.,inner,1.);o1=vec4(clamp(lo*.25+.5,0.,1.),0.,1.);}`);
/* แสงสด: อ่านค่ากลับ ปรับตามขนาดบนจอตอนนี้ (uR0 = ขนาดตอนวาดเก็บ) แล้วใช้ส่วนแสงของ shader เดิมทั้งก้อน */
const CLT=prog(CVS,CHEAD.replace('out vec4 o;','out vec4 o;uniform sampler2D uG0,uG1;uniform float uR0,uIn,uFt;')+
  'void lit();void main(){lit();o*=uIn;if(uFt>.01)o*=1.-uFt*(1.-smoothstep(-vT.z*.42,-vT.z*.02,-vU.y));}void lit(){int gv=int(vT.w+.5);float ax=vT.y,ay=vT.z;vec2 u=vec2(vU.x,-vU.y);'+
  'vec2 t=vU/vec2(ax*1.18+.2,ay*1.3+.2)*.5+.5;t.y=1.-t.y;vec4 g0=texture(uG0,t),g1=texture(uG1,t);'+
  'float yb=-ay*.42,f=(g0.x*20.-16.)/uR0,inner=g0.z;vec2 lo=(g1.xy-.5)*4.;'+
  CLIT);
const LIN=prog(`#version 300 es
layout(location=0) in vec2 aQ;layout(location=1) in vec4 aL;layout(location=2) in vec2 aV;
uniform vec2 uRes;out float vX,vH,vA;
void main(){vec2 sa=aL.xy,sb=aL.zw,dd=sb-sa;float len=length(dd);vec2 dir=len>1e-4?dd/len:vec2(0,1),nr=vec2(-dir.y,dir.x);
  float hw=max(aV.y*.5,.5);vH=hw;vX=aQ.y*(hw+1.);vA=aV.x*min(1.,aV.y);
  vec2 P=mix(sa,sb,aQ.x)+nr*vX;gl_Position=vec4(P.x/uRes.x*2.-1.,1.-P.y/uRes.y*2.,0,1);}`,
`#version 300 es
precision highp float;in float vX,vH,vA;uniform vec3 uCol;out vec4 o;
void main(){float a=vA*(1.-smoothstep(vH-.5,vH+.5,abs(vX)));o=vec4(uCol*a,a);}`);

  moonProg();   /* eager: a moon shader failure makes create() ok:false instead of throwing in a night frame */

  /* buffers */
  const quadBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quadBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
  const segQ=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,segQ);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,-1,1,-1,0,1,1,1]),gl.STATIC_DRAW);
  const sprQ=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sprQ);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const surf=(()=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,quadBuf);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);return v;})();
  function segVAO(data,usage){const v=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(v);
   gl.bindBuffer(gl.ARRAY_BUFFER,segQ);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,usage||gl.STATIC_DRAW);
   const S=56;[[1,3,0],[2,3,12],[3,2,24],[4,4,32],[5,2,48]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,S,o);gl.vertexAttribDivisor(l,1);});
   gl.bindVertexArray(null);return {vao:v,buf:b,count:data.length/14};}
  function instVAO(q,layout,stride){const v=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(v);
   gl.bindBuffer(gl.ARRAY_BUFFER,q);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,b);layout.forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,stride,o);gl.vertexAttribDivisor(l,1);});
   gl.bindVertexArray(null);return {vao:v,buf:b};}
  const hatch=segVAO(HATCH),spr=instVAO(sprQ,[[1,2,0],[2,1,8],[3,1,12],[4,4,16]],32);
  let coast=segVAO(new Float32Array(0)),coastRef=null;
  /* land = {world, sea: rings of {lat,lng}, box:[lng0,lat0,lng1,lat1] of sea}. Filled once per land object, 2048 wide with mipmaps. */
  const LM={ref:null,ok:false,fresh:false,tex:[],box:[0,0,1,1]};
  function landMaps(land){
   if(!land||typeof document==='undefined')return false;
   if(LM.ref!==land){LM.ref=land;LM.ok=false;LM.fresh=true;try{const [x0,y0,x1,y1]=land.box;LM.box=[x0,y0,x1-x0,y1-y0];
    LM.ok=landMap(0,landRings(land.world,null),-180,-90,360,180)&&landMap(1,landRings(land.sea,land.box),...LM.box);}catch(e){console.warn('gl chase: no land map',e);}}
   if(LM.ok)for(let i=0;i<2;i++){gl.activeTexture(gl.TEXTURE5+i);gl.bindTexture(gl.TEXTURE_2D,LM.tex[i]);}
   gl.activeTexture(gl.TEXTURE0);return LM.ok;}
  function landMap(i,rings,x0,y0,w,h){
   const c=document.createElement('canvas'),nx=c.width=2048,ny=c.height=Math.round(2048*h/w),x=c.getContext('2d');if(!x)return false;
   x.fillStyle='#000';x.fillRect(0,0,nx,ny);x.fillStyle='#fff';x.beginPath();   /* row 0 = south, as the texture wants it */
   for(const r of rings){r.forEach((p,k)=>x[k?'lineTo':'moveTo']((p[0]-x0)/w*nx,(p[1]-y0)/h*ny));x.closePath();}
   x.fill('evenodd');
   if(!LM.tex[i])LM.tex[i]=gl.createTexture();gl.activeTexture(gl.TEXTURE5+i);gl.bindTexture(gl.TEXTURE_2D,LM.tex[i]);
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);
   for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,i?gl.CLAMP_TO_EDGE:gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
   c.width=c.height=0;return true;}
  const cloth=Paper.createCloth(1),CLO=cloth.mesh();
  const NZ=gl.createTexture();{const t=noiseTile();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,NZ);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,t.size,t.size,0,gl.RED,gl.UNSIGNED_BYTE,t.data);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
   for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.REPEAT);gl.activeTexture(gl.TEXTURE0);}
  const paper=paperMesh(gl,CLO),MK=marksTex(gl);
  const cld=instVAO(sprQ,[[1,3,0],[2,4,12],[3,4,28]],44),cld1=instVAO(sprQ,[[1,3,0],[2,4,12],[3,4,28]],44),lin=instVAO(segQ,[[1,4,0],[2,2,16]],24);
  const sprData=new Float32Array(8*2600),linData=new Float32Array(6*1200),cldData=new Float32Array(11*80),ONE=new Float32Array(11),CIN=[];

  /* ---------- state ---------- */
  const ST={A:segVAO(new Float32Array(14),gl.DYNAMIC_DRAW),B:segVAO(new Float32Array(14),gl.DYNAMIC_DRAW),last:null,fade:1,gen:null,key:null};ST.A.count=ST.B.count=0;
  const setSt=(o,d)=>{gl.bindBuffer(gl.ARRAY_BUFFER,o.buf);gl.bufferData(gl.ARRAY_BUFFER,d,gl.DYNAMIC_DRAW);o.count=d.length/14;};
  function* streamGen(windAt,seed){
   const R=lcg(seed^0x2f6e2b1),N=Math.round((Math.min(W,H)<700?84:130)*PERF.ql),Ue=nrm(CH.E),E=CH.E,right=CH.right,up=CH.up,bk=CH.rows[2],F=CH.F,aKm=CH.aKm,seeds=[];
   const s0=Math.max(CH.bKm*.3,aKm*.45),s1=Math.max(s0*3,Math.min(CH.bKm*6,CH.hor*ER*1.15));
   for(let t=0;t<N*4&&seeds.length<N;t++){
    const sk=s0*Math.pow(s1/s0,Math.min(1,(seeds.length+R())/N)),cx=(R()*2-1)*W*.8,cy=(R()*2-1)*H*.5,dv=nrm([cx,cy,-F]);
    const wd=add(add(scl(right,dv[0]),scl(up,dv[1])),scl(bk,dv[2])),vu=dot3(wd,Ue),hz=Math.sqrt(Math.max(1e-6,1-vu*vu)),P=add(E,scl(wd,(sk/ER)/Math.max(.08,hz)));
    const r=Math.hypot(P[0],P[1],P[2]),alt=(r-1)*ER;if(alt<aKm*.06||alt>aKm*1.4+sk*.04)continue;
    const v=sub(P,E),tt=-dot3(E,v)/dot3(v,v);if(tt>0&&tt<1){const q=add(E,scl(v,tt));if(dot3(q,q)<1)continue;}
    let p={lat:Math.asin(clamp(P[1]/r,-1,1))*DEG,lng:Math.atan2(P[0],P[2])*DEG};const step=Math.max(.25,sk*.013),w0=windAt(p.lat,p.lng);
    if(Math.hypot(w0.e,w0.n)>.5)p=destPoint(p.lat,p.lng,(Math.atan2(w0.e,w0.n)*DEG+180)%360,step*16);
    seeds.push({p,r,step,v:R()});if((t&7)===7)yield;}
   const lines=[];let n=0;
   for(const sd of seeds){let p=sd.p,prev=null,turn=0,spd=0;const pts=[scl(toXYZ(p.lat,p.lng),sd.r)],gs=[0];
    for(let k=0;k<40;k++){const w=windAt(p.lat,p.lng),sp=Math.hypot(w.e,w.n);if(sp<.5)break;spd=Math.max(spd,sp);const br=(Math.atan2(w.e,w.n)*DEG+360)%360;
     if(prev!==null){turn+=Math.abs(((br-prev+540)%360)-180);if(turn>450)break;}prev=br;p=destPoint(p.lat,p.lng,br,sd.step);pts.push(scl(toXYZ(p.lat,p.lng),sd.r));gs.push(clamp((w.g-35)/40,0,1));}
    if(pts.length>2){lines.push({pts,gs,spd,v:sd.v});n+=pts.length-1;}yield;}
   const o=new Float32Array(n*14);let i0=0;
   lines.forEach((l,li)=>{const last=l.pts.length-1,inten=clamp((l.spd||10)/70,.12,1);for(let i=1;i<=last;i++){const a=l.pts[i-1],b=l.pts[i];
     o.set([a[0],a[1],a[2],b[0],b[1],b[2],(i-1)/last,i/last,(li*.137)%1.7,inten,1,l.gs[i],i/last,l.v],i0);i0+=14;}});
   return o;}
  const R={ok:true,lost:false,draw,dispose,light:()=>({wxk:WXK,glim:1-WXK*.6}),clouds:()=>CLOUDS.map(c=>({seed:c.seed,type:c.type,base:c.base,alt:c.alt,r:c.r,mm:c.mm,giant:!!c.giant,gv:c.gv||0,vis:!!c.vis,d:c.d||0,hid:!!c.hid})),chaseD:()=>GEO.D0||0};
  const onLost=e=>{if(e&&e.preventDefault)e.preventDefault();R.lost=true;};
  cv.addEventListener('webglcontextlost',onLost);
  let LOD=0,DRY=0,FGK=0,CIR=0,CIA=0,LFT=0,UPK=0,INC=0;const DRP=[],HL={k:0,key:null,q:[],b:[],r:0,vr:0,y:0,vy:0,p:0,vp:0};let DECK=[];let SNK=0,SNC=0,SNP=0,STK=0,SX=0,SY=0,SZ=0,DRX=0;let W=0,H=0,DPR=1,dark=false,REDUCED=false,T=0,dtS=1/60,lastNow=null,WXK=0,rainK=0,INKB=0,frameN=0;
  const CH={ok:false,yaw:0,k:1,kT:1,hdgS:null,sb:null};
  let GEO={key:null},CLOUDS=[],cloudKey=null,cloudD=1,disposed=false,letKey=null,flight=null,posAt=()=>({lat:0,lng:0});
  const GB=new Map(),GBS={frame:0,made:0};
  const DL={p:null,t0:0,next:0,pul:[[0,0]],x:0,y:0,r:.4,vein:[]};   /* lightning in the cloud below, while the letter is above it */
  const FL={c:null,t0:0,next:0,pul:[[0,0]],bolt:null,bx:0,seq:0};
  let rnd=lcg(1);
  const freeBake=()=>{for(const e of GB.values()){gl.deleteTexture(e.t0);gl.deleteTexture(e.t1);gl.deleteFramebuffer(e.fb);}GB.clear();};

  /* route geometry and the study's chaseD(): FIELD.hx from the top view's fit (fitBox ≈ the screen width, capped by height) */
  function geo(f){
   const A=posAt(0),B=posAt(1),key=[A.lat,A.lng,B.lat,B.lng,W,H].join();if(GEO.key===key)return;
   const dist=gcDist(A,B);let span=dist;for(let i=1;i<16;i++){const q=posAt(i/16);span=Math.max(span,gcDist(A,q),gcDist(B,q));}
   const R0=Math.min(W,H)*.32,fitBox=Math.max(120,Math.min(W,H*.57)),chord=2*Math.sin(span/ER/2),fitZ=clamp(.39*fitBox/Math.max(chord*R0,1e-9),1,60);
   const hx=Math.min(6000,W/2*ER/(R0*fitZ)*1.12);
   GEO={key,A,B,dist,span,hx,D0:clamp(hx*.75,60,900),spanH:clamp(Math.round(dist/32.8),2,18)};
  }
  const chaseD=()=>GEO.D0*CH.k;
  /* มุมตามหลัง: กล้องต่ำอยู่ข้างหลังจดหมาย มองไปตามทางข้างหน้า จดหมายอยู่ราว 62% ของจอ ขอบโลกโค้งอยู่ราว 22% จากบน (study chaseCam, LANDG=0) */
  const routeHdg=prog=>{let p0=posAt(prog),p1=posAt(Math.min(1,prog+.07));if(prog>.93){p1=p0;p0=posAt(prog-.07);}return gcDist(p0,p1)>.5?bearing(p0,p1):bearing(GEO.A,GEO.B);};
  /* where the horizon stands, in H above the middle, by zoom */
  const zoomEase=()=>{const zr=CH.k<1?-(1-CH.k)/.5:(CH.k-1)/1.2,za=Math.min(1,Math.abs(zr));return Math.sign(zr)*za*za*(3-2*za);},limbOf=zz=>.20+(zz<0?.12:.14)*zz;
  /* no larger than the room between the horizon and the text (a phone on its side, a letter zoomed in) */
  const paperPx=()=>{const ps=1.28*clamp(W*.19,60,96)*Math.pow(1/CH.k,.6);return CH.sb===null?ps:Math.min(ps,Math.max(24,(CH.sb-H*(.5-limbOf(zoomEase())))/(REACH+SWAY+HALF)));};
  /* text under the letter: REACH = the paper itself in any pose, SWAY = its ordinary way down (sheet widths); rarer, larger sway is squeezed into the same room */
  const REACH=.7,SWAY=.8,HALF=.62;
  /* CH.sb: the eased safeBottom; null = no text, or so low that it changes nothing */
  function safeEase(safe,dt){
   const off=H*1.3;safe=Number.isFinite(safe)?Math.min(safe,off):off;
   if(CH.sb===null){if(safe===off)return;CH.sb=off;}
   if(dt<0)CH.sb=safe;else CH.sb+=(safe-CH.sb)*(1-Math.exp(-dt*3.2));
   if(CH.sb>H*1.28)CH.sb=null;
  }
  function chaseCam(prog,dt){
   const lp=posAt(prog),L=toXYZ(lp.lat,lp.lng);
   const hb=routeHdg(prog)+CH.yaw*DEG;
   if(CH.hdgS===null||dt<0)CH.hdgS=hb;else{const d=((hb-CH.hdgS+540)%360)-180;CH.hdgS=(CH.hdgS+d*(1-Math.exp(-dt*1.4))+360)%360;}
   const hdg=CH.hdgS,Dk=chaseD(),D=Dk/ER,F=H*.5/Math.tan(28*RAD);
   const zz=zoomEase(),limbF=limbOf(zz),letF0=Math.max(.03,.14-(zz<0?.08:.06)*zz);
   /* text under the letter: raise its spot, never past the horizon; the limb stays where it is */
   let letF=letF0;if(CH.sb!==null){const ps=paperPx();letF=Math.min(letF0,Math.max((CH.sb-(REACH+SWAY)*ps)/H-.5,HALF*ps/H-limbF));}
   const gap=Math.atan(limbF*H/F)+Math.atan(letF*H/F);let al=.6;
   for(let i=0;i<10;i++){const a=D*Math.sin(al);al=Math.acos(1/(1+a))+gap;}
   al=Math.min(al,1.25);const a=D*Math.sin(al),b=D*Math.cos(al);
   const h=nrm(add(scl(eastV(lp.lat,lp.lng),Math.sin(hdg*RAD)),scl(northV(lp.lat,lp.lng),Math.cos(hdg*RAD))));
   const E=sub(scl(L,1+a),scl(h,b)),Ue=nrm(E),hc=nrm(sub(h,scl(Ue,dot3(h,Ue))));
   const toL=nrm(sub(L,E)),thL=Math.asin(clamp(-dot3(toL,Ue),-1,1)),th=thL-Math.atan(letF*H/F);
   const fwd=nrm(sub(scl(hc,Math.cos(th)),scl(Ue,Math.sin(th)))),right=nrm(cross(fwd,Ue)),upv=cross(right,fwd),back=scl(fwd,-1);
   const rows=[right,upv,back],EE=dot3(E,E),hor=Math.sqrt(EE-1);
   const aKm=a*ER;
   Object.assign(CH,{ok:true,E,rows,F,hor,hdg,L,right,fwd,aKm,bKm:b*ER,up:upv,limbY:H*.5-F*Math.tan(th-Math.acos(1/Math.sqrt(EE))),
    gl:new Float32Array([rows[0][0],rows[1][0],rows[2][0],rows[0][1],rows[1][1],rows[2][1],rows[0][2],rows[1][2],rows[2][2]])});
  }

  /* ---------- clouds: placed once per letter and sky along the whole route, layered by DriftChaseModel.CLOUD_LAYERS ----------
     Positions/sizes/shapes follow the study's buildClouds; counts come from scene.sky (AI-chosen scale: cumulus x2.5, overcast x10 sheets). */
  let BANK=[];
  function buildBank(sky,seed){
   BANK=[];const R=lcg(seed^0x51ed27),c=sky.code,clear=c<=1,dk=c===3||sky.rain||sky.flash,p1=R()*6.28,p2=R()*6.28,p3=R()*6.28;
   const mass=b=>{const a=b*RAD;return clamp(.5+.34*Math.sin(a*5+p1)+.26*Math.sin(a*9+p2)+.16*Math.sin(a*17+p3),0,1);};
   const row=(n,s0,s1,fr,thr,dens,lay)=>{for(let i=0;i<n;i++){const brg=(i+.15+.7*R())/n*360,m=mass(brg+lay*23);if(m<thr)continue;
     const k=dk?.55+.45*m:(m-thr)/(1-thr),flat=dk&&R()<.45,s=(s0+(s1-s0)*k)*(.8+.4*R());
     BANK.push({brg,fr,s,hz:clamp((fr-.78)*2.6,.05,.5),seed:R()*50,type:flat?1:0,ax:flat?2.4+R():1.05+.4*R(),ay:flat?.5+.12*R():(.8+.35*k)*(.9+.2*R()),dens:1,shade:dk?(sky.rain||sky.flash?.7:.42)+.25*R():.02+.1*R(),
      bank:1,we:0,wn:0,mm:0,storm:0,p:null,r:0,alt:0,base:0});}};
   if(clear){row(40,.014,.03,.93,.72,.8,0);return;}
   if(dk){row(66,.06,.115,.95,0,.95,0);row(60,.032,.065,.87,.2,.95,1);}
   else{row(60,.04,.125,.95,.30,.93,0);row(70,.02,.055,.88,.40,.95,1);row(60,.01,.022,.8,.6,.95,2);}
  }
  function buildClouds(f,sky,seed){
   freeBake();CLOUDS=[];FL.c=null;
   const R=lcg(seed^Math.imul(sky.code+1,131)),MOBILE=Math.min(W,H)<700,LY=Model.CLOUD_LAYERS;
   const D=GEO.D0,A=GEO.A,Bp=GEO.B,brg=bearing(A,Bp),dist=Math.max(1,GEO.dist),clear=sky.code<=1,pre=fin(f.rainMM,rainOf(sky)),wet=sky.rain||sky.flash;
   const aheadU=1+3.2*D/dist,behindU=-.6*D/dist;
   const at=u=>u<0?destPoint(A.lat,A.lng,brg+180,-u*dist):u>1?destPoint(Bp.lat,Bp.lng,brg,(u-1)*dist):posAt(u);
   const base=ly=>D*(ly.base[0]+(ly.base[1]-ly.base[0])*R());
   const wAt=p=>{let w=null;try{w=f.wind(p.lat,p.lng);}catch(e){w=null;}return {e:fin(w&&w.e,0),n:fin(w&&w.n,0)};};
   /* เมฆยักษ์ตั้งตระหง่านที่ขอบฟ้าเหมือนภูเขา, only when the sky holds a storm: a ring at fixed compass bearings, so far away that the journey does not
      shift them. Spacing: under 27 degrees between neighbours, so a phone's view always holds one. s = size on screen per focal length. */
   const NG=sky.giants>0?13+2*sky.giants:0,turn=R()*360,GV=[1,2,3,4,5];
   for(let i=4;i>0;i--){const j=Math.floor(R()*(i+1));[GV[i],GV[j]]=[GV[j],GV[i]];}
   for(let g=0;g<NG;g++){const gv=GV[g%5],gd=GDIM[gv],ax=(gd[0]+(gd[1]-gd[0])*R())*.95,ay=gd[2]+(gd[3]-gd[2])*R(),body=(sky.flash?.175:.13)+.05*R();
    CLOUDS.push({i:CLOUDS.length,brg:turn+(g+.02*R())/NG*360,s:body*2*Math.tan(28*RAD)/(gd[4]*ay),seed:R()*50,type:4,ax,ay,lay:1,giant:1,gv,dens:.92,shade:pre>=2.5?.65+.25*R():pre>=.15?.35+.2*R():.12+.12*R(),
     storm:sky.flash?1:0,mm:wet?pre:0});}
   const place=(type,ly)=>{const u=behindU+(aheadU-behindU)*R(),off=(R()*2-1)*1.3*D*(.6+.4*Math.max(0,u));
    let p=at(u);p=destPoint(p.lat,p.lng,brg+(off>0?90:-90),Math.abs(off));
    const dm=CDIM[type],w=wAt(p),r=D*1.7*dm[0]*Math.pow(dm[1]/dm[0],R())*(clear&&type!==3?.85:1),ax=dm[2]+(dm[3]-dm[2])*R(),ay=dm[4]+(dm[5]-dm[4])*R();
    const b=base(ly),alt=type===3?b+r*ay*.55:b+r*ay*.55+D*.03*R();
    CLOUDS.push({i:CLOUDS.length,p,r,seed:R()*50,type,ax,ay,lay:type===3?2:0,dens:type===3?.6:clear?.45+.2*R():.72+.26*R(),
     shade:pre>=2.5?.6+.3*R():pre>=.15?.25+.25*R():.03+.1*R(),alt,base:alt-r*ay*.55,storm:0,mm:type===3||!wet?0:pre,we:w.e,wn:w.n});};
   /* low layer: the study's pick() by rain, kept to CLOUD_LAYERS.low.types */
   const pick=()=>{const x=R();if(pre>=2.5)return x<.45?0:x<.8?1:2;if(pre>=.15)return x<.42?1:x<.8?0:2;return clear?(x<.65?2:0):(x<.5?2:x<.8?0:1);};
   const cap=MOBILE?30:46,cu=sky.cumulus||[0,0];
   /* sky.cumulus is a count range (DriftChaseModel); clear sky (code 0-1) holds only those 0-2 small clouds, no sheets/mid/high */
   let nLow=Math.round(cu[0]+(cu[1]-cu[0])*R()),nSheet=clear?0:Math.round((sky.overcast||0)*10),nMid=!clear&&sky.code>=2?2+Math.floor(3*R()):0,nHigh=clear?0:2+Math.floor(3*R());
   const room=cap-nHigh,want=nLow+nSheet+nMid;if(want>room){const k=room/want;nLow=Math.floor(nLow*k);nSheet=Math.floor(nSheet*k);nMid=Math.floor(nMid*k);}
   for(let i=0;i<nLow;i++){const t=pick();place(LY.low.types.includes(t)?t:LY.low.types[0],LY.low);}
   for(let i=0;i<nSheet;i++)place(1,LY.low);
   for(let i=0;i<nMid;i++)place(LY.mid.types[0],LY.mid);
   for(let i=0;i<nHigh;i++)place(LY.high.types[0],LY.high);
  }

  /* A giant this frame: on the horizon at its bearing from the ground under the camera, the flat foot (.42 ay under its centre) a hair below the line.
     Radius grows with depth, so it keeps its size on screen (no new bake). null = off screen. */
  function giantAt(c){
   const EL=len(CH.E),dip=Math.acos(1/EL),a=(c.brg-CH.hdg)*RAD,U=scl(CH.E,1/EL),hf=nrm(sub(CH.fwd,scl(U,dot3(CH.fwd,U))));
   const h=add(scl(hf,Math.cos(a)),scl(CH.right,Math.sin(a))),P=scl(sub(scl(h,Math.cos(dip)),scl(U,Math.sin(dip))),CH.hor),d=dot3(P,CH.fwd);
   if(Math.cos(a)<=0||d<=0||Math.abs(dot3(P,CH.right)/d)*CH.F>W/2+(c.ax*1.18+.2)*c.s*CH.F)return null;
   c.r=c.s*d*ER;const v=add(add(CH.E,P),scl(CH.up,(.42*c.ay*c.s-.008*H/CH.F)*d));return {v,c,d:CH.hor};
  }

  /* ฟ้าแลบ: study flash pulses and bolts (seeded per renderer instead of Math.random) */
  function pulseI(q,now){const t=now-q.t0;let I=0;for(const [tk,A] of q.pul)if(t>=tk)I=Math.max(I,A*Math.exp(-(t-tk)/.075));return Math.min(1,I);}
  const flashI=now=>FL.c?pulseI(FL,now):0;
  function makeBolt(){const Rr=rnd,lines=[];
   const zig=(a,b,dep,amp)=>{const pts=[a];const rec=(p,q,d,am)=>{if(!d){pts.push(q);return;}const m=[(p[0]+q[0])/2+(Rr()-.5)*am,(p[1]+q[1])/2+(Rr()-.5)*am*.25];rec(p,m,d-1,am*.55);rec(m,q,d-1,am*.55);};rec(a,b,dep,amp);return pts;};
   const main=zig([0,0],[(Rr()-.5)*.3,1],4,.3);lines.push({pts:main,w:1});
   const nb=1+(Rr()<.6?1:0);for(let k=0;k<nb;k++){const i=3+Math.floor(Rr()*7),s0=main[i],sd=Rr()<.5?-1:1;
    lines.push({pts:zig(s0,[s0[0]+sd*(.1+.14*Rr()),s0[1]+.18+.2*Rr()],3,.12),w:.55});}
   return lines;}

  /* The study's auto-scaling. Each climb that has to be taken back doubles the wait before the next, or a borderline phone would swing for ever.
     When every step down has bought nothing, the limit is not our drawing (a 30 fps low-power mode): give the picture back and leave it, until things get much slower. */
  const PERF={rs:2,ql:1,acc:0,n:0,good:0,hold:2,need:5,up:false,from:0,cap30:0};
  function perfTick(raw,cap){
   if(raw>.25)return;PERF.acc+=raw;PERF.n++;if(PERF.acc<1)return;
   const avg=PERF.acc/PERF.n,lo=Math.min(1.25,cap);PERF.acc=PERF.n=0;if(PERF.hold>0){PERF.hold--;return;}
   PERF.rs=Math.min(PERF.rs,cap);
   if(avg>1/45){PERF.good=0;if(PERF.cap30&&avg<PERF.cap30*1.25)return;PERF.cap30=0;if(PERF.up){PERF.need=Math.min(80,PERF.need*2);PERF.up=false;}
    if(PERF.rs>=cap-.01&&PERF.ql>=1)PERF.from=avg;
    if(PERF.rs>lo+.01)PERF.rs=Math.max(lo,PERF.rs-.25);else if(PERF.ql>.61)PERF.ql=Math.max(.6,PERF.ql-.2);
    else if(PERF.from&&avg>PERF.from*.92){PERF.cap30=avg;PERF.from=0;PERF.rs=cap;PERF.ql=1;}else return;PERF.hold=1;}
   else if(avg<1/56){if(++PERF.good<PERF.need)return;PERF.good=0;
    if(PERF.ql<1)PERF.ql=Math.min(1,PERF.ql+.2);else if(PERF.rs<cap-.01)PERF.rs=Math.min(cap,PERF.rs+.25);else return;PERF.up=true;PERF.hold=1;}
   else PERF.good=0;}
  function draw(f){
   if(R.lost||disposed)return false;
   if(gl.isContextLost&&gl.isContextLost()===true){R.lost=true;return false;}
   if(!f||!f.route||typeof f.route.posAt!=='function'||!f.scene)return false;
   W=Math.max(1,fin(f.W,1));H=Math.max(1,fin(f.H,1));DPR=Math.min(Math.max(fin(f.dpr,1),.5),2);dark=!!f.dark;REDUCED=!!f.reduced;
   {const t=fin(f.now,0);if(f.adapt){if(lastNow!=null)perfTick((t-lastNow)/1000,DPR);DPR=Math.min(DPR,PERF.rs);}}
   const bw=Math.round(W*DPR),bh=Math.round(H*DPR);if(cv.width!==bw)cv.width=bw;if(cv.height!==bh)cv.height=bh;gl.viewport(0,0,bw,bh);
   const rp=f.route.posAt;posAt=p=>{const q=rp(clamp(p,0,1))||{};return {lat:fin(+q.lat,0),lng:fin(+q.lng,0)};};
   const nowMs=fin(f.now,0),raw=lastNow==null?1/60:clamp((nowMs-lastNow)/1000,0,1);lastNow=nowMs;
   dtS+=(Math.min(.1,raw)-dtS)*.3;const dt=Math.min(.05,dtS);T+=REDUCED?dt*.25:dt;frameN++;
   const sc=f.scene,sky0=sc.sky||Model.horizonSky(undefined),snowN=snowOf(sky0.code),sky=snowN?{...sky0,cumulus:[6,10],overcast:.85}:sky0,prog=clamp(fin(sc.prog,0),0,1),wetN=clamp(fin(sc.wet,0),0,1),storm=!!sc.storm;
   geo(f);
   /* the letter: clouds, paper motion and ink bleed belong to one letter (seed) */
   const seed=seedOf(f.seed!=null?f.seed:[GEO.A.lat,GEO.A.lng,GEO.B.lat,GEO.B.lng].map(x=>x.toFixed(3)).join());
   if(letKey!==seed){letKey=seed;flight=Paper.createFlight(seed);cloth.reset();INKB=0;LOD=DRY=FGK=CIR=CIA=LFT=UPK=INC=0;DECK=[];DRP.length=0;SNK=SNC=SNP=STK=0;rnd=lcg(seed^0x9e3779b9);CH.hdgS=null;}
   /* clouds belong to the letter and its sky: a resize or URL-bar collapse keeps them (and their bakes); only a >25% change of D0 (orientation) rebuilds. rainMM is read at build time only. */
   const ck=seed+'|'+sky.code;
   if(cloudKey!==ck||Math.abs(GEO.D0/cloudD-1)>.25){cloudKey=ck;cloudD=GEO.D0;buildClouds(f,sky,seed);buildBank(sky,seed);}
   if(f.coast!==coastRef){coastRef=f.coast;const polys=[];for(const l of Array.isArray(f.coast)?f.coast:[]){const q=[];for(const p of l||[])if(p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng))q.push([p.lat,p.lng]);if(q.length>1)polys.push(q);}
    gl.bindBuffer(gl.ARRAY_BUFFER,coast.buf);const data=segsOf(polys,2);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);coast.count=data.length/14;}
   const S=skin(dark),arrived=false;
   const lp=posAt(prog),lw=toXYZ(lp.lat,lp.lng);
   const windAt=(lat,lng)=>{let w=null;try{w=f.wind(lat,lng);}catch(e){w=null;}const e=fin(w&&w.e,0),n=fin(w&&w.n,0);return {e,n,g:fin(w&&w.g,Math.hypot(e,n))};};
   CH.kT=clamp(fin(f.k,1),.5,2.2);{const d=CH.kT-CH.k;if(Math.abs(d)>.0015)CH.k+=d*(1-Math.exp(-dt*3.2));else CH.k=CH.kT;}
   CH.yaw=clamp(fin(f.yaw,0),-1.3,1.3);
   {const d=frameN===1||CH.hdgS===null?-1:dt;safeEase(f.safeBottom,d);chaseCam(prog,d);}
   /* แสงตามเวลาจริงของจุดที่จดหมายอยู่ */
   const sunMsNow=fin(f.sunMs,nowMs),sunW=sunWorld(sunMsNow),GMS=gmstDeg(sunMsNow),MP=moonPos(sunMsNow),moonW=toXYZ(MP.dec,MP.ra-GMS),mL=MP.k*smooth(-.03,.25,dot3(moonW,lw));
   const sE=dot3(sunW,lw),gold=Math.exp(-Math.pow((sE-.045)/.085,2)),nightK=1-smooth(-.16,-.015,sE);
   const CX=W/2,CY=H*.5,Rg=Math.min(W,H)*.32;
   const rvl=clamp(GEO.dist*.22,120,2400),rIn=Math.min(rvl*1.45,GEO.hx*.55)/ER,holeIn=Math.cos(rIn),holeOut=Math.cos(rIn*2.5);
   const proj=v=>{const q=mul(CH.rows,sub(v,CH.E)),d=-q[2],vis=dot3(v,CH.E)>dot3(v,v)-.0005&&d>1e-4;return {x:CX+q[0]*CH.F/d,y:CY-q[1]*CH.F/d,z:vis?1:-1,d};};
   /* rain and bolt under a cloud: from its foot to the ground. A giant's foot is the horizon, so they show inside the lower body */
   const under=(it,hi,off)=>{const c=it.c;if(c.giant){const q=proj(add(it.v,off)),h=c.ay*c.s*CH.F;q.z=1;return [q,{...q,y:q.y+.42*h}];}
    const k=1+c.alt/ER,vb=add(scl(it.v,(1+(c.alt-hi*c.ay*c.r)/ER)/k),off);return [proj(vb),proj(nrm(vb))];};
   const pre=fin(f.rainMM,rainOf(sky));

   /* solid paper first: the surface pass is see-through and the globe's last frame is still on the canvas underneath */
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clearColor(...skin(dark).paper,1);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   let ns=0;const pushS=(x,y,r,kind,c,a)=>{if(ns>=2600||!(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(r)&&Number.isFinite(a)))return;const o=ns*8;sprData[o]=x;sprData[o+1]=y;sprData[o+2]=r;sprData[o+3]=kind;sprData[o+4]=c[0];sprData[o+5]=c[1];sprData[o+6]=c[2];sprData[o+7]=a;ns++;};

   /* สีแสงเวลานี้ และฟ้าแลบ */
   /* overcast (code 3) dims the light too: spec §6 */
   WXK+=((Math.max(sky.code>=95?.95*(1-smooth(.5,.85,LFT)):sky.code>=61?.42:sky.code>=45?.2:0,(sky.overcast||0)*.3)*(arrived?0:1))-WXK)*(1-Math.exp(-dt*1.5));
   const ez=(v,to,r)=>v+(to-v)*(1-Math.exp(-dt*r)),tr=sc.tr||{};LOD=ez(LOD,fin(tr.load,0),2.5);DRY=ez(DRY,tr.drying?1:0,3);FGK=ez(FGK,fin(tr.fog,0),1.6);CIR=ez(CIR,fin(tr.circle,0),1.4);LFT=ez(LFT,fin(tr.lift,0),3);UPK=ez(UPK,fin(tr.up,0),3);INC=smooth(.16,.42,LFT)*(1-smooth(.62,.9,LFT));CIA+=dt*(REDUCED?.12:.62)*CIR;SNK=ez(SNK,snowN,1.3);SNC=ez(SNC,snowN,.7);SNP=ez(SNP,snowN*.9,snowN?.35:.12);STK=ez(STK,sky.flash?1-smooth(.5,.85,LFT):0,LFT>.02?3:1.3);
   const elD=Math.asin(clamp(sE,-1,1))*DEG,PL=palAt(elD,dark,WXK),glim=1-WXK*.6;
   {const dk=smooth(5,26,elD)*(1-WXK*.75);PL.zen=mixv(PL.zen,dark?[.13,.24,.42]:[.60,.74,.87],dk*.9);PL.hor=mixv(PL.hor,dark?[.33,.41,.52]:[.93,.95,.95],dk);PL.wa=Math.min(1,PL.wa+(dark?.18:.28)*dk+.12*gold*glim);
    const st=WXK*(1-nightK);PL.zen=mixv(PL.zen,dark?[.10,.12,.16]:[.40,.46,.53],st*.95);PL.hor=mixv(PL.hor,dark?[.20,.23,.27]:[.68,.70,.70],st*.95);PL.wa=Math.min(1,PL.wa+.45*st);
    S.atmo=mixv(S.atmo,PL.hor,st);S.paper=mixv(S.paper,PL.hor,st*.8);
    S.atmo=mixv(S.atmo,dark?[.42,.5,.6]:[.93,.94,.92],dk);S.paper=mixv(S.paper,PL.hor,dk*.7);}
   {const dn=1-nightK*.8,a=STK*dn,b=SNK*dn;   /* storm: dark above, a pale strip left along the horizon. Snow: sky and ground close to one another */
    PL.zen=mixv(mixv(PL.zen,dark?[.06,.07,.10]:[.25,.30,.38],a*.92),dark?[.20,.22,.26]:[.79,.83,.87],b*.95);
    PL.hor=mixv(mixv(PL.hor,dark?[.25,.28,.32]:[.77,.79,.77],a*.7),dark?[.30,.33,.37]:[.93,.945,.955],b*.95);PL.wa=Math.min(1,PL.wa+.3*(a+b));
    S.paper=mixv(S.paper,PL.hor,Math.max(a,b)*.9);S.atmo=mixv(S.atmo,PL.hor,Math.max(a,b)*.8);}
   {const dn=1-nightK*.8,b=smooth(.6,.95,LFT)*dn,g=INC;
    PL.zen=mixv(mixv(PL.zen,dark?[.07,.14,.30]:[.42,.60,.80],b*.9),dark?[.17,.19,.24]:[.58,.62,.68],g*.95);PL.hor=mixv(mixv(PL.hor,dark?[.40,.45,.55]:[.97,.93,.86],b*.85),dark?[.20,.22,.27]:[.66,.70,.75],g*.95);
    PL.wa=Math.min(1,PL.wa+.5*b+g);if(FGK>.01){const f=FGK*dn,pf=dark?[.31,.34,.39]:[.90,.915,.92];PL.hor=mixv(PL.hor,pf,f*.95);PL.zen=mixv(PL.zen,mixv(pf,PL.zen,.4),f*.8);PL.wa=Math.min(1,PL.wa+.6*f);}}
   const nowS=nowMs/1000;
   if(FL.c&&nowS-FL.t0>FL.pul[FL.pul.length-1][0]+.6)FL.c=null;
   if(FL.c&&nowS<FL.t0)FL.c=null;
   if(!FL.c&&nowS>=FL.next&&sky.flash){const cand=CLOUDS.filter(c=>c.storm&&c.vis);
    if(cand.length){const c=cand[Math.floor(rnd()*cand.length)];FL.c=c;FL.t0=nowS;FL.seq++;
     FL.pul=REDUCED?[[0,.5]]:[[0,1],[.12+.09*rnd(),.45+.35*rnd()]];
     FL.bolt=rnd()<.65?makeBolt():null;FL.bx=(rnd()-.5)*.6;FL.next=nowS+1.6+(-Math.log(1-rnd()))*2.6;}
    else FL.next=nowS+.4;}
   if(FL.next>nowS+30)FL.next=nowS;
   {const on=LFT>.6&&sky.flash;if(!on||nowS<DL.t0||nowS-DL.t0>1)DL.p=null;if(!on)DL.next=nowS+.4;if(DL.next>nowS+30)DL.next=nowS;
    if(on&&!DL.p&&nowS>=DL.next){const Gk=Math.max(40,GEO.D0),u=rnd()<.75?-.60+.42*rnd():.05+.7*rnd(),v=(rnd()*2-1)*(.06+.17*(u+1)),h=CH.hdg*RAD;
     DL.x=(Math.sin(h)*u+Math.cos(h)*v)*CH.k;DL.y=(Math.cos(h)*u-Math.sin(h)*v)*CH.k;DL.r=(.17+.07*rnd())*(.55+.9*(u+.6))*CH.k;DL.t0=nowS;DL.next=nowS+1.5-Math.log(1-rnd())*1.8;
     DL.pul=REDUCED?[[0,.5]]:[[0,1],[.13+.09*rnd(),.5+.35*rnd()]];
     DL.p=(x,y)=>toXYZ(lp.lat+y*Gk/111,lp.lng+x*Gk/111/Math.max(.2,Math.cos(lp.lat*RAD)));
     DL.at=DL.p(DL.x,DL.y);
     /* a crawler: branches run out under the skin of the cloud, coming and going */
     DL.vein=[];const st=DL.r*.085,go=(x,y,a,n,w)=>{for(let i=0;i<n;i++){a+=(rnd()-.5)*.7;const b=a+(rnd()-.5)*1.7;const x1=x+Math.cos(b)*st*(.6+.8*rnd()),y1=y+Math.sin(b)*st*(.6+.8*rnd());DL.vein.push([x,y,x1,y1,w*(1-.75*i/n)*(rnd()<.2?.2:1)]);x=x1;y=y1;if(w>.7&&i>2&&rnd()<.15)go(x,y,a+(rnd()<.5?-.9:.9),5+Math.floor(rnd()*5),w*.55);}};
     const a0=rnd()*6.28,nb=4+Math.floor(rnd()*2);for(let i=0;i<nb;i++)go(DL.x,DL.y,a0+i*6.28/nb+(rnd()-.5)*.6,10+Math.floor(rnd()*8),1);}}
   const DLI=DL.p?pulseI(DL,nowS)*smooth(.6,.85,LFT):0;
   const FLI=flashI(nowS),flashSky=FL.c&&FL.c.vis?FLI*(dark?.6:.55):0;
   /* เงาเมฆบนพื้น: เลือก 12 ก้อนที่ใกล้จดหมาย ทอดไปฝั่งตรงข้ามดวงอาทิตย์ */
   const hrs=prog*GEO.spanH;
   let nSh=0;const shU=new Float32Array(48),sXv=nrm(sub(sunW,scl(lw,sE))),sYv=nrm(cross(lw,sXv)),sinL=Math.max(sE,.02);
   const shK=!arrived?smooth(.03,.14,sE)*(1-WXK*.85):0;
   if(shK>.01&&CLOUDS.length){const cand=[];
    for(const c of CLOUDS){if(c.type===3||c.giant)continue;const sp=Math.hypot(c.we,c.wn),km=sp*hrs*.22,p=km>.05?destPoint(c.p.lat,c.p.lng,Math.atan2(c.we,c.wn)*DEG,km):c.p;
     const g=toXYZ(p.lat,p.lng),ang=Math.acos(clamp(dot3(g,lw),-1,1));if(ang>CH.hor*1.1)continue;
     const off=Math.min(c.base/ER/Math.tan(Math.asin(sinL)),.03),sv=nrm(sub(g,scl(sXv,off)));cand.push({sv,w:Math.min(c.r/ER*c.ax*.7,.0045),ang});}
    cand.sort((x,y)=>x.ang-y.ang);for(const q of cand){if(nSh>=Math.round(12*PERF.ql))break;shU.set([q.sv[0],q.sv[1],q.sv[2],q.w],nSh*4);nSh++;}}
   /* ผิวโลก + ท้องฟ้า */
   gl.useProgram(SURF.p);const u=SURF.u;
   gl.uniform4f(u.uBox,0,0,W,H);gl.uniform2f(u.uRes,W,H);gl.uniform1f(u.uDpr,DPR);
   gl.uniform3f(u.uC,CX,CY,Rg);gl.uniform3fv(u.uSun,sunW);gl.uniform3fv(u.uLet,lw);gl.uniform3fv(u.uPaper,S.paper);gl.uniform3fv(u.uNight,S.night);gl.uniform3fv(u.uAtmo,S.atmo);
   gl.uniform1f(u.uDark,dark?1:0);gl.uniform1f(u.uFog,S.fog);gl.uniform1f(u.uHoleIn,holeIn);gl.uniform1f(u.uHoleOut,holeOut);gl.uniform1f(u.uT,T);gl.uniform1f(u.uNightA,S.nightA);gl.uniform1f(u.uRimA,S.rimA);
   gl.uniform1f(u.uPersp,1);gl.uniform1f(u.uLetVis,1);gl.uniform1f(u.uHazeA,(dark?.42:.62)*(.75+.4*clamp((CH.k-.5)/1.7,0,1)));
   gl.uniform1f(u.uF,CH.F);gl.uniform3fv(u.uE,CH.E);gl.uniformMatrix3fv(u.uM,false,CH.gl);
   gl.uniform1f(u.uGold,gold*glim);gl.uniform1f(u.uFg,FGK);gl.uniform1f(u.uDk,smooth(.55,.85,LFT));gl.uniform1f(u.uInC,INC);gl.uniform4f(u.uStk,DL.x,DL.y,DLI,DL.r);gl.uniform1f(u.uNightK,nightK*(1-.3*mL));
   gl.uniform1f(u.uWash,PL.wa);gl.uniform3fv(u.uSkyZ,PL.zen);gl.uniform3fv(u.uSkyH,PL.hor);gl.uniform3fv(u.uSunCol,PL.sun);gl.uniform3fv(u.uBelt,PL.belt);
   gl.uniform1f(u.uFlash,flashSky);gl.uniform3fv(u.uFlashC,dark?[.44,.42,.66]:[.88,.86,.99]);
   gl.uniform1f(u.uShK,shK);gl.uniform1i(u.uShN,nSh);if(nSh)gl.uniform4fv(u.uSh,shU);gl.uniform3fv(u.uShX,sXv);gl.uniform3fv(u.uShY,sYv);
   gl.uniform1f(u.uShE,1+Math.min(2.2,.35/sinL));gl.uniform3fv(u.uShC,PL.sh);gl.uniform3fv(u.uInkS,dark?[.12,.13,.2]:[.36,.36,.55]);
   DRX+=dt*.035;gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,NZ);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.uNz,7);gl.uniform1f(u.uSt,STK);gl.uniform1f(u.uSn,SNC);gl.uniform1f(u.uGk,Math.max(40,GEO.D0));gl.uniform2f(u.uDr,DRX,DRX*.4);gl.uniform1f(u.uWx,WXK*(1-nightK)*(1-.55*STK-.6*SNK));{const mid=posAt(.5);gl.uniform1f(u.uGr,landMaps(f.land)?1:0);gl.uniform1i(u.uLandW,5);gl.uniform1i(u.uLandS,6);gl.uniform4f(u.uLBox,...LM.box);/* strokes hang on one point per letter, or they would jump as it flies */gl.uniform2f(u.uLL,mid.lat,mid.lng);}
   gl.bindVertexArray(surf);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
   /* ดาวจริง ความสว่างตามโชติมาตร เห็นมากขึ้นตามความมืดของฟ้าจริง และดวงจันทร์ */
   let moonScr=null;
   {const sAlt=sE,lim=sAlt>-.05?-2:sAlt>-.105?-1+2*(-.05-sAlt)/.055:sAlt>-.208?1+1.5*(-.105-sAlt)/.103:sAlt>-.309?2.5+2*(-.208-sAlt)/.101:4.5;
    const Ue=nrm(CH.E),EE=dot3(CH.E,CH.E),dip=Math.acos(Math.min(1,1/Math.sqrt(EE))),vis=d=>{const b=dot3(CH.E,d),disc=b*b-(EE-1);return !(disc>0&&-b-Math.sqrt(disc)>0);},
     scr=d=>{const q=mul(CH.rows,d);if(q[2]>-.02)return null;return [CX+q[0]/(-q[2])*CH.F,CY-q[1]/(-q[2])*CH.F];};
    if(lim>-1.5)for(let i=0;i<SKYST.length;i++){const st=SKYST[i];if(st[2]>lim+1)break;const d=toXYZ(st[1],st[0]-GMS);if(!vis(d))continue;const p=scr(d);if(!p||p[0]<-4||p[0]>W+4||p[1]<-4||p[1]>H+4)continue;
     const alt=Math.asin(clamp(dot3(d,Ue),-1,1))+dip,low=1-smooth(0,.16,alt),tw=REDUCED?1:1-low*.45*(.5+.5*Math.sin(T*(3.1+i%7*.37)+i*1.7))-.08*Math.sin(T*(1.3+i%5*.21)+i);
     const a=clamp((lim-st[2])/1.2,0,1)*smooth(-.03,.05,alt)*tw,r=.75+Math.max(0,2.6-st[2])*.32,c=SKYCOL[st[3]];
     if(a<.02)continue;pushS(p[0],p[1],r,0,c,(dark?.85:.95)*a);if(st[2]<1.2)pushS(p[0],p[1],r*3.2,2,c,.12*a);}
    if(vis(moonW)){const p=scr(moonW);if(p){const pS=scr(nrm(add(moonW,scl(sunW,.03))));let dx=1,dy=0;if(pS){dx=pS[0]-p[0];dy=pS[1]-p[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;}
     const alt=Math.asin(clamp(dot3(moonW,Ue),-1,1))+dip;moonScr={x:p[0],y:p[1],r:Math.max(5,CH.F*Math.tan(.26*RAD)*2),dx,dy,a:(.35+.65*nightK)*smooth(-.02,.06,alt)};}}}
   const flushS=()=>{if(ns){gl.useProgram(SPR.p);gl.uniform2f(SPR.u.uRes,W,H);gl.bindVertexArray(spr.vao);gl.bindBuffer(gl.ARRAY_BUFFER,spr.buf);gl.bufferData(gl.ARRAY_BUFFER,sprData.subarray(0,ns*8),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,ns);}ns=0;};
   flushS();
   if(moonScr&&moonScr.a>.02&&Number.isFinite(moonScr.x+moonScr.y)){const M=moonProg(),mu=M.u;gl.useProgram(M.p);gl.uniform2f(mu.uRes,W,H);gl.uniform2f(mu.uPos,moonScr.x,moonScr.y);gl.uniform1f(mu.uR,moonScr.r);
    gl.uniform2f(mu.uDir,moonScr.dx,-moonScr.dy);gl.uniform1f(mu.uCosI,2*MP.k-1);gl.uniform1f(mu.uA,moonScr.a);gl.uniform1f(mu.uDark,dark?1:0);
    gl.uniform3fv(mu.uLit,dark?[.86,.88,.92]:[.97,.97,.93]);gl.uniform3fv(mu.uInk,dark?[.6,.64,.72]:[.36,.4,.5]);gl.bindVertexArray(M.vao);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}

   /* เส้น: รอยแรเงาและชายฝั่ง */
   gl.useProgram(SEG.p);const s=SEG.u;
   gl.uniformMatrix3fv(s.uM,false,CH.gl);gl.uniform3f(s.uC,CX,CY,Rg);gl.uniform2f(s.uRes,W,H);gl.uniform3fv(s.uSun,sunW);gl.uniform3fv(s.uLetW,lw);
   gl.uniform1f(s.uT,T);gl.uniform1f(s.uFog,S.fog);gl.uniform1f(s.uHoleIn,holeIn);gl.uniform1f(s.uHoleOut,holeOut);
   gl.uniform1f(s.uPersp,1);gl.uniform1f(s.uF,CH.F);gl.uniform1f(s.uHor,CH.hor);gl.uniform3fv(s.uE,CH.E);gl.uniform1f(s.uCutS,0);
   const drawSeg=(o,mode,baseA,width,ca,cb,nightA,fade)=>{if(!o.count)return;gl.uniform1i(s.uMode,mode);gl.uniform1f(s.uBaseA,baseA);gl.uniform1f(s.uWidth,width);gl.uniform3fv(s.uColA,ca);gl.uniform3fv(s.uColB,cb||ca);gl.uniform1f(s.uNightA,nightA||0);gl.uniform1f(s.uFade,fade||1);
    gl.bindVertexArray(o.vao);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,o.count);};
   const zw=1.15;
   drawSeg(hatch,1,.112*1.5,.57*zw,S.hatchDay);
   drawSeg(hatch,2,.027*1.5,.45*zw,S.hatchNight);
   const GV=(1-INC)*(1-smooth(.55,.85,LFT))*(1-.8*FGK);if(GV>.01)drawSeg(coast,0,S.coastA*GV,.62*zw,S.dayInk,S.nightCoast,S.coastNight*GV);
   /* ไฟเมือง: ติดเมื่อพื้นตรงนั้นมืดแล้ว ใกล้กล้องใหญ่ ไกลเล็ก */
   {const lc=dark?[1,.8,.5]:[1,.84,.56],lg=dark?[.95,.66,.32]:[.98,.72,.38];
    for(const L of LIGHTS){const d=dot3(L.v,sunW);if(d>.02)continue;const nk=(1-smooth(-.12,.01,d))*GV;
     const p=proj(L.v);if(p.z<=0||p.x<-10||p.x>W+10||p.y<-10||p.y>H+10)continue;
     const sz=clamp(CH.F*6/(Math.max(p.d,1e-5)*ER),.5,3.2);
     const tw=REDUCED?1:.88+.12*Math.sin(T*1.7+L.ph);
     pushS(p.x,p.y,sz*3.2,2,lg,.16*nk*L.b*tw);pushS(p.x,p.y,Math.max(.55,sz*.55),0,lc,.85*nk*L.b*tw);}
    flushS();}

   /* ท่าทางของกระดาษ: DriftPaperCloth flight (APW 2005) fed with the real wind at the letter, as the study's PO block */
   const pl=proj(lw),psC=paperPx();
   const PO=(()=>{const ps=psC,w0=windAt(lp.lat,lp.lng),sp0=Math.hypot(w0.e,w0.n);
    const wn=clamp(sp0/15,0,1),gr=clamp((w0.g-sp0)/Math.max(10,sp0),0,2)/2;
    const cl=Math.cos(lp.lat*RAD)||1,pw=proj(toXYZ(lp.lat+.05*w0.n/(sp0||1),lp.lng+.05*w0.e/(sp0||1)/cl));let sx=pw.x-pl.x,sy=pw.y-pl.y;const sl=Math.hypot(sx,sy)||1;sx=fin(sx/sl,0);sy=fin(sy/sl,0);const ws=sp0>.5?clamp(sp0/6,0,1):0;
    const fl=flight.step(dt,{wind:[sx*ws,0],gust:gr*(1-.6*LOD)*(1-.7*CIR)+.4*UPK,wet:Math.max(wetN*(1-DRY),LOD),storm:storm&&CIR<.05&&LFT<.5,reduced:REDUCED});
    cloth.step(dt,{wind:[clamp(.35*wn+1.2*fl.vrel,0,1),0,0],gust:gr*(1-.6*LOD)+.4*UPK,wet:Math.max(wetN*(1-DRY),LOD),reduced:REDUCED});
    let dx=fin(fl.dx*ps,0),dy=fin(fl.dy*ps,0);
    /* ไม่ให้หลุดจอ: ขอบนุ่มที่ราว 42% ของครึ่งจอด้านข้าง และ 20% ด้านตั้ง */
    const sxm=W*.42,sym=H*.2;dx=sxm*Math.tanh(dx/sxm);dy=sym*Math.tanh(dy/sym);
    dy+=wetN*ps*.25*(1-DRY);dx*=(1-.55*LOD)*(1-.75*CIR);dy=dy*(1-.6*LOD)*(1-.75*CIR)*(1-.5*LFT)+ps*(1.05*LOD*(1-LFT)+.10*Math.sin(T*.8)*LOD)-ps*(.75*UPK+.35*smooth(.6,.95,LFT));
    if(CIR>.005){dx+=CIR*Math.cos(CIA)*Math.min(W*.27,ps*1.5);dy+=CIR*(Math.sin(CIA)*ps*.42-ps*.95);}
    if(CH.sb!==null){const m=Math.max(4,CH.sb-REACH*ps-pl.y),mu=Math.max(4,pl.y-CH.limbY-2);dy=dy>0?m*Math.tanh(dy/m):mu*Math.tanh(dy/mu);}
    const cs=1+CIR*.16*Math.sin(CIA);return {dx,dy,roll:(()=>{const k=smooth(0,.4,Math.max(CIR,LFT)),a=fin(fl.roll,0)*(1-.5*LOD);if(k<.004)return a;const w=a-2*Math.PI*Math.round(a/(2*Math.PI));return w+k*(.36*Math.sin(w)-w);})()-CIR*.42*Math.sin(CIA),pitch:fin(fl.pitch,.08)+.30*LOD,yaw:fin(fl.yaw,0)*(1-CIR)+CIR*.35*Math.cos(CIA),flat:0,ps:ps*cs,shOff:4+ps*(.8-.5*LOD),shA:.08*(1+1.2*LOD)*(1-LFT)*(1-.8*FGK),w0,sp0};})();
   /* สีและทิศแสงของเมฆตามดวงอาทิตย์ */
   const sunC=mul(CH.rows,sunW);let ldx=sunC[0],ldy=sunC[1];const ll=Math.hypot(ldx,ldy);
   const LD=nrm([-.5*(1-Math.min(1,ll*1.6))+ldx/(ll||1)*Math.min(1,ll*1.6),.85*(1-Math.min(1,ll*1.6))+ldy/(ll||1)*Math.min(1,ll*1.6),0]);
   const backL=gold*clamp(-sunC[2]*1.4,0,1)*clamp(1-Math.abs(ldy)*1.5,0,1),nk2=nightK*(1-.35*mL);
   const AB=smooth(.55,.85,LFT);   /* above the storm at night: the tops take the moon, their feet sink into the cloud below */
   const CINK=mixv(dark?[200/255,208/255,222/255]:[84/255,90/255,104/255],dark?[200/255,208/255,222/255]:mixv([214/255,222/255,238/255],[.30,.34,.52],AB),nk2*.85);
   const CFILL=mixv(dark?[.31,.34,.42]:[.978,.972,.95],mixv(dark?[.15,.17,.23]:[.36,.39,.5],dark?[.27,.31,.42]:[.66,.72,.88],AB),nk2),CFILLDK=mixv(dark?[.18,.2,.25]:[.70,.715,.75],mixv(dark?[.08,.09,.13]:[.24,.26,.35],dark?[.11,.13,.20]:[.27,.31,.47],AB),nk2);
   const cloudLight=c=>{gl.uniform3fv(c.uInk,CINK);gl.uniform3fv(c.uFill,mixv(CFILL,dark?[.20,.22,.28]:[.66,.70,.76],STK*.8*(1-nk2)));gl.uniform3fv(c.uFillDk,mixv(CFILLDK,dark?[.08,.09,.13]:[.27,.31,.40],STK*.9*(1-nk2)));gl.uniform2f(c.uLD,LD[0],LD[1]);
    gl.uniform1f(c.uGold,gold*glim);gl.uniform1f(c.uBackL,backL*glim);gl.uniform3fv(c.uGoldC,dark?[1,.74,.42]:[1,.8,.5]);
    const mx=Math.max(...PL.sh),dn=1-nk2*.7;gl.uniform3fv(c.uSunT,PL.sun.map(v=>v*1.04));gl.uniform3fv(c.uShT,PL.sh.map(v=>v/mx*.62+.36));
    gl.uniform1f(c.uTK,(.2+.6*gold*glim)*dn);gl.uniform3fv(c.uInkSh,dark?[.68,.68,.9]:[.33,.32,.5]);
    gl.uniform3fv(c.uUnder,mixv(PL.sun,PL.belt,.35));gl.uniform1f(c.uUnderK,Math.exp(-Math.pow((elD-.5)/3.2,2))*.75*glim);};
   /* เมฆ: ลอยตามลมช้า ๆ เรียงไกลไปใกล้ · bake: shape cached per cloud, re-baked past 1.4x (3x while zooming), type 3 drawn live */
   const drawClouds=()=>{if(!CLOUDS.length&&!BANK.length)return [];const list=[];
    if(LFT<.02&&DECK.length)DECK=[];
    if(LFT>.12&&!DECK.length){const Rk=lcg(seed^0x2f6e),Dk=chaseD(),hd=CH.hdg;for(let i=0;i<58;i++){const q=(i+Rk())/58,u=-.1+7.5*Math.pow(q,1.5),v=(Rk()*2-1)*(.45+.50*(u+1)),g=destPoint(lp.lat,lp.lng,hd,Math.max(.01,u+.1)*Dk),p=destPoint(g.lat,g.lng,hd+90+(v<0?180:0),Math.abs(v)*Dk),r=Dk*(.20+.16*Rk())*(1+.12*u);
      DECK.push({p,we:0,wn:0,type:0,ax:1.25+.55*Rk(),ay:.55+.3*Rk(),r,alt:r*.10,base:0,seed:Rk()*50,dens:.98,shade:.04+.1*Rk(),storm:0,mm:0,deck:1});}}
    if(LFT>.4)for(const c of DECK){const v=scl(toXYZ(c.p.lat,c.p.lng),1+c.alt/ER),d=Math.hypot(...sub(v,CH.E));if(c.r/ER*c.ax*CH.F/Math.max(d,1e-6)<H*.6)list.push({v,c,d});}for(const c of CLOUDS)c.vis=0;
    for(const c of CLOUDS){if(c.giant){const it=giantAt(c);if(it)list.push(it);continue;}const sp=Math.hypot(c.we,c.wn),km=sp*hrs*.22;const p=km>.05?destPoint(c.p.lat,c.p.lng,Math.atan2(c.we,c.wn)*DEG,km):c.p;
     const v=scl(toXYZ(p.lat,p.lng),1+c.alt/ER),d=Math.hypot(...sub(v,CH.E));
     if(c.r/ER*Math.max(c.ax,c.ay)*CH.F/Math.max(d,1e-6)>H*.95){c.d=0;continue;}c.d=d;list.push({v,c,d});}
    {const EL=Math.hypot(...CH.E),eg=nrm(CH.E),gLat=Math.asin(eg[1])*DEG,gLng=Math.atan2(eg[0],eg[2])*DEG,thH=Math.acos(1/EL),hf=Math.atan(W/2/CH.F)*DEG;
     for(const c of BANK){const db=((c.brg-CH.hdg+540)%360)-180;if(Math.abs(db)>hf*1.25+c.s*c.ax*DEG*1.3)continue;
      const p=destPoint(gLat,gLng,c.brg,thH*c.fr*ER),g=toXYZ(p.lat,p.lng),d=Math.hypot(...sub(g,CH.E));
      c.dens=10+Math.min(.62+.26*SNK,c.hz+(.34-.22*STK)*WXK+.60*SNK);c.r=c.s*d*ER;c.alt=c.r*c.ay*.4;const v=scl(g,1+c.alt/ER);list.push({v,c,d:Math.hypot(...sub(v,CH.E))});}}
    list.sort((x,y)=>y.d-x.d);
    let n=0;for(const it of list.slice(-80)){const c=it.c;const o=n*11,v=it.v;cldData[o]=v[0];cldData[o+1]=v[1];cldData[o+2]=v[2];cldData[o+3]=c.r/ER;cldData[o+4]=c.seed;cldData[o+5]=c.giant?10+Math.min(.86,(.42-.30*STK)*WXK+.74*SNK):c.dens;cldData[o+6]=c.shade;cldData[o+7]=c.type;cldData[o+8]=c.ax;cldData[o+9]=c.ay;cldData[o+10]=(c.gv||0)+(c===FL.c?.4*FLI:c.deck&&DLI>.02?.4*DLI*Math.exp(-Math.pow(Math.hypot(...sub(v,DL.at))*ER/(DL.r*Math.max(40,GEO.D0)*1.5),2)):0);
     if(c.storm){const q=proj(v);c.vis=(c.giant||q.z>0)&&q.x>20&&q.x<W-20&&q.y>(c.giant?0:H*.08)&&q.y<H*.7?1:0;}CIN[n]=c;n++;}
    const cldU=P=>{gl.useProgram(P.p);const c=P.u;gl.uniform2f(c.uRes,W,H);gl.uniform3f(c.uC,CX,CY,Rg);gl.uniformMatrix3fv(c.uM,false,CH.gl);
     gl.uniform1f(c.uPersp,1);gl.uniform1f(c.uF,CH.F);gl.uniform1f(c.uHor,CH.hor);gl.uniform3fv(c.uE,CH.E);
     gl.uniform2f(c.uLetPx,arrived||pl.z<0?-9999:pl.x,arrived||pl.z<0?-9999:pl.y);gl.uniform1f(c.uLetD,Math.hypot(...sub(lw,CH.E)));gl.uniform1f(c.uDpr,DPR);gl.uniform1f(c.uDark,dark?1:0);gl.uniform1f(c.uBase,1);
     cloudLight(c);gl.uniform3fv(c.uHz,mixv(mixv(PL.hor,dark?[.13,.15,.19]:[.44,.48,.54],WXK*.9),dark?[.10,.12,.19]:[.34,.37,.5],nightK*.92));gl.uniform1f(c.uScr,0);gl.uniform1f(c.uFlS,FL.seq*1.618);gl.uniform3fv(c.uFlC,dark?[.8,.78,1]:[.93,.91,1]);};
    if(!n)return list;
    cldU(CLD);
    gl.bindVertexArray(cld.vao);gl.bindBuffer(gl.ARRAY_BUFFER,cld.buf);gl.bufferData(gl.ARRAY_BUFFER,cldData.subarray(0,n*11),gl.DYNAMIC_DRAW);
    GBS.frame++;const todo=[],seq=[];
    if(GBS.zk!==CH.k){GBS.zk=CH.k;GBS.zt=nowMs;}const zoomNow=nowMs-(GBS.zt||0)<300;
    for(let j=0;j<n;j++){const o=j*11,cc=CIN[j];
     if(cldData[o+7]===3){seq.push([j,null]);continue;}
     const q=mul(CH.rows,sub([cldData[o],cldData[o+1],cldData[o+2]],CH.E)),d=-q[2];if(d<.001)continue;
     const rp=cldData[o+3]*CH.F/d;if(Math.abs(q[0])*CH.F/d>W/2+(cldData[o+8]*1.18+.2)*rp||Math.abs(q[1])*CH.F/d>H/2+(cldData[o+9]*1.3+.2)*rp)continue; /* off screen: neither baked nor drawn */
     const e=GB.get(cc),rr=e?Math.max(rp/e.rp,e.rp/rp):9;
     if(!e||e.dpr!==DPR||rr>(zoomNow?3:1.4))todo.push({o,cc,rp,miss:!e,err:e?Math.abs(Math.log(rp/e.rp)):9});
     seq.push([j,cc]);}
    const at=gl.getParameter(gl.ACTIVE_TEXTURE);
    if(todo.length){todo.sort((a,b)=>b.err-a.err||b.rp-a.rp);let k=0,px=0; /* new clouds: a screenful of pixels a frame, largest first, the rest fade in after */
     gl.disable(gl.BLEND);cldU(CBK);gl.uniform1f(CBK.u.uScr,1);gl.bindVertexArray(cld1.vao);gl.bindBuffer(gl.ARRAY_BUFFER,cld1.buf);gl.clearColor(1,0,0,0);gl.activeTexture(gl.TEXTURE7);
     for(const t of todo){if(LM.fresh||(!t.miss&&k>=2))continue;const o=t.o,ax=cldData[o+8],ay=cldData[o+9],bw2=2*(ax*1.18+.2)*t.rp,bh2=2*(ay*1.3+.2)*t.rp;
      const sc=Math.min(DPR,2048/bw2,2048/bh2),tw=Math.max(1,Math.ceil(bw2*sc)),th=Math.max(1,Math.ceil(bh2*sc));
      if(t.miss&&px&&px+tw*th>bw*bh)continue;px+=tw*th;k++;
      let e=GB.get(t.cc);if(!e){e={t0:gl.createTexture(),t1:gl.createTexture(),fb:gl.createFramebuffer(),w:0,h:0,a:0};GB.set(t.cc,e);}
      gl.bindFramebuffer(gl.FRAMEBUFFER,e.fb);
      if(e.w!==tw||e.h!==th){for(const [tx,ap] of [[e.t0,gl.COLOR_ATTACHMENT0],[e.t1,gl.COLOR_ATTACHMENT1]]){gl.bindTexture(gl.TEXTURE_2D,tx);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,tw,th,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,ap,gl.TEXTURE_2D,tx,0);}
       gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);e.w=tw;e.h=th;}
      gl.viewport(0,0,tw,th);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(CBK.u.uRes,bw2,bh2);
      ONE.set([bw2/2,bh2/2,0,t.rp,cldData[o+4],1,cldData[o+6],cldData[o+7],ax,ay,Math.floor(cldData[o+10])]);
      const P=cloudPuffs(cldData[o+7],ax,ay,cldData[o+4],Math.floor(cldData[o+10]));gl.uniform4fv(CBK.u.uP,P.data);gl.uniform1i(CBK.u.uN,P.n);gl.uniform3f(CBK.u.uBody,P.body[0],P.body[1],P.top);
      gl.bufferData(gl.ARRAY_BUFFER,ONE,gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1);
      e.rp=t.rp;e.dpr=DPR;GBS.made++;}
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,bw,bh);gl.clearColor(0,0,0,0);gl.enable(gl.BLEND);}
    cldU(CLT);const L=CLT.u,len3=v=>Math.hypot(v[0],v[1],v[2]),letDist=len3(sub(lw,CH.E));gl.uniform1i(L.uG0,6);gl.uniform1i(L.uG1,7);gl.uniform1f(L.uScr,0);
    gl.bindVertexArray(cld.vao);gl.bindBuffer(gl.ARRAY_BUFFER,cld.buf);let prg=CLT.p;
    for(const [j,cc] of seq){const off=j*44;gl.vertexAttribPointer(1,3,gl.FLOAT,false,44,off);gl.vertexAttribPointer(2,4,gl.FLOAT,false,44,off+12);gl.vertexAttribPointer(3,4,gl.FLOAT,false,44,off+28);
     if(cc){const e=GB.get(cc);if(!e)continue;e.used=GBS.frame;
      /* in front of the letter and over it: fade out whole, come back once clear (a wider ring, so it does not flicker) */
      const o=j*11,q=proj([cldData[o],cldData[o+1],cldData[o+2]]),dl=len3(sub([cldData[o],cldData[o+1],cldData[o+2]],CH.E)),ring=Math.max(cldData[o+8],cldData[o+9])*e.rp+(cc.hid?85:55);
      cc.hid=!cc.bank&&!cc.giant&&pl.z>=0&&dl<letDist*(cc.hid?1.08:1.02)&&Math.hypot(q.x-pl.x,q.y-pl.y)<ring;
      e.a=REDUCED?(cc.hid?0:1):clamp(e.a+(cc.hid?-dt:dt)/.6,0,1);if(e.a<=0)continue;if(prg!==CLT.p){gl.useProgram(CLT.p);prg=CLT.p;}gl.uniform1f(L.uR0,Math.max(e.rp,1));{const ab=smooth(.55,.85,LFT),va=e.a*(1-INC)*(cc.deck?ab:cc.giant?1-.15*ab:1-ab)*(1-(cc.giant||cc.bank?.75:.9)*FGK);if(va<=.004)continue;gl.uniform1f(L.uIn,va);gl.uniform1f(L.uFt,cc.giant||cc.bank?0:.9*AB*nk2);}
      gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,e.t0);gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,e.t1);}
     else if(prg!==CLD.p){gl.useProgram(CLD.p);prg=CLD.p;}
     gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1);}
    gl.vertexAttribPointer(1,3,gl.FLOAT,false,44,0);gl.vertexAttribPointer(2,4,gl.FLOAT,false,44,12);gl.vertexAttribPointer(3,4,gl.FLOAT,false,44,28);gl.activeTexture(typeof at==='number'?at:gl.TEXTURE0);
    LM.fresh=false;
    /* bakes out of view go after 1.5 s, sooner when all of them pass 96 MB (two RGBA textures each) */
    if(todo.length||GBS.frame%30===0){let mb=0;for(const e of GB.values())mb+=e.w*e.h*8/1048576;
     for(const [k,e] of [...GB].sort((a,b)=>(a[1].used||0)-(b[1].used||0))){const idle=GBS.frame-(e.used||0);if(idle<1||(idle<=90&&mb<=96))break;mb-=e.w*e.h*8/1048576;gl.deleteTexture(e.t0);gl.deleteTexture(e.t1);gl.deleteFramebuffer(e.fb);GB.delete(k);}}
    return list;};
   const windTick=()=>{const kk={h:CH.hdg,k:CH.k,p:prog,s:seed,w:W,hh:H,n:PERF.ql},q=ST.key;
    if(q&&q.s!==kk.s)ST.gen=null;   /* another letter: drop the half-made set of the last one */
    const moved=!q||q.s!==kk.s||q.n!==kk.n||q.w!==W||q.hh!==H||Math.abs(((kk.h-q.h+540)%360)-180)>13||Math.abs(Math.log(kk.k/q.k))>.26||Math.abs(kk.p-q.p)>.02;
    if(moved&&!ST.gen&&(ST.fade>=1||!q||q.s!==kk.s)){if(q&&q.s!==kk.s){ST.A.count=ST.B.count=0;ST.last=null;}ST.key=kk;ST.gen=streamGen(windAt,seed);}
    if(ST.gen){const t0=performance.now();let r;do{r=ST.gen.next();}while(!r.done&&performance.now()-t0<2.5);
     if(r.done){ST.gen=null;if(ST.last)setSt(ST.A,ST.last);setSt(ST.B,r.value);ST.last=r.value;ST.fade=0;}}
    ST.fade=Math.min(1,ST.fade+dt/1.1);};
   const windPass=side=>{gl.useProgram(SEG.p);gl.uniform1f(s.uT,REDUCED?0:T);gl.uniform1f(s.uCutS,side);gl.uniform1f(s.uAirK,.85*Math.hypot(CH.aKm,CH.bKm)/ER);
    gl.uniform1f(s.uNearD,Math.max(CH.bKm*.3,CH.aKm*.45)*.8/ER);gl.uniform1f(s.uCut,Math.hypot(CH.aKm,CH.bKm)*1.05/ER);
    const wc=dark?[224/255,230/255,242/255]:mixv([84/255,90/255,104/255],[214/255,222/255,238/255],nk2*.85),k=(dark?.42:.5+.1*nk2)*(sky.rain||sky.flash?.45:1)*(1-INC)*(1-.7*FGK);
    if(ST.fade<1)drawSeg(ST.A,5,1,1,wc,wc,0,Math.max(.001,(1-ST.fade)*k));drawSeg(ST.B,5,1,1,wc,wc,0,Math.max(.001,ST.fade*k));gl.uniform1f(s.uCutS,0);};
   windTick();windPass(1);
   if(DLI>.03){let n=0;for(const [wd,al] of [[3.6,.14],[1.15,.85]])for(const q of DL.vein){const a=proj(DL.p(q[0],q[1])),b=proj(DL.p(q[2],q[3]));if(a.z<0||b.z<0||n>=1200)continue;linData.set([a.x,a.y,b.x,b.y,Math.min(1,DLI*1.3)*al*q[4],wd*(.5+.5*q[4])],n*6);n++;}
    if(n){gl.useProgram(LIN.p);gl.uniform2f(LIN.u.uRes,W,H);gl.uniform3fv(LIN.u.uCol,[1,.98,1]);gl.bindVertexArray(lin.vao);gl.bindBuffer(gl.ARRAY_BUFFER,lin.buf);gl.bufferData(gl.ARRAY_BUFFER,linData.subarray(0,n*6),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);}}
   const cl=drawClouds();
   windPass(-1);

   /* ฝน: เส้นดินสอสั้นเอียงตามลม ความแรงตาม มม./ชม. (สูตรความเข้มเดียวกับแอป) + ม่านฝนใต้ฐานเมฆที่อยู่ไกลออกไป */
   const SNW=[];if(SNK>.02){const v=REDUCED?.25:1,gst=clamp((PO.w0.g-PO.sp0)/40,0,1),side=clamp(dot3(add(scl(eastV(lp.lat,lp.lng),PO.w0.e),scl(northV(lp.lat,lp.lng),PO.w0.n)),CH.right)/45,-1,1);
    SX+=dt*v*(side*.30+.05*Math.sin(T*.6)*(1+gst));SY+=dt*v*(.085+.03*Math.sin(T*.43)*gst);SZ+=dt*v*.10;
    const z0=.15,z1=1.25,ax=W/2/CH.F*z1*1.1,ay=H/2/CH.F*z1*1.1,n=Math.round((Math.min(W,H)<700?1400:1700)*PERF.ql*(.30+.70*SNK)),fr=x=>x-Math.floor(x);
    for(let i=0;i<n;i++){const q=FLAKES[i],k=fr(q.z-SZ),z=z0+k*(z1-z0),X=(fr(q.x+SX)*2-1)*ax+.018*Math.sin(T*1.1+q.p),Y=(fr(q.y+SY)*2-1)*ay+.010*Math.sin(T*.8+q.p*2);
     const x=CX+X/z*CH.F,y=CY+Y/z*CH.F;if(x<-14||x>W+14||y<-14||y>H+14)continue;
     SNW.push({x,y,z,r:1.25*q.s/z,a:smooth(0,.08,k)*(1-smooth(.86,1,k))*clamp(SNK*1.6,0,1),p:q.p+T*.25*(q.s-1)});}}
   const snowPass=near=>{if(!SNW.length)return;ns=0;const wh=mixv([1,1,1],dark?[.80,.84,.92]:[.74,.79,.90],Math.max(nightK*.8,dark?.6:0)),ik=dark?[.10,.13,.20]:[.38,.46,.60],stars=[];
    for(const q of SNW){if((q.z<.5)!==near)continue;const sky2=q.y<CH.limbY+20&&!dark&&nightK<.5;
     if(q.r>3.6){pushS(q.x,q.y,q.r*1.25,2,wh,.62*q.a);stars.push(q);}
     else if(q.r>1.7){pushS(q.x,q.y,q.r+.55,0,ik,.40*q.a);pushS(q.x,q.y,q.r,0,wh,.97*q.a);}
     else pushS(q.x,q.y,q.r,0,sky2?[.56,.62,.72]:wh,(sky2?.6:.9)*q.a);}
    flushS();
    if(stars.length){nl=0;for(const q of stars)for(let k=0;k<6;k++){const an=q.p+k*Math.PI/3,c=Math.cos(an),s2=Math.sin(an),R1=q.r*1.15;pushL(q.x,q.y,q.x+c*R1,q.y+s2*R1,.8*q.a,1.05);
       for(const g of [-1,1]){const b=an+g*.95,m=R1*.58;pushL(q.x+c*m,q.y+s2*m,q.x+c*m+Math.cos(b)*R1*.32,q.y+s2*m+Math.sin(b)*R1*.32,.7*q.a,.9);}}
     gl.useProgram(LIN.p);gl.uniform2f(LIN.u.uRes,W,H);gl.uniform3fv(LIN.u.uCol,dark||nightK>.6?[.86,.90,.97]:[.36,.45,.60]);gl.bindVertexArray(lin.vao);gl.bindBuffer(gl.ARRAY_BUFFER,lin.buf);
     gl.bufferData(gl.ARRAY_BUFFER,linData.subarray(0,nl*6),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,nl);}};
   let nl=0;const pushL=(x0,y0,x1,y1,a,w)=>{if(nl>=1200||!Number.isFinite(x0+y0+x1+y1+a+w))return;const o=nl*6;linData[o]=x0;linData[o+1]=y0;linData[o+2]=x1;linData[o+3]=y1;linData[o+4]=a;linData[o+5]=w;nl++;};
   const rainA=mm=>Math.min(.52,.17+Math.min(1,mm/5)*.34);
   const MOBILE=Math.min(W,H)<700,wv=add(scl(eastV(lp.lat,lp.lng),PO.w0.e),scl(northV(lp.lat,lp.lng),PO.w0.n)),rsx=clamp(dot3(wv,CH.right)/45,-.8,.8);
   {const want=arrived?0:(sky.rain||sky.flash)&&pre>=.15?pre*(1-.6*UPK)*(1-smooth(.2,.42,LFT)):0;rainK+=(want-rainK)*(1-Math.exp(-dt*(LFT>.15?6:DRY>.2?3.5:1.2)));
    if(rainK>.05){const gs=STK*(.5+.5*Math.sin(T*.9)*Math.sin(T*.37+1.)),sx=clamp(rsx*(1+.5*STK)+(rsx<0?-1:1)*(.10*STK+.22*gs),-1.1,1.1),cap=Math.round((MOBILE?240:330)*(1+1.4*STK)*PERF.ql),nR=Math.min(cap,Math.round((50+190*clamp((rainK-.15)/6,0,1))*(1+1.6*STK)));
     const LY=[[8,380,.45,.8],[15,640,.72,1],[27,1000,1,1.35]],ba=rainA(rainK)*clamp(rainK/.3,0,1);
     for(let i=0;i<nR;i++){const r0=RAIN[i%340],r=i<340?r0:{x:(r0.x+.37)%1,y:(r0.y+.61)%1,l:r0.l,j:1-r0.j},L=LY[r.l],len=L[0]*(.8+.4*r.j),hh=H+len*2;
      const y=((r.y*hh+T*L[1]*(.85+.3*r.j))%hh)-len,x=((r.x*(W+160)+sx*y)%(W+160)+(W+160))%(W+160)-80,n=Math.hypot(sx,1);
      const wv3=Math.sin((x-sx*y)/W*4.2-T*1.7)+.6*Math.sin((x-sx*y)/W*9.1-T*2.6+1.),sh=1+STK*(-.62+1.05*smooth(-.7,.9,wv3));
      pushL(x,y,x+sx/n*len*(1+.5*STK),y+len/n*(1+.5*STK),ba*L[2]*sh*(1+.2*STK),L[3]*(1+.2*STK));}}
    if(cl.length&&!arrived&&LFT<.2&&FGK<.5){const sx=rsx;let tot=0;const capS=Math.round(200*PERF.ql);
     for(const it of cl){const c=it.c;if(c.mm<.15||c.type===3||tot>=capS)continue;
      const [pb,pg]=under(it,.4,[0,0,0]);
      if(pb.z<0||!(pg.d>0)||pg.y<=pb.y+4)continue;const rpS=c.r/ER*CH.F/Math.max(it.d,1e-6);if(rpS<5)continue;
      const hw=rpS*c.ax*.55,dy=pg.y-pb.y,cnt=Math.min(16,Math.round(3+c.mm*.8+rpS/30)),ba=rainA(c.mm)*c.dens*.8;
      for(let i=0;i<cnt&&tot<capS;i++,tot++){const h1=Math.sin(c.seed*13.1+i*7.7)*.5+.5,h2=Math.sin(c.seed*5.3+i*3.1)*.5+.5,h3=Math.sin(c.seed*2.7+i*11.3)*.5+.5;
       const f2=((T*(.55+.25*h3)+h2)%1),x=pb.x+(h1*2-1)*hw*(1-.3*f2)+(pg.x-pb.x)*f2+sx*dy*f2*.35,y=pb.y+dy*f2,len=clamp(dy*.09,3,16);
       pushL(x,y,x+sx*len*.4,y+len,ba*Math.sin(Math.PI*Math.min(1,f2*1.15))*(1-.45*f2),.85);}}}}
   if(nl){gl.useProgram(LIN.p);gl.uniform2f(LIN.u.uRes,W,H);gl.uniform3fv(LIN.u.uCol,mixv(mixv(CINK,dark?[.7,.76,.95]:[.3,.36,.5],.35*(1-nightK)),dark?[1,.76,.52]:[.6,.4,.27],gold*glim*.55));
    gl.bindVertexArray(lin.vao);gl.bindBuffer(gl.ARRAY_BUFFER,lin.buf);gl.bufferData(gl.ARRAY_BUFFER,linData.subarray(0,nl*6),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,nl);}

   HL.k+=((arrived?0:hailOf(sky.code)*(1-smooth(.62,.88,LFT)))-HL.k)*(1-Math.exp(-dt*2.2));
   if(HL.key!==seed){HL.key=seed;HL.q.length=HL.b.length=0;HL.r=HL.vr=HL.y=HL.vy=HL.p=HL.vp=0;}
   const hline=col=>{if(!nl)return;gl.useProgram(LIN.p);gl.uniform2f(LIN.u.uRes,W,H);gl.uniform3fv(LIN.u.uCol,col);gl.bindVertexArray(lin.vao);gl.bindBuffer(gl.ARRAY_BUFFER,lin.buf);gl.bufferData(gl.ARRAY_BUFFER,linData.subarray(0,nl*6),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,nl);nl=0;},
    hInk=dark||nightK>.6?[.10,.13,.20]:[.27,.33,.45],hWh=mixv([1,1,1],[.80,.85,.93],Math.max(nightK*.75,dark?.45:0)),hTail=mixv([.93,.96,1],[.66,.73,.86],Math.max(nightK*.7,dark?.4:0)),
    /* a lump, not a bead: two or three unequal grains frozen together, shaded low on one side */
    stone=(x,y,r,a,g=0)=>{if(r<1.5){pushS(x,y,r+.5,0,hInk,.42*a);pushS(x,y,r,0,hWh,.96*a);return;}
     const c=Math.cos(g),s=Math.sin(g),P=[[0,0,.86],[c*.52,s*.52,.62],[-s*.50-c*.25,c*.50-s*.25,.54]];for(const q of P)pushS(x+q[0]*r,y+q[1]*r,q[2]*r+.7,0,hInk,.55*a);for(const q of P)pushS(x+q[0]*r,y+q[1]*r,q[2]*r,0,hWh,.98*a);
     if(r>2.2)pushS(x+r*.30,y+r*.42,r*.75,2,hInk,.42*a);},
    tail=(x,y,lx,t,a,w)=>{pushL(x-lx*t*1.5,y-t*1.5,x-lx*t*.7,y-t*.7,a*.4,w*.45);pushL(x-lx*t*.75,y-t*.75,x,y,a,w*.75);};
   if(HL.k>.02){nl=0;ns=0;const v=REDUCED?.25:1,n=Math.round((MOBILE?112:150)*(.18+.82*HL.k)*PERF.ql),LH=[[1.0,560,.55],[1.8,820,.85],[3.3,1220,1]],a=clamp(HL.k*2.2,0,1),lean=rsx*.42;
    for(let i=0;i<n;i++){const r=RAIN[(i*7+3)%340],l=i%7===0?2:i%7<3?1:0,L=LH[l],hh=H+60,c=r.y*hh+(T*v*L[1])*(.88+.24*r.j),y=c%hh-30,x0=r.x+Math.floor(c/hh)*.61803,x=(x0-Math.floor(x0))*(W+120)-60+lean*(y-H/2),rr=L[0]*(.8+.5*r.j),t=L[1]*.013;
     tail(x,y,lean,t,.40*L[2]*a,rr*1.3);stone(x,y,rr,L[2]*a,i*1.7+T*5*v);}
    hline(hTail);flushS();}

   if(pl.z>0&&(HL.k>.02||HL.q.length||HL.b.length)){const ps=PO.ps,v=REDUCED?.3:1,z=clamp(ps/120,.7,1.5);
    if(HL.k>.12&&HL.q.length<8&&rnd()<dt*v*(1.4+7.2*HL.k*HL.k)){const o=rnd()-.5;HL.q.push({x:o*.62,y:(rnd()-.5)*.66,t:-.55,s:(2.2+2.3*rnd()*(.6+.4*HL.k))*z});}
    for(let i=HL.q.length;i--;){const h=HL.q[i];h.t+=dt*v;if(h.t<0)continue;HL.q.splice(i,1);
     const a=PO.roll*.7,x=pl.x+PO.dx+(h.x*Math.cos(a)-h.y*Math.sin(a))*ps,y=pl.y+PO.dy+(h.x*Math.sin(a)+h.y*Math.cos(a))*ps,f=h.s/(4*z),dir=(rnd()-.5)*1.2+h.x*2.2;
     if(!REDUCED){HL.vr+=h.x*9.5*f;HL.vy+=105*f*z;HL.vp+=h.y*6*f;}
     HL.b.push({x,y,vx:dir*170*z,vy:-(150+150*rnd())*z,r:h.s*.92,t:0,T:.85,k:0},{x,y,vx:0,vy:0,r:h.s,t:0,T:.16,k:1});
     const m=2+Math.floor(rnd()*2.6);for(let j=0;j<m;j++){const b=-1.57+(rnd()-.5)*2.5,s=(110+190*rnd())*z;HL.b.push({x,y,vx:Math.cos(b)*s,vy:Math.sin(b)*s,r:(.55+.75*rnd())*z,t:0,T:.35+.3*rnd(),k:0});}}
    HL.vr+=(-210*HL.r-13*HL.vr)*dt;HL.r=clamp(HL.r+HL.vr*dt,-.4,.4);HL.vy+=(-230*HL.y-15*HL.vy)*dt;HL.y=clamp(HL.y+HL.vy*dt,-14,16);HL.vp+=(-210*HL.p-13*HL.vp)*dt;HL.p=clamp(HL.p+HL.vp*dt,-.3,.3);
    PO.roll+=HL.r;PO.dy+=HL.y;PO.pitch+=HL.p;}
   /* สายฟ้าลงดิน: เส้นดินสอหยักจากฐานเมฆถึงพื้น */
   let flC=null;if(FLI>.02&&cl.length){const it=cl.find(q=>q.c===FL.c);if(it){const c=it.c,off=scl(CH.right,FL.bx*c.r*c.ax*.8/ER);
    flC={p:c.giant?{...proj(it.v),z:1}:proj(it.v),rp:c.r/ER*CH.F/Math.max(it.d,1e-6)*Math.max(c.ax,c.ay)};
    if(FL.bolt&&FLI>.08&&LFT<.3){const [pb,pg]=under(it,.38,off);
     if(pb.z>0&&pg.d>0&&pg.y>pb.y+8){const dx=pg.x-pb.x,dy=pg.y-pb.y,Lb=Math.hypot(dx,dy),nx=-dy/Lb,ny=dx/Lb,a=Math.min(1,FLI*1.5);nl=0;
      const at=q=>[pb.x+dx*q[1]+nx*q[0]*Lb,pb.y+dy*q[1]+ny*q[0]*Lb];
      for(const st of dark||STK>.4?[[5,.2],[1.5,1]]:[[1.6,1]])for(const ln of FL.bolt){for(let i=1;i<ln.pts.length;i++){const a0=at(ln.pts[i-1]),a1=at(ln.pts[i]);pushL(a0[0],a0[1],a1[0],a1[1],a*st[1]*(ln.w<1?.8:1),st[0]*(ln.w<1?.62:1)+.2);}}
      if(nl){gl.useProgram(LIN.p);gl.uniform2f(LIN.u.uRes,W,H);gl.uniform3fv(LIN.u.uCol,dark||STK>.4?[.96,.94,1]:[.3,.26,.5]);
       gl.bindVertexArray(lin.vao);gl.bindBuffer(gl.ARRAY_BUFFER,lin.buf);gl.bufferData(gl.ARRAY_BUFFER,linData.subarray(0,nl*6),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,nl);}}}}}

   if(pl.z>0){nl=0;const px0=pl.x+PO.dx,py0=pl.y+PO.dy,ps=PO.ps,v=REDUCED?.3:1;
    if(UPK>.02){for(let i=0;i<54;i++){const r=RAIN[i*5%340],sp=(.35+.5*r.j)*v,f=((r.y+T*sp)%1),y=H*(1.08-1.2*f),ln=26+60*r.j,x0=W*(r.x*1.1-.05),bend=(x0-px0)*.10;
      const X=yy=>x0-bend*(1-yy/H)*1.6+5*Math.sin(yy*.012+i);for(let k=0;k<3;k++)pushL(X(y+k*ln/3),y+k*ln/3,X(y+(k+1)*ln/3),y+(k+1)*ln/3,UPK*(.20+.30*r.j)*Math.sin(Math.PI*Math.min(1,Math.max(0,f))),1.1);}}
    if(LOD>.06&&DRP.length<26&&rnd()<dt*(3+16*LOD)*(1-.75*DRY)*(1-.6*LFT)*v){const a=PO.roll*.7,q=rnd()-.5;DRP.push({x:px0+Math.cos(a)*q*ps*.62,y:py0+ps*(.34+.1*rnd())+Math.sin(a)*q*ps*.4,v:20,t:0,s:.7+.6*rnd()});}
    for(let i=DRP.length;i--;){const d=DRP[i];d.t+=dt;d.v+=430*dt*v;d.y+=d.v*dt;const len=Math.min(15,3+d.v*.035)*d.s,a=.80*(1-smooth(.55,.95,d.t))*(1-.68*DRY)*(1-.45*LFT);if(d.t>.95||(CH.sb!==null&&d.y>CH.sb-4)){DRP.splice(i,1);continue;}pushL(d.x,d.y-len,d.x,d.y,a,(1.5-.35*DRY)*d.s);}
    const st=DRY*smooth(.08,.4,LOD);if(st>.02)for(let i=0;i<5;i++){const f=(T*.20*v+i*.2)%1,x=px0+(i-2)*ps*.17,y0=py0-ps*.44-(i-2)*ps*.05-f*ps*(.7+.12*(i*2%5)),am=st*(.40+.08*(i%3))*Math.sin(Math.PI*f);
      for(let k=0;k<7;k++){const w=q=>x+Math.sin(q*1.05+T*.9*v+i*2)*(2+f*5);pushL(w(k),y0-k*4.2,w(k+1),y0-(k+1)*4.2,am*Math.sin(Math.PI*(k+.7)/7.4),1.15);}}
    if(nl){gl.useProgram(LIN.p);gl.uniform2f(LIN.u.uRes,W,H);gl.uniform3fv(LIN.u.uCol,dark||nightK>.6?[.80,.86,.95]:[.30,.38,.52]);gl.bindVertexArray(lin.vao);gl.bindBuffer(gl.ARRAY_BUFFER,lin.buf);gl.bufferData(gl.ARRAY_BUFFER,linData.subarray(0,nl*6),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,nl);}}
   snowPass(false);
   /* จุด: แสงวาบ ต้นทาง ปลายทาง วงทองรอบจดหมาย */
   ns=0;
   const pa=proj(toXYZ(GEO.A.lat,GEO.A.lng)),pb=proj(toXYZ(GEO.B.lat,GEO.B.lng));
   if(flC&&flC.p.z>0)pushS(flC.p.x,flC.p.y,flC.rp*1.5,2,dark?[.7,.66,1]:[.96,.94,1],(dark?.42:.26)*FLI);
   if(!arrived&&pa.z>0){const g=(1-INC)*(1-smooth(.55,.85,LFT));pushS(pa.x,pa.y,9,2,S.halo,.75*g);pushS(pa.x,pa.y,3.2,0,S.dotDark,.95*g);}
   if(pb.z>0){const f=FGK,lk=1+.08*Math.sin(T*1.3);if(f>.02){const lc=dark?[1,.78,.46]:[1,.83,.52];pushS(pb.x,pb.y,58*lk,2,lc,.34*f);pushS(pb.x,pb.y,24*lk,2,lc,.55*f);}const gb=(1-INC)*(1-smooth(.55,.85,LFT));pushS(pb.x,pb.y,11,2,S.halo,.85*(1-.5*f)*gb);pushS(pb.x,pb.y,4.6,1,S.dotDark,.95*(1-.78*f)*gb);}
   if(pl.z>0){const pulse=REDUCED?1:1+.08*Math.sin(T*2.1);pushS(pl.x+PO.dx,pl.y+PO.dy+6,30*pulse*(1-.35*PO.flat),2,S.goldHalo,.32*(1-.4*PO.flat));}
   flushS();
   /* กระดาษ: มุมตามหลังเห็นด้านหลังเสมอ ตาข่ายผ้าจาก DriftPaperCloth */
   if(pl.z>0){const w=PO.w0,wind=clamp(PO.sp0/40,.1,1);
    const wv2=add(scl(eastV(lp.lat,lp.lng),w.e),scl(northV(lp.lat,lp.lng),w.n)),cw=clamp(dot3(wv2,CH.right)/60,-.5,.5),ang=(cw*.35+.04*Math.sin(T*.9))*(1-PO.flat*.8);
    const roll=PO.roll+cw*.5*(1-PO.flat)+.1*Math.sin(T*.8)*(1-PO.flat);
    gl.useProgram(PAP.p);const q=PAP.u;gl.uniform2f(q.uRes,W,H);gl.uniform2f(q.uPos,pl.x+PO.dx,pl.y+PO.dy);gl.uniform2f(q.uSize,PO.ps*.72,PO.ps);
    gl.uniform4f(q.uLt,sunC[0],-sunC[1],sunC[2],Math.max(0,gold*(sE>-.02?1:0)));gl.uniform1f(q.uNightP,nightK*(1-.4*mL));INKB=Math.max(INKB,wetN);gl.uniform1f(q.uWet,Math.max(wetN*(1-.8*DRY),LOD*.34*(1-.65*DRY)));gl.uniform1f(q.uLo,LOD*(1-.45*LFT));gl.uniform1f(q.uBleed,INKB);gl.uniform1f(q.uSnP,SNP);gl.uniform1f(q.uCap,1);MK.bind(q,f.marks,1.15);gl.uniform1f(q.uWSeed,(letKey%97)*.13);
    gl.uniform1f(q.uAng,ang+PO.yaw);gl.uniform1f(q.uT,T);gl.uniform1f(q.uWind,wind);gl.uniform1f(q.uAlpha,1);gl.uniform1f(q.uDark,dark?1:0);gl.uniform1f(q.uBack,1);
    gl.uniform1f(q.uElev,.6);gl.uniform1f(q.uRoll,roll);gl.uniform1f(q.uPitch,PO.pitch);
    gl.uniform1f(q.uFlat,PO.flat);gl.uniform1f(q.uShOff,PO.shOff);gl.uniform2f(q.uShV,0,0);gl.uniform1f(q.uShA,PO.shA);{const cut=CH.sb===null?-2:(H-CH.sb)*DPR;gl.uniform2f(q.uCut,cut,CH.sb===null?-1:cut+30*DPR);}
    gl.bindVertexArray(paper.vao);gl.bindBuffer(gl.ARRAY_BUFFER,paper.clb);gl.bufferSubData(gl.ARRAY_BUFFER,0,cloth.mesh());
    gl.uniform1f(q.uShadow,1);gl.drawElements(gl.TRIANGLES,paper.n,gl.UNSIGNED_SHORT,0);gl.uniform1f(q.uShadow,0);gl.drawElements(gl.TRIANGLES,paper.n,gl.UNSIGNED_SHORT,0);}

   if(pl.z>0&&(HL.q.length||HL.b.length)){nl=0;ns=0;const ps=PO.ps,v=REDUCED?.3:1,a=PO.roll*.7,lean=rsx*.42,sp=H*1.9,tk=[];
    for(const h of HL.q){const x=pl.x+PO.dx+(h.x*Math.cos(a)-h.y*Math.sin(a))*ps+lean*sp*h.t,y=pl.y+PO.dy+(h.x*Math.sin(a)+h.y*Math.cos(a))*ps+sp*h.t,t=sp*.016;if(y<-30)continue;tail(x,y,lean,t,.5,h.s*1.3);stone(x,y,h.s,1,h.x*40);}
    for(let i=HL.b.length;i--;){const b=HL.b[i];b.t+=dt*v;const f=b.t/b.T;if(f>=1){HL.b.splice(i,1);continue;}
     if(b.k){tk.push([b,f]);continue;}
     b.vy+=900*dt*v;b.x+=b.vx*dt*v;b.y+=b.vy*dt*v;stone(b.x,b.y,b.r,1-smooth(.6,1,f),b.t*14+b.vx);}
    hline(hTail);
    for(const [b,f] of tk)for(let j=0;j<5;j++){const g=-2.75+j*.6,r0=b.r*(1.5+2.2*f),r1=r0+b.r*1.5*(1-f);pushL(b.x+Math.cos(g)*r0,b.y+Math.sin(g)*r0*.8,b.x+Math.cos(g)*r1,b.y+Math.sin(g)*r1*.8,.75*(1-f),1.15);}
    hline(hInk);flushS();}
   snowPass(true);
   gl.bindVertexArray(null);
   return true;
  }
  function dispose(){if(disposed)return;disposed=true;if(R.lost)GB.clear();else try{freeBake();LM.tex.forEach(t=>gl.deleteTexture(t));gl.deleteTexture(NZ);}catch(e){}cv.removeEventListener&&cv.removeEventListener('webglcontextlost',onLost);}
  return R;
 }
 /* Coast lines → closed rings [[lng,lat]]. Lines cut by the box edge are joined end to end, then closed the short way along that edge. */
 /* ---------- cloud shapes ----------
    A solid cloud is a heap of puffs in three rows, tall ones behind, small ones in front, on a flat foot. Worked out here once per bake; the shader only
    paints the list back to front. (The older shape, one row of circles over a hollow underside with rings along each, looked like a croissant.)
    data: x, y, radius, and m = 0..1 a seed for the outline's bumps, +2 when the puff reaches down to the foot. Units: the cloud's own, foot at -.42 ay.
    Ordinary clouds get one of four characters from the seed: heap, tower with a shoulder, two domes, low ragged. Giants (gv): 1 tower, 2 anvil, 3 two tops, 4 range, 5 leaning. */
 const MAXP=128,PUF={n:0,data:new Float32Array(MAXP*4),body:[1,1],top:1e3};
 const hsh=n=>{const x=Math.sin(n)*43758.5453;return x-Math.floor(x);};
 function cloudPuffs(type,ax,ay,S,gv){
  const P=PUF,yb=-.42*ay,gs=(x,c,w)=>Math.exp(-(((x-c)/w)**2)),XM=ax*1.18+.19,YM=ay*1.3+.19;P.n=0;P.top=1e3;
  const put=(x,y,r,h,body)=>{if(P.n>=MAXP)return;r=Math.min(r,XM-Math.abs(x),YM-y);if(r<=0)return;P.data.set([x,y,r,h*.999+(body?2:0)],P.n*4);P.n++;};
  /* a lobe and the small puffs along its rim, from angle a0 to a1 */
  const lobe=(x,y,r,s,h,n,a0,a1,body)=>{put(x,y,r,h,body);for(let k=0;k<n;k++){const g1=hsh(s+k*2.3+.6),g2=hsh(s+k*3.9+.2),an=a0+(a1-a0)*(k+.1+.8*g1)/n,rs=r*(.34+.26*g2),d=r*1.06-rs*.55;
    put(x+Math.cos(an)*d,y+Math.sin(an)*d,rs,g2,false);}};
  const rows=(w,H,prof,from,cnt,sz)=>{for(let q=from;q<3;q++)for(let i=0;i<cnt[q];i++){const s=S*3.1+q*17.3+i*5.7,h=hsh(s),h2=hsh(s+1.7),
     x=((i+.5+(h-.5)*.9)/cnt[q]*2-1)*[.74,.8,type===1?.72:.84][q],pr=Math.max(.2,prof(x))*(1-.72*smooth(.45,1,Math.abs(x))),tp=pr*H*[1,.64+.14*h2,.3+.16*h2][q],
     r=Math.max(sz*.09,Math.min(sz*[.34,.3,.22][q]*(.75+.5*h2)*(.6+.5*pr),tp*.66));lobe(x*w,yb+Math.max(tp-r,r*.3),r,s,h,q===2?2:4,.1,3.04,true);}
   P.body=[w*(type===4?.66:.78),sz*.26];};
  if(type!==4){const a=hsh(S*7.7)-.5,b=hsh(S*5.1),g=a<0?-1:1,fm=hsh(S*9.7);
   const prof=type===1?x=>.62+.2*Math.sin(x*4.3+S)+.14*Math.sin(x*9.1-S*2):fm<.3?x=>gs(x,a*.5,.62):fm<.55?x=>Math.max(gs(x,a*.7,.4),.58*gs(x,-a*.7,.7)):
    fm<.82?x=>Math.max(.95*gs(x,.32*g,.42),(.55+.15*b)*gs(x,-.46*g,.4)):x=>.52+.13*Math.sin(x*4+S*3)+.08*Math.sin(x*9-S);
   rows(ax*(type===1?.52:.92),ay*1.36,prof,0,type===2?[4,3,4]:type===1?[5,6,6]:[6,5,6],ay);return P;}
  const sd=hsh(S*9.1)<.5?-1:1;
  if(gv===2){/* the anvil: narrow foot, growing column, wide plate cut flat on top */
   const xa=ax*(.04+.2*(hsh(S*5.7)-.5)),yt=yb+ay*1.52;P.top=yt;
   for(let j=0;j<4;j++){const s=S*5.7+j*2.3,h=hsh(s);lobe(xa+sd*ax*.06*j+ax*.04*Math.sin(j*1.7+S),yb+ay*(.14+.2*j),ay*(.14+.08*j)*(.9+.2*h),s,h,5,-.5,3.64,false);}
   for(const k of [0,8,1,7,2,6,3,5,4]){const s=S*4.4+k*3.1,hk=hsh(s),t=k/8*2-1,x=xa+sd*ax*(t<0?.76*t:.95*t),r=ay*(.46-.34*Math.abs(t))*(.9+.2*hk);
    for(const o of [-.42,.42])lobe(x+o*r,yt-r*(.8+.1*hk),r,s+o,hk,3,3.3,6.1,false);}
   rows(ax*.42,ay*.42,()=>.8,1,[0,3,4],ay*.6);P.body=[ax*.32,ay*.12];return P;}
  const CO=gv===3?[[-sd*ax*.3,-sd*ax*.03,4,.82],[sd*ax*.36,sd*ax*.05,2,.7]]:gv===4?[[-ax*.5,-ax*.06,1,.72],[ax*.52,ax*.04,2,.72],[ax*(.04+.12*(hsh(S*3.3)-.5)),0,3,1]]:
   gv===5?[[-sd*ax*.26,sd*ax*.13,4,.9]]:[[ax*(.04+.2*(hsh(S*5.7)-.5)),ax*.03,4,1.08]],st=gv===1?.32:.28;
  CO.forEach((c,m)=>{for(let j=c[2]-1;j>=0;j--){const s=S*5.7+j*2.3+m*7.7,h=hsh(s),tp=gv===5&&j===3?.75:1;
    lobe(c[0]+c[1]*j*(gv===5?1+.18*j:1)+ax*.06*Math.sin(j*1.7+S+m),yb+ay*(.4+st*j),ay*(.37-.05*j)*(.85+.3*h)*c[3]*tp,s,h,6,-.35,3.5,false);}});
  rows(ax*.7,ay*.8,x=>.75*gs(x,0,.8),1,[0,5,7],ay*.8);return P;
 }
 function landRings(lines,box){
  const key=p=>p[0].toFixed(3)+','+p[1].toFixed(3),out=[],open=[];
  for(const l of lines){const q=l.map(p=>[p.lng,p.lat]);if(q.length<2)continue;(!box||key(q[0])===key(q[q.length-1])?out:open).push(q);}
  for(let i=0;i<open.length;i++)for(let j=0;j<open.length;j++)if(i!==j&&open[i]&&open[j]&&key(open[i][open[i].length-1])===key(open[j][0])){open[i]=open[i].concat(open[j].slice(1));open[j]=null;j=-1;}
  if(!box){
   /* A ring over the date line: keep its longitude running on instead of jumping, close a ring round the pole along the pole, and add the copy a turn away. */
   for(const q of out.splice(0)){const r=[];let o=0;q.forEach((p,i)=>{if(i){const d=p[0]-q[i-1][0];if(d>180)o-=360;else if(d<-180)o+=360;}r.push([p[0]+o,p[1]]);});
    const a=r[0],b=r[r.length-1];if(Math.abs(b[0]-a[0])>180){const y=a[1]<0?-90:90;r.push([b[0],y],[a[0],y]);}
    out.push(r);const xs=r.map(p=>p[0]);if(Math.min(...xs)<-180)out.push(r.map(p=>[p[0]+360,p[1]]));if(Math.max(...xs)>180)out.push(r.map(p=>[p[0]-360,p[1]]));}
   return out;}
  const [x0,y0,x1,y1]=box,w=x1-x0,h=y1-y0,P=2*(w+h);
  /* distance along the edge from the south-west corner, counter-clockwise */
  const along=([x,y])=>{const d=[y-y0,x1-x,y1-y,x-x0].map(Math.abs),m=d.indexOf(Math.min(...d));return m===0?x-x0:m===1?w+y-y0:m===2?w+h+x1-x:2*w+h+y1-y;};
  const corners=[[0,x0,y0],[w,x1,y0],[w+h,x1,y1],[2*w+h,x0,y1]];
  for(const q of open)if(q){const a=along(q[q.length-1]),d=((along(q[0])-a)%P+P)%P,f=d<=P/2,span=f?d:P-d;
   corners.map(([c,x,y])=>[((f?c-a:a-c)%P+P)%P,x,y]).filter(c=>c[0]>0&&c[0]<span).sort((m,n)=>m[0]-n[0]).forEach(c=>q.push([c[1],c[2]]));out.push(q);}
  return out;}
 const api={create,createPaper,snowOf,hailOf,landRings,cloudPuffs,palAt,MAXP};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftGLChase=api;
})(typeof globalThis!=='undefined'?globalThis:this);
