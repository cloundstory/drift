# สร้าง index.html ของงานกระดาษ จาก base.html (สำเนาลูกโลก WebGL) ไม่แตะไฟล์ใน webgl-globe
import re,sys,os
D=os.path.dirname(os.path.abspath(__file__))
s=open(os.path.join(D,'base.html'),encoding='utf-8').read()
def rep(old,new,cnt=1):
    global s
    n=s.count(old)
    if n!=cnt: sys.exit('pattern count %d != %d: %r'%(n,cnt,old[:90]))
    s=s.replace(old,new)
LAND=open(os.path.join(D,'landmask.b64')).read().strip()

rep('<title>drift — ลูกโลกแบบเดิมใน WebGL</title>','<title>drift — กระดาษลอยไปกับลม</title>')
s=re.sub(r'<meta name="claude:search"[^>]*>','',s)
rep('<title>drift — กระดาษลอยไปกับลม</title>','<title>drift — กระดาษลอยไปกับลม</title>\n<meta name="claude:search" content="A WebGL study of a paper letter drifting on real wind over a pencil-drawn globe. The sheet flutters, gets wet and heavy in rain, glides down to rest on land during rain, storms, calm air or at the coast before a sea crossing, then lifts again, all within the same arrival time. Chase and top views, weather buttons and route choices.">')

# ---- เส้นทางไหลตามริ้วลม: ใช้ทิศลมเต็มที่ ยกเว้นส่วนที่ทวนทางไปผู้รับ ส่วนนั้นตัดทิ้ง เหลือแค่ส่วนที่พัดข้าง ----
rep("const mix=.55*Math.min(1,sp/25),vx=tx*pull+(sp>0?w.e/sp:0)*mix,vy=ty*pull+(sp>0?w.n/sp:0)*mix;",
    "const ok=sp>.5,ux=ok?w.e/sp:0,uy=ok?w.n/sp:0,wa=ux*tx+uy*ty,mix=1.1*(1-prog*prog)*Math.min(1,(sp+1)/4),wpos=Math.max(0,wa),"
    "vx=tx*(pull+wpos*mix)+(ux-wa*tx)*mix,vy=ty*(pull+wpos*mix)+(uy-wa*ty)*mix;")
# ---- legs ใช้ตำแหน่งตามจังหวะลอย-พัก ----
rep('function buildLegs(){\n  LEGS=[];','function legsRaw(){\n  LEGS=[];')
rep('const tm=(i+.5)/NSEG,p=posAt(tm),w=windLL','const tm=(i+.5)/NSEG,p=posAt(DF(tm)),w=windLL')
rep("PASS=[];const cand=[];for(let i=1;i<NSEG-1;i++){const l=LEGS[i];if(l.wc>=45&&l.wc<=57&&l.cov>=.5)cand.push({i,w:l.cov+l.pre});}",
    "PASS=[];const cand=[];for(let i=1;i<NSEG-1;i++){const l=LEGS[i],tc=(i+.5)/NSEG;if(PLAN&&PLAN.rests.some(r=>tc>r.t0-.05&&tc<r.t1+.05))continue;if(l.wc>=45&&l.wc<=57&&l.cov>=.5)cand.push({i,w:l.cov+l.pre});}")

