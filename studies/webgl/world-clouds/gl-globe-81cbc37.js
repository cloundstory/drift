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
 function wantsGL(search){return new URLSearchParams(search||'').get('gl')==='1';}

 // Pencil pressure, as DriftStudyLines.createPainter computes it.
 function pencilWeight(v){ return v.pencilWeight!=null ? v.pencilWeight : .98+.15*Math.sin(v.x*18+v.y*13+v.z*7)+.06*Math.sin(v.z*31-v.y*19+v.x*11); }
 function widthStep(w){ return w<.90 ? .76 : w<1.07 ? .95 : 1.13; }
 // The one call Pencil World's G.sphere makes: true = drawn by GL, false = take the canvas path this frame.
 function drawCached(slot,key,viewFn,ctx,W,H){
  if(slot.r===undefined) slot.r=slot.make();
  // isLost(): the loss can land before its webglcontextlost event does
  if(slot.r&&(slot.r.lost||(slot.r.isLost&&slot.r.isLost()))){ slot.r=null; slot.key=null; }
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
 const SURF_FS=HEAD+`
 uniform vec4 uC; uniform float uH, uDpr, uPass;
 uniform vec3 uSv;                       // sun in view space (rotated)
 uniform vec4 uBase;                     // rgb, a
 uniform vec2 uHi; uniform vec3 uLit, uLitMid, uLitEdge; uniform vec3 uDayA;   // day gradient stops' alpha
 uniform vec3 uNightBg, uNG0, uNG1, uNG2; uniform vec3 uNightA;                // flat alpha, g0, g1
 uniform float uSteps, uNorm, uSpread, uDayLap;
 uniform vec4 uTerm; uniform vec4 uRim; uniform vec4 uAtmo;
 uniform vec3 uHalf, uMBase, uMNight, uMGain; uniform float uSheen;          // Pencil World material
 uniform mat3 uM; uniform sampler2D uLandW, uLandS; uniform vec4 uLBox; uniform sampler2D uNoise; uniform float uGr, uSea, uDark;   // the letter view's land and sea
 out vec4 o;
 vec4 over(vec4 dst, vec3 rgb, float a){ return vec4(rgb*a,a)+dst*(1.-a); }
 vec3 nrm(vec2 q){ float r2=dot(q,q); return r2<1. ? vec3(q,sqrt(1.-r2)) : vec3(q/sqrt(r2),0.); }
 float sstep(float k){ return k*k*(3.-2.*k); }
 // smooth value noise from a 256-cell table: one fetch, and neighbouring cells share their corners exactly
 float vn(vec2 p){ vec2 i=floor(p),f=p-i; return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).r; }
 float vn3(vec3 p){ float i=floor(p.z),f=p.z-i; vec2 z=vec2(37.,17.); return mix(vn(p.xy+z*i),vn(p.xy+z*(i+1.)),f*f*(3.-2.*f)); }
 // the letter view's pencil strokes: spacing steps by octave, so it stays ~sp px at any zoom; each stroke breaks and wanders
 float stk(vec2 q,float sc,float w,float lw){ float x=q.y/sc+(vn(q/(sc*vec2(9.,5.)))-.5)*1.1,id=floor(x),v=abs(fract(x)-.5)*sc/w;
  return (1.-smoothstep(lw,lw+.8,v))*smoothstep(.28,.5,vn(vec2(q.x/(sc*7.)+id*17.3,id*3.1))); }
 float pen2(vec2 q,float sp,float lw){ float w=max(length(vec2(dFdx(q.y),dFdy(q.y))),1e-3)*uDpr,lv=log2(w*sp),fl=floor(lv);
  return mix(stk(q,exp2(fl),w,lw),stk(q,exp2(fl+1.),w,lw),smoothstep(.3,.7,fract(lv))); }
 // strokes are parallel cuts through the ball (km), so they bend with it: no seam, nothing jumps as it turns
 vec2 cut(vec3 n,vec3 al,vec3 ac){ return vec2(dot(n,al),dot(n,ac))*6371.; }
 vec4 ground(vec4 c, vec3 nv, float d){
  vec3 n=nv*uM; float dg=max(length(dFdx(n)),length(dFdy(n)))*57.29578;
  float la=asin(clamp(n.y,-1.,1.))*57.29578, lo=atan(n.x,n.z)*57.29578;
  vec2 sv=(vec2(lo,la)-uLBox.xy)/uLBox.zw; float e=min(min(sv.x,1.-sv.x),min(sv.y,1.-sv.y));
  float lw=textureLod(uLandW,vec2(lo/360.+.5,la/180.+.5),log2(dg*2048./360.)).r, ls=textureLod(uLandS,sv,log2(dg*2048./uLBox.z)).r;
  float lm=mix(lw,ls,e>0.?uSea:0.), land=smoothstep(.38,.62,lm);
  vec2 g1=cut(n,vec3(-.78,.55,.30),vec3(.33,.79,-.52)), g2=cut(n,vec3(.60,.62,-.50),vec3(-.42,.78,.46)), g3=cut(n,vec3(.96,0.,-.28),vec3(.05,.98,.17));
  float dy=smoothstep(-.12,.2,d), nw=1.-dy, limb=smoothstep(.02,.35,nv.z);
  float km=dg*111.*uDpr, bs=max(1.,km/5.);                                       // patches of tone grow with the view
  // turned off the axes and bent by a slower noise, so no patch shows the grid it came from
  vec3 w3=mat3(.36,.48,-.80,-.80,.60,0.,.48,.64,.60)*n*6371./bs; w3+=(vec3(vn3(w3/210.+11.),vn3(w3/210.+31.),vn3(w3/210.+57.))-.5)*150.;
  float big=vn3(w3/165.+7.)*.52+vn3(w3.yzx/74.+3.)*.31+vn3(w3.zxy/33.+19.)*.17, tn=smoothstep(.34,.72,big);
  // the page's haze takes part of the globe back to paper, so the washes start deeper than in the letter view
  vec3 sea=mix(vec3(.60,.735,.82),vec3(.52,.655,.82),uDark), lnd=mix(mix(vec3(1.0,.955,.83),vec3(.80,.845,.70),tn),mix(vec3(1.02,.94,.80),vec3(.76,.83,.75),tn),uDark);
  c.rgb*=mix(vec3(1.),mix(sea,lnd,land)*mix(1.,.82,uDark),dy);   // dark theme: a dimmer day, so the light text still reads
  vec3 nSea=vec3(.050,.072,.125), nLand=vec3(.128,.132,.138)*mix(1.05,.92,tn);
  c.rgb=mix(c.rgb,mix(c.rgb*mix(vec3(.80,.89,1.02),vec3(1.09,1.04,.95)*mix(1.03,.95,tn),land),mix(nSea,nLand,land)*c.a,uDark),nw*mix(1.,.85,uDark));
  // low sun: a band of its colour along the edge of the day
  float lowS=exp(-pow((d-.07)/.13,2.)), dawn=exp(-pow((d+.10)/.09,2.));
  c.rgb=mix(c.rgb,mix(vec3(1.,.74,.47),vec3(.80,.47,.24),uDark)*c.a,lowS*mix(.44,.40,uDark)*mix(.8,1.,land));
  c.rgb=mix(c.rgb,mix(vec3(.80,.62,.72),vec3(.32,.20,.30),uDark)*c.a,dawn*.30);
  float shore=1.-smoothstep(0.,.42,abs(lm-.5)); c.rgb*=1.-.20*shore*dy*limb;
  float p1=pen2(g1,5.5,.42)*(.3+.7*tn), p2=pen2(g2,7.,.4)*smoothstep(.62,.85,big), p3=pen2(g3,8.,.4)*smoothstep(.40,.68,vn(g3/vec2(700.,160.)/bs*3.));
  float pn=mix(p3*.42,max(p1*.52,p2*.42),land)*limb*(.45+.55*dy);
  vec3 ink=mix(mix(vec3(.24,.37,.50),vec3(.34,.34,.26),land),vec3(.62,.68,.78),uDark);
  c.rgb=mix(c.rgb,ink*c.a,pn*mix(.72,.36,uDark));
  return c;
 }
 // the sky round the ball: a watercolour wash laid in slanted strokes, warm where the sun stands, gone toward the page edge
 vec4 sky(vec2 p, vec2 q, float rpx, float R){
  float h=max(rpx-R,0.), far=h/(max(R,90.)*1.35); vec2 dir=q/max(length(q),1e-4), sd=uSv.xy/max(length(uSv.xy),1e-3);
  float side=dot(dir,sd)*smoothstep(.02,.35,length(uSv.xy)), low=1.-smoothstep(.15,.85,uSv.z), dayK=smoothstep(-.35,.45,uSv.z+side*.55);
  vec3 cool=mix(mix(vec3(.62,.67,.82),vec3(.66,.78,.90),dayK),mix(vec3(.13,.16,.29),vec3(.20,.29,.44),dayK),uDark);
  vec3 warm=mix(vec3(.98,.76,.56),vec3(.66,.38,.24),uDark);
  float w=smoothstep(.05,1.,side)*low; vec3 col=mix(cool,warm,w*exp(-far*1.1));
  vec2 hp=p+vec2(sin(p.y*.05)*3.,0.); float hx=abs(fract((hp.x*.62+hp.y*.78)/3.6)-.5), pen=1.-smoothstep(.1,.3,hx);
  float br=smoothstep(.25,.6,vn(vec2(p.x*.78-p.y*.62,(p.x*.62+p.y*.78)*.22)*.03+4.));
  float a=exp(-far*far*1.3)*(.34+.16*w)*(.62+.38*pen)*(.6+.4*br);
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
   // night: soft edge = layers, each a hard terminator shifted by its inset toward the night side
   vec2 u=vec2(-uSv.x,uSv.y);
   vec2 an=uC.xy+u*R; float tn=clamp(length(p-an)/(R*.95),0.,1.);
   vec3 ng; float na;
   if(tn<.6){ float k=tn/.6; ng=mix(uNG0,uNG1,k); na=mix(uNightA.y,uNightA.z,k); }
   else { float k=(tn-.6)/.4; ng=mix(uNG1,uNG2,k); na=mix(uNightA.z,0.,k); }
   for(int st=0; st<32; st++){
    if(float(st)>=uSteps) break;
    float tt=uSteps>1. ? float(st)/(uSteps-1.) : 0.;
    float inset=uSteps>1. ? uSpread*(1.-tt*(1.+uDayLap)) : 0.;
    float ga2=uSteps>1. ? min(1., uNorm/uSteps*(.55+.45*float(st)/max(uSteps-1.,1.))) : 1.;
    vec2 qs=vec2(p.x-u.x*inset-uC.x, uC.y-(p.y-u.y*inset))/R;   // G.paint moves the path by +u*inset (screen y down)
    if(dot(nrm(qs),uSv)<0.){ c=over(c,uNightBg,uNightA.x*ga2); c=over(c,ng,na*ga2); }
   }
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
   const R={canvas,lost:false,paint,isLost:()=>!!(gl.isContextLost&&gl.isContextLost())};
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
    const blur=soft*Math.min(v.R,Math.min(v.W,v.H)*.5)*.24;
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
     gl.uniform1f(u('uSpread'),blur*.9); gl.uniform1f(u('uDayLap'),v.dayLap);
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
 const api={viewMatrix,coastWeights,packLines,wantsGL,pencilWeight,widthStep,drawCached,create};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftGLGlobe=api;
})(typeof globalThis!=='undefined'?globalThis:this);
