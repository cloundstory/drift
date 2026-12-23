'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const art=require('./sea-creature-lines.js'),lines=require('./study-globe-lines.js');
const project=lines.createProjector(),paint=lines.createPainter({projectInto:project});
const stats=[];
function recorder(){
 let pending=[];const strokes=[];
 return {strokes,save(){},restore(){},beginPath(){pending=[];},moveTo(x,y){pending.push(['M',x,y]);},lineTo(x,y){pending.push(['L',x,y]);},stroke(){strokes.push({width:this.lineWidth,style:this.strokeStyle,points:pending});}};
}
function draw(model,pose){const c=recorder();for(const group of Object.values(model))paint(pose,c,group,.49,.9,true,'49,55,59',(v,z)=>Math.max(0,z),{pressure:true});return c.strokes;}
for(const [name,anchor]of Object.entries(art.ocean))for(const span of [.24,.34,.46]){
 const model=art.compile(anchor,span);assert.deepEqual(model,art.compile(anchor,span),'placement deterministic');assert.equal(art.count(model),1848,'fixed bounded drawing');assert.ok(art.count(model)<2000,'detailed illustration has a bounded vertex budget');
 for(const group of Object.values(model))for(const points of group)for(const p of points){assert.ok(Math.abs(Math.hypot(p.x,p.y,p.z)-1)<1e-12,'all ink lies on sphere');assert.ok(p.pencilWeight>.68&&p.pencilWeight<1.19,'pressure stays bounded');}
 const g={rotY:anchor.lng*Math.PI/180,rotX:anchor.lat*Math.PI/180,zoom:1.18,R:225,CX:250,CY:250,W:500,H:500};
 const initial=draw(model,g);assert.ok(initial.length>0,'visible on front');
 const behind=draw(model,{...g,rotY:g.rotY+Math.PI,rotX:-g.rotX});assert.equal(behind.length,0,'back side has no ghost ink');
 const rotated=draw(model,{...g,rotY:g.rotY+Math.PI*2});
 assert.equal(initial.length,rotated.length,'full turn retains stroke batches');
 for(let i=0;i<initial.length;i++){
   assert.equal(initial[i].style,rotated[i].style);assert.equal(initial[i].width,rotated[i].width);
   assert.equal(initial[i].points.length,rotated[i].points.length);
   for(let j=0;j<initial[i].points.length;j++)for(const k of [1,2])assert.ok(Math.abs(initial[i].points[j][k]-rotated[i].points[j][k])<1e-8,'no pose drift after full turn');
 }
 for(const offset of [0,1.35,1.55,1.65,1.85,Math.PI]){
   for(const s of draw(model,{...g,rotY:g.rotY+offset}))for(const p of s.points){assert.ok(Number.isFinite(p[1])&&Number.isFinite(p[2]));assert.ok(Math.hypot(p[1]-g.CX,p[2]-g.CY)<=g.R+1e-8,'clipped ink remains inside sphere, including limb');}
 }
 assert.deepEqual(model,art.compile(anchor,span),'drawing does not mutate placement');
 stats.push({ocean:name,span,vertices:art.count(model),strokeBatches:initial.length,backStrokes:behind.length});
}
const report={date:new Date().toISOString(),cases:stats,checks:['all ink on unit sphere','bounded deterministic pressure','full-turn projection parity','back-side occlusion','horizon containment','fixed geometry budget'],passed:true};
fs.writeFileSync(path.join(__dirname,'..','SEA_CREATURE_LINE_TESTS.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({cases:stats.length,vertices:art.count(art.compile(art.ocean.indian)),passed:true}));

