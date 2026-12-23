'use strict';
// Explicit, one-shot study capture. Rendering never runs this script.
const fs=require('node:fs'),path=require('node:path');
const out=path.join(__dirname,'fixtures','short-weather-snapshot.json');
if(fs.existsSync(out)&&!process.argv.includes('--refresh')){
 console.log('Using saved study snapshot; no provider request.');process.exit(0);
}
async function main(){
 const size=9,lat0=13.59,lng0=100.08,step=.1125,points=[];
 for(let i=0;i<size;i++)for(let j=0;j<size;j++)points.push({lat:+(lat0+i*step).toFixed(4),lng:+(lng0+j*step).toFixed(4)});
 const url=new URL('https://api.open-meteo.com/v1/forecast');
 for(const [k,v]of Object.entries({latitude:points.map(p=>p.lat).join(','),longitude:points.map(p=>p.lng).join(','),hourly:'wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,cloud_cover',models:'ecmwf_ifs',wind_speed_unit:'kmh',forecast_days:2,timezone:'UTC'}))url.searchParams.set(k,v);
 const response=await fetch(url,{signal:AbortSignal.timeout(45000)});
 if(!response.ok)throw Error('Forecast capture failed: HTTP '+response.status);
 const rows=await response.json();if(!Array.isArray(rows)||rows.length!==points.length)throw Error('Incomplete batch');
 const times=rows[0].hourly.time;
 const slices=times.map((time,t)=>rows.map(row=>{
  const h=row.hourly,spd=h.wind_speed_10m[t],dir=h.wind_direction_10m[t],gust=h.wind_gusts_10m[t],rain=h.precipitation[t],cloud=h.cloud_cover[t];
  if(![spd,dir,gust,rain,cloud].every(Number.isFinite))throw Error('Missing weather sample');
  const a=(dir+180)*Math.PI/180;
  return {e:+(Math.sin(a)*spd).toFixed(4),n:+(Math.cos(a)*spd).toFixed(4),spd,gust,rain,cloud};
 }));
 const data={v:1,kind:'forecast-snapshot',provider:'Open-Meteo',model:'ecmwf_ifs',nominalModelKm:9,capturedAt:new Date().toISOString(),httpRequests:1,requestedLocations:points.length,estimatedWeightedCalls:points.length,size,lat0,lng0,step,points,returnedPoints:rows.map(r=>({lat:r.latitude,lng:r.longitude})),times,slices,units:rows[0].hourly_units};
 fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(data));
 console.log(JSON.stringify({saved:path.relative(process.cwd(),out),locations:points.length,times:times.length,maxRain:Math.max(...slices.flat().map(s=>s.rain)),capturedAt:data.capturedAt}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
