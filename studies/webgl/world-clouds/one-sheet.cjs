'use strict';
// Kept as the record of the sample; it patches index.html of commit 01a90da. The app has had this since then (tools/gl-globe.js, oneSheet).
// Sample: the letter's weather and the world's cloud as ONE sheet. patch(html) -> the app with window.__one = true/false.
// Before, two sheets lay on each other. Here the letter's map (rain, snow, storm, cloud) joins the world's amount of cloud first;
// then one height, one shade, one rim, one set of strokes. The letter's own canvas keeps only what falls: rain, snow, lightning.
const GLSL=` uniform float uGold, uMoon;   // uMoon: an indigo, moonlit night. Light theme only; the dark theme's night is already deep blue
 // the low sun over the ground: honey, gold, rose, violet as d (sine of the sun's height) falls. Evening is deeper and more orange, morning paler and pinker
 float nightOf(float d){ return 1.-smoothstep(-.30,.08,d); }
 vec4 twilight(vec3 n, float d){
  vec3 e=normalize(vec3(n.z,0.,-n.x)+1e-5); float ev=smoothstep(-.30,.30,-dot(e,uSv*uM));
  vec3 c=mix(mix(vec3(.58,.59,.76),vec3(.50,.46,.62),ev),mix(vec3(.95,.74,.69),vec3(.93,.62,.45),ev),smoothstep(-.24,-.06,d));
  c=mix(c,mix(vec3(1.,.82,.60),vec3(1.,.74,.40),ev),smoothstep(-.13,.03,d)); c=mix(c,mix(vec3(1.,.91,.70),vec3(1.,.84,.54),ev),smoothstep(.05,.24,d));
  return vec4(c*mix(vec3(1.),vec3(.84,.76,.74),uDark),smoothstep(-.34,-.02,d)*(1.-smoothstep(.06,.50,d))); }
 uniform float uOne; uniform sampler2D uSheet, uLobe; uniform vec3 uS1, uS2, uKp;   // one sheet: on, the letter's map, its axes, where the letter is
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
  float rain=s.r*(1.-s.g), wet=clamp(max(s.r*.80+s.b*.45,smoothstep(.72,1.,f.y)*.14),0.,1.), dry=1.-smoothstep(.03,.34,max(wet,s.g*.5));
  float k=uVk*limb, opn=mix(.30,1.,smoothstep(12.,44.,acos(clamp(dot(n,uKp),-1.,1.))*uC.z));
  float h=f.x, m=smoothstep(-.04,.27,h), sh=smoothstep(.02,.36,fs.x)*(1.-m), rl=fs.x-fb.x;
  float lit=smoothstep(.02,.21,-rl)*m, dim=smoothstep(.02,.24,rl)*m, rim=smoothstep(.0,.16,h)*(1.-smoothstep(.16,.44,h))*smoothstep(.02,.16,h-fl.x);
  vec3 ax=vec3(-.280,-.574,.770); float off=1.-smoothstep(.72,.93,abs(dot(n,ax))), st=pen2(cut(n,vec3(.940,0.,.342),ax),3.2,.42)*off, sg=pen2(cut(n,vec3(-.78,.55,.30),vec3(.33,.79,-.52)),3.4,.40);
  vec3 ash=mix(vec3(.40,.45,.53),vec3(.52,.57,.66),lt), slate=mix(mix(vec3(.29,.36,.50),vec3(.27,.24,.42),s.b),vec3(.50,.58,.74),lt), hand=mix(slate,ash,dry);
  float mo=uMoon*(1.-smoothstep(-.30,-.02,d));   // how far into the moonlit night
  #define LAY1(col,al) c.rgb=mix(c.rgb,(col)*c.a,clamp((al)*k,0.,1.))
  #define GL(x,g) mix(x,tw.rgb*1.04,tw.a*(g))
  LAY1(mix(vec3(.24,.29,.38),vec3(.03,.05,.10),lt),(sh*.21+sh*sg*.35)*opn);
  LAY1(GL(mix(vec3(.985,.985,.975),vec3(.62,.68,.78),lt),.20),smoothstep(.06,.55,f.y)*mix(.32,.17,lt)*mix(1.,.6,w));
  LAY1(GL(mix(mix(vec3(.99,.988,.975),vec3(.64,.715,.835),wet),mix(mix(vec3(.62,.71,.88),vec3(.66,.71,.80),uDark),mix(vec3(.24,.37,.66),vec3(.40,.49,.66),uDark),wet),lt),mix(.18,.12,wet)),m*opn*mix(mix(.70,.64,wet),mix(.90,.84,wet),smoothstep(.38,.82,f.y)));
  LAY1(GL(mix(vec3(1.,.998,.985),mix(vec3(.74,.80,.89),mix(vec3(.55,.69,.93),vec3(.68,.76,.89),uDark),wet),lt),.36)*mix(vec3(1.),vec3(1.30,1.24,1.12),mo),lit*opn*mix(mix(.95,.62,lt),.95,mo)*(1.-.25*s.b));
  LAY1(mix(mix(mix(vec3(.36,.45,.63),vec3(.10,.17,.36),lt),mix(vec3(.54,.57,.62),vec3(.24,.29,.40),lt),dry),mix(vec3(.55,.40,.56),vec3(.36,.27,.44),uDark),tw.a*.55),dim*opn*mix(mix(.62,.38,dry),.74,mo));
  LAY1(hand,(dim*mix(.55,.50,dry)+m*mix(.10,.06,dry))*st*opn);
  LAY1(mix(mix(vec3(1.,.998,.985),vec3(.80,.86,.95),lt),vec3(1.,.90,.68),tw.a*.85)*mix(vec3(1.),vec3(1.22,1.16,1.06),mo),rim*opn*mix(mix(.80,.36,lt),.95,mo));
  return c;
 }
`;
// round lobes of a cloud top, 32 x 32 of them that tile, drawn once
const LOBE=`uniform sampler2D uV; out vec4 o;
 float h12(vec2 p){ p=mod(p,32.); vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
 void main(){ vec2 p=gl_FragCoord.xy/32., i=floor(p); float m=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=i+vec2(x,y); vec2 c=g+.5+.76*(vec2(h12(g),h12(g+17.))-.5); m=min(m,length(p-c)/(.62+.25*h12(g+5.))); }
  o=vec4(clamp((2.-m)*.5,0.,1.),0.,0.,1.); }`;
