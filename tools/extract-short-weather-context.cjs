'use strict';
// Copy actual decoded native cache samples for this dated study; no network.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const root=path.join(__dirname,'..'),man=JSON.parse(fs.readFileSync(path.join(root,'wind/index.json'),'utf8')),tile=man.tiles[0];
const bytes=zlib.inflateSync(fs.readFileSync(path.join(root,'wind',tile.file))),plane=tile.nx*tile.ny;
if(bytes.length!==tile.nv*tile.slices*plane)throw Error('Invalid native cache');
const size=8,lat0=10.5,lng0=97,step=1,points=[],slices=[];
for(let i=0;i<size;i++)for(let j=0;j<size;j++)points.push({lat:lat0+i,lng:lng0+j});
const at=(v,t,p)=>bytes[(v*tile.slices+t)*plane+Math.round((p.lat-tile.la0)/tile.step)*tile.nx+Math.round((p.lng-tile.lo0)/tile.step)];
for(let t=0;t<tile.slices;t++)slices.push(points.map(p=>{
 const spd=at(0,t,p)*2,a=(at(1,t,p)*5.625+180)*Math.PI/180;
 return {e:+(Math.sin(a)*spd).toFixed(4),n:+(Math.cos(a)*spd).toFixed(4),spd,gust:at(3,t,p)*2,rain:+(at(2,t,p)*.1).toFixed(5)};
}));
const start=Date.parse(tile.t0+':00Z'),times=Array.from({length:tile.slices},(_,i)=>new Date(start+i*tile.stepH*3600000).toISOString().slice(0,16));
const data={v:1,kind:'saved-native-cache',provider:'Open-Meteo',model:'native-best-match-cache',issued:man.issued+'Z',cloudAvailable:false,sourceGridKm:111,httpRequests:0,size,lat0,lng0,step,points,times,slices};
fs.writeFileSync(path.join(__dirname,'fixtures/short-weather-context.json'),JSON.stringify(data));console.log(JSON.stringify({points:points.length,source:man.issued,first:times[0],last:times.at(-1),externalRequests:0}));
