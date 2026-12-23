'use strict';
// Temporary phone preview: only this study's public assets, read-only, on the LAN.
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const host=process.argv[2],port=Number(process.argv[3]||8736),root=path.resolve(__dirname,'../..');
const octets=(host||'').split('.').map(Number),privateIp=octets.length===4&&octets.every(n=>Number.isInteger(n)&&n>=0&&n<=255)&&
 (octets[0]===10||(octets[0]===192&&octets[1]===168)||(octets[0]===172&&octets[1]>=16&&octets[1]<=31));
if(!privateIp||!Number.isInteger(port)||port<1024||port>65535)throw Error('Use a private LAN IPv4 address and preview port');
const previewToken=process.argv[4]||crypto.randomBytes(18).toString('hex');
if(!/^[a-f0-9]{36}$/.test(previewToken))throw Error('Invalid preview token');
const prefix='/'+previewToken+'/',files=new Map();
files.set('thailand-weather-lab.html','text/html; charset=utf-8');
for(const name of ['map-projection','paper-motion','journey-layout','weather-flow','map-rain','map-wind','frame-profile','national-wind','regional-cache','pencil-wind-ink','map-study'])files.set('tools/thailand-lab/'+name+'.js','text/javascript; charset=utf-8');
for(const name of ['thailand.geojson','weather-snapshot.json','weather-wide-snapshot.json','national-wind/manifest.json','regional-rain/manifest.json'])files.set('tools/thailand-lab/'+name,'application/json; charset=utf-8');
files.set('wind/index.json','application/json; charset=utf-8');
async function start(){
 const man=JSON.parse(await fs.readFile(path.join(root,'wind/index.json'),'utf8'));
 for(const tile of man.tiles){if(!/^[A-Za-z0-9_-]+\.bin$/.test(tile.file))throw Error('Invalid cache file');files.set('wind/'+tile.file,'application/octet-stream');}
 for(const [folder,stem] of [['national-wind','wind'],['regional-rain','rain']])for(let h=0;h<72;h++)files.set('tools/thailand-lab/'+folder+'/'+stem+'-'+String(h).padStart(2,'0')+'.bin','application/octet-stream');
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  try{
   const url=new URL(req.url,'http://'+host),name=url.pathname.slice(prefix.length);
   if(!url.pathname.startsWith(prefix)||!files.has(name)){res.writeHead(404);res.end('Not found');return;}
   let data=await fs.readFile(path.join(root,name));
   // The older study isn't served by this dedicated listener. Keep the phone
   // within the Thailand lab instead of offering a link that cannot open.
   if(name==='thailand-weather-lab.html')data=Buffer.from(data.toString('utf8').replace(/<a href="short-journey-studies\.html"[^>]*>เปิดภาพเดิม<\/a>/,''));
   res.writeHead(200,{'Content-Type':files.get(name)});res.end(req.method==='HEAD'?undefined:data);
  }catch{res.writeHead(404);res.end('Not found');}
 });
 server.on('error',e=>{console.error(e.message);process.exitCode=1;});
 server.listen(port,host,()=>console.log('Drift Thailand phone: http://'+host+':'+port+prefix+'thailand-weather-lab.html'));
 setTimeout(()=>server.close(()=>process.exit(0)),4*60*60*1000).unref();
}
start().catch(e=>{console.error(e.message);process.exitCode=1;});
