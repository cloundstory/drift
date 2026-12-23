/* Study: weather that lies ON the globe, as the old shading did, drawn per pixel instead of stroke by stroke.
   look 'a' = living coloured shading, 'b' = cloud sheets seen from above. Injected into the app by try.html; not part of the app. */
(()=>{
'use strict';
const N=96,SPAN=1.15,FULL=(2*SPAN/N/.16)**2*48;
const VS=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
const FS=`#version 300 es
precision highp float;precision highp int;
uniform vec2 uRes,uC,uKeep,uAnchor,uWind;uniform float uR,uDpr,uT,uHalf,uDark,uLook,uFlash,uLod;uniform mat3 uInv;uniform vec3 uMid,uE1,uE2,uSun;uniform sampler2D uF;out vec4 o;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
/* pencil rows, p in px: gap between rows, length of a stroke, width, share of strokes drawn, slide along the row */
float pen(vec2 p,float gap,float len,float w,float cov,float slide){p.y+=.35*gap*sin(p.x/len*2.3+floor(p.y/gap)*.7);float r=floor(p.y/gap),a=h1(vec2(r,3.));float x=p.x/len+a*7.-slide*(.7+.6*a),s=floor(x),k=h1(vec2(s,r+11.));
  float e=smoothstep(0.,.14,fract(x))*(1.-smoothstep(.72,1.,fract(x))),d=abs(fract(p.y/gap)-.5)*gap,ww=w*(.7+.5*k);
  return e*smoothstep(0.,.06,cov)*smoothstep(k-.10,k+.10,cov)*(.55+.45*h1(vec2(s+5.,r)))*(1.-smoothstep(ww*.35,ww*.35+w*.75,d));}
vec4 fld(vec2 u){vec2 t=u/${SPAN.toFixed(2)}*.5+.5;if(any(lessThan(t,vec2(0)))||any(greaterThan(t,vec2(1))))return vec4(0);return texture(uF,t);}
/* round lobes of a cloud top: 1 in the middle of a lobe */
float lobe(vec2 p){vec2 i=floor(p);float m=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=i+vec2(x,y);vec2 c=g+.5+.38*vec2(h1(g)-.5,h1(g+17.)-.5)*2.;m=min(m,length(p-c)/(.62+.25*h1(g+5.)));}return 1.-m;}
/* strokes that keep their size at every zoom: the next finer set fades in before the scale steps */
float penz(vec2 q,float px,float a,float gap,float len,float cov){float w=smoothstep(.55,1.,fract(uLod));return mix(pen(rot(a)*q,gap,len,1.05/px,cov,0.),w>0.?pen(rot(a)*q*2.,gap,len,2.1/px,cov,0.):0.,w);}
/* cloud tops as heaped puffs, drawn the way the horizon clouds are: a scalloped heap, not a pile of balls.
   Puff size comes from how much cloud the data has at its middle; small ones only fringe the edge. returns height;
   nrm = the puff's own normal, rim = height over the runner-up (0 on the crease between two puffs), id = a number of its own */
float puffs(vec2 u,int n,out vec3 nrm,out float rim,out float id){float best=0.,second=0.;nrm=vec3(0,0,1);id=0.;float z=4.6;vec2 dr=uT*vec2(.0014,.0006);
  u+=(vec2(vn(u*17.),vn(u*17.+50.))-.5)*.030+(vec2(vn(u*47.),vn(u*47.+9.))-.5)*.010;
  for(int o=0;o<n;o++){vec2 p=(u-dr)*z,i=floor(p);float fo=float(o);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=i+vec2(x,y),k=vec2(h1(g+fo*37.),h1(g+91.+fo*13.));vec2 c=g+.5+(k-.5)*.7;float e=h1(g+211.+fo*7.);vec4 f=fld(c/z+dr);
      float r=(.50+.52*e)*smoothstep(.36+.14*e,.86,f.a);if(o==2)r*=1.-smoothstep(.55,.85,f.a);if(r<.10)continue;vec2 d=p-c;float q=dot(d,d)/(r*r);if(q>=1.)continue;
      float s=sqrt(1.-q),h=.05+f.a*.10+fo*.028*k.x+s*r/z*.6;
      if(h>best){second=best;best=h;nrm=vec3(d/r,s);id=e+fo;}else second=max(second,h);}
    z*=1.9;}
  rim=best-second;return best;}
float top(vec2 u,float z){vec4 f=fld(u);float c=f.a;return -.30*(1.-smoothstep(0.,.12,c))+c*1.05-.50+.30*lobe(u*z)+.15*lobe(u*z*2.3+7.)+.10*(vn(u*z*.6)-.5);}
void main(){
  vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr,v=(s-uC)/uR;v.y=-v.y;float r2=dot(v,v);if(r2>=.998){o=vec4(0);return;}
  vec3 w=uInv*vec3(v,sqrt(1.-r2));float rim=smoothstep(.04,.30,sqrt(1.-r2));
  vec2 t=vec2(dot(w,uE1),dot(w,uE2));float tl=length(t),an=atan(tl,dot(w,uMid));vec2 a=tl>1e-5?t/tl*an:vec2(0),u=a/uHalf;
  if(max(abs(u.x),abs(u.y))>${SPAN.toFixed(2)}){o=vec4(0);return;}
  float night=1.-smoothstep(-.12,.10,dot(w,uSun)),lt=max(uDark,night);vec2 q=a*exp2(floor(uLod))*260.; // stroke space: px at this zoom step
  float px=exp2(fract(uLod));   // one unit = px screen px (1..2)
  vec2 wob=vec2(vn(u*9.),vn(u*9.+40.))-.5;vec4 f=fld(u+wob*.05);float rain=f.r,snow=f.g,storm=f.b;
  vec4 c=vec4(0);float cloud=0.,below=1.;
  #define OVER(col,al) {float A=clamp(al,0.,1.);c.rgb=mix(c.rgb,col,A);c.a=c.a+A-c.a*A;}
  vec3 slate=mix(vec3(.30,.36,.46),vec3(.62,.70,.82),lt),blue=mix(vec3(.16,.27,.50),vec3(.64,.78,.96),lt),viol=mix(vec3(.25,.22,.40),vec3(.70,.70,.92),lt),white=mix(vec3(1.,.995,.97),vec3(.90,.93,.99),lt);
  float W=1.15/px;
  if(uLook<.5){
    /* A: tone first, then strokes in three pencils; the blue one runs, like rain on a window */
    float g=vn(q*.05)*.35+.8,d=rain*(1.-snow);
    OVER(mix(slate,blue,.35),smoothstep(.02,.85,d)*.30*g)
    OVER(viol,storm*.30*g)
    OVER(white,smoothstep(.05,.7,snow)*.66*g)
    OVER(slate,pen(rot(.49)*q,2.5,34.,W*.85,smoothstep(.02,.45,d),0.)*.52)
    OVER(slate,pen(rot(.74)*q+140.,2.9,27.,W*.85,smoothstep(.12,.8,d)*.85,0.)*.48)
    OVER(blue,pen(rot(.60)*q+9.,3.4,23.,W,smoothstep(.12,.95,d)*.66,uT*.55)*.74)
    OVER(blue,pen(rot(.55)*q+57.,5.2,16.,W*1.2,smoothstep(.45,1.1,d)*.55,uT*.95)*.80)
    OVER(viol,pen(rot(-.55)*q+23.,3.3,22.,W*1.1,storm*1.0,0.)*.60)
    OVER(mix(vec3(.50,.58,.72),vec3(.75,.83,.96),lt),pen(rot(.49)*q+77.,4.6,20.,W,snow*.6,0.)*.42)
  }else if(uLook>2.5){
    /* D: the soft sheet of B, with the weather falling over the whole of it: read at a glance as "it rains here" */
    float z=7.;vec2 U=normalize(vec2(uE1.y,uE2.y)+vec2(1e-4)),li=normalize(U*.8-vec2(U.y,-U.x)*.6),A=s-uAnchor;
    float dy=dot(w,uSun),dusk=exp(-pow((dy-.10)/.16,2.))*(1.-uDark*.5);
    float h=top(u,z),hs=top(u+li*.05,z),e=.02,sl=clamp((top(u+li*e,z)-top(u-li*e,z))/(2.*e)*.10,-1.,1.);
    float m=smoothstep(-.06,.22,h),sh=smoothstep(0.,.25,hs)*(1.-m),d=rain*(1.-snow),wet=clamp(smoothstep(.10,.9,d)*.9+storm*.4,0.,1.);
    float open=mix(.35,1.,smoothstep(14.,42.,length(s-uKeep))),thin=step(3.5,uLook);   // thin (E): the map stays readable through the cloud, the falling strokes carry the weather
    OVER(mix(vec3(.24,.29,.38),vec3(.03,.05,.10),lt),(sh*.15+sh*penz(q,px,.49,2.7,24.,.8)*.26)*mix(1.,.6,thin))
    OVER(white,smoothstep(.06,.6,snow)*mix(.62,.34,thin))
    vec3 body=mix(mix(vec3(1.,.998,.98),vec3(.62,.69,.79),wet),mix(vec3(.60,.65,.75),vec3(.33,.40,.54),wet),lt);
    body=mix(body,body*vec3(1.05,.90,.80),dusk*.8);body=mix(body,mix(vec3(.50,.48,.64),vec3(.27,.25,.42),lt),storm*.65);
    OVER(body,m*open*mix(mix(.70,.80,wet),mix(.36,.32,wet),thin))
    OVER(mix(vec3(1.,.998,.98),vec3(.66,.73,.85),lt),thin*open*smoothstep(-.06,.20,h)*(1.-smoothstep(.16,.62,h))*mix(.40,.14,lt)*(.35+.65*smoothstep(.35,.65,vn(q*.045))))   // the edge stays white, so the cloud keeps its shape
    OVER(mix(slate,viol,storm),m*open*penz(q,px,.49,2.7,24.,smoothstep(-.05,.7,sl)*.8+wet*.30)*mix(.42,.22,thin))
    /* rain: long strokes falling straight down the picture, near ones darker and faster; where it is heavy they stand close */
    float k=max(smoothstep(.10,.80,d),storm*.95*(1.-snow))*open;vec2 rs=rot(1.5708-.14)*A;
    if(k>.02){float g=mix(.8,1.,uDark);
      OVER(blue,pen(rs,mix(3.4,4.6,thin),15.,.80,k*.46,uT*1.9)*.42*g)
      OVER(blue,pen(rs+41.,mix(5.6,7.,thin),21.,1.15,k*.50,uT*2.5)*mix(.78,.86,thin)*g)
      OVER(mix(vec3(.10,.19,.42),vec3(.82,.91,1.),lt),pen(rs+97.,mix(9.5,11.5,thin),27.,1.65,k*.44,uT*3.1)*.92*g)
      /* it lands: small rings, each in its own time */
      vec2 cs=vec2(15.,12.),gc=floor(A/cs),r=vec2(h1(gc+3.),h1(gc+57.));float t0=uT*.8+h1(gc+19.)*9.,ph=fract(t0),on=step(1.-k*.75,h1(gc+floor(t0)*7.));vec2 c0=(fract(A/cs)-(.3+.4*r))*cs*vec2(1.,1.9);
      float rg=abs(length(c0)-1.-ph*4.2);OVER(mix(vec3(1.),vec3(.88,.95,1.),lt),on*(1.-smoothstep(.45,1.15,rg))*(1.-ph)*mix(.85,mix(.60,.30,lt),thin))}
  }else if(uLook>1.5){
    /* C: heaped cloud seen from above, above the ground: its layer slides over the map as the globe turns */
    vec3 up=uInv*vec3(0,1,0),sd=uSun-w*dot(uSun,w);vec2 U=normalize(vec2(dot(up,uE1),dot(up,uE2))+1e-5),Ls=vec2(dot(sd,uE1),dot(sd,uE2));
    vec2 li=normalize(Ls*.5+normalize(U*.75+vec2(-U.y,U.x)*.66)*.62);                    // toward the light: the real sun, leaning to the drawing's upper left
    float R2=1.+.035*uHalf;vec3 w2=uInv*vec3(v,sqrt(R2*R2-r2))/R2;vec2 t2=vec2(dot(w2,uE1),dot(w2,uE2));float l2=length(t2);vec2 u2=(l2>1e-5?t2/l2*atan(l2,dot(w2,uMid)):vec2(0))/uHalf;
    float ds=dot(w,uSun),dusk=exp(-pow((ds-.10)/.16,2.))*(1.-uDark*.5);
    vec4 F=fld(u2);float wet=clamp(smoothstep(.12,.80,F.r)*(1.-F.g)+F.b*.45,0.,1.);
    /* ground: snow lies white, rain wets, the cloud's shade falls away from the light */
    OVER(white,smoothstep(.06,.60,snow)*.60*(.75+.4*vn(q*.05)))
    vec3 nn;float rr,lf;float hs=puffs(u2+li*.062,2,nn,rr,lf);float sh=smoothstep(.05,.13,hs);
    OVER(mix(vec3(.22,.28,.40),vec3(.03,.05,.11),lt),sh*.20+sh*penz(q,px,.49,2.7,26.,.85)*.24)
    /* rain: a curtain hanging from the cloud, seen where it leaves the lower edge */
    float cur=0.,flk=0.;for(int i=1;i<=4;i++){vec4 g=fld(u2+U*(.045*float(i)));float o=1.12-.20*float(i);cur=max(cur,smoothstep(.10,.55,g.r*(1.-g.g)+g.b*.25)*smoothstep(.40,.70,g.a)*o);flk=max(flk,smoothstep(.15,.5,g.g)*smoothstep(.38,.65,g.a)*o);}below=flk;
    if(cur>.01){vec2 rs=rot(1.5708-.16)*s;OVER(slate,cur*.20)
      OVER(blue,pen(rs,2.9,17.,1.,cur*.80,uT*2.1)*.72) OVER(blue,pen(rs+41.,4.7,12.,1.35,cur*.62,uT*2.9)*.90)}
    /* the cloud itself: one flat body, shaded as a whole heap; single puffs only by a few broken arcs */
    float hh=puffs(u2,3,nn,rr,lf);
    if(hh>0.){float ed=smoothstep(.04,.24,nn.z),st=.045;vec2 gr=vec2(fld(u2+vec2(st,0)).a-fld(u2-vec2(st,0)).a,fld(u2+vec2(0,st)).a-fld(u2-vec2(0,st)).a);
      float side=dot(gr,li)*1.25,own=dot(nn.xy,li),tone=clamp(.70-side*.62+own*.20-wet*.10,0.,1.);tone=mix(tone,smoothstep(.25,.72,tone),.6);
      vec3 hi=mix(mix(vec3(1.,.998,.98),vec3(.80,.835,.885),wet),mix(vec3(.62,.67,.77),vec3(.46,.52,.65),wet),lt),lo=mix(mix(vec3(.80,.84,.89),vec3(.47,.54,.67),wet),mix(vec3(.38,.43,.55),vec3(.25,.30,.42),wet),lt);
      hi=mix(hi,hi*vec3(1.04,.90,.78),dusk*.8);lo=mix(lo,lo*vec3(1.04,.87,.95),dusk*.7);hi=mix(hi,mix(vec3(.66,.66,.77),vec3(.38,.38,.54),lt),F.b*.75);lo=mix(lo,mix(vec3(.33,.31,.48),vec3(.18,.16,.30),lt),F.b*.9);
      float key=length(s-uKeep),open=mix(.30,1.,smoothstep(14.,40.,key));
      OVER(mix(lo,hi,tone),ed*mix(.88,.92,wet)*open) cloud=ed*open;
      float shade=smoothstep(.62,.05,tone)*.95+wet*.10;
      OVER(mix(slate*.9,viol,F.b*.8),ed*open*penz(q,px,.49,2.6,24.,shade)*.46)
      vec3 inkc=mix(vec3(.30,.35,.46),vec3(.74,.80,.92),lt);float br=smoothstep(.30,.55,vn(q*.055+lf*3.));
      /* arcs on the side of a puff away from the light, and the scalloped outline, heavier in the shade */
      float arc=(1.-smoothstep(.001,.0045,rr))*smoothstep(.15,-.45,own)*step(.38,fract(lf*7.3));OVER(inkc,ed*open*arc*br*.42)
      float bd=(1.-smoothstep(.10,.30,nn.z))*(1.-smoothstep(.02,.05,rr-hh+.05));OVER(inkc,open*bd*(.35+.45*smoothstep(.4,-.6,own))*(.5+.5*br))}
  }else{
    /* B: a sheet of cloud from above: its shade on the ground, a lit body, lobes drawn at the edge, shaded away from the light */
    float z=7.;vec2 L=normalize(uE1.y*vec2(1,0)+uE2.y*vec2(0,1)+vec2(1e-4)),R=vec2(L.y,-L.x),li=normalize(L*.8-R*.6);vec2 uu=u+.012*vec2(sin(uT*.05),cos(uT*.043));
    float e=.012,h=top(uu,z),hs=top(uu+li*.055,z),hl=top(uu+li*e,z),hx=top(uu+vec2(li.y,-li.x)*e,z),gr=length(vec2(hl-h,hx-h))/e;
    float m=smoothstep(-.02,.20,h),sh=smoothstep(0.,.25,hs)*(1.-m),slope=(h-hl)/e/max(gr,.4);
    OVER(mix(vec3(.24,.29,.38),vec3(.03,.05,.10),lt),sh*.16+sh*pen(rot(.49)*q,3.1,24.,W,.8,0.)*.30)
    float wet=clamp(rain*.75+storm*.5,0.,1.);
    vec3 body=mix(mix(vec3(.985,.985,.97),vec3(.66,.72,.80),wet),mix(vec3(.62,.67,.76),vec3(.40,.46,.58),wet),lt);
    OVER(body,m*mix(.62,.50,wet))
    float shade=smoothstep(-.1,.9,-slope)*.75+wet*.45,d=rain*(1.-snow);
    /* with the wind known (look w), one hand draws it all: the cloud is shaded along the wind and the rain leans with it */
    bool wd=dot(uWind,uWind)>0.;vec2 A=s-uAnchor,cd=wd?normalize(uWind):vec2(1,0),rd=normalize(vec2(uWind.x*mix(.12,.85,smoothstep(-.2,.5,uWind.y)),1.));   // blown up the picture, rain would cross the wind strokes: then it falls nearly straight
    vec2 hq=wd?vec2(dot(A,cd),dot(A,vec2(-cd.y,cd.x))):rot(.49)*q,rq=wd?vec2(dot(A,rd),dot(A,vec2(-rd.y,rd.x))):rot(.60)*q;
    OVER(mix(slate,viol,storm),smoothstep(-.06,.10,h)*pen(hq,3.0,22.,W,shade*1.1,0.)*(wd?.40-.14*wet:.62))
    OVER(blue,pen(rq+9.,wd?4.3:3.6,21.,wd?W*1.3:W,smoothstep(.2,1.,d)*.62,uT*(wd?1.3:.6))*(wd?.84:.70))
  }
  /* snow: flakes that sway as they sink, both looks */
  if(uLook>2.5){if(snow>.03)for(int i=0;i<3;i++){float fi=float(i),cs=11.+6.*fi;vec2 A=s-uAnchor,p=A+vec2(sin(uT*(.6+.2*fi)+fi*2.+A.y*.028)*(3.+2.*fi),-uT*(8.+7.*fi)),g=floor(p/cs),k=vec2(h1(g+fi*9.),h1(g+31.+fi*9.)),dd=(fract(p/cs)-(.16+.68*k))*cs;
      float r=.7+.65*fi+1.1*h1(g+5.)*h1(g+5.),l=length(dd),on=step(1.-smoothstep(.05,.6,snow)*(.58-.08*fi),h1(g+77.))*mix(.4,1.,smoothstep(14.,42.,length(s-uKeep))),fl;
      if(i==2){float a=atan(dd.y,dd.x)+uT*.4*(k.x-.5)+k.y*6.;fl=(1.-smoothstep(.35,1.1,abs(sin(a*3.))*l))*(1.-smoothstep(r*1.35,r*1.35+.8,l));OVER(mix(vec3(.30,.42,.66),vec3(.92,.96,1.),lt),on*fl*.85)}   // the near ones are six-pointed
      else{OVER(mix(vec3(.36,.46,.66),vec3(.18,.24,.40),lt),on*(1.-smoothstep(r+.6,r+1.3,l))*.62) OVER(vec3(1.),on*(1.-smoothstep(r-.3,r+.4,l)))}}}
  else if(max(snow,below*step(1.5,uLook))>.03)for(int i=0;i<2;i++){float fi=float(i),cs=(i==0?13.:21.);vec2 p=s+vec2(sin(uT*.7+fi*2.+s.y*.03)*3.,-uT*(9.+5.*fi)),g=floor(p/cs);vec2 k=vec2(h1(g+fi*9.),h1(g+31.+fi*9.));vec2 dd=(fract(p/cs)-(.22+.56*k))*cs;float r=.9+1.0*h1(g+5.),l=length(dd),on=uLook>1.5?step(1.-below*.85,h1(g+77.))*(1.-cloud):step(1.-snow*.8,h1(g+77.));
    OVER(mix(vec3(.42,.50,.66),vec3(.20,.26,.40),lt),on*(1.-smoothstep(r+.5,r+1.2,l))*.55) OVER(vec3(1.,.998,.98),on*(1.-smoothstep(r-.3,r+.4,l)))}
  /* lightning lights one heap from inside, a different one each time */
  if(uFlash>0.){float k=floor(uT/2.6);vec2 at=(vec2(h1(vec2(k,3.)),h1(vec2(k,8.)))-.5)*vec2(1.1,.35);float g=length(u-at)/.17;OVER(vec3(1.,.975,.90),storm*uFlash*exp(-g*g)*.85)}
  float al=c.a*rim;o=vec4(c.rgb*al,al);
}`;
/* c.rgb is mixed from black at first: divide out by drawing colour with full weight on the first layer */
const FIX=FS.replace('c.rgb=mix(c.rgb,col,A);','c.rgb=mix(c.rgb,col,A/max(c.a+A-c.a*A,1e-4));');
const W={look:'a',cv:null,gl:null,u:{},key:null,t0:0};
function init(){const cv=document.createElement('canvas'),gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false});W.cv=cv;W.gl=gl;const p=gl.createProgram();
  for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FIX]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h);}
  gl.linkProgram(p);gl.useProgram(p);W.p=p;const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const a=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  W.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,W.tex);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);}
