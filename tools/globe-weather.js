/* Weather lying on the globe, and the wind drawn in the same hand (only behind ?gl=1).
   build(letter, {at(u) -> unit vector on the way, half (km), ER, rain(v) mm/h, wind(v) -> {e,n} km/h}) -> generator, a row of work per step, returning
     {mid, e1, e2, half, px, empty, cover(v) 0..1}: the letter's real rain and wind fields and the weather code of each leg as an M x M map round the middle of the way: R rain, G snow, B storm, A cloud.
     Cloud is one sheet drawn out by the wind: heaps stand where the rain is, from each a tail thins out downwind, thin veil joins neighbours. Rain, snow and storm stay where the data has them.
   field(letter, o) = the whole build at once. NONE = no map yet, or a clear sky.
   create(canvas) -> {ready(), draw(ctx, {G, W, H, dpr, T, dark, reduced, sun, field, from, mix, letter, wind: [x,y]})}
     WebGL2: the sheet seen from above, rain and snow over it. from + mix 0..1 = the map before this one (null = clear sky) and how far it has turned into field.
     only = true: rain, snow and lightning alone; the globe itself draws the cloud (gl-globe.js, one sheet with the world's).
     letter = unit vector kept clear of cloud, or null. wind = its direction on the screen (y down), length = strength 0..1; the cloud is shaded along it, the rain leans with it.
     ready() is false without WebGL2 or while the context is lost: the caller then draws the old shading.
   strokes(ctx, lines, alpha, frame): canvas 2D wind lines, slate over open ground, light by night, white where they comb a cloud. */
