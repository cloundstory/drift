# Frozen: all five looks are in tools/gl-chase.js since 22 Dec 2026. This builds only from the renderer of commit 029ae8b (pass its path).
# Builds gl-chase-look.js: the app renderer (tools/gl-chase.js) plus switchable look layers for before/after comparison.
# Usage (cwd = this folder): python -I build_look.py [path/to/gl-chase.js]
# Every change is a rep() on the app renderer, so the app file is never touched and an approved layer can be ported on its own.
# window.LOOK = {bank,wind,ground,light,paper: 0|1, land: Uint8Array mask}; all 0 = the app's picture.
import sys, pathlib
here = pathlib.Path.cwd()
src = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else here / '../../../tools/gl-chase.js'
s = src.read_text(encoding='utf8')
def rep(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90])
    s = s.replace(a, b)

rep(" 'use strict';\n", " 'use strict';\n const LOOK=root.LOOK||(root.LOOK={});\n")

# ---------- 1 bank: cloud masses on the horizon, fixed in compass bearing (so far away that the journey does not shift them) ----------
rep("  function buildClouds(f,sky,seed){", """  let BANK=[];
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
  function buildClouds(f,sky,seed){""")
rep("buildClouds(f,sky,seed);}\n", "buildClouds(f,sky,seed);buildBank(sky,seed);}\n")
rep("list.push({v,c,d});}\n    list.sort", """list.push({v,c,d});}
    if(LOOK.bank){const EL=Math.hypot(...CH.E),eg=nrm(CH.E),gLat=Math.asin(eg[1])*DEG,gLng=Math.atan2(eg[0],eg[2])*DEG,thH=Math.acos(1/EL),hf=Math.atan(W/2/CH.F)*DEG;
     for(const c of BANK){const db=((c.brg-CH.hdg+540)%360)-180;if(Math.abs(db)>hf*1.25+c.s*c.ax*DEG*1.3)continue;
      const p=destPoint(gLat,gLng,c.brg,thH*c.fr*ER),g=toXYZ(p.lat,p.lng),d=Math.hypot(...sub(g,CH.E));
      c.dens=10+Math.min(.62,c.hz+(LOOK.light?.34*WXK:0));c.r=c.s*d*ER;c.alt=c.r*c.ay*.4;const v=scl(g,1+c.alt/ER);list.push({v,c,d:Math.hypot(...sub(v,CH.E))});}}
    list.sort""")

# the bank is opaque (no see-through overlaps); distance shows as haze colour instead. dens >= 10 means "10 + haze amount"
rep("out vec2 vU;out float vR,vS,vA,vSh;flat out vec4 vT;", "out vec2 vU;out float vR,vS,vA,vSh,vHz;flat out vec4 vT;")
rep("vA=aK.z*fade;", "vHz=0.;vA=aK.z*fade;if(aK.z>=10.){vHz=aK.z-10.;vA=1.;}")
rep("precision highp float;in vec2 vU;in float vR,vS,vA,vSh;flat in vec4 vT;", "precision highp float;in vec2 vU;in float vR,vS,vA,vSh,vHz;uniform vec3 uHz;flat in vec4 vT;")
rep("float a=ia+fa*(1.-ia);\n  a*=vA;", "float a=ia+fa*(1.-ia);\n  if(vHz>0.){float hz=clamp(vHz+.35*smoothstep(ay*.25,-ay*.42,u.y),0.,1.);a=clamp(a/.97,0.,1.);col=mix(col,uHz*a,hz);}\n  a*=vA;")
rep("cloudLight(c);gl.uniform1f(c.uScr,0);", "cloudLight(c);gl.uniform3fv(c.uHz,mixv(mixv(PL.hor,dark?[.13,.15,.19]:[.44,.48,.54],LOOK.light?WXK*.9:0),dark?[.10,.12,.19]:[.34,.37,.5],nightK*.92));gl.uniform1f(c.uScr,0);")
# ---------- 2 wind: the study's 3D air streams (SEG mode 5 is already in the app shader; only the data was left out) ----------
rep("  const R={ok:true,lost:false,draw,", """  const ST={A:segVAO(new Float32Array(14),gl.DYNAMIC_DRAW),B:segVAO(new Float32Array(14),gl.DYNAMIC_DRAW),last:null,fade:1,gen:null,key:null};ST.A.count=ST.B.count=0;
  const setSt=(o,d)=>{gl.bindBuffer(gl.ARRAY_BUFFER,o.buf);gl.bufferData(gl.ARRAY_BUFFER,d,gl.DYNAMIC_DRAW);o.count=d.length/14;};
  function* streamGen(windAt,seed){
   const R=lcg(seed^0x2f6e2b1),N=Math.min(W,H)<700?84:130,Ue=nrm(CH.E),E=CH.E,right=CH.right,up=CH.up,bk=CH.rows[2],F=CH.F,aKm=CH.aKm,seeds=[];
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
  const R={ok:true,lost:false,draw,""")
