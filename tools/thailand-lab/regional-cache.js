/* Study adapter for the existing compressed regional cache. No provider calls. */
(function(root){
 'use strict';
 const COUNTRY={south:5.222946,north:20.776825,west:96.8385,east:105.98346};
 function metadata(man,tile,now=new Date().toISOString()){
  const t=tile||man?.tiles?.find(t=>t.la0<=COUNTRY.south&&t.la1>=COUNTRY.north&&t.lo0<=COUNTRY.west&&t.lo1>=COUNTRY.east);
  if(!man||man.v<2||!t||!(/^[A-Za-z0-9_-]+\.bin$/.test(t.file))||![4,6].includes(t.nv||4)||
   !['nx','ny','slices'].every(k=>Number.isInteger(t[k])&&t[k]>1)||t.nx*t.ny>20000||t.slices>96||
   !['step','stepH','la0','la1','lo0','lo1'].every(k=>Number.isFinite(t[k]))||t.step<=0||t.stepH<=0)throw Error('แคชอากาศเดิมไม่ครบ');
  const start=Date.parse(t.t0+'Z');if(!Number.isFinite(start))throw Error('เวลาแคชไม่ถูกต้อง');
  return {kind:'open-meteo-regional-cache',model:'Open-Meteo · แคชเดิม',run:man.issued,capturedAt:now,issued:man.issued,tile:t,
   bounds:{...COUNTRY},center:{lat:13.756,lng:100.501},nodeCount:t.nx*t.ny,spacingKm:t.step*111.195,
   times:Array.from({length:t.slices},(_,i)=>new Date(start+i*t.stepH*3600000).toISOString().slice(0,16)),
   windLayout:{fieldSpacing:24,fieldNear:12,maxLines:360},expectedBytes:(t.nv||4)*t.slices*t.nx*t.ny};
 }
 async function inflate(raw,expected){
  if(expected>16*1024*1024)throw Error('แคชใหญ่เกินขอบเขต');
  const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(),out=new Uint8Array(expected);let offset=0;
  try{while(true){const {value,done}=await reader.read();if(done)break;if(offset+value.length>expected)throw Error('ขนาดแคชไม่ถูกต้อง');out.set(value,offset);offset+=value.length;}}
  finally{await reader.cancel();reader.releaseLock();}
  if(offset!==expected)throw Error('อ่านแคชได้ไม่ครบ');return out;
 }
 function sampler(data,bytes,h){
  const t=data.tile,n=t.nx*t.ny;if(bytes.length!==data.expectedBytes||!Number.isInteger(h)||h<0||h>=t.slices)throw Error('แคชหรือเวลาพยากรณ์ไม่ครบ');
  // Convert the meteorological "from" direction into speed-weighted travel vectors.
  // Blending vectors avoids angle wraparound and artificial speed at opposing winds.
  const east=new Float32Array(n),north=new Float32Array(n),rain=new Float32Array(n);
  const at=(v,i)=>bytes[(v*t.slices+h)*n+i];
  for(let i=0;i<n;i++){const speed=at(0,i)*2,angle=at(1,i)*5.625*Math.PI/180;east[i]=-Math.sin(angle)*speed;north[i]=-Math.cos(angle)*speed;rain[i]=at(2,i)*.1;}
  return p=>{
   if(!p||![p.lat,p.lng].every(Number.isFinite)||p.lat<t.la0||p.lat>t.la1||p.lng<t.lo0||p.lng>t.lo1)return null;
   const x=Math.min(t.nx-1,(p.lng-t.lo0)/t.step),y=Math.min(t.ny-1,(p.lat-t.la0)/t.step),x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(t.nx-1,x0+1),y1=Math.min(t.ny-1,y0+1),fx=x-x0,fy=y-y0;
   const ids=[y0*t.nx+x0,y0*t.nx+x1,y1*t.nx+x0,y1*t.nx+x1],weights=[(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy];let e=0,northward=0,r=0,gust=0,prs=0,pw=0;
   for(let k=0;k<4;k++){const i=ids[k],w=weights[k];e+=east[i]*w;northward+=north[i]*w;r+=rain[i]*w;gust+=at(3,i)*2*w;if((t.nv||4)>=6&&at(5,i)>0){prs+=(870+at(5,i))*w;pw+=w;}}
   const near=ids[weights.indexOf(Math.max(...weights))];
   return {e,n:northward,spd:Math.hypot(e,northward),rain:r,rainKnown:true,gust,weatherCode:(t.nv||4)>=6?at(4,near):null,pressure:pw?prs/pw:null};
  };
 }
 const api={metadata,inflate,sampler,COUNTRY};if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftRegionalCache=api;
})(typeof globalThis==='object'?globalThis:this);
