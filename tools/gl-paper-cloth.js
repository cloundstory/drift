/* WebGL2 paper physics (phase 2): the soft sheet and its flight, moved out of studies/webgl/paper/index.html. No GPU, no scene globals.
   Physics constants are the study's, unchanged (CL = Verlet cloth 13x17 + Catmull-Rom 25x33 mesh; AP = Andersen-Pesavento-Wang 2005 flutter/tumble, RK4 h=1/120).
   Only changes: Math.random -> seeded PRNG (same seed = same bits); the study's globals (T, REDUCED, camera) come in as arguments; storm mode is new.
   Input mapping (the study's real inputs differ from the interface, adapted here at the boundary):
    createCloth(seed).step(dt,{wind:[x,y,z],gust,wet,reduced}) : the study feeds a scalar wind 0..1, so wind = clamp(|[x,y,z]|,0,1); gust = study's gr (0..1); wet 0..1.
      mesh() = (25*33)*6 floats, pos xyz + normal xyz, in sheet units (width .72, height 1). Interpolates between fixed 1/60 steps.
    createFlight(seed).step(dt,{wind:[e,n],gust,wet,storm,reduced}) : e = lateral wind in screen plane (study's sx*ws, -1..1, drives .5*e), n = extra updraft (adds .5*n to the vertical air speed).
      |[e,n]| (clamped 0..1) stands in for the study's wn. gust = gr 0..1. Returns {yaw,roll,pitch,dx,dy,flat} plus th,om,tumbles,vrel (|relative air speed|; the study feeds the cloth clamp(.35*wn+1.2*vrel,0,1)).
      dx,dy are in sheet widths (the study multiplies by ps*.72*amp and tanh-clamps to the screen: the caller does that). flat=0 (the study derives it from altitude phase).
    Left out on purpose (scene-bound): altitude phase PH.alt/land/rest, F.hw (headwind lowering), screen clamp, chase dy offset, droop/peel/flut, shadows.
    Reduced motion also soft-limits roll (tanh, below .8 rad) so the sheet never tumbles, and storm+reduced does not spin (position stays pinned). */
