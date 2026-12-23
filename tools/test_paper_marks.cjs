'use strict';
// The marks a journey leaves on the sheet: one painter for the globe, the follow view, the landing sheet and the reading page (?gl=1 only).
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),vm=require('node:vm');
const P=require('./paper-marks.js'),html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const fn=n=>{const a=html.indexOf('function '+n+'(');assert(a>=0,n);return html.slice(a,html.indexOf('\n}',a)+2);};
function doc(){const shots=[];const d={shots,createElement(){const c={width:0,height:0,ownerDocument:d};c.getContext=()=>new Proxy({canvas:c,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(im){shots.push(im.data);}},{get:(t,k)=>k in t?t[k]:()=>{},set:()=>true});return c;}};return d;}
const shot=(m,seed)=>{const d=doc();P.map(d,120,170,m,seed);return d.shots[0];};
const same=(a,b)=>Buffer.compare(Buffer.from(a.buffer),Buffer.from(b.buffer))===0;
const M={wet:.5,storm:.6,gust:.4,ice:.5,age:.4};

// nothing happened → no picture; same letter and journey → same picture; another letter → another
assert.equal(P.map(doc(),120,170,{wet:0,storm:0,gust:0,ice:0,age:0},7),null);
assert(same(shot(M,7),shot(M,7)),'sender and reader see the same sheet');assert(!same(shot(M,7),shot(M,8)));
for(const k of Object.keys(M)){const s=shot({[k]:.8},7);let lo=255;for(let i=0;i<s.length;i+=4)lo=Math.min(lo,s[i]);assert(lo<250,k+' leaves a mark');assert(lo>90,k+' keeps the words readable, darkest '+lo);}

// spread over frames = the same picture as painted at once, and it really is in pieces
{const d=doc(),j=P.mapJob(d,120,170,M,7);let n=0,r;while(!(r=j.next()).done)n++;assert(n>50,'pieces '+n);assert(r.value);assert(same(d.shots[0],shot(M,7)));}

// the app: paperMap keeps one picture per letter+journey+size; "later" never paints inside the caller
{const timers=[];let t=0;const c=vm.createContext({Map,Math,Object,console,document:doc(),DriftPaperMarks:P,GL_VIEW:true,performance:{now:()=>t+=1},setTimeout:f=>timers.push(f),store:{letters:()=>[]},seedOf:()=>7,
    tracesOf:(L,u)=>({id:L.id,wet:u===undefined?.9:.5,storm:1,gust:0,ice:0,days:1})});
  const a=html.indexOf('const PAPER_MAPS=new Map();'),b=html.indexOf('function paintPaperSurface(cv,traces){');assert(a>0&&b>a);vm.runInContext(html.slice(a,b),c);
  const tr={id:'a',wet:.6,storm:2,gust:0,ice:0,days:3},run=()=>{let n=0;while(timers.length&&n++<5000)timers.shift()();return n;};
  assert.equal(c.paperMap(tr,60,1.42,true),undefined);assert.equal(c.document.shots.length,0,'nothing painted in the frame that asked');
  assert(run()>1,'spread over turns');const m=c.paperMap(tr,60,1.42,true);assert(m);assert.equal(c.paperMap(tr,60,1.4204),m,'a rounding of the size is the same sheet');
  assert.equal(c.paperMap({id:'b',wet:0,storm:0,gust:0,ice:0,days:0},60,1.42),null,'a clean sheet is remembered too');
  const L={id:'a',lg:[[1],[1]],ct:0};assert.equal(c.airMap(L,{legIdx:0}),null);run();const air=c.airMap(L,{legIdx:0});assert(air);
  assert.equal(c.airMap(L,{legIdx:1}),air,'the old picture stays until the new one is ready');run();assert(c.airMap(L,{arrived:true}));
  for(let i=0;i<30;i++)c.paperMap({...tr,id:'z'+i,wet:0,storm:0,days:0},60,1.42);assert(vm.runInContext('PAPER_MAPS.size',c)<=12,'bounded');}

// every sheet asks the same painter, and only with ?gl=1
assert(/if\(GL_VIEW\) DriftPaperMarks\.edge\(/.test(fn('drawPaper')));
{const s=fn('paintPaperSurface'),g=s.indexOf('if(GL_VIEW){');assert(g>0&&s.indexOf('paperMap(')>g&&s.indexOf('patOf(')>s.indexOf('return;',g),'old marks stay for the normal app');}
assert(fn('openArrive').includes('dBuildTex(L,GL_VIEW?tracesOf(L):undefined);if(GL_VIEW)snowOnSheet(L)'),'the landing sheet carries the journey');
assert(fn('drawGlobeSheet').includes('marks:airMap(L,st)')&&fn('chaseInput').includes('marks:airMap(L,st)'),'globe and follow view share one picture');
assert(fn('warmMaps').includes('if(!GL_VIEW) return;'));
// snow rests at the same places on the landing sheet and on the page
{const c=vm.createContext({Array,Math,seedOf:()=>5});vm.runInContext(fn('snowFlakes'),c);const a=c.snowFlakes({id:'a'},{snow:3});assert.equal(a.length,21);assert.deepEqual(a,c.snowFlakes({id:'a'},{snow:3}));
  assert(a.every(f=>f.u>0&&f.u<1&&f.v>0&&f.v<1));assert(fn('seedPaperSnow').includes('snowFlakes(L,t)')&&fn('snowOnSheet').includes('snowFlakes(L,tracesOf(L))'));}
console.log('PASS paper marks');
