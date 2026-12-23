/* Approved B arrival. Seconds, viewport fractions, radians; pure visual math. */
(function(root){
 'use strict';
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const ease=x=>{x=clamp(x);return x*x*x*(x*(6*x-15)+10);};
 const mix=(a,b,t)=>a+(b-a)*t;
 const PI=Math.PI;
 const base={x:0,y:0,z:0,rx:-.05,ry:.04,rz:-.025,curl:.09,wind:.08,op:1,world:0,zoom:1.25,shadow:0,contact:0};
 function keys(t,frames){
   let a=frames[0],b=a;
   for(let i=1;i<frames.length;i++){b=frames[i];if(t<=b[0])break;a=b;}
   const u=b[0]===a[0]?1:clamp((t-a[0])/(b[0]-a[0]));
   const A={...base,...a[1]},B={...base,...b[1]},out={},ia=frames.indexOf(a),ib=frames.indexOf(b),span=b[0]-a[0];
   // Monotone cubic Hermite: continuous velocity through a traveling shot,
   // zero tangents at a held pose / change of direction, no spatial overshoot.
   function slope(i,k){
     if(i===0||i===frames.length-1)return 0;
     const p=frames[i-1],v=frames[i],n=frames[i+1],h0=v[0]-p[0],h1=n[0]-v[0];
     const val=f=>f[1][k]??base[k],d0=(val(v)-val(p))/h0,d1=(val(n)-val(v))/h1;
     if(d0*d1<=0)return 0;const w0=2*h1+h0,w1=h1+2*h0;return (w0+w1)/(w0/d0+w1/d1);
   }
   for(const k of Object.keys(base))out[k]=(2*u*u*u-3*u*u+1)*A[k]+(u*u*u-2*u*u+u)*span*slope(ia,k)+(-2*u*u*u+3*u*u)*B[k]+(u*u*u-u*u)*span*slope(ib,k);
   return out;
 }

 function sample(t,speed=18,pick=0,reduced=false,direction='B'){
   const w=clamp(speed/45),flowing=direction==='C';
   if(reduced)return {...base,rx:pick>0?-.035:PI,wind:0,phase:pick>0?'read':'wait'};

     const q=clamp(t/(flowing?6.4:8.0));
     const end={x:.035,y:.21,z:0,rx:PI/2+.15,ry:.025,rz:-.09,curl:.025,wind:0,shadow:.62,contact:1};
     const far={x:-.16,y:-.27,z:1900,rx:1.08,ry:-.22,rz:-.22,curl:.26,wind:.18+w*.16};
     const s=keys(q,[
       [0,{...far,world:1,op:0,zoom:1.10}],
       [.14,{...far,world:1,op:0,zoom:1.20}],
       [.22,far],
       [.44,{x:.15,y:-.11,z:850,rx:1.28,ry:.27,rz:.17,curl:.22,wind:.16+w*.20}],
       [.67,{x:-.055,y:.10,z:170,rx:1.44,ry:-.12,rz:-.13,curl:.14,wind:.13+w*.11,shadow:.25}],
       [.84,{...end,curl:.08,wind:.045,shadow:.56}],
       [.92,end],[1,end]
     ]);
     // A damped flex after contact is applied to the edge, never to a floating
     // sheet center. At rest there is no sinusoidal bobbing above the surface.
     if(q>=.84&&q<.92){const u=(q-.84)/.08;s.curl+=.06*Math.exp(-u*5)*Math.sin(u*10)*(1-u);}
     if(flowing){const track=1-ease((q-.67)/.17);s.x*=1-.42*track;s.z*=1-.10*track;s.rz*=1-.12*track;}
     if(pick>0){
       const e=ease(pick);for(const k of ['x','y','z','rx','ry','rz','curl','shadow','contact'])s[k]=mix(end[k],k==='rx'?-.035:k==='ry'?.025:k==='curl'?.04:0,e);
       s.wind=.02*(1-e);s.op=1;s.world=0;
       return {...s,phase:pick>=1?'read':'pick'};
     }
     return {...s,phase:q<.14?'world':q<.22?'approach':q<.67?'glide':q<.84?'descend':q<.92?'contact':'wait'};
 }
 const api={sample,duration:8,pickDuration:1.6};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftArrival=api;
})(typeof globalThis!=='undefined'?globalThis:this);
