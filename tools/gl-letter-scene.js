/* WebGL2 release, arrival and lost-letter scenes (phase 3): one sky, one ground, and the same soft sheet as the letter view.
   Choreography (pure): holdAt, releaseAt, arriveAt, lostAt → {phase, cam:{y,pitch}, paper:{x,y,z,rx,yaw,bank,spin,wind,flat,alpha}, streak, world, zoom, shadow}.
     Units: the sheet is .72 wide and 1 high; y up, the camera stands at (0,cam.y,0) looking along -z, pitch > 0 looks up. rx = cam.pitch faces the camera, rx = PI/2 lies face down.
     world = how much of the globe shows (0..1), zoom = times the globe's final zoom.
   Renderer: create(canvas) → {ok, lost, setPaper(front,back), draw(frame) → bool, bounds() → {x0,y0,x1,y1}|null, dispose()}
     frame = {W,H,dpr,dark,el (sun height, degrees),wx (0..1 bad weather),shot,t,dt (s),w (wind 0..1),dir (wind from, degrees),seed}. draw → false means: use the canvas scene. */
(function(root){
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),fin=(v,d)=>Number.isFinite(v)?v:d,mix=(a,b,t)=>a+(b-a)*t,mixv=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 const ease=x=>{x=clamp(x);return x*x*x*(x*(6*x-15)+10);},sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);};
 const PI=Math.PI,RAD=PI/180,dep=(g,file)=>root[g]||(typeof require==='function'?require(file):null);

 /* ---------- choreography ---------- */
 const EYE=1.7,UP=.30,FK=1.05;
 const LIFT=.55,AWAY=3.5,SKY=.5,OUT=2.05,RELEASE_S=LIFT+AWAY+SKY+OUT,FARLN=5.4,ZOOM0=5;
 const GLOBE=1.7,FALL=6.0,LAND=.7,ARRIVE_S=GLOBE+FALL+LAND,PICK_S=1.5;
 const LOST_IN=1.2,CALM=.8,GRIP=.65,TAKEN=2.3,AFTER=1.15,LOST_GUST=LOST_IN+CALM,LOST_GONE=LOST_GUST+GRIP+TAKEN,LOST_S=LOST_GONE+AFTER;
 function opt(o){o=o||{};const V=o.view||{},W=Math.max(200,fin(V.W,390)),H=Math.max(300,fin(V.H,844)),F=H*FK,px=Math.min(W*.86,380,H*.62/1.39),dir=fin(o.dir,200);
  return {W,H,F,w:clamp(fin(o.w,.3)),d0:.72*F/px,side:Math.sin((dir+180)*RAD),way:Math.sin((dir+180)*RAD)<0?-1:1};}
 /* a sheet at distance d, `ax`,`ay` radians off the middle of the view, facing the camera but for the small turns given */
 function facing(q,pitch,camY,d,ax,ay,t){const s=Math.sin(pitch),c=Math.cos(pitch),X=Math.tan(ax)*d,Y=Math.tan(ay)*d;
  return {x:X,y:camY+s*d+c*Y,z:-c*d+s*Y,rx:pitch+t.rx,yaw:t.yaw,bank:t.bank,spin:0,wind:t.wind,bow:t.bow||0,flat:0,alpha:1};}
 function hold(q,g,idle){const f=1-g*.55;
  return {d:q.d0*(1+.07*g),ax:idle*.010*f*q.side,ay:.022+.03*g+idle*.006*f,rx:-.05*g+idle*.05*f,yaw:idle*.13*f,bank:.035*g+idle*.07*f,wind:.10+q.w*.22+g*.16};}
 function holdAt(prog,idle,o){const q=opt(o),g=clamp(fin(prog,0)),i=clamp(fin(idle,0),-1,1),h=hold(q,g,i);
  return {phase:'hold',clear:true,gust:{a:0,slide:0,front:0,t:0,x:0,y:0},cam:{y:EYE,pitch:UP},paper:facing(q,UP,EYE,h.d,h.ax,h.ay,h),streak:g*.25,world:0,zoom:ZOOM0,shadow:0};}
 function releaseAt(t,o){const q=opt(o);t=Math.max(0,fin(t,0));const h=hold(q,1,0),u=clamp((t-LIFT)/AWAY),s0=.05,go=(1-Math.pow(1-u,2.3))*(1-Math.exp(-u*u/(2*s0*s0)));   // go: 0 → 1: snatched away, then a long glide
  const d=h.d*Math.exp(FARLN*go),px=.72*q.F/d,on=sm(0,1.4,t),live=on*(1-.5*go),fill=sm(.08,LIFT-.05,t),snap=t<LIFT?0:Math.exp(-(t-LIFT)*1.7)*sm(LIFT,LIFT+.12,t),sail=fill*(t<LIFT?1:1-sm(LIFT,LIFT+.3,t));   // fills like a sail, then shivers as it goes
  const sway=Math.sin(t*2.1)*.55+Math.sin(t*3.37+1.2)*.45;
  const pose={rx:h.rx*(1-on)-.05*Math.sin(t*1.7)*live-.09*sail+.05*snap*Math.sin(t*13),yaw:(.03+.05*q.w)*sway*live+q.way*.05*sail,bank:h.bank*(1-on)+(.02+.04*q.w)*Math.sin(t*1.63+.4)*live+.055*snap*Math.sin(t*10.5),wind:mix(h.wind,1,fill)*(1-.55*sm(.4,1,go)),bow:.19*sail+.05*snap*Math.sin(t*9)};
  const k=clamp((t-LIFT-AWAY-SKY)/OUT),e=ease(k),pitch=mix(UP,-1.15,e),cy=EYE*Math.exp(3.6*e);
  const paper=facing(q,UP,EYE,d,h.ax+q.side*(.05+.10*q.w)*ease(u),h.ay+.15*ease(u*1.1),pose);paper.alpha=u>=1?0:sm(1.2,5,px);
  const ga=sm(.02,.34,t)*(1-sm(2.5,LIFT+AWAY,t));
  const gust={a:ga,slide:.42*(1-Math.exp(-Math.pow(t/1.1,2)))*(.7+.3*q.w),front:Math.log(.9)+2.6*(t-.12),t,x:Math.tan(h.ax+q.side*(.05+.10*q.w)*ease(u)),y:Math.tan(h.ay+.15*ease(u*1.1))};   // the air runs along the letter's own path
  return {phase:t>=RELEASE_S?'done':k>0?'world':u>=1?'sky':t<LIFT?'lift':'away',clear:true,gust,cam:{y:cy,pitch},paper,streak:.25*(1-sm(0,.7,t)),
   world:ease((k-.12)/.62),zoom:t>=RELEASE_S?1:Math.exp(Math.log(ZOOM0)*(1-e)),shadow:0};}
 function arriveAt(t,o,pick){const q=opt(o);t=Math.max(0,fin(t,0));pick=clamp(fin(pick,0));
  const u=clamp((t-GLOBE)/FALL),l=ease((t-GLOBE-FALL+.35)/(LAND+.35)),top=1-u,RZ=2.55+.5*clamp(1.2-q.W/q.H*2.0,0,.4),st=u*u*u*u;
  /* where it lies: under the middle, a hand's width of slide */
  const y=.012+58*Math.pow(top,2.15),z=-(RZ+20*top*top),D=Math.hypot(y-EYE,z);
  const ph=(u*(2.55)+.12)*2*PI,sw=Math.tanh(2.1*Math.sin(ph))/Math.tanh(2.1),room=Math.min(.30*q.W/q.F,.16)*(.72+.28*q.w);
  const settle=1-st,x=q.way*(sw*room*D*settle*sm(0,.12,u)-.16*sm(.55,1,u)*(1-l));   // slides its last hand's width downwind
  const paper={x,y,z,rx:PI/2+.13*Math.sin(ph*.5+.6)*settle,yaw:q.way*.30*Math.sin(u*4.1+.5)*settle,bank:-q.way*.42*Math.cos(ph)*settle,spin:-.10*(1-settle)-.03*settle*Math.sin(ph),
   wind:(.16+.30*q.w)*(1-l)*(1-.5*st),flat:sm(.86,1,u)*.55+.45*l,alpha:sm(GLOBE-.35,GLOBE+.35,t)};
  if(u>=1&&l>=1){paper.x=0;paper.wind=0;paper.flat=1;paper.bank=0;paper.yaw=0;paper.rx=PI/2;paper.spin=-.10;}
  const ang=Math.atan2(y-EYE,-z),pitch=ang+mix(-.02,.15,ease((u-.35)/.65)),g=ease(t/GLOBE),wd=1-ease((t-GLOBE*.45)/(GLOBE*.55));
  const r={clear:true,phase:t<GLOBE?'world':u<=.06?'sky':u<1?'fall':t<ARRIVE_S?'land':'wait',cam:{y:EYE,pitch},paper,streak:(.25+.45*q.w)*sm(0,.12,u)*(1-sm(.6,.95,u)),world:wd,zoom:Math.exp(Math.log(ZOOM0)*g),shadow:Math.pow(clamp(1-(y-.012)/7),2)};
  if(!(pick>0))return r;
  const e=ease(pick),H=holdAt(0,0,o),P=H.paper,out={};for(const k of Object.keys(paper))out[k]=mix(paper[k],P[k],e);
  out.y+=Math.sin(e*PI)*.12;out.bank+=Math.sin(e*PI)*.10;if(pick>=1)Object.assign(out,P);
  return {clear:true,phase:pick>=1?'read':'pick',cam:{y:EYE,pitch:pick>=1?H.cam.pitch:mix(pitch,H.cam.pitch,e)},paper:out,streak:0,world:0,zoom:r.zoom,shadow:pick>=1?0:r.shadow*Math.pow(1-e,2)};}

 /* the letter the wind takes: on its way and at ease, holds against the gust for a moment, then an edge gives and it goes over and over downwind.
    It is carried off, never torn or dropped, and the wind keeps blowing after it. Nothing to press, and shorter than the release */
 function lostAt(t,o){const q=opt(o);t=Math.max(0,fin(t,0));const way=q.way,half=Math.atan(q.W/2/q.F),g=t-LOST_GUST,fill=sm(0,GRIP,g),u=clamp((g-GRIP)/TAKEN),go=(1-Math.pow(1-u,1.8))*(1-Math.exp(-u*u/.018)),slip=sm(GRIP*.55,GRIP+.35,g),calm=1-sm(-.1,.5,g);
  const sway=Math.sin(t*1.5)*.6+Math.sin(t*2.43+1)*.4,d=q.d0*(1.55-.22*fill)*Math.exp(3.5*go),shiver=fill*(1-slip),turn=1-Math.pow(1-u,1.7);
  const ax=half*(.10*(sway*calm-way)+way*(.98*Math.pow(go,.8)-.20*sm(.55,1,u))),ay=.035+.010*Math.sin(t*1.9)*calm-.035*fill+.24*Math.sin(PI*Math.pow(u,.62))*(1-.35*u)-.10*u;
  const paper=facing(q,UP,EYE,d,ax,ay,{rx:.16*Math.sin(t*1.7)*calm-.30*fill+shiver*.07*Math.sin(g*34)-(5.2+2.6*q.w)*turn,yaw:.20*sway*calm+way*(.22*fill+(2.3+1.2*q.w)*turn),bank:.10*Math.sin(t*1.63+.4)*calm+way*(-.10*fill-(3.0+1.6*q.w)*turn)+shiver*.05*Math.sin(g*27),
   wind:mix(.16+.12*q.w,1,fill)*(1-.35*u),bow:.16*fill*(1-slip)+.07*slip*(1-u)});
  paper.alpha=sm(3,11,.72*q.F/d)*(1-sm(.84,1,u));
  const gt=Math.max(0,g+.18),gust={a:sm(0,.34,gt)*(1-sm(TAKEN+.5,LOST_S-LOST_GUST+.1,gt)),slide:.50*(1-Math.exp(-Math.pow(gt/1.1,2)))*(.7+.3*q.w),front:Math.log(.9)+2.6*(gt-.12),t:gt,x:Math.tan(way*half*.78*sm(0,1.4,gt)),y:.10*sm(0,1.4,gt)};   // the air runs the way the letter goes
  return {phase:t<LOST_IN?'world':g<0?'calm':g<GRIP?'grip':u<1?'taken':t<LOST_S?'after':'done',clear:true,gust,cam:{y:EYE,pitch:UP},paper,streak:(.12+.25*q.w)*sm(LOST_IN-.3,LOST_IN+.5,t)*(1-sm(0,.4,gt)),
   world:1-ease((t-LOST_IN*.45)/(LOST_IN*.55)),zoom:Math.exp(Math.log(ZOOM0)*ease(t/LOST_IN)),shadow:0};}

 /* ---------- colours: the letter view's sky, and its land without the map ---------- */
 function light(el,dark,wx,Chase){const P=Chase.palAt(el,dark,wx),dk=sm(5,26,el)*(1-wx*.75),n=1-sm(-11,-2,el),pk=(l,d)=>dark?d:l;
  let zen=mixv(P.zen,pk([.60,.74,.87],[.13,.24,.42]),dk*.9),hor=mixv(P.hor,pk([.93,.95,.95],[.33,.41,.52]),dk);
  zen=mixv(mixv(zen,pk([.40,.46,.53],[.10,.12,.16]),wx*(1-n)*.75),pk([.49,.51,.58],[.115,.13,.18]),n);hor=mixv(mixv(hor,pk([.68,.70,.70],[.20,.23,.27]),wx*(1-n)*.8),pk([.62,.62,.71],[.185,.20,.265]),n);
  const gold=Math.exp(-(((el-2.6)/4.9)**2))*(1-wx*.6);
  let gnd=mixv(pk([.885,.878,.785],[.36,.385,.385]),pk([.76,.775,.755],[.21,.23,.25]),wx*.7);gnd=mixv(gnd,mixv(gnd,P.sun,.35).map((v,i)=>v*gnd[i]*1.12),gold*.8);gnd=mixv(gnd,pk([.36,.375,.46],[.125,.135,.17]),1-sm(-8,-3,el));
  return {zen,hor,gnd,sun:P.sun,gold,night:n,ink:mixv(pk([.36,.40,.42],[.12,.14,.18]),pk([.30,.32,.42],[.36,.39,.47]),n)};}

 /* white words or dark ones: whichever stands out more on this ground */
 function wordsLight(el,dark,wx){const Chase=dep('DriftGLChase','./gl-chase.js');if(!Chase)return !!dark;const g=light(fin(el,40),!!dark,clamp(fin(wx,0)),Chase).gnd.map(v=>{v=clamp(v);return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);}),l=.2126*g[0]+.7152*g[1]+.0722*g[2];return 1.05/(l+.05)>(l+.05)/.071;}
 /* a heap cloud in pencil on a 2D canvas: outline, lit puffs, shaded foot. Shared by the horizon and the globe */
 function heapInk(K,wx){const L=K.L,ink=mixv(L.dark?[.13,.16,.23]:[.33,.35,.41],L.dark?[.62,.66,.74]:[.80,.83,.90],L.night*.85),fill=mixv(mixv(mixv(K.dark?[.60,.635,.70]:[.978,.972,.95],K.dark?[.25,.28,.36]:[.67,.685,.725],L.night),K.dark?[.62,.42,.30]:[1,.83,.62],L.gold*.55),L.zen,wx*.45*(1-L.night)),
    low=mixv(mixv(K.dark?[.33,.37,.46]:[.70,.715,.75],K.dark?[.14,.16,.22]:[.50,.52,.575],L.night),K.dark?[.30,.22,.27]:[.70,.60,.70],L.gold*.6);return {ink,fill,low};}
 function heap(x,o){const {ox,oy,k,X,Y,ax,ay,S,P,C,wx,lw,sp}=o,{ink,fill,low}=C,yb=-.42*ay,topY=Math.min(P.top,Y);
   const css=(c,a)=>'rgba('+c.map(q=>Math.round(clamp(q)*255)).join(',')+','+(a==null?1:a)+')';
    x.save();x.setTransform(k,0,0,-k,ox,oy);x.beginPath();x.rect(-X,yb-lw*.6,2*X,topY-yb+lw*1.2);x.clip();
    const each=f=>{for(let j=0;j<P.n;j++)f(P.data[j*4],P.data[j*4+1],P.data[j*4+2]);},disc=(a,b,r)=>{x.beginPath();x.arc(a,b,r,0,6.2832);x.fill();},body=g=>{x.beginPath();x.ellipse(0,yb,P.body[0]+g,P.body[1]+g,0,0,6.2832);x.fill();};
    x.fillStyle=css(mixv(ink,low,.25));body(lw);each((a,b,r)=>disc(a,b,r+lw));x.save();x.beginPath();x.rect(-X,yb+lw*.4,2*X,2*Y);x.clip();x.fillStyle=css(mixv(fill,low,.6));body(0);
    each((a,b,r)=>{const hg=clamp((b-yb)/(ay*1.3)),bs=mixv(low,fill,.35+.65*hg),g=x.createRadialGradient(a+.3*r,b+.42*r,r*.1,a,b,r);g.addColorStop(0,css(mixv(bs,fill,.8)));g.addColorStop(.65,css(bs));g.addColorStop(1,css(mixv(bs,low,.55)));x.fillStyle=g;disc(a,b,r);
     if(r*k>9){x.strokeStyle=css(ink,.34);x.lineWidth=lw*.6;x.beginPath();const s=.35+.5*((r*97)%1);x.arc(a,b,r,s,s+1.5);x.stroke();}});
    x.globalCompositeOperation='source-atop';x.strokeStyle=css(ink,.22+.26*wx);x.lineWidth=lw*.7;x.beginPath();const hi=yb+ay*(.42+.6*wx);for(let t=-X-Y,m=0;t<X+Y;t+=sp,m++){const y1=yb+(hi-yb)*(.65+.35*Math.sin(m*2.4+S));x.moveTo(t,yb);x.lineTo(t+(y1-yb)*.9,y1);}x.stroke();x.restore();x.restore();}
 /* ---------- renderer ---------- */
 const HEAD='#version 300 es\nprecision highp float;';
 const CAM='uniform vec2 uRes;uniform float uF,uP,uY;';
 const SKYF=HEAD+CAM+`in vec2 vP;uniform vec3 uZen,uHor,uGnd,uSun,uInk;uniform float uGold,uNight,uDark,uWx,uSl,uGa,uGu;out vec4 o;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
/* pencil strokes: rows of broken lines, each with its own length, weight and slight bend. pw = size of a pixel in the same units */
float pen(vec2 p,float gap,float len,float pw){p.y+=.35*gap*sin(p.x/len*2.3+floor(p.y/gap)*.7);float r=floor(p.y/gap),a=h1(vec2(r,3.)),x=p.x/len+a*7.,s=floor(x),k=h1(vec2(s,r+11.));
  float e=smoothstep(0.,.16,fract(x))*(1.-smoothstep(.7,1.,fract(x))),d=abs(fract(p.y/gap)-.5)*gap,w=pw*(.45+.35*k);
  return e*step(.34,k)*(.45+.55*k)*(1.-smoothstep(w,w+pw,d))*smoothstep(2.2*pw,5.*pw,gap);}
void main(){vec3 d=normalize(vec3(vP.x/uF,sin(uP)+cos(uP)*vP.y/uF,-cos(uP)+sin(uP)*vP.y/uF));vec3 c;
  float up=max(d.y,0.),az=atan(d.x,-d.z);
  if(d.y>=0.||uY/max(-d.y,1e-5)>900.){
    c=mix(uHor,uZen,1.-pow(1.-min(up*1.15,1.),2.2));
    c=mix(c,uSun,uGold*.55*exp(-up*7.)*(.45+.55*exp(-pow((az-.55)*1.5,2.))));
    /* conformal chart of the half-sky, so strokes keep their size when the camera tilts */
    vec3 v=vec3(d.x,d.y*.80+d.z*.60,-d.z*.80+d.y*.60);vec2 q=v.xy/(1.+v.z)*2.;float pw=1./uF;
    float t=pen(mat2(.80,.60,-.60,.80)*q+vec2(uSl,0.),.0075,.11,pw);c=mix(c,c*.86,t*(.20+.45*up)*(1.-uNight*.4));
    if(uNight>.02){vec2 g=q*26.,id=floor(g);float k=h1(id+7.);vec2 s=vec2(h1(id+1.),h1(id+2.))*.7+.15;float r=length(fract(g)-s)/(26.*pw);c+=(1.-smoothstep(.4,1.5,r))*step(.80,k)*(.25+.75*fract(k*37.))*uNight*(1.-uWx)*mix(.32,.55,uDark)*smoothstep(.03,.3,up);}
  }else{
    vec3 P=d*(uY/-d.y);float dd=length(P),pw=dd/uF*max(1.,.35/-d.y);vec2 g=P.xz;
    float to=vn(g*.35+4.)*.6+vn(g*.09)*.6;c=uGnd*(.955+.075*to);
    float a=pen(mat2(.94,.34,-.34,.94)*g,.115,1.5,pw),b=pen(mat2(.82,-.57,.57,.82)*g+9.,.21,2.1,pw)*smoothstep(.55,.85,to);
    float f=pen(mat2(.97,.24,-.24,.97)*g+3.,1.3,14.,pw)*smoothstep(4.,16.,dd);
    /* the gust runs away from us over the ground: strokes darken in its front, the ground pales behind */
    float gf=(log(dd)-uGu)/.55,gb=uGa*exp(-gf*gf);c*=1.+gb*.07;
    c=mix(c,uInk,clamp((a*.20+b*.16+f*.24)*(1.+1.5*gb),0.,.62)*(1.-uNight*.35));
    float hz=1.-exp(-dd*.022);c=mix(c,mix(uHor,uSun,uGold*.30),hz*.92);}
  o=vec4(c,1.);}`;
 const PAPV=HEAD+CAM+`layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aT;uniform mat3 uM;uniform vec3 uAt;uniform float uFlat,uSh,uBow;out vec2 vT;out vec3 vN,vW;
void main(){vT=aT;vec2 q=vec2(aT.x-.5,.5-aT.y);vec3 r=vec3(q*vec2(.72,1.),-.05*pow(abs(q.x*2.),3.)-.030*pow(abs(q.y*2.),4.)*(1.+q.x));
  vec3 p=mix(aP,r,uFlat);float bx=cos(q.x*3.1416),by=cos(q.y*2.6);p.z-=uBow*bx*by;p=uM*p+uAt;vN=uM*normalize(mix(aN,vec3(q.x*.25,q.y*.1,1.),uFlat)-uBow*vec3(4.36*sin(q.x*3.1416)*by,2.6*bx*sin(q.y*2.6),0.));
  if(uSh>.5){p.xz+=vec2(.22,.10)*max(p.y,0.);p.y=.002;}else p.y=max(p.y,.004);vW=p;
  vec3 e=p-vec3(0,uY,0);float z=dot(e,vec3(0,sin(uP),-cos(uP)));
  gl_Position=vec4(e.x*2.*uF/uRes.x,dot(e,vec3(0,cos(uP),sin(uP)))*2.*uF/uRes.y,z-.1,z);}`;
 const PAPF=HEAD+`in vec2 vT;in vec3 vN,vW;uniform sampler2D uA,uB;uniform vec3 uE,uSun,uHor,uShC;uniform float uSh,uDark,uGold,uNight,uAl,uSoft,uWx;out vec4 o;
void main(){vec2 e2=min(vT,1.-vT);
  if(uSh>.5){float s=uSoft,ed=smoothstep(0.,s,e2.x)*smoothstep(0.,s*.8,e2.y),h=abs(fract((vW.x*.8+vW.z*.6)/.045)-.5);float a=ed*uAl*(.85+.28*(1.-smoothstep(.12,.3,h)));o=vec4(uShC*a,a);return;}
  vec3 n=normalize(vN),v=normalize(uE-vW);bool front=gl_FrontFacing;if(dot(n,v)<0.)n=-n;
  vec3 L=normalize(vec3(-.35,.75,.55));float l=dot(n,L),sh=.86+.15*max(l,0.)+.05*min(l,0.);
  vec3 base=mix(vec3(.985,.968,.93),vec3(.86,.825,.75),uDark)*sh;
  vec4 a4=texture(uA,vT),b4=texture(uB,vT);vec3 pl=vec3(.95,.93,.88),A=a4.rgb+pl*(1.-a4.a),B=b4.rgb+pl*(1.-b4.a);float lit=max(0.,-dot(n,L))*(1.-uNight);
  vec3 c=front?base*A*1.10:base*B*1.05*(1.-(.10+.25*lit)*(1.-dot(A,vec3(.333))/max(dot(B,vec3(.333)),.2)));
  c=mix(c,c*mix(vec3(1),uSun,.75)*1.05,uGold*(.35+.4*max(l,0.)));c=mix(c,c*vec3(.84,.85,.90),uNight*.6);c*=1.-.08*uWx;
  c*=.95+.05*smoothstep(0.,.05,min(e2.x,e2.y));float cut=uAl*a4.a;o=vec4(c*cut,cut);}`;
 const CLDV=HEAD+CAM+`layout(location=0) in vec4 aP;layout(location=1) in vec2 aT;out vec2 vT;void main(){vT=aT;vec3 e=aP.xyz;float z=dot(e,vec3(0,sin(uP),-cos(uP)));gl_Position=vec4(e.x*2.*uF/uRes.x,dot(e,vec3(0,cos(uP),sin(uP)))*2.*uF/uRes.y,0.,z);}`;
 const CLDF=HEAD+`in vec2 vT;uniform sampler2D uA;uniform vec3 uHor;uniform float uK;out vec4 o;void main(){vec4 c=texture(uA,vT);c.rgb=mix(c.rgb,uHor*c.a,.16);o=c*uK;}`;
 const LINV=HEAD+`layout(location=0) in vec2 aP;layout(location=1) in vec2 aA;uniform vec2 uRes;out vec2 vA;void main(){vA=aA;gl_Position=vec4(aP.x/uRes.x*2.-1.,1.-aP.y/uRes.y*2.,0,1);}`;
 const LINF=HEAD+`in vec2 vA;uniform vec3 uInk;out vec4 o;void main(){float a=vA.x*(1.-smoothstep(.35,1.,abs(vA.y)));o=vec4(uInk*a,a);}`;

 const LEFV=HEAD+`layout(location=0) in vec2 aP;layout(location=1) in vec4 aC;uniform vec2 uRes;out vec4 vC;void main(){vC=aC;gl_Position=vec4(aP.x/uRes.x*2.-1.,1.-aP.y/uRes.y*2.,0,1);}`;
 const LEFF=HEAD+`in vec4 vC;out vec4 o;void main(){o=vec4(vC.rgb*vC.a,vC.a);}`;
 const LEAF=[.0,.34,.72,.95,1,.90,.66,.34,.0];   // half width along a leaf, stalk to tip

 function rotM(p){const m=(a,b)=>{const r=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)r.push(a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j]);return r;},c=Math.cos,s=Math.sin;
  const Z=a=>[c(a),-s(a),0,s(a),c(a),0,0,0,1],Y=a=>[c(a),0,s(a),0,1,0,-s(a),0,c(a)],X=a=>[1,0,0,0,c(a),-s(a),0,s(a),c(a)];return m(Z(p.bank),m(Y(p.yaw),m(X(p.rx),Z(p.spin))));}
 function lcg(s){s>>>=0;return ()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;}
 function seedOf(id){let h=2166136261;for(const c of String(id))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}

 function create(canvas){const dead={ok:false,lost:false,setPaper(){},draw(){return false;},bounds(){return null;},dispose(){}};let gl=null;
  try{gl=canvas.getContext('webgl2',{antialias:true,alpha:false,depth:true});}catch(e){gl=null;}
  if(!gl)return dead;try{return build(canvas,gl);}catch(e){console.warn('gl scene: build',e);return dead;}}
 function build(cv,gl){
  const Chase=dep('DriftGLChase','./gl-chase.js'),Cloth=dep('DriftPaperCloth','./gl-paper-cloth.js');if(!Chase||!Cloth)throw Error('scene deps missing');
  const prog=(vs,fs)=>{const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h);}
   gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};return {p,u:n=>n in u?u[n]:(u[n]=gl.getUniformLocation(p,n))};};
  const SKYP=prog(HEAD+`layout(location=0) in vec2 aP;uniform vec2 uRes;out vec2 vP;void main(){vP=aP*uRes*.5;gl_Position=vec4(aP,0,1);}`,SKYF),PAP=prog(PAPV,PAPF),CLD=prog(CLDV,CLDF),LIN=prog(LINV,LINF),LEF=prog(LEFV,LEFF);
  const vao=(buf,attrs,stride)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(const [l,n,o] of attrs){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,stride,o);}return v;};
  const quadB=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quadB);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const quad=vao(quadB,[[0,2,0]],0);
  /* the sheet: 25 x 33 points from the cloth */
  const NX=24,NY=32,uv=[],ix=[];for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++)uv.push(i/NX,1-j/NY);
  for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const a=j*(NX+1)+i;ix.push(a,a+1,a+NX+1,a+1,a+NX+2,a+NX+1);}
  const meshB=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,meshB);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array((NX+1)*(NY+1)*6),gl.DYNAMIC_DRAW);const sheet=vao(meshB,[[0,3,0],[1,3,12]],24);
  const uvB=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,uvB);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(uv),gl.STATIC_DRAW);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,0,0);
  const ixB=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ixB);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);
  const cldB=gl.createBuffer(),cldV=vao(cldB,[[0,4,0],[1,2,16]],24),MAXL=96,BREEZE=24,SEG=32,linD=new Float32Array(MAXL*SEG*6*4),linB=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,linB);gl.bufferData(gl.ARRAY_BUFFER,linD,gl.DYNAMIC_DRAW);const linV=vao(linB,[[0,2,0],[1,2,8]],16);
  const NLEAF=40,NSPECK=56,lefD=new Float32Array((NLEAF*(LEAF.length-1)*24+NSPECK*6)*6),lefB=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,lefB);gl.bufferData(gl.ARRAY_BUFFER,lefD,gl.DYNAMIC_DRAW);const lefV=vao(lefB,[[0,2,0],[1,4,8]],24);gl.bindVertexArray(null);
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic'),texs=[];
  const tex=(src,unit)=>{const t=gl.createTexture();texs.push(t);gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,8);return t;};
  const drop=t=>{if(t){gl.deleteTexture(t);texs.splice(texs.indexOf(t),1);}};
  let front=null,back=null,cldT=null,cldKey='',cldN=0,cloth=null,seed=null,box=null,off=false,gone=false,lefN=[0,0];
  const R={ok:true,get lost(){return gone||gl.isContextLost()===true;},setPaper,draw,bounds:()=>box,leaves:()=>lefN,dispose};
  const onLost=e=>{if(e&&e.preventDefault)e.preventDefault();gone=true;};cv.addEventListener('webglcontextlost',onLost);

  function setPaper(a,b){drop(front);drop(back);front=tex(a,0);back=tex(b||a,1);}
  /* the letter view's heaps, drawn once per light and weather into one picture and stood along the horizon */
  function clouds(K,wx,sd){const key=[K.dark,Math.round(K.el/3),Math.round(wx*4),sd].join();if(key===cldKey)return;cldKey=key;
   const rnd=lcg(seedOf(sd)^0x51ed),n=wx>.6?9:wx>.25?8:6,CW=512,CH=384,at=document.createElement('canvas');at.width=CW*3;at.height=CH*3;const x=at.getContext('2d'),v=[];if(!x){cldN=0;return;}
   const pal=heapInk(K,wx);
   for(let i=0;i<n;i++){const giant=wx>.6?i%3===1:wx>.25&&i%4===1,type=giant?4:0,ax=giant?1.9+.5*rnd():1.15+.5*rnd(),ay=giant?1.5+.3*rnd():.72+.3*rnd(),S=rnd()*50,P=Chase.cloudPuffs(type,ax,ay,S,giant?1+Math.floor(rnd()*5):0);
    const X=ax*1.18+.2,Y=ay*1.3+.2,k=Math.min((CW-8)/(2*X),(CH-8)/(2*Y)),sz=(giant?.10:.050+.030*rnd())*(1+.3*wx),yb=-.42*ay,ox=(i%3+.5)*CW,oy=(Math.floor(i/3)+.5)*CH,lw=Math.max(1.3/k,1.35/(sz*890));
    heap(x,{ox,oy,k,X,Y,ax,ay,S,P,C:pal,wx,lw,sp:Math.max(5/k,4.6/(sz*890))});
    /* on the sky ring: a in radians round the horizon, foot on the ground line */
    const az=((i+.5+(rnd()-.5)*.8)/n*2-1)*.62,far=100,cs=Math.cos(az),sn=Math.sin(az),pt=(a,b)=>[far*sn+a*sz*far*cs,(b-yb)*sz*far-.15,-far*cs+a*sz*far*sn,0],u0=(ox-X*k)/at.width,u1=(ox+X*k)/at.width,v0=(oy-Y*k)/at.height,v1=(oy+Y*k)/at.height;
    const A=[...pt(-X,-Y),u0,v1],B=[...pt(X,-Y),u1,v1],C=[...pt(-X,Y),u0,v0],D=[...pt(X,Y),u1,v0];v.push([sz,[...A,...B,...C,...B,...D,...C]]);}
   v.sort((a,b)=>b[0]-a[0]);const d=new Float32Array(v.flatMap(q=>q[1]));gl.bindBuffer(gl.ARRAY_BUFFER,cldB);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);cldN=d.length/6;drop(cldT);cldT=tex(at,2);at.width=at.height=0;}
  function draw(f){
   if(off||R.lost||!front||!f||!f.shot)return false;
   const W=Math.max(1,fin(f.W,390)),H=Math.max(1,fin(f.H,844)),dpr=clamp(fin(f.dpr,2),1,2),bw=Math.round(W*dpr),bh=Math.round(H*dpr),dark=!!f.dark,el=fin(f.el,40),wx=clamp(fin(f.wx,0)),t=fin(f.t,0),w=clamp(fin(f.w,.3)),S=f.shot,p=S.paper,F=H*FK,sd=f.seed==null?'drift':String(f.seed);
   if(cv.width!==bw||cv.height!==bh){cv.width=bw;cv.height=bh;}
   if(seed!==sd){seed=sd;cloth=Cloth.createCloth(seedOf(sd));}
   const L=light(el,dark,wx,Chase),gu=S.gust||{a:0,slide:0,front:0};L.dark=dark;if(!S.clear)clouds({dark,el,L},wx,sd);
   cloth.step(clamp(fin(f.dt,0),0,.1),{wind:[clamp(p.wind),0,0],gust:p.wind*w*.7,wet:0});
   gl.viewport(0,0,bw,bh);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
   const cam=P=>{gl.useProgram(P.p);gl.uniform2f(P.u('uRes'),W,H);gl.uniform1f(P.u('uF'),F);gl.uniform1f(P.u('uP'),S.cam.pitch);gl.uniform1f(P.u('uY'),S.cam.y);};
   cam(SKYP);let q=SKYP;gl.uniform3fv(q.u('uZen'),L.zen);gl.uniform3fv(q.u('uHor'),L.hor);gl.uniform3fv(q.u('uGnd'),L.gnd);gl.uniform3fv(q.u('uSun'),L.sun);gl.uniform3fv(q.u('uInk'),L.ink);gl.uniform1f(q.u('uGold'),L.gold);gl.uniform1f(q.u('uNight'),L.night);gl.uniform1f(q.u('uDark'),dark?1:0);gl.uniform1f(q.u('uWx'),wx);gl.uniform1f(q.u('uSl'),gu.slide);gl.uniform1f(q.u('uGa'),gu.a);gl.uniform1f(q.u('uGu'),gu.front);
   gl.bindVertexArray(quad);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   const ck=1-sm(.02,.3,fin(S.world,0));   // the horizon clouds leave before the map shows, or they would hang over it
   if(!S.clear&&cldN&&ck>0&&S.cam.pitch<1.1&&S.cam.pitch>-1){cam(CLD);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,cldT);gl.uniform1i(CLD.u('uA'),2);gl.uniform3fv(CLD.u('uHor'),L.hor);gl.uniform1f(CLD.u('uK'),ck);gl.bindVertexArray(cldV);gl.drawArrays(gl.TRIANGLES,0,cldN);}
   const wind=gu.a>.01?rush(W,H,F,gu,S.streak,w,fin(f.dir,200),t,L,dark):S.streak>.01?strokes(W,H,t,S.streak,w,fin(f.dir,200),S.phase,L,dark):0;
   if(wind)lines(W,H,0,wind>>1,L,dark);
   lefN=gu.a>.01?leaves(W,H,F,gu,w,fin(f.dir,200),L,dark,wx):[0,0];leafDraw(W,H,0,lefN[0]);
   box=null;
   if(p.alpha>.003){const M=rotM(p);cam(PAP);q=PAP;gl.uniformMatrix3fv(q.u('uM'),true,M);gl.uniform3f(q.u('uAt'),p.x,p.y,p.z);gl.uniform1f(q.u('uFlat'),p.flat);gl.uniform1f(q.u('uBow'),p.bow||0);gl.uniform1f(q.u('uDark'),dark?1:0);gl.uniform1f(q.u('uGold'),L.gold);gl.uniform1f(q.u('uNight'),L.night);gl.uniform1f(q.u('uWx'),wx);
    gl.uniform3f(q.u('uE'),0,S.cam.y,0);gl.uniform3fv(q.u('uSun'),L.sun);gl.uniform3fv(q.u('uHor'),L.hor);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,front);gl.uniform1i(q.u('uA'),0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,back);gl.uniform1i(q.u('uB'),1);
    gl.bindVertexArray(sheet);gl.bindBuffer(gl.ARRAY_BUFFER,meshB);gl.bufferSubData(gl.ARRAY_BUFFER,0,cloth.mesh());
    if(S.shadow>.01){gl.uniform1f(q.u('uSh'),1);gl.uniform1f(q.u('uSoft'),clamp(.05+p.y*.3,.05,.5));gl.uniform1f(q.u('uAl'),S.shadow*(dark?.42:.30)*(1-.35*L.night)*p.alpha);gl.uniform3fv(q.u('uShC'),dark?[.03,.04,.06]:[.20,.21,.27]);gl.drawElements(gl.TRIANGLES,ix.length,gl.UNSIGNED_SHORT,0);}
    gl.enable(gl.DEPTH_TEST);gl.uniform1f(q.u('uSh'),0);gl.uniform1f(q.u('uAl'),p.alpha);gl.drawElements(gl.TRIANGLES,ix.length,gl.UNSIGNED_SHORT,0);gl.disable(gl.DEPTH_TEST);
    box=boundsOf(p,M,S.cam,W,H,F);}
   if(wind)lines(W,H,wind>>1,wind-(wind>>1),L,dark);
   leafDraw(W,H,lefN[0],lefN[1]);
   gl.bindVertexArray(null);return true;}
  function boundsOf(p,M,c,W,H,F){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const s=Math.sin(c.pitch),k=Math.cos(c.pitch);
   for(const [a,b] of [[-.36,-.5],[.36,-.5],[-.36,.5],[.36,.5]]){const x=M[0]*a+M[1]*b+p.x,y=M[3]*a+M[4]*b+p.y-c.y,z=M[6]*a+M[7]*b+p.z,d=s*y-k*z;if(!(d>.05))return null;const X=W/2+x/d*F,Y=H/2-(k*y+s*z)/d*F;x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y);}
   return {x0,y0,x1,y1};}
  /* wind: long thin pencil lines that run with the air. Before the letter leaves they come from below and lift; round a falling letter they pass level */
  function strokes(W,H,t,amt,w,dir,phase,L,dark){const rnd=lcg(977),side=Math.sin((dir+180)*RAD)<0?-1:1,rise=phase==='hold'||phase==='lift'||phase==='away',n=Math.round(10+(BREEZE-10)*w);let o=0;
   for(let i=0;i<n;i++){const a=rnd(),b=rnd(),c=rnd(),sp=(.34+.30*b)*(.7+.6*w),s=(a+t*sp)%1,len=.22+.22*c,al=amt*Math.sin(PI*s)*(.22+.30*b)*(dark?.75:1);
    const pt=u=>{const k=u*1.5-.25,X=W*(side>0?k:1-k);return [X+W*.05*Math.sin(k*5+c*9),H*(rise?(.30+.85*b)-k*(.34+.18*c):.12+.72*b-.05*k)+H*.022*Math.sin(k*6.5+a*20)];};
    let pr=pt(s-len*.5);for(let j=0;j<SEG;j++){const e0=j/SEG,e1=(j+1)/SEG,nx=pt(s-len*.5+len*e1),dx=nx[0]-pr[0],dy=nx[1]-pr[1],l=Math.hypot(dx,dy)||1,hw=.9+.5*c,px=-dy/l*hw,py=dx/l*hw,a0=al*Math.sin(PI*e0),a1=al*Math.sin(PI*e1);
     const V=(x,y,al2,sd2)=>{linD[o++]=x;linD[o++]=y;linD[o++]=al2;linD[o++]=sd2;};V(pr[0]+px,pr[1]+py,a0,1);V(pr[0]-px,pr[1]-py,a0,-1);V(nx[0]+px,nx[1]+py,a1,1);V(nx[0]+px,nx[1]+py,a1,1);V(pr[0]-px,pr[1]-py,a0,-1);V(nx[0]-px,nx[1]-py,a1,-1);pr=nx;}}
   gl.bindBuffer(gl.ARRAY_BUFFER,linB);gl.bufferSubData(gl.ARRAY_BUFFER,0,linD.subarray(0,o));return n;}
  /* the gust: strokes start behind us, rush past on every side in strands, up from under the windward side, and wind round the way the letter flies.
     They come thick with the blow and thin out behind it; the real wind says from which side they come and which way they turn */
  function rush(W,H,F,G,amt,w,dir,t,L,dark){const rnd=lcg(4211),A=air(W,H,F,G,w,dir),way=A.way,wide=A.wide,n=Math.round(64+(MAXL-64)*w);let o=0,m=0;
   let ga=0,gb=0,gc=0;
   for(let i=0;i<n;i++){const f=i%5;if(!f){ga=rnd();gb=rnd();gc=rnd();}   // five lines to a strand of air
    const j5=rnd()-.5,b=gb,c=clamp(gc+(f-2)*.045+j5*.05),e=rnd(),k=i/n,t0=.02+2.2*k*k+.09*rnd(),life=(.95+.55*b)*(1.15-.25*w),s=(G.t-t0)/life;if(!(s>0&&s<1.25))continue;
    const th=-PI/2-way*.75+(ga-.5)*3.7+(f-2)*.05+j5*.06,r=(.42+1.5*c)*(.55+.45*wide),al=G.a*(.30+.42*e)*(1-.35*k)*(dark?.85:1),len=.24+.18*e;
    const pt=v=>A.at(th,r,c,v);
    const h=Math.min(1,s),q=Math.max(0,s-len);if(h-q<.004)continue;let pr=pt(q);m++;
    for(let j=0;j<SEG;j++){const e0=j/SEG,e1=(j+1)/SEG,nx=pt(q+(h-q)*e1),dx=nx[0]-pr[0],dy=nx[1]-pr[1],l=Math.hypot(dx,dy)||1,x=-dy/l,y=dx/l,wd=d=>.55+1.5*(.6+.6*e)/(1+d*.9),h0=wd(pr[2]),h1=wd(nx[2]),fade=d=>1-sm(9,34,d),a0=al*Math.sin(PI*Math.pow(e0,.8))*fade(pr[2]),a1=al*Math.sin(PI*Math.pow(e1,.8))*fade(nx[2]);
     const V=(X,Y,A,S)=>{linD[o++]=X;linD[o++]=Y;linD[o++]=A;linD[o++]=S;};V(pr[0]+x*h0,pr[1]+y*h0,a0,1);V(pr[0]-x*h0,pr[1]-y*h0,a0,-1);V(nx[0]+x*h1,nx[1]+y*h1,a1,1);V(nx[0]+x*h1,nx[1]+y*h1,a1,1);V(pr[0]-x*h0,pr[1]-y*h0,a0,-1);V(nx[0]-x*h1,nx[1]-y*h1,a1,-1);pr=nx;}}
   if(!m)return 0;gl.bindBuffer(gl.ARRAY_BUFFER,linB);gl.bufferSubData(gl.ARRAY_BUFFER,0,linD.subarray(0,o));return m;}
  /* the moving air: from behind us (v = 0) round and in on the point the letter flies to. Strokes and leaves ride the same air */
  function air(W,H,F,G,w,dir){const way=Math.sin((dir+180)*RAD)<0?-1:1,vx=W/2+G.x*F,vy=H*.5-G.y*F,near=.42,wide=Math.min(1,W/H*1.1);
   return {way,wide,at(th,r,c,v){const d=near*Math.exp(4.6*v),g=th+way*.50*Math.log(d/near),j=r+.05*Math.sin(v*9+c*20);return [vx+(Math.cos(g)*j-way*.55*(.4+.6*w)*Math.exp(-v*2.2))*F/d,vy-(Math.sin(g)*j*.95)*F/d,d];}};}
  /* what the gust lifts: dry leaves tumbling, and small bits of straw and seed. Near ones pass in front of the sheet, the rest go with it */
  function leaves(W,H,F,G,w,dir,L,dark,wx){const rnd=lcg(8093),A=air(W,H,F,G,w,dir),out=[[],[]],n=Math.round(24+(NLEAF-24)*w),m=Math.round(34+(NSPECK-34)*w),shade=mix(1,.50,L.night)*(dark?.88:1)*(1-.12*wx),ink=mixv(dark?[.12,.13,.17]:[.26,.24,.24],[.10,.11,.17],L.night);
   const COL=[[.80,.63,.33],[.72,.45,.28],[.56,.60,.36],[.86,.74,.47],[.63,.38,.27]];
   for(let i=0;i<n+m;i++){const leaf=i<n,a=rnd(),b=rnd(),c=rnd(),e=rnd(),q=rnd(),t0=.10+1.75*Math.pow(rnd(),1.75),life=(leaf?1.75+.9*b:1.35+.7*b)*(1.15-.25*w),s=(G.t-t0)/life;if(!(s>0&&s<1))continue;
    const th=-PI/2-A.way*.75+(a-.5)*4.2,r=(.36+1.25*c)*(.55+.45*A.wide),bob=.06*Math.sin(G.t*(2.4+2*e)+q*20),P=A.at(th,r+bob,c,s),N=A.at(th,r+bob,c,s+.012),d=P[2],al=clamp(G.a*1.4)*sm(0,.06,s)*(1-sm(9,26,d));if(al<.02||P[0]<-60||P[0]>W+60||P[1]<-60||P[1]>H+60)continue;
    const D=out[d<1.5||(i%4===0&&d<4)?1:0],V=(x,y,k,g)=>D.push(x,y,k[0],k[1],k[2],g);
    if(!leaf){const dx=N[0]-P[0],dy=N[1]-P[1],l=Math.hypot(dx,dy)||1,ln=clamp((.010+.022*e)*F/d,1.6,9),hw=clamp(.0035*F/d,.5,1.5),ux=dx/l,uy=dy/l,k=mixv(ink,COL[i%5],.35).map(v=>v*shade),x=P[0],y=P[1],p1=[x-uy*hw,y+ux*hw],p2=[x+uy*hw,y-ux*hw],p3=[x+ux*ln-uy*hw*.4,y+uy*ln+ux*hw*.4],p4=[x+ux*ln+uy*hw*.4,y+uy*ln-ux*hw*.4];
     for(const z of [p1,p2,p3,p3,p2,p4])V(z[0],z[1],k,al*.75);continue;}
    const sz=clamp((.040+.036*e)*F/d,2.4,34),turn=q*6.28+G.t*(2.2+3.2*a)*(b<.5?-1:1),roll=Math.cos(c*20+G.t*(4+4*b)),wd=sz*.27*(.22+.78*Math.abs(roll)),bend=sz*.20*Math.sin(c*9+G.t*3.1),cs=Math.cos(turn),sn=Math.sin(turn);
    let k=COL[Math.floor(q*4.99)];k=mixv(k,[1,.97,.88],roll<0?.24:.04).map(v=>v*shade);const kd=k.map(v=>v*.86),lw=clamp(sz*.045,.45,1.1),at=(u,v)=>{const X=(u-.5)*sz,Y=v+bend*Math.sin(u*PI);return [P[0]+X*cs-Y*sn,P[1]+X*sn+Y*cs];},M=LEAF.length-1;
    for(let j=0;j<M;j++){const u0=j/M,u1=(j+1)/M,h0=LEAF[j]*wd,h1=LEAF[j+1]*wd,quad4=(p,q2,r2,s2,kk,g)=>{V(...p,kk,g);V(...q2,kk,g);V(...r2,kk,g);V(...r2,kk,g);V(...q2,kk,g);V(...s2,kk,g);};
     quad4(at(u0,0),at(u0,h0),at(u1,0),at(u1,h1),k,al);quad4(at(u0,-h0),at(u0,0),at(u1,-h1),at(u1,0),kd,al);   // two halves of the blade
     quad4(at(u0,h0-lw*.3),at(u0,h0+lw*.7),at(u1,h1-lw*.3),at(u1,h1+lw*.7),ink,al*.72);quad4(at(u0,-h0-lw*.7),at(u0,-h0+lw*.3),at(u1,-h1-lw*.7),at(u1,-h1+lw*.3),ink,al*.72);}}
   const a=Math.min(out[0].length,lefD.length),b=Math.min(out[1].length,lefD.length-a);lefD.set(a<out[0].length?out[0].slice(0,a):out[0]);lefD.set(b<out[1].length?out[1].slice(0,b):out[1],a);if(a+b){gl.bindBuffer(gl.ARRAY_BUFFER,lefB);gl.bufferSubData(gl.ARRAY_BUFFER,0,lefD.subarray(0,a+b));}return [a/6,b/6];}
  function leafDraw(W,H,from,n){if(!n)return;gl.useProgram(LEF.p);gl.uniform2f(LEF.u('uRes'),W,H);gl.bindVertexArray(lefV);gl.drawArrays(gl.TRIANGLES,from,n);}
  function lines(W,H,from,n,L,dark){if(!n)return;gl.useProgram(LIN.p);gl.uniform2f(LIN.u('uRes'),W,H);gl.uniform3fv(LIN.u('uInk'),mixv(dark?[.72,.76,.84]:[.34,.37,.44],[.86,.88,.94],L.night));gl.bindVertexArray(linV);gl.drawArrays(gl.TRIANGLES,from*SEG*6,n*SEG*6);}
  function dispose(){if(off)return;off=true;cv.removeEventListener('webglcontextlost',onLost);if(R.lost)return;try{for(const x of texs.splice(0))gl.deleteTexture(x);for(const b of [quadB,meshB,uvB,ixB,cldB,linB,lefB])gl.deleteBuffer(b);for(const v of [quad,sheet,cldV,linV,lefV])gl.deleteVertexArray(v);for(const P of [SKYP,PAP,CLD,LIN,LEF])gl.deleteProgram(P.p);}catch(e){}}
  return R;
 }
 const api={holdAt,releaseAt,arriveAt,lostAt,LOST_S,LOST_GUST,LOST_GONE,light,wordsLight,heap,heapInk,create,RELEASE_S,ARRIVE_S,PICK_S};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftGLScene=api;
})(typeof globalThis!=='undefined'?globalThis:this);
