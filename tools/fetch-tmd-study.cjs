'use strict';
// Explicit public bulk capture; never invoked by the viewer.
const fs=require('node:fs'),path=require('node:path');
const out=path.join(__dirname,'fixtures','tmd-bangkok-ayutthaya.json');
async function main(){
 if(fs.existsSync(out)&&!process.argv.includes('--refresh')){console.log('Using saved TMD capture; no network.');return;}
 const run='2026100800',bounds={south:13.0,north:15.1,west:99.5,east:101.6};
 const base='https://hpc.tmd.go.th',listResponse=await fetch(`${base}/api/download-files?init_time=${run}`,{signal:AbortSignal.timeout(20000)});
 if(!listResponse.ok)throw Error('Listing HTTP '+listResponse.status);
 const listing=await listResponse.json();if(listing.status!=='success')throw Error('Unavailable model run');
 const sources=[],records=[];
 for(const variable of ['uw10m','vw10m','p1h']){
  const file=listing.files.find(f=>f.filename===`${variable}.d02.${run}.csv`);
  if(!file)throw Error('Missing '+variable);
  const url=new URL(file.url,base).href,response=await fetch(url,{signal:AbortSignal.timeout(120000)});
  if(!response.ok)throw Error(variable+' HTTP '+response.status);
  const decoder=new TextDecoder(),nodes=[],values=[];let buffer='',times=null,row=0,col=0,previousLon=null,bytes=0,total=0;
  function line(text){
   if(!text.trim())return;const cells=text.trim().split(',');
   if(!times){if(cells[0]!=='lat'||cells[1]!=='lon')throw Error('Unexpected CSV header');times=cells.slice(2);return;}
   const lat=Number(cells[0]),lng=Number(cells[1]);if(!Number.isFinite(lat)||!Number.isFinite(lng))throw Error('Invalid coordinate');
   if(previousLon!==null&&lng<previousLon-.5){row++;col=0;}
   if(lat>=bounds.south&&lat<=bounds.north&&lng>=bounds.west&&lng<=bounds.east){
    const raw=cells.slice(2),nums=raw.map(Number);if(raw.some(v=>!v.trim())||nums.length!==times.length||nums.some(v=>!Number.isFinite(v)||Math.abs(v)>1000))throw Error('Missing or invalid '+variable+' data');
    nodes.push({lat,lng,row,col});values.push(nums);
   }
   previousLon=lng;col++;total++;
  }
  for await(const chunk of response.body){bytes+=chunk.length;buffer+=decoder.decode(chunk,{stream:true});let index;while((index=buffer.indexOf('\n'))>=0){line(buffer.slice(0,index));buffer=buffer.slice(index+1);}}
  buffer+=decoder.decode();if(buffer)line(buffer);
  sources.push({variable,url,bytes,status:response.status,totalGridNodes:total});records.push({nodes,values,times});
  console.log(JSON.stringify({variable,bytes,retained:nodes.length,total,hours:times.length,rows:row+1}));
 }
 const [u,v,rain]=records;
 if(u.nodes.length<1000||JSON.stringify(u.nodes)!==JSON.stringify(v.nodes)||JSON.stringify(u.nodes)!==JSON.stringify(rain.nodes))throw Error('Unaligned native grids');
 const times=u.times.filter(t=>v.times.includes(t)&&rain.times.includes(t));if(times.length!==72)throw Error('Expected complete 72-hour common forecast');
 const nodeMap=new Map(u.nodes.map((p,i)=>[p.row+':'+p.col,i])),triangles=[];
 for(let i=0;i<u.nodes.length;i++){const p=u.nodes[i],b=nodeMap.get(p.row+':'+(p.col+1)),c=nodeMap.get((p.row+1)+':'+p.col),d=nodeMap.get((p.row+1)+':'+(p.col+1));if([b,c,d].every(Number.isInteger)){triangles.push([i,b,c],[b,d,c]);}}
 if(triangles.length<u.nodes.length)throw Error('Native grid topology not established');
 const slices=times.map(t=>{const ui=u.times.indexOf(t),vi=v.times.indexOf(t),ri=rain.times.indexOf(t);return {u:u.values.map(a=>a[ui]),v:v.values.map(a=>a[vi]),rain:rain.values.map(a=>{if(a[ri]<0)throw Error('Negative rain');return a[ri];})};});
 const data={v:2,kind:'tmd-native-grid',provider:'กรมอุตุนิยมวิทยา (TMD)',model:'WRFDA d02',nominalModelKm:3,run,issued:'2026-10-08T00:00:00Z',capturedAt:new Date().toISOString(),bounds,center:{lat:14.05,lng:100.55},requestedLocations:u.nodes.length,httpRequests:4,sources,times:times.map(t=>t.replace('_','T').replace('Z','')),points:u.nodes,triangles,slices,units:{u:'m/s',v:'m/s',rain:'mm/hour'},unavailable:['gust','cloud_cover'],interpolation:'native-mesh barycentric; no weather extrapolation'};
 fs.writeFileSync(out,JSON.stringify(data));console.log(JSON.stringify({saved:out,nodes:data.points.length,triangles:triangles.length,hours:times.length,bytes:fs.statSync(out).size,maxRain:Math.max(...slices.map(s=>Math.max(...s.rain)))}));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