PLAN_JS=r'''
/* ---------- จังหวะ ลอย ร่อนลง พัก แล้วลมยกขึ้นใหม่ ภายในเวลาเดินทางเดิม ----------
   เวลาถึงยังเท่าที่แอปคำนวณ (SPAN_H) ตอนพัก กระดาษไม่เคลื่อน ช่วงที่ลอยจึงไปเร็วขึ้นชดเชย
   พักเมื่อ: ฝนหนักจนกระดาษเปียกหนัก (ลงกลางฝน ขึ้นเมื่อฝนซา) พายุ ลมนิ่ง และรอลมที่ชายฝั่งก่อนข้ามทะเล
   เหนือทะเลพักไม่ได้ ต้องลอยต่อทั้งที่เปียก รวมเวลาพักไม่เกิน 30% ของทั้งทาง */
const LANDB64='__LAND__';
const LM={la0:-5.5,lo0:80,st:.05,nx:780,ny:720,rb:98};let LANDM=null;
function isLand(lat,lng){if(!LANDM)return true;const i=Math.floor((lat-LM.la0)/LM.st),j=Math.floor((lng-LM.lo0)/LM.st);
  if(i<0||j<0||i>=LM.ny||j>=LM.nx)return true;return (LANDM[i*LM.rb+(j>>3)]>>(7-(j&7)))&1;}
const STAY=6,REST_CAP=.3,DESC=.03,LIFT=.024,REST_MIN=.07,NPL=720;
let PLAN=null;
/* ร่อนลงปลายทาง: ช่วงท้าย 10% ของเวลา กระดาษจมลงห่างจากกล้องที่ยังลอยอยู่ระดับเดิม จึงเล็กลงเรื่อย ๆ ตามมุมมองจริง */
let LANDG=0;const LAND0=.88,LANDS=f=>Math.pow(8,-smooth(0,1,f));
function phaseOf(t,rests){const o={k:'air',alt:1,f:0,r:null,m:1};
  if(t<.025){o.k='release';o.f=t/.025;o.alt=smooth(0,1,o.f);o.m=.35+.65*o.alt;}
  else if(t>LAND0){o.k='land';o.f=(t-LAND0)/(1-LAND0);o.alt=1-smooth(0,1,o.f);o.m=1-.75*smooth(0,1,o.f);}
  for(const r of rests){if(t<r.t0||t>r.t1)continue;const len=r.t1-r.t0,dl=Math.min(DESC,len*.3),ll=Math.min(LIFT,len*.3);o.r=r;
    if(t<r.t0+dl){o.k='desc';o.f=(t-r.t0)/dl;o.alt=1-smooth(0,1,o.f);o.m=1-o.f;}
    else if(t>r.t1-ll){o.k='lift';o.f=(t-(r.t1-ll))/ll;o.alt=smooth(0,1,o.f);o.m=o.f;}
    else{o.k='rest';o.f=(t-r.t0-dl)/Math.max(1e-6,len-dl-ll);o.alt=0;o.m=0;}}
  return o;}
const phaseAt=t=>phaseOf(clamp(t,0,1),PLAN?PLAN.rests:[]);
const DF=t=>{if(!PLAN)return clamp(t,0,1);const f=clamp(t,0,1)*NPL,i=Math.min(NPL-1,Math.floor(f)),a=f-i;return PLAN.d[i]+(PLAN.d[i+1]-PLAN.d[i])*a;};
const TF=d=>{if(!PLAN)return clamp(d,0,1);const P=PLAN.d;d=clamp(d,0,1);let lo=0,hi=NPL;while(hi-lo>1){const m=(lo+hi)>>1;if(P[m]<d)lo=m;else hi=m;}
  const s=P[hi]-P[lo];return (lo+(s>1e-9?(d-P[lo])/s:0))/NPL;};
function restsFrom(){
  const n=NSEG,seg=1/n,land=[],why=[];
  /* ลมนิ่งเทียบกับลมของเส้นทางนี้เอง: นิ่งกว่าครึ่งของค่ากลาง และไม่เกิน STAY กม./ชม. จึงนับว่านิ่งจริง */
  const sv=LEGS.map(l=>l.spd).sort((x,y)=>x-y),calmV=Math.min(STAY,.5*sv[n>>1]);
  for(let i=0;i<n;i++){const p=posAt(DF((i+.5)*seg));land[i]=!!isLand(p.lat,p.lng);}
  for(let i=0;i<n;i++){const l=LEGS[i];let w=null;
    if(i>0&&i<n-1&&land[i]){if(l.wc>=95||l.sev>=1)w='storm';else if(l.pre>=2.5)w='rain';else if(l.spd<calmV)w='calm';}
    why[i]=w;}
  for(let i=1;i<n-2;i++)if((!why[i]||why[i]==='calm')&&land[i]&&!land[i+1])why[i]='coast';
  const out=[];
  for(let i=0;i<n;i++){if(!why[i])continue;let j=i;while(j+1<n-1&&why[j+1]===why[i])j++;const k=why[i];let t0,t1;
    if(k==='rain'||k==='storm'){t0=(i+.35)*seg;t1=Math.min((n-1)*seg,(j+1+(j+1<n-1&&!why[j+1]?.35:0))*seg);}
    else if(k==='coast'){t0=(i+.1)*seg;t1=(i+1)*seg;}
    else{t0=(i+.15)*seg;t1=(j+.85)*seg;}
    out.push({k,t0,t1,land:true});i=j;}
  const tot=out.reduce((s,r)=>s+r.t1-r.t0,0);
  if(tot>REST_CAP){const f=REST_CAP/tot;for(const r of out){const c=(r.t0+r.t1)/2,h=(r.t1-r.t0)/2*f;r.t0=c-h;r.t1=c+h;}}
  return out.filter(r=>r.t1-r.t0>=REST_MIN);}
function makePlan(rests){const d=new Float32Array(NPL+1);let acc=0;
  for(let i=0;i<NPL;i++){acc+=phaseOf((i+.5)/NPL,rests).m;d[i+1]=acc;}
  for(let i=0;i<=NPL;i++)d[i]/=acc;return {d,rests};}
/* 19 ธ.ค. ทางใหม่: ไม่ลงพัก ลอยไปกับลมตลอดทาง (สวิตช์ RESTS เก็บแบบพักไว้ดูย้อนหลัง) */
const RESTS=false;
/* ความเร็วบนเส้นทางตามลมจริงตรงนั้น: ลมส่งจากหลังเร่งได้ถึง 1.7 เท่า ลมสวนช้าเหลือ 0.4 เท่า แล้วปรับสเกลให้ทั้งทางยังใช้เวลา SPAN_H เท่าเดิม */
function planWind(){const d=new Float32Array(NPL+1);let acc=0;
  for(let i=0;i<NPL;i++){const t=(i+.5)/NPL,u=DF(t),p=posAt(u),q=posAt(Math.min(1,u+.004)),br=bearing(p,q)*RAD,w=windLL(p.lat,p.lng,SLOT0+t*SPAN_S),sp=Math.hypot(w.e,w.n);
    const ta=sp>.5?(w.e*Math.sin(br)+w.n*Math.cos(br))/sp:0;acc+=clamp(1+.6*ta*Math.min(1,sp/4),.4,1.7)*phaseOf(t,[]).m;d[i+1]=acc;}
  for(let i=0;i<=NPL;i++)d[i]/=acc;return {d,rests:[]};}
function buildLegs(){PLAN=null;legsRaw();if(!RESTS){for(let k=0;k<2;k++){const np=planWind();PLAN=np;}legsRaw();return;}for(let k=0;k<2;k++){PLAN=makePlan(restsFrom());legsRaw();}}
/* ---------- กระดาษบางในลมที่ไม่นิ่ง: พลิ้ว (flutter) กับ ตีลังกา (tumble) ----------
   อ้างอิง: Field et al. 1997 Nature 388:252 (จานตกมี 4 แบบ: ตกนิ่ง แกว่งเป็นจังหวะ อลวน ตีลังกา ขึ้นกับโมเมนต์ความเฉื่อยไร้มิติ I* และเลขเรย์โนลด์ส)
   Andersen, Pesavento & Wang 2005 JFM 541:65 (แผ่นพลิ้ว: ร่อนมุมต่ำ แล้วหมุนเร็วที่ปลายสวิง ตรงนั้นแทบหยุดเคลื่อนและจุดศูนย์กลางลอยขึ้น
   แนวนอนแกว่งความถี่ f แนวตั้ง 2f / แผ่นตีลังกา: หมุนทีละ 180° ไถลไปข้างเดียว ร่อนสั้นสลับยาว และลอยขึ้นหลังร่อนยาวเท่านั้น
   จุดเปลี่ยนพลิ้วเป็นตีลังการาว I* 0.2-0.4) กระดาษ 80 แกรมในอากาศ I* ≈ ρกระดาษ·หนา/(ρอากาศ·กว้าง) ≈ 0.3 อยู่ตรงรอยต่อพอดี
   จึงสลับไปมาได้ง่าย ลมกระโชกดันไปทางตีลังกา กระดาษเปียกหนักขึ้นแต่ยวบ แข็งไม่พอจะหมุนเป็นแผ่น จึงพลิ้วช้าลงและตีลังกาน้อยลง */

/* ---------- แผ่นกระดาษนิ่ม: ผ้าจุดมวล-สปริง (Verlet) 13×17 จุด ในพิกัดของกระดาษเอง ----------
   แรง: น้ำหนัก + แรงดันอากาศตั้งฉากผิว (ขึ้นกับทิศผิวจริงทุกจุด) + คลื่นลมวิ่งผ่านแผ่น + เหตุการณ์ลมกระโชก
   ข้อจำกัด: ยืดไม่ได้ (โครงและแนวทแยง) งอได้ง่าย (สปริงข้ามจุดอ่อน) และความจำรูป (กระดาษดีดกลับแบนช้า ๆ)
   เปียก: หนักขึ้น งอง่ายขึ้นมาก ดีดกลับช้า คลื่นช้าลง ขอบห้อย
   ความลื่น: คำนวณเป็นก้าวคงที่ 1/60 วิ แล้ววาดแบบประมาณค่าระหว่างสองก้าว / ความแรงและความถี่คลื่นไล่ค่าค่อย ๆ เฟสคลื่นสะสมต่อเนื่อง
   วาดด้วยตาข่ายละเอียด 25×33 จุด ที่ประมาณค่าแบบโค้ง Catmull-Rom จากผ้า รอยพับจึงเป็นเส้นโค้ง ไม่เป็นเหลี่ยม */
let CLB=null;
const CL=(()=>{const NX=12,NY=16,W=.72,N=(NX+1)*(NY+1),P=new Float32Array(N*3),O=new Float32Array(N*3),Q=new Float32Array(N*3),Rs=new Float32Array(N*3),E=new Float32Array(N),CN=new Float32Array(N*3),C=new Float32Array(N*3);
  const RX=24,RY=32,RN=(RX+1)*(RY+1),F=new Float32Array(RN*3),out=new Float32Array(RN*6);
  const id=(i,j)=>j*(NX+1)+i;
  for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const k=id(i,j),x=(i/NX-.5)*W,y=j/NY-.5;Rs[k*3]=x;Rs[k*3+1]=y;E[k]=Math.min(1,Math.hypot(x/(W*.5),y*2));CN[k*3+2]=1;}
  P.set(Rs);O.set(Rs);Q.set(Rs);
  const S=[],B=[];for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){
    if(i<NX)S.push(id(i,j),id(i+1,j));if(j<NY)S.push(id(i,j),id(i,j+1));
    if(i<NX&&j<NY){S.push(id(i,j),id(i+1,j+1),id(i+1,j),id(i,j+1));}
    if(i<NX-1)B.push(id(i,j),id(i+2,j));if(j<NY-1)B.push(id(i,j),id(i,j+2));}
  const len=a=>{const L=new Float32Array(a.length/2);for(let c=0;c<L.length;c++){const p=a[2*c]*3,q=a[2*c+1]*3;L[c]=Math.hypot(Rs[p]-Rs[q],Rs[p+1]-Rs[q+1]);}return L;};
  const SL=len(S),BL=len(B);
  const solve=(A,L,k)=>{for(let c=0;c<L.length;c++){const p=A[2*c]*3,q=A[2*c+1]*3,dx=P[q]-P[p],dy=P[q+1]-P[p+1],dz=P[q+2]-P[p+2],d=Math.hypot(dx,dy,dz)||1e-6,f=(d-L[c])/d*.5*k;
    P[p]+=dx*f;P[p+1]+=dy*f;P[p+2]+=dz*f;P[q]-=dx*f;P[q+1]-=dy*f;P[q+2]-=dz*f;}};
  /* ทิศผิวของผ้า (ใช้คิดแรงลม) */
  const cnrm=()=>{for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const k=id(i,j),a=id(Math.min(NX,i+1),j)*3,b=id(Math.max(0,i-1),j)*3,c=id(i,Math.min(NY,j+1))*3,d=id(i,Math.max(0,j-1))*3;
    const ux=P[a]-P[b],uy=P[a+1]-P[b+1],uz=P[a+2]-P[b+2],vx=P[c]-P[d],vy=P[c+1]-P[d+1],vz=P[c+2]-P[d+2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;
    CN[k*3]=nx/l;CN[k*3+1]=ny/l;CN[k*3+2]=nz/l;}};
  /* น้ำหนัก Catmull-Rom ของแต่ละแถว/คอลัมน์ของตาข่ายละเอียดคงที่ คิดครั้งเดียว */
  const PX=NX+3,PY=NY+3,Cp=new Float32Array(PX*PY*3);
  const wts=(R,n)=>{const I0=new Int16Array(R+1),Wt=new Float32Array((R+1)*4);for(let I=0;I<=R;I++){const u=I/R*n,i1=Math.min(n-1,Math.floor(u)),t=u-i1,t2=t*t,t3=t2*t;I0[I]=i1;
    Wt[I*4]=.5*(-t+2*t2-t3);Wt[I*4+1]=.5*(2-5*t2+3*t3);Wt[I*4+2]=.5*(t+4*t2-3*t3);Wt[I*4+3]=.5*(-t2+t3);}return [I0,Wt];};
  const [IU,WU]=wts(RX,NX),[JV,WV]=wts(RY,NY);
  const refine=al=>{
    /* ตาข่ายหยาบแบบมีขอบเสริม: จุดนอกขอบต่อแนวออกไปตรง ๆ ระยะห่างจึงสม่ำเสมอถึงริม */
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
  /* เหตุการณ์ลม: นิ่งค้าง (hang) แล้วตามด้วยกระโชก; มุมเผยอ, พับทับครึ่งแผ่น, ขอบสะบัด หรือคลื่นธรรมดา
     ทุกเหตุการณ์ค่อย ๆ มาแล้วค่อย ๆ ไป ไม่มีการกระโดด */
  const ev={k:'ripple',t:0,d:2,cx:0,cy:0,sd:1,G:0};let t=0,acc=0,wph=Math.random()*9,arS=1,omS=3;const h=1/60;
  const sched=pr=>{const r=Math.random(),g=pr.gr+.5*pr.wind,prev=ev.k;ev.t=0;ev.sd=Math.random()<.5?-1:1;ev.cx=ev.sd*W*.42;ev.cy=(Math.random()<.5?-1:1)*.44;
    if(prev==='hang')ev.k=Math.random()<.5?'fold':'corner';
    else if(r<.18)ev.k='hang';else if(r<.18+.22*(.4+g))ev.k='corner';else if(r<.25+.3*(.3+g))ev.k='flap';else if(r<.3+.3*g)ev.k='fold';else ev.k='ripple';
    if(pr.wet>.6&&ev.k==='flap')ev.k='ripple';
    ev.d=1.5*(ev.k==='hang'?1.4+Math.random()*1.3:ev.k==='fold'?1.4+Math.random()*.7:ev.k==='corner'?1+Math.random()*.8:1.8+Math.random()*2);
    ev.G=(ev.k==='fold'?16:ev.k==='corner'?9:0)*(.7+.6*Math.min(1,g))*(1-.45*pr.wet);};
  const bell=u=>{u=Math.min(1,Math.max(0,u));const s=Math.sin(Math.PI*u);return s*s;};   /* ขึ้นและลงนุ่ม ความชันเป็นศูนย์ที่ทั้งสองปลาย */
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
    /* ลดสั่นถี่ที่ขอบ: เกลี่ยความเร็วของจุดริมเข้าหาเพื่อนบ้าน */
    for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const kk=id(i,j);if(E[kk]<.75)continue;const k=kk*3,a=id(Math.min(NX,i+1),j)*3,b=id(Math.max(0,i-1),j)*3,c=id(i,Math.min(NY,j+1))*3,d=id(i,Math.max(0,j-1))*3;
      for(let q=0;q<3;q++){const vk=P[k+q]-O[k+q],vn=.25*((P[a+q]-O[a+q])+(P[b+q]-O[b+q])+(P[c+q]-O[c+q])+(P[d+q]-O[d+q]));O[k+q]=P[k+q]-(vk+(vn-vk)*.25);}}
    let mx=0,my=0,mz=0;for(let k=0;k<N;k++){mx+=P[k*3];my+=P[k*3+1];mz+=P[k*3+2];}mx/=N;my/=N;mz/=N;
    for(let k=0;k<N;k++){const o=k*3;P[o]-=mx;P[o+1]-=my;P[o+2]-=mz;O[o]-=mx;O[o+1]-=my;O[o+2]-=mz;Q[o]-=mx;Q[o+1]-=my;Q[o+2]-=mz;}
    cnrm();};
  refine(1);
  return {out,ev,n:RN,run(dt,pr){if(REDUCED){pr={wind:pr.wind*.3,gr:0,wet:pr.wet};}acc+=Math.min(dt,.1);let c=0;while(acc>=h&&c<5){step(pr);acc-=h;c++;}if(acc>h)acc=h;refine(acc/h);}};})();
/* ---------- การเคลื่อนไหวใหญ่ของแผ่น: สมการ quasi-steady ของ Andersen, Pesavento & Wang 2005 JFM (สมการ 6.1-6.3, 6.6, 6.9, 6.11) ----------
   ระนาบซ้าย-ขวา/ขึ้น-ลงบนจอ หน่วย: ความกว้างแผ่น = 1, ความหนาแน่นอากาศ = 1
   I* = 0.3 (กระดาษจดหมาย: ตรงรอยต่อระหว่างพลิ้วกับตีลังกา), C_T 1.0, C_R 1.1, C_D(0) .08, C_D(π/2) 2.0 (ค่าของ β=1/14 ในตาราง 4)
   l_τ ปรับเป็น 0.1 ของความกว้าง (บทความไม่ได้ fit ค่านี้) เพื่อให้เกิดพลิ้วต่อเนื่องและตีลังกาเป็นครั้งคราว
   เวลา: ตั้งแรงโน้มถ่วงในหน่วยนี้เป็น 0.3 ครึ่งจังหวะพลิ้วจึงราว 3 วิ (ช้ากว่ากระดาษ A4 จริงราว 3 เท่า เหมือนแผ่นที่ใหญ่กว่า หรือดูแบบสโลว์)
   เปียก: หนักขึ้น 60% และแรงหน่วงการหมุนสูงขึ้น 3 เท่า (กระดาษยวบ หมุนเป็นแผ่นแข็งได้ยาก) */
const AP=(()=>{const s={x:0,y:0,th:.35,u:0,w:0,om:0},W0=[0,0];let acc=0;const h=1/120;
  const par=wet=>{const Is=.3*(1+.6*wet),m=3*Math.PI*Is/8;return {m,m22:Math.PI/4,I:Is*Math.PI/32,Ia:Math.PI/128,g:.3,CR:1.1*(1-.4*wet),LT:.1*(1-.5*wet),TD:1+2*wet};};
  const der=(y,p)=>{const [th,u,w,om]=y,c=Math.cos(th),sn=Math.sin(th),V=Math.hypot(u,w)||1e-9,G=-u*w/V+.5*p.CR*om,cd=.08*(u/V)**2+2*(w/V)**2,Fx=.5*cd*V*u,Fy=.5*cd*V*w;
    let tau=0;for(let k=0;k<6;k++){const r=-.5+(k+.5)/6,vn=w+r*om;tau+=Math.abs(vn)*vn*r/6;}tau*=p.TD;
    return [om,((p.m+p.m22)*om*w-G*w-p.m*p.g*sn-Fx)/p.m,(-p.m*om*u+G*u-p.m*p.g*c-Fy)/(p.m+p.m22),((-p.m22)*u*w+p.LT*G*V-tau)/(p.I+p.Ia)];};
  const o={s,W:W0,fall:.21,vrel:0,run(dt,Wn,wet){
    /* ลมเปลี่ยน: แผ่นยังมีโมเมนตัมเดิม ความเร็วเทียบอากาศจึงเปลี่ยนตาม */
    const dx=Wn[0]-W0[0],dy=Wn[1]-W0[1],c=Math.cos(s.th),sn=Math.sin(s.th);s.u-=c*dx+sn*dy;s.w-=-sn*dx+c*dy;W0[0]=Wn[0];W0[1]=Wn[1];
    const p=par(wet);acc+=Math.min(dt,.1);
    while(acc>=h){acc-=h;const y=[s.th,s.u,s.w,s.om],a=der(y,p),b=der(y.map((v,i)=>v+a[i]*h/2),p),cc=der(y.map((v,i)=>v+b[i]*h/2),p),d=der(y.map((v,i)=>v+cc[i]*h),p);
      [s.th,s.u,s.w,s.om]=y.map((v,i)=>v+h/6*(a[i]+2*b[i]+2*cc[i]+d[i]));
      if(!isFinite(s.th)||Math.hypot(s.u,s.w)>20){s.u=s.w=s.om=0;s.th=.35;}
      const C=Math.cos(s.th),S=Math.sin(s.th),vy=S*s.u+C*s.w;s.x+=(C*s.u-S*s.w+W0[0])*h;s.y+=(vy+W0[1])*h;
      /* ลมพยุงเฉลี่ย: ไล่ตามความเร็วตกเฉลี่ยของแผ่นช้า ๆ (ราว 20 วิ) */
      o.fall+=(-vy-o.fall)*h/20;}
    o.vrel=Math.hypot(s.u,s.w);}};return o;})();

/* ---------- สิ่งที่ลอยไปด้วยกันในลมเดียวกัน: ใบไม้ เมล็ดหญ้า ฝุ่น ----------
   เกิดเป็นครั้งคราวเฉพาะเหนือแผ่นดิน (กลางทะเลไม่มี) ถี่ขึ้นตามลมและลมกระโชก ถูกพาด้วยลมเดียวกับกระดาษ แล้วค่อย ๆ แยกจากกันไป
   แสงระยิบบนผิวน้ำ: ตอนข้ามทะเลกลางวัน ถ้าแดดอยู่ด้านหน้ากล้อง ประกายจะขึ้นแถวเงากระดาษ เอียงไปทางดวงอาทิตย์ */
const COMP=[],GLT=[];let INKB=0;
for(let i=0;i<14;i++)GLT.push({x:Math.random()*2-1,y:Math.random()*2-1,ph:Math.random()*6.3,f:.8+Math.random()*1.6});
function natural(push,o){const {dt,ps,px,py,sea,wn,gr,wind,day,front,cov,ldx,chase,T,dark,cool}=o,U=ps*.72;
  /* เพื่อนร่วมทาง */
  const rate=sea?0:(.05+.22*wn+.18*gr);
  if(!REDUCED&&COMP.length<6&&Math.random()<rate*dt){const a=Math.random()*6.283,r=ps*(.9+1.4*Math.random()),k=Math.random();
    COMP.push({x:Math.cos(a)*r,y:Math.sin(a)*r*.6,t:0,life:10+15*Math.random(),k:k<.4?'leaf':k<.7?'seed':'dust',ph:Math.random()*6.3,rot:Math.random()*6.3,s:.7+.6*Math.random(),
      ox:Math.cos(a)*(.02+.04*Math.random()),oy:Math.sin(a)*(.01+.02*Math.random())});}
  for(let i=COMP.length-1;i>=0;i--){const c=COMP[i];c.t+=dt;if(c.t>c.life||(sea&&c.t>3&&c.life-c.t>3)){if(sea)c.life=Math.min(c.life,c.t+3);if(c.t>c.life){COMP.splice(i,1);continue;}}
    /* ลมเดียวกับกระดาษ + แต่ละชิ้นมีจังหวะของตัวเอง (ใบไม้หมุนวนช้า เมล็ดลอยนิ่งกว่า ฝุ่นสั่นเบา) + แยกออกช้า ๆ */
    const own=c.k==='leaf'?.35:c.k==='seed'?.15:.25;
    c.x+=(wind[0]*U*.35+Math.sin(T*.7+c.ph)*U*own+c.ox*U*c.t*.15)*dt;c.y+=(-wind[1]*U*.1+Math.cos(T*.53+c.ph*1.7)*U*own*.6+c.oy*U*c.t*.15+(c.k==='leaf'?U*.05:0))*dt;
    c.rot+=(c.k==='leaf'?.9:.2)*Math.sin(T*.4+c.ph)*dt*3;
    const fa=Math.min(1,c.t/2.5)*Math.min(1,(c.life-c.t)/3),X=px+c.x,Y=py+c.y,col=dark?[.78,.8,.86]:[.33,.35,.4];
    if(c.k==='leaf'){const L=ps*.07*c.s,cx=Math.cos(c.rot),sy=Math.sin(c.rot)*.45;for(let j=-2;j<=2;j++)push(X+cx*L*j*.5,Y+sy*L*j*.5,(1.6-Math.abs(j)*.35)*c.s,0,col,.55*fa);}
    else if(c.k==='seed'){push(X,Y,1.1*c.s,0,col,.6*fa);push(X+Math.cos(c.rot)*3,Y-2.5,2.2*c.s,1,col,.25*fa);}
    else push(X,Y,.9*c.s,0,col,.35*fa);}
  /* ประกายบนน้ำ */
  const g=sea&&chase?day*(.2+.8*front)*(1-.8*cov):0;
  if(g>.02&&!REDUCED){const cx=px+ldx*ps*1.6,cy=py+ps*1.05;
    for(const q of GLT){q.ph+=dt*q.f*2.2;const tw=Math.pow(Math.max(0,Math.sin(q.ph)),10);if(tw<.05)continue;if(Math.sin(q.ph)<0)continue;
      if(tw>.98){q.x=Math.random()*2-1;q.y=Math.random()*2-1;}
      push(cx+q.x*ps*1.5,cy+q.y*ps*.28+Math.abs(q.x)*ps*.15,1+1.2*tw,0,cool?[.82,.88,1]:dark?[.9,.88,.8]:[1,.97,.88],.85*g*tw);}}}
const SKYST=[[101.592,-16.753,-1.44,1],[96.148,-52.709,-0.62,2],[214.222,19.04,-0.05,4],[220.358,-60.944,-0.01,3],[279.457,38.809,0.03,1],[79.683,46.025,0.08,5],[78.967,-8.17,0.18,0],[115.186,5.155,0.4,2],[24.688,-57.103,0.45,0],[89.166,7.412,0.45,5],[211.432,-60.499,0.61,0],[211.432,-60.499,0.61,0],[298.022,8.941,0.76,1],[187.027,-63.244,0.77,0],[69.376,16.564,0.87,4],[201.654,-11.302,0.98,0],[247.763,-26.491,1.06,5],[116.75,27.959,1.16,4],[344.786,-29.481,1.17,1],[344.786,-29.481,1.17,1],[310.582,45.38,1.25,1],[192.326,-59.832,1.25,0],[152.457,11.833,1.36,0],[104.929,-29.008,1.5,0],[104.929,-29.008,1.5,0],[114.088,31.827,1.58,1],[188.168,-57.26,1.59,5],[263.856,-37.122,1.62,0],[81.653,6.374,1.64,0],[82.009,28.63,1.65,0],[138.378,-69.824,1.67,1],[84.404,-1.185,1.69,0],[332.481,-46.833,1.73,0],[85.538,-1.928,1.74,0],[193.804,55.808,1.76,1],[276.487,-34.371,1.79,0],[51.575,49.96,1.79,2],[166.351,61.6,1.81,2],[107.38,-26.435,1.83,2],[207.15,49.174,1.85,0],[207.15,49.174,1.85,0],[125.774,-59.593,1.86,4],[90.388,44.949,1.9,1],[252.874,-69.074,1.91,4],[99.826,16.375,1.93,1],[306.938,-56.65,1.94,0],[47.211,89.381,1.97,2],[95.98,-17.969,1.98,0],[142.234,-8.776,1.99,4],[155.369,19.702,2.01,4],[32.181,23.593,2.01,4],[11.24,-17.839,2.04,4],[284.231,-26.263,2.05,0],[212.067,-36.5,2.06,4],[2.449,29.243,2.07,0],[222.654,74.039,2.07,4],[17.817,35.768,2.07,5],[87.267,-9.66,2.07,0],[2.449,29.243,2.07,0],[264.043,12.54,2.08,1],[47.491,41.062,2.09,0],[31.397,42.463,2.1,0],[177.611,14.419,2.14,1],[121.14,-40.077,2.21,0],[233.955,26.622,2.22,1],[201.252,54.779,2.23,1],[305.794,40.346,2.23,2],[137.253,-43.539,2.23,4],[269.3,51.485,2.24,4],[269.3,51.485,2.24,4],[10.516,56.691,2.24,4],[83.355,-0.279,2.25,0],[2.659,59.304,2.28,2],[165.87,56.232,2.34,1],[221.54,26.958,2.35,1],[326.377,10.001,2.38,4],[6.908,-42.162,2.4,4],[178.814,53.539,2.41,1],[257.978,-15.758,2.43,1],[346.271,28.233,2.44,5],[319.796,62.704,2.45,1],[346.527,15.353,2.49,0],[45.93,4.196,2.54,5],[83.488,-17.803,2.58,2],[184.3,-17.691,2.58,0],[184.3,-17.691,2.58,0],[236.397,6.34,2.63,4],[296.882,10.68,2.72,4],[223.092,-16.153,2.75,1],[266.198,4.556,2.76,4],[258.966,14.359,2.78,5],[82.359,-20.738,2.81,3],[3.66,15.336,2.83,0],[57.281,24.19,2.85,0],[195.881,10.812,2.85,3],[44.829,-40.198,2.88,1],[331.792,-0.188,2.95,3],[59.83,-13.432,2.97,5],[182.88,-22.769,3.02,4],[292.948,28.018,3.05,4],[292.948,28.018,3.05,4],[322.236,70.683,3.23,0],[284.983,32.727,3.25,0],[184.191,56.877,3.32,1],[282.764,33.395,3.52,1],[57.701,24.137,3.62,0],[211.278,64.241,3.67,1],[299.157,6.475,3.71,3],[56.628,24.2,3.72,0],[56.867,24.453,3.87,0],[291.139,-44.408,3.96,0],[291.434,-40.565,3.96,0],[201.576,54.842,3.99,1],[56.991,24.034,4.14,0],[291.287,-44.749,4.27,2],[56.713,24.553,4.3,0]];/* ---------- ท้องฟ้ากลางคืนตามจริง ----------
   ดาว: 116 ดวงที่สว่างที่สุด จากฐานข้อมูลดาวของ PyEphem/XEphem (ตำแหน่งปรากฏ ณ 19 ธ.ค. 2026, โชติมาตร, สเปกตรัม)
   ตำแหน่งบนฟ้าคิดจากเวลาจริงของจดหมาย (เวลาดาราคติกรีนิช GMST) จึงหมุนไปตามคืน ดาวที่อยู่หลังโลกหรือใต้ขอบฟ้าไม่แสดง เมฆบังเอง (วาดก่อนเมฆ)
   ฟ้าค่อย ๆ มืด: ช่วงสนธยา (ดวงอาทิตย์ต่ำ 6°) เห็นแค่ดวงสว่างสุด จนถึงมืดเต็ม (18°) เห็นครบ ใกล้ขอบฟ้ากะพริบมากขึ้นและจางลง
   ดวงจันทร์: สูตรย่อแบบ Meeus (ตรวจกับ PyEphem คลาดไม่เกิน 0.2°) ตำแหน่ง ข้างขึ้นข้างแรม และด้านสว่างหันหาดวงอาทิตย์จริง
   ขนาดวาดใหญ่กว่าจริง 2 เท่า (จริงราว 7 พิกเซลบนจอมือถือ เล็กจนมองไม่เห็นเสี้ยว) */
const gmstDeg=ms=>((280.46061837+360.98564736629*(ms/864e5-10957.5))%360+360)%360;
function moonPos(ms){const d=(ms-946728000000)/864e5,R=Math.PI/180;
  const L=218.3165+13.17639648*d,D=297.8502+12.19074912*d,M=357.5291+0.98560028*d,Mm=134.9634+13.06499295*d,F=93.2721+13.22935024*d,s=x=>Math.sin(x*R);
  const lon=L+6.289*s(Mm)+1.274*s(2*D-Mm)+.658*s(2*D)+.214*s(2*Mm)-.186*s(M)-.114*s(2*F)-.059*s(2*D-2*Mm)-.057*s(2*D-M-Mm)+.053*s(2*D+Mm)+.046*s(2*D-M)-.041*s(M-Mm)-.035*s(D)-.031*s(M+Mm);
  const lat=5.128*s(F)+.281*s(Mm+F)+.278*s(Mm-F)+.173*s(2*D-F)+.055*s(2*D-Mm+F)-.046*s(2*D-Mm-F)+.033*s(2*D+F)+.017*s(2*Mm+F);
  const e=23.4393*R,l=lon*R,b=lat*R,x=Math.cos(b)*Math.cos(l),y=Math.cos(e)*Math.cos(b)*Math.sin(l)-Math.sin(e)*Math.sin(b),z=Math.sin(e)*Math.cos(b)*Math.sin(l)+Math.cos(e)*Math.sin(b);
  const i=180-D-6.289*s(Mm)+2.1*s(M)-1.274*s(2*D-Mm)-.658*s(2*D)-.214*s(2*Mm)-.11*s(D);
  return {ra:((Math.atan2(y,x)/R)+360)%360,dec:Math.asin(z)/R,k:(1+Math.cos(i*R))/2};}
const SKYCOL=[[.76,.83,1],[.9,.93,1],[1,1,.97],[1,.96,.87],[1,.86,.7],[1,.78,.62]];
let MOONP=null;
function moonProg(){if(MOONP)return MOONP;
  const p=prog(`#version 300 es
layout(location=0) in vec2 aQ;uniform vec2 uRes,uPos;uniform float uR;out vec2 vU;
void main(){vU=aQ*1.25;vec2 P=uPos+vU*uR;gl_Position=vec4(P.x/uRes.x*2.-1.,1.-P.y/uRes.y*2.,0,1);}`,
`#version 300 es
precision highp float;in vec2 vU;uniform vec2 uDir;uniform float uCosI,uA,uR,uDark;uniform vec3 uLit,uInk;out vec4 o;
float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){float l=length(vU);if(l>1.2)discard;
  /* หมุนให้ทิศดวงอาทิตย์เป็นแกน +x แล้วแบ่งด้านสว่างด้วยเส้นแบ่งแสงรูปวงรี */
  float x=dot(vU,uDir),y=vU.x*uDir.y-vU.y*uDir.x,inD=1.-smoothstep(1.-1.5/uR,1.,l);
  float lit=smoothstep(-.06,.06,x+uCosI*sqrt(max(0.,1.-y*y)))*inD;
  /* ทะเลบนดวงจันทร์จาง ๆ และขอบดินสอ */
  float mare=.12*smoothstep(.55,.25,length(vU-vec2(-.25,.2)))+.08*smoothstep(.4,.15,length(vU-vec2(.25,-.15)));
  float rim=(1.-smoothstep(.0,1.4/uR,abs(l-1.)))*.35;
  vec3 c=uLit*(1.-mare)*lit;float a=max(lit,.10*inD);
  c+=uInk*rim*(1.-lit)*.6;a=max(a,rim*.5);
  /* แสงเรืองรอบดวงจันทร์บาง ๆ */
  float glow=exp(-max(0.,l-1.)*6.)*(1.-inD)*.18*(.3+.7*(uCosI*.5+.5));c+=uLit*glow;a+=glow;
  o=vec4(c*uA,a*uA);}`);
  const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);MOONP={p:p.p,u:p.u,vao:v};return MOONP;}

const FLT={ref:.35,vk:1,yk:1,sdx:0,sdy:0,syaw:0,yaw:0,sp:null,slip:0,hw:0,y:0,th:0,base:0,dir:1,nd:1,st:'glide',kind:'f',u:0,dur:.5,th0:0,thT:0,x:0,longG:false,tb:0,n:0,last:'f'};
(async()=>{try{const st=new Blob([Uint8Array.from(atob(LANDB64),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate'));
  LANDM=new Uint8Array(await new Response(st).arrayBuffer());if(PATH){buildLegs();if(typeof buildClouds==='function')buildClouds();}}catch(e){console.warn('landmask',e);}})();
'''.replace('__LAND__',LAND)
rep("const legAt=prog=>LEGS[clamp(Math.floor(prog*NSEG),0,NSEG-1)];\n",
    "const legAt=prog=>LEGS[clamp(Math.floor(prog*NSEG),0,NSEG-1)];\n"+PLAN_JS)

