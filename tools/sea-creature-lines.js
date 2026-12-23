/* A repo-native pencil drawing. Authored for Drift; no claim of a particular
   culture's sea legend. Geometry/pressure are seeded once, never by frame. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftSeaCreature=api;})(typeof window==='object'?window:this,function(){
 'use strict';
 const rad=Math.PI/180;
 const ocean={indian:{lat:-23,lng:78},pacific:{lat:-23,lng:-130},atlantic:{lat:28,lng:-40}};
 const cubic=(a,b,c,d,t)=>{const u=1-t;return{x:u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0],y:u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]};};
 function curve(parts,steps=12){const out=[];for(const [a,b,c,d]of parts)for(let i=out.length?1:0;i<=steps;i++)out.push(cubic(a,b,c,d,i/steps));return out;}
 function circle(x,y,r,steps=12){return Array.from({length:steps+1},(_,i)=>({x:x+Math.cos(i/steps*Math.PI*2)*r,y:y+Math.sin(i/steps*Math.PI*2)*r}));}
 function line(points){return points.map(([x,y])=>({x,y}));}
 function drawing(){
   const outlines=[],details=[],hatches=[],waves=[];
   const spine=curve([
     [[-72,-15],[-82,6],[-68,33],[-47,22]],
     [[-47,22],[-26,12],[-34,-22],[-13,-19]],
     [[-13,-19],[7,-18],[-1,24],[21,22]],
     [[21,22],[39,20],[40,-4],[55,-2]],
     [[55,-2],[73,0],[70,24],[89,14]],
     [[89,14],[99,9],[95,-3],[103,-9]]
   ],18);
   const a=[],b=[],normals=[];
   for(let i=0;i<spine.length;i++){
     const before=spine[Math.max(0,i-1)],after=spine[Math.min(spine.length-1,i+1)],dx=after.x-before.x,dy=after.y-before.y,len=Math.hypot(dx,dy)||1,t=i/(spine.length-1);
     const n={x:-dy/len,y:dx/len};normals.push(n);
     const r=(7.4+1.5*Math.sin(t*Math.PI))*(1-.965*Math.pow(t,3.3)),rough=.11*Math.sin(i*2.13)+.07*Math.sin(i*3.77);
     a.push({x:spine[i].x+n.x*(r+rough),y:spine[i].y+n.y*(r+rough)});
     b.push({x:spine[i].x-n.x*(r-rough),y:spine[i].y-n.y*(r-rough)});
   }
   outlines.push(a,b);
   // An elongated aquatic skull with a brow, jaw hinge and gill cover. Avoid
   // the horse-like head / repeated cartoon humps of the first line study.
   outlines.push(curve([
     [[-64,-13],[-62,-25],[-66,-35],[-77,-37]],
     [[-77,-37],[-84,-42],[-93,-37],[-98,-32]],
     [[-98,-32],[-104,-31],[-110,-33],[-115,-29]],
     [[-115,-29],[-120,-26],[-117,-20],[-111,-19]],
     [[-111,-19],[-103,-18],[-99,-22],[-94,-20]],
     [[-94,-20],[-91,-11],[-80,-5],[-79,-13]]
   ],10));
   // Tail membrane is part of the outline, thin rather than a blunt tube end.
   outlines.push(curve([[[103,-9],[108,-13],[110,-21],[106,-24]],[[106,-24],[103,-19],[99,-16],[97,-14]],[[97,-14],[97,-5],[102,-3],[105,-4]],[[105,-4],[108,-7],[110,-6],[112,-9]],[[112,-9],[107,-8],[105,-9],[103,-9]]],6));
   const add=(parts,steps=6)=>details.push(curve(parts,steps));
   add([[[-98,-30],[-94,-35],[-88,-36],[-85,-31]]]); // brow ridge
   add([[[-95,-30],[-92,-32],[-89,-31],[-87,-29]],[[-87,-29],[-90,-26],[-94,-27],[-95,-30]]],5);
   details.push(line([[-91,-31],[-91.3,-27.7]]),circle(-91,-29.1,.65,7));
   add([[[-110,-27],[-108,-28.5],[-106,-28],[-106,-26]]],4); // nostril
   add([[[-117,-23],[-109,-22],[-99,-26],[-93,-24]],[[-93,-24],[-88,-23],[-85,-20],[-84,-18]]]);
   add([[[-111,-20],[-103,-20],[-99,-23],[-95,-22]]]);
   add([[[-86,-34],[-77,-34],[-69,-30],[-70,-24]],[[-70,-24],[-73,-17],[-75,-12],[-78,-12]]]); // operculum
   add([[[-83,-32],[-77,-30],[-75,-25],[-79,-19]]]);
   add([[[-82,-18],[-81,-21],[-79,-24],[-79,-27]]]);
   for(let i=0;i<7;i++)add([[[-97+i*2.5,-22+i*.42],[-96+i*2.5,-19+i*.38],[-93+i*2.2,-16+i*.4],[-92+i*2.3,-17+i*.4]]],3);
   // Smooth lateral ridge, segmented ventral plates and staggered scales.
   details.push(spine.slice(2,-7).map((p,i)=>({x:p.x+normals[i+2].x*1.8,y:p.y+normals[i+2].y*1.8})));
   function local(i,across,along=0){const p=spine[i],n=normals[i];return[p.x+n.x*across+n.y*along,p.y+n.y*across-n.x*along];}
   for(let i=5;i<spine.length-9;i+=3){
     const t=i/(spine.length-1),r=(7.4+1.5*Math.sin(t*Math.PI))*(1-.965*Math.pow(t,3.3));
     add([[local(i,r*.34,-.7),local(i,r*.57,-1.9),local(i,r*.85,-1.8),local(i,r*.95,.1)]],3);
     for(let row=0;row<2;row++){
       const a=-r*(.14+row*.48),shift=row?1.7:0;
       add([[local(i,a,shift-1.8),local(i,a-r*.26,shift-1),local(i,a-r*.28,shift+1.1),local(i,a,shift+2)]],3);
     }
   }
   // Three organic fins with different silhouettes and explicit curved rays.
   for(const [i,reach,length] of [[7,15,10],[33,13,14],[76,8,11]]){
     const from=local(i,-5),tip=local(i,-reach,-length*.35),end=local(i,-5,length);
     add([[from,local(i,-reach*.8,-length*.45),tip,local(i,-reach*.85,length*.5)],[local(i,-reach*.85,length*.5),local(i,-reach*.62,length*.8),local(i,-reach*.5,length*.95),end]],7);
     for(let ray=0;ray<6;ray++){
       const u=ray/5;add([[local(i,-4,length*u*.65),local(i,-reach*.45,length*u*.4-1),local(i,-reach*.7,length*u*.8-2),local(i,-reach*(1-u*.26),length*(u-.25))]],4);
     }
   }
   for(let i=19;i<39;i+=2){const p=local(i,-7),q=local(i,-11,1),e=local(i,-7,3);details.push(curve([[p,[q[0]-.7,q[1]],q,e]],3));}
   // The dorsal membrane follows the bend of the spine. Its ribs emerge from
   // the body, so the crest reads as anatomy instead of decorative triangles.
   for(const [start,end,height] of [[1,13,9],[22,43,10],[63,81,5]]){
     const edge=[];
     for(let i=start;i<=end;i++){
       const q=(i-start)/(end-start),lift=height*Math.pow(Math.sin(q*Math.PI),.8)*(1+.1*Math.sin(i*2.1));
       const p={x:b[i].x-normals[i].x*lift,y:b[i].y-normals[i].y*lift};edge.push(p);
       if(i%2===0)details.push(curve([[[b[i].x,b[i].y],[b[i].x-normals[i].x*lift*.35-1,b[i].y-normals[i].y*lift*.35],[p.x-1,p.y+.5],[p.x,p.y]]],3));
     }
     details.push(edge);
   }
   for(let i=3;i<spine.length-6;i++){
     const t=i/spine.length,r=(7.4+1.5*Math.sin(t*Math.PI))*(1-.965*Math.pow(t,3.3));
     hatches.push(curve([[local(i,r*.82,-.7),local(i,r*.55,-1.1),local(i,r*.38,-.6),local(i,r*.17,.2)]],3));
     if(i%3===0)hatches.push(line([local(i,-r*.92),local(i,-r*.63,-1)]));
   }
   for(let i=0;i<14;i++)hatches.push(line([[-83+i*.8,-34+i*.85],[-77+i*.48,-31+i*.95]]));
   for(let i=0;i<9;i++)hatches.push(curve([[[ -107+i*2,-21.7],[-106+i*2,-20.5],[-103+i*1.8,-19],[-102+i*1.8,-19.8]]],3));
   for(const [x,y,len]of [[-99,25,16],[-76,35,25],[-44,37,21],[-13,31,20],[17,35,27],[59,30,18],[90,23,19],[-56,42,18],[44,40,23]]){
     waves.push(curve([[[x,y],[x+len*.3,y-1.2],[x+len*.7,y+1.3],[x+len,y-.2]]],8));
   }
   function weighted(paths,seed){return paths.map((pts,k)=>pts.map((p,i)=>({...p,pencilWeight:.84+.20*Math.sin((i+.5)/(pts.length+1)*Math.PI)+.14*Math.sin(i*1.67+k*2.31+seed)})));}
   return {outline:weighted(outlines,.2),detail:weighted(details,1.6),hatch:weighted(hatches,2.7),water:weighted(waves,3.5)};
 }
 const ink=drawing();
 function embed(paths,anchor,span){
   const lat=anchor.lat*rad,lng=anchor.lng*rad;
   const n={x:Math.cos(lat)*Math.sin(lng),y:Math.sin(lat),z:Math.cos(lat)*Math.cos(lng)};
   const east={x:Math.cos(lng),y:0,z:-Math.sin(lng)},north={x:-Math.sin(lat)*Math.sin(lng),y:Math.cos(lat),z:-Math.sin(lat)*Math.cos(lng)};
   return paths.map(points=>points.map(p=>{
     const u=p.x*span/200,v=-p.y*span/200;
     const x=n.x+east.x*u+north.x*v,y=n.y+north.y*v,z=n.z+east.z*u+north.z*v,len=Math.hypot(x,y,z);
     return {x:x/len,y:y/len,z:z/len,pencilWeight:p.pencilWeight};
   }));
 }
 function compile(anchor,span=.34){const out={};for(const key of Object.keys(ink))out[key]=embed(ink[key],anchor,span);return out;}
 function count(model){return Object.values(model).reduce((s,paths)=>s+paths.reduce((n,p)=>n+p.length,0),0);}
 return {ink,ocean,embed,compile,count};
});
