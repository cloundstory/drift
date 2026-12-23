/* Read a saved native rectilinear TMD grid without expanding triangle objects. */
(function(root){
 'use strict';
 function interval(axis,v){if(!Number.isFinite(v)||v<axis[0]||v>axis.at(-1))return -1;let lo=0,hi=axis.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(axis[mid]<=v)lo=mid;else hi=mid;}return Math.min(lo,axis.length-2);}
 function sampler(data,buffer){
  if(data.rows!==data.lats.length||data.cols!==data.lons.length||data.nodeCount!==data.rows*data.cols||buffer.byteLength!==data.nodeCount*4)throw Error('Incomplete native wind hour');
  const values=new DataView(buffer);return p=>{if(!p)return null;const row=interval(data.lats,p.lat),col=interval(data.lons,p.lng);if(row<0||col<0)return null;
   const x=(p.lng-data.lons[col])/(data.lons[col+1]-data.lons[col]),y=(p.lat-data.lats[row])/(data.lats[row+1]-data.lats[row]),a=row*data.cols+col,b=a+1,c=a+data.cols,d=c+1;
   const ids=x+y<=1?[a,b,c]:[b,d,c],weights=x+y<=1?[1-x-y,x,y]:[1-y,x+y-1,1-x],get=component=>ids.reduce((n,id,i)=>n+values.getInt16(id*4+component*2,true)*.036*weights[i],0),e=get(0),n=get(1),spd=Math.hypot(e,n);
   return {e,n,spd,gust:spd,gustKnown:false,rain:0,rainKnown:false,cloud:0,cloudKnown:false};
  };
 }
 function rainSampler(data,buffer){
  if(buffer.byteLength!==data.nodeCount*8||data.nodeCount!==data.rows*data.cols)throw Error('Incomplete rain hour');const values=new DataView(buffer);
  return p=>{const row=interval(data.lats,p?.lat),col=interval(data.lons,p?.lng);if(row<0||col<0)return null;const x=(p.lng-data.lons[col])/(data.lons[col+1]-data.lons[col]),y=(p.lat-data.lats[row])/(data.lats[row+1]-data.lats[row]),a=row*data.cols+col,b=a+1,c=a+data.cols,d=c+1,ids=x+y<=1?[a,b,c]:[b,d,c],weights=x+y<=1?[1-x-y,x,y]:[1-y,x+y-1,1-x];return ids.reduce((n,id,i)=>n+values.getFloat64(id*8,true)*weights[i],0);};
 }
 const api={sampler,rainSampler};if(typeof module==='object'&&module.exports)module.exports=api;else root.DriftNationalWind=api;
})(typeof globalThis==='object'?globalThis:this);