# ---- เมฆที่วางตามระยะทาง: แปลงระยะเป็นเวลาที่จดหมายจะไปถึงตรงนั้น ----
rep("const uc=clamp(u,0,1),lg=legAt(uc),w=windLL(p.lat,p.lng,SLOT0+uc*SPAN_S);","const uc=TF(clamp(u,0,1)),lg=legAt(uc),w=windLL(p.lat,p.lng,SLOT0+uc*SPAN_S);")
rep("p=destPoint(p.lat,p.lng,brg+(off>0?90:-90),Math.abs(off));pr=clamp(u,0,1);}","p=destPoint(p.lat,p.lng,brg+(off>0?90:-90),Math.abs(off));pr=TF(clamp(u,0,1));}")
rep("pr=progOf(p);}","pr=TF(progOf(p));}")

# ---- เฟรม ----
rep("const lp=posAt(prog),lw=toXYZ(lp.lat,lp.lng),leg=legAt(prog);\n  if(chase)chaseCam(prog,cyc<.05?-1:dt);",
    "const dprog=DF(prog),PH=phaseAt(prog),lp=posAt(dprog),lw=toXYZ(lp.lat,lp.lng),leg=legAt(prog),overSea=!isLand(lp.lat,lp.lng);\n  if(chase)chaseCam(dprog,cyc<.05?-1:dt);")
