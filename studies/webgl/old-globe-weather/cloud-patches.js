/* RETIRED 23 Dec 2026: the look before "one sheet drawn out by the wind". Kept to compare in try.html; not part of the app. */
/* Weather lying on the globe, and the wind drawn in the same hand (only behind ?gl=1).
   field(marks, letter, {at(u) → unit vector on the way, half (km), ER}) → {mid, e1, e2, half, px, empty, cover(v) 0..1}
     The letter's real rain field and the weather code of each leg as an N x N map round the middle of the way: R rain, G snow, B storm, A cloud.
   create(canvas) → {ready(), draw(ctx, {G, W, H, dpr, T, dark, reduced, sun, field, wind: [x,y]})}
     WebGL2: sheets of cloud seen from above, rain and snow over them. wind = its direction on the screen (y down), length = strength 0..1; the cloud is shaded along it, the rain leans with it.
     ready() is false without WebGL2 or while the context is lost: the caller then draws the old shading.
   strokes(ctx, lines, alpha, frame): canvas 2D wind lines, slate over open ground, light by night, white where they comb a cloud. */
(function(root){
 'use strict';
 const N=96,SPAN=1.15,FULL=(2*SPAN/N/.16)**2*48;   // FULL = strokes one finished layer of shading leaves in one cell
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);},fr=x=>x-Math.floor(x),hash=n=>fr(Math.sin(n*12.9898)*43758.5453);
 const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,unit=v=>{const m=Math.hypot(v.x,v.y,v.z)||1;return {x:v.x/m,y:v.y/m,z:v.z/m};},cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
 function field(marks,L,o){
  const half=o.half/o.ER,mid=unit(o.at(.5)),n=unit(cross(o.at(0),o.at(1))),e1=unit(cross(n,mid)),lg=(L&&L.lg)||[];
  const cell=v=>{const an=Math.acos(clamp(dot(v,mid),-1,1)),x=dot(v,e1),y=dot(v,n),l=Math.hypot(x,y)||1,k=an/l/half/SPAN*.5;return [(x*k+.5)*N-.5,(y*k+.5)*N-.5];};
  let R=new Float32Array(N*N);
  for(const s of (marks&&marks.hatch)||[]){const [x,y]=cell(s.a),i=Math.round(x),j=Math.round(y);if(i>=0&&j>=0&&i<N&&j<N)R[j*N+i]+=1/FULL;}
  for(const [dx,dy] of [[1,0],[0,1],[1,0],[0,1]]){const Q=new Float32Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){let s=0,k=0;for(let d=-2;d<=2;d++){const a=i+dx*d,b=j+dy*d,g=[1,4,6,4,1][d+2];if(a>=0&&b>=0&&a<N&&b<N){s+=R[b*N+a]*g;k+=g;}}Q[j*N+i]=s/k;}R=Q;}
  /* a leg's weather code is one soft blot on the way; fair clouds stand to either side of it */
  const S=new Float32Array(N*N),Z=new Float32Array(N*N),C=new Float32Array(N*N);
  lg.forEach((l,k)=>{const c=l[8]||0,fair=c>=1&&c<=3,snow=(c>=71&&c<=77)||c===85||c===86,D=snow?S:c>=95?Z:fair?C:null;if(!D)return;
   const p=cell(unit(o.at((k+.5)/lg.length))),side=fair?(k%2?1:-1)*N/2/SPAN*.17:0,r=N/2/SPAN*(snow?.31:c>=95?.20:.15),pw=fair?.42+.10*c:1;
   for(let j=0;j<N;j++)for(let i=0;i<N;i++){const g=Math.exp(-((i-p[0])**2+(j-p[1]-side)**2)/(r*r))*1.25*pw;if(g>D[j*N+i])D[j*N+i]=g;}});
  /* real cloud comes in heaps with sky between them (same letter, same heaps) */
  const hs=(x,y)=>fr(Math.sin(x*127.1+y*311.7+mid.x*37)*43758.5453),vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return (hs(i,j)*(1-u)+hs(i+1,j)*u)*(1-v)+(hs(i,j+1)*(1-u)+hs(i+1,j+1)*u)*v;};
  const heap=(x,y)=>clamp((vn(x/8.5,y/8.5)*.8+vn(x/4+40,y/4)*.2-.43)/.17),px=new Uint8Array(N*N*4),b=v=>Math.round(clamp(v)*255);let empty=true;
  for(let i=0;i<N*N;i++){const e=Math.min(1,R[i]/.8),s=Math.min(1,S[i]),z=Math.min(1,Z[i]),h=heap(i%N,Math.floor(i/N)),a=b(Math.max(Math.min(.95,R[i]/2.6)*(1-Math.min(1,s*1.2)),s*(.06+.90*h),z*(.30+.67*h),C[i]));
   px.set([b(R[i]/3.2),b(s*(.35+.65*e)),b(z*(.45+.55*e)),a],i*4);if(a>12)empty=false;}
  const cover=v=>{const [x,y]=cell(v),i=Math.round(x),j=Math.round(y);return i<0||j<0||i>=N||j>=N?0:smooth(.22,.55,px[(j*N+i)*4+3]/255);};
  return {mid,e1,e2:n,half,px,empty,cover};
 }
 const VS=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
 const FS=`#version 300 es
precision highp float;precision highp int;
uniform vec2 uRes,uC,uAnchor,uWind;uniform float uR,uDpr,uT,uHalf,uDark,uFlash,uFlashK,uLod;uniform mat3 uInv;uniform vec3 uMid,uE1,uE2,uSun;uniform sampler2D uF;out vec4 o;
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
float top(vec2 u){float c=fld(u).a;return -.30*(1.-smoothstep(0.,.12,c))+c*1.05-.50+.30*lobe(u*7.)+.15*lobe(u*16.1+7.)+.10*(vn(u*4.2)-.5);}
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
  vec2 up=normalize(vec2(uE1.y,uE2.y)+1e-4),li=normalize(up*.8-vec2(up.y,-up.x)*.6),uu=u+.012*vec2(sin(uT*.05),cos(uT*.043)),A=s-uAnchor;
  float e=.012,h=top(uu),hs=top(uu+li*.055),hl=top(uu+li*e),hx=top(uu+vec2(li.y,-li.x)*e),gr=length(vec2(hl-h,hx-h))/e;
  float m=smoothstep(-.02,.20,h),sh=smoothstep(0.,.25,hs)*(1.-m),slope=(h-hl)/e/max(gr,.4),wet=clamp(f.r*.75+storm*.5,0.,1.);
  /* its shade on the ground. These strokes lie on the map, so they keep their size by zoom steps, the next finer set fading in before each step */
  float zf=fract(uLod),px=exp2(zf),fin=smoothstep(.55,1.,zf);vec2 q=along(a*exp2(floor(uLod))*260.,vec2(.882,-.471));
  float g1=pen(q,3.1,24.,1.15/px,.8,0.);if(fin>0.)g1=mix(g1,pen(q*2.,3.1,24.,2.3/px,.8,0.),fin);
  over(mix(vec3(.24,.29,.38),vec3(.03,.05,.10),lt),sh*.16+sh*g1*.30);
  /* the sheet, then its shading: along the wind, heavier away from the light */
  over(mix(mix(vec3(.985,.985,.97),vec3(.66,.72,.80),wet),mix(vec3(.62,.67,.76),vec3(.40,.46,.58),wet),lt),m*mix(.62,.50,wet));
  bool wd=dot(uWind,uWind)>0.;vec2 cd=wd?normalize(uWind):vec2(.882,-.471);
  over(mix(slate,viol,storm),smoothstep(-.06,.10,h)*pen(along(A,cd),3.,22.,.80,(smoothstep(-.1,.9,-slope)*.75+wet*.45)*1.1,0.)*(.40-.14*wet));
  /* rain leans with the wind; blown up the picture it would cross the wind lines, so then it falls nearly straight */
  vec2 rd=normalize(vec2(uWind.x*mix(.12,.85,smoothstep(-.2,.5,uWind.y)),1.));
  over(blue,pen(along(A,rd)+9.,4.3,21.,1.05,smoothstep(.2,1.,rain)*.62,uT*1.3)*.84);
  /* snow: flakes that sway as they sink */
  if(snow>.03)for(int i=0;i<2;i++){float fi=float(i),cs=i==0?13.:21.;vec2 p=A+vec2(sin(uT*.7+fi*2.+A.y*.03)*3.,-uT*(9.+5.*fi)),g=floor(p/cs),k=vec2(h1(g+fi*9.),h1(g+31.+fi*9.)),d=(fract(p/cs)-(.22+.56*k))*cs;float r=.9+h1(g+5.),l=length(d),on=step(1.-snow*.8,h1(g+77.));
    over(mix(vec3(.42,.50,.66),vec3(.20,.26,.40),lt),on*(1.-smoothstep(r+.5,r+1.2,l))*.55);over(vec3(1.,.998,.98),on*(1.-smoothstep(r-.3,r+.4,l)));}
  /* lightning lights one heap from inside, a different one each time */
  if(uFlash>0.){vec2 at=(vec2(h1(vec2(uFlashK,3.)),h1(vec2(uFlashK,8.)))-.5)*vec2(1.1,.35);float g=length(u-at)/.17;over(vec3(1.,.975,.90),storm*uFlash*exp(-g*g)*.85);}
  float al=c.a*rim;o=vec4(c.rgb*al,al);
}`;
 function create(cv){
  let gl=null,U={},sent=null,lost=false,ok=false;
  function init(){ok=false;U={};sent=null;
   try{
    if(!gl)gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false});if(!gl)return;
    const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h);}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))return;gl.useProgram(p);
    for(const m of FS.matchAll(/uniform \w+ ([^;]+);/g))for(const n of m[1].split(','))U[n]=gl.getUniformLocation(p,n);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const a=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    gl.uniform1i(U.uF,0);ok=true;
   }catch(e){ok=false;}
  }
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});cv.addEventListener('webglcontextrestored',()=>{lost=false;init();});init();
  const ready=()=>ok&&!lost&&!gl.isContextLost();
  function draw(ctx,f){
   const F=f.field;if(!ready()||F.empty)return;
   const G=f.G,d=Math.min(1.5,f.dpr||1),w=Math.round(f.W*d),h=Math.round(f.H*d);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}gl.viewport(0,0,w,h);
   if(sent!==F){sent=F;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,F.px);}
   const X=G.rotate({x:1,y:0,z:0}),Y=G.rotate({x:0,y:1,z:0}),Z=G.rotate({x:0,y:0,z:1}),n=G.project(G.rotate(F.mid)),T=f.reduced?0:f.T,v3=(k,v)=>gl.uniform3f(U[k],v.x,v.y,v.z);
   gl.uniformMatrix3fv(U.uInv,false,[X.x,Y.x,Z.x,X.y,Y.y,Z.y,X.z,Y.z,Z.z]);   // columns of the inverse = rows of the turn
   gl.uniform2f(U.uRes,w,h);gl.uniform2f(U.uC,G.CX,G.CY);gl.uniform2f(U.uAnchor,n.x,n.y);gl.uniform2f(U.uWind,f.wind[0],f.wind[1]);v3('uMid',F.mid);v3('uE1',F.e1);v3('uE2',F.e2);v3('uSun',f.sun);
   const u=T/2.6,i=Math.floor(u),at=(u-i-hash(i*3.7)*.8)/.12,flash=!f.reduced&&hash(i*7.1)<.55&&at>0&&at<1?Math.exp(-at*4):0;
   for(const [k,v] of [['uR',G.R],['uDpr',d],['uT',T%600],['uHalf',F.half],['uDark',f.dark?1:0],['uFlash',flash],['uFlashK',i%4096],['uLod',Math.log2(G.R/260)]])gl.uniform1f(U[k],v);
   gl.drawArrays(gl.TRIANGLES,0,3);ctx.drawImage(cv,0,0,f.W,f.H);
  }
  return {ready,draw};
 }
 const INK=['86,98,122','190,204,226','255,255,252'];
 /* about half the calm lines, thin, swelling where the gust runs; every gust and every strand of a storm stays */
 function strokes(ctx,lines,alpha,f){
  if(!lines||!lines.length)return;const {G,T,sun,field:F}=f,B=new Map(),put=(ink,a,wi,p,q)=>{if(a<.02)return;const key=ink*1000+Math.min(24,Math.round(a*32))*10+wi;let r=B.get(key);if(!r)B.set(key,r=[]);r.push(p.x,p.y,q.x,q.y);};
  for(let l=0;l<lines.length;l++){const ln=lines[l],last=ln.length-1;if(l%2&&ln.w===undefined&&!(ln.g&&ln.g.some(g=>g>.1)))continue;
   if(ln._wf!==F){ln._wf=F;ln._wc=ln.map(F.cover);}
   const inten=clamp((ln.spd||10)/70,.12,1),head=(T*(.17+inten*.30)+l*.137)%1.35,pts=ln.map(v=>{const r=G.rotate(v);return r.z<.02?null:G.project(r);});
   for(let i=1;i<=last;i++){const p=pts[i-1],q=pts[i];if(!p||!q||(p.x<-8&&q.x<-8)||(p.x>G.W+8&&q.x>G.W+8)||(p.y<-8&&q.y<-8)||(p.y>G.H+8&&q.y>G.H+8))continue;
    const x=i/last,g=ln.g?ln.g[i]:0,near=Math.max(0,1-Math.abs(x-head)*(3.2+g*3)),ends=Math.sin(Math.PI*Math.min(1,x*.92+.08)),depth=.35+.65*Math.sqrt(Math.max(0,(p.z+q.z)*.5));
    const a=Math.min(.6,alpha*(ln.w===undefined?1:ln.w)*depth*ends*(.13+inten*.20+near*(.30+inten*.40))*(1+g*1.5)),wi=Math.min(5,Math.round((near*.8+inten*.5)*ends*4)),c=ln._wc[i],pale=f.dark?1:smooth(.10,-.10,dot(ln[i],sun));
    put(pale>.5?1:0,a*(1-c)*(1-.25*pale),wi,p,q);put(2,a*c*(1.45-.60*pale),wi,p,q);}}
  ctx.lineCap='round';
  for(const [key,r] of B){ctx.strokeStyle='rgba('+INK[Math.floor(key/1000)]+','+(Math.floor(key%1000/10)/32).toFixed(3)+')';ctx.lineWidth=.6+(key%10)*.28;ctx.beginPath();for(let i=0;i<r.length;i+=4){ctx.moveTo(r[i],r[i+1]);ctx.lineTo(r[i+2],r[i+3]);}ctx.stroke();}
 }
 const api={field,create,strokes};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftGlobeWeatherPatches=api;
})(typeof globalThis!=='undefined'?globalThis:this);