rep("   const cl=drawClouds();\n", """   const windTick=()=>{const kk={h:CH.hdg,k:CH.k,p:prog,s:seed,w:W,hh:H},q=ST.key;
    const moved=!q||q.s!==kk.s||q.w!==W||q.hh!==H||Math.abs(((kk.h-q.h+540)%360)-180)>13||Math.abs(Math.log(kk.k/q.k))>.26||Math.abs(kk.p-q.p)>.02;
    if(moved&&!ST.gen){if(q&&q.s!==kk.s){ST.A.count=ST.B.count=0;ST.last=null;}ST.key=kk;ST.gen=streamGen(windAt,seed);}
    if(ST.gen){const t0=performance.now();let r;do{r=ST.gen.next();}while(!r.done&&performance.now()-t0<2.5);
     if(r.done){ST.gen=null;if(ST.last)setSt(ST.A,ST.last);setSt(ST.B,r.value);ST.last=r.value;ST.fade=0;}}
    ST.fade=Math.min(1,ST.fade+dt/1.1);};
   const windPass=side=>{if(!LOOK.wind)return;gl.useProgram(SEG.p);gl.uniform1f(s.uCutS,side);gl.uniform1f(s.uAirK,.85*Math.hypot(CH.aKm,CH.bKm)/ER);
    gl.uniform1f(s.uNearD,Math.max(CH.bKm*.3,CH.aKm*.45)*.8/ER);gl.uniform1f(s.uCut,Math.hypot(CH.aKm,CH.bKm)*1.05/ER);
    const wc=dark?[224/255,230/255,242/255]:mixv([84/255,90/255,104/255],[214/255,222/255,238/255],nk2*.85),k=dark?.42:.5+.1*nk2;
    if(ST.fade<1)drawSeg(ST.A,5,1,1,wc,wc,0,Math.max(.001,(1-ST.fade)*k));drawSeg(ST.B,5,1,1,wc,wc,0,Math.max(.001,ST.fade*k));gl.uniform1f(s.uCutS,0);};
   if(LOOK.wind)windTick();windPass(1);
   const cl=drawClouds();
   windPass(-1);
""")

# longer, fainter tails: air, not rain
rep("exp(-dh*(4.2-g*1.4))", "exp(-dh*(1.9-g*.5))")
rep("(.05+tl*(.40+inten*.35))", "(.05+tl*(.24+inten*.30))")
# ---------- 3 ground: real land/sea from the study's mask, watercolour tone + pencil strokes lying on the ground in perspective ----------
rep("uniform vec4 uSh[12];uniform int uShN;\n", """uniform vec4 uSh[12];uniform int uShN;
uniform sampler2D uLand;uniform float uGr,uLt2,uWx;uniform vec4 uLM;uniform vec2 uLL;
""")
rep("float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nvoid main(){\n  vec2 px=", """float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
/* pencil strokes on the ground: spacing steps by octave so it stays ~sp px apart at any distance; each stroke breaks and wanders */
float stk(vec2 q,float sc,float w,float lw){float x=q.y/sc+(vn(q/(sc*vec2(9.,5.)))-.5)*1.1,id=floor(x),v=abs(fract(x)-.5)*sc/w;
  float br=smoothstep(.28,.5,vn(vec2(q.x/(sc*7.)+id*17.3,id*3.1)));return (1.-smoothstep(lw,lw+.8,v))*br;}
float pen2(vec2 p,float an,float sp,float lw){float ca=cos(an),sa=sin(an);vec2 q=vec2(ca*p.x+sa*p.y,-sa*p.x+ca*p.y);float w=max(length(vec2(dFdx(q.y),dFdy(q.y))),1e-5)*uDpr,lv=log2(w*sp),fl=floor(lv),k=fract(lv);
  return mix(stk(q,exp2(fl),w,lw),stk(q,exp2(fl+1.),w,lw),smoothstep(.3,.7,k));}
void main(){
  vec2 px=""")
