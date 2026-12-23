'use strict';
// Clouds, rain and snow standing on the globe (behind ?gl=1): where they stand comes from the letter's real weather; drawing is checked with a recording canvas.
const fs=require('node:fs'),assert=require('node:assert/strict');
const W=require('./globe-weather.js'),ER=6371,RAD=Math.PI/180;
const xyz=(la,lo)=>({x:Math.cos(la*RAD)*Math.sin(lo*RAD),y:Math.sin(la*RAD),z:Math.cos(la*RAD)*Math.cos(lo*RAD)});
const half=750,at=u=>xyz(13+5*u,101-2*u);
// a patch of shading n strokes thick round one place, as rainMarks makes it
const patch=(la,lo,n,r=1.2)=>Array.from({length:n},(_,i)=>{const a=i*2.4,q=r*Math.sqrt((i+.5)/n);return {a:xyz(la+q*Math.sin(a),lo+q*Math.cos(a)),b:xyz(la,lo),w:.8};});
const leg=wc=>[3,0,18,200,0,0,0,25,wc],legs=(...c)=>({id:'t',lg:c.map(leg)});
const place=(hatch,L)=>W.place(hatch&&Object.assign([],{hatch}),L,{at,half,ER});
assert.deepEqual(place([],legs(0,0,0,0)),[],'clear sky: nothing');assert.deepEqual(place(null,{id:'x'}),[]);
{const a=place(patch(15,100,70,.3),legs(0,0)),b=place(patch(15,100,600),legs(0,0));assert(a.length&&b.length);
  const amt=l=>Math.max(...l.map(c=>c.amt));assert(amt(b)>amt(a)+.2,'more rain in the data, more rain drawn');for(const c of [...a,...b]){assert.equal(c.kind,'rain');assert(Math.abs(Math.hypot(c.v.x,c.v.y,c.v.z)-1)<1e-9);}
  assert.deepEqual(place(patch(15,100,600),legs(0,0)),b,'same letter, same clouds');}
{const s=place([],legs(0,95,0,0)),n=place(patch(at(.125).y?13.6:0,100.7,300),legs(73,0,0,0)),f=place([],legs(2,0,0,3));
  assert.deepEqual(s.map(c=>c.kind),['storm']);assert(n.some(c=>c.kind==='snow')&&!n.some(c=>c.kind==='rain'&&c.v.x*n[0].v.x+c.v.y*n[0].v.y+c.v.z*n[0].v.z>Math.cos(half*.2/ER)),'no rain inside the snow');
  assert(f.length===2&&f.every(c=>c.kind==='fair'&&c.amt===0),'fair clouds drop nothing');}
{const l=place([...patch(12,98,500,4),...patch(18,103,500,4)],legs(95,95,73,73));assert(l.length<=16);for(let i=0;i<l.length;i++)for(let j=0;j<i;j++)assert(Math.acos(Math.min(1,l[i].v.x*l[j].v.x+l[i].v.y*l[j].v.y+l[i].v.z*l[j].v.z))>.15*half/ER,'clouds do not pile up');}

// few enough to leave the wind lines open; rain next to a snowy leg falls as snow
{const wide=[];for(let i=0;i<9;i++)for(let j=0;j<9;j++)wide.push(...patch(9+i*1.4,95+j*1.4,160,.6));const l=place(wide,legs(0,0,0));assert(l.length>4&&l.length<=9,'clouds: '+l.length);
 assert(place(patch(19.5,99,400),legs(73,73,73)).every(c=>c.kind==='snow'),'cold country: no rain clouds');}

// weather met on the way stands beside the way, on both sides, so the letter is never under it
{const l=place([],legs(95,73,95,73)),gap=c=>{let m=9;for(let u=0;u<=1;u+=.01){const p=at(u);m=Math.min(m,Math.acos(Math.min(1,c.v.x*p.x+c.v.y*p.y+c.v.z*p.z)));}return m;},side=c=>{const a=at(0),b=at(1);return Math.sign(c.v.x*(a.y*b.z-a.z*b.y)+c.v.y*(a.z*b.x-a.x*b.z)+c.v.z*(a.x*b.y-a.y*b.x));};
 assert(l.length>=2);for(const c of l)assert(gap(c)>.13*half/ER&&gap(c)<.35*half/ER,'beside the way '+gap(c)*ER);assert(l.some(c=>side(c)>0)&&l.some(c=>side(c)<0));}

