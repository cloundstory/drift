'use strict';
// node tools/test_journey_edges.cjs : both ends of a letter can round to the same 0.1° point, and a
// recipient can share the sender's name. Neither may lose a letter or open it early.
const {sandbox:s,memory,downloads,html}=require('./audit_phase0.cjs');
const vm=require('node:vm'),assert=require('node:assert/strict');
const ev=code=>vm.runInContext(code,s);
// the sky rules and the sun they ask about live outside the core the audit VM loads
s.DriftSkyTrials=require('./sky-trials.js');
if(ev('typeof sunAt')==='undefined') ev(html.slice(html.indexOf('function sunAt(ms){'),html.indexOf('let SUN_MS=null;')));
let failed=0;
async function test(name,fn){
  try{ await fn(); console.log('ok   '+name); }
  catch(e){ failed++; console.log('FAIL '+name+'\n     '+String(e.message||e).split('\n').join('\n     ')); }
}
ev(`var edge={
  trip(A,B,w,ct,sky,id){
    const pts=wfPoints(A,B), dist=gcDist(A,B);
    const time=Array.from({length:96},(_,i)=>new Date(Date.now()+i*3600000).toISOString().slice(0,16));
    const all=v=>time.map(()=>v);
    const hourly={time,wind_speed_10m:all(w.spd),wind_direction_10m:all(200),precipitation:all(w.pre),
      wind_gusts_10m:all(w.gst),weather_code:all(w.wc),pressure_msl:all(w.prs)};
    const wx=pts.map(()=>({hourly}));
    const sim=sky?simulateSky(pts,wx,dist,ct,id,Date.now()):simulate(pts,wx,dist,ct,id);
    const rec={id,f:{n:'ก',la:A.lat,lo:A.lng,p:'ที่เดิม'},t:{n:'ข',la:B.lat,lo:B.lng,p:'ที่เดิม'},
      s:Date.now(),th:sim.total,ct,lg:sim.legs,lo:sim.lost,wf:sim.wf,bd:'ข้อความ'};
    if(sim.sk) rec.sk=sim.sk;
    return rec;
  }
}`);
const WEATHER={calm:{spd:8,pre:0,gst:14,wc:1,prs:1012},gusty:{spd:30,pre:1,gst:70,wc:63,prs:1008},
  storm:{spd:60,pre:8,gst:120,wc:99,prs:975}};
const TOWNS=[[13.7,101.1],[13.8,100.5],[18.8,99],[7,100.5],[16.4,102.8],[14.9,102.1],[0,0],[51.5,-0.1],[-33.9,151.2]];
const here=v=>JSON.parse(JSON.stringify(v)); // values from the VM realm, comparable with deepEqual
const stored=()=>{ ev('LIST_CACHE.clear()'); return here(ev('store.letters()')); };
const raw=(extra={})=>Object.assign({id:'old-zero',f:{n:'ก',la:13.7,lo:101.1},t:{n:'ข',la:13.7,lo:101.1},
  s:s.Date.now()-3600000,th:0,ct:0,lg:Array.from({length:12},()=>[0,0,8,200,0,0,0,14,0]),lo:-1,bd:'ข้อความเดิม'},extra);