rep("if(!arrived)WET.mm+=leg.pre*(dt/JOURNEY*SPAN_H)*(1+2.5*inC);",
    "/* แห้งเองตามเวลา: ลอยอยู่ลมพัดแห้งเร็ว (ราว 3 ชม.) นอนบนพื้นแห้งช้ากว่า (ราว 5 ชม.) */\n  if(!arrived){const hrs=dt/JOURNEY*SPAN_H;WET.mm=Math.max(0,WET.mm+leg.pre*hrs*(1+2.5*inC)-WET.mm*hrs/(PH.alt>.5?3:5));}")
rep("if(!arrived){const want=prog*PATH.len,tr=[];","/* มุมไล่ตามไม่วาดเส้นทองของทางที่ผ่านมา (คุณกอล์ฟขอ 19 ธ.ค.) มุมบนยังมีเหมือนเดิม */\n  if(!arrived&&!chase){const want=dprog*PATH.len,tr=[];")

POSE=r'''const pl=proj(lw);
  /* ท่าทางของกระดาษ: ไม่มีท่าที่เขียนไว้ล่วงหน้า อากาศเป็นตัวทำให้ขยับ (แบบจำลองแผ่นบางของ Andersen-Pesavento-Wang 2005)
     ลมจริงตรงจุดนั้นกำหนดลมข้าง ลมขึ้นลง และลมกระโชกที่แผ่นเจอ กล้องตามเส้นทาง กระดาษจึงลอยเลื่อนไปทั่วจอได้ ไม่ถูกตรึงกลางจอ */
  const psC=clamp(W*.19,60,96),PO=(()=>{const wetH=wetN,ps=chase?psC:26+40*paperK,F=FLT,A=AP;
    const w0=windLL(lp.lat,lp.lng,SLOT0+prog*SPAN_S),sp0=Math.hypot(w0.e,w0.n);
    /* ลมสวนทางไปผู้รับ: กระดาษลดลงไปลอยต่ำใกล้พื้น ที่ลมอ่อนที่สุด (ลมใกล้พื้นอ่อนกว่าระดับ 1 กม. ราว 3 เท่า ตามข้อมูลจริง) ไม่ลงนอนพื้น */
    {const q=posAt(Math.min(1,dprog+.004)),br=bearing(lp,q)*RAD,ta=sp0>.5?(w0.e*Math.sin(br)+w0.n*Math.cos(br))/sp0:0,want=smooth(.1,.6,-ta)*Math.min(1,sp0/3)*(PH.k==='air'?1:0);
     F.hw+=(want-F.hw)*Math.min(1,dt*.3);}
    const a=PH.alt*(1-.55*F.hw),wn=clamp(sp0/15,0,1),gr=clamp((w0.g-sp0)/Math.max(10,sp0),0,2)/2,storm=(leg.sev>=1||leg.wc>=95)?1:0;
    const cl=Math.cos(lp.lat*RAD)||1,pw=proj(toXYZ(lp.lat+.05*w0.n/(sp0||1),lp.lng+.05*w0.e/(sp0||1)/cl));let sx=pw.x-pl.x,sy=pw.y-pl.y;const sl=Math.hypot(sx,sy)||1;sx/=sl;sy/=sl;const ws=sp0>.5?clamp(sp0/6,0,1):0;
    /* ลมที่แผ่นเจอ (หน่วย: ความกว้างแผ่นต่อวินาที): ลมข้างพัดไปทางริ้วลมบนจอ + ลมแปรปรวนคาบยาว 7-25 วิ + ลมขึ้นที่พยุงไว้
       ลมขึ้นมีสปริงอ่อนดึงกลับระดับเดิม (คาบราว 16 วิ) กระดาษจึงจมลงแล้วลอยขึ้นช้า ๆ */
    const gu=(REDUCED?.3:1)*(.25+.45*gr+.25*storm+.15*wn),tt=T;
    const nX=Math.sin(tt*.27+1.3)*.55+Math.sin(tt*.083+.4)*.45+Math.sin(tt*.61)*.18*gr,nY=Math.sin(tt*.19+2.1)*.6+Math.sin(tt*.057)*.4+Math.sin(tt*.71+.8)*.2*gr;
    const Wx=.5*sx*ws+gu*nX-.045*A.s.x,Wy=A.fall+.12*gu*nY*3-.05*A.s.y;
    if(PH.alt>.05)A.run(dt,[Wx,Wy],wetH);
    if(paperK>0)CL.run(dt,{wind:clamp(.35*wn+1.2*A.vrel,0,1),gr,wet:wetH});
    /* นับการตีลังกา: แผ่นหมุนเกินครึ่งรอบจากจุดอ้างอิง */
    if(Math.abs(A.s.th-F.ref)>Math.PI){F.ref+=Math.sign(A.s.th-F.ref)*Math.PI;F.n++;F.tb=2.5;}F.tb=Math.max(0,F.tb-dt);
    F.st=Math.abs(A.s.om)>1.2?'turn':'glide';F.kind=F.tb>0?'t':'f';F.th=A.s.th;
    const U=ps*.72,amp=(REDUCED?.5:1)*a;
    let dx=A.s.x*U*amp,dy=-A.s.y*U*amp,roll=A.s.th*(REDUCED?.5:1)*a,pitch=.08+wetH*.12+.07*Math.sin(T*.37+.5)+.05*Math.sin(T*.23),peel=0,flut=1,droop=wetH*.9;
    /* ไม่ให้หลุดจอ: ขอบนุ่มที่ราว 42% ของครึ่งจอด้านข้าง และ 20% ด้านตั้ง */
    const sxm=W*.42,sym=H*.2;dx=sxm*Math.tanh(dx/sxm);dy=sym*Math.tanh(dy/sym);
    if(PH.k==='land'){const f=PH.f;dx*=1-f;dy*=1-f;roll=roll*(1-f)+Math.round(roll/Math.PI)*Math.PI*f;}
    const flat=1-smooth(0,.35,a);droop*=1-flat;
    if(chase)dy+=ps*1.05*(1-a)+wetH*ps*.25*a;
    const yaw=(.25*Math.sin(T*.11+.7)+.12*Math.sin(T*.047))*amp+.3*A.s.om*.1;
    return {dx,dy,roll,pitch,peel,flut,droop,flat,ps,pT:0,sx,ws,yaw,shOff:chase?4+a*ps*.8:3+a*8,shA:.08+.22*(1-a)};})();'''

rep("const pl=proj(lw);",POSE)

# ดวงทองใต้จดหมายตามกระดาษ และรอยจุดที่เคยพัก
rep("if(chase)pushS(pl.x,pl.y+6,30*pulse,2,S.goldHalo,.32);",
    "if(chase)pushS(pl.x+PO.dx,pl.y+PO.dy+6,30*pulse*(1-.35*PO.flat),2,S.goldHalo,.32*(1-.4*PO.flat));")
rep("if(!arrived&&pa.z>0){pushS(pa.x,pa.y,9,2,S.halo,.75);pushS(pa.x,pa.y,3.2,0,S.dotDark,.95);}",
    "if(!arrived&&pa.z>0){pushS(pa.x,pa.y,9,2,S.halo,.75);pushS(pa.x,pa.y,3.2,0,S.dotDark,.95);}\n  /* ร่องรอยที่เคยลงพัก: วงเล็ก ๆ บนพื้นตามทาง */\n  if(!arrived&&PLAN)for(const r of PLAN.rests){if(prog<r.t0+DESC)continue;const q=posAt(DF(r.t0+DESC)),pq=proj(toXYZ(q.lat,q.lng));if(pq.z>0)pushS(pq.x,pq.y,chase?4.2:3.4,1,S.trail,.75);}")

# วาดกระดาษ
OLDP=s[s.index("  if(paperK>0&&pl.z>0){const w=windLL(lp.lat,lp.lng,SLOT0+prog*SPAN_S)"):s.index("  else{gate();fogPass();}\n  P('paper+dots');")]
NEWP=r'''  if(paperK>0&&pl.z>0){const w=windLL(lp.lat,lp.lng,SLOT0+prog*SPAN_S),sp=Math.hypot(w.e,w.n),wind=clamp(sp/40,.1,1);
    let ang,ps=PO.ps;
    if(chase){const wv=add(scl(eastV(lp.lat,lp.lng),w.e),scl(northV(lp.lat,lp.lng),w.n)),cw=clamp(dot3(wv,CH.right)/60,-.5,.5);ang=(cw*.35+.04*Math.sin(T*.9))*(1-PO.flat*.8);PO.roll+=cw*.5*(1-PO.flat)+.1*Math.sin(T*.8)*(1-PO.flat);}
    else{const to=mul(VM.rows,toXYZ(lp.lat+.05*w.n/(sp||1),lp.lng+.05*w.e/(sp||1)));const a0=Math.atan2(-(to[1]-letV[1]),to[0]-letV[0]);ang=a0*.4-.12;ps*=.85+.15*PH.alt*(1-.55*FLT.hw);}
    gl.useProgram(PAP.p);const q=PAP.u;gl.uniform2f(q.uRes,W,H);gl.uniform2f(q.uPos,pl.x+PO.dx,pl.y+PO.dy);gl.uniform2f(q.uSize,ps*.72,ps);
    gate();fogPass();gl.useProgram(PAP.p);
    const sp3=chase?sunC:sunV;gl.uniform4f(q.uLt,sp3[0],-sp3[1],sp3[2],Math.max(0,gold*(sE>-.02?1:0)));gl.uniform1f(q.uNightP,nightK);gl.uniform1f(q.uWet,wetN);gl.uniform1f(q.uWSeed,routeKey.charCodeAt(0)*.13);
    gl.uniform1f(q.uAng,ang+PO.yaw);gl.uniform1f(q.uT,T);gl.uniform1f(q.uWind,wind);gl.uniform1f(q.uAlpha,paperK*(1-.8*letIn));gl.uniform1f(q.uDark,dark?1:0);gl.uniform1f(q.uBack,chase?1:0);
    gl.uniform1f(q.uElev,chase?.6:Math.PI/2);gl.uniform1f(q.uRoll,PO.roll);gl.uniform1f(q.uPitch,PO.pitch);gl.uniform1f(q.uFlut,PO.flut);gl.uniform1f(q.uDroop,PO.droop);
    gl.uniform1f(q.uFlat,PO.flat);gl.uniform1f(q.uPeel,PO.peel);gl.uniform1f(q.uShOff,PO.shOff);gl.uniform1f(q.uShA,PO.shA*(overSea?.65:1));gl.bindVertexArray(paper.vao);gl.bindBuffer(gl.ARRAY_BUFFER,CLB);gl.bufferSubData(gl.ARRAY_BUFFER,0,CL.out);
    gl.uniform1f(q.uShadow,1);gl.drawElements(gl.TRIANGLES,paper.n,gl.UNSIGNED_SHORT,0);gl.uniform1f(q.uShadow,0);gl.drawElements(gl.TRIANGLES,paper.n,gl.UNSIGNED_SHORT,0);}
'''
s=s.replace(OLDP,NEWP)