const U=n=>n in W.u?W.u[n]:(W.u[n]=W.gl.getUniformLocation(W.p,n)),dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,unit=v=>{const m=Math.hypot(v.x,v.y,v.z)||1;return {x:v.x/m,y:v.y/m,z:v.z/m};},cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
/* the letter's real rain field and leg weather, as a 96 x 96 map round the middle of the way */
function field(L,rm){const A=posVAt(L,0),B=posVAt(L,1),mid=unit(posVAt(L,.5)),n=unit(cross(A,B)),e1=unit(cross(n,mid)),half=wfHalfKm(gcDist(llOf(L.f),llOf(L.t)))/ER;W.mid=mid;W.e1=e1;W.e2=n;W.half=half;
  const at=v=>{const an=Math.acos(Math.max(-1,Math.min(1,dot(v,mid)))),x=dot(v,e1),y=dot(v,n),l=Math.hypot(x,y)||1;return [(x/l*an/half/SPAN*.5+.5)*N-.5,(y/l*an/half/SPAN*.5+.5)*N-.5];};
  let R=new Float32Array(N*N);for(const s of (rm&&rm.hatch)||[]){const [x,y]=at(s.a),i=Math.round(x),j=Math.round(y);if(i>=0&&j>=0&&i<N&&j<N)R[j*N+i]+=1/FULL;}
  for(const [dx,dy] of [[1,0],[0,1],[1,0],[0,1]]){const Q=new Float32Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){let s=0,k=0;for(let d=-2;d<=2;d++){const a=i+dx*d,b=j+dy*d,g=[1,4,6,4,1][d+2];if(a>=0&&b>=0&&a<N&&b<N){s+=R[b*N+a]*g;k+=g;}}Q[j*N+i]=s/k;}R=Q;}
  const S=new Float32Array(N*N),Z=new Float32Array(N*N),C=new Float32Array(N*N),lg=L.lg||[];
  lg.forEach((l,k)=>{const c=l[8]||0,p=at(posVAt(L,(k+.5)/lg.length)),side=c>=1&&c<=3?(k%2?1:-1)*N/2/SPAN*.17:0,snow=(c>=71&&c<=77)||c===85||c===86,D=snow?S:c>=95?Z:c>=1&&c<=3?C:null;if(!D)return;const r=N/2/SPAN*(snow?.31:c>=95?.20:.15),pw=snow||c>=95?1:.42+.10*c;
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const g=Math.exp(-(((i-p[0])**2+(j-p[1]-side)**2)/(r*r)))*1.25*pw;D[j*N+i]=Math.max(D[j*N+i],g);}});
  /* leg codes give one smooth blot each; real cloud comes in heaps with sky between them (same letter, same heaps) */
  const hs=(x,y)=>{const s=Math.sin(x*127.1+y*311.7+W.mid.x*37)*43758.5453;return s-Math.floor(s);},vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return (hs(i,j)*(1-u)+hs(i+1,j)*u)*(1-v)+(hs(i,j+1)*(1-u)+hs(i+1,j+1)*u)*v;};
  const heap=i=>{const x=i%N,y=Math.floor(i/N),t=(vn(x/8.5,y/8.5)*.8+vn(x/4+40,y/4)*.2-.43)/.17;return Math.max(0,Math.min(1,t));};
  const px=new Uint8Array(N*N*4),b=v=>Math.max(0,Math.min(255,Math.round(v*255)));for(let i=0;i<N*N;i++){const r=Math.min(1,R[i]/3.2),e=Math.min(1,R[i]/.8);px.set([b(r),b(Math.min(1,S[i])*(.35+.65*e)),b(Math.min(1,Z[i])*(.45+.55*e)),b(Math.max(Math.min(.95,R[i]/2.6)*(1-Math.min(1,S[i]*1.2)),Math.min(1,S[i])*(.06+.90*heap(i)),Math.min(1,Z[i])*(.30+.67*heap(i)),C[i]))],i*4);}
  W.at=at;W.cover=Float32Array.from({length:N*N},(_,i)=>px[i*4+3]/255);
  const gl=W.gl;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,px);}
