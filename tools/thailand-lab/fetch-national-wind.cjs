'use strict';
// Explicit study capture. The browser only reads saved same-origin artifacts.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const dir=path.join(__dirname,'national-wind'),manifestPath=path.join(dir,'manifest.json'),run='2026100800';
async function main(){
 if(fs.existsSync(manifestPath)&&!process.argv.includes('--refresh')){console.log('Saved national wind exists; zero provider requests.');return;}
 const regional=JSON.parse(fs.readFileSync(path.join(__dirname,'weather-wide-snapshot.json')));if(regional.run!==run)throw Error('Regional forecast run differs');
 fs.mkdirSync(dir,{recursive:true});let attempts=0;
 async function get(url){attempts++;const r=await fetch(url,{signal:AbortSignal.timeout(180000)});if(!r.ok)throw Error('HTTP '+r.status);return r;}
 const listing=await (await get('https://hpc.tmd.go.th/api/download-files?init_time='+run)).json();if(listing.status!=='success')throw Error('Run unavailable');
 let axes,cols,rows,count;const buffers=[],sources=[];
 for(const [component,variable]of ['uw10m','vw10m'].entries()){
  const file=listing.files.find(f=>f.filename===`${variable}.d02.${run}.csv`);if(!file)throw Error('Missing '+variable);
  const url=new URL(file.url,'https://hpc.tmd.go.th');if(url.origin!=='https://hpc.tmd.go.th')throw Error('Unexpected source');
  const response=await get(url.href),decoder=new TextDecoder(),lats=[],lons=[];let text='',indices,node=0,row=0,col=0,lastLon=null,rowLat,bytes=0;
  function line(s){if(!s.trim())return;const cells=s.trim().split(',');if(!indices){indices=regional.times.map(t=>cells.indexOf(t.replace('T','_')+'Z'));if(indices.some(i=>i<2))throw Error('Mismatched hours');return;}
   const lat=Number(cells[0]),lon=Number(cells[1]);if(!Number.isFinite(lat)||!Number.isFinite(lon))throw Error('Invalid coordinates');
   if(lastLon!==null&&lon<lastLon-.5){if(cols===undefined)cols=col;if(col!==cols)throw Error('Ragged row');row++;col=0;}
   if(col===0){rowLat=lat;lats.push(lat);}if(lat!==rowLat)throw Error('Grid is not rectilinear');if(row===0)lons.push(lon);else if(lons[col]!==lon)throw Error('Grid longitude axes differ');
   if(component===1&&(axes.lats[row]!==lat||axes.lons[col]!==lon))throw Error('U/V grids differ');
   if(component===0&&node===0){const total=regional.sources[0].totalGridNodes;if(!Number.isInteger(total)||total<100000)throw Error('Invalid grid size');for(let h=0;h<regional.times.length;h++)buffers.push(Buffer.alloc(total*4));}
   for(let h=0;h<indices.length;h++){const raw=cells[indices[h]],v=Number(raw),q=Math.round(v*100);if(!raw?.trim()||!Number.isFinite(v)||Math.abs(q)>32767||Math.abs(q/100-v)>1e-7)throw Error('Cannot losslessly encode wind');buffers[h].writeInt16LE(q,node*4+component*2);}
   node++;col++;lastLon=lon;
  }
  for await(const chunk of response.body){bytes+=chunk.length;text+=decoder.decode(chunk,{stream:true});let end;while((end=text.indexOf('\n'))>=0){line(text.slice(0,end));text=text.slice(end+1);}}
  text+=decoder.decode();if(text)line(text);if(col!==cols||node!==cols*lats.length)throw Error('Incomplete grid');
  if(component===0){axes={lats,lons};rows=lats.length;count=node;}else if(count!==node)throw Error('Grid sizes differ');
  sources.push({variable,url:url.href,bytes,status:response.status,nodes:node});console.log(JSON.stringify({variable,bytes,nodes:node,rows:lats.length,cols}));
 }
 const hours=buffers.map((buffer,h)=>{const file=`wind-${String(h).padStart(2,'0')}.bin`;fs.writeFileSync(path.join(dir,file),buffer);return {file,bytes:buffer.length,gzipBytes:zlib.gzipSync(buffer).length,sha256:crypto.createHash('sha256').update(buffer).digest('hex')};});
 const manifest={v:1,kind:'tmd-native-wind-grid',model:'WRFDA d02',nominalModelKm:3,run,issued:regional.issued,capturedAt:new Date().toISOString(),httpRequests:attempts,sources,times:regional.times,rows,cols,nodeCount:count,...axes,bounds:{south:axes.lats[0],north:axes.lats.at(-1),west:axes.lons[0],east:axes.lons.at(-1)},encoding:'interleaved signed int16 little-endian U/V, 0.01 m/s; exact CSV values',hours,windLayout:{fieldSpacing:22,fieldNear:9,maxLines:450},rainBounds:regional.bounds,unavailable:['national_rain','gust','cloud_cover']};
 fs.writeFileSync(manifestPath,JSON.stringify(manifest));console.log(JSON.stringify({saved:manifestPath,httpRequests:attempts,upstreamBytes:sources.reduce((n,s)=>n+s.bytes,0),manifestBytes:fs.statSync(manifestPath).size,hourBytes:hours[0].bytes,meanGzipHourBytes:hours.reduce((n,h)=>n+h.gzipBytes,0)/hours.length,nodes:count}));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
