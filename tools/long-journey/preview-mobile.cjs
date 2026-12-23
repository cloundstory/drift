'use strict';
// Separate read-only LAN listener: existing Thailand preview stays running.
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const host=process.argv[2],port=Number(process.argv[3]||8737),token=process.argv[4],root=path.resolve(__dirname,'../..');
if(!/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host||'')||!Number.isInteger(port)||port<1024||port>65535||!(/^[a-f0-9]{36}$/.test(token||'')))throw Error('Private LAN host, preview port and token required');
const prefix='/'+token+'/',files=new Map([['bangkok-tokyo-lab.html','text/html; charset=utf-8']]);
for(const name of ['map-projection','paper-motion','journey-layout','weather-flow','frame-profile','national-wind','regional-cache','pencil-wind-ink'])files.set('tools/thailand-lab/'+name+'.js','text/javascript; charset=utf-8');
for(const name of ['study','map-wind','map-rain'])files.set('tools/long-journey/'+name+'.js','text/javascript; charset=utf-8');
for(const name of ['weather-index.json','east-asia.geojson'])files.set('tools/long-journey/'+name,'application/json; charset=utf-8');files.set('tools/long-journey/weather.bin','application/octet-stream');
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
 try{
  const url=new URL(req.url,'http://'+host),name=url.pathname.slice(prefix.length);if(!url.pathname.startsWith(prefix)||!files.has(name)){res.writeHead(404);res.end();return;}
  let data=await fs.readFile(path.join(root,name));if(name==='bangkok-tokyo-lab.html')data=Buffer.from(data.toString('utf8').replace('href="thailand-weather-lab.html"','href="http://'+host+':8736/'+token+'/thailand-weather-lab.html?mobile=1"'));
  res.writeHead(200,{'Content-Type':files.get(name)});res.end(req.method==='HEAD'?undefined:data);
 }catch{res.writeHead(404);res.end();}
});
server.on('error',e=>{console.error(e.message);process.exitCode=1;});
server.listen(port,host,()=>console.log('Bangkok–Tokyo preview: http://'+host+':'+port+prefix+'bangkok-tokyo-lab.html?mobile=1'));
setTimeout(()=>server.close(()=>process.exit(0)),4*60*60*1000).unref();
