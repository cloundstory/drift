'use strict';
// Keep the offline, single-file app and the study on the same tested math.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const blocks=[['PENCIL_MATH','study-globe-lines.js'],['RELEASE_CHOREOGRAPHY','release-choreography.js'],['ARRIVAL_CHOREOGRAPHY','arrival-choreography.js'],['PAPER_MATERIAL','paper-material.js'],['PAPER_MARKS','paper-marks.js'],['GL_GLOBE','gl-globe.js'],['GL_CHASE_MODEL','gl-chase-model.js'],['SKY_TRIALS','sky-trials.js'],['TOWN_LIGHTS','town-lights.js'],['GL_PAPER_CLOTH','gl-paper-cloth.js'],['GL_CHASE','gl-chase.js'],['GL_LETTER_SCENE','gl-letter-scene.js'],['GLOBE_WEATHER','globe-weather.js'],['PENCIL_WORLD','pencil-world.js']];
let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
for(const [name,file] of blocks){
  const source=fs.readFileSync(path.join(__dirname,file),'utf8').trim();
  const start='/* BEGIN '+name+' */',end='/* END '+name+' */';
  const block=start+'\n'+source+'\n'+end;
  const a=html.indexOf(start),b=html.indexOf(end);
  if(a>=0&&b>=a)html=html.slice(0,a)+block+html.slice(b+end.length);
  else if(name==='PENCIL_MATH'||name==='RELEASE_CHOREOGRAPHY'||name==='ARRIVAL_CHOREOGRAPHY'||name==='PAPER_MATERIAL'||name==='PAPER_MARKS'||name==='GL_GLOBE'||name==='GL_CHASE_MODEL'||name==='SKY_TRIALS'||name==='TOWN_LIGHTS'||name==='GL_PAPER_CLOTH'||name==='GL_CHASE'||name==='GL_LETTER_SCENE'||name==='GLOBE_WEATHER'){
    const at=html.indexOf('<script>',html.indexOf('<body'));
    if(at<0)throw new Error('Missing application script');
    html=html.slice(0,at)+'<script>\n'+block+'\n</script>\n'+html.slice(at);
  }else html=html.replace('\nbootRoute();','\n'+block+'\nif(!DRIFT_IS_STUDY) installPencilWorld();\n\nbootRoute();');
}
const workerPath=path.join(root,'sw.js'),worker=fs.readFileSync(workerPath,'utf8');
const revision=crypto.createHash('sha256').update(html.replace(/\r\n/g,'\n')).digest('hex');
const updatedWorker=worker.replace(/const SHELL_REVISION = '[^']+';/,"const SHELL_REVISION = '"+revision+"';");
if(process.argv.includes('--check')){
  if(html!==fs.readFileSync(path.join(root,'index.html'),'utf8'))throw new Error('Run node tools/embed-pencil-world.cjs');
  if(updatedWorker!==worker)throw new Error('Worker shell revision is stale; run node tools/embed-pencil-world.cjs');
}else {fs.writeFileSync(path.join(root,'index.html'),html);fs.writeFileSync(workerPath,updatedWorker);}