(async()=>{
  await test('a trip between the same coarse point takes time and can be read back',()=>{
    const bad=[];
    for(const [lat,lng] of TOWNS) for(const [name,w] of Object.entries(WEATHER)) for(const ct of [0,2]) for(const sky of [false,true]){
      s.args={A:{lat,lng},B:{lat,lng},w,ct,sky,id:`same-${lat}-${lng}-${name}-${ct}`};
      const ok=ev(`(()=>{const r=edge.trip(args.A,args.B,args.w,args.ct,args.sky,args.id);
        return !!sanitizeRec(r)&&r.lg.every(l=>l[0]>0)&&r.lg.reduce((n,l)=>n+l[0],0)>=.45;})()`);
      if(!ok) bad.push(`${lat},${lng} ${name} ct${ct}${sky?' sky':''}`);
    }
    assert.equal(bad.length,0,bad.length+' trips rejected or too short, e.g. '+bad.slice(0,3).join(' | '));
  });

  await test('releasing such a trip keeps the letter in the list',()=>{
    memory.clear();
    s.args={A:{lat:13.7,lng:101.1},B:{lat:13.7,lng:101.1},w:WEATHER.calm};
    assert.equal(ev(`saveReleasedRecord(edge.trip(args.A,args.B,args.w,0,true,'kept'))`),true);
    assert.deepEqual(stored().map(l=>[l.id,l.dir]),[['kept','out']]);
  });

  await test('a record the reader would drop is never reported as saved',()=>{
    memory.clear();
    s.args=raw({id:'unreadable',t:{n:'ข',la:18.8,lo:99},th:5});
    assert.equal(ev('saveReleasedRecord(args)'),false);
    assert.equal(stored().length,0);
    assert.equal(memory.has(ev('K.LETTERS')),false,'storage must not be written');
  });

  await test('a zero-time letter written before the fix is read again',()=>{
    memory.clear();
    memory.set(ev('K.LETTERS'),JSON.stringify([raw({dir:'out'}),
      raw({id:'old-held',th:2,lg:Array.from({length:12},(_,i)=>[0,i===3?2:0,8,200,0,4,1,60,0])})]));
    const list=stored();
    assert.deepEqual(list.map(l=>l.id),['old-zero','old-held']);
    for(const l of list){
      assert(l.lg.every(g=>g[0]>0),'every leg takes time');
      const total=l.lg.reduce((n,g)=>n+g[0]+g[1],0);
      assert(Math.abs(total-l.th)<=.15,'th matches the legs');
    }
    assert(list[0].th>=.45&&list[0].th<=.6,'about half an hour: '+list[0].th);
    assert(Math.abs(list[1].th-list[0].th-2)<=.01,'the wait is kept: '+list[1].th);
    s.args=list[0];
    assert.deepEqual(here(ev('sanitizeRec(args).lg')),list[0].lg,'reading it twice changes nothing');
  });

  await test('every other broken timing is still rejected',()=>{
    for(const bad of [raw({t:{n:'ข',la:18.8,lo:99}}),raw({th:100}),
        raw({th:6,lg:[[6,0,8,200,0,0,0,14,0],[0,0,8,200,0,0,0,14,0]]})]){
      s.args=bad;
      assert.equal(ev('sanitizeRec(args)'),null,JSON.stringify([bad.th,bad.t.la,bad.lg[0]]));
    }
  });

  await test('a link from someone with my name is an incoming letter',async()=>{
    memory.clear(); ev('LIST_CACHE.clear()');
    ev(`store.setMe({name:'มะลิ',lat:13.7,lng:100.5})`);
    s.args={id:'namesake',f:{n:'มะลิ',la:18.8,lo:99},t:{n:'มะลิ',la:13.7,lo:100.5},s:s.Date.now(),th:8,ct:0,
      lg:[[8,0,12,180,0,0,0,18,0]],lo:-1,bd:'ยังไม่ถึง'};
    const got=await ev(`(async()=>{const l=await ingest(await packPayload(args));
      return {dir:l.dir,arrived:letterState(l,Date.now()).arrived};})()`);
    assert.deepEqual({...got},{dir:'in',arrived:false});
  });

  await test('my own letter opened again stays mine',async()=>{
    memory.clear(); ev('LIST_CACHE.clear()');
    s.args={A:{lat:13.7,lng:100.5},B:{lat:18.8,lng:99},w:WEATHER.calm};
    const dir=await ev(`(async()=>{const r=edge.trip(args.A,args.B,args.w,0,false,'mine');
      saveReleasedRecord(r); return (await ingest(await packPayload(r))).dir;})()`);
    assert.equal(dir,'out');
    assert.equal(stored().length,1);
  });

  await test('the one-letter file arrives as incoming, even for a namesake',async()=>{
    memory.clear(); ev('LIST_CACHE.clear()');
    ev(`store.setMe({name:'มะลิ',lat:13.7,lng:100.5})`);
    s.args={id:'by-file',f:{n:'มะลิ',la:18.8,lo:99},t:{n:'มะลิ',la:13.7,lo:100.5},s:s.Date.now(),th:8,ct:0,
      lg:[[8,0,12,180,0,0,0,18,0]],lo:-1,bd:'x',dir:'out'};
    ev('exportOne(args)'); // the sender saves the file that replaces a broken link
    s.file=JSON.parse(await downloads.at(-1).blob.text());
    assert.equal(ev('importArchive(file).added'),1);
    assert.deepEqual(stored().map(l=>[l.id,l.dir]),[['by-file','in']]);
  });

  console.log(failed?failed+' failed':'all passed');
  process.exitCode=failed?1:0;
})();
