'use strict';
// Execute the real worker with isolated CacheStorage/network fixtures.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const digest=s=>crypto.createHash('sha256').update(s.replace(/\r\n/g,'\n')).digest('hex');
function fixture(body='<html>Drift fixture</html>',scope='/drift/'){
  const base='https://fixture.test'+scope,maps=new Map(),handlers={},deleted=[],calls=[];
  let network=async()=>new Response(body,{headers:{'Content-Type':'text/html'}}),claim=0,skip=0,blocked=false;
  const key=q=>new URL(typeof q==='string'?q:q.url,base).href;
  const cache=name=>{
    if(!maps.has(name))maps.set(name,new Map());const m=maps.get(name);
    return {put:async(q,r)=>m.set(key(q),r.clone()),match:async q=>m.get(key(q))?.clone(),
      keys:async()=>[...m.keys()].map(url=>new Request(url)),delete:async q=>m.delete(key(q))};
  };
  const context=vm.createContext({URL,Request,Response,TextEncoder,Uint8Array,crypto:crypto.webcrypto,
    fetch:async q=>{calls.push(key(q));return network(q);},
    caches:{open:async n=>{if(blocked)throw Error('Synthetic cache unavailable');return cache(n);},keys:async()=>[...maps.keys()],delete:async n=>{deleted.push(n);return maps.delete(n);}},
    self:{location:{href:base+'sw.js'},clients:{claim:async()=>claim++},skipWaiting:()=>skip++,addEventListener:(n,f)=>handlers[n]=f}});
  vm.runInContext(source.replace(/const SHELL_REVISION = '[^']+';/,"const SHELL_REVISION = '"+digest(body)+"';"),context);
  async function event(name){let job;handlers[name]({waitUntil:p=>job=p});await job;}
  async function get(url,mode='cors',method='GET'){
    let response;const jobs=[];handlers.fetch({request:{url:new URL(url,base).href,method,mode},respondWith:p=>response=p,waitUntil:p=>jobs.push(p)});
    const res=await response;await Promise.all(jobs);return res;
  }
  return {base,body,maps,deleted,calls,cache,context,event,get,setNetwork:f=>network=f,setBlocked:v=>blocked=v,claim:()=>claim,skip:()=>skip,
    shell:()=>vm.runInContext('CACHE',context),weather:()=>vm.runInContext('WEATHER',context)};
}
async function run({write=true}={}){
  const tests=[];const test=async(name,fn)=>{await fn();tests.push(name);};
  await test('embedded native shell and worker SHA match, including CRLF transport',async()=>{
    const html=fs.readFileSync(path.join(root,'index.html'),'utf8');assert.equal(source.match(/const SHELL_REVISION = '([^']+)'/)[1],digest(html));
    const f=fixture('<html>\nDrift\n</html>');f.setNetwork(async()=>new Response(f.body.replace(/\n/g,'\r\n'),{headers:{'Content-Type':'text/html'}}));await f.event('install');
    assert(await f.cache(f.shell()).match(f.base+'index.html'));
  });
  await test('install rejects missing, erroneous or mismatched shell without destroying old shell',async()=>{
    for(const response of [new Response('bad',{status:503}),new Response('wrong',{headers:{'Content-Type':'text/html'}}),new Response('<html>Drift fixture</html>',{headers:{'Content-Type':'text/plain'}})]){
      const f=fixture();await f.cache('letter-wind:/drift/:shell-old').put(f.base+'index.html',new Response('old'));
      f.setNetwork(async()=>response);await assert.rejects(()=>f.event('install'));assert.equal(f.deleted.length,0);assert.equal(f.maps.has(f.shell()),false);
    }
  });
  await test('installation waits for existing clients and never forces a reload',async()=>{
    const f=fixture();await f.event('install');assert.equal(f.skip(),0);assert.equal(f.claim(),0);
  });
  await test('offline and HTTP 503 navigation recover canonical shell for root, query and incoming fragment',async()=>{
    const f=fixture();await f.event('install');
    for(const network of [async()=>{throw Error('offline');},async()=>new Response('down',{status:503})]){
      f.setNetwork(network);for(const url of ['./','index.html?from=link#rSYNTHETIC'])assert.equal(await (await f.get(url,'navigate')).text(),f.body);
    }
    assert.equal(f.maps.get(f.shell()).size,1);
  });
  await test('a CDN build mismatch is shown online but cannot overwrite coherent offline shell',async()=>{
    const f=fixture();await f.event('install');f.setNetwork(async()=>new Response('new build',{headers:{'Content-Type':'text/html'}}));
    assert.equal(await (await f.get('./','navigate')).text(),'new build');f.setNetwork(async()=>{throw Error('offline');});
    assert.equal(await (await f.get('./','navigate')).text(),f.body);
  });
  await test('weather remains available across shell activation and cache ownership is scoped',async()=>{
    const f=fixture();await f.event('install');await f.cache('letter-wind:/drift/:shell-old').put(f.base+'index.html',new Response('old'));
    await f.cache('letter-wind:/another/:shell-old').put('https://fixture.test/another/index.html',new Response('another'));
    await f.cache('unrelated-cache').put(f.base+'private',new Response('untouched'));
    await f.cache(f.weather()).put(f.base+'wind/th.bin?v=1',new Response('wind'));
    await f.event('activate');assert.deepEqual(f.deleted,['letter-wind:/drift/:shell-old']);assert.equal(f.claim(),1);
    f.setNetwork(async()=>{throw Error('offline');});assert.equal(await (await f.get('wind/th.bin?v=1')).text(),'wind');
  });
  await test('world clouds work offline, and neither they nor the winds push the other out',async()=>{
    const f=fixture(),id=i=>String(i).repeat(16);let n=0;f.setNetwork(async()=>new Response('r'+(++n)));
    for(let i=1;i<=4;i++)await f.get('wind/th-'+id(i)+'.bin');
    for(let i=1;i<=3;i++)await f.get('wind/clouds-'+id(i)+'.bin');
    await f.get('wind/clouds.json');
    const kept=[...f.maps.get(f.weather()).keys()].map(u=>u.split('/').pop());
    assert.equal(kept.filter(k=>k.startsWith('th-')).length,4);
    assert.deepEqual(kept.filter(k=>k.startsWith('clouds-')),['clouds-'+id(2)+'.bin','clouds-'+id(3)+'.bin']);
    f.setNetwork(async()=>{throw Error('offline');});
    assert.equal(await (await f.get('wind/clouds.json')).text(),'r8');assert.equal(await (await f.get('wind/clouds-'+id(3)+'.bin')).text(),'r7');
  });
  await test('legacy owned weather migrates, private/query pages and unrelated legacy cache are excluded',async()=>{
    const f=fixture();const old=f.cache('letter-wind-v2');await old.put(f.base+'index.html',new Response('old shell'));
    await old.put(f.base+'index.html?private=SYNTHETIC',new Response('private'));await old.put(f.base+'wind/index.json',new Response('manifest'));
    for(let i=0;i<7;i++)await old.put(f.base+'wind/th.bin?v='+i,new Response('wind'+i));
    await f.cache('letter-wind-v1').put('https://fixture.test/another/index.html',new Response('different app'));
    await f.event('activate');assert.deepEqual(f.deleted,['letter-wind-v2']);assert.equal(f.maps.get(f.weather()).size,5);
    assert(![...f.maps.get(f.weather()).keys()].some(k=>k.includes('private')));
  });
  await test('wind binary is cache first, bounded to four versions, errors do not poison it',async()=>{
    const f=fixture();f.setNetwork(async q=>new Response(new URL(q.url||q,f.base).search));
    for(let i=0;i<9;i++)await f.get('wind/th.bin?v='+i);assert.equal(f.maps.get(f.weather()).size,4);
    const before=f.calls.length;assert.equal(await (await f.get('wind/th.bin?v=8')).text(),'?v=8');assert.equal(f.calls.length,before);
    f.setNetwork(async()=>new Response('bad',{status:500}));assert.equal((await f.get('wind/th.bin?v=bad')).status,500);assert.equal(f.maps.get(f.weather()).size,4);
  });
  await test('manifest is network first with canonical bounded key and error/offline fallback',async()=>{
    const f=fixture();let n=0;f.setNetwork(async()=>new Response('manifest'+(++n)));
    assert.equal(await (await f.get('wind/index.json?v=1')).text(),'manifest1');assert.equal(await (await f.get('wind/index.json?v=2')).text(),'manifest2');
    for(const network of [async()=>new Response('bad',{status:500}),async()=>{throw Error('offline');}]){
      f.setNetwork(network);assert.equal(await (await f.get('wind/index.json')).text(),'manifest2');
    }assert.equal(f.maps.get(f.weather()).size,1);
  });
  await test('APIs, study/QA, sibling app, tool, private URL and non-GET requests bypass cache',async()=>{
    const f=fixture();for(const url of ['https://api.open-meteo.com/v1/forecast','../another/','../index.html','cinematic-letter-studies.html','tools/pwa-qa.html','index.html?qa=pwa','secret?token=SYNTHETIC'])assert.equal(await f.get(url,'navigate'),undefined);
    assert.equal(await f.get('index.html','navigate','POST'),undefined);assert.equal(f.calls.length,0);assert.equal(f.maps.size,0);
  });
  await test('unavailable CacheStorage does not prevent online weather fetch',async()=>{
    const f=fixture();f.setBlocked(true);f.setNetwork(async()=>new Response('live fixture'));assert.equal(await (await f.get('wind/index.json')).text(),'live fixture');
  });
  await test('installed app identity and launch URL stay in its directory and omit incoming/private query or fragment',async()=>{
    const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),at=html.indexOf('(function(){',html.indexOf('/* PWA:'));
    const code=html.slice(at,html.indexOf('})();',at)+5);
    for(const href of ['https://fixture.test/drift/index.html?from=link#rSYNTHETIC','https://fixture.test/drift/?token=SYNTHETIC#pSYNTHETIC']){
      let blob;const FixtureURL=class extends URL{static createObjectURL(b){blob=b;return 'blob:fixture';}};
      const ctx=vm.createContext({URL:FixtureURL,Blob,ICON192:'data:fixture',ICON512:'data:fixture',ICONMSK:'data:fixture',location:new URL(href),
        document:{createElement:()=>({}),head:{appendChild(){}}},window:{isSecureContext:true},navigator:{},DRIFT_IS_STUDY:true});
      vm.runInContext(code,ctx);const m=JSON.parse(await blob.text());assert.equal(m.start_url,'https://fixture.test/drift/');assert.equal(m.id,m.start_url);assert.equal(m.scope,m.start_url);
    }
  });
  const report={date:new Date().toISOString(),scope:'Real worker functions; synthetic CacheStorage/network only, no physical device',passed:true,tests};
  if(write)fs.writeFileSync(path.join(root,'PWA_OFFLINE_TESTS.json'),JSON.stringify(report,null,2)+'\n');return report;
}
if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run,fixture};
