'use strict';
// Cloud over the whole globe (?gl=1): the file on disk, the loader in the app, and the renderer that shapes it.
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const GLG=require('./gl-globe.js'),html=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n');
const N=360*181;
(async()=>{
  // The published pair: name, size and checksum agree, and it unpacks to one world.
  const real=JSON.parse(fs.readFileSync('wind/clouds.json','utf8')),file=fs.readFileSync('wind/'+real.file);
  assert.equal(crypto.createHash('sha256').update(file).digest('hex'),real.sha256);assert.equal(real.file,'clouds-'+real.sha256.slice(0,16)+'.bin');
  assert.equal(file.length,real.bytes);assert.equal(zlib.inflateSync(file).length,N/2);

  // The loader, cut out of the app.
  const src=html.slice(html.indexOf('const WORLD_CLOUDS='),html.indexOf('/* แผ่นที่ละเอียดที่สุดที่ครอบทุกจุด'));
  const hour=3600000,now=Date.UTC(2026,11,23,12);let clock=now;
  const rig=(man,body)=>{
    const asked=[];clock=now;
    const c=vm.createContext({Math,Uint8Array,Blob,DecompressionStream,Error,isFinite,Promise,Date:{now:()=>clock,parse:Date.parse},WCACHE:{DIR:'wind/'},
      T:0,REDUCED:false,selected:null,GLOBE_WX:{},clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),
      requestData:async(u,o,bin)=>{asked.push(u);const r=bin?body():man();if(r instanceof Error)throw r;return r;},
      readBounded:async(s,max)=>{const b=new Uint8Array(await new Response(s).arrayBuffer());if(b.length>max)throw Error('data too large');return b;}});
    vm.runInContext(src+';this.X=WORLD_CLOUDS;this.go=worldClouds;this.load=loadWorldClouds;',c);c.asked=asked;return c;
  };
  const raw=new Uint8Array(N/2);raw[0]=0xF3;raw[N/2-1]=0x0A;
  const good={v:1,valid:'2026-12-23T09:00',nx:360,ny:181,file:'clouds-0123456789abcdef.bin'},pack=()=>new Uint8Array(zlib.deflateSync(raw));
  { const c=rig(()=>good,pack);await c.load();
    assert.equal(c.X.px.length,N);assert.deepEqual([c.X.px[0],c.X.px[1],c.X.px[N-2],c.X.px[N-1]],[255,51,0,170],'first cell in the high half');
    await c.load();assert.equal(c.asked.length,3,'the same map is not fetched twice'); }
  for(const bad of [{...good,file:'../x.bin'},{...good,v:2},{...good,nx:10},{...good,valid:'soon'}]){
    const c=rig(()=>bad,pack);await assert.rejects(()=>c.load());assert.equal(c.asked.length,1);assert.equal(c.X.px,null); }
  { const c=rig(()=>good,()=>new Uint8Array(zlib.deflateSync(new Uint8Array(100))));await assert.rejects(()=>c.load(),/size/);assert.equal(c.X.px,null); }
  { const c=rig(()=>good,pack);await c.load();clock=now+22*hour;await c.load();assert.equal(c.X.px,null,'a map more than 24 h old is taken away, not shown as today'); }

  // Every frame: nothing until the map is shaped, then a fade; a still globe keeps one key.
  const settle=()=>new Promise(r=>setTimeout(r,60));
  { let no=0;const r={cloudMap:()=>no},c=rig(()=>good,pack);
    assert.equal(c.go(r),null);c.go(r);await settle();assert.equal(c.asked.length,2,'one load at a time');
    assert.equal(c.go(r),null,'still being shaped');no=1;c.T=5;assert.equal(c.go(r).k,0);c.T=5.45;assert.equal(c.go(r).k,.5);c.T=9;
    const a=c.go(r);c.T=20;assert.equal(a.k,1);assert.equal(c.go(r).key,a.key,'still globe, same key');
    // the letter's own sheet comes first round the chosen letter, and only while it is being drawn
    c.selected='L1';const fld=(v,empty=false)=>({mid:{x:0,y:0,z:1},e1:{x:1,y:0,z:0},e2:{x:0,y:1,z:0},half:.1,empty,px:new Uint8Array(16).fill(v)}),fr=c.GLOBE_WX={id:'L1',on:true,f:{T:20,field:fld(200),from:null,mix:.5,letter:{x:0,y:0,z:1}}};
    const near=c.go(r);assert.equal(near.keep.a,.5);assert.notEqual(near.key,a.key);assert.equal(near.keep.px[0],200,'the letter hands its map to the one sheet');
    assert.equal(c.go(r).key,near.key,'nothing moved, same key');
    fr.f.letter={x:.1,y:0,z:.99};assert.notEqual(c.go(r).key,near.key,'the letter moved: the clouds open round it');
    fr.f={...fr.f,field:fld(100),from:fld(200)};const turn=c.go(r);assert.equal(turn.keep.a,1);assert.equal(turn.keep.px[0],150,'half way from one map to the next');
    assert.equal(c.go(r).keep.px,turn.keep.px,'worked out once');fr.f={...fr.f,mix:1};assert.equal(c.go(r).keep.px[0],100);
    fr.f={...fr.f,field:fld(0,true),from:null};assert.equal(c.go(r).keep.a,1,'a clear sky over the letter still sets the size of the heaps');
    c.T=21;assert.equal(c.go(r).keep,null,'letter has landed: the clouds close again');
    clock=now+31*60000;c.go(r);await settle();assert.equal(c.asked.length,3,'looks for a newer map after half an hour'); }
  { const c=rig(()=>Error('offline'),pack),r={cloudMap:()=>assert.fail('no map to shape')};
    assert.equal(c.go(r),null);await settle();c.go(r);await settle();assert.equal(c.asked.length,1,'waits before trying again');
    clock+=6*60000;c.go(r);await settle();assert.equal(c.asked.length,2); }

  // The renderer: one band a frame, the old map stays until the new one is whole, a failure only costs the clouds.
  const fake=(over={})=>{const calls=[];return new Proxy({},{get(o,k){if(k==='calls')return calls;if(k in over)return over[k];if(typeof k!=='string')return undefined;if(/^[A-Z0-9_]+$/.test(k))return k.length;
    if(/^get(Shader|Program)Parameter$/.test(k))return ()=>true;if(k==='getError')return ()=>0;return (...a)=>{calls.push([k,...a]);return {};};}});};
  const make=gl=>GLG.create({getContext:()=>gl,addEventListener(){}},{coastOut:[],coastIn:[],coastSea:[],marks:[]});
  { const gl=fake(),R=make(gl),one=new Uint8Array(N),two=new Uint8Array(N),draws=()=>gl.calls.filter(c=>c[0]==='drawArrays').length;
    gl.calls.length=0;for(let i=1;i<16;i++){assert.equal(R.cloudMap(one),0);assert.equal(draws(),i+1,'one band a frame, and the lobes once');}
    assert.equal(R.cloudMap(one),1);const bands=gl.calls.filter(c=>c[0]==='scissor').map(c=>c[2]);assert.deepEqual(bands,[...Array(16)].map((_,i)=>i*64),'the bands cover the map');
    R.cloudMap(one);assert.equal(draws(),17,'then nothing more to do');
    assert.equal(R.cloudMap(two),1,'old clouds while the new map is shaped');for(let i=0;i<14;i++)R.cloudMap(two);assert.equal(R.cloudMap(two),2); }
  { const warn=console.warn;let said=0;console.warn=()=>said++;let on=false;const gl=fake({createFramebuffer(){if(on)throw Error('no memory');return {};}}),R=make(gl);on=true;
    assert.equal(R.cloudMap(new Uint8Array(N)),0);assert.equal(R.cloudMap(new Uint8Array(N)),0);console.warn=warn;assert.equal(said,1,'told once, globe goes on');assert.equal(R.lost,false); }

  // One sheet: the letter's map goes up once, and the letter's own canvas then keeps only what falls.
  { const src=fs.readFileSync('tools/gl-globe.js','utf8');assert.equal(src.split('oneSheet(').length,3,'one cloud painter, with or without a letter');
    assert(/only:!!WORLD_CLOUDS\.no/.test(html),'offline (no world map) the letter keeps its whole sheet'); }

  // Only behind ?gl=1, and the source is credited there.
  assert(/glSlot\.r&&typeof worldClouds==='function'\?worldClouds\(glSlot\.r\):null/.test(html));
  assert(html.includes('html:not(.gl) .gl-only{display:none}')&&/class="gl-only">[^]{0,80}NOAA GFS/.test(html));
  const yml=fs.readFileSync('.github/workflows/wind.yml','utf8').replace(/\r\n/g,'\n');
  assert(/continue-on-error: true\n\s+run: python tools\/fetch_clouds\.py/.test(yml)&&yml.indexOf('fetch_clouds.py')>yml.indexOf('fetch_wind.py')&&yml.indexOf('fetch_clouds.py')<yml.indexOf('git add wind/'),'clouds after wind, before the commit, and never block it');
  console.log('world clouds ok');
})().catch(e=>{console.error(e);process.exitCode=1;});