# คำบรรยาย
rep("capB.textContent=arrived?'':(left<=1?'อีกไม่ถึงชั่วโมง':'อีก '+left+' ชั่วโมง')+' · '+KIND_WORD[leg.kind]+(leg.pre>=.15?' '+leg.pre+' มม./ชม.':'')+' · '+clockTH(sunMsNow);",
    "const RW={rain:'เปียกจนหนัก ลงพักรอฝนซา',storm:'ลงหลบพายุอยู่บนพื้น',calm:'ลมนิ่ง นอนรอลมพัดมา',coast:'รอลมดีที่ชายฝั่งก่อนข้ามทะเล'};\n"
    "  const air=KIND_WORD[leg.kind]+(leg.pre>=.15?' '+leg.pre+' มม./ชม.':'');\n"
    "  const pw=PH.k==='desc'?'ร่อนลงพัก':PH.k==='rest'?RW[PH.r.k]:PH.k==='lift'?'ลมยกขึ้นอีกครั้ง':PH.k==='release'?'ปล่อยไปกับลม':PH.k==='land'?'ร่อนลงหาผู้รับ':(FLT.tb>0?'ลมกระโชก กระดาษพลิกตีลังกา · ':FLT.hw>.5?'ลมสวน ลอยต่ำเลียดพื้น · ':'')+(overSea?'ลอยข้ามทะเล · ':'')+air;\n"
    "  capB.textContent=arrived?'':(left<=1?'อีกไม่ถึงชั่วโมง':'อีก '+left+' ชั่วโมง')+' · '+pw+' · '+clockTH(sunMsNow);")
rep("window.__s={route:routeKey,","window.__s={shv:SHV.map(Math.round),shl:+SHL.toFixed(2),letF:+(CH.letF||0).toFixed(3),ps:+PO.ps.toFixed(1),pdx:[Math.round(PO.dx),Math.round(PO.dy)],pk:PH.k,arr:arrived,nstar,moon:moonScr?+moonScr.a.toFixed(2):-1,mk:+MP.k.toFixed(2),mL:+mL.toFixed(2),sunAlt:+(Math.asin(clamp(sE,-1,1))*DEG).toFixed(1),comp:COMP.length,inkb:+INKB.toFixed(2),nspr:ns,fy:Math.round(PO.dy),om:+AP.s.om.toFixed(2),vrel:+AP.vrel.toFixed(2),fall:+AP.fall.toFixed(3),cev:CL.ev.k,cz:+(()=>{let m=0;for(let k=0;k<CL.n;k++)m=Math.max(m,Math.abs(CL.out[k*6+2]));return m;})().toFixed(3),hw:+FLT.hw.toFixed(2),sm:+((DF(Math.min(1,prog+.005))-DF(prog))/.005).toFixed(2),wsx:+PO.sx.toFixed(2),fl:FLT.st+FLT.kind,tum:FLT.n,pT:+PO.pT.toFixed(2),fx:Math.round(PO.dx),fth:+FLT.th.toFixed(2),ph:PH.k,alt:+PH.alt.toFixed(2),dprog:+dprog.toFixed(3),rests:PLAN?PLAN.rests.map(r=>[r.k,+r.t0.toFixed(3),+r.t1.toFixed(3)]):[],sea:overSea,route:routeKey,")

rep("const paper=(function(){const NX=12,NY=16,","const paper=(function(){const NX=24,NY=32,")
rep("gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const e=gl.createBuffer();",
    "gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);CLB=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,CLB);gl.bufferData(gl.ARRAY_BUFFER,CL.out,gl.DYNAMIC_DRAW);"
    "gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,24,12);const e=gl.createBuffer();")
# ---- shader กระดาษ: แผ่นบางสามมิติที่โค้ง ห้อย นอน และเผยอได้ ----
i0=s.index("const PAP=prog(`#version 300 es\n");i1=s.index("`,\n`#version 300 es",i0)
VS=r'''const PAP=prog(`#version 300 es
layout(location=0) in vec2 aUV;layout(location=1) in vec3 aP;layout(location=2) in vec3 aN;
uniform vec2 uRes,uPos,uSize;uniform float uAng,uShadow,uElev,uRoll,uPitch,uFlat,uShOff;out vec2 vUV;out vec3 vN;out float vZ,vF;
/* หมุนทั้งแผ่นตามท่าใหญ่ (พลิ้ว ตีลังกา) แล้วมองจากกล้อง */
vec3 rot(vec3 p){float cr=cos(uRoll),sr=sin(uRoll);p=vec3(cr*p.x-sr*p.z,p.y,sr*p.x+cr*p.z);float cp=cos(uPitch),sp=sin(uPitch);return vec3(p.x,cp*p.y-sp*p.z,sp*p.y+cp*p.z);}
vec3 camS(vec3 p){float se=sin(uElev),ce=cos(uElev);return vec3(p.x,p.y*se+p.z*ce,-(p.y*ce-p.z*se));}
void main(){vUV=aUV;vec2 q=aUV-.5;vec3 s=aP*uSize.y;
  /* ถึงผู้รับแล้วนอนราบ มุมม้วนขึ้นนิด */
  float r=length(q*vec2(1.,.8))*1.5;s=mix(s,vec3(q.x*uSize.x,q.y*uSize.y,uSize.x*.035*r*r*r),uFlat);
  vec3 w=rot(s);vZ=w.z;if(uShadow>.5)w.z=0.;
  vec3 c=camS(w),n=camS(rot(normalize(mix(aN,vec3(0,0,1),uFlat))));vF=n.z<0.?1.:0.;if(n.z<0.)n=-n;vN=n;
  vec2 p=vec2(c.x,-c.y)/(1.-c.z/420.);if(uShadow>.5)p=p*vec2(1.,.9)+vec2(uShOff*.35,uShOff);
  float ca=cos(uAng),sa=sin(uAng);p=vec2(ca*p.x-sa*p.y,sa*p.x+ca*p.y);
  p+=uPos;gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0,1);}'''
s=s[:i0]+VS+s[i1:]
rep("uniform float uAlpha,uShadow,uDark,uBack,uNightP,uWet,uWSeed;","uniform float uAlpha,uShadow,uDark,uBack,uNightP,uWet,uWSeed,uShA;")
rep("if(uShadow>.5){float a=.13*uAlpha*(1.-uDark*.3);","if(uShadow>.5){float a=uShA*uAlpha*(1.-uDark*.3);")
# เปียกแล้วโปร่งแสง หมึกด้านหน้าซึมให้เห็น และหม่นลงชัดขึ้น
rep("float seep=uBack>.5?.16+.5*back:.55;","float seep=uBack>.5?.16+.5*back+.5*uWet:.55+.2*uWet;")
rep("c*=1.-.07*uWet;","c*=1.-.15*uWet;c=mix(c,c*vec3(.9,.92,.97),uWet*.5);")

rep("precision highp float;in vec2 vUV;in vec3 vN;in float vZ;","precision highp float;in vec2 vUV;in vec3 vN;in float vZ,vF;")
rep("vec2 iu=uBack>.5?vec2(1.-vUV.x,vUV.y):vUV;","bool bk=(uBack>.5)!=(vF>.5);vec2 iu=bk?vec2(1.-vUV.x,vUV.y):vUV;")
rep("float seep=uBack>.5?.16+.5*back+.5*uWet:.55+.2*uWet;","float seep=bk?.16+.5*back+.5*uWet:.55+.2*uWet;")
rep("vec3 c=uBack>.5?paper*.95","vec3 c=bk?paper*.95")
# ---- รอบธรรมชาติ: เพื่อนร่วมทาง หมึกซึม แสงบนน้ำ ----
rep("  if(!arrived&&pl.z>0){const pulse=REDUCED?1:1+.08*Math.sin(T*2.1);",
    "  if(!arrived&&pl.z>0&&paperK>0)natural(pushS,{dt,ps:PO.ps,px:pl.x+PO.dx,py:pl.y+PO.dy,sea:overSea,wn:clamp(Math.hypot(...(()=>{const w=windLL(lp.lat,lp.lng,SLOT0+prog*SPAN_S);return [w.e,w.n];})())/15,0,1),gr:clamp(leg.sev*.5,0,1),wind:AP.W,day:clamp(sE*5,0,1)*(1-nightK),front:clamp(-sunC[2]*1.5,0,1),cov:leg.cov||0,ldx:clamp(sunC[0]*1.6,-1,1),chase,T,dark});\n  if(!arrived&&pl.z>0){const pulse=REDUCED?1:1+.08*Math.sin(T*2.1);")
rep("if(prog<WET.last-.3)WET.mm=0;WET.last=prog;","if(prog<WET.last-.3){WET.mm=0;INKB=0;COMP.length=0;}WET.last=prog;")
rep("float ink=0.;for(int i=0;i<2;i++){float y=i==0?.38:.62;float yy=y+.012*sin(iu.x*18.+float(i)*2.);ink+=(1.-smoothstep(.004,.011,abs(iu.y-yy)))*step(.16,iu.x)*step(iu.x,.84);}",
    "/* ลายมือจาง ๆ 5 บรรทัด เว้นวรรคเป็นคำ พอเปียกหมึกซึมแผ่ออก ขอบเบลอเป็นปุย และค้างอยู่อย่างนั้นจนถึงมือผู้รับ */\n"
    "  float ink=0.;for(int i=0;i<5;i++){float fi=float(i),y=.26+.12*fi,x1=i==4?.55:.86;float yy=y+.01*sin(iu.x*13.+fi*2.)+.005*sin(iu.x*95.+fi*7.);"
    "float wd=step(.2,hp(vec2(floor(iu.x*9.+fi*3.1),fi+uWSeed)));float d=abs(iu.y-yy),w=.0035*(1.+1.5*uBleed);"
    "float core=1.-smoothstep(w,w+.004,d),fz=hp(floor(iu*vec2(70.,90.))+fi),sp=.004+.028*uBleed,halo=exp(-d*d/(sp*sp))*(.55+.45*fz);"
    "ink+=(core*(1.-.5*uBleed)+halo*.6*uBleed)*wd*smoothstep(.13,.15,iu.x)*(1.-smoothstep(x1-.02,x1,iu.x));}")
rep("uniform float uAlpha,uShadow,uDark,uBack,uNightP,uWet,uWSeed,uShA;","uniform float uAlpha,uShadow,uDark,uBack,uNightP,uWet,uWSeed,uShA,uBleed;")
rep("gl.uniform1f(q.uWet,wetN);","INKB=Math.max(INKB,wetN);gl.uniform1f(q.uWet,wetN);gl.uniform1f(q.uBleed,INKB);")

# ---- รอบซูมมีมิติ ----
# มุมไล่ตาม: ซูมแบบมีแรงเฉื่อย (ไล่ค่าเป้าหมาย) / ซูมใกล้กล้องต่ำลงเห็นฟ้าและขอบโลกมากขึ้น ซูมไกลก้มมองโลก / กระดาษใหญ่ขึ้นเมื่อใกล้ / หมอกระยะไกลหนาขึ้นเมื่อถอยออก
rep("const CH={ok:false,yaw:0,k:1,hdgS:null};","const CH={ok:false,yaw:0,k:1,kT:1,kMove:false,hdgS:null};")
rep("const gap=Math.atan(.20*H/F)+Math.atan(.14*H/F);let al=.6;",
    "const zr=CH.k<1?-(1-CH.k)/.5:(CH.k-1)/1.2,za=Math.min(1,Math.abs(zr)),zz=Math.sign(zr)*za*za*(3-2*za),limbF=.20+(zz<0?.12:.14)*zz,letF=.14-(zz<0?.08:.06)*zz;CH.letF=letF;\n  const gap=Math.atan(limbF*H/F)+Math.atan(letF*H/F);let al=.6;")
rep("th=thL-Math.atan(.14*H/F);","th=thL-Math.atan(letF*H/F);")
rep("CH.k=clamp(pinch0.k*pinch0.d/Math.max(10,Math.hypot(a.x-b.x,a.y-b.y)),.5,2.2);","CH.kT=clamp(pinch0.k*pinch0.d/Math.max(10,Math.hypot(a.x-b.x,a.y-b.y)),.5,2.2);")
rep("pinch0={d:Math.hypot(a.x-b.x,a.y-b.y),z:cam.zoom,k:CH.k};","pinch0={d:Math.hypot(a.x-b.x,a.y-b.y),z:cam.zoom,k:CH.kT};")
rep("if(VIEW==='chase'){CH.k=clamp(CH.k*Math.exp(e.deltaY*.0015),.5,2.2);clearTimeout(wheelT);wheelT=setTimeout(()=>{bucket=-1;},250);return;}",
    "if(VIEW==='chase'){CH.kT=clamp(CH.kT*Math.exp(e.deltaY*.0015),.5,2.2);return;}")
# มุมบน: ซูมด้วยล้อเข้าหาตำแหน่งเมาส์ และไหลนุ่มด้วยการไล่ค่าเดิมของกล้อง
rep("  cam.zoom=clamp(cam.zoom*Math.exp(-e.deltaY*.0015),1,Math.max(22,fitZ*3));tgt.zoom=cam.zoom;},{passive:false});",
    "  const z0=tgt.zoom,z1=clamp(z0*Math.exp(-e.deltaY*.0015),1,Math.max(22,fitZ*3)),f=z1/z0;tgt.zoom=z1;\n"
    "  if(!follow&&f!==1){const r=cv.getBoundingClientRect(),ox=e.clientX-r.left-W/2,oy=e.clientY-r.top-H*.5,R=Math.min(W,H)*.32*z0,g=1-1/f;tgt.lng+=ox*g/R*DEG;tgt.lat=clamp(tgt.lat-oy*g/R*DEG,-80,80);}},{passive:false});")
