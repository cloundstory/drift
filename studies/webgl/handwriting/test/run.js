const m=require('/tmp/hw_core.js');const fs=require('fs');
const st=JSON.parse(fs.readFileSync('/tmp/hwt/store.json','utf8'));
const FM={fs:st.FS,ghr:st.GHR};
const core=m.makeCore(st,FM,s=>[...s].length*.45);
const seg=new Intl.Segmenter('th',{granularity:'word'});
const text=process.argv[2], id=process.argv[3]||'K7Q2', maxW=+(process.argv[4]||12);
const L=core.typeset(text,id,maxW,seg);
const out={lines:L.lines.map(ln=>ln.map(({it,x})=>({x,font:it.font||null,notes:it.hand?it.hand.notes:null,pieces:it.hand?it.hand.pieces.map(p=>({c:p.c,i:p.i,ox:p.ox,oy:p.oy,jit:p.jit,s:st.g[p.c][p.i].s})):null}))),missing:[...L.missing],handN:L.handN,fontN:L.fontN,picks:L.pickLog.map(p=>p.join(''))};
fs.writeFileSync('/tmp/hwt/layout.json',JSON.stringify(out));
// encoding
const used=[...L.used.keys()].map(c=>[c,core.variants(c)]);
const e=core.encode(used);const back=core.decode(e);
let maxErr=0;for(const[c,vs]of used)vs.forEach((i,k)=>st.g[c][i].s.forEach((s,j)=>s.forEach((v,q)=>maxErr=Math.max(maxErr,Math.abs(v-back[c][k].s[j][q])))));
const zlib=require('zlib');const d=zlib.deflateRawSync(Buffer.from(e),{level:6});
const all=core.encode(m.ALL.filter(c=>core.has(c)).map(c=>[c,core.variants(c)]));
console.log(JSON.stringify({chars:[...text].length,used:used.length,raw:e.length,deflate:d.length,b64:Math.ceil(d.length*4/3),maxErr,allRaw:all.length,allDef:zlib.deflateRawSync(Buffer.from(all)).length,textB:Buffer.byteLength(text),missing:out.missing,handN:L.handN,fontN:L.fontN,lines:L.lines.length}));
