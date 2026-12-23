/* Study: cloud over the whole world on the globe. patch(src) takes tools/gl-globe.js and returns the study version, as DriftGLGlobeW.
   Every edit must match exactly once. The veil is painted inside the ground pass the globe already runs: a few reads of a small map and one or two sets of strokes more.
   window.__veil = {k: strength, px: Uint8Array 360*181 (row 0 = 90 N, column 0 = 0 E), keep: {mid, half} of the letter's own weather sheet or null}. */
(function(root){
 'use strict';
 const E=[];const sub=(a,b)=>E.push([a,b]);
 sub(` out vec4 o;
 vec4 over(vec4 dst`,` uniform float uVk, uVm; uniform vec4 uVq; uniform sampler2D uVeil, uHeap;
 out vec4 o;
 float veilAt(vec3 n){ return textureLod(uVeil,vec2((atan(n.x,n.z)*57.29578+.5)/360.,(90.5-asin(clamp(n.y,-1.,1.))*57.29578)/181.),0.).r; }
 // height of the heaps (x, below 0 = open sky) and how much cloud there is (y), from the baked map
 vec2 heap(vec3 n,float l){ vec2 t=textureLod(uHeap,vec2(atan(n.x,n.z)/6.2831853,.5-asin(clamp(n.y,-1.,1.))/3.14159265),l).rg; return vec2(t.x*2.-1.,t.y); }
 vec4 over(vec4 dst`);
 sub(` // the letter view's pencil strokes: spacing`,` // round puffs about 34..80 px wide at any zoom: two sizes at a time, one fading into the next
 float puffs(vec3 n,float q){ float a=exp2(floor(q)*1.2),k=fract(q); return mix(abs(vn3(n*a+7.)-.5),abs(vn3(n*a*2.2974+7.)-.5),k)*2.; }
 // the letter view's pencil strokes: spacing`);
 sub(`  c.rgb=mix(c.rgb,ink*c.a,pn*mix(.72,.36,uDark));
  return c;`,`  c.rgb=mix(c.rgb,ink*c.a,pn*mix(.72,.36,uDark));
  if(uVk>0.&&uVm>.5){
   // the hand of the letter's weather sheet (globe-weather.js): sheet, shade, rolls, a white rim toward the light, pencil on the far side
   float lt=max(uDark,1.-smoothstep(-.12,.10,d)), own=uVq.w>0.?mix(.30,1.,smoothstep(uVq.w*.55,uVq.w*1.15,acos(clamp(dot(n,uVq.xyz),-1.,1.)))):1., k=limb*own*mix(1.,.88,nw*(1.-uDark));
   vec3 ea=normalize(vec3(n.z,0.,-n.x)+1e-5), li=cross(n,ea)*.8-ea*.6; float l=max(0.,log2(dg*2048./360.));
   vec2 f=heap(n,l), fl=heap(normalize(n+li*.012),l), fs=heap(normalize(n+li*.034),l), fb=heap(normalize(n-li*.020),l);
   // close up the baked heaps run out of detail, so smaller ones are added at the size the screen can show
   float pr=dg/57.29578*uDpr, fq=1./(pr*34.), de=smoothstep(7.,26.,fq)*smoothstep(0.,.35,f.y); k*=mix(1.,.62,smoothstep(38.,95.,fq));   // and the map stays readable under them
   if(de>0.){ float q=log2(fq)/1.2, p0=puffs(n,q), p1=puffs(normalize(n+li*pr*8.),q), dp=(p1-p0)*de; f.x+=(p0-.42)*.55*de; fl.x+=(p1-.42)*.55*de; fs.x+=dp*.55; fb.x-=dp*.55; }
   float h=f.x, m=smoothstep(-.04,.24,h), sh=smoothstep(.02,.34,fs.x)*(1.-m), rl=fs.x-fb.x, wet=smoothstep(.72,1.,f.y)*.45;
   float lit=smoothstep(.03,.30,-rl)*m, dim=smoothstep(.03,.32,rl)*m, rim=smoothstep(.0,.16,h)*(1.-smoothstep(.16,.42,h))*smoothstep(.02,.16,h-fl.x);
   vec3 ax=vec3(-.280,-.574,.770); float off=1.-smoothstep(.72,.93,abs(dot(n,ax))), st=pen2(cut(n,vec3(.940,0.,.342),ax),3.4,.42)*off, s2=pen2(g1,3.6,.40);
   #define LAY(col,al) c.rgb=mix(c.rgb,(col)*c.a,clamp((al)*k,0.,1.))
   LAY(mix(vec3(.24,.29,.38),vec3(.03,.05,.10),lt),sh*.24+sh*s2*.34);
   LAY(mix(vec3(.985,.985,.975),vec3(.62,.68,.78),lt),smoothstep(.10,.60,f.y)*mix(.26,.14,lt));
   LAY(mix(mix(vec3(.99,.988,.975),vec3(.70,.755,.835),wet),mix(mix(vec3(.64,.73,.90),vec3(.66,.71,.80),uDark),vec3(.42,.49,.63),wet),lt),m*mix(mix(.74,.68,wet),.92,smoothstep(.35,.85,f.y)));
   LAY(mix(vec3(1.,.998,.985),vec3(.74,.80,.89),lt),lit*mix(.80,.46,lt));
   LAY(mix(vec3(.50,.55,.64),vec3(.24,.29,.40),lt),dim*.40);
   LAY(mix(vec3(.36,.42,.52),vec3(.52,.57,.66),lt),(dim*.62+m*.10)*st);
   LAY(mix(vec3(1.,.998,.985),vec3(.80,.86,.95),lt),rim*mix(.80,.36,lt));
  } else if(uVk>0.){
   // the map is one cell a degree: bend the reading a little so no cell shows, and let fine noise break the edge into wisps
   vec3 b3=(vec3(vn3(n*19.+3.),vn3(n*19.+23.),vn3(n*19.+43.))-.5)*.05, sn=normalize(uSv*uM);
   float fine=(vn3(n*34.+5.)-.5)*.62+(vn3(n*83.+9.)-.5)*.38*smoothstep(9.,4.,km/10.);
   float v=veilAt(normalize(n+b3)), vs=veilAt(normalize(n+b3+sn*.030)), w=smoothstep(.30,.92,v+fine*.62*(1.-.5*v)), ws=smoothstep(.30,.92,vs+fine*.62*(1.-.5*vs));
   float own=uVq.w>0.?mix(.25,1.,smoothstep(uVq.w*.75,uVq.w*1.25,acos(clamp(dot(n,uVq.xyz),-1.,1.)))):1., k=uVk*limb*own*mix(.45,1.,dy);   // the letter's own sheet takes over near it
   c.rgb=mix(c.rgb,c.rgb*mix(vec3(.80,.85,.92),vec3(.72,.77,.86),uDark),ws*(1.-w)*k);                                          // its shade falls away from the sun
   vec3 pale=mix(vec3(.985,.985,.972),vec3(.60,.66,.76),uDark), dusk=mix(vec3(.80,.83,.89),vec3(.20,.235,.31),uDark);
   vec3 vc=mix(dusk,pale,dy)*c.a; vec3 ax=vec3(-.280,-.574,.770); float st=pen2(cut(n,vec3(.940,0.,.342),ax),4.6,.62)*(1.-smoothstep(.72,.93,abs(dot(n,ax))));   // cut across an axis in the open ocean, so no ring of strokes shows over land
   c.rgb=mix(c.rgb,vc,w*(.55+.45*w)*k*mix(.62,.70,uDark*dy));                                                                              // a wash
   c.rgb=mix(c.rgb,vc,st*smoothstep(.05,.6,w)*k*.34);                                                                         // and strokes in it
   c.rgb=mix(c.rgb,ink*c.a,pen2(g1,5.,.36)*smoothstep(.0,.22,v-vs+.03)*w*k*.30*dy);                                            // pencil on the side away from the sun
  }
  return c;`);
 sub(`     gl.activeTexture(gl.TEXTURE0);
     gl.uniform1f(u('uH'),bh);`,`     {const V=root.__veil,on=V&&V.k>0&&V.px; gl.uniform1f(u('uVk'),on?V.k:0); gl.uniform1i(u('uVeil'),4); gl.uniform1i(u('uHeap'),5); gl.uniform1f(u('uVm'),on&&V.heaps?1:0); if(R.heap){ gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D,R.heap); }
      if(on){ gl.activeTexture(gl.TEXTURE4); 
       gl.bindTexture(gl.TEXTURE_2D,R.veil); const q=V.keep; gl.uniform4f(u('uVq'),q?q.mid.x:0,q?q.mid.y:0,q?q.mid.z:0,q?q.half:0); } }
     gl.activeTexture(gl.TEXTURE0);
     gl.uniform1f(u('uH'),bh);`);
 // Heaps are shaped once per map: round lobes on the ball itself (no seam, nothing squeezed at the poles but the texels), kept as 2048 x 1024
 const HEAP_FS=`precision highp float; uniform sampler2D uV; out vec4 o;
 float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
 float vn(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec2 e=vec2(0,1);
  return mix(mix(mix(h1(i),h1(i+e.yxx),f.x),mix(h1(i+e.xyx),h1(i+e.yyx),f.x),f.y),mix(mix(h1(i+e.xxy),h1(i+e.yxy),f.x),mix(h1(i+e.xyy),h1(i+1.),f.x),f.y),f.z); }
 float lobe(vec3 p){ vec3 i=floor(p); float m=9.; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=i+vec3(x,y,z);
   vec3 c=g+.5+.76*(vec3(h1(g),h1(g+17.),h1(g+41.))-.5); m=min(m,length(p-c)/(.66+.25*h1(g+5.))); } return 1.-m; }
 void main(){ vec2 t=gl_FragCoord.xy/vec2(2048.,1024.); float lo=t.x*6.2831853, la=(.5-t.y)*3.14159265; vec3 n=vec3(cos(la)*sin(lo),sin(la),cos(la)*cos(lo));
  vec3 b=normalize(n+(vec3(vn(n*9.+3.),vn(n*9.+23.),vn(n*9.+43.))-.5)*.07+(vec3(vn(n*30.+3.),vn(n*30.+23.),vn(n*30.+43.))-.5)*.03);
  float v=textureLod(uV,vec2((atan(b.x,b.z)*57.29578+.5)/360.,(90.5-asin(clamp(b.y,-1.,1.))*57.29578)/181.),0.).r;
  float c=smoothstep(.30,1.,v), k=smoothstep(.35,.65,vn(n*7.+5.));
  float h=-.30*(1.-smoothstep(0.,.12,c))+c*1.15-.62+mix(.34*lobe(n*14.),.22*lobe(n*28.+3.),k)+.13*lobe(n*52.+7.)+.12*(vn(n*11.)-.5);
  o=vec4(clamp(h*.5+.5,0.,1.),c,0.,1.); }`;
 sub(`const quad=quadFor(SP), cquad=quadFor(CP);`,`const quad=quadFor(SP), cquad=quadFor(CP);
   function heaps(px){
    const T=(unit,f)=>{ const t=gl.createTexture(); gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D,t); f(); for(const [k,x] of [[gl.TEXTURE_MIN_FILTER,unit===gl.TEXTURE5?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,x); return t; };
    R.veil=T(gl.TEXTURE4,()=>{ gl.pixelStorei(gl.UNPACK_ALIGNMENT,1); gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,360,181,0,gl.RED,gl.UNSIGNED_BYTE,px); gl.pixelStorei(gl.UNPACK_ALIGNMENT,4); });
    const BP=prog('#version 300 es\\nin vec2 aP; void main(){ gl_Position=vec4(aP,0.,1.); }','#version 300 es\\n'+root.DriftVeilStudy.HEAP_FS);
    R.heap=T(gl.TEXTURE5,()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,2048,1024,0,gl.RG,gl.UNSIGNED_BYTE,null));
    const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,R.heap,0);
    gl.viewport(0,0,2048,1024); gl.disable(gl.BLEND); gl.useProgram(BP.P); gl.uniform1i(BP.u('uV'),4); gl.bindVertexArray(quadFor(BP)); gl.drawArrays(gl.TRIANGLES,0,6);
    gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.deleteFramebuffer(fb); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE0);
   }`);
 sub(`gl.viewport(0,0,bw,bh); gl.clearColor(0,0,0,0);`,`if(root.__veil&&root.__veil.px&&!R.heap) heaps(root.__veil.px); gl.viewport(0,0,bw,bh); gl.clearColor(0,0,0,0);`);
 sub(`else root.DriftGLGlobe=api;`,`else root.DriftGLGlobeW=api;`);
 function patch(s){s=s.replace(/\r\n/g,'\n');for(const [a,b] of E){if(s.split(a).length!==2)throw Error('patch does not fit: '+a.slice(0,60));s=s.replace(a,()=>b);}return s;}
 root.DriftVeilStudy={patch,HEAP_FS};
})(window);
