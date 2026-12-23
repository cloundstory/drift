'use strict';
const fs=require('node:fs'),https=require('node:https'),cp=require('node:child_process'),crypto=require('node:crypto'),vm=require('node:vm');
const commit=cp.execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),base='https://cloundstory.github.io/drift/';
const digest=s=>crypto.createHash('sha256').update(s.replace(/\r\n/g,'\n')).digest('hex');
const read=url=>new Promise((resolve,reject)=>{const req=https.get(url,{headers:{'Cache-Control':'no-cache'}},res=>{let body='';res.setEncoding('utf8');res.on('data',s=>{body+=s;if(body.length>8000000)req.destroy(Error('response too large'));});res.on('end',()=>res.statusCode===200?resolve(body):reject(Error('HTTP '+res.statusCode)));});req.setTimeout(30000,()=>req.destroy(Error('request timed out')));req.on('error',reject);});
(async()=>{
 const checks=[];
 for(const file of ['index.html','sw.js','tools/release-choreography.js']){
   const live=await read(base+file+'?release='+commit),expected=cp.execFileSync('git',['show',commit+':'+file],{encoding:'utf8',maxBuffer:8000000});
   if(digest(live)!==digest(expected))throw Error(file+' does not match '+commit);
   if(file==='index.html')for(const [,source]of live.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(source);
   checks.push({file,sha256:digest(live),matchesCommit:true});
 }
 const report={date:new Date().toISOString(),commit,url:base,passed:true,checks};fs.writeFileSync('DEPLOY_'+report.date.slice(0,10).replace(/-/g,'_')+'_VERIFIED.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