exports.patch=html=>{
  const once=(a,b)=>{const n=html.split(a).length-1;if(n!==1)throw Error('one-sheet: '+n+' matches: '+a.slice(0,70));html=html.replace(a,()=>b);};
  // the globe
  once(' vec4 ground(vec4 c, vec3 nv, float d){',GLSL+' vec4 ground(vec4 c, vec3 nv, float d){');
  once('  if(uVk>0.){\n','  if(uVk>0.&&uOne>.5) return oneSheet(c,n,d,dg,limb);\n  if(uVk>0.){\n');
  once('hquad=quadFor(HP); }',`hquad=quadFor(HP);
       const LP=prog(HEAP_VS,HEAD+\`${LOBE}\`), lq=quadFor(LP), fb=gl.createFramebuffer(), t=R.lobe=tex(gl.TEXTURE7,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
       gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1024,1024,0,gl.RED,gl.UNSIGNED_BYTE,null); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
       gl.viewport(0,0,1024,1024); gl.disable(gl.BLEND); gl.useProgram(LP.P); gl.bindVertexArray(lq); gl.drawArrays(gl.TRIANGLES,0,6); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.deleteFramebuffer(fb); }`);
  once('     if(on){ gl.activeTexture(gl.TEXTURE5);',`     const O=Q&&Q.px; gl.uniform1f(u('uOne'),O?1:0); gl.uniform1i(u('uSheet'),6); gl.uniform1i(u('uLobe'),7); if(O){ gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D,R.lobe); }
     if(O){ gl.activeTexture(gl.TEXTURE6); if(!R.sheet){ R.sheet=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,R.sheet); for(const [k,x] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,x); }
      gl.bindTexture(gl.TEXTURE_2D,R.sheet); if(R.sent!==Q.px){ R.sent=Q.px; const m=Math.sqrt(Q.px.length/4); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,m,m,0,gl.RGBA,gl.UNSIGNED_BYTE,Q.px); }
      for(const [k,x] of [['uS1',Q.e1],['uS2',Q.e2],['uKp',Q.at]]) gl.uniform3f(u(k),x.x,x.y,x.z); }
     if(on){ gl.activeTexture(gl.TEXTURE5);`);
  // the app hands the letter's map over (also when its sky is clear: the clouds round it still need heaps of its size)
  once("  return {k,keep,key:':c'+no+':'+k+(keep?':'+selected+':'+a:'')};",`  if(window.__one&&F&&F.mid){
    const q=v=>Math.round(v*400), b=Math.round(S.mix*8)/8, from=S.from&&S.from.mid&&b<1?S.from:null, id=':'+selected+':'+X.no+':'+b+':'+S.field.px.length;
    let px=F.px; if(from){ if(X.mk!==b||X.mf!==F){ X.mk=b; X.mf=F; X.mp=F.px.map((v,i)=>from.px[i]+(v-from.px[i])*b); } px=X.mp; }
    if(X.lf!==F){ X.lf=F; X.ln=(X.ln||0)+1; }
    const L1=S.letter||{x:0,y:0,z:0};
    return {k,keep:{mid:F.mid,half:F.half,a:S.from?1:b,px,e1:F.e1,e2:F.e2,at:L1},key:':1c'+no+':'+k+id+':'+X.ln+':'+q(L1.x)+','+q(L1.y)+','+q(L1.z)};
  }
`+"  return {k,keep,key:':c'+no+':'+k+(keep?':'+selected+':'+a:'')};");
  // day turns to night over an angle on the ground, not over a number of pixels, so the edge stays soft at any zoom
  once('    if(dot(nrm(qs),uSv)<0.){ c=over','    if(uGold>.5||dot(nrm(qs),uSv)<0.){ c=over');
  once('   for(int st=0; st<32; st++){','   vec4 dayC=c;\n   for(int st=0; st<32; st++){');
  once('   // material (createSurface',"   if(uGold>.5) c=mix(dayC,c,nightOf(dot(nrm(q),uSv)));\n   // material (createSurface");
  once('float dy=smoothstep(-.12,.2,d), nw','float dy=uGold>.5?smoothstep(-.28,.24,d):smoothstep(-.12,.2,d), nw');
  once('  c.rgb=mix(c.rgb,mix(vec3(1.,.74,.47),vec3(.80,.47,.24),uDark)*c.a,lowS',`  if(uGold>.5){ vec4 tw=twilight(n,d); float lum=dot(c.rgb,vec3(.3,.6,.1))/max(c.a,.01); c.rgb=mix(c.rgb,tw.rgb*c.a*mix(.58,1.10,smoothstep(.15,.85,lum)),clamp(tw.a*(.50+.34*big)*mix(mix(.92,.50,smoothstep(250.,900.,uC.z)),1.,land),0.,1.)); /* close up the water keeps its blue, so the coast still reads */ }
  if(uMoon>.5){ float dp=1.-smoothstep(-.34,.02,d); c.rgb=mix(c.rgb,mix(vec3(.045,.095,.285),vec3(.300,.290,.375)*mix(1.08,.92,tn),land)*c.a,dp*.80); }
  if(uGold<.5) c.rgb=mix(c.rgb,mix(vec3(1.,.74,.47),vec3(.80,.47,.24),uDark)*c.a,lowS`);
  once('  c.rgb=mix(c.rgb,mix(vec3(.80,.62,.72)','  if(uGold<.5) c.rgb=mix(c.rgb,mix(vec3(.80,.62,.72)');
  once('  vec3 warm=mix(vec3(.98,.76,.56),vec3(.66,.38,.24),uDark);','  vec3 warm=uGold>.5?mix(vec3(1.,.76,.43),vec3(.80,.48,.25),uDark):mix(vec3(.98,.76,.56),vec3(.66,.38,.24),uDark);');
  once('*(.34+.16*w)*','*(.34+(uGold>.5?.34:.16)*w)*');
  once("     gl.uniform1f(u('uVk'),","     gl.uniform1f(u('uGold'),v.gold?1:0); gl.uniform1f(u('uMoon'),v.moon&&!v.dark?1:0); gl.uniform1f(u('uVk'),");
  once("()=>({clouds,","()=>({clouds,gold:window.__one,moon:window.__one&&window.__night!==false,");
  once("+(clouds?clouds.key:'')","+(window.__one?':g'+(window.__night!==false):'')+(clouds?clouds.key:'')");
  // the night put back over the haze: worked out for each small cell from the sun's height. The old one is a cut shape softened by canvas blur, which not every phone has
  once('  restoreNight(ctx,hole){\n',`  restoreNight(ctx,hole){
    if(window.__one&&GL_VIEW) return this.softNight(ctx,hole);
`);
  once('  restoreNight(ctx,hole){\n',`  moonlit(){ return !!(window.__one&&window.__night!==false&&GL_VIEW&&CFG.FOG>.3); },   // the dark theme's haze is .18
  softNight(ctx,hole){
    const moon=this.moonlit();
    const S=6,w=Math.ceil(this.W/S)+1,h=Math.ceil(this.H/S)+1,{CX,CY,R}=this,sun=this.rotate(sunVec()),ea=this.rotate({x:0,y:1,z:0});
    const X=this._sn||(this._sn={cv:document.createElement('canvas')}),key=[w,h,CX,CY,R,sun.x,sun.y,ea.x,ea.y,hole?[hole.x,hole.y,hole.r]:'',SKIN.nightBg,CFG.FOG,moon].join();
    if(X.key!==key){ X.key=key; if(X.cv.width!==w||X.cv.height!==h){X.cv.width=w;X.cv.height=h;}
      const c=X.cv.getContext('2d'),im=c.createImageData(w,h),D=im.data,nb=moon?[30,48,108]:SKIN.nightBg.split(',').map(Number),na=moon?.52:Math.min(1,1-Math.pow(.66,SKIN.nightA)),ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){ let x=(i*S-CX)/R,y=(CY-j*S)/R; const l=Math.hypot(x,y); if(l>1.2)continue; if(l>.999){x*=.999/l;y*=.999/l;}
        const d=x*sun.x+y*sun.y+Math.sqrt(Math.max(0,1-x*x-y*y))*sun.z, n=(1-ss(-.30,.08,d))*na, g=ss(-.30,-.05,d)*(1-ss(.05,.34,d))*(R>600?.24:.42), k=n+g; if(k<.004)continue;
        let o=1; if(hole){const q=Math.hypot(i*S-hole.x,j*S-hole.y)/hole.r;o=clamp((q-(1-CFG.FOG_SOFT))/CFG.FOG_SOFT,0,1);}
        const p=(j*w+i)*4,m=ss(-.12,.06,d); D[p]=(nb[0]*n+(206+46*m)*g)/k; D[p+1]=(nb[1]*n+(150+42*m)*g)/k; D[p+2]=(nb[2]*n+(136-18*m)*g)/k; D[p+3]=255*Math.min(1,k)*o*CFG.FOG; }
      c.putImageData(im,0,0); }
    ctx.save(); ctx.beginPath(); ctx.arc(CX,CY,R,0,6.2832); ctx.clip(); ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
    ctx.drawImage(X.cv,-S/2,-S/2,w*S,h*S); ctx.restore();
  },
  restoreNight(ctx,hole){
`);
  // the thin veil over the night was the colour of paper, which greys it: by moonlight it is a pale blue
  once("    const lift=SOFT*0.10; ","    const moon=this.moonlit(),LC=moon?'142,166,224':SKIN.lift,lift=SOFT*0.10; ");
  once("'rgba('+SKIN.lift+','+lift.toFixed(3)","'rgba('+LC+','+lift.toFixed(3)"); once("'rgba('+SKIN.lift+','+(lift*.62)","'rgba('+LC+','+(lift*.62)"); once("'rgba('+SKIN.lift+',0)'","'rgba('+LC+',0)'");
  // city lights a little warmer, to answer the gold of the evening
  once('    const s=sunVec(), band=this.band();\n    for(let i=0;i<CITY','    const s=sunVec(), band=this.band(), moon=this.moonlit(), CG=moon?"244,166,72":SKIN.cityGlow, CD=moon?"255,212,132":SKIN.cityDot;\n    for(let i=0;i<CITY');
  once("'rgba('+SKIN.cityGlow+','+Math.min(.5,a*.55)","'rgba('+CG+','+Math.min(.5,a*(moon?.68:.55))"); once("'rgba('+SKIN.cityGlow+',0)'","'rgba('+CG+',0)'"); once("'rgba('+SKIN.cityDot+','","'rgba('+CD+','");
  // the letter's canvas: only what falls
  once('uniform float uR,uDpr,uT,uHalf,','uniform float uOnly,uR,uDpr,uT,uHalf,');
  once('  /* rain leans with the wind;','  if(uOnly>.5)c=vec4(0);\n  /* rain leans with the wind;');
  once("for(const [k,v] of [['uR',G.R],","for(const [k,v] of [['uOnly',window.__one&&WORLD_CLOUDS.no?1:0],['uR',G.R],");
  return html;
};
