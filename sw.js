/* Drift offline shell. A new worker waits for open app tabs to close.
   The shell is tied to this build; weather survives shell updates. */
const SHELL_REVISION = 'ec9f165e9729077a7d78cb799e5299f6b41789d666147d8caec27d4c054e51d3';
const BASE = new URL('./', self.location.href);
const OWNER = 'letter-wind:' + BASE.pathname + ':';
const CACHE = OWNER + 'shell-' + SHELL_REVISION;
const WEATHER = OWNER + 'weather-v1';
const INDEX = new URL('index.html', BASE).href;
const MANIFEST = new URL('wind/index.json', BASE).href;
const CLOUDS = new URL('wind/clouds.json', BASE).href;

async function isShell(res){
  if(!res.ok || !/text\/html/i.test(res.headers.get('Content-Type')||'')) return false;
  const body=(await res.clone().text()).replace(/\r\n/g,'\n');
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body));
  return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('')===SHELL_REVISION;
}
self.addEventListener('install', e => {
  e.waitUntil((async()=>{
    const res=await fetch(new Request(INDEX,{cache:'reload'}));
    if(!await isShell(res)) throw Error('Shell does not match worker build');
    const c=await caches.open(CACHE);
    await c.put(INDEX,res);
    // No skipWaiting or page reload: writing/reading continues on the old worker.
  })());
});

async function remember(req,res,wind=false){
  if(!res.ok) return;
  const c=await caches.open(WEATHER);
  await c.put(req,res);
  if(wind){
    // Winds and world clouds are pruned apart, so neither pushes the other out of the offline copy.
    const cloud=k=>/\/clouds-[0-9a-f]{16}\.bin$/.test(new URL(k.url).pathname), mine=cloud(req);
    const keys=(await c.keys()).filter(k=>new URL(k.url).pathname.endsWith('.bin')&&cloud(k)===mine), most=mine?2:4;
    await Promise.all(keys.slice(0,Math.max(0,keys.length-most)).map(k=>c.delete(k)));
  }
}
async function activate(){
  // Recover legacy weather only if the unscoped cache owns our index.
  for(const key of await caches.keys()){
    if(/^letter-wind-v\d+$/.test(key)){
      const old=await caches.open(key);
      if(!await old.match(INDEX)) continue;
      for(const req of await old.keys()){
        const u=new URL(req.url);
        if(u.origin===BASE.origin && u.pathname.startsWith(BASE.pathname+'wind/') &&
           (u.pathname.endsWith('.bin')||u.href===MANIFEST)){
          const res=await old.match(req);if(res?.ok) await remember(req,res,u.pathname.endsWith('.bin'));
        }
      }
      await caches.delete(key);
    }else if(key.startsWith(OWNER+'shell-') && key!==CACHE) await caches.delete(key);
  }
  await self.clients.claim();
}
// A tapped "letter arrived" note brings the open app forward, or opens it.
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window'}).then(cs=>{const c=cs.find(x=>x.url.startsWith(BASE.href));return c?c.focus():self.clients.openWindow(BASE.href);}));
});
self.addEventListener('activate',e=>e.waitUntil(activate()));

async function shell(req){
  try{
    const res=await fetch(req);
    if(!res.ok) throw Error('Shell unavailable');
    // CDN propagation can deliver a different build. Show it online without
    // overwriting the coherent offline fallback for this worker.
    if(await isShell(res)){
      try{const c=await caches.open(CACHE);await c.put(INDEX,res.clone());}catch(e){}
    }
    return res;
  }catch(e){return (await (await caches.open(CACHE)).match(INDEX))||Response.error();}
}
async function weather(req,key,immutable,e){
  let hit;try{hit=await (await caches.open(WEATHER)).match(key);}catch(err){}
  if(immutable&&hit) return hit;
  try{
    const res=await fetch(req);
    if(!res.ok) return hit||res;
    e.waitUntil(remember(key,res.clone(),immutable).catch(()=>{}));
    return res;
  }catch(err){return hit||Response.error();}
}
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET') return;
  const url=new URL(req.url);
  if(url.origin!==BASE.origin || url.searchParams.has('qa')) return;
  const path=url.pathname;
  if(req.mode==='navigate' && (path===BASE.pathname||path===new URL(INDEX).pathname)){
    e.respondWith(shell(req));return;
  }
  if(path===new URL(MANIFEST).pathname){e.respondWith(weather(req,MANIFEST,false,e));return;}
  if(path===new URL(CLOUDS).pathname){e.respondWith(weather(req,CLOUDS,false,e));return;}
  if(path.startsWith(BASE.pathname+'wind/') && /^[a-zA-Z0-9_-]+\.bin$/.test(path.slice((BASE.pathname+'wind/').length))){
    e.respondWith(weather(req,req,true,e));
  }
  // APIs, studies, tools and arbitrary same-origin URLs pass through.
});
