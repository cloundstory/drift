const fs=require('fs');
const store=JSON.parse(fs.readFileSync('/tmp/hwt/store.json','utf8'));delete store.FS;delete store.GHR;
const LS={'drift.hand.v1':JSON.stringify(store)};
global.localStorage={getItem:k=>k in LS?LS[k]:null,setItem:(k,v)=>{LS[k]=String(v)}};
const ctxStub=()=>new Proxy({measureText:s=>({width:[...s].length*50,actualBoundingBoxAscent:57,actualBoundingBoxRight:60}),createPattern:()=>'pat',getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(t,k)=>k in t?t[k]:(typeof k==='string'&&/^[a-z]/.test(k)&&!['font','fillStyle','strokeStyle','lineWidth','globalAlpha','lineCap','lineJoin','textBaseline'].includes(k)?()=>{}:t[k]),set:(t,k,v)=>{t[k]=v;return true}});
let errs=[];
function el(tag,attrs={}){
  const e={tag,attrs,dataset:{},style:{},hidden:false,classList:{s:new Set(),add(c){this.s.add(c)},remove(c){this.s.delete(c)},contains(c){return this.s.has(c)}},
    children:[],_html:'',listeners:{},clientWidth:390,clientHeight:420,width:300,height:150,textContent:'',value:'',disabled:false,
    addEventListener(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f)},setAttribute(k,v){this.attrs[k]=v},
    getContext(){return this._ctx||(this._ctx=ctxStub())},setPointerCapture(){},getBoundingClientRect(){return{left:0,top:0,width:390,height:420}},
    querySelector(s){return this.children[0]&&s==='canvas'?this._canvas||(this._canvas=el('canvas')):null},
    closest(s){return this},
    get innerHTML(){return this._html},
    set innerHTML(h){this._html=h;this.children=[...h.matchAll(/<button([^>]*)>/g)].map(m=>{const c=el('button');for(const a of m[1].matchAll(/data-(\w+)="([^"]*)"/g))c.dataset[a[1]]=a[2];c._canvas=el('canvas');c.querySelector=()=>c._canvas;c.closest=()=>c;return c})}};
  return e;
}
const ids={};const get=s=>ids[s]||(ids[s]=el(s));
global.document={querySelector:get,createElement:t=>el(t),documentElement:el('html'),body:el('body'),fonts:{ready:Promise.resolve()}};
global.getComputedStyle=()=>({getPropertyValue:n=>'#333'});
global.window=global;global.devicePixelRatio=2;
global.ResizeObserver=class{observe(){}};global.MutationObserver=class{observe(){}};
global.matchMedia=()=>({addEventListener(){}});
global.addEventListener=()=>{};
process.on('unhandledRejection',e=>{errs.push('rej '+e.stack);});
const src=fs.readFileSync('/tmp/hw_all.js','utf8');
try{eval(src)}catch(e){errs.push('eval '+e.stack)}
const $=get;
(async()=>{
  await new Promise(r=>setTimeout(r,20));
  const step=async(n,f)=>{try{await f()}catch(e){errs.push(n+': '+e.stack.split('\n').slice(0,3).join(' | '))}};
  await step('groups',()=>{for(let i=0;i<7;i++)$('#groups').onclick({target:{closest:()=>({dataset:{g:String(i)}})}})});
  await step('progress',()=>console.log('progress:',$('#progress').textContent));
  await step('letter',()=>$('#tLetter').onclick());
  await new Promise(r=>setTimeout(r,300));
  await step('size',()=>console.log('sizeHead:',$('#sizeHead').textContent,'|',$('#sizeNote').textContent,'\n',$('#bars').innerHTML.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')));
  await step('sample',()=>{$('#samples').onclick({target:{closest:()=>({dataset:{s:'2'}})}})});
  await new Promise(r=>setTimeout(r,300));
  await step('newid',()=>$('#newId').onclick());
  await step('tile',()=>$('#grid').onclick({target:{closest:()=>({dataset:{i:'3'}})}}));
  const pad=$('#pad');
  await step('draw',()=>{const P=(t,x,y)=>pad.listeners[t].forEach(f=>f({pointerId:1,clientX:x,clientY:y,preventDefault(){}}));P('pointerdown',100,200);for(let i=0;i<20;i++)P('pointermove',100+i*5,200+i*3);P('pointerup',200,260);P('pointerdown',50,50);P('pointerup',50,50)});
  await step('after draw',()=>console.log('sChar',$('#sChar').textContent,'pos',$('#sPos').textContent,'slots',$('#slots').children.length));
  await step('undo',()=>$('#sUndo').onclick());
  await step('next',()=>$('#sNext').onclick());
  await step('prev',()=>$('#sPrev').onclick());
  await step('clear',()=>$('#sClear').onclick());
  await step('ghost',()=>$('#sGhost').onclick());
  await step('close',()=>$('#sClose').onclick());
  await step('cleartest',()=>$('#clearTest').onclick());
  await new Promise(r=>setTimeout(r,200));
  await step('missing',()=>{console.log('missingNote',$('#missingNote').textContent.slice(0,80));$('#missing').onclick({target:{closest:()=>({dataset:{k:'0'}})}});console.log('opened',$('#sChar').textContent)});
  await step('fill',()=>$('#fillTest').onclick());
  await new Promise(r=>setTimeout(r,500));
  await step('clearAll',()=>{$('#clearAll').onclick();$('#clearAll').onclick()});
  await new Promise(r=>setTimeout(r,200));
  console.log('stored keys',Object.keys(JSON.parse(LS['drift.hand.v1']).g).length);
  console.log('ERRORS',errs.length?errs:'none');
  process.exit(0);
})();