rep("CH.hdgS=null;CH.yaw=0;CH.k=1;}","CH.hdgS=null;CH.yaw=0;CH.k=1;CH.kT=1;}")
rep("if(chase)chaseCam(dprog,cyc<.05?-1:dt);",
    "{const d=CH.kT-CH.k;if(Math.abs(d)>.0015){CH.k+=d*(1-Math.exp(-dt*3.2));CH.kMove=true;}else if(CH.kMove){CH.k=CH.kT;CH.kMove=false;bucket=-1;}}\n  if(chase)chaseCam(dprog,cyc<.05?-1:dt);")
rep("gl.uniform1f(u.uHazeA,dark?.42:.62);","gl.uniform1f(u.uHazeA,(dark?.42:.62)*(chase?.75+.4*clamp((CH.k-.5)/1.7,0,1):1));")
rep("const psC=clamp(W*.19,60,96),PO=","const psC=clamp(W*.19,60,96)*Math.pow(1/CH.k,.6),PO=")

# ---- รอบกลางคืนตามจริง ----
rep("const sunMsNow=sunMsAt(prog);sunW=sunWorld(sunMsNow);",
    "const sunMsNow=sunMsAt(prog);sunW=sunWorld(sunMsNow);const GMS=gmstDeg(sunMsNow),MP=moonPos(sunMsNow),moonW=toXYZ(MP.dec,MP.ra-GMS),mL=MP.k*smooth(-.03,.25,dot3(moonW,lw));")
rep("gl.uniform1f(u.uNightK,chase?nightK:0);","gl.uniform1f(u.uNightK,chase?nightK*(1-.3*mL):0);")
rep("nk2=chase?nightK:0","nk2=chase?nightK*(1-.35*mL):0")
rep("gl.uniform1f(q.uNightP,nightK)","gl.uniform1f(q.uNightP,nightK*(1-.4*mL))")
rep("day:clamp(sE*5,0,1)*(1-nightK),front:clamp(-sunC[2]*1.5,0,1),cov:leg.cov||0,ldx:clamp(sunC[0]*1.6,-1,1)",
    "...(()=>{const sd=clamp(sE*5,0,1)*(1-nightK),md=chase?mL*.5*nightK:0;if(md>sd){const mc=mul(CH.rows,moonW);return {day:md,front:clamp(-mc[2]*1.5,0,1),ldx:clamp(mc[0]*1.6,-1,1),cool:1};}return {day:sd,front:clamp(-sunC[2]*1.5,0,1),ldx:clamp(sunC[0]*1.6,-1,1),cool:0};})(),cov:leg.cov||0")

# ---- ดาวจริงในมุมไล่ตาม แทนดาวประดับเดิม (มุมบนยังใช้ดาวประดับเดิม) + ดวงจันทร์ ----
i0=s.index("  if(starK>.02){const sunFade=starK;");i1=s.index("*sunFade);}}\n",i0)+len("*sunFade);}}\n")
old=s[i0:i1]
new=old.replace("  if(starK>.02){const sunFade=starK;","  if(starK>.02&&!chase){const sunFade=starK;",1)
new+=r"""  /* มุมไล่ตาม: ดาวจริง ความสว่างตามโชติมาตร เห็นมากขึ้นตามความมืดของฟ้าจริง (ดวงอาทิตย์ต่ำกว่าขอบฟ้า 3°→18°) */
  let moonScr=null,nstar=0;
  if(chase){const sAlt=sE,lim=sAlt>-.05?-2:sAlt>-.105?-1+2*(-.05-sAlt)/.055:sAlt>-.208?1+1.5*(-.105-sAlt)/.103:sAlt>-.309?2.5+2*(-.208-sAlt)/.101:4.5;
    const Ue=nrm(CH.E),EE=dot3(CH.E,CH.E),dip=Math.acos(Math.min(1,1/Math.sqrt(EE))),vis=d=>{const b=dot3(CH.E,d),disc=b*b-(EE-1);return !(disc>0&&-b-Math.sqrt(disc)>0);},
      scr=d=>{const q=mul(CH.rows,d);if(q[2]>-.02)return null;return [CX+q[0]/(-q[2])*CH.F,CY-q[1]/(-q[2])*CH.F];};
    if(lim>-1.5)for(let i=0;i<SKYST.length;i++){const st=SKYST[i];if(st[2]>lim+1)break;const d=toXYZ(st[1],st[0]-GMS);if(!vis(d))continue;const p=scr(d);if(!p||p[0]<-4||p[0]>W+4||p[1]<-4||p[1]>H+4)continue;
      const alt=Math.asin(clamp(dot3(d,Ue),-1,1))+dip,low=1-smooth(0,.4,alt),tw=REDUCED?1:1-low*.45*(.5+.5*Math.sin(T*(3.1+i%7*.37)+i*1.7))-.08*Math.sin(T*(1.3+i%5*.21)+i);
      const a=clamp((lim-st[2])/1.2,0,1)*smooth(-.03,.1,alt)*tw,r=.55+Math.max(0,2.6-st[2])*.32,c=SKYCOL[st[3]];
      if(a<.02)continue;nstar++;pushS(p[0],p[1],r,0,c,(dark?.85:.95)*a);if(st[2]<1.2)pushS(p[0],p[1],r*3.2,2,c,.12*a);}
    /* ดวงจันทร์ */
    if(vis(moonW)){const p=scr(moonW);if(p){const pS=scr(nrm(add(moonW,scl(sunW,.03))));let dx=1,dy=0;if(pS){dx=pS[0]-p[0];dy=pS[1]-p[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;}
      const alt=Math.asin(clamp(dot3(moonW,Ue),-1,1))+dip;moonScr={x:p[0],y:p[1],r:Math.max(5,CH.F*Math.tan(.26*RAD)*2),dx,dy,a:(.35+.65*nightK)*smooth(-.02,.06,alt)};}}}
"""
s=s[:i0]+new+s[i1:]
j=s.index("  flushS();\n",i0)+len("  flushS();\n")
s=s[:j]+r"""  if(moonScr&&moonScr.a>.02){const M=moonProg(),u=M.u;gl.useProgram(M.p);gl.uniform2f(u.uRes,W,H);gl.uniform2f(u.uPos,moonScr.x,moonScr.y);gl.uniform1f(u.uR,moonScr.r);
    gl.uniform2f(u.uDir,moonScr.dx,-moonScr.dy);gl.uniform1f(u.uCosI,2*MP.k-1);gl.uniform1f(u.uA,moonScr.a);gl.uniform1f(u.uDark,dark?1:0);
    gl.uniform3fv(u.uLit,dark?[.86,.88,.92]:[.97,.97,.93]);gl.uniform3fv(u.uInk,dark?[.6,.64,.72]:[.36,.4,.5]);gl.bindVertexArray(M.vao);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
"""+s[j:]

# ---- รอบร่อนลงปลายทาง ----
rep("const paperK=chase?(arrived?0:1):","const paperK=chase?1:")
rep("const psC=clamp(W*.19,60,96)*Math.pow(1/CH.k,.6),PO=(()=>{const wetH=wetN,ps=chase?psC:",
    "const psC=clamp(W*.19,60,96)*Math.pow(1/CH.k,.6),LSc=chase&&PH.k==='land'?LANDS(PH.f):1,PO=(()=>{const wetH=wetN,ps=chase?psC*LSc:")
rep("const gu=(REDUCED?.3:1)*(.25+.45*gr+.25*storm+.15*wn),tt=T;","const gu=(REDUCED?.3:1)*(.25+.45*gr+.25*storm+.15*wn)*(PH.k==='land'?1-.6*smooth(0,1,PH.f):1),tt=T;")
rep("if(chase)dy+=ps*1.05*(1-a)+wetH*ps*.25*a;","if(chase)dy+=(ps*1.05*(1-a)+wetH*ps*.25*a)*(PH.k==='land'?1-smooth(0,.6,PH.f):1);")
rep("if(!arrived&&pl.z>0){const pulse=REDUCED?1:1+.08*Math.sin(T*2.1);\n    if(chase)pushS(pl.x+PO.dx,pl.y+PO.dy+6,30*pulse*(1-.35*PO.flat),2,S.goldHalo,.32*(1-.4*PO.flat));",
    "if((!arrived||chase)&&pl.z>0){const pulse=REDUCED?1:1+.08*Math.sin(T*2.1);\n    if(chase)pushS(pl.x+PO.dx,pl.y+PO.dy+6*LSc,30*pulse*(1-.35*PO.flat)*Math.max(.25,LSc),2,S.goldHalo,.32*(1-.4*PO.flat));")
# ---- รอบร่อนลงมีมิติ ----
rep("uniform float uAng,uShadow,uElev,uRoll,uPitch,uFlat,uShOff;out vec2 vUV;","uniform float uAng,uShadow,uElev,uRoll,uPitch,uFlat,uShOff;uniform vec2 uShV;out vec2 vUV;")
rep("  p+=uPos;gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0,1);}`,","  p+=uPos+(uShadow>.5?uShV:vec2(0));gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0,1);}`,")
rep("limbF=.20+(zz<0?.12:.14)*zz,letF=.14-(zz<0?.08:.06)*zz;","limbF=.20+(zz<0?.12:.14)*zz+.08*LANDG,letF=Math.max(.03,.14-(zz<0?.08:.06)*zz-.08*LANDG);")
rep("  if(chase)chaseCam(dprog,cyc<.05?-1:dt);","  LANDG=chase&&PH.k==='land'?smooth(0,1,PH.f):0;\n  if(chase)chaseCam(dprog,cyc<.05?-1:dt);")
rep("  if((!arrived||chase)&&pl.z>0){const pulse=",
r"""  /* ร่อนลง: เงากระดาษบนพื้นอยู่ห่างและฟุ้งตอนกระดาษยังสูง ค่อย ๆ เข้ามาหาและคมขึ้นจนชนกันตอนแตะพื้น ทิศเงาตามแสงอาทิตย์ (กลางคืนตามแสงจันทร์) */
  const LG=LANDG,LGf=chase&&PH.k==='land'?PH.f:0,SHL=Math.max(smooth(.02,.12,sE),.35*mL*(1-smooth(-.02,.05,sE)))*(1-WXK*.85),
    SHV=(()=>{if(LGf<=0)return [0,0];const h=1-LG,lc=sE>.02?sunC:mul(CH.rows,moonW),ll=Math.hypot(lc[0],lc[1])||1,ls=Math.sqrt(Math.max(0,1-sE*sE)),ce=sE>.02?Math.min(2.5,ls/Math.max(sE,.08)):1.2,hk=Math.min(1,ll/.3);
      return [-lc[0]/ll*psC*.6*ce*h*hk,lc[1]/ll*psC*.6*ce*h*hk+psC*1.3*h];})();
  if(LGf>0&&pl.z>0&&SHL>.02){const h=1-LG,a=SHL*smooth(0,.15,LGf)*(1-smooth(.75,1,LG));pushS(pl.x+PO.dx+SHV[0],pl.y+PO.dy+SHV[1],PO.ps*(.55+1.6*h),2,[.05,.06,.09],(.10+.12*LG)*a);}
  if((!arrived||chase)&&pl.z>0){const pulse=""")
rep("gl.uniform1f(q.uElev,chase?.6:Math.PI/2);","gl.uniform1f(q.uElev,chase?.6+.5*LG:Math.PI/2);")
rep("gl.uniform1f(q.uShA,PO.shA*(overSea?.65:1));",
    "{const e=smooth(0,.12,LGf);gl.uniform2f(q.uShV,SHV[0]*e,SHV[1]*e);gl.uniform1f(q.uShA,PO.shA*(overSea?.65:1)*(LGf>0?(1-e*(1-smooth(.5,.95,LG)))*(.3+.7*SHL):1));}")
# ---- วัดบน iPhone: ?prof=1 โชว์เวลาแต่ละส่วนบนจอ · ?clouds=0 ปิดเมฆบนฟ้าเพื่อวัดต้นทุน (21 ธ.ค. 2569) ----
rep("const fpsEl=QS.get('fps')==='1'?","const fpsEl=(QS.get('fps')==='1'||QS.get('prof')==='1')?")
rep("const avg=PERF.acc/PERF.n;PERF.acc=0;PERF.n=0;PERF.lastAvg=avg;if(fpsEl)fpsEl.textContent=Math.round(1/avg)+' fps · ละเอียด '+RS.toFixed(2)+'x · จำนวน '+Math.round(QL*100)+'%';",
    "const avg=PERF.acc/PERF.n,frames=PERF.n;PERF.acc=0;PERF.n=0;PERF.lastAvg=avg;if(fpsEl)fpsEl.textContent=Math.round(1/avg)+' fps · ละเอียด '+RS.toFixed(2)+'x · จำนวน '+Math.round(QL*100)+'%';"
    "if(fpsEl&&PROF){fpsEl.style.whiteSpace='pre';fpsEl.style.color='#ccc';fpsEl.style.background='rgba(0,0,0,.55)';fpsEl.style.padding='4px 6px';"
    "fpsEl.textContent+='\\nms/เฟรม (มี gl.finish คั่น จึงช้ากว่าปกติ)\\n'+Object.entries(PT).map(([k,v])=>k.padEnd(11)+(v/frames).toFixed(2)).join('\\n');for(const k in PT)PT[k]=0;}")