// ---- drawing
const calls=[];const ctx2=()=>new Proxy({},{get:(o,k)=>k in o?o[k]:k==='createRadialGradient'?()=>({addColorStop(){}}):(...a)=>{for(const v of a)if(typeof v==='number')assert(Number.isFinite(v),String(k)+' '+a);calls.push([k,...a]);},set:(o,k,v)=>{if(typeof v==='number')assert(Number.isFinite(v),String(k));o[k]=v;return true;}});
let made=0;globalThis.document={createElement(){made++;return {width:0,height:0,getContext:ctx2};}};
const G={R:900,CX:195,CY:330,W:390,H:844,rotate(v){const c=Math.cos(-101*RAD),s=Math.sin(-101*RAD),x=v.x*c+v.z*s,z=-v.x*s+v.z*c,a=15*RAD;return {x,y:v.y*Math.cos(a)-z*Math.sin(a),z:v.y*Math.sin(a)+z*Math.cos(a)};},project(p){return {x:this.CX+p.x*this.R,y:this.CY-p.y*this.R,z:p.z};}};
const all=[{v:xyz(15,100),kind:'rain',amt:.9,seed:1,w:.03},{v:xyz(17,102),kind:'snow',amt:.8,seed:2,w:.03},{v:xyz(12,101),kind:'storm',amt:1,seed:3,w:.03},{v:xyz(14,103),kind:'fair',amt:0,seed:4,w:.03}];
const paint=(P,list,o={})=>{calls.length=0;P.draw(ctx2(),Object.assign({G,T:5,dark:false,sun:xyz(0,101),list,wind:()=>({e:20,n:5})},o));return calls.filter(c=>c[0]==='drawImage').length;};
for(const dark of [false,true])for(const sun of [xyz(0,101),xyz(0,-79),xyz(0,11)]){const P=W.create();paint(P,all,{dark,sun,T:5});assert(paint(P,all,{dark,sun,T:7})>=4);const k=made;for(let i=0;i<60;i++)paint(P,all,{dark,sun,T:7+i/60});assert.equal(made,k,'pictures are made once, not every frame');}
{const P=W.create();const far={v:xyz(15,-79),kind:'rain',amt:1,seed:1,w:.03};paint(P,[far],{T:1});assert.equal(paint(P,[far],{T:3}),0,'nothing from behind the globe');
  paint(P,all,{T:4});assert(paint(P,all,{T:6})>0);assert(paint(P,[],{T:6.1})>0,'fades out, does not blink off');assert.equal(paint(P,[],{T:9}),0);
  // a cloud over the letter thins out so the letter shows
  {const al=[];const c=ctx2(),o={v:xyz(15,100),kind:'fair',amt:0,seed:4,w:.03},p=G.project(G.rotate(o.v));for(const at of [null,{x:p.x,y:p.y-14}]){const Q=W.create();const seen=[];const x=new Proxy({},{get:(q,k)=>k==='drawImage'?()=>seen.push(q.globalAlpha):k in q?q[k]:k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:(q,k,v)=>{q[k]=v;return true;}});
    for(const T of [1,3]){seen.length=0;Q.draw(x,{G,T,dark:false,sun:xyz(0,101),list:[o],keep:at?[at]:[]});}al.push(seen.at(-1));}assert(al[1]<al[0]*.5,'letter stays visible '+al);}
  // whole globe on screen: a cloud never floats off the edge into the sky
  {const R0=G.R;for(const R of [125,180,300]){G.R=R;const Q=W.create(),D=[],x=new Proxy({},{get:(q,k)=>k==='drawImage'?(c,a,b,w,h)=>D.push([a+w/2,b+h*.3,q.globalAlpha,w]):k in q?q[k]:k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:(q,k,v)=>{q[k]=v;return true;}});
    const list=[];for(let la=-60;la<=80;la+=10)for(let lo=20;lo<=180;lo+=12)list.push({v:xyz(la,lo),kind:'storm',amt:1,seed:1,w:.34});for(const T of [1,3]){D.length=0;Q.draw(x,{G,T,dark:false,sun:xyz(0,101),list});}
    assert(D.length>4,'some clouds at R '+R);for(const [a,b,k,w] of D){assert(w<=R*.45,'small beside the globe '+w);if(k>.06)assert(Math.hypot(a-G.CX,b-G.CY)<R*1.01,'off the globe at R '+R+': '+(Math.hypot(a-G.CX,b-G.CY)/R).toFixed(2)+' alpha '+k.toFixed(2));}}G.R=R0;}
  G.R=60;paint(P,all,{T:10});assert.equal(paint(P,all,{T:12}),0,'too small to read: not drawn');}
delete globalThis.document;
const html=fs.readFileSync('index.html','utf8');
assert.equal(html.split('/* BEGIN GLOBE_WEATHER */')[1].split('/* END GLOBE_WEATHER */')[0].trim().replace(/\r\n/g,'\n'),fs.readFileSync('tools/globe-weather.js','utf8').trim().replace(/\r\n/g,'\n'));
// wired only behind the switch; the shading, fog, freezing rain and lightning stay
{const f=html.slice(html.indexOf('function renderGlobeWeather('),html.indexOf('function renderGlobeRoutes('));for(const k of ['hatchClouds','fogWx','iceFall','bolts'])assert(f.includes('G.'+k+'('));assert(/if\(GL_VIEW\)\s*globeWeather\(/.test(f));}
console.log('globe weather ok');
