'use strict';
// One self-contained page of the app (?gl=1) for looking at the clouds on a phone away from home:
// the current cloud map and made-up letters inside, no network, nothing read from or written to the phone.
// node studies/webgl/world-clouds/build-phone.cjs  ->  phone/index.html (git ignores it)
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../../..'),read=(f,e='utf8')=>fs.readFileSync(path.join(root,f),e);
let html=read('index.html').replace(/\r\n/g,'\n');
const once=(a,b)=>{if(html.split(a).length!==2)throw Error('not found once: '+a);html=html.replace(a,()=>b);};
const man=JSON.parse(read('wind/clouds.json')),bin=read('wind/'+man.file,null).toString('base64'),real=JSON.parse(read('studies/webgl/real-weather.json'));
const when=new Date(man.valid+':00Z').toLocaleString('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
html=html.replaceAll('DriftGLGlobe.wantsGL(location.search)',"DriftGLGlobe.wantsGL('?gl=1')");
once("if(!DRIFT_IS_STUDY && 'serviceWorker' in navigator",'if(false');   // a sandboxed page may not even read navigator.serviceWorker
html=html.replace(/<title>[^<]*<\/title>/,'');
once('<meta charset="utf-8">',`<meta charset="utf-8">
<title>drift ลองเมฆทั้งโลก</title>
<meta name="claude:search" content="Private test page for the drift letter globe. It shows a pencil-drawn world globe with real forecast clouds and a sample letter in flight. Buttons change the weather, the light and the distance, and a small counter shows frames per second.">
<script>
{ const man=${JSON.stringify(man)},bin='${bin}',real=window.fetch;
  // the map in this page never goes stale: the panel says which hour it shows
  window.fetch=(u,o)=>{ const s=String(u&&u.url||u);
    if(/wind\\/clouds\\.json/.test(s)) return Promise.resolve(new Response(JSON.stringify({...man,valid:new Date(Date.now()).toISOString().slice(0,16)})));
    if(s.includes(man.file)) return Promise.resolve(new Response(Uint8Array.from(atob(bin),c=>c.charCodeAt(0))));
    return real.call(window,u,o); }; }
</script>`);
const at=html.lastIndexOf('</body>');if(at<0)throw Error('no </body>');
html=html.slice(0,at)+`<style>
#tryp{position:fixed;left:10px;top:calc(env(safe-area-inset-top,0px) + 84px);z-index:9999;font:14px/1.3 system-ui,sans-serif;color:#eceae4;max-width:calc(100vw - 20px)}
#tryp button{min-height:44px;padding:0 10px;border:1px solid #59606e;border-radius:10px;background:#2b2f38;color:#eceae4;font:inherit}
#tryp button[aria-pressed=true]{background:#e9e4d8;color:#2b2f38}#tryp button:focus-visible{outline:2px solid #e8b96a}
#tryb{display:grid;gap:6px;margin-top:6px;padding:8px;border-radius:12px;background:#2b2f38ee}#tryb[hidden]{display:none}#tryb div{display:flex;gap:6px}#tryb p{margin:2px 4px}
</style>
<div id="tryp"><button id="tryo" aria-expanded="false">ทดสอบ</button><div id="tryb" hidden></div></div>
<script>
{ const REAL=${JSON.stringify(real)},FORCE={snow:[73,73,3,75,73,71,3,73,75,73,71,73],storm:[63,95,95,65,3,95,63,65,95,63,95,63]};
  const S={far:'near',wx:'storm',light:'day'},ROW={far:{whole:'ทั้งโลก',near:'ใกล้จดหมาย'},wx:{fair:'แดด',rain:'ฝน',snow:'หิมะ',storm:'พายุ',front:'ยุโรป'},light:{dawn:'เช้า',day:'กลางวัน',dusk:'เย็น',night:'กลางคืน',dark:'ธีมมืด'}};
  const HM={dawn:'06:25',day:'11:30',dusk:'17:45',night:'22:00',dark:'11:30'},now0=Date.now.bind(Date),$=i=>document.getElementById(i);let L=null;
  const go=()=>{ const t=Date.parse('2026-12-21T'+(({snow:{dawn:'07:15',dusk:'15:45'},front:{dawn:'08:50',dusk:'16:10'}}[S.wx]||{})[S.light]||HM[S.light])+':00'+(S.wx==='snow'?'+09:00':S.wx==='front'?'+01:00':'+07:00')),t0=now0(); Date.now=()=>t+(now0()-t0);
    const r=REAL[S.wx]||REAL.rain,c=FORCE[S.wx];
    L={id:'try-'+S.wx,dir:'out',s:Date.now()-r.th*.45*3600000,ct:0,lo:-1,bd:'',...r,lg:r.lg.map((l,i)=>c?[...l.slice(0,8),c[i%c.length],...l.slice(9)]:l)};
    store.put=()=>{}; store.letters=()=>[L]; schemePref=()=>S.light==='dark'?'dark':'light';
    resetHero(); try{closeSheet(false);}catch(e){} document.querySelectorAll('.sheet.on').forEach(e=>e.classList.remove('on')); if(VIEW_CHASE)chaseOff();
    syncScheme(); pickLetter(L); if(S.far==='whole')setTimeout(()=>{G.zTarget=1;},350); };
  const box=$('tryb');
  for(const [k,o] of Object.entries(ROW)){ const d=document.createElement('div'); for(const [v,t] of Object.entries(o)){ const b=document.createElement('button'); b.textContent=t; b.setAttribute('aria-pressed',S[k]===v);
    b.onclick=()=>{ S[k]=v; for(const x of d.children)x.setAttribute('aria-pressed',x===b); go(); }; d.append(b); } box.append(d); }
  const p=document.createElement('p'); p.textContent='จดหมายสมมติ · เมฆจากพยากรณ์ NOAA GFS ${when} น.'; box.append(p);
  $('tryo').onclick=()=>{ box.hidden=!box.hidden; $('tryo').setAttribute('aria-expanded',!box.hidden); };
  // average of the last second, and the slowest second of the last ten
  let n=0,t0=performance.now();const last=[];const tick=t=>{ n++; if(t-t0>=1000){ const f=Math.round(n*1000/(t-t0)); last.push(f); if(last.length>10)last.shift(); $('tryo').textContent='ทดสอบ · '+f+' fps · ต่ำสุด '+Math.min(...last); n=0;t0=t; } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  document.addEventListener('visibilitychange',()=>{ last.length=0; n=0; t0=performance.now(); });
  setTimeout(go,600); }
</script>
`+html.slice(at);
const out=path.join(__dirname,'phone');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'.gitignore'),'*\n');fs.writeFileSync(path.join(out,'index.html'),html);
console.log('phone/index.html',Math.round(html.length/1024)+' KB');
