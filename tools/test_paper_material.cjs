'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{material,createCache,pixelScale}=require('./paper-material.js');
const html=fs.readFileSync('index.html','utf8');
assert.equal(html.split('/* BEGIN PAPER_MATERIAL */')[1].split('/* END PAPER_MATERIAL */')[0].trim(),fs.readFileSync('tools/paper-material.js','utf8').trim());
function canvas(w=300,h=420){
 const calls=[];const c={width:w,height:h,clientWidth:w,clientHeight:h,ownerDocument:{createElement:()=>canvas()},calls};
 const ctx=new Proxy({createLinearGradient(){return{addColorStop(...a){calls.push(['stop',...a]);}}},measureText:t=>({width:[...t].length*6})},{get(o,k){if(k in o)return o[k];return(...args)=>calls.push([k,...args]);},set(o,k,v){calls.push(['set',k,v]);o[k]=v;return true;}});c.getContext=()=>ctx;return c;
}
const a=canvas(),b=canvas();material(a);material(b);assert.equal(JSON.stringify(a.calls),JSON.stringify(b.calls),'fibers deterministic across redraws');assert(a.calls.some(c=>c[0]==='set'&&c[1]==='globalCompositeOperation'&&c[2]==='destination-in'),'deckle silhouette baked');
const cache=createCache(3,1000),surfaces=[];let builds=0;
for(let i=0;i<10;i++){const c=canvas(10,10);surfaces.push(c);cache.paint(c,'condition-'+i,()=>builds++);const s=cache.snapshot();assert(s.entries<=3);assert(s.pixels<=1000);}
cache.paint(canvas(10,10),'condition-9',()=>{throw Error('cache hit rebuilt surface');});assert.equal(cache.snapshot().hits,1);
cache.paint(canvas(100,100),'oversize',()=>builds++);assert.equal(cache.snapshot().entries,3);assert(cache.snapshot().pixels<=1000);cache.clear();assert.equal(cache.snapshot().pixels,0);
for(const [w,h,dpr]of [[350,42000,3],[620,1500,2],[760,1079,2]]){const scale=pixelScale(w,h,dpr);assert(w*h*scale*scale<=6000000+1e-6);assert(Math.max(w,h)*scale<=8192+1e-6);assert(scale>0&&scale<=2);}
// Real texture builder: UV dimensions scale with the image; logical text stays
// within margins and blank paragraphs are retained at the same native size.
const source=html.slice(html.indexOf('function dBuildTex('),html.indexOf('/* ox,oy =',html.indexOf('function dBuildTex(')));
const created=[],body={appendChild(){},removeChild(){}},doc={body,createElement(tag){if(tag==='canvas'){const c=canvas();c.style={};created.push(c);return c;}return{style:{},appendChild(){},remove(){}};}};
const c=vm.createContext({document:doc,Date,Intl,Math,drawPaper(){},dTW:0,dTH:0,dTEX:null,dTEX_BACK:null});vm.runInContext(source,c);
c.letter={s:0,f:{p:'Bangkok',n:'Writer'},t:{p:'Chiang Mai',n:'Reader'},bd:'บรรทัดหนึ่ง\n\nบรรทัดสาม'};vm.runInContext('dBuildTex(letter)',c);
assert.equal(c.dTW,760);assert.equal(c.dTH,1079);assert.equal(c.dTEX.width,760);assert.equal(c.dTEX_BACK.width,760);
const text=c.dTEX.calls.filter(a=>a[0]==='fillText');assert(text.some(a=>a[1]===''),'blank paragraph kept');assert(c.dTEX.calls.some(a=>a[0]==='scale'&&a[1]===2));
const para=text.findIndex(a=>a[1]==='บรรทัดหนึ่ง');assert(text[para+2][3]-text[para][3]>40,'paragraph gap visible');
assert(!c.dTEX_BACK.calls.some(a=>a[0]==='fillText'),'back stays blank');
// A full-size ordinary Thai letter must retain its ending after wrapping and shrinking.
c.letter.bd=('สายลมพาจดหมายไป '.repeat(60)+'จบบรรทัดสุดท้าย').slice(0,1100);vm.runInContext('dBuildTex(letter)',c);
const printed=c.dTEX.calls.filter(a=>a[0]==='fillText'&&a[2]===24&&a[3]>=110).map(a=>a[1]).join('');assert.equal(printed,c.letter.bd,'long letter text is complete');
const blank=c.dTEX_BACK.calls.filter(a=>a[0]==='fillText');assert.equal(blank.length,0);
for(const bd of [('สายลมพาจดหมายไปยังคนที่คิดถึง ฉันอยากเล่าเรื่องของวันนี้ให้เธอฟัง\n\n').repeat(18).slice(0,1100),'\n'.repeat(1080)+'ท้ายจดหมาย']){
  c.letter.bd=bd;vm.runInContext('dBuildTex(letter)',c);
  const rows=c.dTEX.calls.filter(a=>a[0]==='fillText'&&a[2]===24&&a[3]>=110);
  assert.equal(rows.map(a=>a[1]).join(''),bd.replace(/\n/g,''),'complete multiline body');assert(rows.every(a=>a[3]<=c.dTH/2-58+1e-8),'body remains above signature');
}
const wipedCache=createCache();wipedCache.paint(canvas(10,10),'wipe',()=>{});
const wipe=html.slice(html.indexOf('function wipeLocalData(){'),html.indexOf("$('#fileIn').onchange",html.indexOf('function wipeLocalData(){')));
const wipeCtx=vm.createContext({OWN_KEYS:[],LS:{del(){return true}},DRIFT_SESSION:{removeItem(){}},LIST_CACHE:{clear(){}},invalidateJourneyCaches(){},PAPER_SURFACES:wipedCache});vm.runInContext(wipe,wipeCtx);assert.equal(vm.runInContext('wipeLocalData()',wipeCtx),true);assert.equal(wipedCache.snapshot().pixels,0);
const report={date:new Date().toISOString(),passed:true,checks:['deterministic baked fibers/deckle','bounded LRU surfaces including oversized sheets','trace cache hit does not rebuild','adaptive canvas capped at 6 million pixels / 8192 axis','offline embedded source parity','760 px front/back and UV geometry match','native logical typography and paragraph gaps','complete 1100-character Thai and extreme multiline text','blank back has no mirror ink','local wipe clears derived surface cache']};fs.writeFileSync('PAPER_MATERIAL_TESTS.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