function draw(ctx,L,st,rm){if(!W.gl)init();const gl=W.gl,key=L.id+':'+(rm?Math.round(clamp(st.prog||0,0,1)*6):'-');if(W.key!==key){W.key=key;field(L,rm);}
  const w=innerWidth,h=innerHeight,d=Math.min(1.5,devicePixelRatio||1),cw=Math.round(w*d),ch=Math.round(h*d);if(W.cv.width!==cw||W.cv.height!==ch){W.cv.width=cw;W.cv.height=ch;}gl.viewport(0,0,cw,ch);
  const X=G.rotate({x:1,y:0,z:0}),Y=G.rotate({x:0,y:1,z:0}),Q=G.rotate({x:0,y:0,z:1}),s=sunVec(),v3=(n,v)=>gl.uniform3f(U(n),v.x,v.y,v.z);
  gl.uniformMatrix3fv(U('uInv'),false,[X.x,Y.x,Q.x,X.y,Y.y,Q.y,X.z,Y.z,Q.z]);   // columns of the inverse = rows of the turn
  gl.uniform2f(U('uRes'),cw,ch);gl.uniform2f(U('uC'),G.CX,G.CY);{const n=G.pipeV(W.mid);gl.uniform2f(U('uAnchor'),n.x,n.y);const k=G.pipeV(posVAt(L,st.prog));gl.uniform2f(U('uKeep'),k.z>0?k.x:-999,k.z>0?k.y:-999);}{const w=W.look==='w'?windOnScreen(L,st):[0,0];gl.uniform2f(U('uWind'),w[0],w[1]);}v3('uMid',W.mid);v3('uE1',W.e1);v3('uE2',W.e2);v3('uSun',s);
  const u=T/2.6,i=Math.floor(u),hs=n=>{const x=Math.sin(n*12.9898)*43758.5453;return x-Math.floor(x);},at=(u-i-hs(i*3.7)*.8)/.12,fl=hs(i*7.1)<.55&&at>0&&at<1?Math.exp(-at*4):0;
  for(const [n,v] of [['uR',G.R],['uDpr',d],['uT',T%600],['uHalf',W.half],['uDark',schemeNow?1:0],['uLook',{a:0,b:1,w:1,c:2,d:3,e:4}[W.look]],['uFlash',fl],['uLod',Math.log2(G.R/260)]])gl.uniform1f(U(n),v);
  gl.drawArrays(gl.TRIANGLES,0,3);ctx.drawImage(W.cv,0,0,w,h);if(W.look==='e')coast(ctx,w,h,cw,ch,d);}
