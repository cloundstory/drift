/* MERGED into tools/gl-chase.js (23 Dec 2026); kept as a record. It applies only to gl-chase.js as of commit 3aed184.
   Study: more snow and storm in the chase view, and the chase view's own paper on the globe.
   patch(src) takes the text of tools/gl-chase.js and returns the study version, as DriftGLChaseNew. Every edit must match exactly once, so a change in the
   app's file is noticed here. api.createPaper(canvas) draws the same sheet (same cloth, same shader) seen from above, for the globe.
   Everything is drawn in the scene; nothing is laid over the finished picture. */
(function(root){
 'use strict';
 const E=[];const sub=(a,b)=>E.push([a,b]);

 /* ---------- what the sky holds ---------- */
 sub(`const sc=f.scene,sky=sc.sky||Model.horizonSky(undefined),`,
  `const sc=f.scene,sky0=sc.sky||Model.horizonSky(undefined),snowN=snowOf(sky0.code),sky=snowN?{...sky0,cumulus:[6,10],overcast:.85}:sky0,`);
 sub(` const dep=(g,file)=>`,` /* snowfall 0..1 by WMO code */
 const snowOf=c=>c===71||c===77?.55:c===73||c===85?.8:c===75||c===86?1:0;
 const FLAKES=(()=>{const r=lcg(90210);return Array.from({length:1700},()=>({x:r(),y:r(),z:r(),s:.7+.6*r(),p:r()*6.28}));})();
 const dep=(g,file)=>`);
 sub(`let W=0,H=0,DPR=1,`,`let SNK=0,SNC=0,SNP=0,STK=0,SX=0,SY=0,SZ=0,DRX=0;let W=0,H=0,DPR=1,`);
 sub(`INKB=0;rnd=lcg(seed^0x9e3779b9);`,`INKB=0;SNK=SNC=SNP=STK=0;rnd=lcg(seed^0x9e3779b9);`);
 sub(`sky.code>=95?.65:`,`sky.code>=95?.95:`);
 sub(`const elD=Math.asin(clamp(sE,-1,1))*DEG,PL=`,`const ez=(v,to,r)=>v+(to-v)*(1-Math.exp(-dt*r));SNK=ez(SNK,snowN,1.3);SNC=ez(SNC,snowN,.7);SNP=ez(SNP,snowN*.9,snowN?.35:.12);STK=ez(STK,sky.flash?1:0,1.3);
   const elD=Math.asin(clamp(sE,-1,1))*DEG,PL=`);
 sub(`   const nowS=nowMs/1000;`,`   {const dn=1-nightK*.8,a=STK*dn,b=SNK*dn;   /* storm: dark above, a pale strip left along the horizon. Snow: sky and ground close to one another */
    PL.zen=mixv(mixv(PL.zen,dark?[.06,.07,.10]:[.25,.30,.38],a*.92),dark?[.20,.22,.26]:[.79,.83,.87],b*.95);
    PL.hor=mixv(mixv(PL.hor,dark?[.25,.28,.32]:[.77,.79,.77],a*.7),dark?[.30,.33,.37]:[.93,.945,.955],b*.95);PL.wa=Math.min(1,PL.wa+.3*(a+b));
    S.paper=mixv(S.paper,PL.hor,Math.max(a,b)*.9);S.atmo=mixv(S.atmo,PL.hor,Math.max(a,b)*.8);}
   const nowS=nowMs/1000;`);

 /* ---------- ground and sky ---------- */
 sub(`uniform sampler2D uLandW,uLandS;`,`uniform float uSt,uSn,uGk;uniform vec2 uDr;uniform sampler2D uLandW,uLandS;`);
 sub(`haze=uHazeA*smoothstep(.18,1.,t/sqrt(EE-1.));}`,`haze=mix(uHazeA,.96,uSn*.8)*smoothstep(mix(.18,.06,uSn),mix(1.,.72,uSn),t/sqrt(EE-1.));}`);
 sub(`c=mix(c,ink*a,pn*mix(.62,.34,uDark));`,`c=mix(c,ink*a,pn*mix(.62,.34,uDark));
      vec2 gq=gp/uGk;
      if(uSt>.01){/* the shade of the storm travels over the ground, drawn in the same strokes as every other shade here */
        float cs=vn(gq*2.1+uDr)*.6+vn(gq*5.3+uDr*2.3)*.4,sd=uSt*smoothstep(.30,.60,cs);
        c*=mix(vec3(1),vec3(.78,.81,.86),uSt);c=mix(c,c*vec3(.56,.62,.74),sd);
        c=mix(c,mix(vec3(.13,.17,.27),vec3(.02,.03,.06),uDark)*a,max(pen2(gp,.62,4.2,.5)*sd*.42,pen2(gp,-.5,5.,.45)*smoothstep(.5,1.,sd)*.34)*(1.-far));
        c=mix(c,uFlashC*a,uFlash*.34*(1.-.5*sd));}
      if(uSn>.01){/* snow lies in patches that join; the ground's own strokes show in the gaps, and its edge is a pencil line */
        float sq=vn(gq*3.1+11.)*.42+vn(gq*8.7+2.)*.34+vn(gq*23.)*.24,th=mix(.86,.30,uSn),cv=smoothstep(th,th+.13,sq)*land;
        vec3 sw=mix(mix(vec3(.46,.52,.66),vec3(.965,.972,.985),dy),mix(vec3(.22,.26,.35),vec3(.68,.71,.77),dy),uDark);
        c=mix(c,c*vec3(.86,.90,.95),uSn*(1.-land));c=mix(c,sw*a,cv*.93);
        c=mix(c,mix(vec3(.45,.53,.66),vec3(.34,.40,.52),uDark)*a,(cv*(1.-cv)*4.*.30+pen2(gp,.62,8.,.4)*cv*smoothstep(.5,.75,vn(gq*4.+30.))*.30)*(1.-far));}`);
 sub(`wc=mix(wc,uSunCol,exp(-(1.-ca)*4.)*exp(-hgt*6.)*.6);`,`wc=mix(wc,uSunCol,exp(-(1.-ca)*4.)*exp(-hgt*6.)*.6*(1.-.8*uSt));
    /* the underside of the storm: a ragged ceiling low over the horizon */
    vec2 cq=vec2(px.x*.011,hgt*15.)+uDr*3.;float ceil0=uSt*smoothstep(.085,.17,hgt+.085*(vn(cq)-.5)+.035*(vn(cq*2.7+9.)-.5)),ceil1=ceil0*smoothstep(.35,.65,vn(cq*1.6+20.));`);
 sub(`float wa=uWash*(.76+.24*pen)*(1.-uNightK*.55);`,`float wa=uWash*(.76+.24*pen)*(1.-uNightK*.55);
    wc=mix(wc,mix(vec3(.33,.38,.47),vec3(.085,.095,.13),uDark),ceil0*.75);wc=mix(wc,mix(vec3(.17,.21,.30),vec3(.03,.035,.055),uDark),ceil1*(.35+.4*pen));wa=max(wa,ceil0*.95);`);
 sub(`gl.uniform1f(u.uWx,WXK*(1-nightK));`,`DRX+=dt*.035;gl.uniform1f(u.uSt,STK);gl.uniform1f(u.uSn,SNC);gl.uniform1f(u.uGk,Math.max(40,GEO.D0));gl.uniform2f(u.uDr,DRX,DRX*.4);gl.uniform1f(u.uWx,WXK*(1-nightK)*(1-.55*STK-.6*SNK));`);

 /* ---------- storm clouds, lightning, rain ---------- */
 sub(`body=.13+.04*R();`,`body=(sky.flash?.20:.13)+.05*R();`);
 sub(`c.giant?10+.42*WXK:c.dens`,`c.giant?10+Math.min(.86,(.42-.30*STK)*WXK+.74*SNK):c.dens`);
 sub(`min(.62,c.hz+.34*WXK)`,`min(.62+.26*SNK,c.hz+(.34-.22*STK)*WXK+.60*SNK)`);   /* far cloud sinks into the falling snow */
 sub(`gl.uniform3fv(c.uFill,CFILL);gl.uniform3fv(c.uFillDk,CFILLDK);`,`gl.uniform3fv(c.uFill,mixv(CFILL,dark?[.20,.22,.28]:[.66,.70,.76],STK*.8*(1-nk2)));gl.uniform3fv(c.uFillDk,mixv(CFILLDK,dark?[.08,.09,.13]:[.27,.31,.40],STK*.9*(1-nk2)));`);
 sub(`FLI*(dark?.5:.32):0;`,`FLI*(dark?.6:.55):0;`);
 sub(`FL.bolt=rnd()<.4?`,`FL.bolt=rnd()<.65?`);
 sub(`for(const st of dark?`,`for(const st of dark||STK>.4?`);
 sub(`gl.uniform3fv(LIN.u.uCol,dark?[.88,.86,1]:[.3,.26,.5]);`,`gl.uniform3fv(LIN.u.uCol,dark||STK>.4?[.96,.94,1]:[.3,.26,.5]);`);
 sub(`linData=new Float32Array(6*560)`,`linData=new Float32Array(6*1200)`);
 sub(`sprData=new Float32Array(8*800)`,`sprData=new Float32Array(8*2600)`);
 sub(`if(ns>=800||`,`if(ns>=2600||`);
 sub(`if(nl>=560||`,`if(nl>=1200||`);
 sub(`if(rainK>.05){const sx=rsx,cap=Math.round((MOBILE?240:330)*PERF.ql),nR=Math.min(cap,Math.round(50+190*clamp((rainK-.15)/6,0,1)));`,
  `if(rainK>.05){const gs=STK*(.5+.5*Math.sin(T*.9)*Math.sin(T*.37+1.)),sx=clamp(rsx*(1+.5*STK)+(rsx<0?-1:1)*(.10*STK+.22*gs),-1.1,1.1),cap=Math.round((MOBILE?240:330)*(1+1.4*STK)*PERF.ql),nR=Math.min(cap,Math.round((50+190*clamp((rainK-.15)/6,0,1))*(1+1.6*STK)));`);
 sub(`for(let i=0;i<nR;i++){const r=RAIN[i],L=LY[r.l],`,`for(let i=0;i<nR;i++){const r0=RAIN[i%340],r=i<340?r0:{x:(r0.x+.37)%1,y:(r0.y+.61)%1,l:r0.l,j:1-r0.j},L=LY[r.l],`);
 /* rain comes over in sheets */
 sub(`pushL(x,y,x+sx/n*len,y+len/n,ba*L[2],L[3]);}}`,`const wv3=Math.sin((x-sx*y)/W*4.2-T*1.7)+.6*Math.sin((x-sx*y)/W*9.1-T*2.6+1.),sh=1+STK*(-.62+1.05*smooth(-.7,.9,wv3));
      pushL(x,y,x+sx/n*len*(1+.5*STK),y+len/n*(1+.5*STK),ba*L[2]*sh*(1+.2*STK),L[3]*(1+.2*STK));}}`);

 /* ---------- snowfall: flakes stand in depth and the letter flies through them ---------- */
 sub(`   let nl=0;const pushL=`,`   const SNW=[];if(SNK>.02){const v=REDUCED?.25:1,gst=clamp((PO.w0.g-PO.sp0)/40,0,1),side=clamp(dot3(add(scl(eastV(lp.lat,lp.lng),PO.w0.e),scl(northV(lp.lat,lp.lng),PO.w0.n)),CH.right)/45,-1,1);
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
   let nl=0;const pushL=`);
 sub(`   /* จุด: แสงวาบ ต้นทาง ปลายทาง วงทองรอบจดหมาย */`,`   snowPass(false);
   /* จุด: แสงวาบ ต้นทาง ปลายทาง วงทองรอบจดหมาย */`);
 sub(`   gl.bindVertexArray(null);
   return true;`,`   snowPass(true);
   gl.bindVertexArray(null);
   return true;`);

 /* ---------- snow on the letter ---------- */
 sub(`uniform vec2 uCut;uniform vec4 uLt;out vec4 o;`,`uniform vec2 uCut;uniform vec4 uLt;uniform float uSnP,uCap;out vec4 o;`);
 sub(`  c=mix(c,c*vec3(.62,.67,.8),uNightP*.75);`,`  if(uSnP>.01){/* gathers along the upper edge, and lies in crumbs on the sheet */
    float ty=uCap>.5?1.-vUV.y:vUV.y,ed=uSnP*(.115+.035*sin(vUV.x*9.+uWSeed*7.)+.022*sin(vUV.x*23.+uWSeed*3.)),cap=1.-smoothstep(ed-.008,ed+.008,ty);
    vec2 sq=vUV*vec2(11.,15.),si=floor(sq),sc0=.5+(vec2(hp(si+uWSeed+1.3),hp(si+uWSeed+4.1))-.5)*.5;float sr=.13+.20*hp(si+uWSeed+8.7),sl0=length(fract(sq)-sc0),on=step(hp(si+uWSeed+2.9),uSnP*(.62-.45*ty));
    float cr=(1.-smoothstep(sr*.8,sr,sl0))*on,ln=max((1.-smoothstep(.004,.016,abs(ty-ed-.004))),(1.-smoothstep(.0,.06,abs(sl0-sr)))*on*.8);
    c=mix(c,mix(vec3(.985,.99,1.),vec3(.86,.89,.94),uDark)*(.9+.1*sh),max(cap,cr));c=mix(c,vec3(.44,.52,.66),ln*(1.-cap*.6)*.62);}
  c=mix(c,c*vec3(.62,.67,.8),uNightP*.75);`);
 sub(`gl.uniform1f(q.uBleed,INKB);`,`gl.uniform1f(q.uBleed,INKB);gl.uniform1f(q.uSnP,SNP);gl.uniform1f(q.uCap,1);`);

 /* ---------- the same sheet for the globe ---------- */
 const paper=(src)=>{const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b));return `
 function createPaper(cv){
  let gl=null;try{gl=cv.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true});}catch(e){}if(!gl)return {ok:false,draw(){return false;}};
  const Paper=dep('DriftPaperCloth','./gl-paper-cloth.js');
  ${cut('  function prog(vs,fs)','/* ---------- shaders, verbatim')}
  ${cut('const PAP=prog(','const CVS=')}
  ${cut('  const cloth=Paper.createCloth(1)','  const cld=instVAO(')}
  let ink=0,key=null,snow=0;
  /* o: {ctx,x,y,ps(height, px),dpr,dt,T,wind,gust,roll,pitch,wet,snow,dark,night,gold,light:[x,y,z],seed}. Seen from above, the writing the right way up. */
  return {ok:true,draw(o){
   if(gl.isContextLost())return false;if(key!==o.seed){key=o.seed;ink=snow=0;cloth.reset();}
   const S=Math.ceil(o.ps*2.1),D=Math.min(o.dpr,3),px=Math.round(S*D),q=PAP.u;if(cv.width!==px)cv.width=cv.height=px;
   cloth.step(Math.min(.05,o.dt),{wind:[o.wind,0,0],gust:o.gust,wet:o.wet,reduced:!!o.reduced});ink=Math.max(ink,o.wet);snow+=(o.snow*.9-snow)*(1-Math.exp(-o.dt*(o.snow?.35:.12)));
   gl.viewport(0,0,px,px);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(PAP.p);
   gl.uniform2f(q.uRes,S,S);gl.uniform2f(q.uPos,S/2,S/2);gl.uniform2f(q.uSize,o.ps*.72,o.ps);gl.uniform4f(q.uLt,o.light[0],o.light[1],o.light[2],o.gold);
   gl.uniform1f(q.uNightP,o.night);/* at this size full wet marks turn into dots, so they are held back */gl.uniform1f(q.uWet,o.wet*.38);gl.uniform1f(q.uBleed,ink*.35);gl.uniform1f(q.uSnP,snow);gl.uniform1f(q.uCap,0);gl.uniform1f(q.uWSeed,(o.seed%97)*.13);
   gl.uniform1f(q.uAng,Math.PI+o.roll);gl.uniform1f(q.uAlpha,1);gl.uniform1f(q.uDark,o.dark?1:0);gl.uniform1f(q.uBack,0);gl.uniform1f(q.uElev,1.2);gl.uniform1f(q.uRoll,o.tilt||0);gl.uniform1f(q.uPitch,o.pitch);
   gl.uniform1f(q.uFlat,0);gl.uniform1f(q.uShOff,0);gl.uniform2f(q.uShV,o.ps*.10,o.ps*.20);gl.uniform1f(q.uShA,.10);gl.uniform2f(q.uCut,-2,-1);
   gl.bindVertexArray(paper.vao);gl.bindBuffer(gl.ARRAY_BUFFER,paper.clb);gl.bufferSubData(gl.ARRAY_BUFFER,0,cloth.mesh());
   gl.uniform1f(q.uShadow,1);gl.drawElements(gl.TRIANGLES,paper.n,gl.UNSIGNED_SHORT,0);gl.uniform1f(q.uShadow,0);gl.drawElements(gl.TRIANGLES,paper.n,gl.UNSIGNED_SHORT,0);
   o.ctx.drawImage(cv,o.x-S/2,o.y-S/2,S,S);return true;}};
 }
`;};
 function patch(src){
  src=src.replace(/\r\n/g,'\n');
  for(const [a,b] of E){const n=src.split(a).length-1;if(n!==1)throw Error('weather study: '+n+' matches for '+a.slice(0,70));src=src.replace(a,()=>b);}
  const tail=' const api={create,landRings,';if(src.split(tail).length!==2)throw Error('weather study: api line');
  return src.replace(tail,()=>paper(src)+' const api={create,createPaper,snowOf,landRings,').replace('root.DriftGLChase=api;','root.DriftGLChaseNew=api;');
 }
 const api={patch};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftWeatherStudy=api;
})(typeof globalThis!=='undefined'?globalThis:this);