rep("const PROF=QS.get('prof')==='1',PT={};",
    "const PROF=QS.get('prof')==='1',PT={};/* ?clouds=0: skip only the sky cloud draw (rain still uses the cloud list) to measure what clouds cost */const NOCLD=QS.get('clouds')==='0';")
rep("n++;}\n    gl.useProgram(CLD.p);const c=CLD.u;","n++;}\n    if(NOCLD)return list;\n    gl.useProgram(CLD.p);const c=CLD.u;")
# ---- เมฆ: เส้นโค้งในตัวเมฆมีแค่ในแถบราว 1 px รอบขอบก้อน คิดมุมกับ hash เฉพาะในแถบ (ภาพเหมือนเดิมทุก pixel, iPhone เร็วขึ้น ~15%) ----
rep("      vec2 lo=(u-B.xy)/B.z;float ar=(1.-smoothstep(.3,1.,abs((length(u-B.xy)-B.z)*vR)))*step(ds,0.)*smoothstep(-.1,.4,lo.y);\n      inner=max(inner,ar*step(.22,hs(floor(atan(lo.y,lo.x)*3.)+vS+fi)));}}",
    "      /* เส้นมีแค่ในแถบราว 1 พิกเซลรอบขอบก้อน: นอกแถบไม่ต้องคิดมุมกับ hash (เครื่องช้าเพราะส่วนนี้) */\n      float rg=1.-smoothstep(.3,1.,abs((length(u-B.xy)-B.z)*vR));\n      if(rg>0.){vec2 lo=(u-B.xy)/B.z;float ar=rg*step(ds,0.)*smoothstep(-.1,.4,lo.y);\n      inner=max(inner,ar*step(.22,hs(floor(atan(lo.y,lo.x)*3.)+vS+fi)));}}}")
rep("inner=max(inner,(1.-smoothstep(.3,1.,abs((length(u-B.xy)-B.z)*vR)))*smoothstep(.05,.5,lo.y)*step(.45,hs(floor(atan(lo.y,lo.x)*2.5)+vS*1.3+float(i))));}",
    "float rg=1.-smoothstep(.3,1.,abs((length(u-B.xy)-B.z)*vR));if(rg>0.)inner=max(inner,rg*smoothstep(.05,.5,lo.y)*step(.45,hs(floor(atan(lo.y,lo.x)*2.5)+vS*1.3+float(i))));}")
rep("vec2 lo=(u-c)/r;inner=max(inner,(1.-smoothstep(.3,1.,abs(di*vR)))*smoothstep(-.15,.35,lo.y)*step(.3,hs(floor(atan(lo.y,lo.x)*3.)+vS+fj+fm)));}}",
    "float rg=1.-smoothstep(.3,1.,abs(di*vR));if(rg>0.){vec2 lo=(u-c)/r;inner=max(inner,rg*smoothstep(-.15,.35,lo.y)*step(.3,hs(floor(atan(lo.y,lo.x)*3.)+vS+fj+fm)));}}}")
# ---- ทดลอง (CLOUD_CACHE=1 OUT=clouds-cache.html): วาดเมฆแต่ละก้อนเก็บเป็นภาพ แล้ววางภาพนั้นทุกเฟรม ----
#      วาดใหม่เมื่อขนาดบนจอเปลี่ยนเกิน 12% แสง/สีเปลี่ยน หรือความละเอียดจอเปลี่ยน (ไม่เกิน 3 ก้อนต่อเฟรม ก้อนใหม่วาดทันที)
#      เมฆที่ฟ้าแลบอยู่ และเมฆตอนบินผ่าน (gate) ยังวาดสด · ?cache=0 = วาดสดทุกก้อนแบบ index.html ไว้เทียบ
if os.environ.get('CLOUD_CACHE'):
    rep("  a*=vA;col*=vA;o=vec4(col,a);}`);",
        "  a*=vA;col*=vA;o=vec4(col,a);}`);\n"
        "/* ทดลอง: ภาพเมฆที่วาดเก็บไว้ ใช้ vertex shader ตัวเดียวกับเมฆสด ตำแหน่ง ขนาด และความจางจึงตรงกัน */\n"
        "const CACHE=new URLSearchParams(location.search).get('cache')!=='0',CC=new Map(),CCS={frame:0,made:0},CIN=[],ONE=new Float32Array(11);\n"
        "const CLDB=prog(gl.getShaderSource(gl.getAttachedShaders(CLD.p).find(x=>gl.getShaderParameter(x,gl.SHADER_TYPE)===gl.VERTEX_SHADER)),`#version 300 es\n"
        "precision highp float;in vec2 vU;in float vR,vS,vA,vSh;flat in vec4 vT;uniform sampler2D uTex;out vec4 o;\n"
        "void main(){vec2 t=vU/vec2(vT.y*1.18+.2,vT.z*1.3+.2)*.5+.5;o=texture(uTex,vec2(t.x,1.-t.y))*vA;}`);")
    rep("const cld=instVAO(sprQ,[[1,3,0],[2,4,12],[3,4,28]],44),","const cld=instVAO(sprQ,[[1,3,0],[2,4,12],[3,4,28]],44),cld1=instVAO(sprQ,[[1,3,0],[2,4,12],[3,4,28]],44),")
    rep("1:0;}n++;}","1:0;}CIN[n]=c;n++;}")
    rep("for(const k in PT)PT[k]=0;}","for(const k in PT)PT[k]=0;fpsEl.textContent+='\\ncache '+(CACHE?CC.size+' ก้อน · วาดใหม่ '+CCS.made+'/วิ':'ปิด');CCS.made=0;}")
    rep("gl.bufferData(gl.ARRAY_BUFFER,cldData.subarray(0,n*11),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);\n    return list;};",
        """gl.bufferData(gl.ARRAY_BUFFER,cldData.subarray(0,n*11),gl.DYNAMIC_DRAW);
    if(!CACHE||window.__nocache||!chase){gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);return list;}
    CCS.frame++;
    const look=[CINK,CFILL,CFILLDK,LD,PL.sun,PL.sh,[gold*glim,backL*glim,nk2,dark?1:0,Math.exp(-Math.pow((elD-.5)/3.2,2))*.75*glim]].flat().map(v=>v.toFixed(2)).join(',');
    const todo=[],seq=[];
    for(let j=0;j<n;j++){const o=j*11,cc=CIN[j];
      if(cldData[o+10]%1>1e-3){seq.push([j,null]);continue;}
      const q=mul(CH.rows,sub([cldData[o],cldData[o+1],cldData[o+2]],CH.E)),d=-q[2];if(d<.001)continue;
      const rp=cldData[o+3]*CH.F/d,e=CC.get(cc);
      if(!e||e.look!==look||e.dpr!==DPR||rp/e.rp>1.12||e.rp/rp>1.12)todo.push({o,cc,rp,miss:!e,err:e?Math.abs(Math.log(rp/e.rp))+(e.look!==look||e.dpr!==DPR?.05:0):9});
      seq.push([j,cc]);}
    const at=gl.getParameter(gl.ACTIVE_TEXTURE);gl.activeTexture(gl.TEXTURE7);
    if(todo.length){todo.sort((a,b)=>b.err-a.err);let k=0;const vp=gl.getParameter(gl.VIEWPORT),cc0=gl.getParameter(gl.COLOR_CLEAR_VALUE);
      gl.uniform1f(c.uScr,1);gl.bindVertexArray(cld1.vao);gl.bindBuffer(gl.ARRAY_BUFFER,cld1.buf);gl.clearColor(0,0,0,0);
      for(const t of todo){if(!t.miss&&k>=3)continue;k++;const o=t.o,ax=cldData[o+8],ay=cldData[o+9],bw=2*(ax*1.18+.2)*t.rp,bh=2*(ay*1.3+.2)*t.rp;
        const sc=Math.min(DPR,2048/bw,2048/bh),tw=Math.max(1,Math.ceil(bw*sc)),th=Math.max(1,Math.ceil(bh*sc));
        let e=CC.get(t.cc);if(!e){e={tex:gl.createTexture(),fb:gl.createFramebuffer(),w:0,h:0};CC.set(t.cc,e);}
        gl.bindFramebuffer(gl.FRAMEBUFFER,e.fb);
        if(e.w!==tw||e.h!==th){gl.bindTexture(gl.TEXTURE_2D,e.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,tw,th,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,e.tex,0);e.w=tw;e.h=th;}
        gl.viewport(0,0,tw,th);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(c.uRes,bw,bh);
        ONE.set([bw/2,bh/2,0,t.rp,cldData[o+4],1,cldData[o+6],cldData[o+7],ax,ay,Math.floor(cldData[o+10])]);
        gl.bufferData(gl.ARRAY_BUFFER,ONE,gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1);
        e.rp=t.rp;e.look=look;e.dpr=DPR;CCS.made++;}
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(vp[0],vp[1],vp[2],vp[3]);gl.clearColor(cc0[0],cc0[1],cc0[2],cc0[3]);gl.uniform1f(c.uScr,0);gl.uniform2f(c.uRes,W,H);}
    const B=CLDB,bu=B.u;gl.useProgram(B.p);gl.uniform2f(bu.uRes,W,H);gl.uniform3f(bu.uC,CX,CY,R);gl.uniformMatrix3fv(bu.uM,false,CH.gl);gl.uniform1f(bu.uPersp,1);
    gl.uniform1f(bu.uF,CH.F);gl.uniform1f(bu.uHor,CH.hor);gl.uniform3fv(bu.uE,CH.E);gl.uniform2f(bu.uLetPx,arrived||pl.z<0?-9999:pl.x,arrived||pl.z<0?-9999:pl.y);
    gl.uniform1f(bu.uLetD,Math.hypot(...sub(lw,CH.E)));gl.uniform1f(bu.uScr,0);gl.uniform1i(bu.uTex,7);
    gl.bindVertexArray(cld.vao);gl.bindBuffer(gl.ARRAY_BUFFER,cld.buf);let prg=B.p;
    for(const [j,cc] of seq){const off=j*44;gl.vertexAttribPointer(1,3,gl.FLOAT,false,44,off);gl.vertexAttribPointer(2,4,gl.FLOAT,false,44,off+12);gl.vertexAttribPointer(3,4,gl.FLOAT,false,44,off+28);
      if(cc){const e=CC.get(cc);e.used=CCS.frame;if(prg!==B.p){gl.useProgram(B.p);prg=B.p;}gl.bindTexture(gl.TEXTURE_2D,e.tex);}
      else if(prg!==CLD.p){gl.useProgram(CLD.p);prg=CLD.p;}
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1);}
    gl.vertexAttribPointer(1,3,gl.FLOAT,false,44,0);gl.vertexAttribPointer(2,4,gl.FLOAT,false,44,12);gl.vertexAttribPointer(3,4,gl.FLOAT,false,44,28);gl.activeTexture(at);
    if(CCS.frame%120===0)for(const [k,e] of CC)if(CCS.frame-(e.used||0)>240){gl.deleteTexture(e.tex);gl.deleteFramebuffer(e.fb);CC.delete(k);}
    return list;};""")
