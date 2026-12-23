/* WebGL2 globe surface (decision 179, phase 1): Pencil World's cached globe layer. CPU computes, GPU only draws. */
(function(root){
 'use strict';
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 // Column-major mat3 equal to G.rotate: turn about Y by rotY, then about X by rotX.
 function viewMatrix(rotY,rotX){
  const cY=Math.cos(rotY),sY=Math.sin(rotY),cX=Math.cos(rotX),sX=Math.sin(rotX);
  return new Float32Array([cY,-sY*sX,sY*cX, 0,cX,sX, -sY,-cY*sX,cY*cX]);
 }
 // Same fade as G.coastSets: the coarse inner coast hands over to the sea-box coast between zoom 3 and 5.
 function coastWeights(zoom){const f=clamp((zoom-3)/2,0,1);return {out:1,in:1-f,sea:f};}
 function packLines(lines){
  let n=0;for(const l of lines)n+=Math.max(0,l.length-1)*2;
  const data=new Float32Array(n*3);let o=0;
  for(const l of lines)for(let i=1;i<l.length;i++)for(const v of [l[i-1],l[i]]){data[o++]=v.x;data[o++]=v.y;data[o++]=v.z;}
  return {data,count:n};
 }
 // On for everyone since round 2; ?gl=0 brings back the canvas app. Comments that say "?gl=1" mean "with this on".
 function wantsGL(search){return new URLSearchParams(search||'').get('gl')!=='0';}

 // Pencil pressure, as DriftStudyLines.createPainter computes it.
 function pencilWeight(v){ return v.pencilWeight!=null ? v.pencilWeight : .98+.15*Math.sin(v.x*18+v.y*13+v.z*7)+.06*Math.sin(v.z*31-v.y*19+v.x*11); }
 function widthStep(w){ return w<.90 ? .76 : w<1.07 ? .95 : 1.13; }
 // A lost context (the phone took the GPU back) is rebuilt: after a rest, three times in a row at most; a quiet minute starts the count over.
 function reviver(){let n=0,at=-1e9,due=false;return {
  lost(now){ if(now-at>60000) n=0; at=now; due=++n<=3; },
  take(now,rest=1000){ if(!due||now-at<rest) return false; due=false; return true; }}; }
 // The one call Pencil World's G.sphere makes: true = drawn by GL, false = take the canvas path this frame.
 function drawCached(slot,key,viewFn,ctx,W,H){
  if(slot.r===undefined) slot.r=slot.make();
  // isLost(): the loss can land before its webglcontextlost event does
  if(slot.r&&(slot.r.lost||(slot.r.isLost&&slot.r.isLost()))){ slot.r=null; slot.key=null; (slot.rv=slot.rv||reviver()).lost(Date.now()); }
  else if(slot.r===null&&slot.rv&&slot.rv.take(Date.now())&&!(slot.r=slot.make())){ slot.r=null; slot.rv.lost(Date.now()); }
  if(!slot.r) return false;
  if(slot.key!==key){ slot.key=key; slot.r.paint(viewFn()); }
  ctx.drawImage(slot.r.canvas,0,0,W,H);
  return true;
 }

 /* ---- Renderer: Pencil World's cached globe layer (G.paint film + material + pencil lines), with its numbers ---- */
 const HEAD='#version 300 es\nprecision highp float;\n';
 // Lines are quads with round caps, clipped at the true horizon like clipHorizon.
 const LINE_VS=HEAD+`
 in vec3 aA; in vec3 aB; in vec2 aQ; in vec2 aW;   // ends (world), q: (end 0/1, side -1/1), pencil weight at A,B
 uniform mat3 uM; uniform vec4 uC;                  // (CX, CY, R, line width) CSS px
 uniform vec2 uWH; uniform vec3 uSun; uniform float uFront, uMode, uSoft, uPressure, uDpr;
 out float vA; out vec2 vLoc; flat out float vL; flat out float vHw;
 float shade(vec3 v, float z){
  float d=dot(v,uSun);
  if(uMode>1.5) return clamp((d+.15)/.45,0.,1.)*(1.-clamp((d-.35)/.65,0.,1.)*.8)*sqrt(max(0.,z));  // graphite midtone
  float k=uMode>.5 ? clamp((-d+.10)/(.30+uSoft*.20),0.,1.) : clamp((d+.12)/(.30+uSoft*.20),0.,1.);
  return k*(z>=0. ? (.42+.58*sqrt(max(z,0.))) : .13);
 }
 bool vis(float z){ return uFront>.5 ? z>=0. : z<=0.; }
 void main(){
  vec3 a=uM*aA, b=uM*aB;
  bool va=vis(a.z), vb=vis(b.z);
  float alA=shade(aA,a.z)*(uPressure>.5?aW.x:1.), alB=shade(aB,b.z)*(uPressure>.5?aW.y:1.);
  float t0=0., t1=1.; bool cull=!va&&!vb;
  if(va!=vb){
   float t=a.z/(a.z-b.z); vec3 e=mix(a,b,t); float len=length(e.xy);
   if(len<1e-10) cull=true; else { e=vec3(e.xy/len,0.); if(va){ b=e; t1=t; } else { a=e; t0=t; } }
  }
  float w=uC.w; if(uPressure>.5){ float m=(aW.x+aW.y)*.5; w*= m<.90?.76: m<1.07?.95:1.13; }
  float hw=w*.5, ext=hw+1./uDpr;
  vec2 pa=vec2(uC.x+a.x*uC.z, uC.y-a.y*uC.z), pb=vec2(uC.x+b.x*uC.z, uC.y-b.y*uC.z);
  vec2 d=pb-pa; float L=length(d); vec2 dir=L>1e-6 ? d/L : vec2(1.,0.), n=vec2(-dir.y,dir.x);
  float s=aQ.x<.5 ? -ext : L+ext, across=aQ.y*ext;
  vec2 p=pa+dir*s+n*across;
  vA=mix(alA,alB,mix(t0,t1,.5));                 // one alpha per segment, at its mean, like the painter's bucket
  vLoc=vec2(s,across); vL=L; vHw=hw;
  gl_Position=cull ? vec4(2.,2.,2.,1.) : vec4(p.x/uWH.x*2.-1., 1.-p.y/uWH.y*2., 0., 1.);
 }`;
 const LINE_FS=HEAD+`
 in float vA; in vec2 vLoc; flat in float vL; flat in float vHw; uniform vec3 uRGB; uniform float uBase, uDpr; out vec4 o;
 void main(){
  float s=vLoc.x, dist=s<0. ? length(vLoc) : s>vL ? length(vec2(s-vL,vLoc.y)) : abs(vLoc.y);
  float hd=vHw*uDpr, dd=dist*uDpr, w2=max(hd,.5);
  float cover=clamp(w2+.5-dd,0.,1.)*min(1.,hd/.5);
  float a=clamp(uBase*vA,0.,1.)*cover; if(a<=0.) discard; o=vec4(uRGB*a,a);
 }`;
 // Full-screen pass that lays one finished line set over the scene.
 const COMP_VS=HEAD+`in vec2 aP; out vec2 vT; void main(){ vT=aP*.5+.5; gl_Position=vec4(aP,0.,1.); }`;
 const COMP_FS=HEAD+`in vec2 vT; uniform sampler2D uT; out vec4 o; void main(){ o=texture(uT,vT); }`;
 // One quad over the globe's box; the fragment shader works per pixel in CSS px.
 const SURF_VS=HEAD+`
 in vec2 aP; uniform vec4 uC; uniform vec2 uWH;
 void main(){ float r=uC.z*1.06+3.; vec2 p=uC.w>.5 ? (aP*.5+.5)*uWH : uC.xy+aP*r; gl_Position=vec4(p.x/uWH.x*2.-1., 1.-p.y/uWH.y*2., 0., 1.); }`;
 const HEAP_VS=HEAD+`in vec2 aP; void main(){ gl_Position=vec4(aP,0.,1.); }`;
 // Cloud heaps, shaped once per map: round lobes on the ball itself, so there is no seam. x = height (below .5 = open sky), y = how much cloud.
 const HEAP_FS=HEAD+`uniform sampler2D uV; out vec4 o;
 float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
 float vn(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec2 e=vec2(0,1);
  return mix(mix(mix(h1(i),h1(i+e.yxx),f.x),mix(h1(i+e.xyx),h1(i+e.yyx),f.x),f.y),mix(mix(h1(i+e.xxy),h1(i+e.yxy),f.x),mix(h1(i+e.xyy),h1(i+1.),f.x),f.y),f.z); }
 float lobe(vec3 p){ vec3 i=floor(p); float m=9.; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=i+vec3(x,y,z);
   vec3 c=g+.5+.76*(vec3(h1(g),h1(g+17.),h1(g+41.))-.5); m=min(m,length(p-c)/(.66+.25*h1(g+5.))); } return 1.-m; }
 void main(){ vec2 t=gl_FragCoord.xy/vec2(2048.,1024.); float lo=t.x*6.2831853, la=(.5-t.y)*3.14159265; vec3 n=vec3(cos(la)*sin(lo),sin(la),cos(la)*cos(lo));
  vec3 b=normalize(n+(vec3(vn(n*9.+3.),vn(n*9.+23.),vn(n*9.+43.))-.5)*.07+(vec3(vn(n*30.+3.),vn(n*30.+23.),vn(n*30.+43.))-.5)*.03);
  float v=textureLod(uV,vec2((atan(b.x,b.z)*57.29578+.5)/360.,(90.5-asin(clamp(b.y,-1.,1.))*57.29578)/181.),0.).r;
  float c=smoothstep(.30,1.,v), k=smoothstep(.35,.65,vn(n*7.+5.));
  float h=-.30*(1.-smoothstep(0.,.12,c))+c*1.15-.62+mix(.34*lobe(n*14.),.22*lobe(n*28.+3.),k)+.13*lobe(n*52.+7.)+.12*(vn(n*11.)-.5);
  o=vec4(clamp(h*.5+.5,0.,1.),c,0.,1.); }`;
 // Round lobes of a cloud top, 32 x 32 of them that tile, drawn once.
 const LOBE_FS=HEAD+`uniform sampler2D uV; out vec4 o;
 float h12(vec2 p){ p=mod(p,32.); vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
 void main(){ vec2 p=gl_FragCoord.xy/32., i=floor(p); float m=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=i+vec2(x,y); vec2 c=g+.5+.76*(vec2(h12(g),h12(g+17.))-.5); m=min(m,length(p-c)/(.62+.25*h12(g+5.))); }
  o=vec4(clamp((2.-m)*.5,0.,1.),0.,0.,1.); }`;
 const SURF_FS=HEAD+`
 uniform vec4 uC; uniform float uH, uDpr, uPass;
 uniform vec3 uSv;                       // sun in view space (rotated)
 uniform vec4 uBase;                     // rgb, a
 uniform vec2 uHi; uniform vec3 uLit, uLitMid, uLitEdge; uniform vec3 uDayA;   // day gradient stops' alpha
 uniform vec3 uNightBg, uNG0, uNG1, uNG2; uniform vec3 uNightA;                // flat alpha, g0, g1
 uniform float uSteps, uNorm;
 uniform vec4 uTerm; uniform vec4 uRim; uniform vec4 uAtmo;
 uniform vec3 uHalf, uMBase, uMNight, uMGain; uniform float uSheen;          // Pencil World material
 uniform mat3 uM; uniform sampler2D uLandW, uLandS; uniform vec4 uLBox; uniform sampler2D uNoise; uniform float uGr, uSea, uDark;   // the letter view's land and sea
 uniform float uVk, uVa; uniform vec4 uVq; uniform vec3 uS1, uS2, uKp;             // cloud over the world: strength; the letter's own map: how much of it, its middle and half angle, its axes, where the letter is
 uniform sampler2D uHeap, uSheet, uLobe;                                          // heaps, the letter's map (R rain, G snow, B storm, A cloud), round lobes
 out vec4 o;
 // height of the heaps (x, below 0 = open sky) and how much cloud there is (y), from the baked map
 vec2 heap(vec3 n,float l){ vec2 t=textureLod(uHeap,vec2(atan(n.x,n.z)/6.2831853,.5-asin(clamp(n.y,-1.,1.))/3.14159265),l).rg; return vec2(t.x*2.-1.,t.y); }
 vec4 over(vec4 dst, vec3 rgb, float a){ return vec4(rgb*a,a)+dst*(1.-a); }
 vec3 nrm(vec2 q){ float r2=dot(q,q); return r2<1. ? vec3(q,sqrt(1.-r2)) : vec3(q/sqrt(r2),0.); }
 float sstep(float k){ return k*k*(3.-2.*k); }
 // smooth value noise from a 256-cell table: one fetch, and neighbouring cells share their corners exactly
 float vn(vec2 p){ vec2 i=floor(p),f=p-i; return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).r; }
 float vn3(vec3 p){ float i=floor(p.z),f=p.z-i; vec2 z=vec2(37.,17.); return mix(vn(p.xy+z*i),vn(p.xy+z*(i+1.)),f*f*(3.-2.*f)); }
 // round puffs about 34..80 px wide at any zoom: two sizes at a time, one fading into the next
 float puffs(vec3 n,float q){ float a=exp2(floor(q)*1.2),k=fract(q); return mix(abs(vn3(n*a+7.)-.5),abs(vn3(n*a*2.2974+7.)-.5),k)*2.; }
 // the letter view's pencil strokes: spacing steps by octave, so it stays ~sp px at any zoom; each stroke breaks and wanders
 float stk(vec2 q,float sc,float w,float lw){ float x=q.y/sc+(vn(q/(sc*vec2(9.,5.)))-.5)*1.1,id=floor(x),v=abs(fract(x)-.5)*sc/w;
  return (1.-smoothstep(lw,lw+.8,v))*smoothstep(.28,.5,vn(vec2(q.x/(sc*7.)+id*17.3,id*3.1))); }
 float pen2(vec2 q,float sp,float lw){ float w=max(length(vec2(dFdx(q.y),dFdy(q.y))),1e-3)*uDpr,lv=log2(w*sp),fl=floor(lv);
  return mix(stk(q,exp2(fl),w,lw),stk(q,exp2(fl+1.),w,lw),smoothstep(.3,.7,fract(lv))); }
 // strokes are parallel cuts through the ball (km), so they bend with it: no seam, nothing jumps as it turns
 vec2 cut(vec3 n,vec3 al,vec3 ac){ return vec2(dot(n,al),dot(n,ac))*6371.; }
 // the low sun over the ground: honey, gold, rose, violet as d (sine of the sun's height) falls. Evening is deeper and more orange, morning paler and pinker
 float nightOf(float d){ return 1.-smoothstep(-.30,.08,d); }
 vec4 twilight(vec3 n, float d){
  vec3 e=normalize(vec3(n.z,0.,-n.x)+1e-5); float ev=smoothstep(-.30,.30,-dot(e,uSv*uM));
  vec3 c=mix(mix(vec3(.58,.59,.76),vec3(.50,.46,.62),ev),mix(vec3(.95,.74,.69),vec3(.93,.62,.45),ev),smoothstep(-.24,-.06,d));
  c=mix(c,mix(vec3(1.,.82,.60),vec3(1.,.74,.40),ev),smoothstep(-.13,.03,d)); c=mix(c,mix(vec3(1.,.91,.70),vec3(1.,.84,.54),ev),smoothstep(.05,.24,d));
  return vec4(c*mix(vec3(1.),vec3(.84,.76,.74),uDark),smoothstep(-.34,-.02,d)*(1.-smoothstep(.06,.50,d))); }
 // the letter sheet's heaps (globe-weather.js), laid over the whole view so every cloud near the letter is made of the same ones
 float lb(vec2 p){ return textureLod(uLobe,p/32.,0.).r*2.-1.; }
 vec2 loc(vec3 n){ vec2 t=vec2(dot(n,uS1),dot(n,uS2)); float l=length(t); return l>1e-5 ? t/l*atan(l,dot(n,uVq.xyz))/uVq.w : vec2(0.); }
 vec4 sheet(vec2 u){ vec2 t=u/1.15*.5+.5; return any(lessThan(t,vec2(0.)))||any(greaterThan(t,vec2(1.))) ? vec4(0.) : textureLod(uSheet,t,0.)*uVa; }
 // x = height, y = amount. w = 1: heaps of the letter's size everywhere; 0: the baked ones, outside the letter's own sheet
 vec2 both(vec3 n,float l,float w){ vec2 f=heap(n,l), u=loc(n); f.y*=1.-w*smoothstep(.25,.8,f.y)*mix(.10,.72,smoothstep(.34,.68,vn(u*1.9+vn(u*4.3)*.8+21.)));   // close up a closed sky breaks into heaps, so the map still shows between them
  float a=sheet(u).a, hi=max(f.y,a), c=hi+.35*min(f.y,a)*(1.-hi), k=max(w,smoothstep(.02,.22,a));
  if(k<.01) return f;
  if(c<.03) return vec2(mix(f.x,-.9,k),c);
  float b=smoothstep(.35,.65,vn(u*3.1+5.)), d=mix(.34*lb(u*5.2),.22*lb(u*10.5+3.),b)+.13*smoothstep(.10,.42,c)*lb(u*19.+7.)+.12*(vn(u*4.2+9.)-.5);
  return vec2(mix(f.x,-.30*(1.-smoothstep(0.,.12,c))+c*1.15-.62+d,k),c); }
 vec4 oneSheet(vec4 c, vec3 n, float d, float dg, float limb){
  vec4 tw=twilight(n,d+.05); float lt=max(uDark,1.-smoothstep(-.24,.10,d)), hp=uVq.w*uC.z, w=uVa*smoothstep(55.,110.,hp), l=max(0.,log2(dg*2048./360.));
  vec3 ea=normalize(vec3(n.z,0.,-n.x)+1e-5), li=cross(n,ea)*.8-ea*.6; vec2 u=loc(n); vec4 s=sheet(u); float in1=max(w,smoothstep(.02,.22,s.a));
  float s1=mix(.012,uVq.w*.030,in1), s2=mix(.034,uVq.w*.070,in1), s3=mix(.020,uVq.w*.045,in1);
  vec2 f=both(n,l,w), fs=both(normalize(n+li*s2),l,w); if(max(f.y,fs.y)<.03) return c;
  vec2 fl=both(normalize(n+li*s1),l,w), fb=both(normalize(n-li*s3),l,w);
  // with no letter chosen the baked heaps run out of detail close up, so smaller ones are added at the size the screen can show
  float k=uVk*limb, pr=dg/57.29578*uDpr, fq=1./(pr*34.), de=(1.-uVa)*smoothstep(7.,26.,fq)*smoothstep(0.,.35,f.y); k*=mix(1.,.62,(1.-uVa)*smoothstep(38.,95.,fq));   // and the map stays readable under them
  if(de>0.){ float q=log2(fq)/1.2, p0=puffs(n,q), p1=puffs(normalize(n+li*pr*8.),q), dp=(p1-p0)*de; f.x+=(p0-.42)*.55*de; fl.x+=(p1-.42)*.55*de; fs.x+=dp*.55; fb.x-=dp*.55; }
  float rain=s.r*(1.-s.g), wet=clamp(max(s.r*.80+s.b*.45,smoothstep(.72,1.,f.y)*.14),0.,1.), dry=1.-smoothstep(.03,.34,max(wet,s.g*.5));
  float opn=mix(.30,1.,smoothstep(12.,44.,acos(clamp(dot(n,uKp),-1.,1.))*uC.z));
  float h=f.x, m=smoothstep(-.04,.27,h), sh=smoothstep(.02,.36,fs.x)*(1.-m), rl=fs.x-fb.x;
  float lit=smoothstep(.02,.21,-rl)*m, dim=smoothstep(.02,.24,rl)*m, rim=smoothstep(.0,.16,h)*(1.-smoothstep(.16,.44,h))*smoothstep(.02,.16,h-fl.x);
  vec3 ax=vec3(-.280,-.574,.770); float off=1.-smoothstep(.72,.93,abs(dot(n,ax))), st=pen2(cut(n,vec3(.940,0.,.342),ax),3.2,.42)*off, sg=pen2(cut(n,vec3(-.78,.55,.30),vec3(.33,.79,-.52)),3.4,.40);
  vec3 ash=mix(vec3(.40,.45,.53),vec3(.52,.57,.66),lt), slate=mix(mix(vec3(.29,.36,.50),vec3(.27,.24,.42),s.b),vec3(.50,.58,.74),lt), hand=mix(slate,ash,dry);
  float mo=(1.-uDark)*(1.-smoothstep(-.30,-.02,d));   // how far into the moonlit night. Light theme only: the dark theme's night is already deep blue
  #define LAY(col,al) c.rgb=mix(c.rgb,(col)*c.a,clamp((al)*k,0.,1.))
  #define GILD(x,g) mix(x,tw.rgb*1.04,tw.a*(g))
  LAY(mix(vec3(.24,.29,.38),vec3(.03,.05,.10),lt),(sh*.21+sh*sg*.35)*opn);
  LAY(GILD(mix(vec3(.985,.985,.975),vec3(.62,.68,.78),lt),.20),smoothstep(.06,.55,f.y)*mix(.32,.17,lt)*mix(1.,.6,w));
  LAY(GILD(mix(mix(vec3(.99,.988,.975),vec3(.64,.715,.835),wet),mix(mix(vec3(.62,.71,.88),vec3(.66,.71,.80),uDark),mix(vec3(.24,.37,.66),vec3(.40,.49,.66),uDark),wet),lt),mix(.18,.12,wet)),m*opn*mix(mix(.70,.64,wet),mix(.90,.84,wet),smoothstep(.38,.82,f.y)));
  LAY(GILD(mix(vec3(1.,.998,.985),mix(vec3(.74,.80,.89),mix(vec3(.55,.69,.93),vec3(.68,.76,.89),uDark),wet),lt),.36)*mix(vec3(1.),vec3(1.30,1.24,1.12),mo),lit*opn*mix(mix(.95,.62,lt),.95,mo)*(1.-.25*s.b));
  LAY(mix(mix(mix(vec3(.36,.45,.63),vec3(.10,.17,.36),lt),mix(vec3(.54,.57,.62),vec3(.24,.29,.40),lt),dry),mix(vec3(.55,.40,.56),vec3(.36,.27,.44),uDark),tw.a*.55),dim*opn*mix(mix(.62,.38,dry),.74,mo));
  LAY(hand,(dim*mix(.55,.50,dry)+m*mix(.10,.06,dry))*st*opn);
  LAY(mix(mix(vec3(1.,.998,.985),vec3(.80,.86,.95),lt),vec3(1.,.90,.68),tw.a*.85)*mix(vec3(1.),vec3(1.22,1.16,1.06),mo),rim*opn*mix(mix(.80,.36,lt),.95,mo));
  return c;
 }
 vec4 ground(vec4 c, vec3 nv, float d){
  vec3 n=nv*uM; float dg=max(length(dFdx(n)),length(dFdy(n)))*57.29578;
  float la=asin(clamp(n.y,-1.,1.))*57.29578, lo=atan(n.x,n.z)*57.29578;
  vec2 sv=(vec2(lo,la)-uLBox.xy)/uLBox.zw; float e=min(min(sv.x,1.-sv.x),min(sv.y,1.-sv.y));
  float lw=textureLod(uLandW,vec2(lo/360.+.5,la/180.+.5),log2(dg*2048./360.)).r, ls=textureLod(uLandS,sv,log2(dg*2048./uLBox.z)).r;
  float lm=mix(lw,ls,e>0.?uSea:0.), land=smoothstep(.38,.62,lm);
  vec2 g1=cut(n,vec3(-.78,.55,.30),vec3(.33,.79,-.52)), g2=cut(n,vec3(.60,.62,-.50),vec3(-.42,.78,.46)), g3=cut(n,vec3(.96,0.,-.28),vec3(.05,.98,.17));
  float dy=smoothstep(-.28,.24,d), nw=1.-dy, limb=smoothstep(.02,.35,nv.z);
  float km=dg*111.*uDpr, bs=max(1.,km/5.);                                       // patches of tone grow with the view
  // turned off the axes and bent by a slower noise, so no patch shows the grid it came from
  vec3 w3=mat3(.36,.48,-.80,-.80,.60,0.,.48,.64,.60)*n*6371./bs; w3+=(vec3(vn3(w3/210.+11.),vn3(w3/210.+31.),vn3(w3/210.+57.))-.5)*150.;
  float big=vn3(w3/165.+7.)*.52+vn3(w3.yzx/74.+3.)*.31+vn3(w3.zxy/33.+19.)*.17, tn=smoothstep(.34,.72,big);
  // the page's haze takes part of the globe back to paper, so the washes start deeper than in the letter view
  vec3 sea=mix(vec3(.60,.735,.82),vec3(.52,.655,.82),uDark), lnd=mix(mix(vec3(1.0,.955,.83),vec3(.80,.845,.70),tn),mix(vec3(1.02,.94,.80),vec3(.76,.83,.75),tn),uDark);
  c.rgb*=mix(vec3(1.),mix(sea,lnd,land)*mix(1.,.82,uDark),dy);   // dark theme: a dimmer day, so the light text still reads
  vec3 nSea=vec3(.050,.072,.125), nLand=vec3(.128,.132,.138)*mix(1.05,.92,tn);
  c.rgb=mix(c.rgb,mix(c.rgb*mix(vec3(.80,.89,1.02),vec3(1.09,1.04,.95)*mix(1.03,.95,tn),land),mix(nSea,nLand,land)*c.a,uDark),nw*mix(1.,.85,uDark));
  // low sun: gold along the edge of the day. Close up the water keeps its blue, so the coast still reads
  vec4 tw=twilight(n,d); float lum=dot(c.rgb,vec3(.3,.6,.1))/max(c.a,.01);
  c.rgb=mix(c.rgb,tw.rgb*c.a*mix(.58,1.10,smoothstep(.15,.85,lum)),clamp(tw.a*(.50+.34*big)*mix(mix(.92,.50,smoothstep(250.,900.,uC.z)),1.,land),0.,1.));
  // light theme: an indigo night, land and sea apart
  c.rgb=mix(c.rgb,mix(vec3(.045,.095,.285),vec3(.300,.290,.375)*mix(1.08,.92,tn),land)*c.a,(1.-uDark)*(1.-smoothstep(-.34,.02,d))*.80);
  float shore=1.-smoothstep(0.,.42,abs(lm-.5)); c.rgb*=1.-.20*shore*dy*limb;
  float p1=pen2(g1,5.5,.42)*(.3+.7*tn), p2=pen2(g2,7.,.4)*smoothstep(.62,.85,big), p3=pen2(g3,8.,.4)*smoothstep(.40,.68,vn(g3/vec2(700.,160.)/bs*3.));
  float pn=mix(p3*.42,max(p1*.52,p2*.42),land)*limb*(.45+.55*dy);
  vec3 ink=mix(mix(vec3(.24,.37,.50),vec3(.34,.34,.26),land),vec3(.62,.68,.78),uDark);
  c.rgb=mix(c.rgb,ink*c.a,pn*mix(.72,.36,uDark));
  if(uVk>0.) return oneSheet(c,n,d,dg,limb);
  return c;
 }
 // the sky round the ball: a watercolour wash laid in slanted strokes, warm where the sun stands, gone toward the page edge
 vec4 sky(vec2 p, vec2 q, float rpx, float R){
  float h=max(rpx-R,0.), far=h/(max(R,90.)*1.35); vec2 dir=q/max(length(q),1e-4), sd=uSv.xy/max(length(uSv.xy),1e-3);
  float side=dot(dir,sd)*smoothstep(.02,.35,length(uSv.xy)), low=1.-smoothstep(.15,.85,uSv.z), dayK=smoothstep(-.35,.45,uSv.z+side*.55);
  vec3 cool=mix(mix(vec3(.62,.67,.82),vec3(.66,.78,.90),dayK),mix(vec3(.13,.16,.29),vec3(.20,.29,.44),dayK),uDark);
  vec3 warm=mix(vec3(1.,.76,.43),vec3(.80,.48,.25),uDark);
  float w=smoothstep(.05,1.,side)*low; vec3 col=mix(cool,warm,w*exp(-far*1.1));
  vec2 hp=p+vec2(sin(p.y*.05)*3.,0.); float hx=abs(fract((hp.x*.62+hp.y*.78)/3.6)-.5), pen=1.-smoothstep(.1,.3,hx);
  float br=smoothstep(.25,.6,vn(vec2(p.x*.78-p.y*.62,(p.x*.62+p.y*.78)*.22)*.03+4.));
  float a=exp(-far*far*1.3)*(.34+.34*w)*(.62+.38*pen)*(.6+.4*br);
  return vec4(col*a,a);
 }
 void main(){
  vec2 p=vec2(gl_FragCoord.x, uH-gl_FragCoord.y)/uDpr;        // CSS px, y down
  vec2 q=vec2(p.x-uC.x, uC.y-p.y)/uC.z;                         // unit disc, y up
  float rpx=length(p-uC.xy), R=uC.z;
  float inside=clamp(R-rpx+.5,0.,1.);
  vec4 c=vec4(0.);
  if(uPass>1.5){ if(inside>=1.) discard; o=sky(p,q,rpx,R)*(1.-inside); if(o.a<.004) discard; }
  else if(uPass<.5){
   if(uGr<.5&&inside<=0.) discard;
   if(uBase.a>0.) c=over(c,uBase.rgb,uBase.a);
   // two-circle radial gradient from (hx,hy,R*.04) to (CX,CY,R*1.06), as canvas draws it
   vec2 h=uHi, d=uC.xy-h, w=p-h; float r0=R*.04, dr=R*1.06-r0;
   float A=dot(d,d)-dr*dr, B=dot(w,d)+r0*dr, Cq=dot(w,w)-r0*r0, t;
   if(abs(A)<1e-6) t=Cq/(2.*B); else { float disc=max(B*B-A*Cq,0.); t=(B+sqrt(disc))/A; if(r0+t*dr<0.) t=(B-sqrt(disc))/A; }
   t=clamp(t,0.,1.);
   vec3 g; float ga;
   if(t<.55){ float k=t/.55; g=mix(uLit,uLitMid,k); ga=mix(uDayA.x,uDayA.y,k); }
   else { float k=(t-.55)/.45; g=mix(uLitMid,uLitEdge,k); ga=mix(uDayA.y,uDayA.z,k); }
   c=over(c,g,ga);
   // night: laid in layers, let in by the sun's height above the ground, not over a number of pixels, so its edge stays soft at any zoom
   vec2 u=vec2(-uSv.x,uSv.y);
   vec2 an=uC.xy+u*R; float tn=clamp(length(p-an)/(R*.95),0.,1.);
   vec3 ng; float na;
   if(tn<.6){ float k=tn/.6; ng=mix(uNG0,uNG1,k); na=mix(uNightA.y,uNightA.z,k); }
   else { float k=(tn-.6)/.4; ng=mix(uNG1,uNG2,k); na=mix(uNightA.z,0.,k); }
   vec4 dayC=c;
   for(int st=0; st<32; st++){
    if(float(st)>=uSteps) break;
    float ga2=uSteps>1. ? min(1., uNorm/uSteps*(.55+.45*float(st)/max(uSteps-1.,1.))) : 1.;
    c=over(c,uNightBg,uNightA.x*ga2); c=over(c,ng,na*ga2);
   }
   c=mix(dayC,c,nightOf(dot(nrm(q),uSv)));
   // material (createSurface 'pencil-detail', pencil:true)
   if(uSheen>0.){
    vec3 n=nrm(q); float dt=dot(n,uSv), day=max(0.,dt), facing=max(0.,dot(n,uHalf));
    float lit=sstep(clamp((dt+.40)/.25,0.,1.)), diffuse=pow(day,.7), warm=sstep(clamp((dt+.20)/.40,0.,1.));
    float refl=(pow(facing,10.)*.36+pow(facing,42.)*.58)*min(1.,day*5.);
    float edge=pow(1.-n.z,3.)*day, form=pow(1.-n.z,2.1)*(.10+.13*(1.-day));
    vec3 body=uMNight+(uMBase-uMNight)*warm+uMGain*diffuse-edge*vec3(14.,8.,8.);
    vec3 rgb=clamp((body+(vec3(255.,250.,234.)-body)*refl)*(1.-form),0.,255.)/255.;
    c=over(c,rgb,clamp(.88*lit*uSheen,0.,1.));
   }
   if(uGr>.5){ vec3 n=nrm(q*min(1.,.9995/max(length(q),1e-4))); c=ground(c,n,dot(n,uSv)); }
   o=c*inside;
  } else {
   // terminator line, rim, atmosphere (strokes G.paint draws after the front lines)
   float f=dot(nrm(q),uSv);
   if(rpx<R && uTerm.a>0.){
    float dist=abs(f)/max(length(vec2(dFdx(f),dFdy(f))),1e-6)/uDpr;   // CSS px to the terminator
    c=over(c,uTerm.rgb,uTerm.a*clamp(.45+.5-dist,0.,1.));
   }
   c=over(c,uRim.rgb,uRim.a*clamp(.55+.5-abs(rpx-R),0.,1.));
   if(uAtmo.a>0.){
    bool day=dot(vec3(normalize(q+1e-9),0.),uSv)>=0.;
    vec3 ws=vec3(.06,.032,.013), al=vec3(.045,.075,.12);
    for(int i=0;i<3;i++){
     float wv=R*ws[i], cov=clamp(wv+.5-abs(rpx-(R-wv*.5)),0.,1.);
     if(day) c=over(c,uAtmo.rgb,al[i]*cov); else c=over(c,vec3(120.,146.,200.)/255.,al[i]*1.5*cov);
    }
   }
   o=c;
  }
 }`;
 const rgbOf=s=>String(s).split(',').map(x=>+x/255);
 function create(canvas,lines){
  let gl=null;
  try{ gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true,preserveDrawingBuffer:true}); }catch(e){ gl=null; }
  if(!gl) return null;
  try{
   const prog=(vs,fs)=>{
    const P=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
     const S=gl.createShader(type); gl.shaderSource(S,src); gl.compileShader(S);
     if(!gl.getShaderParameter(S,gl.COMPILE_STATUS)) throw Error('shader: '+gl.getShaderInfoLog(S));
     gl.attachShader(P,S);
    }
    gl.linkProgram(P);
    if(!gl.getProgramParameter(P,gl.LINK_STATUS)) throw Error('link: '+gl.getProgramInfoLog(P));
    const U={}; return {P,u:n=>(n in U)?U[n]:(U[n]=gl.getUniformLocation(P,n)),a:n=>gl.getAttribLocation(P,n)};
   };
   const LP=prog(LINE_VS,LINE_FS), SP=prog(SURF_VS,SURF_FS), CP=prog(COMP_VS,COMP_FS);
   // Six vertices per segment: both ends × both sides; 10 floats each.
   const meshOf=list=>{
    list=list||[];
    let segs=0; for(const l of list) segs+=Math.max(0,l.length-1);
    const f=new Float32Array(segs*6*10), Q=[[0,-1],[1,-1],[1,1],[0,-1],[1,1],[0,1]];
    let o=0;
    for(const l of list) for(let i=1;i<l.length;i++){
     const A=l[i-1],B=l[i],wA=pencilWeight(A),wB=pencilWeight(B);
     for(const q of Q){ f[o++]=A.x;f[o++]=A.y;f[o++]=A.z;f[o++]=B.x;f[o++]=B.y;f[o++]=B.z;f[o++]=q[0];f[o++]=q[1];f[o++]=wA;f[o++]=wB; }
    }
    const vao=gl.createVertexArray(), buf=gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,buf); gl.bufferData(gl.ARRAY_BUFFER,f,gl.STATIC_DRAW);
    [['aA',3,0],['aB',3,12],['aQ',2,24],['aW',2,32]].forEach(([n,sz,off])=>{ const l=LP.a(n); if(l>=0){ gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,sz,gl.FLOAT,false,40,off);} });
    gl.bindVertexArray(null);
    return {vao,n:segs*6};
   };
   const M={out:meshOf(lines.coastOut),in:meshOf(lines.coastIn),sea:meshOf(lines.coastSea),marks:meshOf(lines.marks)};
   const quadFor=P=>{
    const vao=gl.createVertexArray(), b=gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,b);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);
    const l=P.a('aP'); if(l>=0){ gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0); }
    gl.bindVertexArray(null); return vao;
   };
   const quad=quadFor(SP), cquad=quadFor(CP);
   // cloudMap(px): px = 360 x 181 cloud amounts 0..255, first row 90 N, first column 0 E. Call it every frame: each call shapes one band, so no frame stalls.
   // Returns 0 until there is a map to draw, then its number (a new number = a new map; the old one stays until the new one is whole).
   const HW=2048, HH=1024, BANDS=16; let heap=null, heapNo=0, job=null, HP=null, hquad=null, lobes=null, sheet=null, sent=null;
   function cloudMap(px){
    if(R.lost||job===false) return 0;
    if(job&&job.px===px&&job.n>=BANDS) return heapNo;
    try{
     const tex=(unit,min)=>{ const t=gl.createTexture(); gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D,t);
      for(const [k,x] of [[gl.TEXTURE_MIN_FILTER,min],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,x); return t; };
     if(!job||job.px!==px){
      if(job&&job.n<BANDS){ gl.deleteTexture(job.src); gl.deleteTexture(job.out); gl.deleteFramebuffer(job.fb); }
      if(!HP){
       const P=prog(HEAP_VS,LOBE_FS), q=quadFor(P), fb=gl.createFramebuffer(); lobes=tex(gl.TEXTURE7,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
       gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1024,1024,0,gl.RED,gl.UNSIGNED_BYTE,null); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,lobes,0);
       gl.viewport(0,0,1024,1024); gl.disable(gl.BLEND); gl.useProgram(P.P); gl.bindVertexArray(q); gl.drawArrays(gl.TRIANGLES,0,6); gl.deleteFramebuffer(fb);
       HP=prog(HEAP_VS,HEAP_FS); hquad=quadFor(HP);
      }
      job={px,n:0,src:tex(gl.TEXTURE4,gl.LINEAR),fb:gl.createFramebuffer()};
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_ALIGNMENT,1); gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,360,181,0,gl.RED,gl.UNSIGNED_BYTE,px); gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
      job.out=tex(gl.TEXTURE5,gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,HW,HH,0,gl.RG,gl.UNSIGNED_BYTE,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,job.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,job.out,0);
     }
     gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D,job.src); gl.bindFramebuffer(gl.FRAMEBUFFER,job.fb); gl.viewport(0,0,HW,HH);
     gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(0,job.n*HH/BANDS,HW,HH/BANDS);
     gl.useProgram(HP.P); gl.uniform1i(HP.u('uV'),4); gl.bindVertexArray(hquad); gl.drawArrays(gl.TRIANGLES,0,6);
     gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER,null);
     if(++job.n===BANDS){
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D,job.out); gl.generateMipmap(gl.TEXTURE_2D);
      gl.deleteTexture(job.src); gl.deleteFramebuffer(job.fb); if(heap) gl.deleteTexture(heap); heap=job.out; heapNo++;
     }
     gl.activeTexture(gl.TEXTURE0); return heapNo;
    }catch(e){ gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.activeTexture(gl.TEXTURE0); job=false; heap=null; console.warn('gl globe: no world clouds',e); return 0; }
   }
   // Scratch target for one line set: MAX blending unions overlapping caps like a single canvas stroke().
   const tex=gl.createTexture(), fbo=gl.createFramebuffer(); let fw=0,fh=0;
   // Land maps, filled once from the coast lines: {world, sea: rings of [lng,lat], box:[lng0,lat0,lng1,lat1]}. No maps = the plain globe.
   const LM={ok:false,tex:[],noise(){
    const n=new Uint8Array(65536), r=lcg(20261223); for(let i=0;i<n.length;i++) n[i]=r()*256;
    const t=LM.tex[2]=gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,n);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    return true; },
    box:[0,0,1,1]};
   function landMap(i,rings,x0,y0,w,h){
    const c=document.createElement('canvas'), nx=c.width=2048, ny=c.height=Math.round(2048*h/w), x=c.getContext('2d'); if(!x) return false;
    x.fillStyle='#000'; x.fillRect(0,0,nx,ny); x.fillStyle='#fff'; x.beginPath();   // row 0 = south
    for(const r of rings){ r.forEach((p,k)=>x[k?'lineTo':'moveTo']((p[0]-x0)/w*nx,(p[1]-y0)/h*ny)); x.closePath(); }
    x.fill('evenodd');
    LM.tex[i]=gl.createTexture(); gl.activeTexture(gl.TEXTURE1+i); gl.bindTexture(gl.TEXTURE_2D,LM.tex[i]);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,c); gl.generateMipmap(gl.TEXTURE_2D);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,i?gl.CLAMP_TO_EDGE:gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    c.width=c.height=0; return true;
   }
   if(lines.land&&typeof document!=='undefined') try{
    const l=typeof lines.land==='function'?lines.land():lines.land, [x0,y0,x1,y1]=l.box; LM.box=[x0,y0,x1-x0,y1-y0];
    LM.ok=LM.noise()&&landMap(0,l.world,-180,-90,360,180)&&landMap(1,l.sea,...LM.box);
   }catch(e){ LM.ok=false; console.warn('gl globe: no land map',e); }
   gl.activeTexture(gl.TEXTURE0);
   const R={canvas,lost:false,paint,cloudMap,isLost:()=>!!(gl.isContextLost&&gl.isContextLost())};
   canvas.addEventListener('webglcontextlost',e=>{ e.preventDefault(); R.lost=true; });
   function paint(v){
    if(R.lost) return;
    const dpr=v.dpr||1, bw=Math.round(v.W*dpr), bh=Math.round(v.H*dpr);
    if(canvas.width!==bw) canvas.width=bw;
    if(canvas.height!==bh) canvas.height=bh;
    if(fw!==bw||fh!==bh){
     fw=bw; fh=bh;
     gl.bindTexture(gl.TEXTURE_2D,tex);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,bw,bh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
     gl.bindFramebuffer(gl.FRAMEBUFFER,fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    const S=v.skin, mat=viewMatrix(v.rotY,v.rotX), sun=v.sun, soft=v.soft;
    const sv=[mat[0]*sun.x+mat[3]*sun.y+mat[6]*sun.z, mat[1]*sun.x+mat[4]*sun.y+mat[7]*sun.z, mat[2]*sun.x+mat[5]*sun.y+mat[8]*sun.z];
    const cw=coastWeights(v.zoom);
    gl.viewport(0,0,bw,bh); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const lineSet=(front,mode,pressure,rgb,mesh,base,lw)=>{
     if(!(base>0)||!mesh.n) return;
     gl.bindFramebuffer(gl.FRAMEBUFFER,fbo); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendEquation(gl.MAX);
     gl.useProgram(LP.P); const u=LP.u;
     gl.uniformMatrix3fv(u('uM'),false,mat); gl.uniform2f(u('uWH'),v.W,v.H); gl.uniform4f(u('uC'),v.CX,v.CY,v.R,lw);
     gl.uniform3f(u('uSun'),sun.x,sun.y,sun.z); gl.uniform1f(u('uFront'),front?1:0); gl.uniform1f(u('uMode'),mode);
     gl.uniform1f(u('uSoft'),soft); gl.uniform1f(u('uPressure'),pressure?1:0); gl.uniform1f(u('uDpr'),dpr);
     gl.uniform3fv(u('uRGB'),rgbOf(rgb)); gl.uniform1f(u('uBase'),base);
     gl.bindVertexArray(mesh.vao); gl.drawArrays(gl.TRIANGLES,0,mesh.n);
     gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.blendEquation(gl.FUNC_ADD);
     gl.useProgram(CP.P); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tex); gl.uniform1i(CP.u('uT'),0);
     gl.bindVertexArray(cquad); gl.drawArrays(gl.TRIANGLES,0,6);
    };
    const coasts=(front,mode,pressure,rgb,a,lw)=>{ for(const [m,w] of [[M.out,cw.out],[M.in,cw.in],[M.sea,cw.sea]]) lineSet(front,mode,pressure,rgb,m,a*w,lw); };
    const kz=clamp((sv[2]+.22)/.44,0,1), lit=kz*kz*(3-2*kz);
    const dA=x=>Math.min(1,1-Math.pow(1-x,S.dayA)), nA=x=>Math.min(1,1-Math.pow(1-x,S.nightA));
    const steps=Math.max(1,Math.round(soft*v.layers));
    let wsum=0; for(let k=0;k<steps;k++) wsum+=.55+.45*(steps>1?k/(steps-1):0);
    const hl=Math.hypot(sv[0],sv[1],sv[2]+1), half=hl>1e-5?[sv[0]/hl,sv[1]/hl,(sv[2]+1)/hl]:[0,0,1];
    const surf=pass=>{
     gl.useProgram(SP.P); const u=SP.u;
     gl.uniform4f(u('uC'),v.CX,v.CY,v.R,pass===2?1:0); gl.uniform2f(u('uWH'),v.W,v.H);
     gl.uniform1f(u('uGr'),LM.ok?1:0); gl.uniform1f(u('uDark'),v.dark?1:0); gl.uniform1f(u('uSea'),cw.sea);
     gl.uniformMatrix3fv(u('uM'),false,mat); gl.uniform4f(u('uLBox'),...LM.box);
     gl.uniform1i(u('uLandW'),1); gl.uniform1i(u('uLandS'),2); gl.uniform1i(u('uNoise'),3);
     if(LM.ok) for(let i=0;i<3;i++){ gl.activeTexture(gl.TEXTURE1+i); gl.bindTexture(gl.TEXTURE_2D,LM.tex[i]); }
     const V=v.clouds, on=V&&heap&&LM.ok&&V.k>0, Q=on&&V.keep;
     const at=(n,x)=>gl.uniform3f(u(n),x?x.x:0,x?x.y:0,x?x.z:0);
     gl.uniform1f(u('uVk'),on?V.k:0); gl.uniform1f(u('uVa'),Q?Q.a:0); gl.uniform4f(u('uVq'),Q?Q.mid.x:0,Q?Q.mid.y:0,Q?Q.mid.z:0,Q?Q.half:1);
     at('uS1',Q&&Q.e1); at('uS2',Q&&Q.e2); at('uKp',Q&&Q.at); gl.uniform1i(u('uHeap'),5); gl.uniform1i(u('uSheet'),6); gl.uniform1i(u('uLobe'),7);
     if(Q){
      gl.activeTexture(gl.TEXTURE6); if(!sheet) sheet=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,sheet);
      if(sent!==Q.px){ sent=Q.px; const m=Math.sqrt(Q.px.length/4); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,m,m,0,gl.RGBA,gl.UNSIGNED_BYTE,Q.px);
       for(const [k,x] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,x); }
     }
     if(on){ gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D,heap); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D,lobes); }
     gl.activeTexture(gl.TEXTURE0);
     gl.uniform1f(u('uH'),bh); gl.uniform1f(u('uDpr'),dpr); gl.uniform1f(u('uPass'),pass);
     gl.uniform3f(u('uSv'),sv[0],sv[1],sv[2]);
     gl.uniform4f(u('uBase'),...rgbOf(S.base||'0,0,0'),S.baseA>0?Math.min(1,S.baseA):0);
     gl.uniform2f(u('uHi'),v.CX+sv[0]*v.R*.6*lit, v.CY-sv[1]*v.R*.6*lit);
     gl.uniform3fv(u('uLit'),rgbOf(S.lit)); gl.uniform3fv(u('uLitMid'),rgbOf(S.litMid)); gl.uniform3fv(u('uLitEdge'),rgbOf(S.litEdge));
     gl.uniform3f(u('uDayA'),dA(.22+.28*lit),dA(.15),dA(S.dayEdge));
     gl.uniform3fv(u('uNightBg'),rgbOf(S.nightBg)); gl.uniform3fv(u('uNG0'),rgbOf(S.nightG0));
     gl.uniform3fv(u('uNG1'),rgbOf(S.nightG1)); gl.uniform3fv(u('uNG2'),rgbOf(S.nightG2));
     gl.uniform3f(u('uNightA'),Math.min(1,1-Math.pow(.66,S.nightA)),nA(.22),nA(.10));
     gl.uniform1f(u('uSteps'),steps); gl.uniform1f(u('uNorm'),steps>1?v.nightMul*steps/wsum:1);
     const la=.45*(1-soft);
     gl.uniform4f(u('uTerm'),...rgbOf(S.termLine),la>.02?la:0);
     gl.uniform4f(u('uRim'),...rgbOf(S.rim),.45);
     gl.uniform4f(u('uAtmo'),...rgbOf(S.atmo),Math.abs(sv[2])<.999?1:0);
     gl.uniform3f(u('uHalf'),...half); gl.uniform1f(u('uSheen'),v.sheen||0);
     gl.uniform3fv(u('uMBase'),v.dark?[68,85,107]:[155,170,181]); gl.uniform3fv(u('uMNight'),v.dark?[19,25,39]:[105,119,143]);
     gl.uniform3fv(u('uMGain'),v.dark?[125,120,107]:[75,66,42]);
     gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES,0,6);
    };
    const sheen=v.sheen||0;
    if(LM.ok&&Math.hypot(Math.max(v.CX,v.W-v.CX),Math.max(v.CY,v.H-v.CY))>v.R) surf(2);   // page still shows round the ball
    coasts(false,0,false,'84,90,104',.16,.8);                       // back coasts, no grid in Pencil World
    surf(0);                                                         // film + material
    lineSet(true,2,true,'40,45,56',M.marks,.112*sheen,.57);          // graphite
    lineSet(true,1,true,'182,192,204',M.marks,.027*sheen,.45);
    coasts(true,0,true,S.dayInk,(LM.ok?.46:.25)*.94,LM.ok?1:.85);
    coasts(true,1,true,S.nightCoast,.33*.94,.9);
    surf(1);                                                         // terminator, rim, atmosphere
    gl.bindVertexArray(null);
   }
   return R;
  }catch(e){ return null; }
 }

 // Small seeded random: the noise table is the same on every device.
 function lcg(s){ s>>>=0; return ()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296; }
 const api={viewMatrix,coastWeights,packLines,wantsGL,reviver,pencilWeight,widthStep,drawCached,create};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftGLGlobe=api;
})(typeof globalThis!=='undefined'?globalThis:this);
