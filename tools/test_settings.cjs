'use strict';
// Settings page: five groups, one place per thing, and the three switches that change behaviour (motion, notify, word filter).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').replace(/\r\n/g,'\n'),sw=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8');
const sheet=id=>{const a=html.indexOf('<section class="sheet" id="'+id+'">');assert(a>0,'sheet '+id);return html.slice(a,html.indexOf('</section>',a));};
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>0&&j>i,a);return html.slice(i,j);};

// ---- structure
const menu=sheet('menu');
assert.deepEqual([...menu.matchAll(/<h3 class="grp">([^<]+)<\/h3>/g)].map(m=>m[1]),['ตัวฉัน','การแสดงผล','จดหมาย','ความเป็นส่วนตัวและข้อมูล','ช่วยเหลือ']);
for(const id of ['mAccount','segScheme','segQuality','segMotion','segWF','segNotify','mRecv','mPrivacy','mData','mInstall','mBug'])assert.equal(menu.split('id="'+id+'"').length,2,id+' is in the menu once');
const where={vault:['vName','vPlace','vOrigin','btnHere'],code:['vCode','btnCode'],privacy:[],data:['vStat','btnExport','btnImport','fileIn','btnWipe']};
for(const [id,ids] of Object.entries(where)){const s=sheet(id);assert(/class="close" data-back>/.test(s),id+' goes back to the menu');
  for(const x of ids){assert(s.includes('id="'+x+'"'),x+' lives in '+id);assert.equal(html.split('id="'+x+'"').length,2,x+' only once');}}
assert(!/btnWipe/.test(sheet('privacy'))&&!/btnWipe/.test(sheet('vault')),'wiping sits with the data, nowhere else');
const p=sheet('privacy');for(const w of ['GitHub','Open-Meteo','OpenStreetMap','IP'])assert(p.includes(w),'privacy names '+w);
assert(!/บัญชี → |ในบัญชีเก็บ|Export JSON|Import JSON/.test(html.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g,'')),'no words point at the old page');

// ---- motion: the device's wish always counts; "less" adds to it
{const mem={},c=vm.createContext({LS:{get:k=>mem[k]??null,set:(k,v)=>{mem[k]=v;return true;}},MOTION_QUERY:{matches:false},set:null,setMotionPreference:v=>{c.set=!!v;},storageNotice(){},document:{querySelectorAll:()=>[]}});
 vm.runInContext(cut("const K_MOTION=","\nif(MOTION_QUERY){"),c);
 c.syncMotion();assert.equal(c.set,false);c.setMotionPref('less');assert.equal(mem['lw.v1.motion'],'less');assert.equal(c.set,true);
 c.setMotionPref('auto');assert.equal(c.set,false);c.MOTION_QUERY.matches=true;c.syncMotion();assert.equal(c.set,true,'device says less: less, whatever is stored');
 mem['lw.v1.motion']='junk';assert.equal(c.motionPref(),'auto');}

// ---- notifications: on only with permission and the wish; phones go through the worker
{const run=async(perm,pref,sw,Ctor=true)=>{const mem=pref==null?{}:{'lw.v1.notify':pref},log=[],toasts=[];
  const N=Ctor===null?undefined:Object.assign(function(t,o){if(!Ctor)throw new TypeError('Illegal constructor');log.push(['new',o.body]);},{permission:perm,requestPermission:async()=>{N.permission=N.next||perm;return N.permission;}});
  const c=vm.createContext({window:{Notification:N},Notification:N,LS:{get:k=>mem[k]??null,set:(k,v)=>{mem[k]=v;return true;}},toast:m=>toasts.push(m),isIOS:()=>false,standalone:()=>false,document:{querySelectorAll:()=>[]},$:()=>({}),
   navigator:sw?{serviceWorker:{getRegistration:async()=>({showNotification:async(t,o)=>{log.push(['sw',o.body]);}})}}:{}});
  vm.runInContext(cut('const K_NOTIFY=','function notifyArrivals('),c);return {c,mem,log,toasts,N};};
 (async()=>{
  let r=await run('granted',null,true);assert(r.c.notifyOn());await r.c.showNote('a');assert.deepEqual(r.log,[['sw','a']]);
  r=await run('granted','0',true);assert(!r.c.notifyOn());await r.c.showNote('a');assert.deepEqual(r.log,[],'switched off stays quiet');
  r=await run('granted',null,false);await r.c.showNote('b');assert.deepEqual(r.log,[['new','b']],'no worker: the plain way');
  r=await run('granted',null,false,false);await r.c.showNote('b');assert.deepEqual(r.log,[],'a phone without a worker does not throw');
  r=await run('default',null,true);assert(!r.c.notifyOn());r.N.next='granted';await r.c.setNotify(true);assert(r.c.notifyOn());assert.equal(r.mem['lw.v1.notify'],'1');await r.c.setNotify(false);assert(!r.c.notifyOn());
  r=await run('denied',null,true);await r.c.setNotify(true);assert(!r.c.notifyOn());assert(r.toasts.length===1,'says why it could not turn on');
  r=await run('x',null,true,null);assert(!r.c.notifyOn());await r.c.setNotify(true);assert.equal(r.toasts.length,1);
  console.log('settings ok');
 })().catch(e=>{console.error(e);process.exit(1);});}
assert(/addEventListener\('notificationclick'/.test(sw),'tapping the note opens the app');

// ---- both new choices travel with the backup and leave with a wipe
{const c=vm.createContext({K:{},DRAFT_KEY:'d',K_ERR:'e'});vm.runInContext(cut('const ARCHIVE_PREFS=','function backupData(')+';this.o={ARCHIVE_PREFS,OWN_KEYS,prefOK};',c);
 for(const k of ['lw.v1.motion','lw.v1.notify']){assert(c.o.ARCHIVE_PREFS.includes(k));assert(c.o.OWN_KEYS.includes(k));}
 assert(c.o.prefOK('lw.v1.motion','less')&&!c.o.prefOK('lw.v1.motion','1')&&c.o.prefOK('lw.v1.notify','0')&&!c.o.prefOK('lw.v1.notify','less')&&c.o.prefOK('lw.v1.scheme','dark')&&c.o.prefOK('lw.v1.quality','low')&&c.o.prefOK('drift.wf','1'));}
// ---- an id used twice silently sends one row's clicks and looks to the other
{const body=html.slice(html.indexOf('<body'),html.indexOf('<script>',html.indexOf('<body'))).replace(/<!--[\s\S]*?-->/g,''),seen=new Set();for(const [,id] of body.matchAll(/\sid="([^"]+)"/g)){assert(!seen.has(id),'id used twice: '+id);seen.add(id);}}