(function(root){
 'use strict';
 const M=114,GR=144/M,SPAN=1.15;   // M divides by Q; the noise was drawn on 144 cells, GR keeps its size
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);},fr=x=>x-Math.floor(x),hash=n=>fr(Math.sin(n*12.9898)*43758.5453);
 const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,unit=v=>{const m=Math.hypot(v.x,v.y,v.z)||1;return {x:v.x/m,y:v.y/m,z:v.z/m};},cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
 function* build(L,o){
  const half=o.half/o.ER,mid=unit(o.at(.5)),n=unit(cross(o.at(0),o.at(1))),e1=unit(cross(n,mid)),lg=(L&&L.lg)||[];
  const cell=v=>{const an=Math.acos(clamp(dot(v,mid),-1,1)),x=dot(v,e1),y=dot(v,n),l=Math.hypot(x,y)||1,k=an/l/half/SPAN*.5;return [(x*k+.5)*M-.5,(y*k+.5)*M-.5];};
  const point=(i,j)=>{const x=((i+.5)/M*2-1)*SPAN*half,y=((j+.5)/M*2-1)*SPAN*half,a=Math.hypot(x,y)||1e-9,s=Math.sin(a)/a,c=Math.cos(a);return {x:mid.x*c+(e1.x*x+n.x*y)*s,y:mid.y*c+(e1.y*x+n.y*y)*s,z:mid.z*c+(e1.z*x+n.z*y)*s};};
  /* rain and wind are smooth: read every 6th cell, blend between */
  const Q=6,K=Math.ceil(M/Q)+2,cr=new Float32Array(K*K),cx=new Float32Array(K*K),cy=new Float32Array(K*K);
  for(let j=0;j<K;j++){for(let i=0;i<K;i++){const v=point(i*Q-Q/2,j*Q-Q/2),w=o.wind(v),q=Math.hypot(v.x,v.z)||1,E={x:v.z/q,y:0,z:-v.x/q},U=cross(v,E),d={x:E.x*w.e+U.x*w.n,y:E.y*w.e+U.y*w.n,z:E.z*w.e+U.z*w.n};cr[j*K+i]=o.rain(v);cx[j*K+i]=dot(d,e1);cy[j*K+i]=dot(d,n);}yield;}
  const read=(F,x,y)=>{x=clamp(x/Q+.5,0,K-1.001);y=clamp(y/Q+.5,0,K-1.001);const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,p=j*K+i;return (F[p]*(1-f)+F[p+1]*f)*(1-g)+(F[p+K]*(1-f)+F[p+K+1]*f)*g;};
  const hs=(x,y)=>fr(Math.sin(x*127.1+y*311.7+mid.x*37)*43758.5453),vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return (hs(i,j)*(1-u)+hs(i+1,j)*u)*(1-v)+(hs(i,j+1)*(1-u)+hs(i+1,j+1)*u)*v;};
  /* sources: what the sky is made of before the wind draws it out */
  const hl=[];const S=new Float32Array(M*M),Z=new Float32Array(M*M),C=new Float32Array(M*M),D=new Float32Array(M*M),R=new Float32Array(M*M),u=M/2/SPAN;
  for(let k=0;k<lg.length;k++){const l=lg[k],c=l[8]||0,fair=c>=1&&c<=3,snow=(c>=71&&c<=77)||c===85||c===86,T=snow?S:c>=95?Z:fair?C:null;if(!T)continue;
   const p=cell(unit(o.at((k+.5)/lg.length))),h=hs(k*3.1,7),r=u*(snow?.30:c>=95?.20:.13+.10*h),pw=fair?.30+.14*c:1,sx=fair?(hs(k,3)-.5)*u*.30:0,sy=fair?(hs(k,5)-.5)*u*.85:0;if((c===96||c===99))hl.push(((p[0]+.5)/M*2-1)*SPAN,((p[1]+.5)/M*2-1)*SPAN,.17,c===99?1:.55);
   const y0=Math.max(0,Math.floor(p[1]+sy-r*2.4)),y1=Math.min(M,Math.ceil(p[1]+sy+r*2.4)),x0=Math.max(0,Math.floor(p[0]+sx-r*2.4)),x1=Math.min(M,Math.ceil(p[0]+sx+r*2.4));
   for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){const g=Math.exp(-((i-p[0]-sx)**2+(j-p[1]-sy)**2)/(r*r))*1.25*pw;if(g>T[j*M+i])T[j*M+i]=g;}yield;}
  for(let j=0;j<M;j++){for(let i=0;i<M;i++){const p=j*M+i,x=i/M,y=j/M,wx=(vn(x*7+3,y*7)-.5)*.11*M+(vn(x*17,y*17+5)-.5)*.06*M,wy=(vn(x*7,y*7+40)-.5)*.11*M+(vn(x*17+60,y*17)-.5)*.06*M,mm=Math.max(0,read(cr,i+wx,j+wy)-.02);   // bent, so the squares of the coarse data do not show
   const big=vn(x*4.6,y*4.6)*.6+vn(x*10+9,y*10)*.4;                      // shape inside one coarse square of data; none where the data is dry
   R[p]=mm*(.5+1.1*smooth(.28,.72,big));
   D[p]=Math.max(Math.min(1,Math.pow(R[p],.42)*.74),Math.min(1,S[p])*(.25+.75*smooth(.30,.66,big)),Math.min(1,Z[p])*(.45+.55*smooth(.25,.6,big)),C[p]*smooth(.22,.62,big));}yield;}
  /* let the wind draw it out: every cell looks upwind along the real streamline; near sources count most, far ones leave a thin tail.
     Steps and streak noise are laid out once per cell, so the walk itself is only look-ups. */
  const STEP=1.5/GR,LEN=20,b=v=>Math.round(clamp(v)*255),px=new Uint8Array(M*M*4),X=new Float32Array(M*M),Y=new Float32Array(M*M),fine=new Float32Array(M*M),wide=new Float32Array(M*M);let empty=true;
  for(let j=0;j<M;j++){for(let i=0;i<M;i++){const p=j*M+i,wx=read(cx,i,j),wy=read(cy,i,j),sp=Math.hypot(wx,wy),k=sp<1?0:STEP*(.55+.45*Math.min(1,sp/30))/sp;X[p]=wx*k;Y[p]=wy*k;fine[p]=vn(i*.42*GR,j*.42*GR);wide[p]=vn(i*.15*GR+70,j*.15*GR);}yield;}
  for(let j=0;j<M;j++){for(let i=0;i<M;i++){const p=j*M+i;let x=i,y=j,c=p,tail=0,veil=0,str=fine[p],ns=1,bnd=wide[p],nb=1;
   for(let s=1;s<=LEN;s++){x-=X[c];y-=Y[c];const a=Math.round(x),e=Math.round(y);if(a<0||e<0||a>=M||e>=M||(X[c]===0&&Y[c]===0))break;c=e*M+a;const d=D[c]*(1-s/(LEN+1));if(d>tail)tail=d;veil+=d;bnd+=wide[c];nb++;if(s<=11){str+=fine[c];ns++;}}
   str=smooth(.36,.64,str/ns);bnd=smooth(.34,.66,bnd/nb);                  // fine streaks, and broad rolls of cloud, both lying along the wind
   const own=D[p],body=own*(.66+.30*bnd+.10*str),thin=Math.max(tail*.62,veil/LEN*1.1)*(.35+.75*str),e=Math.min(1,R[p]/.6),ed=Math.max(Math.abs((i+.5)/M*2-1),Math.abs((j+.5)/M*2-1)),fade=ed<.6?1:(1-smooth(.74,.97,ed+(vn(i*.09*GR,j*.09*GR)-.5)*.16))*(1-smooth(.90,.985,ed)),s=Math.min(1,S[p])*fade,z=Math.min(1,Z[p])*fade,a=b(Math.min(.97,Math.max(body,thin))*fade);   // the map of the data ends: thin out before it does
   px[p*4]=b(Math.pow(R[p],.42)*.62*(1-s*.7)*fade);px[p*4+1]=b(s*(.35+.65*Math.max(e,own)));px[p*4+2]=b(z*(.45+.55*e));px[p*4+3]=a;if(a>12)empty=false;}yield;}
  const cover=v=>{const [x,y]=cell(v),i=Math.round(x),j=Math.round(y);return i<0||j<0||i>=M||j>=M?0:smooth(.18,.62,px[(j*M+i)*4+3]/255);};
  return {mid,e1,e2:n,half,px,empty,cover,hl:hl.length>32?Array.from({length:32},(_,i)=>hl[Math.round((i>>2)*(hl.length/4-1)/7)*4+i%4]):hl};
 }
 const field=(L,o)=>{const job=build(L,o);let s;do s=job.next();while(!s.done);return s.value;},NONE={px:new Uint8Array(M*M*4),empty:true,cover:()=>0};
 const VS=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
 const FS=`#version 300 es
precision highp float;precision highp int;
uniform vec2 uRes,uC,uAnchor,uWind,uKeep;uniform float uOnly,uR,uDpr,uT,uHalf,uDark,uFlash,uFlashK,uLod;uniform mat3 uInv;uniform vec3 uMid,uE1,uE2,uSun;uniform sampler2D uF;uniform vec4 uHl[8];out vec4 o;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
/* pencil rows, p in px: gap between rows, length of a stroke, width, share of strokes drawn, slide along the row */
float pen(vec2 p,float gap,float len,float w,float cov,float slide){p.y+=.35*gap*sin(p.x/len*2.3+floor(p.y/gap)*.7);float r=floor(p.y/gap),a=h1(vec2(r,3.));float x=p.x/len+a*7.-slide*(.7+.6*a),s=floor(x),k=h1(vec2(s,r+11.));
  float e=smoothstep(0.,.14,fract(x))*(1.-smoothstep(.72,1.,fract(x))),d=abs(fract(p.y/gap)-.5)*gap,ww=w*(.7+.5*k);
  return e*smoothstep(0.,.06,cov)*smoothstep(k-.10,k+.10,cov)*(.55+.45*h1(vec2(s+5.,r)))*(1.-smoothstep(ww*.35,ww*.35+w*.75,d));}
vec2 along(vec2 p,vec2 d){return vec2(dot(p,d),dot(p,vec2(-d.y,d.x)));}
vec4 fld(vec2 u){vec2 t=u/${SPAN.toFixed(2)}*.5+.5;if(any(lessThan(t,vec2(0)))||any(greaterThan(t,vec2(1))))return vec4(0);return texture(uF,t);}
/* round lobes of a cloud top: 1 in the middle of a lobe */
float lobe(vec2 p){vec2 i=floor(p);float m=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=i+vec2(x,y);vec2 c=g+.5+.38*vec2(h1(g)-.5,h1(g+17.)-.5)*2.;m=min(m,length(p-c)/(.62+.25*h1(g+5.)));}return 1.-m;}
/* heaps of unlike size: big lobes in one place, small ones in the next */
float top(vec2 u){float c=fld(u).a,k=smoothstep(.35,.65,vn(u*3.1+5.));return -.30*(1.-smoothstep(0.,.12,c))+c*1.15-.62+mix(.34*lobe(u*5.2),.22*lobe(u*10.5+3.),k)+.13*lobe(u*19.+7.)+.12*(vn(u*4.2)-.5);}
vec4 c=vec4(0);
void over(vec3 col,float a){a=clamp(a,0.,1.);float n=c.a+a-c.a*a;c=vec4(mix(c.rgb,col,a/max(n,1e-4)),n);}
void main(){
  vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr,v=(s-uC)/uR;v.y=-v.y;float r2=dot(v,v);if(r2>=.998){o=vec4(0);return;}
  vec3 w=uInv*vec3(v,sqrt(1.-r2));float rim=smoothstep(.04,.30,sqrt(1.-r2));
  vec2 t=vec2(dot(w,uE1),dot(w,uE2));float tl=length(t);vec2 a=tl>1e-5?t/tl*atan(tl,dot(w,uMid)):vec2(0),u=a/uHalf;
  if(max(abs(u.x),abs(u.y))>${SPAN.toFixed(2)}){o=vec4(0);return;}
  float lt=max(uDark,1.-smoothstep(-.12,.10,dot(w,uSun)));
  vec2 wob=vec2(vn(u*9.),vn(u*9.+40.))-.5;vec4 f=fld(u+wob*.05);float rain=f.r*(1.-f.g),snow=f.g,storm=f.b;
  vec3 slate=mix(vec3(.30,.36,.46),vec3(.62,.70,.82),lt),blue=mix(vec3(.16,.27,.50),vec3(.64,.78,.96),lt),viol=mix(vec3(.25,.22,.40),vec3(.70,.70,.92),lt);
  vec2 up=normalize(vec2(uE1.y,uE2.y)+1e-4),li=normalize(up*.8-vec2(up.y,-up.x)*.6),uu=u+.012*vec2(sin(uT*.05),cos(uT*.043)),A=(s-uAnchor)/clamp(uR*uHalf/190.,.55,1.);   // whole globe on screen: smaller strokes, same drawing
  float e=.012,h=top(uu),hs=top(uu+li*.055),hl=top(uu+li*e),hx=top(uu+vec2(li.y,-li.x)*e),gr=length(vec2(hl-h,hx-h))/e;
  float m=smoothstep(-.04,.30,h),sh=smoothstep(.05,.40,hs)*(1.-m),slope=(h-hl)/e/max(gr,.4),wet=clamp(f.r*.75+storm*.5,0.,1.);
  float open=mix(.30,1.,smoothstep(12.,44.,length(s-uKeep))),core=smoothstep(.42,.80,f.a);   // the letter is never buried; the core is where the data has the most cloud
  /* its shade on the ground. These strokes lie on the map, so they keep their size by zoom steps, the next finer set fading in before each step */
  float zf=fract(uLod),px=exp2(zf),fin=smoothstep(.55,1.,zf);vec2 q=along(a*exp2(floor(uLod))*260.,vec2(.882,-.471));
  float g1=pen(q,3.1,24.,1.15/px,.8,0.);if(fin>0.)g1=mix(g1,pen(q*2.,3.1,24.,2.3/px,.8,0.),fin);
  over(mix(vec3(.24,.29,.38),vec3(.03,.05,.10),lt),(sh*.17+sh*g1*.36)*open);
  /* thin veil first: it joins the heaps, and the map shows through it */
  bool wd=dot(uWind,uWind)>0.;vec2 cd=wd?normalize(uWind):vec2(.882,-.471);
  float th=smoothstep(.05,.50,f.a)*(.75+.5*vn(u*13.));vec3 pale=mix(vec3(.985,.985,.975),vec3(.62,.68,.78),lt);
  over(pale,th*mix(.40,.22,lt));over(pale,pen(along(A,cd)+31.,5.4,40.,1.2,th*.55,0.)*mix(.34,.18,lt));
  /* the sheet, then its shading: along the wind, heavier away from the light */
  over(mix(mix(vec3(.99,.988,.975),vec3(.70,.755,.835),wet),mix(vec3(.66,.71,.80),vec3(.42,.49,.63),wet),lt),m*open*mix(mix(.62,.56,wet),mix(.90,.80,wet),core));
  over(mix(mix(slate,viol,storm),vec3(.58,.59,.61),(1.-smoothstep(.03,.30,max(wet,snow*.5)))*(1.-lt)),m*pen(along(A,cd),3.,26.,.80,smoothstep(0.,.9,-slope)*.70+wet*.16,0.)*(.46-.12*wet));
  /* the rolls: light catches the side toward it, the far side falls into shade. This is what keeps a wide rain area a cloud */
  float rl=fld(u+li*.028).a-fld(u-li*.028).a+(mix(lobe(u*7.),lobe(u*15.+4.),.22)-.42)*mix(.15,.10,lt)*smoothstep(.25,.6,f.a),lit=smoothstep(.03,mix(.19,.26,lt),-rl)*m,dim=smoothstep(.03,mix(.21,.27,lt),rl)*m;
  over(mix(vec3(1.,.998,.985),vec3(.74,.80,.89),lt),lit*open*mix(.90,.58,lt)*(1.-.25*storm));
  float dry=1.-smoothstep(.03,.30,max(wet,snow*.5));vec3 ash=mix(vec3(.56,.57,.58),vec3(.52,.57,.66),lt);   // a dry cloud is shaded in grey, so its shade is not read as rain
  over(mix(mix(vec3(.44,.51,.64),vec3(.16,.20,.31),lt),ash,dry),dim*open*mix(.42,.20,dry));over(mix(mix(slate,viol,storm),ash,dry),dim*open*mix(1.35,.75,dry)*pen(along(A,cd)+77.,3.0,24.,1.0,.85,0.)*.44);
  /* the edge toward the light is drawn: a white rim, broken by the lobes; downwind it stays soft */
  float ew=smoothstep(.02,.20,h)*(1.-smoothstep(.20,.46,h))*smoothstep(-.1,.7,h-hl>0.?slope:0.)*smoothstep(.22,.45,f.a);over(mix(vec3(1.,.998,.985),vec3(.80,.86,.95),lt),ew*open*mix(.80,.36,lt));
  if(uOnly>.5)c=vec4(0);   // the globe draws this cloud, in one sheet with the world's
  /* rain leans with the wind; blown up the picture it would cross the wind lines, so then it falls nearly straight */
  vec2 rd=normalize(vec2(uWind.x*mix(.12,.85,smoothstep(-.2,.5,uWind.y)),1.));
  over(blue,pen(along(A,rd)+9.,4.3,21.,1.05,smoothstep(.2,1.,rain)*mix(.62,.42,lit),uT*1.3)*.84);
  /* snow: flakes that sway as they sink */
  if(snow>.03)for(int i=0;i<2;i++){float fi=float(i),cs=i==0?13.:21.;vec2 p=A+vec2(sin(uT*.7+fi*2.+A.y*.03)*3.,-uT*(9.+5.*fi)),g=floor(p/cs),k=vec2(h1(g+fi*9.),h1(g+31.+fi*9.)),d=(fract(p/cs)-(.22+.56*k))*cs;float r=.9+h1(g+5.),l=length(d),on=step(1.-snow*.8,h1(g+77.));
    over(mix(vec3(.42,.50,.66),vec3(.20,.26,.40),lt),on*(1.-smoothstep(r+.5,r+1.2,l))*.55);over(vec3(1.,.998,.98),on*(1.-smoothstep(r-.3,r+.4,l)));}
  float hail=0.;for(int i=0;i<8;i++)if(uHl[i].w>0.){float d=length(u-uHl[i].xy)/uHl[i].z;hail=max(hail,uHl[i].w*(1.-smoothstep(.55,1.25,d)));}
  if(hail>.03)for(int i=0;i<2;i++){float fi=float(i),cs=i==0?12.:17.,sp=i==0?46.:62.;float col=floor(A.x/cs),ph=h1(vec2(col,fi+3.));vec2 p=vec2(A.x,A.y-uT*sp*(.85+.3*ph)-ph*90.),g=vec2(col,floor(p.y/(cs*1.7))),k=vec2(h1(g+fi*9.),h1(g+31.+fi*9.)),d=vec2((fract(p.x/cs)-(.25+.5*k.x))*cs,(fract(p.y/(cs*1.7))-(.3+.4*k.y))*cs*1.7);
    float z=h1(g+5.),r=.75+1.25*z*z,l=length(d),on=step(1.-hail*.85,h1(g+77.));
    over(mix(vec3(.36,.44,.60),vec3(.86,.91,1.),lt),on*(1.-smoothstep(.35,1.05,abs(d.x)))*step(d.y,0.)*smoothstep(-6.-5.*r,-r,d.y)*.62);
    over(mix(vec3(.24,.30,.44),vec3(.12,.16,.28),lt),on*(1.-smoothstep(r+.3,r+1.1,l))*.62);over(vec3(1.,.998,.985),on*(1.-smoothstep(r-.3,r+.4,l)));}
  /* lightning lights one heap from inside, a different one each time */
  if(uFlash>0.){vec2 at=(vec2(h1(vec2(uFlashK,3.)),h1(vec2(uFlashK,8.)))-.5)*vec2(1.1,.35);float g=length(u-at)/.17;over(vec3(1.,.975,.90),storm*uFlash*exp(-g*g)*.85);}
  float al=c.a*rim;o=vec4(c.rgb*al,al);
}`;
 function create(cv){
  let gl=null,U={},sent=null,lost=false,ok=false;const mixed=new Uint8Array(M*M*4);
  function init(){ok=false;U={};sent=null;
   try{
    if(!gl)gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false});if(!gl)return;
    const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h);}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))return;gl.useProgram(p);
    for(const m of FS.matchAll(/uniform \w+ ([^;]+);/g))for(const n of m[1].split(',')){const q=n.replace(/\[\d+\]/,'');U[q]=gl.getUniformLocation(p,q);}
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const a=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    gl.uniform1i(U.uF,0);ok=true;
   }catch(e){ok=false;}
  }
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});cv.addEventListener('webglcontextrestored',()=>{lost=false;init();});init();
  const ready=()=>ok&&!lost&&!gl.isContextLost();
  function draw(ctx,f){
   const F=f.field,O=f.from||NONE,k=f.mix;if(!ready()||F===NONE||F.empty&&(O.empty||k>=1))return;
   const G=f.G,d=Math.min(1.5,f.dpr||1),w=Math.round(f.W*d),h=Math.round(f.H*d);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}gl.viewport(0,0,w,h);
   if(k<1){sent=null;for(let i=0;i<mixed.length;i++)mixed[i]=O.px[i]+(F.px[i]-O.px[i])*k+.5;}
   if(sent!==F){sent=k<1?null:F;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,M,M,0,gl.RGBA,gl.UNSIGNED_BYTE,k<1?mixed:F.px);}
   const X=G.rotate({x:1,y:0,z:0}),Y=G.rotate({x:0,y:1,z:0}),Z=G.rotate({x:0,y:0,z:1}),n=G.project(G.rotate(F.mid)),T=f.reduced?0:f.T,v3=(k,v)=>gl.uniform3f(U[k],v.x,v.y,v.z);
   gl.uniformMatrix3fv(U.uInv,false,[X.x,Y.x,Z.x,X.y,Y.y,Z.y,X.z,Y.z,Z.z]);   // columns of the inverse = rows of the turn
   gl.uniform2f(U.uRes,w,h);gl.uniform2f(U.uC,G.CX,G.CY);gl.uniform2f(U.uAnchor,n.x,n.y);gl.uniform2f(U.uWind,f.wind[0],f.wind[1]);const l=f.letter&&G.project(G.rotate(f.letter));gl.uniform2f(U.uKeep,l&&l.z>0?l.x:-999,l&&l.z>0?l.y:-999);{const late=!O.hl||!O.hl.length||k>=.5,a=new Float32Array(32),h=late?F.hl:O.hl,g=late?(O.hl&&O.hl.length?2*k-1:k):1-2*k;if(h)for(let i=0;i<h.length;i++)a[i]=i%4===3?h[i]*clamp(g,0,1):h[i];gl.uniform4fv(U.uHl,a);}v3('uMid',F.mid);v3('uE1',F.e1);v3('uE2',F.e2);v3('uSun',f.sun);
   const u=T/2.6,i=Math.floor(u),at=(u-i-hash(i*3.7)*.8)/.12,flash=!f.reduced&&hash(i*7.1)<.55&&at>0&&at<1?Math.exp(-at*4):0;
   for(const [k,v] of [['uOnly',f.only?1:0],['uR',G.R],['uDpr',d],['uT',T%600],['uHalf',F.half],['uDark',f.dark?1:0],['uFlash',flash],['uFlashK',i%4096],['uLod',Math.log2(G.R/260)]])gl.uniform1f(U[k],v);
   gl.drawArrays(gl.TRIANGLES,0,3);ctx.drawImage(cv,0,0,f.W,f.H);
  }
  return {ready,draw};
 }
 const INK=['86,98,122','190,204,226','255,255,252'];
 /* about half the calm lines, thin, swelling where the gust runs; every gust and every strand of a storm stays */
 function strokes(ctx,lines,alpha,f){
  if(!lines||!lines.length)return;const {G,T,sun,field:F}=f,grown=f.from?1:f.mix,B=new Map(),put=(ink,a,wi,p,q)=>{if(a<.02)return;const key=ink*1000+Math.min(24,Math.round(a*32))*10+wi;let r=B.get(key);if(!r)B.set(key,r=[]);r.push(p.x,p.y,q.x,q.y);};
  for(let l=0;l<lines.length;l++){const ln=lines[l],last=ln.length-1;if(l%2&&ln.w===undefined&&!(ln.g&&ln.g.some(g=>g>.1)))continue;
   if(ln._wf!==F){ln._wf=F;ln._wc=ln.map(F.cover);}
   const inten=clamp((ln.spd||10)/70,.12,1),head=(T*(.17+inten*.30)+l*.137)%1.35,pts=ln.map(v=>{const r=G.rotate(v);return r.z<.02?null:G.project(r);});
   for(let i=1;i<=last;i++){const p=pts[i-1],q=pts[i];if(!p||!q||(p.x<-8&&q.x<-8)||(p.x>G.W+8&&q.x>G.W+8)||(p.y<-8&&q.y<-8)||(p.y>G.H+8&&q.y>G.H+8))continue;
    const x=i/last,g=ln.g?ln.g[i]:0,near=Math.max(0,1-Math.abs(x-head)*(3.2+g*3)),ends=Math.sin(Math.PI*Math.min(1,x*.92+.08)),depth=.35+.65*Math.sqrt(Math.max(0,(p.z+q.z)*.5));
    const a=Math.min(.6,alpha*(ln.w===undefined?1:ln.w)*depth*ends*(.13+inten*.20+near*(.30+inten*.40))*(1+g*1.5)),wi=Math.min(5,Math.round((near*.8+inten*.5)*ends*4)),c=ln._wc[i]*grown,pale=f.dark?1:smooth(.10,-.10,dot(ln[i],sun));
    put(pale>.5?1:0,a*(1-c)*(1-.25*pale),wi,p,q);put(2,a*c*(1.45-.60*pale),wi,p,q);}}
  ctx.lineCap='round';
  for(const [key,r] of B){ctx.strokeStyle='rgba('+INK[Math.floor(key/1000)]+','+(Math.floor(key%1000/10)/32).toFixed(3)+')';ctx.lineWidth=.6+(key%10)*.28;ctx.beginPath();for(let i=0;i<r.length;i+=4){ctx.moveTo(r[i],r[i+1]);ctx.lineTo(r[i+2],r[i+3]);}ctx.stroke();}
 }
 const api={build,field,NONE,create,strokes};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftGlobeWeather=api;
})(typeof globalThis!=='undefined'?globalThis:this);
