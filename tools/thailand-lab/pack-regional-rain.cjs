'use strict';
// Repackage the existing capture; no external requests and no invented rain.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const d=JSON.parse(fs.readFileSync(path.join(__dirname,'weather-wide-snapshot.json'))),dir=path.join(__dirname,'regional-rain');fs.mkdirSync(dir,{recursive:true});
const lats=[...new Set(d.points.map(p=>p.lat))].sort((a,b)=>a-b),lons=[...new Set(d.points.map(p=>p.lng))].sort((a,b)=>a-b);
if(lats.length*lons.length!==d.points.length)throw Error('Rain grid is not rectangular');
const rows=lats.length,cols=lons.length,index=new Map(d.points.map((p,i)=>[p.lat+':'+p.lng,i]));
const hours=d.slices.map((slice,h)=>{const bytes=Buffer.alloc(rows*cols*8);for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){const i=index.get(lats[row]+':'+lons[col]);if(i===undefined||!Number.isFinite(slice.rain[i])||slice.rain[i]<0)throw Error('Missing rain');bytes.writeDoubleLE(slice.rain[i],(row*cols+col)*8);}const file=`rain-${String(h).padStart(2,'0')}.bin`;fs.writeFileSync(path.join(dir,file),bytes);return {file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};});
const manifest={kind:'tmd-native-regional-rain',run:d.run,times:d.times,rows,cols,nodeCount:d.points.length,lats,lons,bounds:d.bounds,hours,encoding:'float64 little-endian rainfall mm/hour; exact existing capture values',externalRequests:0};
fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest));console.log(JSON.stringify({hours:hours.length,nodes:manifest.nodeCount,hourBytes:hours[0].bytes,manifestBytes:fs.statSync(path.join(dir,'manifest.json')).size,externalRequests:0}));
