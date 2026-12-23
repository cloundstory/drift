/* Study: the letter that the wind takes (decision 120), drawn by the release/arrival renderer.
   Nobody touches anything, it stays shorter than the release, and the sheet is carried off: never torn, burnt or sunk.
   lostAt(t,o) → a shot for DriftGLScene.draw. o = {w (0..1, the gust that took it), dir (wind from, degrees), view:{W,H}}. */
(function(root){
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);},ease=x=>{x=clamp(x);return x*x*x*(x*(6*x-15)+10);};
 const EYE=1.7,UP=.30,FK=1.05,ZOOM0=5,WORLD=1.2,CALM=.8,HOLD=.65,TAKEN=2.3,AFTER=1.15,GUST=WORLD+CALM,LOST_S=GUST+HOLD+TAKEN+AFTER;
 function lostAt(t,o){
  const W=o.view.W,H=o.view.H,F=H*FK,px=Math.min(W*.86,380,H*.62/1.39),d0=.72*F/px,w=clamp(o.w),b=(o.dir+180)*Math.PI/180,way=Math.sin(b)<0?-1:1;t=Math.max(0,t);
  const g=t-GUST,fill=sm(0,HOLD,g),u=clamp((g-HOLD)/TAKEN),go=(1-Math.pow(1-u,1.8))*(1-Math.exp(-u*u/.018)),slip=sm(HOLD*.55,HOLD+.35,g),air=1-sm(-.1,.5,g);
  /* before: on its way and at ease, a little ahead of us */
  const sway=Math.sin(t*1.5)*.6+Math.sin(t*2.43+1)*.4,half=Math.atan(W/2/F);
  const d=d0*(1.55-.22*fill)*Math.exp(3.5*go);
  const ax=-way*half*.10+half*.10*sway*air+way*half*(.98*Math.pow(go,.8)-.20*sm(.55,1,u)),ay=.035+.010*Math.sin(t*1.9)*air-.035*fill+.24*Math.sin(Math.PI*Math.pow(u,.62))*(1-.35*u)-.10*u;
  /* the gust: it bellies out and stands against it, then an edge gives and it goes over and over, slower as it gets far */
  const shiver=fill*(1-slip),turn=1-Math.pow(1-u,1.7);
  const P={rx:.16*Math.sin(t*1.7)*air-.30*fill+shiver*.07*Math.sin(g*34)-(5.2+2.6*w)*turn,yaw:.20*sway*air+way*(.22*fill+(2.3+1.2*w)*turn),bank:.10*Math.sin(t*1.63+.4)*air+way*(-.10*fill-(3.0+1.6*w)*turn)+shiver*.05*Math.sin(g*27)};
  const s=Math.sin(UP),c=Math.cos(UP),X=Math.tan(ax)*d,Y=Math.tan(ay)*d,size=.72*F/d;
  const paper={x:X,y:EYE+s*d+c*Y,z:-c*d+s*Y,rx:UP+P.rx,yaw:P.yaw,bank:P.bank,spin:0,wind:mix(.16+.12*w,1,fill)*(1-.35*u),bow:.16*fill*(1-slip)+.07*slip*(1-u),flat:0,alpha:u>=1?0:sm(3,11,size)};
  /* the air goes the way the letter goes, keeps running after it is gone, and only then thins out */
  const gt=Math.max(0,g+.18),ga=sm(0,.30,gt)*(1-sm(TAKEN+.5,LOST_S-GUST+.1,gt));
  const gust={a:ga,slide:.50*(1-Math.exp(-Math.pow(gt/1.1,2)))*(.7+.3*w),front:Math.log(.9)+2.6*(gt-.12),t:gt,x:Math.tan(way*half*.78*sm(0,1.4,gt)),y:.10*sm(0,1.4,gt)};
  const e=ease(t/WORLD);
  return {phase:t<WORLD?'world':g<0?'calm':g<HOLD?'hold on':u<1?'taken':t<LOST_S?'after':'done',clear:true,gust,cam:{y:EYE,pitch:UP},paper,streak:(.12+.25*w)*sm(WORLD-.3,WORLD+.5,t)*(1-sm(0,.4,gt)),world:1-ease((t-WORLD*.45)/(WORLD*.55)),zoom:Math.exp(Math.log(ZOOM0)*e),shadow:0};
 }
 const api={lostAt,LOST_S,WORLD,GUST,GONE:GUST+HOLD+TAKEN};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftLost=api;
})(typeof globalThis!=='undefined'?globalThis:this);
