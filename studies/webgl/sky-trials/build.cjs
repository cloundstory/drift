'use strict';
// One self-contained page of the app (?gl=1) that plays the three weather trials (tools/sky-trials.js, drawn by tools/gl-chase.js) in the letter-follow view.
// The app's own files are not touched. Made-up letters only, nothing read from or written to the phone.
// node studies/webgl/sky-trials/build.cjs  ->  phone/index.html (git ignores it)
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../../..'),read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
let html=read('index.html');
const swap=(s,a,b)=>{if(s.split(a).length!==2)throw Error((s.split(a).length-1)+' matches: '+a.slice(0,90));return s.replace(a,()=>b);};
const H=(a,b)=>{html=swap(html,a,b);};

/* ---------- app hooks ---------- */
html=html.replaceAll('DriftGLGlobe.wantsGL(location.search)',"DriftGLGlobe.wantsGL('?gl=1')");
H("if(!DRIFT_IS_STUDY && 'serviceWorker' in navigator",'if(false');
html=html.replace(/<title>[^<]*<\/title>/,'');
H('<meta charset="utf-8">',`<meta charset="utf-8">
<title>drift ลองอุปสรรคบนฟ้า</title>
<meta name="claude:search" content="Private test page for the drift letter app. It plays three weather trials a paper letter can meet: soaked by rain and dried by the sun, circling above fog, and lifted inside a thundercloud. Buttons switch the trial, the light and the old or new drawing.">`);
// The lost letter: the app plays the new scene; the switch on this page brings the old one back to compare.
H("if(!(GL_VIEW&&sceneLost(dt))) xTick(dt);","if(!(window.LOSTNEW&&sceneLost(dt))){ sceneHide(); xTick(dt); }");
const at=html.lastIndexOf('</body>');if(at<0)throw Error('no </body>');
html=html.slice(0,at)+`<style>
#tryp{position:fixed;left:10px;right:10px;top:calc(env(safe-area-inset-top,0px) + 84px);z-index:9999;font:14px/1.35 system-ui,sans-serif;color:#eceae4;pointer-events:none}
body:has(#read.on) #tryp{top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 14px)}
#tryp>*{pointer-events:auto}#tryp button{min-height:44px;padding:0 10px;border:1px solid #59606e;border-radius:10px;background:#2b2f38;color:#eceae4;font:inherit}
#tryp button[aria-pressed=true]{background:#e9e4d8;color:#2b2f38}#tryp button:focus-visible,#tryp input:focus-visible{outline:2px solid #e8b96a}
#tryb{display:grid;gap:6px;margin-top:6px;padding:8px;border-radius:12px;background:#2b2f38ee;width:fit-content;max-width:100%;box-sizing:border-box}#tryb[hidden],#tryb div[hidden]{display:none}#tryb div{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
#tryb p{margin:0 4px}#tryb input{flex:1;min-width:150px;height:44px;accent-color:#e8b96a}
</style>
<div id="tryp"><button id="tryo" aria-expanded="false">ทดสอบ</button><div id="tryb" hidden></div></div>
<script>
{ // hour by hour, made up: [rain mm, WMO code, wind]
  const SKY={ wet:{t0:'2026-12-21T07:30:00+07:00',hrs:[[0,2,10],[7,81,13],[14,82,16],[8,81,12],[0,2,12],[0,1,13],[0,1,12],[0,1,11],[0,1,9],[0,1,8],[0,1,8],[0,1,7]],n:8,f:{la:13.69,lo:101.07,n:'ฉะเชิงเทรา',p:''},t:{la:16.43,lo:102.83,n:'ขอนแก่น',p:''}},
    fog:{t0:'2026-12-21T04:30:00+07:00',hrs:[[0,1,8],[0,2,7],[0,3,5],[0,45,3]],hold:2.2,n:4,f:{la:16.43,lo:102.83,n:'ขอนแก่น',p:''},t:{la:18.79,lo:98.98,n:'เชียงใหม่',p:''}},
    lift:{t0:'2026-12-21T11:00:00+07:00',hrs:[[0,3,14],[5,95,22],[12,95,26],[12,99,28],[4,95,20],[0,3,12]],n:6,f:{la:3.14,lo:101.69,n:'กัวลาลัมเปอร์',p:''},t:{la:1.35,lo:103.82,n:'สิงคโปร์',p:''}} };
  const S={what:'wet',how:'now',light:'day',mode:'new'},ROW={what:{wet:'เปียก–แห้ง',fog:'หมอก',lift:'เมฆดูด'},how:{now:'ส่งเลย',wait:'รอฝนผ่าน 4 ชม.',coat:'เคลือบ'},light:{day:'ธีมสว่าง',dark:'ธีมมืด'},mode:{old:'เดิม',new:'ใหม่'}};
  const SEC=48,$=i=>document.getElementById(i),R=x=>Math.round(x*100)/100;let L=null,play=true,h=0,last=0;
  const make=()=>{ const K=SKY[S.what],wait=S.what==='wet'&&S.how==='wait'?4:0,coat=S.what==='wet'&&S.how==='coat'?1:0,s=Date.parse(K.t0)+wait*3600000;
    let lg=[];for(let i=0;i<K.n;i++){const [mm,wc,wind]=K.hrs[i+wait];for(let k=0;k<2;k++)lg.push([R(.5*(1+.12*coat)),0,wind,210,mm,wc>=95?5:mm>2.5?3:0,0,Math.round(wind*1.6),wc]);}
    if(K.hold) lg[lg.length-1][1]=K.hold;
    const l={id:'try-'+S.what,dir:'out',s,ct:coat,lo:-1,bd:'',f:K.f,t:K.t,lg}; const sum=a=>R(a.reduce((n,x)=>n+x[0]+x[1],0)); l.th=sum(lg);
    if(S.mode==='new'){ l.sk=SKY_RULES; l.lg=DriftSkyTrials.slowed(l,t=>{const q=sunAt(s+t*3600000),p=posAt(l,t/l.th),v=toXYZ(p.lat,p.lng);return v.x*q.x+v.y*q.y+v.z*q.z;}); l.th=sum(l.lg); }
    return l; };
  const go=()=>{ L=make(); h=0; Date.now=()=>L.s; store.put=()=>{}; store.letters=()=>[L]; schemePref=()=>S.light;
    resetHero(); try{closeSheet(false);}catch(e){} document.querySelectorAll('.sheet.on').forEach(e=>e.classList.remove('on')); if(VIEW_CHASE)chaseOff();
    syncScheme(); pickLetter(L); PREVIEW={id:L.id,h:0,play:false}; $('tryh').hidden=S.what!=='wet';
    const m=Math.round(L.th*60),w=S.what==='wet'&&S.how==='wait'?240:0,hm=x=>Math.floor(x/60)+':'+String(x%60).padStart(2,'0')+' ชม.'; $('tryt').textContent='บิน '+hm(m)+(w?' + รอ 4:00 = '+hm(m+w):'');
    const on=()=>{ try{ if(!VIEW_CHASE&&chaseMount())chaseOn(); }catch(e){} if(!VIEW_CHASE)setTimeout(on,120); }; setTimeout(on,150); };
  const box=$('tryb');
  for(const [k,o] of Object.entries(ROW)){ const d=document.createElement('div'); if(k==='how')d.id='tryh'; for(const [v,t] of Object.entries(o)){ const b=document.createElement('button'); b.textContent=t; b.setAttribute('aria-pressed',S[k]===v);
    b.onclick=()=>{ const keep=k==='mode'||k==='light'?h/L.th:0; S[k]=v; for(const x of d.children)x.setAttribute('aria-pressed',x===b); go(); h=keep*L.th; }; d.append(b); } box.append(d); }
  let mark='rain',seen=0,lastLong=null; const TR=tracesOf,MARK={rain:{wet:.6},down:{wet:.95},storm:{storm:2},gust:{gust:4},ice:{ice:3},snow:{snow:4,wet:.12},old:{days:7},all:{wet:.6,storm:2,gust:3,ice:2}};
  tracesOf=(l,u)=>String(l.id).startsWith('read-')?{...TR(l,u),wet:0,storm:0,gust:0,ice:0,snow:0,days:.5,...MARK[mark]}:TR(l,u);
  /* the receiving side: the letter lands, a tap picks it up, the reading page opens */
  const recv=long=>{ const one='วันนี้ฝนตกทั้งวัน แต่ร้านกาแฟหน้าปากซอยยังเปิดอยู่ คิดถึงนะ',more='\\n\\nเมื่อเช้าเดินผ่านต้นจามจุรีหน้าโรงเรียนเก่า ใบร่วงเต็มทางเหมือนวันที่เรานั่งรอรถด้วยกัน ลมพัดแรงจนต้องจับหมวกไว้ แล้วก็นึกถึงตอนที่เธอหัวเราะ';
    const l=make(); L=null; PREVIEW=null; resetHero(); if(VIEW_CHASE)chaseOff(); try{closeSheet(false);}catch(e){} box.hidden=true; $('tryo').setAttribute('aria-expanded',false);
    lastLong=long; Object.assign(l,{id:'read-'+(seen++),dir:'in',pk:0,gs:1,read:false,bd:long?(one+more.repeat(9)).slice(0,1100):one,f:{la:13.69,lo:101.07,n:'เมย์',p:'ฉะเชิงเทรา'},t:{...l.t,n:'กอล์ฟ',p:l.t.n}});
    Date.now=()=>l.s+(l.th+1)*3600000; store.put=()=>{}; store.letters=()=>[l]; syncScheme(); openRead(l); };
  const pick=(o,cur,set)=>{ const d=document.createElement('div'); for(const [v,t] of Object.entries(o)){ const b=document.createElement('button'); b.textContent=t; b.setAttribute('aria-pressed',cur===v); b.onclick=()=>{ set(v); for(const x of d.children)x.setAttribute('aria-pressed',x===b); if(sheetOpen==='read')paintPaper(); }; d.append(b); } box.append(d); };
  pick({rain:'ฝน',down:'ฝนหนัก',storm:'พายุ',gust:'ลมกระโชก',ice:'น้ำแข็ง',snow:'หิมะ',old:'เก่า 7 วัน',all:'ครบ'},'rain',v=>{ mark=v; PAPER_SURFACES.clear(); if(current&&sheetOpen==='read'){current.sw=0;seedPaperSnow(current);} });
  const dr=document.createElement('div'); for(const [t,v] of [['รับจดหมายสั้น',false],['รับจดหมายยาว',true]]){ const b=document.createElement('button'); b.textContent=t; b.onclick=()=>recv(v); dr.append(b); } box.append(dr);
  /* the letter the wind takes, in the same three skies */
  window.LOSTNEW=true; let sky='lift',ln=0;
  const lose=()=>{ const l=(()=>{const w=S.what;S.what=sky==='night'?'lift':sky;const x=make();S.what=w;return x;})(); L=null; PREVIEW=null; resetHero(); if(VIEW_CHASE)chaseOff(); try{closeSheet(false);}catch(e){} box.hidden=true; $('tryo').setAttribute('aria-expanded',false);
    const lo=sky==='fog'?3:4; if(sky==='night')l.s+=10*3600000; l.lg=l.lg.map((q,i)=>{const c=q.slice(); if(i===lo){c[2]=Math.max(c[2],30);c[6]=2;c[7]=52;} return c;}); delete l.sk; l.th=Math.round(l.lg.reduce((n,x)=>n+x[0]+x[1],0)*100)/100;
    Object.assign(l,{id:'lost-'+(ln++),dir:'out',lo,gs:0,bd:'วันนี้ฝนตกทั้งวัน แต่ร้านกาแฟหน้าปากซอยยังเปิดอยู่ คิดถึงนะ',t:{...l.t,n:'เมย์',p:l.t.n}});
    Date.now=()=>l.s+(l.th+1)*3600000; store.put=()=>{}; store.letters=()=>[l]; syncScheme(); openRead(l); };
  pick({lift:'พายุ',wet:'ฝน',fog:'รุ่งเช้า',night:'กลางคืน'},'lift',v=>{ sky=v; });
  pick({old:'หลงทางแบบเดิม',new:'หลงทางแบบใหม่'},'new',v=>{ window.LOSTNEW=v==='new'; });
  const xr=document.createElement('div'),xb=document.createElement('button'); xb.textContent='เล่นฉากหลงทาง'; xb.onclick=lose; xr.append(xb); box.append(xr);
  const d=document.createElement('div'),pb=document.createElement('button'),rg=document.createElement('input'); pb.textContent='หยุด'; rg.type='range'; rg.max=1000; rg.setAttribute('aria-label','เวลาเดินทาง'); d.append(pb,rg); box.append(d);
  const p=document.createElement('p'); p.id='tryt'; box.append(p); const p2=document.createElement('p'); p2.textContent='จดหมายและอากาศสมมติ · ย่อเวลาเหลือ '+SEC+' วินาที'; box.append(p2);
  pb.onclick=()=>{ play=!play; pb.textContent=play?'หยุด':'เล่น'; }; rg.oninput=()=>{ play=false; pb.textContent='เล่น'; h=rg.value/1000*L.th; };
  $('tryo').onclick=()=>{ box.hidden=!box.hidden; $('tryo').setAttribute('aria-expanded',!box.hidden); };
  let n=0,t0=performance.now();const fps=[];
  const clock=t=>{ if(L){ if(play) h+=Math.min(.1,(t-last)/1000)*L.th/SEC; if(h>=L.th*.998) h=play?0:L.th*.998; PREVIEW={id:L.id,h,play:false}; if(play) rg.value=h/L.th*1000; } last=t;
    n++; if(t-t0>=1000){ const f=Math.round(n*1000/(t-t0)); fps.push(f); if(fps.length>10)fps.shift(); $('tryo').textContent='ทดสอบ · '+f+' fps · ต่ำสุด '+Math.min(...fps); n=0;t0=t; } requestAnimationFrame(clock); }; requestAnimationFrame(clock);
  document.addEventListener('visibilitychange',()=>{ fps.length=0; n=0; t0=performance.now(); });
  window.TRY={S,go,recv,lose:k=>{sky=k;lose();},at:q=>{play=false;h=q*L.th;PREVIEW={id:L.id,h,play:false};},get L(){return L;}};
  setTimeout(go,600); }
</script>
`+html.slice(at);
const out=path.join(__dirname,'phone');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'.gitignore'),'*\n');fs.writeFileSync(path.join(out,'index.html'),html);
console.log('phone/index.html',Math.round(html.length/1024)+' KB');