# ---- ทดลอง (CLOUD_BAKE=1 OUT=clouds-bake.html): เก็บรูปทรงเมฆไว้เป็นภาพ แต่คิดแสงสดทุกเฟรม ----
#      ส่วนแพงของ shader (หาก้อนย่อย + เส้นขอบใน) ไม่ขึ้นกับแสง จึงวาดเก็บครั้งเดียวต่อก้อน เป็นค่า 5 ตัวต่อพิกเซล
#      (ระยะถึงขอบเมฆ ระยะถึงขอบก้อนย่อย เส้นขอบใน ตำแหน่งในก้อนย่อย x,y) แล้วส่วนแสง/แรเงา/สีคิดสดจากค่าเหล่านั้น
#      แสงเปลี่ยนไม่ต้องวาดใหม่ · วาดใหม่เมื่อขนาดบนจอเปลี่ยนเกิน 1.4 เท่า (ไม่เกิน 2 ก้อนต่อเฟรม ก้อนใหม่วาดทันที)
#      ระหว่างซูม (CH.k เปลี่ยนใน 0.3 วิ) ยืดภาพเดิมได้ถึง 3 เท่า วาดใหม่หลังหยุดซูม
#      เมฆเส้นสูง (แบบ 3) วาดสดเพราะถูกอยู่แล้ว · ตัดช่วงบินทะลุเมฆออก (?pass=1 เปิดคืน) · ?bake=0 = วาดสดแบบเดิมไว้เทียบ
#      ใช้เป็นค่าตั้งต้นของ index.html แล้ว (วัดบน iPhone: นิ่ง/หมุน/ฝนหนัก/ซูม 50-60 fps) · CLOUD_BAKE=0 = build แบบเดิม
if os.environ.get('CLOUD_BAKE','1')!='0' and not os.environ.get('CLOUD_CACHE'):
    rep("PASS=PASS.map(c=>({i:c.i,pc:(c.i+.5)/NSEG,pre:LEGS[c.i].pre})).sort((a,b)=>a.pc-b.pc);",
        "PASS=PASS.map(c=>({i:c.i,pc:(c.i+.5)/NSEG,pre:LEGS[c.i].pre})).sort((a,b)=>a.pc-b.pc);if(new URLSearchParams(location.search).get('pass')!=='1')PASS=[];")
    rep("  a*=vA;col*=vA;o=vec4(col,a);}`);",
        "  a*=vA;col*=vA;o=vec4(col,a);}`);\n" + r"""/* ทดลอง: แยกรูปทรงกับแสง ทั้งสองตัวสร้างจาก shader เมฆตัวเดิม (ตัดครึ่ง) ไม่มีสำเนาโค้ดเมฆซ้ำ */
const BAKE=new URLSearchParams(location.search).get('bake')!=='0',GB=new Map(),GBS={frame:0,made:0},CIN=[],ONE=new Float32Array(11);
const CSH=t=>gl.getShaderSource(gl.getAttachedShaders(CLD.p).find(x=>gl.getShaderParameter(x,gl.SHADER_TYPE)===t));
const CVS=CSH(gl.VERTEX_SHADER),CFS=CSH(gl.FRAGMENT_SHADER),iM=CFS.indexOf('void main(){'),iF=CFS.indexOf('float fp=f*vR;if(fp>2.5)discard;'),CHEAD=CFS.slice(0,iM);
if(iM<0||iF<0||!CHEAD.includes('out vec4 o;')||!CFS.includes('vec2 lo=(u-lc)/lr,L=uLD;'))throw new Error('cloud shader split points moved');
/* วาดเก็บ: ค่าเป็นพิกเซลตอนวาดเก็บ บีบลง 0..1 (ระยะขอบเมฆ -16..4 · ระยะขอบก้อนย่อยด้านใน -4..20 · ตำแหน่งในก้อนย่อย -2..2) */
const CBK=prog(CVS,CHEAD.replace('out vec4 o;','layout(location=0) out vec4 o;layout(location=1) out vec4 o1;')+CFS.slice(iM,iF)+
  'vec2 lo=(u-lc)/lr;o=vec4(clamp((f*vR+16.)/20.,0.,1.),clamp((4.-dm*vR)/24.,0.,1.),inner,1.);o1=vec4(clamp(lo*.25+.5,0.,1.),0.,1.);}');
/* แสงสด: อ่านค่ากลับ ปรับตามขนาดบนจอตอนนี้ (uR0 = ขนาดตอนวาดเก็บ) แล้วใช้ส่วนแสงของ shader เดิมทั้งก้อน */
const CLT=prog(CVS,CHEAD.replace('out vec4 o;','out vec4 o;uniform sampler2D uG0,uG1;uniform float uR0;')+
  'void main(){int gv=int(vT.w+.5);float ax=vT.y,ay=vT.z;vec2 u=vec2(vU.x,-vU.y);'+
  'vec2 t=vU/vec2(ax*1.18+.2,ay*1.3+.2)*.5+.5;t.y=1.-t.y;vec4 g0=texture(uG0,t),g1=texture(uG1,t);'+
  'float yb=-ay*.42,f=(g0.x*20.-16.)/uR0,dm=(4.-g0.y*24.)/uR0,inner=g0.z;vec2 LO=(g1.xy-.5)*4.;'+
  CFS.slice(iF).replace('vec2 lo=(u-lc)/lr,L=uLD;','vec2 lo=LO,L=uLD;'));""")
    rep("const cld=instVAO(sprQ,[[1,3,0],[2,4,12],[3,4,28]],44),","const cld=instVAO(sprQ,[[1,3,0],[2,4,12],[3,4,28]],44),cld1=instVAO(sprQ,[[1,3,0],[2,4,12],[3,4,28]],44),")
    rep("1:0;}n++;}","1:0;}CIN[n]=c;n++;}")
    rep("for(const k in PT)PT[k]=0;}","for(const k in PT)PT[k]=0;fpsEl.textContent+='\\nbake '+(BAKE?GB.size+' ก้อน · วาดเก็บใหม่ '+GBS.made+'/วิ':'ปิด');GBS.made=0;}")
    rep("gl.useProgram(CLD.p);const c=CLD.u;gl.uniform2f(c.uRes,W,H);gl.uniform3f(c.uC,CX,CY,R);",
        "const cldU=P=>{gl.useProgram(P.p);const c=P.u;gl.uniform2f(c.uRes,W,H);gl.uniform3f(c.uC,CX,CY,R);")
    rep("gl.uniform3fv(c.uFlC,dark?[.8,.78,1]:[.93,.91,1]);","gl.uniform3fv(c.uFlC,dark?[.8,.78,1]:[.93,.91,1]);};cldU(CLD);const c=CLD.u;")
    rep("gl.bufferData(gl.ARRAY_BUFFER,cldData.subarray(0,n*11),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);\n    return list;};",
        r"""gl.bufferData(gl.ARRAY_BUFFER,cldData.subarray(0,n*11),gl.DYNAMIC_DRAW);
    if(!BAKE||window.__nobake||!chase){gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);return list;}
    GBS.frame++;const todo=[],seq=[];
    /* กำลังซูม: ทุกก้อนเปลี่ยนขนาดพร้อมกัน ใช้ภาพเดิมยืดไปก่อน (ยืดได้ถึง 3 เท่า) แล้วค่อยวาดเก็บใหม่เมื่อหยุดซูม 0.3 วินาที */
    const now=performance.now();if(GBS.zk!==CH.k){GBS.zk=CH.k;GBS.zt=now;}const zoomNow=now-(GBS.zt||0)<300;
    for(let j=0;j<n;j++){const o=j*11,cc=CIN[j];
      if(cldData[o+7]===3){seq.push([j,null]);continue;}
      const q=mul(CH.rows,sub([cldData[o],cldData[o+1],cldData[o+2]],CH.E)),d=-q[2];if(d<.001)continue;
      const rp=cldData[o+3]*CH.F/d,e=GB.get(cc),rr=e?Math.max(rp/e.rp,e.rp/rp):9;
      if(!e||e.dpr!==DPR||rr>(zoomNow?3:1.4))todo.push({o,cc,rp,miss:!e,err:e?Math.abs(Math.log(rp/e.rp)):9});
      seq.push([j,cc]);}
    const at=gl.getParameter(gl.ACTIVE_TEXTURE);
    if(todo.length){todo.sort((a,b)=>b.err-a.err);let k=0;const vp=gl.getParameter(gl.VIEWPORT),cc0=gl.getParameter(gl.COLOR_CLEAR_VALUE),bl=gl.isEnabled(gl.BLEND);
      gl.disable(gl.BLEND);cldU(CBK);gl.uniform1f(CBK.u.uScr,1);gl.bindVertexArray(cld1.vao);gl.bindBuffer(gl.ARRAY_BUFFER,cld1.buf);gl.clearColor(1,0,0,0);gl.activeTexture(gl.TEXTURE7);
      for(const t of todo){if(!t.miss&&k>=2)continue;k++;const o=t.o,ax=cldData[o+8],ay=cldData[o+9],bw=2*(ax*1.18+.2)*t.rp,bh=2*(ay*1.3+.2)*t.rp;
        const sc=Math.min(DPR,2048/bw,2048/bh),tw=Math.max(1,Math.ceil(bw*sc)),th=Math.max(1,Math.ceil(bh*sc));
        let e=GB.get(t.cc);if(!e){e={t0:gl.createTexture(),t1:gl.createTexture(),fb:gl.createFramebuffer(),w:0,h:0};GB.set(t.cc,e);}
        gl.bindFramebuffer(gl.FRAMEBUFFER,e.fb);
        if(e.w!==tw||e.h!==th){for(const [tx,ap] of [[e.t0,gl.COLOR_ATTACHMENT0],[e.t1,gl.COLOR_ATTACHMENT1]]){gl.bindTexture(gl.TEXTURE_2D,tx);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,tw,th,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
            gl.framebufferTexture2D(gl.FRAMEBUFFER,ap,gl.TEXTURE_2D,tx,0);}
          gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);e.w=tw;e.h=th;}
        gl.viewport(0,0,tw,th);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(CBK.u.uRes,bw,bh);
        ONE.set([bw/2,bh/2,0,t.rp,cldData[o+4],1,cldData[o+6],cldData[o+7],ax,ay,Math.floor(cldData[o+10])]);
        gl.bufferData(gl.ARRAY_BUFFER,ONE,gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1);
        e.rp=t.rp;e.dpr=DPR;GBS.made++;}
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(vp[0],vp[1],vp[2],vp[3]);gl.clearColor(cc0[0],cc0[1],cc0[2],cc0[3]);if(bl)gl.enable(gl.BLEND);}
    cldU(CLT);const L=CLT.u;gl.uniform1i(L.uG0,6);gl.uniform1i(L.uG1,7);gl.uniform1f(L.uScr,0);
    gl.bindVertexArray(cld.vao);gl.bindBuffer(gl.ARRAY_BUFFER,cld.buf);let prg=CLT.p;
    for(const [j,cc] of seq){const off=j*44;gl.vertexAttribPointer(1,3,gl.FLOAT,false,44,off);gl.vertexAttribPointer(2,4,gl.FLOAT,false,44,off+12);gl.vertexAttribPointer(3,4,gl.FLOAT,false,44,off+28);
      if(cc){const e=GB.get(cc);e.used=GBS.frame;if(prg!==CLT.p){gl.useProgram(CLT.p);prg=CLT.p;}gl.uniform1f(L.uR0,Math.max(e.rp,1));
        gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,e.t0);gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,e.t1);}
      else if(prg!==CLD.p){gl.useProgram(CLD.p);prg=CLD.p;}
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1);}
    gl.vertexAttribPointer(1,3,gl.FLOAT,false,44,0);gl.vertexAttribPointer(2,4,gl.FLOAT,false,44,12);gl.vertexAttribPointer(3,4,gl.FLOAT,false,44,28);gl.activeTexture(at);
    if(GBS.frame%120===0)for(const [k,e] of GB)if(GBS.frame-(e.used||0)>240){gl.deleteTexture(e.t0);gl.deleteTexture(e.t1);gl.deleteFramebuffer(e.fb);GB.delete(k);}
    return list;};""")
# ทั่ง (gv 2) ทรงสามเหลี่ยมกลับหัวที่คุณกอล์ฟอนุมัติ 21 ธ.ค.: ฐานแคบ เสาขยายขึ้น แผ่นบนใหญ่ตัดแบน (base.html ต้องตรงกับ globe จึงแก้ตรงนี้)
rep('ty==4?(gv==1?.34:gv==2?.33:','ty==4?(gv==1?.34:gv==2?.24:')
rep('float sx=min(1.,ax*1.72/','float sx=min(1.,ax*(gv==2?.7:1.72)/')
rep('else if(gv==2){CO[0].w=.8;}','else if(gv==2){CO[0].z=0.;}')
rep('if(gv==2){/* ทั่ง: แผ่นแบนกว้างบนยอด ยื่นไปข้างหนึ่งตามลม ใต้ทั่งเรียบ ขอบบนเป็นลอนเตี้ย */\n      for(int k=0;k<7;k++){float fk=float(k),hk=hs(vS*4.4+fk*3.1),x=CO[0].x+sd*ax*(-.36+.2*fk),r=ay*(.23-.014*fk)*(.85+.3*hk);\n        vec2 c=vec2(x,yb+ay*(1.16+.05*hk-.025*fk)),w=(u-c)/vec2(1.,.5);float di=(length(w)-r)*.5;f=smin(f,di,.06*ay);if(di<dm){dm=di;lc=c;lr=r*.6;}\n        inner=max(inner,(1.-smoothstep(.3,1.,abs(di*vR)))*step(.5,hk)*smoothstep(0.,.2,(u.y-c.y)/r));}}','if(gv==2){float xa=CO[0].x,yt=yb+ay*1.52;\n      for(int j=0;j<4;j++){float fj=float(j),h=hs(vS*5.7+fj*2.3);\n        vec2 c=vec2(xa+sd*ax*.06*fj+ax*.04*sin(fj*1.7+vS),yb+ay*(.14+.2*fj));float r=ay*(.14+.08*fj)*(.9+.2*h);\n        float di=length(u-c)-r;f=smin(f,di,.08*ay);if(di<dm){dm=di;lc=c;lr=r;}\n        float rg=1.-smoothstep(.3,1.,abs(di*vR));if(rg>0.){vec2 lo=(u-c)/r;inner=max(inner,rg*smoothstep(-.15,.35,lo.y)*step(.3,hs(floor(atan(lo.y,lo.x)*3.)+vS+fj)));}}\n      float fa=1e3;\n      for(int k=0;k<9;k++){float fk=float(k),hk=hs(vS*4.4+fk*3.1),s=fk/8.*2.-1.,\n        x=xa+sd*ax*(s<0.?.8*s:1.02*s),r=ay*(.46-.34*abs(s))*(.9+.2*hk);\n        vec2 c=vec2(x,yt-r*.78);float di=length((u-c)/vec2(1.4,1.))-r;fa=smin(fa,di,.07*ay);if(di<dm){dm=di;lc=c;lr=r;}\n        inner=max(inner,(1.-smoothstep(.3,1.,abs(di*vR)))*step(.4,hk)*(1.-smoothstep(-.45,-.15,(u.y-c.y)/r)));}\n      fa=max(fa,u.y-yt-.008*ay*sin(u.x*6.+vS));f=smin(f,fa,.06*ay);}')
out=os.environ.get('OUT',os.path.join(D,'index.html'))
open(out,'w',encoding='utf-8').write(s);print(out,len(s))
