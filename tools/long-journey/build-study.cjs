'use strict';
// Reproducible isolated copy. Thailand lab / production sources are read only.
const fs=require('node:fs');
const crypto=require('node:crypto'),baselineFile=__dirname+'/source-baseline.json';
if(!fs.existsSync(baselineFile))fs.writeFileSync(baselineFile,JSON.stringify(['index.html','thailand-weather-lab.html',...['map-study','map-wind','map-rain','pencil-wind-ink','paper-motion','journey-layout','regional-cache'].map(n=>'tools/thailand-lab/'+n+'.js')].map(file=>({file,sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')})),null,2));
const original=fs.readFileSync('index.html','utf8'),raw=original.match(/const COAST_RAW='([^']+)'/)[1],alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const coast=raw.split('|').map(r=>Array.from({length:r.length/4},(_,i)=>[(alphabet.indexOf(r[i*4])*64+alphabet.indexOf(r[i*4+1]))*.25-180,(alphabet.indexOf(r[i*4+2])*64+alphabet.indexOf(r[i*4+3]))*.25-90]));
// Preserve complete land polygons and clip at render time; do not bridge coasts
// by dropping offscreen vertices from a ring.
const rings=coast.filter(r=>r.some(([lng,lat])=>lng>=90&&lng<=152&&lat>=4&&lat<=46));
fs.writeFileSync(__dirname+'/east-asia.geojson',JSON.stringify({type:'Feature',properties:{name:'East Asia',source:'Original Drift coastline / Natural Earth 110m, simplified 0.35°, quantized 0.25°',sourceFile:'index.html COAST_RAW'},geometry:{type:'MultiPolygon',coordinates:rings.map(r=>[r])}}));
let wind=fs.readFileSync('tools/thailand-lab/map-wind.js','utf8').replace('bounds,fieldSpacing,fieldNear,maxLines=150','bounds,fieldSpacing,fieldNear,geometryScale=3.3666666666666667,maxLines=150').replace('scale=bounds?3.3666666666666667:camera.scale','scale=bounds?geometryScale:camera.scale');
fs.writeFileSync(__dirname+'/map-wind.js',wind);
const rain=fs.readFileSync('tools/thailand-lab/map-rain.js','utf8').replace('scale/3)),0,4)', 'scale/3)),0,8)');
fs.writeFileSync(__dirname+'/map-rain.js',rain);
let source=fs.readFileSync('tools/thailand-lab/map-study.js','utf8');
source=source.replace("routes={province:{lat:14.353,lng:100.568,name:'อยุธยา'},near:{lat:13.86,lng:100.515,name:'นนทบุรี'}}", "routes={tokyo:{lat:35.6762,lng:139.6503,name:'โตเกียว'}}");
source=source.replace("let area=['local','wide','country'].includes(params.get('area'))?params.get('area'):'cache'", "let area='cache'");
source=source.replace("const points=which==='country'?polygons.flatMap(p=>p.flat()).map(c=>geo.project({lng:c[0],lat:c[1]})):[geo.project(A),geo.project(B())];", "const region=data?.bounds||{south:8,north:42,west:94,east:146};const points=which==='country'?[geo.project({lat:region.south,lng:region.west}),geo.project({lat:region.north,lng:region.east})]:which==='letter'?[geo.project(journeyState?.position||A)]:journey?.points.map(geo.project)||[geo.project(A),geo.project(B())];");
source=source.replace("which==='country'?1:120", "which==='letter'?650:which==='country'?1:120");
source=source.replace("{south:13.2,north:14.9,west:99.9,east:101.2},fieldSpacing:6,fieldNear:3,maxLines:90", "{south:12,north:16,west:99,east:103},fieldSpacing:30,fieldNear:15,geometryScale:.8,maxLines:55");
source=source.replace("fetch('wind/index.json')", "fetch('tools/long-journey/weather-index.json')");
source=source.replace('DriftRegionalCache.metadata(JSON.parse(text))', "DriftRegionalCache.metadata(JSON.parse(text),JSON.parse(text).tiles[0]);snapshot.bounds={south:8,north:42,west:94,east:146};snapshot.center=geo.mix(A,B(),.5);snapshot.windLayout={fieldSpacing:160,fieldNear:80,geometryScale:.20,maxLines:260}");
source=source.replace('maxLines:260},raw=', 'maxLines:260};const raw=');
source=source.replace("fetch('wind/'+snapshot.tile.file", "fetch('tools/long-journey/'+snapshot.tile.file");
source=source.replace("fetch('tools/thailand-lab/thailand.geojson')", "fetch('tools/long-journey/east-asia.geojson')");
source=source.replaceAll("ประเทศไทย · กรุงเทพฯ → ", "ระยะไกล · กรุงเทพฯ → ");
source=source.replace("'ลมและฝนจากแคชเดิม · เกลี่ยภาพจากจุดห่างประมาณ 111 กม.'", "'ลมและฝนตลอดเส้นทาง · ข้อมูลบันทึกไว้ครั้งเดียว'");
source=source.replace("'แคชเดิม Open-Meteo · ชุด '", "'Open-Meteo · บันทึก '");
source=source.replace("' · พยากรณ์ทุก 3 ชั่วโมง · ภาพศึกษา ไม่ดึงอากาศสด'", "' · พยากรณ์ทุก 3 ชั่วโมง · เวลาแสดงเป็นเวลาไทย'");
source=source.replaceAll("new Date(t+'Z')", "new Date(t.endsWith('Z')?t:t+'Z')");
source=source.replace("(playing?' · เร่งเวลา 120 เท่า':'')", "(playing?' · เร่งเวลา 600 เท่า':'')").replace('DriftShortLayout.previewHours(dt)', 'DriftShortLayout.previewHours(dt)*5').replace('DriftShortLayout.previewSeconds(journey),previewRate:DriftShortLayout.PREVIEW_RATE', 'DriftShortLayout.previewSeconds(journey)/5,previewRate:DriftShortLayout.PREVIEW_RATE*5');
source=source.replace('clamp(view.scale*factor,.08,22)', 'clamp(view.scale*factor,.025,5)');
source=source.replace('paper.presentation(view.scale)', 'paper.presentation(view.scale*4)');
source=source.replace("ctx.save();ctx.clip(outline,'evenodd');drawRain()", "ctx.save();ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();drawRain()");
source=source.replace("ctx.save();ctx.clip(outline,'evenodd');drawSupportWind(pose);ctx.restore();", "drawSupportWind(pose);");
source=source.replace("const outline=path();ctx.fillStyle", "const outline=path();ctx.fillStyle=dark?'#2a353b':'#eeeee7';ctx.fillRect(0,0,width,height);ctx.fillStyle");
source=source.replace("+' · '+Math.round(journey.hours*60)+' นาที'", "+' · '+(journey.hours<3?Math.round(journey.hours*60)+' นาที':Math.floor(journey.hours)+' ชม. '+Math.round((journey.hours%1)*60)+' นาที')");
// Large-scale overview uses the same pencil passages without forcing the
// wind clock's old km-to-screen conversion onto this new geographic scale.
source=source.replace('DriftPencilWindInk.stepClock(windClock,dt,view.scale)', 'DriftPencilWindInk.stepClock(windClock,dt,view.scale*3.3666666666666667/.20)');
source=source.replace('scale=cached?.camera.scale||view.scale;', 'scale=(cached?.camera.scale||view.scale)*3.3666666666666667/.20;');
source=source.replace('const route={p:journeyState.position};', "if(mode==='letter'&&!drag&&!view.target)view.center=geo.project(journeyState.position);const route={p:journeyState.position};");
source=source.replace('let frameCosts={}', 'let followAnchor=null;let frameCosts={}');
source=source.replace('async function buildStreams(camera=view){', 'async function buildStreams(camera=view){followAnchor={...camera.center};');
source=source.replace('const route={p:journeyState.position};', "if(mode==='letter'&&!geometryPending&&followAnchor&&Math.hypot(view.center.x-followAnchor.x,view.center.y-followAnchor.y)*view.scale>40)buildStreams();const route={p:journeyState.position};");
source=source.replace("const key=[renderRevision,width", "if(mode==='letter'&&playing&&renderCache&&renderCache.revision===renderRevision&&Math.hypot(view.center.x-renderCache.camera.center.x,view.center.y-renderCache.camera.center.y)*view.scale<12)return renderCache;const key=[renderRevision,width");
source=source.replace('renderCache={key,hatch:', 'renderCache={key,revision:renderRevision,hatch:');
source=source.replace('view.scale,view.center.x,view.center.y,dark,pencilInk,uncached,playing', "view.scale,mode==='letter'?'follow':view.center.x,mode==='letter'?'follow':view.center.y,dark,pencilInk,uncached,playing");
source=source.replace('if(profile){profile.reset();lastProfileSamples=-1;', "if(profile&&!(mode==='letter'&&playing)){profile.reset();lastProfileSamples=-1;");
source=source.replace('!drag&&!geometryPending&&!reduced&&sample)recordProfile', "!drag&&(!geometryPending||(mode==='letter'&&playing))&&!reduced&&sample)recordProfile");
source=source.replace("windMotion:{style:'moving-pencil-wake'", "study:'bangkok-tokyo',windMotion:{style:'moving-pencil-wake'");
const start=source.indexOf(' async function savedHour('),end=source.indexOf(' function weatherOptions(',start);
source=source.slice(0,start)+`
 async function updateWeather(){
  const revision=++weatherRevision,selectedHour=Number($('#weatherHour').value);geometryRevision++;geometryPending=true;setPlaying(false);
  try{hour=selectedHour;sample=DriftRegionalCache.sampler(data,data.values,hour);rebuildJourney();buildTile();buildStreams(view.target||view);$('#error').hidden=true;
   $('#description').textContent='ลมและฝนตลอดเส้นทาง · '+$('#weatherHour').selectedOptions[0].textContent+' ไทย · อากาศช่วงเดียวกันตลอดเที่ยว';wake();
  }catch(e){if(revision!==weatherRevision)return;geometryPending=false;$('#error').hidden=false;$('#error').textContent=e.message;wake();}
 }
 async function loadWeather(){
  if(weatherCache.has('cache'))return weatherCache.get('cache');
  const r=await fetch('tools/long-journey/weather-index.json');if(!r.ok)throw Error('อ่านแคชเส้นทางไม่ได้');const text=await r.text(),manifest=JSON.parse(text);cacheReads.requests++;cacheReads.bytes+=new TextEncoder().encode(text).length;
  const snapshot=DriftRegionalCache.metadata(manifest,manifest.tiles[0]);snapshot.bounds={south:8,north:42,west:94,east:146};snapshot.center=geo.mix(A,B(),.5);snapshot.windLayout={fieldSpacing:160,fieldNear:80,geometryScale:.20,maxLines:260};
  const raw=await fetch('tools/long-journey/'+snapshot.tile.file);if(!raw.ok)throw Error('อ่านค่าพยากรณ์ไม่ได้');const bytes=await raw.arrayBuffer();cacheReads.requests++;cacheReads.bytes+=bytes.byteLength;
  snapshot.values=await DriftRegionalCache.inflate(bytes,snapshot.expectedBytes);weatherCache.set('cache',snapshot);return snapshot;
 }
`+source.slice(end);
source=source.replace("$('#coverage').onchange=async()=>", "$('#coverage').disabled=true;$('#coverage').onchange=async()=>");
source=source.replace(/\$\('#sourceDescription'\)\.textContent=[^\n]*\n/, "const credit=document.createElement('a');credit.href='https://open-meteo.com/';credit.textContent='Open-Meteo';credit.target='_blank';credit.rel='noopener';$('#sourceDescription').replaceChildren(credit,document.createTextNode(' · บันทึก '+format(snapshot.issued)+' · พยากรณ์ทุก 3 ชั่วโมง · เวลาไทย'));\n");
fs.writeFileSync(__dirname+'/study.js',source);
let html=fs.readFileSync('thailand-weather-lab.html','utf8');
html=html.replaceAll('Drift · ห้องทดลองประเทศไทย','Drift · กรุงเทพฯ–โตเกียว').replaceAll('ประเทศไทย · กรุงเทพฯ → อยุธยา','ระยะไกล · กรุงเทพฯ → โตเกียว');
html=html.replace('แคชเดิม Open-Meteo · ทดลองเส้นลมดินสอบนแผนที่ประเทศไทย','Open-Meteo · ข้อมูลพยากรณ์บันทึกไว้ครั้งเดียว');
html=html.replace('ข้อมูลOpen-Meteo', 'Open-Meteo');
html=html.replace('>ทั้งประเทศไทย<','>เอเชียตะวันออก<').replace('>ซูมแนวเดินทาง<','>ทั้งเส้นทาง<');
html=html.replace('<option value="province" selected>กรุงเทพ → อยุธยา</option><option value="near">กรุงเทพ → นนทบุรี</option>', '<option value="tokyo" selected>กรุงเทพ → โตเกียว</option>');
html=html.replace('<label>ข้อมูลอากาศ', '<label hidden style="display:none">ข้อมูลอากาศ');
html=html.replace('<button id="theme"', '<button data-map-view="letter" aria-pressed="false">ใกล้จดหมาย</button><button id="theme"');
html=html.replaceAll('แผนที่ประเทศไทย','แผนที่เอเชียตะวันออก').replace('ประเทศไทย · แผนที่แบน','กรุงเทพฯ–โตเกียว · ฝากไปกับสายลม').replace('ข้อมูลอากาศรอบกรุงเทพฯ–อยุธยา','ลมและฝนตลอดเส้นทาง');
html=html.replace('src="tools/thailand-lab/map-wind.js"','src="tools/long-journey/map-wind.js"').replace('src="tools/thailand-lab/map-rain.js"','src="tools/long-journey/map-rain.js"').replace('src="tools/thailand-lab/map-study.js"','src="tools/long-journey/study.js"');
html=html.replace('href="short-journey-studies.html"','href="thailand-weather-lab.html"').replace('>เปิดภาพเดิม<','>ทดลองไทย<');
html=html.replace('</style>', '#description{font-size:11px;line-height:1.5}.caption{max-width:55%}.caption strong{font-size:14px}#sourceDescription a{color:inherit}.mobile .caption strong{font-size:14px}</style>');
fs.writeFileSync('bangkok-tokyo-lab.html',html);
console.log(JSON.stringify({created:'bangkok-tokyo-lab.html',coastRings:rings.length,coastPoints:rings.flat().length,originalsEdited:false}));
