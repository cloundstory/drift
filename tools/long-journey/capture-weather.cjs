'use strict';
// Human-authorized one-shot capture. Viewers never call a weather provider.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const dir=__dirname,output=path.join(dir,'weather-index.json');
if(fs.existsSync(output)){console.log('Saved Bangkok–Tokyo cache already exists; no provider request.');process.exit(0);}
async function capture(){
 const bounds={south:8,north:42,west:94,east:146},step=2,nx=27,ny=18,points=[];
 for(let row=0;row<ny;row++)for(let col=0;col<nx;col++)points.push({lat:bounds.south+row*step,lng:bounds.west+col*step});
 const url=new URL('https://api.open-meteo.com/v1/forecast');
 for(const [key,value]of Object.entries({latitude:points.map(p=>p.lat).join(','),longitude:points.map(p=>p.lng).join(','),hourly:'wind_speed_10m,wind_direction_10m,precipitation,wind_gusts_10m,weather_code,pressure_msl',wind_speed_unit:'kmh',forecast_days:3,timezone:'UTC',cell_selection:'nearest'}))url.searchParams.set(key,value);
 console.log(JSON.stringify({phase:'capturing once',httpRequests:1,locations:points.length,forecastDays:3,variables:6,automaticRetries:0}));
 const response=await fetch(url,{signal:AbortSignal.timeout(90000)});if(!response.ok)throw Error('Capture failed: HTTP '+response.status+' '+(await response.text()).slice(0,250));
 const rows=await response.json();if(!Array.isArray(rows)||rows.length!==points.length)throw Error('Incomplete forecast batch');
 const hours=rows[0].hourly.time;if(hours.length!==72)throw Error('Unexpected forecast horizon');
 const times=hours.filter((_,i)=>i%3===0),n=points.length,nv=6,values=Buffer.alloc(n*times.length*nv),keys=['wind_speed_10m','wind_direction_10m','precipitation','wind_gusts_10m','weather_code','pressure_msl'];
 let clipped=0;const enc=value=>{const v=Math.round(value);if(v<0||v>255)clipped++;return Math.max(0,Math.min(255,v));};
 for(let p=0;p<n;p++){
  const h=rows[p].hourly;if(JSON.stringify(h.time)!==JSON.stringify(hours))throw Error('Forecast times differ across batch');
  for(let s=0;s<times.length;s++){
   const v=keys.map(k=>h[k]?.[s*3]);if(!v.every(Number.isFinite))throw Error('Missing weather value');
   const packed=[v[0]/2,((v[1]%360)+360)%360/5.625,v[2]*10,v[3]/2,v[4],v[5]-870];
   for(let layer=0;layer<nv;layer++)values[(layer*times.length+s)*n+p]=enc(packed[layer]);
  }
 }
 const compressed=zlib.deflateSync(values),capturedAt=new Date().toISOString(),tile={id:'bangkok-tokyo',file:'weather.bin',la0:bounds.south,la1:bounds.north,lo0:bounds.west,lo1:bounds.east,step,nx,ny,t0:times[0],stepH:3,slices:times.length,nv,bytes:compressed.length,calls:points.length};
 const manifest={v:3,issued:capturedAt,capturedAt,provider:'Open-Meteo',model:'best_match',httpRequests:1,requestedLocations:n,estimatedWeightedCalls:n,forecastDays:3,variables:keys,cellSelection:'nearest',clippedValues:clipped,bounds,tiles:[tile],sourceUrl:'https://open-meteo.com/en/docs',billingSourceUrl:'https://open-meteo.com/en/pricing',returnedPoints:rows.map(r=>({lat:r.latitude,lng:r.longitude}))};
 fs.writeFileSync(path.join(dir,tile.file),compressed);fs.writeFileSync(output,JSON.stringify(manifest));
 console.log(JSON.stringify({saved:output,capturedAt,compressedBytes:compressed.length,decodedBytes:values.length,locations:n,slices:times.length,clippedValues:clipped}));
}
capture().catch(e=>{console.error(e.message);process.exitCode=1;});