rep("    /* หมอก: ปิดฝั่งกลางวัน เปิดเป็นวงรอบจดหมาย", """    if(uPersp>.5)c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.80,.86,.90),uWx*.62)*(1.-.30*uWx);
    if(uGr>.5&&uPersp>.5){
      float la=asin(clamp(n.y,-1.,1.))*57.29578,lo=atan(n.x,n.z)*57.29578;vec2 muv=(vec2(lo,la)-uLM.xy)/uLM.zw;
      float inb=step(0.,muv.x)*step(muv.x,1.)*step(0.,muv.y)*step(muv.y,1.),lm=mix(1.,texture(uLand,muv).r,inb),land=smoothstep(.38,.62,lm);
      vec2 gp=vec2((lo-uLL.y)*cos(uLL.x*.0174533),la-uLL.x)*111.;float dy=smoothstep(-.12,.2,d),far=smoothstep(.25,1.,haze/max(uHazeA,1e-3));
      float big=vn(gp/140.+7.)*.6+vn(gp/52.+3.)*.4,tn=smoothstep(.34,.72,big);
      vec3 sea=mix(vec3(.78,.86,.91),vec3(.62,.80,1.06),uDark),lnd=mix(mix(vec3(1.0,.975,.90),vec3(.90,.915,.835),tn),mix(vec3(1.06,1.,.9),vec3(.84,.9,.86),tn),uDark);
      c*=mix(vec3(1),mix(sea,lnd,land),dy*.95+.05);
      float shore=(1.-smoothstep(0.,.42,abs(lm-.5)))*inb;c*=1.-.16*shore*dy;
      float pl1=pen2(gp,.62,6.,.42)*(.25+.75*tn),pl2=pen2(gp,-.5,7.5,.4)*smoothstep(.62,.85,big),ps1=pen2(gp,.04,9.,.4)*smoothstep(.42,.7,vn(gp*vec2(.012,.05)));
      float pn=mix(ps1*.30,max(pl1*.42,pl2*.34),land)*(1.-far)*(.15+.85*dy);
      vec3 ink=mix(mix(vec3(.26,.38,.50),vec3(.36,.36,.30),land),vec3(.62,.68,.78),uDark);c=mix(c,ink*a,pn*mix(.62,.34,uDark));
    }
    /* หมอก: ปิดฝั่งกลางวัน เปิดเป็นวงรอบจดหมาย""")
rep("   gl.bindVertexArray(surf);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);\n", """   gl.uniform1f(u.uGr,LOOK.ground&&LOOK.land?1:0);gl.uniform1i(u.uLand,5);gl.uniform4f(u.uLM,80,-5.5,39,36);gl.uniform2f(u.uLL,Math.round(lp.lat),Math.round(lp.lng));landTex();
   gl.bindVertexArray(surf);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
""")
rep("  const cloth=Paper.createCloth(1)", """  let LTX=null,LTD=null;
  function landTex(){gl.activeTexture(gl.TEXTURE5);if(!LTX)LTX=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,LTX);
   if(LTD!==(LOOK.land||1)){LTD=LOOK.land||1;const nx=LOOK.land?780:1,ny=LOOK.land?720:1,d=new Uint8Array(nx*ny).fill(255);if(LOOK.land)for(let i=0;i<ny;i++)for(let j=0;j<nx;j++)d[i*nx+j]=(LOOK.land[i*98+(j>>3)]>>(7-(j&7)))&1?255:0;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,nx,ny,0,gl.RED,gl.UNSIGNED_BYTE,d);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);}
   gl.activeTexture(gl.TEXTURE0);}
  const cloth=Paper.createCloth(1)""")