/* the coast once more, only where the weather lies on it */
function coast(ctx,w,h,cw,ch,d){const v=W.cc||(W.cc=document.createElement('canvas')),c=W.cx||(W.cx=v.getContext('2d'));if(v.width!==cw||v.height!==ch){v.width=cw;v.height=ch;}
  c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';c.clearRect(0,0,cw,ch);c.setTransform(d,0,0,d,0,0);for(const s of G.coastSets()){G.segs(c,s[0],.62*s[1],1,true,1,SKIN.dayInk,G.shadeDay);G.segs(c,s[0],.55*s[1],1,true,1,SKIN.nightCoast,G.shadeNight);}
  c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='destination-in';c.drawImage(W.cv,0,0);ctx.drawImage(v,0,0,w,h);ctx.drawImage(v,0,0,w,h);}
/* which way the wind blows at the letter, as a direction on the screen (y down); length = strength 0..1 */
function windOnScreen(L,st){const v=posVAt(L,st.prog),q=fromXYZ(v),f=wfOf(L),leg=L.lg&&L.lg[st.legIdx],b=leg?(leg[3]+180)*RAD:0,w=f?wfAt(f,q.lat,q.lng,st.prog):leg?{e:Math.sin(b)*leg[2],n:Math.cos(b)*leg[2]}:null,sp=w?Math.hypot(w.e,w.n):0;if(sp<1)return [0,0];
  const t=destPoint(q.lat,q.lng,(Math.atan2(w.e,w.n)/RAD+360)%360,40),a=G.pipeV(v),c=G.pipeV(toXYZ(t.lat,t.lng)),x=c.x-a.x,y=c.y-a.y,l=Math.hypot(x,y)||1,k=Math.min(1,.35+sp/45);return [x/l*k,y/l*k];}
