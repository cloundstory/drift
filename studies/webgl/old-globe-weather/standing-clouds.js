/* Clouds, rain and snow standing on the globe like small pencil models (only behind ?gl=1).
   place(marks, letter, {at(u) → unit vector on the way, half (km), ER}) → [{v, kind: fair|rain|storm|snow|ice, amt 0..1, seed, w (radians wide)}]
     Rain clouds stand where the shading from the real rain field is thickest; storm, snow and fair clouds come from the weather code of each leg.
   create() → {draw(ctx, {G, T, dark, sun, list, wind(v) → {e,n} km/h, keep: [{x,y}] screen points that must stay visible})}: canvas 2D, over the shading and under the wind and the letter. */
(function(root){
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);},dep=(g,f)=>root[g]||(typeof require==='function'?require(f):null);
 const hs=n=>{const x=Math.sin(n*12.9898)*43758.5453;return x-Math.floor(x);},dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,unit=v=>{const m=Math.hypot(v.x,v.y,v.z)||1;return {x:v.x/m,y:v.y/m,z:v.z/m};};
 const MAX=9,FULL=48;   // FULL = strokes one finished layer of shading leaves in one cell
 const codeKind=c=>c>=95?'storm':(c>=71&&c<=77)||c===85||c===86?'snow':c===56||c===57||c===66||c===67?'ice':c>=1&&c<=3?'fair':null;
 function place(marks,L,o){
  const out=[],h=o.half/o.ER,seedAt=v=>Math.round((v.x*917+v.y*3571+v.z*2239)*40),far=(v,d)=>out.every(c=>dot(c.v,v)<Math.cos(d));
  const lg=(L&&L.lg)||[],code=lg.map((l,i)=>({k:codeKind(l[8]||0),c:l[8]||0,v:unit(o.at((i+.5)/lg.length))}));
  /* weather met on the way stands beside it, turn by turn on either side, so it never covers the letter */
  const p0=o.at(0),p1=o.at(1),nx=unit({x:p0.y*p1.z-p0.z*p1.y,y:p0.z*p1.x-p0.x*p1.z,z:p0.x*p1.y-p0.y*p1.x});let turn=1;const beside=(v,w)=>{const s=turn*(h*.10+w*.45);return unit({x:v.x+nx.x*s,y:v.y+nx.y*s,z:v.z+nx.z*s});};
  for(const k of ['storm','snow','ice'])for(const q of code)if(q.k===k&&out.length<5){const w=h*(k==='storm'?.36:.30),v=beside(q.v,w);if(!far(v,h*.33))continue;out.push({v,kind:k,amt:k==='storm'?1:.8,seed:seedAt(q.v),w});turn=-turn;}
  const solid=out.filter(c=>c.kind==='snow'||c.kind==='ice'),cell=h*.16,B=new Map();
  for(const s of (marks&&marks.hatch)||[]){const a=s.a,key=Math.round(a.x/cell)+','+Math.round(a.y/cell)+','+Math.round(a.z/cell);let b=B.get(key);if(!b)B.set(key,b={x:0,y:0,z:0,n:0});b.x+=a.x;b.y+=a.y;b.z+=a.z;b.n++;}
  for(const b of [...B.values()].filter(b=>b.n>FULL*.55).sort((a,c)=>c.n-a.n)){if(out.length>=MAX)break;const v=unit(b);
   if(!far(v,h*.42)||solid.some(c=>dot(c.v,v)>Math.cos(h*.2)))continue;const amt=clamp((b.n/FULL-.4)/2.6);const near=code.reduce((a,q)=>!a||dot(q.v,v)>dot(a.v,v)?q:a,null);out.push({v,kind:near&&near.k==='snow'?'snow':'rain',amt,seed:seedAt(v),w:h*(.22+.12*amt)});}
  for(const q of code)if(q.k==='fair'&&out.length<MAX){const w=h*(q.c===3?.28:.22),v=beside(q.v,w);if(!far(v,h*.33))continue;out.push({v,kind:'fair',amt:0,seed:seedAt(q.v),w});turn=-turn;}
  return out;}

 function create(){
  const pics=new Map(),S={cur:null,prev:null,t0:0,T:0};let soft=null;
  const make=(w,h)=>{const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c;};
  /* one cloud picture per kind, shape, light and size, painted by the same hand as the clouds on the horizon */
  function cloud(kind,shape,el,size,dark){const key=[kind,shape,el,size,dark].join();if(pics.has(key))return pics.get(key);
   const Scene=dep('DriftGLScene','./gl-letter-scene.js'),Chase=dep('DriftGLChase','./gl-chase.js'),tall=kind==='storm',wide=tall&&shape===1,ax=tall?(wide?2.2:1.65):1.25+.2*hs(shape+3),ay=tall?(wide?1.2:1.75):.78+.16*hs(shape+5),P=Chase.cloudPuffs(tall?4:0,ax,ay,shape*7.3+2,tall?(wide?4:2):0);
   const X=ax*1.18+.12,Y=ay*1.3+.12,k=size/X,wx=tall?.9:kind==='rain'?.55:kind==='ice'?.45:kind==='snow'?.18:0,c=make(2*X*k,2*Y*k),x=c.getContext('2d');   // size = CSS px wide, drawn at 2x
   if(x)Scene.heap(x,{ox:X*k,oy:Y*k,k,X,Y,ax,ay,S:shape*7.3+2,P,C:Scene.heapInk({dark,el,L:Object.assign(Scene.light(el,dark,wx*.6,Chase),{dark})},wx),wx,lw:2.1/k,sp:6.4/k});
   const pic={c,w:size,h:size*Y/X,foot:.5+.42*ay/(2*Y)};pics.set(key,pic);if(pics.size>90)pics.delete(pics.keys().next().value);return pic;}
  function blob(){if(soft)return soft;soft=[0,1].map(i=>{const c=make(128,64),x=c.getContext('2d');if(x){x.setTransform(1,0,0,.5,0,0);const g=x.createRadialGradient(64,64,0,64,64,62),q=i?'255,254,250':'38,46,64';g.addColorStop(0,'rgba('+q+',1)');g.addColorStop(.5,'rgba('+q+',.62)');g.addColorStop(1,'rgba('+q+',0)');x.fillStyle=g;x.fillRect(0,0,128,128);}return c;});return soft;}
  function spots(list,f,al){const G=f.G,r=[];
   for(const c of list||[]){const q=G.rotate(c.v);if(q.z<.12)continue;const p=G.project(q),s=Math.min(c.w*G.R*1.15,104,G.R*.26),up=s*(c.kind==='storm'?.62:.52);let open=1;for(const k of f.keep||[])if(k)open=Math.min(open,.30+.70*sm(.25,.60,Math.hypot((k.x-p.x)/s,(k.y-p.y+up*.75)/(s*1.1))));
    const a=al*open*(1-sm(.84,.97,Math.hypot(p.x-G.CX,p.y-up-s*.35-G.CY)/G.R))*sm(.12,.42,q.z)*sm(13,22,s);if(a<.02||p.x<-s||p.x>G.W+s||p.y<-s||p.y>G.H+s*1.6)continue;
    const w=f.wind?f.wind(c.v):null;r.push({c,x:p.x,y:p.y,s,a,lift:s*(c.kind==='storm'?.62:.52),lean:clamp((w&&Number.isFinite(w.e)?w.e:0)/40,-1,1)*.55,el:Math.asin(clamp(dot(c.v,f.sun),-1,1))*57.29578});}
   return r;}
  /* falling things live in the air between the cloud's foot and the ground under it */
  function drops(ctx,b,T,dark,night){const rainy=b.c.kind!=='fair'&&b.c.kind!=='snow';if(b.c.kind==='fair')return;const n=Math.round((rainy?9+30*b.c.amt:16+16*b.c.amt)*clamp(b.s/52,.5,1.5)),k=clamp(b.s/52,.55,1.6);
   if(rainy){const ice=b.c.kind==='ice',ink=dark||night?'190,208,232':'52,74,110';
    for(let g=0;g<2;g++){ctx.strokeStyle='rgba('+ink+','+((g?.80:.48)*b.a).toFixed(3)+')';ctx.lineWidth=(g?1.25:.9)*Math.sqrt(k);ctx.beginPath();
     for(let i=g;i<n;i+=2){const h=i*3.7+b.c.seed,u=(T*(ice?1.5:1.05+.4*hs(h*1.9))+hs(h))%1,x0=b.x+(hs(h*2.3)-.5)*b.s*.74-b.lean*b.lift*.5,y1=b.y+(hs(h*5.1)-.5)*b.s*.22,y0=b.y-b.lift,H=y1-y0,len=(5+5*hs(h*7.7))*k/Math.max(H,1),e=Math.min(1,u*1.12),q=Math.max(0,e-len);
      if(u<.9){const l=ice?0:b.lean;ctx.moveTo(x0+l*H*q,y0+H*q);ctx.lineTo(x0+l*H*e,y0+H*e);}
      else{const r=(u-.9)*10,w=(1+2.4*r)*k,x=x0+(ice?0:b.lean)*H;ctx.moveTo(x-w,y1);ctx.quadraticCurveTo(x-w,y1-w*.9,x-w*.5,y1-w*.7);ctx.moveTo(x+w,y1);ctx.quadraticCurveTo(x+w,y1-w*.9,x+w*.5,y1-w*.7);}}   // it lands: two short flicks
     ctx.stroke();}
    return;}
   const F=[];for(let i=0;i<n;i++){const h=i*4.3+b.c.seed,sp=.13+.09*hs(h*1.9),u=(T*sp+hs(h))%1,a=sm(0,.12,u)*(1-sm(.86,1,u));if(a<.1)continue;
    F.push([b.x+(hs(h*2.3)-.5)*b.s*.80+Math.sin(T*(.8+.5*hs(h*3.1))+h)*b.s*.05+b.lean*b.lift*(u-.5)*.8,b.y-b.lift+(b.lift+(hs(h*5.1)-.5)*b.s*.24)*u,(.95+1.05*hs(h*6.1))*k*(.5+.5*a),i%3===0]);}
   ctx.fillStyle='rgba(255,254,250,'+(.96*b.a).toFixed(3)+')';ctx.strokeStyle='rgba('+(dark||night?'214,226,244':'92,108,140')+','+(.72*b.a).toFixed(3)+')';ctx.lineWidth=.8*Math.sqrt(k);
   ctx.beginPath();for(const [x,y,r,star] of F)if(!star){ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,6.2832);}ctx.fill();ctx.stroke();
   ctx.beginPath();for(const [x,y,r,star] of F)if(star)for(let j=0;j<3;j++){const t=j*1.0472+.3+T*.3,c=Math.cos(t)*r*1.9,s=Math.sin(t)*r*1.9;ctx.moveTo(x-c,y-s);ctx.lineTo(x+c,y+s);}ctx.stroke();}
  function layer(ctx,f,list,al){if(!(al>.01))return;const B=spots(list,f,al).sort((a,b)=>a.y-b.y),bl=B.length?blob():null;
   for(const b of B){const snow=b.c.kind==='snow',w=b.s*(snow?1.5:1.12),h=w*.42;   // on the ground: its shade, or the snow it leaves
    ctx.globalAlpha=b.a*(snow?.88:b.c.kind==='fair'?.20:.26+.12*b.c.amt);ctx.drawImage(bl[snow?1:0],b.x-w/2,b.y-h/2,w,h);}
   ctx.globalAlpha=1;ctx.lineCap='round';
   for(const b of B){const night=b.el<-4;drops(ctx,b,f.T,f.dark,night);
    const el=b.el<-7?-14:b.el<1?-2:b.el<9?4:34,size=b.s>70?104:b.s>42?64:40,p=cloud(b.c.kind,Math.abs(b.c.seed)%3,el,size,!!f.dark),z=b.s/p.w,x=b.x+Math.sin(f.T*.16+b.c.seed)*b.s*.05;
    ctx.globalAlpha=b.a;ctx.drawImage(p.c,x-p.w*z/2,b.y-b.lift-p.h*z*p.foot+b.s*.05,p.w*z,p.h*z);ctx.globalAlpha=1;}}
  function draw(ctx,f){const T=f.T;if(f.list!==S.cur&&!(S.cur&&!S.cur.length&&!f.list.length)){S.prev=S.cur;S.cur=f.list;S.t0=T;}
   if(T<S.t0)S.t0=T;const e=sm(0,.9,T-S.t0);ctx.save();if(e<1)layer(ctx,f,S.prev,1-e);else S.prev=null;layer(ctx,f,S.cur,e);ctx.restore();}
  return {draw};}
 const api={place,create};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftGlobeWeather=api;
})(typeof globalThis!=='undefined'?globalThis:this);