(function(root){
 'use strict';
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const prng=seed=>{let a=(seed|0)||1;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};};

 /* ---------- cloth ---------- */
 function createCloth(seed){
  const R=prng(seed===undefined?1:seed);
  const NX=12,NY=16,W=.72,N=(NX+1)*(NY+1),P=new Float32Array(N*3),O=new Float32Array(N*3),Q=new Float32Array(N*3),Rs=new Float32Array(N*3),E=new Float32Array(N),CN=new Float32Array(N*3);
  const RX=24,RY=32,RN=(RX+1)*(RY+1),F=new Float32Array(RN*3),out=new Float32Array(RN*6);
  const id=(i,j)=>j*(NX+1)+i;
  for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const k=id(i,j),x=(i/NX-.5)*W,y=j/NY-.5;Rs[k*3]=x;Rs[k*3+1]=y;E[k]=Math.min(1,Math.hypot(x/(W*.5),y*2));}
  const S=[],B=[];for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){
   if(i<NX)S.push(id(i,j),id(i+1,j));if(j<NY)S.push(id(i,j),id(i,j+1));
   if(i<NX&&j<NY){S.push(id(i,j),id(i+1,j+1),id(i+1,j),id(i,j+1));}
   if(i<NX-1)B.push(id(i,j),id(i+2,j));if(j<NY-1)B.push(id(i,j),id(i,j+2));}
  const len=a=>{const L=new Float32Array(a.length/2);for(let c=0;c<L.length;c++){const p=a[2*c]*3,q=a[2*c+1]*3;L[c]=Math.hypot(Rs[p]-Rs[q],Rs[p+1]-Rs[q+1]);}return L;};
  const SL=len(S),BL=len(B);
  const solve=(A,L,k)=>{for(let c=0;c<L.length;c++){const p=A[2*c]*3,q=A[2*c+1]*3,dx=P[q]-P[p],dy=P[q+1]-P[p+1],dz=P[q+2]-P[p+2],d=Math.hypot(dx,dy,dz)||1e-6,f=(d-L[c])/d*.5*k;
   P[p]+=dx*f;P[p+1]+=dy*f;P[p+2]+=dz*f;P[q]-=dx*f;P[q+1]-=dy*f;P[q+2]-=dz*f;}};
  const cnrm=()=>{for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const k=id(i,j),a=id(Math.min(NX,i+1),j)*3,b=id(Math.max(0,i-1),j)*3,c=id(i,Math.min(NY,j+1))*3,d=id(i,Math.max(0,j-1))*3;
   const ux=P[a]-P[b],uy=P[a+1]-P[b+1],uz=P[a+2]-P[b+2],vx=P[c]-P[d],vy=P[c+1]-P[d+1],vz=P[c+2]-P[d+2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;
   CN[k*3]=nx/l;CN[k*3+1]=ny/l;CN[k*3+2]=nz/l;}};
  const PX=NX+3,PY=NY+3,Cp=new Float32Array(PX*PY*3);
  const wts=(Rr,n)=>{const I0=new Int16Array(Rr+1),Wt=new Float32Array((Rr+1)*4);for(let I=0;I<=Rr;I++){const u=I/Rr*n,i1=Math.min(n-1,Math.floor(u)),t=u-i1,t2=t*t,t3=t2*t;I0[I]=i1;
   Wt[I*4]=.5*(-t+2*t2-t3);Wt[I*4+1]=.5*(2-5*t2+3*t3);Wt[I*4+2]=.5*(t+4*t2-3*t3);Wt[I*4+3]=.5*(-t2+t3);}return [I0,Wt];};
  const [IU,WU]=wts(RX,NX),[JV,WV]=wts(RY,NY);
  const refine=al=>{
   for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const k=id(i,j)*3,o=((j+1)*PX+i+1)*3;for(let c=0;c<3;c++)Cp[o+c]=Q[k+c]+(P[k+c]-Q[k+c])*al;}
   for(let j=1;j<=NY+1;j++){const a0=(j*PX)*3,a1=(j*PX+1)*3,a2=(j*PX+2)*3,b0=(j*PX+NX+2)*3,b1=(j*PX+NX+1)*3,b2=(j*PX+NX)*3;for(let c=0;c<3;c++){Cp[a0+c]=2*Cp[a1+c]-Cp[a2+c];Cp[b0+c]=2*Cp[b1+c]-Cp[b2+c];}}
   for(let i=0;i<PX;i++){const a0=i*3,a1=(PX+i)*3,a2=(2*PX+i)*3,b0=((NY+2)*PX+i)*3,b1=((NY+1)*PX+i)*3,b2=(NY*PX+i)*3;for(let c=0;c<3;c++){Cp[a0+c]=2*Cp[a1+c]-Cp[a2+c];Cp[b0+c]=2*Cp[b1+c]-Cp[b2+c];}}
   for(let J=0;J<=RY;J++){const j1=JV[J];for(let I=0;I<=RX;I++){const i1=IU[I],o=(J*(RX+1)+I)*3;let x=0,y=0,z=0;
    for(let b=0;b<4;b++){const wv=WV[J*4+b],r=(j1+b)*PX;for(let a=0;a<4;a++){const w=wv*WU[I*4+a],q=(r+i1+a)*3;x+=w*Cp[q];y+=w*Cp[q+1];z+=w*Cp[q+2];}}
    F[o]=x;F[o+1]=y;F[o+2]=z;}}
   const fid=(i,j)=>(j*(RX+1)+i)*3;
   for(let J=0;J<=RY;J++)for(let I=0;I<=RX;I++){const a=fid(Math.min(RX,I+1),J),b=fid(Math.max(0,I-1),J),c=fid(I,Math.min(RY,J+1)),d=fid(I,Math.max(0,J-1)),k=fid(I,J);
    const ux=F[a]-F[b],uy=F[a+1]-F[b+1],uz=F[a+2]-F[b+2],vx=F[c]-F[d],vy=F[c+1]-F[d+1],vz=F[c+2]-F[d+2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;
    const o=k*2;out[o]=F[k];out[o+1]=F[k+1];out[o+2]=F[k+2];out[o+3]=nx/l;out[o+4]=ny/l;out[o+5]=nz/l;}};
  const ev={k:'ripple',t:0,d:2,cx:0,cy:0,sd:1,G:0};let t=0,acc=0,wph=0,arS=1,omS=3;const h=1/60;
  const sched=pr=>{const r=R(),g=pr.gr+.5*pr.wind,prev=ev.k;ev.t=0;ev.sd=R()<.5?-1:1;ev.cx=ev.sd*W*.42;ev.cy=(R()<.5?-1:1)*.44;
   if(prev==='hang')ev.k=R()<.5?'fold':'corner';
   else if(r<.18)ev.k='hang';else if(r<.18+.22*(.4+g))ev.k='corner';else if(r<.25+.3*(.3+g))ev.k='flap';else if(r<.3+.3*g)ev.k='fold';else ev.k='ripple';
   if(pr.wet>.6&&ev.k==='flap')ev.k='ripple';
   ev.d=1.5*(ev.k==='hang'?1.4+R()*1.3:ev.k==='fold'?1.4+R()*.7:ev.k==='corner'?1+R()*.8:1.8+R()*2);
   ev.G=(ev.k==='fold'?16:ev.k==='corner'?9:0)*(.7+.6*Math.min(1,g))*(1-.45*pr.wet);};
  const bell=u=>{u=Math.min(1,Math.max(0,u));const s=Math.sin(Math.PI*u);return s*s;};
  const step=pr=>{t+=h;ev.t+=h;if(ev.t>ev.d)sched(pr);Q.set(P);
   const env=bell(ev.t/ev.d),wet=pr.wet,g=2.2*(1+1.2*wet);
   const arT=(.7+1.8*pr.wind+1.4*pr.gr)*(1-.55*wet)*(ev.k==='hang'?.2:ev.k==='flap'?1.6:1),omT=(1.2+1.4*pr.wind)*(1-.45*wet)*(ev.k==='flap'?1.5:1);
   arS+=(arT-arS)*h*1.6;omS+=(omT-omS)*h*1.2;wph+=omS*h;
   const wa=t*.11,kx=Math.cos(wa)*4.5,ky=Math.sin(wa)*3.5+4,kr=.012*(1-.5*wet),damp=.982,kb=.12*(1-.6*wet)+.02;
   for(let k=0;k<N;k++){const o=k*3,x=P[o],y=P[o+1],nx=CN[o],ny=CN[o+1],nz=CN[o+2],e=E[k];
    let wx=0,wy=0,wz=g*(1-.2*wet*e+.07*(1-wet)*e)+arS*(.35+.8*e)*Math.sin(kx*x+ky*y-wph);
    if(ev.k==='corner'){const dx=x-ev.cx,dy=y-ev.cy;wz+=env*ev.G*Math.exp(-(dx*dx+dy*dy)/.06);}
    else if(ev.k==='fold'&&ev.sd*x>0){const f=Math.min(1,ev.sd*x/(W*.5));wz+=env*ev.G*f*f;wx=-ev.sd*env*ev.G*.55*f;}
    const vx=(P[o]-O[o])/h,vy=(P[o+1]-O[o+1])/h,vz=(P[o+2]-O[o+2])/h;
    const pr2=(wx*nx+wy*ny+wz*nz)-8*(vx*nx+vy*ny+vz*nz);
    const ax=nx*pr2,ay=ny*pr2,az=nz*pr2-g;
    for(let c=0;c<3;c++){const a=c===0?ax:c===1?ay:az,cur=P[o+c],v=(cur-O[o+c])*damp;O[o+c]=cur;P[o+c]=cur+v+a*h*h+(Rs[o+c]-cur)*kr;}}
   for(let it=0;it<4;it++){solve(S,SL,1);solve(B,BL,kb);}
   for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const kk=id(i,j);if(E[kk]<.75)continue;const k=kk*3,a=id(Math.min(NX,i+1),j)*3,b=id(Math.max(0,i-1),j)*3,c=id(i,Math.min(NY,j+1))*3,d=id(i,Math.max(0,j-1))*3;
    for(let q=0;q<3;q++){const vk=P[k+q]-O[k+q],vn=.25*((P[a+q]-O[a+q])+(P[b+q]-O[b+q])+(P[c+q]-O[c+q])+(P[d+q]-O[d+q]));O[k+q]=P[k+q]-(vk+(vn-vk)*.25);}}
   let mx=0,my=0,mz=0;for(let k=0;k<N;k++){mx+=P[k*3];my+=P[k*3+1];mz+=P[k*3+2];}mx/=N;my/=N;mz/=N;
   for(let k=0;k<N;k++){const o=k*3;P[o]-=mx;P[o+1]-=my;P[o+2]-=mz;O[o]-=mx;O[o+1]-=my;O[o+2]-=mz;Q[o]-=mx;Q[o+1]-=my;Q[o+2]-=mz;}
   cnrm();};
  const reset=()=>{P.set(Rs);O.set(Rs);Q.set(Rs);CN.fill(0);for(let k=0;k<N;k++)CN[k*3+2]=1;
   ev.k='ripple';ev.t=0;ev.d=2;ev.cx=0;ev.cy=0;ev.sd=1;ev.G=0;t=0;acc=0;wph=R()*9;arS=1;omS=3;refine(1);};
  reset();
  return {
   step(dt,f){const wv=f.wind||[0,0,0];let pr={wind:clamp(Math.hypot(wv[0],wv[1],wv[2]),0,1),gr:clamp(f.gust||0,0,1),wet:clamp(f.wet||0,0,1)};
    if(f.reduced)pr={wind:pr.wind*.3,gr:0,wet:pr.wet};
    acc+=Math.min(dt,.1);let c=0;while(acc>=h&&c<5){step(pr);acc-=h;c++;}if(acc>h)acc=h;refine(acc/h);},
   mesh(){return out;},
   reset,
   /* largest |length/rest-1| over the 13x17 grid's structural springs (edges and diagonals) */
   maxStretch(){let m=0;for(let c=0;c<SL.length;c++){const p=S[2*c]*3,q=S[2*c+1]*3,d=Math.hypot(P[p]-P[q],P[p+1]-P[q+1],P[p+2]-P[q+2]);m=Math.max(m,Math.abs(d/SL[c]-1));}return m;}
  };
 }

 /* ---------- flight: Andersen, Pesavento & Wang 2005 quasi-steady plate (study's AP) + the pose bits of its PO block ---------- */
 function createFlight(seed){
  const R=prng(seed===undefined?1:seed),ph=[R()*6.28,R()*6.28,R()*6.28,R()*6.28,R()*6.28,R()*6.28];
  const s={x:0,y:0,th:.35,u:0,w:0,om:0},W0=[0,0],h=1/120;let acc=0,fall=.21,vrel=0,T=0,ref=.35,tumbles=0,yawSpin=0;
  const par=wet=>{const Is=.3*(1+.6*wet),m=3*Math.PI*Is/8;return {m,m22:Math.PI/4,I:Is*Math.PI/32,Ia:Math.PI/128,g:.3,CR:1.1*(1-.4*wet),LT:.1*(1-.5*wet),TD:1+2*wet};};
  const der=(y,p)=>{const [th,u,w,om]=y,c=Math.cos(th),sn=Math.sin(th),V=Math.hypot(u,w)||1e-9,G=-u*w/V+.5*p.CR*om,cd=.08*(u/V)**2+2*(w/V)**2,Fx=.5*cd*V*u,Fy=.5*cd*V*w;
   let tau=0;for(let k=0;k<6;k++){const r=-.5+(k+.5)/6,vn=w+r*om;tau+=Math.abs(vn)*vn*r/6;}tau*=p.TD;
   return [om,((p.m+p.m22)*om*w-G*w-p.m*p.g*sn-Fx)/p.m,(-p.m*om*u+G*u-p.m*p.g*c-Fy)/(p.m+p.m22),((-p.m22)*u*w+p.LT*G*V-tau)/(p.I+p.Ia)];};
  const run=(dt,Wn,wet)=>{
   const dx=Wn[0]-W0[0],dy=Wn[1]-W0[1],c=Math.cos(s.th),sn=Math.sin(s.th);s.u-=c*dx+sn*dy;s.w-=-sn*dx+c*dy;W0[0]=Wn[0];W0[1]=Wn[1];
   const p=par(wet);acc+=Math.min(dt,.1);
   while(acc>=h){acc-=h;const y=[s.th,s.u,s.w,s.om],a=der(y,p),b=der(y.map((v,i)=>v+a[i]*h/2),p),cc=der(y.map((v,i)=>v+b[i]*h/2),p),d=der(y.map((v,i)=>v+cc[i]*h),p);
    [s.th,s.u,s.w,s.om]=y.map((v,i)=>v+h/6*(a[i]+2*b[i]+2*cc[i]+d[i]));
    if(!isFinite(s.th)||Math.hypot(s.u,s.w)>20){s.u=s.w=s.om=0;s.th=.35;}
    const C=Math.cos(s.th),S=Math.sin(s.th),vy=S*s.u+C*s.w;s.x+=(C*s.u-S*s.w+W0[0])*h;s.y+=(vy+W0[1])*h;
    fall+=(-vy-fall)*h/20;}
   vrel=Math.hypot(s.u,s.w);};
  return {
   step(dt,f){
    const wv=f.wind||[0,0],storm=!!f.storm,red=!!f.reduced,wet=clamp(f.wet||0,0,1),gr=clamp(f.gust||0,0,1),wn=clamp(Math.hypot(wv[0],wv[1]),0,1);
    T+=dt;const tt=T;
    const gu=(red?.3:1)*(.25+.45*gr+.25*(storm?1:0)+.15*wn)*(storm?1.8:1);
    const nX=Math.sin(tt*.27+1.3+ph[0])*.55+Math.sin(tt*.083+.4+ph[1])*.45+Math.sin(tt*.61+ph[2])*.18*gr,nY=Math.sin(tt*.19+2.1+ph[3])*.6+Math.sin(tt*.057+ph[4])*.4+Math.sin(tt*.71+.8+ph[5])*.2*gr;
    const Wx=.5*wv[0]+gu*nX-.045*s.x,Wy=fall+.5*(wv[1]||0)+.12*gu*nY*3-.05*s.y;
    run(dt,[Wx,Wy],wet);
    if(storm){s.x*=Math.exp(-3*dt);s.y*=Math.exp(-3*dt);if(!red)yawSpin+=1.4*dt;}   /* storm: pinned in place, spinning */
    if(Math.abs(s.th-ref)>Math.PI){ref+=Math.sign(s.th-ref)*Math.PI;tumbles++;}
    const amp=red?.5:1;
    let roll=s.th*amp;if(red)roll=.8*Math.tanh(roll/.8);
    const pitch=.08+wet*.12+.07*Math.sin(T*.37+.5)+.05*Math.sin(T*.23);
    const yaw=(.25*Math.sin(T*.11+.7)+.12*Math.sin(T*.047))*amp+.3*s.om*.1+yawSpin;
    return {yaw,roll,pitch,dx:s.x*.72*amp,dy:-s.y*.72*amp,flat:0,th:s.th,om:s.om,tumbles,vrel};}
  };
 }
 const api={createCloth,createFlight};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftPaperCloth=api;
})(typeof globalThis!=='undefined'?globalThis:this);
