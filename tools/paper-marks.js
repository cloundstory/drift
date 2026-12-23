/* What the weather leaves on the paper, worked out as a surface instead of drawn as outlines.
   Folds and crumples are height, seen only through the light that falls on them (from the upper left);
   water is a front that crept along the fibres and dried, so its rim is uneven and comes and goes.
   paint(ctx,W,H,{wet,storm,gust,ice,age},seed): ctx is in CSS pixels, each amount is 0..1. Same seed, same sheet. */
(function(root){
 'use strict';
 const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v);};
 const N=256,LAT=new Float32Array(N*N);{let s=40503;for(let i=0;i<LAT.length;i++){s=(Math.imul(s,1664525)+1013904223)>>>0;LAT[i]=s/4294967296;}}
 function vn(x,y){const xi=Math.floor(x),yi=Math.floor(y);let u=x-xi,v=y-yi;u=u*u*(3-2*u);v=v*v*(3-2*v);
  const a=(yi&255)*N,b=((yi+1)&255)*N,c=xi&255,d=(xi+1)&255,p=LAT[a+c],q=LAT[b+c];return p+(LAT[a+d]-p)*u+((q+(LAT[b+d]-q)*u)-(p+(LAT[a+d]-p)*u))*v;}
 const fbm=(x,y)=>vn(x,y)*.5+vn(x*2.03+17,y*2.03+5)*.27+vn(x*4.1+3,y*4.1+31)*.15+vn(x*8.3+11,y*8.3+7)*.08;
 function grid(w,h,u,st,f){const nx=Math.ceil(w*u/st)+2,ny=Math.ceil(h*u/st)+2,a=new Float32Array(nx*ny);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)a[j*nx+i]=f(i*st,j*st);
  return (x,y)=>{x/=st;y/=st;const i=x|0,j=y|0,u=x-i,v=y-j,k=j*nx+i,p=a[k]+(a[k+1]-a[k])*u,q=a[k+nx]+(a[k+nx+1]-a[k+nx])*u;return p+(q-p)*v;};}
 function layout(m,seed,H){ // everything in units of 1/300 of the width
  // every mark draws from its own stream, so more rain adds drops and never moves the ones already there
  const G=k=>{let s=(Math.imul(seed+1,0x9E3779B1)^Math.imul(k+1,0x85EBCA6B))>>>0;const f=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};f();f();return f;};let R=G(0);
  const W=300,drops=[],folds=[],k=m.wet,pick=[R(),R(),R(),R()].map(v=>Math.floor(v*4));let warp=1,crack=null;
  const drop=(x,y,r,sy=1)=>drops.push({x,y,r,sy});
  if(k>.02){R=G(1);
   if(pick[0]===0){ // crept in from the sides
    const n=2+Math.round(k*3);for(let i=0;i<n;i++){const R=G(100+i),left=R()<.5,y=(R()<.5?R()*.3:.7+R()*.3)*H,r=(20+R()*30)*(.5+k*.7);drop(left?-r*.25:W+r*.25,y,r,1.1+R()*.7);if(R()<.6)drop(left?r*.35:W-r*.35,y+r*(R()-.4),r*(.45+R()*.3));}}
   else if(pick[0]===1){ // ran down from the top
    const c=W*(.2+R()*.6),n=3+Math.round(k*4);drop(c,-30,42+k*20,.75);drop(c+(R()-.5)*90,-20,24+k*10,.8);
    for(let i=0;i<n;i++){const R=G(200+i),x=clamp(c+(R()+R()-1)*130,8,W-8),len=(24+R()*R()*190)*(.4+k*.7),w=2.6+R()*3.4,b=(R()-.5)*16;for(let j=0;j<=20;j++){const t=j/20;drop(x+b*t*t+Math.sin(t*5+i*2)*2.2,len*t-6,w*(1.5-t*.55+(j===20?.22:0)),1.5);}}warp=.42;}
   else if(pick[0]===2){ // one corner lay in water
    const cx=R()<.5?0:W,cy=R()<.3?0:H,r=70+k*85;drop(cx,cy,r,.8+R()*.4);drop(cx+(cx?-1:1)*r*.55,cy,r*.6);drop(cx,cy+(cy?-1:1)*r*.6,r*.5);warp=1.5;}
   else { // caught by rain
    const n=9+Math.round(k*22);for(let i=0;i<n;i++){const R=G(300+i),r=1.8+Math.pow(R(),3.2)*15*(.6+k*.6);drop(R()*W,R()*H,r,.86+R()*.3);if(r>7&&R()<.6){const b=drops[drops.length-1],t=R()*6.28,e=r*(1.7+R()*1.3);drop(b.x+Math.cos(t)*e,b.y+Math.sin(t)*e,1+R()*1.6);}}warp=.34;}
  }
  const fold=(x0,y0,x1,y1,w,a,line=1)=>folds.push({x0,y0,x1,y1,w,a,line,L:Math.hypot(x1-x0,y1-y0)||1,cut:0});
  const g=m.storm;
  if(g>.02){R=G(2);const a=.45+g*.55,across=(y,t,w,k)=>fold(-40,y-t,W+40,y+t,w,k),down=(x,t,w,k)=>fold(x-t,-40,x+t,H+40,w,k); // folds run from edge to edge, the way a sheet really folds
   if(pick[1]===0){down(W*(.4+R()*.2),(R()-.5)*16,60,a);across(H*(.36+R()*.28),(R()-.5)*18,54,-a*.8);}
   else if(pick[1]===1){const n=2+Math.round(g*2);for(let i=0;i<n;i++)across(H*(i+1)/(n+1)+(R()-.5)*44,(R()-.5)*34,14+R()*16,(i%2?-1:1)*a*(.55+R()*.4));}
   else if(pick[1]===2){const x=W*(.3+R()*.4),y=H*(.3+R()*.4),n=4+Math.round(g*2);let t=R()*3.14;for(let i=0;i<n;i++){t+=3.1416/n*(.6+R()*.8);const l=H*(.5+R()*.5),m=H*(.18+R()*.5),ox=(R()-.5)*46,oy=(R()-.5)*46;fold(x+ox-Math.cos(t)*l,y+oy-Math.sin(t)*l,x+ox+Math.cos(t)*m,y+oy+Math.sin(t)*m,24+R()*24,(i%2?-1:1)*a*(.34+R()*.3),.9);}}
   else {const right=R()<.5,low=R()<.6,r=62+g*50,cx=right?W:0,cy=low?H:0,X=right?-1:1,Y=low?-1:1;fold(cx+X*r-X*-r*.6,cy-Y*r*.72,cx-X*r*.6,cy+Y*r*1.92,34,a*1.1);across(H*(.3+R()*.35),(R()-.5)*90,40,-a*.6);}
  }
  R=G(3);const toss=m.gust>.02?{k:.35+m.gust*.65,cs:[74,58,66,46][pick[2]],o:R()*200,x:W*(.2+R()*.6),y:H*(.2+R()*.6)}:null;
  const dents=[];if(m.hail>.02){const n=Math.round(5+m.hail*30);for(let i=0;i<n;i++){const R=G(500+i),big=R()*R(),r=2.3+big*4.6,q={x:8+R()*(W-16),y:8+R()*(H-16),r,d:.20+.26*R()+.10*m.hail,sy:.85+R()*.3,o:R()*90,c:[]};if(m.hail>.45&&big>.42){const k=2+Math.floor(R()*2);let a=R()*6.28;for(let j=0;j<k;j++){a+=1.7+R()*1.2;q.c.push({a,l:3+R()*7});}}dents.push(q);}}
  R=G(4);if(m.ice>.02) crack={kind:pick[3],x:W*(.3+R()*.4),y:H*(.3+R()*.4),side:Math.floor(R()*4),o:R()*200,a:R()*6.28};
  return {drops,folds,crack,toss,warp,dents};
 }
 function paint(ctx,W,H,m,seed){for(const _ of steps(ctx,W,H,m,seed));}
 function* steps(ctx,W,H,m,seed){
  const amt=k=>clamp(+m[k]||0,0,1),M={wet:amt('wet'),storm:amt('storm'),gust:amt('gust'),ice:amt('ice'),hail:amt('hail')},age=amt('age');if(!(M.wet+M.storm+M.gust+M.ice+M.hail+age>.02)||!(W>0&&H>0))return;
  const res=Math.min(1.25,Math.sqrt(240000/(W*H))),w=Math.max(2,Math.round(W*res)),h=Math.max(2,Math.round(H*res)),u=300/w,HH=h*u,lay=layout(M,seed,HH),n=w*h,z=new Float32Array(n),tint=new Float32Array(n),line=new Float32Array(n),sh=new Float32Array(n),so=(seed%97)*1.7;
  // water
  if(lay.drops.length){const kw=.45+.55*M.wet,D=lay.drops,wp=lay.warp;
   const G1=grid(w,h,u,4,(x,y)=>fbm(x*.022+so,y*.022)-.5),G2=grid(w,h,u,4,(x,y)=>fbm(x*.022+40,y*.022+so)-.5),G3=grid(w,h,u,4,(x,y)=>.18+.82*smooth(.36,.62,fbm(x*.03+so+9,y*.03+4))),G4=grid(w,h,u,3,(x,y)=>fbm(x*.05+60,y*.05+so)),
    ND=(x,y)=>{let d=1e3;for(const o of D){const v=Math.hypot(x-o.x,(y-o.y)/o.sy)-o.r;if(v<d)d=v;}return d;},GN=grid(w,h,u,5,(x,y)=>ND(x,y)<16+wp*22?1:0),G5=grid(w,h,u,5,(x,y)=>{const near=smooth(75,-5,ND(x,y));return((vn(x*.013+so+20,y*.024+9)-.5)*(3+9*near)+(vn(x*.031+so,y*.05+30)-.5)*3.4*near)*kw;});
   for(let j=0,i=0;j<h;j++,yield)for(let e=0;e<w;e++,i++){const x=e*u,y=j*u,cw=G5(x,y),nb=GN(x,y);if(nb<.004){z[i]+=cw;continue;}const f1=G1(x,y),f2=G2(x,y),g1=vn(x*.12+so,y*.12)*.6+vn(x*.3+7,y*.3+so)*.4-.5;
    const px=x+wp*(f1*34+g1*7),py=y+wp*(f2*34+g1*7);let d=1e3,rr=1;for(const o of D){const dx=px-o.x,dy=(py-o.y)/o.sy,v=Math.sqrt(dx*dx+dy*dy)-o.r;if(v<d+6){const t=clamp(.5+.5*(d-v)/6,0,1);if(v<d)rr=o.r;d=wp===.34?Math.min(d,v):d+(v-d)*t-6*t*(1-t);}}
    const pm=G3(x,y),th=.75+.5*vn(x*.3,y*.3);
    if(d<3){const rim=d>0?Math.exp(-d*d*2.6):Math.exp(-d*d*.42/th),soft=d<0?Math.exp(d/Math.min(13,rr*.42+1.5)):0,ins=d<0?1:0;
     let t=.045*ins+.105*soft*(.5+.5*pm)+.20*rim*pm;
     if(rr>14&&d<0){const d2=d+rr*.30+(G4(x,y)-.5)*16,p2=smooth(.42,.66,G4(x*.52+20,y*.52));t+=.10*p2*(d2>0?Math.exp(-d2*d2*1.8):Math.exp(-d2*d2*.12));}
     tint[i]=t*kw*(.88+.24*vn(x*.8,y*.8));}
    z[i]+=cw;}
  }

  // hail: small hard hits. A bowl pressed into the sheet with a low rim, none quite round
  if(lay.dents.length){for(const o of lay.dents){const R=o.r*1.7,x0=Math.max(0,Math.floor((o.x-R)/u)),x1=Math.min(w-1,Math.ceil((o.x+R)/u)),y0=Math.max(0,Math.floor((o.y-R)/u)),y1=Math.min(h-1,Math.ceil((o.y+R)/u));
    for(let j=y0;j<=y1;j++)for(let e=x0;e<=x1;e++){const dx=e*u-o.x,dy=j*u-o.y,q=Math.hypot(dx,dy*o.sy)/(o.r*(.82+.36*vn(dx/o.r+o.o,dy/o.r+o.o))),i=j*w+e;
     if(q<1){const b=1-q*q;z[i]-=o.d*o.r*b*b;tint[i]+=.035*o.d*b;}z[i]+=o.d*o.r*.10*Math.exp(-(q-1.12)*(q-1.12)*22);}
    for(const c of o.c)for(let t=0;t<=c.l;t+=u*.6){const g=c.a+Math.sin(t*.35+o.o)*.16,x=o.x+Math.cos(g)*(o.r*.8+t),y=o.y+Math.sin(g)*(o.r*.8+t),e=Math.round(x/u),j=Math.round(y/u);if(e<1||j<1||e>=w-1||j>=h-1)continue;const k=.75*(1-t/c.l);line[j*w+e]=Math.max(line[j*w+e],k);line[j*w+e+1]=Math.max(line[j*w+e+1],k*.4);}}
   yield;}
  // folds and crumples
  for(const f of lay.folds){const tx=(f.x1-f.x0)/f.L,ty=(f.y1-f.y0)/f.L,reach=f.w*4,x0=Math.max(0,Math.floor((Math.min(f.x0,f.x1)-reach)/u)),x1=Math.min(w-1,Math.ceil((Math.max(f.x0,f.x1)+reach)/u)),y0=Math.max(0,Math.floor((Math.min(f.y0,f.y1)-reach)/u)),y1=Math.min(h-1,Math.ceil((Math.max(f.y0,f.y1)+reach)/u)),fd=Math.min(90,f.L*.3);
   yield;for(let j=y0;j<=y1;j++)for(let e=x0;e<=x1;e++){const x=e*u-f.x0,y=j*u-f.y0,t=x*tx+y*ty,end=Math.min(t,f.L-t);if(end<=0)continue;const bend=(vn(t*.011+f.x0,f.y0*.1)-.5)*7+(vn(t*.09+f.y0,f.x0)-.5)*.7,s=x*-ty+y*tx+bend,as=Math.abs(s);if(as>reach)continue;const i=j*w+e,q=smooth(0,fd,end);
    sh[i]-=f.a*(s/(as+1.1))*Math.exp(-as/(f.w*(s<0?1:.62)))*(.45+1.0*vn(t*.014+f.x0,s*.02+f.y0))*q*(-ty*.62+tx*.78)*.075;if(as<3)line[i]+=Math.abs(f.a)*f.line*q*Math.exp(-s*s*1.5)*(.16+.62*vn(t*.05+f.x0,3)*(.55+.9*vn(t*.5,f.y0)));}}
  // tossed about, or frozen: flat facets, each tilted its own way, meeting at a soft ridge
  const cell=(px,py,cs,o,r)=>{const a0=Math.floor(px/cs),b0=Math.floor(py/cs);let d1=1e9,d2=1e9,A=0,B=0,C=0,D=0,nx=0,ny=0,mx=0,my=0;
   for(let b=b0-1;b<=b0+1;b++)for(let a=a0-1;a<=a0+1;a++){const u1=LAT[((b+51)&255)*N+((a+o)&255)],v1=LAT[((b+7)&255)*N+((a+o+90)&255)],qx=(a+.08+.84*u1)*cs,qy=(b+.08+.84*v1)*cs,d=(qx-px)*(qx-px)+(qy-py)*(qy-py);
    if(d<d1){d2=d1;C=A;D=B;mx=nx;my=ny;d1=d;A=u1;B=v1;nx=qx;ny=qy;}else if(d<d2){d2=d;C=u1;D=v1;mx=qx;my=qy;}}
   r[0]=(d2-d1)/(2*Math.max(1e-3,Math.hypot(mx-nx,my-ny)));r[1]=(A*7.3+B*3.1)%1-.5;r[2]=(C*7.3+D*3.1)%1-.5;r[3]=(A+B+C+D)*1.7%1;},r=[0,0,0,0];
  if(lay.toss){const c=lay.toss,o=Math.floor(c.o);for(let j=0,i=0;j<h;j++,yield)for(let e=0;e<w;e++,i++){const x=e*u,y=j*u,mk=(1-.72*smooth(60,300,Math.hypot(x-c.x,y-c.y)))*c.k;
    const wx=x+(vn(x*.05+c.o,y*.05)-.5)*9,wy=y+(vn(x*.05,y*.05+c.o)-.5)*9;
    for(let q=0;q<2;q++){cell(q?wx*.8+wy*.6:wx,q?wy*.8-wx*.6:wy,q?c.cs*.46:c.cs,o+q*37,r);const t=.5+.5*smooth(0,q?5:9,r[0]),f=(r[1]*t+r[2]*(1-t))*(q?.6:1)*smooth(q?.5:.15,q?.8:.5,vn(x*.02+q*50+c.o,y*.02));sh[i]+=f*mk*.085;line[i]+=mk*(q?.22:.42)*smooth(.35,.75,r[3])*Math.exp(-r[0]*r[0]*1.7);}}}
  if(lay.crack){const c=lay.crack,ki=M.ice,o=Math.floor(c.o),K1=grid(w,h,u,4,(x,y)=>fbm(x*.03+c.o,y*.03)-.5),K2=grid(w,h,u,2.5,(x,y)=>(fbm(x*.05+5,y*.05+c.o)-.5)*26),K3=grid(w,h,u,2.5,(x,y)=>(fbm(x*.05+c.o,y*.05+50)-.5)*26);
   for(let j=0,i=0;j<h;j++,yield)for(let e=0;e<w;e++,i++){const x=e*u,y=j*u;let g;
    if(c.kind===0)g=[y,300-x,HH-y,x][c.side]/(c.side%2?150:190);else if(c.kind===1)g=Math.hypot(x-c.x,y-c.y)/165;else if(c.kind===2)g=Math.abs((x-c.x)*Math.sin(c.a)-(y-c.y)*Math.cos(c.a))/72;else g=1.25-fbm(x*.012+c.o,y*.012)*1.35;
    const mk=smooth(1,.1,g+K1(x,y)*.8)*(.45+.55*ki);if(mk<.02)continue;
    const wx=x+K2(x,y),wy=y+K3(x,y);
    for(let q=0;q<(mk>.5?2:1);q++){cell(wx,wy,q?15:41,o+q*61,r);const keep=smooth(q?.62:.25,q?.80:.45,r[3]+mk*.18)*(q?smooth(.5,.95,mk):1);line[i]+=mk*keep*(q?.45:1.15)*Math.exp(-r[0]*r[0]*(q?7:3.6));if(!q)sh[i]+=(r[1]*smooth(0,7,r[0]))*mk*.022;}}
  }
  const old=new Float32Array(n);
  if(age>.02){const GA=grid(w,h,u,5,(x,y)=>{const d=Math.min(x,300-x,y,HH-y),v=fbm(x*.016+so+70,y*.016+3);return age*(.10+.62*Math.exp(-d/(16+46*v))*(.45+v));}),sp=[];for(let i=0;i<Math.round(age*16);i++){const a=LAT[(i*7+(seed|0)*13)&65535],b=LAT[(i*11+(seed|0)*29+500)&65535],c=LAT[(i*17+(seed|0)*3+900)&65535];sp.push([a*300,b*HH,.8+c*c*3.6]);}
   for(let j=0,i=0;j<h;j++,yield)for(let e=0;e<w;e++,i++)old[i]=GA(e*u,j*u);
   for(const [x,y,r] of sp){const R=r*2.2;for(let j=Math.max(0,((y-R)/u)|0);j<Math.min(h,(y+R)/u);j++)for(let e=Math.max(0,((x-R)/u)|0);e<Math.min(w,(x+R)/u);e++){const d=Math.hypot(e*u-x,j*u-y)*(.8+.5*vn(e*u*.7,j*u*.7));old[j*w+e]+=age*.42*Math.exp(-d*d/(r*r*.5));}}}
  // light it, and lay it over the paper
  const cv=ctx.canvas.ownerDocument.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d'),im=g.createImageData(w,h),o=im.data,K=.30/u;
  for(let j=0,i=0;j<h;j++,yield)for(let e=0;e<w;e++,i++){const gx=z[e<w-1?i+1:i]-z[e>0?i-1:i],gy=z[j<h-1?i+w:i]-z[j>0?i-w:i];
   let s=(gx*.62+gy*.78)*K*.5;s+=sh[i];s=s>0?s/(1+s*3):s/(1-s*4.5);const L=clamp(.978+s,.74,1)*(1-Math.min(.30,line[i]*.17)),t=Math.min(.5,tint[i]),y=Math.min(.6,old[i]);
   o[i*4]=255*L*(1-t*.36-y*.05);o[i*4+1]=255*L*(1-t*.47-y*.085);o[i*4+2]=255*L*(1-t*.68-y*.165);o[i*4+3]=255;}
  g.putImageData(im,0,0);ctx.save();ctx.globalCompositeOperation='multiply';ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(cv,0,0,W,H);ctx.restore();cv.width=cv.height=0;
 }
 /* The same marks as a picture to multiply over any drawing of the sheet; null when the journey left none. */
 function map(doc,w,h,m,seed){const j=mapJob(doc,w,h,m,seed);let r;while(!(r=j.next()).done);return r.value;}
 function* mapJob(doc,w,h,m,seed){if(!(['wet','storm','gust','ice','hail','age'].some(k=>+m[k]>.02)))return null;const cv=doc.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);yield* steps(g,w,h,m,seed);return cv;}
 /* The edge of a handmade sheet: long uneven waver, a few worn spots, soft corners. Cuts the bitmap, so call it last. */
 function edge(ctx,W,H,seed,wear=0){
  const k=W/300,so=(seed%89)*2.3,P=[],a=1.35+wear*1.1,st=2.2*k,cr=(2.2+wear*3)*k;
  const off=(t,q)=>{const v=vn(t*.035/k+so,q*9),f=vn(t*.21/k+so,q*9+4),g=vn(t*.75/k,q*9+so);return (.7+a*(v*.9+f*.55+g*.2)+wear*3*smooth(.74,.95,vn(t*.022/k+50+so,q*7)))*Math.min(k,1.25);};
  const side=(L,q,f)=>{const n=Math.ceil(L/st);for(let i=0;i<n;i++){const t=i/n*L,c=Math.min(t,L-t),r=c<cr?cr-Math.sqrt(Math.max(0,cr*cr-(cr-c)*(cr-c))):0;P.push(f(t,off(t,q)+r));}};
  side(W,0,(t,o)=>[t,o]);side(H,1,(t,o)=>[W-o,t]);side(W,2,(t,o)=>[W-t,H-o]);side(H,3,(t,o)=>[o,H-t]);
  const path=()=>{ctx.beginPath();P.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();};
  ctx.save();ctx.globalCompositeOperation='destination-in';ctx.fillStyle='#000';path();ctx.fill();ctx.globalCompositeOperation='source-atop';ctx.lineJoin='round';
  for(const [w,al] of [[5,.03],[2.4,.05],[1,.10]]){ctx.lineWidth=w*k;ctx.strokeStyle='rgba(112,98,72,'+al+')';path();ctx.stroke();}ctx.restore();
 }
 /* One resting tuft of snow: a cool shadow on the paper, then a loose white crown. g 0..1 melts it away. */
 function tuft(ctx,x,y,r,g,seed){
  const q=1-g;if(q<=0)return;const rr=r*1.5,ln=i=>LAT[(seed*31+i*7)&65535];ctx.save();ctx.globalAlpha=q;
  const lump=(ox,oy,m)=>{ctx.beginPath();for(let i=0;i<5;i++){const a=i*1.257+ln(i)*1.1,d=rr*(.25+.5*ln(i+9)),s=rr*(.36+.34*ln(i+20))*m,cx=x+ox+Math.cos(a)*d,cy=y+oy+Math.sin(a)*d*.72;ctx.moveTo(cx+s,cy);ctx.ellipse(cx,cy,s,s*.8,0,0,6.2832);}ctx.fill();};
  ctx.fillStyle='rgba(92,112,142,.07)';lump(rr*.42,rr*.55,1.35);ctx.fillStyle='rgba(92,112,142,.13)';lump(rr*.24,rr*.32,1.1);ctx.fillStyle='rgba(214,224,237,.95)';lump(rr*.07,rr*.10,1);ctx.fillStyle='#fff';lump(-rr*.06,-rr*.08,.86);ctx.restore();
 }
 const api={paint,layout,map,mapJob,edge,tuft};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftPaperMarks=api;
})(typeof globalThis!=='undefined'?globalThis:this);
