'use strict';
// Disposable loopback-only native-app PWA fixtures, separate origin from preview.
// State changes affect only this test server; no real profile or external API.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),port=Number(process.argv[2]||8740);
let version='A',down=false;
const app=fs.readFileSync(path.join(root,'index.html'),'utf8');
const fixtureFetch=`<script>
const fixtureFetch=window.fetch.bind(window);window.fetch=async(input,opts)=>{
const u=new URL(typeof input==='string'?input:input.url,location.href);
if(u.origin!==location.origin){
const time=Array.from({length:96},(_,i)=>new Date(Date.now()+i*3600000).toISOString().slice(0,16));
const hourly={time,wind_speed_10m:time.map(()=>12),wind_direction_10m:time.map(()=>210),precipitation:time.map(()=>0),wind_gusts_10m:time.map(()=>18),weather_code:time.map(()=>0),pressure_msl:time.map(()=>1013)};
const n=(u.searchParams.get('latitude')||'').split(',').length;
return new Response(JSON.stringify(u.hostname==='api.open-meteo.com'?(n===1?{hourly}:Array.from({length:n},()=>({hourly}))):{results:[],address:{city:'Fixture'}}));
}return fixtureFetch(input,opts);};
</script>`;
const shell=v=>app.replace('<script>',fixtureFetch+'<script>')+'\n<!-- PWA synthetic build '+v+' -->\n';
const digest=s=>crypto.createHash('sha256').update(s.replace(/\r\n/g,'\n')).digest('hex');
http.createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1:'+port);
 const send=(status,type,body)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body);};
 if(u.pathname==='/control'&&req.method==='POST'){
   if(req.headers.origin!=='http://127.0.0.1:'+port)return send(403,'text/plain','Fixture origin only');
   let body='';req.on('data',b=>{body+=b;if(body.length>100)req.destroy();});req.on('end',()=>{
     if(body==='A'||body==='B'){version=body;down=false;}else if(body==='down')down=true;else if(body==='up')down=false;else return send(400,'text/plain','Unknown fixture command');
     send(200,'application/json',JSON.stringify({version,down}));
   });return;
 }
 if(req.method!=='GET')return send(405,'text/plain','Read-only fixture');
 if(u.pathname==='/')return send(200,'text/html; charset=utf-8',fs.readFileSync(path.join(__dirname,'pwa-browser-qa.html')));
 if(u.pathname==='/study-storage.js')return send(200,'text/javascript',fs.readFileSync(path.join(__dirname,'study-storage.js')));
 if(u.pathname==='/pwa/sw.js')return send(200,'text/javascript',fs.readFileSync(path.join(root,'sw.js'),'utf8').replace(/const SHELL_REVISION = '[^']+';/,"const SHELL_REVISION = '"+digest(shell(version))+"';"));
 if(down&&u.pathname.startsWith('/pwa/'))return send(503,'text/plain','Synthetic server unavailable');
 if(u.pathname==='/pwa/'||u.pathname==='/pwa/index.html')return send(200,'text/html; charset=utf-8',shell(version));
 if(u.pathname==='/pwa/wind/index.json')return send(200,'application/json',fs.readFileSync(path.join(root,'wind/index.json')));
 if(/^\/pwa\/wind\/[\w-]+\.bin$/.test(u.pathname)){
   const file=path.join(root,'wind',path.basename(u.pathname));if(fs.existsSync(file))return send(200,'application/octet-stream',fs.readFileSync(file));
 }
 send(404,'text/plain','Fixture not found');
}).listen(port,'127.0.0.1',()=>console.log('PWA fixture: http://127.0.0.1:'+port));
