'use strict';
// Temporary, read-only study preview for a phone on the same LAN.
// Only these public preview files are served; never the workspace directory.
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const host=process.argv[2],port=Number(process.argv[3]||8736),root=path.resolve(__dirname,'..');
if(!host||!(/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host))){throw new Error('Pass the computer private LAN IPv4 address');}
const token=crypto.randomBytes(18).toString('hex'),prefix='/'+token+'/';
const files=new Map([
  ['living-world-studies.html','text/html; charset=utf-8'],
  ['pencil-world-preview.html','text/html; charset=utf-8'],
  ['cinematic-letter-studies.html','text/html; charset=utf-8'],
  ['sea-creature-studies.html','text/html; charset=utf-8'],
  ['index.html','text/html; charset=utf-8'],
  ['tools/study-storage.js','text/javascript; charset=utf-8'],
  ['tools/cinematic-motion.js','text/javascript; charset=utf-8'],
  ['tools/cinematic-letter-study.js','text/javascript; charset=utf-8'],
  ['tools/sea-creature-lines.js','text/javascript; charset=utf-8'],
  ['tools/sea-creature-study.js','text/javascript; charset=utf-8'],
  ['tools/study-globe-lines.js','text/javascript; charset=utf-8'],
  ['tools/living-world-study.js','text/javascript; charset=utf-8']
]);
const landing=process.argv[4]||'living-world-studies.html';
if(!['living-world-studies.html','pencil-world-preview.html','cinematic-letter-studies.html','sea-creature-studies.html'].includes(landing))throw new Error('Choose an allowlisted study page');
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  try{
    const url=new URL(req.url,'http://'+host),name=url.pathname.slice(prefix.length);
    if(!url.pathname.startsWith(prefix)||!files.has(name)||
       (name==='index.html'&&url.searchParams.get('qa')!=='living-world-study')){
      res.writeHead(404);res.end('Not found');return;
    }
    const data=await fs.readFile(path.join(root,name));
    res.writeHead(200,{'Content-Type':files.get(name)});res.end(req.method==='HEAD'?undefined:data);
  }catch(e){res.writeHead(404);res.end('Not found');}
});
server.listen(port,host,()=>{
  const url='http://'+host+':'+port+prefix+landing+'?mobile=1';
  console.log('Drift mobile study: '+url);
});
// Close automatically rather than leaving a LAN listener indefinitely.
setTimeout(()=>server.close(()=>process.exit(0)),4*60*60*1000);