/* wind in the same hand as the cloud: fewer, thinner strokes that swell where the gust runs; slate over open ground, white where they comb a cloud */
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
function coverAt(v){if(!W.at)return 0;const [x,y]=W.at(v),i=Math.round(x),j=Math.round(y);return i<0||j<0||i>=N||j>=N?0:smooth(.22,.55,W.cover[j*N+i]);}
function windStrokes(ctx,lines,alpha){if(!lines||!lines.length)return;const B=new Map(),sun=sunVec(),put=(ink,a,wi,p,q)=>{if(a<.02)return;const key=ink*1000+Math.min(24,Math.round(a*32))*10+wi;let r=B.get(key);if(!r)B.set(key,r=[]);r.push(p.x,p.y,q.x,q.y);};
  for(let l=0;l<lines.length;l++){const ln=lines[l],last=ln.length-1,gusty=ln.g&&Math.max(...ln.g)>.1;if(l%2&&!gusty&&ln.w===undefined)continue;
    if(ln._ck!==W.key){ln._ck=W.key;ln._c=ln.map(coverAt);}
    const inten=clamp((ln.spd||10)/70,.12,1),head=((T*(.17+inten*.30))+l*.137)%1.35,pp=ln.map(v=>{const r=G.rotate(v);return r.z<.02?null:G.project(r);});
    for(let i=1;i<=last;i++){const p=pp[i-1],q=pp[i];if(!p||!q||(p.x<-8&&q.x<-8)||(p.x>G.W+8&&q.x>G.W+8)||(p.y<-8&&q.y<-8)||(p.y>G.H+8&&q.y>G.H+8))continue;
      const f=i/last,g=ln.g?ln.g[i]:0,near=Math.max(0,1-Math.abs(f-head)*(3.2+g*3)),ends=Math.sin(Math.PI*Math.min(1,f*.92+.08)),depth=.35+.65*Math.sqrt(Math.max(0,(p.z+q.z)*.5));
      const a=Math.min(.6,alpha*(ln.w===undefined?1:ln.w)*depth*ends*(.13+inten*.20+near*(.30+inten*.40))*(1+g*1.5)),wi=Math.min(5,Math.round((near*.8+inten*.5)*ends*4)),c=ln._c[i],dn=smooth(.10,-.10,dot(ln[i],sun)),pale=schemeNow?1:dn;
      put(pale>.5?1:0,a*(1-c)*(1-.25*pale),wi,p,q);put(2,a*c*(1.45-.60*pale),wi,p,q);}}
  ctx.lineCap='round';for(const [key,r] of B){const ink=Math.floor(key/1000);ctx.strokeStyle='rgba('+['86,98,122','190,204,226','255,255,252'][ink]+','+(Math.floor(key%1000/10)/32).toFixed(3)+')';ctx.lineWidth=.6+(key%10)*.28;ctx.beginPath();for(let i=0;i<r.length;i+=4){ctx.moveTo(r[i],r[i+1]);ctx.lineTo(r[i+2],r[i+3]);}ctx.stroke();}}
const streams=G.streams,bolts=G.bolts,hatch=G.hatchClouds,stand=globeWeather;
window.__look=k=>{W.look=k;G.streams=k==='w'?windStrokes:streams;G.bolts=k==='c'||k==='d'||k==='e'?()=>{}:bolts;G.hatchClouds=k==='old'||k==='stand'?hatch:()=>{};globeWeather=k==='stand'?stand:k==='old'?()=>{}:draw;};
})();