# ---------- 4 light: a real daytime sky (the tan rim at noon goes away), stars reach lower at night ----------
# storm giants take the same grey as the bank around them
rep("cldData[o+5]=c.dens;", "cldData[o+5]=LOOK.light&&c.giant?10+.42*WXK:c.dens;")
rep("glim=1-WXK*.6;\n", """glim=1-WXK*.6;
   if(LOOK.light){const dk=smooth(5,26,elD)*(1-WXK*.75);PL.zen=mixv(PL.zen,dark?[.13,.24,.42]:[.60,.74,.87],dk*.9);PL.hor=mixv(PL.hor,dark?[.33,.41,.52]:[.93,.95,.95],dk);PL.wa=Math.min(1,PL.wa+(dark?.18:.28)*dk+.12*gold*glim);
    const st=WXK*(1-nightK);PL.zen=mixv(PL.zen,dark?[.10,.12,.16]:[.40,.46,.53],st*.95);PL.hor=mixv(PL.hor,dark?[.20,.23,.27]:[.68,.70,.70],st*.95);PL.wa=Math.min(1,PL.wa+.45*st);
    S.atmo=mixv(S.atmo,PL.hor,st);S.paper=mixv(S.paper,PL.hor,st*.8);
    S.atmo=mixv(S.atmo,dark?[.42,.5,.6]:[.93,.94,.92],dk);S.paper=mixv(S.paper,PL.hor,dk*.7);}
""")
rep("low=1-smooth(0,.4,alt)", "low=1-smooth(0,LOOK.light?.16:.4,alt)")
rep("smooth(-.03,.1,alt)*tw,r=.55", "smooth(-.03,LOOK.light?.05:.1,alt)*tw,r=(LOOK.light?.75:.55)")

rep("vec3(.1,.11,.17),uDark),exp(-hgt*9.)*.6);", "vec3(.1,.11,.17),uDark),exp(-hgt*9.)*.6);if(uLt2>.5)nc=mix(nc,mix(vec3(.50,.52,.66),vec3(.20,.23,.35),uDark),exp(-hgt*13.)*.85);")
rep("gl.uniform1f(u.uGr,", "gl.uniform1f(u.uLt2,LOOK.light?1:0);gl.uniform1f(u.uWx,LOOK.light?WXK*(1-nightK):0);gl.uniform1f(u.uGr,")
# ---------- 5 paper: a little larger, shadow with a soft pencil edge ----------
rep("paperPx=()=>clamp(W*.19,60,96)*Math.pow(1/CH.k,.6);", "paperPx=()=>clamp(W*.19,60,96)*(LOOK.paper?1.28:1)*Math.pow(1/CH.k,.6);")
rep("uniform float uAlpha,uShadow,uDark,uBack,", "uniform float uSoft,uAlpha,uShadow,uDark,uBack,")
rep("*smoothstep(uCut.x,uCut.y,gl_FragCoord.y);", """*smoothstep(uCut.x,uCut.y,gl_FragCoord.y);
    if(uSoft>.5){vec2 e=min(vUV,1.-vUV);float ed=smoothstep(0.,.3,e.x)*smoothstep(0.,.26,e.y),h=abs(fract((gl_FragCoord.x*.55+gl_FragCoord.y*.83)/7.5)-.5);a*=ed*(1.55+1.5*(1.-smoothstep(.1,.24,h)));}""")
rep("gl.uniform1f(q.uShadow,1);", "gl.uniform1f(q.uSoft,LOOK.paper?1:0);gl.uniform1f(q.uShadow,1);")
(here / 'gl-chase-look.js').write_text('/* GENERATED by build_look.py from tools/gl-chase.js. Do not edit. */\n' + s, encoding='utf8', newline='\n')
print('ok', len(s))
