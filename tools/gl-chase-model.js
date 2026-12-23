/* WebGL2 chase scene (phase 2): what the horizon holds for a letter's weather. Pure data, no GPU. */
(function(root){
 'use strict';
 // Cloud layers. Bases are fractions of chaseD() as in the paper study's hb(); mid is new (small cumulus shapes, type 2, at mid height).
 const CLOUD_LAYERS={low:{types:[0,1,2],base:[.07,.14]},mid:{types:[2],base:[.30,.42]},high:{types:[3],base:[1.45,1.85]},giant:{types:[4],base:[.07,.14]}};
 // The paper stays below the lowest cloud base, as a fraction of chaseD().
 const PAPER_ALT_MAX=.05;
 // weather_code lives in leg[8]; old links lack it. Read it directly (letterState turns a missing code into 0). No data = 2.
 function codeOf(leg){ const c=leg&&leg[8]; return typeof c==='number'&&isFinite(c)?c:2; }
 function horizonSky(leg){
  const code=codeOf(leg);
  const rain=(code>=45&&code<=67)||(code>=80&&code<=82);
  const storm=code>=95&&code<=99;
  let cumulus=[4,8],overcast=.25;
  if(code<=1){ cumulus=[0,2]; overcast=0; }
  else if(code===3){ cumulus=[8,12]; overcast=.85; }
  else if(rain){ cumulus=[6,10]; overcast=.7; }
  else if(storm){ cumulus=[4,8]; overcast=.6; }
  return {code,cumulus,overcast,rain,giants:storm?(code===99?2:1):0,flash:storm};
 }
 function chaseScene(L,st,condition){
  const leg=L&&L.lg?L.lg[st.legIdx]:undefined, c=condition||{};
  return {prog:st.prog,parked:!!st.parked,sky:horizonSky(leg),wet:c.wet||0,crease:c.crease||0,storm:!!st.parked&&!(st.sev===0&&(st.wc===45||st.wc===48))};
 }
 const api={horizonSky,chaseScene,CLOUD_LAYERS,PAPER_ALT_MAX};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DriftChaseModel=api;
})(typeof globalThis!=='undefined'?globalThis:this);
