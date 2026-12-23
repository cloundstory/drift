'use strict';
// One list of town lights for the globe and the chase view, every lamp on drawn land. --write recomputes SHORE from the coast in index.html.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const file=path.join(__dirname,'town-lights.js'),html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),T=require(file);
const {landRings}=require('./gl-chase.js');

// ---- the app's own land
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>0&&j>i,a);return html.slice(i,j);};
const fnSrc=n=>cut('function '+n+'(','\n}\n')+'\n}\n';
const app=vm.createContext({Math});
vm.runInContext('const RAD=Math.PI/180,DEG=180/Math.PI;'+fnSrc('toXYZ')+fnSrc('fromXYZ')+cut('const COAST_RAW=','const COAST_OUT=[]')+
  ';this.o={world:COAST.map(l=>l.map(fromXYZ)),sea:COAST_SEA.map(l=>l.map(fromXYZ)),box:SEA_BOX};',app);
const L=app.o,B=L.box,boxed=r=>({r,a:Math.min(...r.map(p=>p[0])),c:Math.max(...r.map(p=>p[0])),b:Math.min(...r.map(p=>p[1])),d:Math.max(...r.map(p=>p[1]))});
const world=landRings(L.world,null).map(boxed),sea=landRings(L.sea,B).map(boxed);
const land=(la,lo)=>{let on=false;for(const q of lo>B[0]&&lo<B[2]&&la>B[1]&&la<B[3]?sea:world){if(lo<q.a||lo>q.c||la<q.b||la>q.d)continue;
  const r=q.r;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>la)!==(b[1]>la)&&lo<(b[0]-a[0])*(la-a[1])/(b[1]-a[1])+a[0])on=!on;}}return on;};
const shore=T.build('').RAW.map(([la,lo,r,a])=>{for(let j=0;j<64;j++)if(land(...T.spot(la,lo,r,a,j)))return T.B64[j];return '_';}).join('');
if(process.argv.includes('--write')){fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace(/const SHORE='[^']*'/,"const SHORE='"+shore+"'"));
  const t=T.build(shore);console.log('lamps',t.LIGHTS.length,'moved',shore.replace(/[A_]/g,'').length,'out',shore.split('_').length-1,'towns without a lamp',t.TOWNS.map((x,i)=>x.n?0:T.TOWN[i]).filter(Boolean).join(' | '));process.exit();}

assert(land(13.9,100.6)&&!land(12.5,100.4)&&land(35.8,139.5)&&!land(30,-40),'the land test knows land from sea');
assert.equal(T.SHORE,shore,'run node tools/test_town_lights.cjs --write');
for(const l of T.LIGHTS){assert(Math.abs(Math.hypot(...l.v)-1)<1e-9);const la=Math.asin(l.v[1])*180/Math.PI,lo=Math.atan2(l.v[0],l.v[2])*180/Math.PI;assert(land(la,lo),'a lamp in the sea at '+la+','+lo);}
for(const t of T.TOWNS)for(const l of T.LIGHTS.slice(t.from,t.from+t.n))assert(Math.hypot(...l.v.map((x,i)=>x-t.v[i]))<=t.reach+1e-12,'reach covers every lamp');
assert.equal(T.TOWNS.at(-1).from+T.TOWNS.at(-1).n,T.LIGHTS.length);
const near=(la,lo,deg)=>T.TOWNS.filter((t,i)=>Math.hypot(T.TOWN[i][0]-la,(T.TOWN[i][1]-lo)*Math.cos(la*Math.PI/180))<deg&&t.n);
for(const [n,la,lo] of [['Bangkok',13.75,100.5],['Tokyo',35.7,139.7],['London',51.5,-.1],['New York',40.7,-74],['Singapore',1.3,103.8]])assert(near(la,lo,.6).length,n+' has lights');

// ---- both views read this list
const chase=fs.readFileSync(path.join(__dirname,'gl-chase.js'),'utf8');
assert(!/const CITY=|const LIGHTS=\(/.test(chase)&&/dep\('DriftTownLights','\.\/town-lights\.js'\)/.test(chase),'the chase view has no list of its own');
assert(!/CITY_RAW/.test(html),'the globe has no list of its own');
assert(html.indexOf('/* BEGIN TOWN_LIGHTS */')<html.indexOf('/* BEGIN GL_CHASE */'),'loaded before its first reader');

// ---- the globe: one glow per big town from afar, its own lamps from near, nothing by day, nothing off screen
const draws=[],g={canvas:{width:780,height:1688},globalAlpha:.94,drawImage(im,x,y,w){draws.push({x:x+w/2,y:y+w/2,w,al:this.globalAlpha});}};
const ctx=vm.createContext({Math,RAD:Math.PI/180,T:0,W:390,H:844,DriftTownLights:T,sun:null,sunVec:()=>ctx.sun,
  document:{createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})}});
const gs=html.indexOf('const G = {'),m=n=>{const a=html.indexOf('\n  '+n+'(',gs),b=html.indexOf('\n  },',a);assert(a>0,n);return html.slice(a+1,b+5);};
vm.runInContext('const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));var G={CX:195,CY:400,band:()=>.3,'+m('rotate')+m('cities')+m('lampPictures')+'};',ctx);
const G=ctx.G,look=(la,lo,R,day)=>{G.rotY=lo*Math.PI/180;G.rotX=la*Math.PI/180;G.R=R;const v=T.build('').TOWNS[0].v,c=[Math.cos(la*Math.PI/180)*Math.sin(G.rotY),Math.sin(la*Math.PI/180),Math.cos(la*Math.PI/180)*Math.cos(G.rotY)],s=day?1:-1;
  ctx.sun={x:c[0]*s,y:c[1]*s,z:c[2]*s};draws.length=0;G.cities(g,false);return draws.slice();};
const far=look(13.75,100.5,125),mid=look(13.75,100.5,2500),close=look(13.75,100.5,7500);
assert(far.length>10&&far.length<=T.TOWNS.filter(t=>t.far).length*2,'far: big towns only, '+far.length);
assert(mid.length>200&&close.length>150,'near: towns open into lamps '+mid.length+' '+close.length);
assert(mid.length<900,'one picture per lamp, not two: '+mid.length);
assert(close.every(d=>d.x>-60&&d.x<450&&d.y>-60&&d.y<904),'nothing drawn off screen');
assert(look(35.7,139.7,7500).length>20,'Tokyo has lamps from near');
assert.equal(look(13.75,100.5,2500,true).length,0,'no lamps by day');
assert.equal(g.globalAlpha,.94,'alpha handed back');
for(const d of [...far,...mid,...close])assert(Number.isFinite(d.x+d.y+d.w+d.al));
console.log('town lights ok',T.TOWNS.length,'towns',T.LIGHTS.length,'lamps · globe draws',far.length,mid.length,close.length);
