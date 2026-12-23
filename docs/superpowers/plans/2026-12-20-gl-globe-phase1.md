# เฟส ① ลูกโลก WebGL หลังสวิตช์ — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** วาด "ผิวลูกโลก" (ชั้นที่ `G.paint` วาดอยู่ตอนนี้) ด้วย WebGL2 เมื่อเปิด `?gl=1` โดยหน้าตาเหมือนเดิม และถอยกลับ Canvas เดิมทันทีเมื่อใช้ WebGL2 ไม่ได้หรือ context หลุด

**Architecture:** แยกจุดเสียบที่ `G.sphere()` ซึ่งทุกวันนี้ cache ผล `G.paint()` ลง canvas นอกจอแล้ว `drawImage` ลง `#stage` — ใน GL path ให้ WebGL2 วาดชั้นเดียวกันลง canvas นอกจอ (ไม่อยู่ใน DOM) แล้ว `drawImage` ลงตำแหน่งเดิม ลำดับชั้นของฉากจึงไม่เปลี่ยนเลย (ดาว/ฝนอยู่หลัง, หมอก/ลม/จดหมายอยู่หน้า) ส่วน `liftNight` กับ `cities` ยังวาด 2D สดทุกเฟรมเหมือนเดิม · CPU คำนวณ (เมทริกซ์, น้ำหนักชายฝั่ง, สี) GPU วาดอย่างเดียว

**Tech Stack:** WebGL2 ดิบ ไม่มี dependency · โมดูล `tools/gl-globe.js` ฝังเข้า `index.html` ด้วย `tools/embed-pencil-world.cjs` แบบเดียวกับ `PAPER_MATERIAL` · test เป็น node vm (`tools/test_*.cjs`) รันผ่าน `tools/test_all.cjs`

**Spec:** `docs/superpowers/specs/2026-12-20-webgl-release-receive-design.md` §2 เฟส ① · `studies/webgl/HANDOFF.md` §5 ข้อ 1 · `DRIFT_DECISIONS.md` ข้อ 179

## Global Constraints

- ไม่เปิด `?gl=1` = แอปทำงานเหมือนเดิมทุกไบต์ของภาพ (ตัวที่ deploy อยู่ต้องไม่เปลี่ยน behavior)
- WebGL2 ดิบ ไม่มี library · ไฟล์เดียว เปิดออฟไลน์ได้
- CPU คำนวณ GPU วาดอย่างเดียว (179.2)
- ห้าม post-process (grain, haze, dither ฯลฯ) ในชั้น GL
- DPR สูงสุด 2 เท่าเดิม (`Math.min(devicePixelRatio||1,2)`)
- หลังแก้ `tools/gl-globe.js` ต้องรัน `node tools/embed-pencil-world.cjs` (อัปเดตบล็อกและ `SHELL_REVISION` ใน `sw.js`) · `node tools/embed-pencil-world.cjs --check` ต้องผ่าน
- `node tools/test_all.cjs` ต้องเขียวทุกตัวก่อน commit · ไฟล์รายงาน `*_TESTS.json` ที่ test เขียนทับ ไม่ต้อง commit
- commit ได้ ห้าม push ห้าม merge เข้า `main`
- commit message ภาษาอังกฤษ ลงท้าย `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`

## Review Focus

1. **context หลุดกลางทาง** (iPhone สลับแอป/ล็อกจอ) → ลูกโลกต้องกลับมาเป็น Canvas เดิมในเฟรมถัดไป ไม่มีเฟรมว่าง — test ใน Task 3
2. **เครื่องไม่มี WebGL2 แต่เปิด `?gl=1`** (Safari เก่า) → ใช้ Canvas เดิม ไม่มี error ใน console — test ใน Task 2 และ 3
3. **ซูมช่วง 3–5** ที่ชายฝั่งสามชุดค่อย ๆ สลับกัน → น้ำหนักต้องตรงกับ `G.coastSets()` ทุกระดับซูม — test ใน Task 1
4. **หมุนจอ/resize** → ขนาด canvas GL = `W*dpr × H*dpr` ทุกครั้ง ไม่ยืดภาพ — test ใน Task 3
5. **ภาพนิ่ง (ไม่หมุน ไม่ซูม)** → ห้ามวาด GL ใหม่ทุกเฟรม ใช้ผลเดิมเหมือน cache ของ Canvas (ประหยัดแบตมือถือ) — test ใน Task 3

---

### Task 1: โมดูลคณิตของลูกโลก GL (ไม่แตะ GPU)

**Files:**
- Create: `tools/gl-globe.js`
- Create: `tools/test_gl_globe.cjs`
- Modify: `tools/embed-pencil-world.cjs:5` (เพิ่ม `['GL_GLOBE','gl-globe.js']` ต่อท้าย `blocks` · ใส่ใน `<script>` ก่อน app script แบบเดียวกับ `PAPER_MATERIAL` — เพิ่ม `name==='GL_GLOBE'` ในเงื่อนไขบรรทัด 12)

**Interfaces:**
- Produces (export แบบ `paper-material.js`: `module.exports` ใน node, `root.DriftGLGlobe` ในเบราว์เซอร์):
  - `viewMatrix(rotY:number, rotX:number) → Float32Array(9)` — mat3 แบบคอลัมน์ (GL) ที่ `M·v` ให้ผลเท่ากับ `G.rotate(v)`
  - `coastWeights(zoom:number) → {out:number, in:number, sea:number}` — `f=clamp((zoom-3)/2,0,1)` · `out=1, in=1-f, sea=f`
  - `packLines(lines:Array<Array<{x,y,z}>>) → {data:Float32Array, count:number}` — เส้นต่อเนื่องแตกเป็นคู่จุด (gl.LINES) xyz ต่อจุด · `count` = จำนวนจุด
  - `wantsGL(search:string) → boolean` — `true` เฉพาะเมื่อ query มี `gl=1`

- [ ] **Step 1: เขียน test ที่ fail** ใน `tools/test_gl_globe.cjs`
  - ดึง `const G = {` … `rotate(p){…}` จาก `index.html` ด้วย `vm` (แบบที่ test อื่นตัดซอร์สจาก html) แล้วสุ่ม 200 จุดบนทรงกลม × 20 คู่ `(rotY,rotX)` ใน `[-π,π]×[-1.4,1.4]`: `|M·v − G.rotate(v)| < 1e-6` ทุกแกน
  - `coastWeights(1)` = `{out:1,in:1,sea:0}` · `coastWeights(4)` = `{out:1,in:.5,sea:.5}` · `coastWeights(9)` = `{out:1,in:0,sea:1}` · และทุก zoom ใน `[1,8]` ทีละ .25 น้ำหนักตรงกับ `G.coastSets()` ที่ตัดจาก `index.html` (ชุดที่ไม่อยู่ในผลของ `coastSets` = น้ำหนัก 0)
  - `packLines([[a,b,c]])` → `count===4`, `data.length===12`, จุดที่ 2 กับ 3 = `b`
  - `packLines(GRID)` (ตัด `const GRID` + `toXYZ` จาก html) → ทุกจุดยาว 1±1e-6
  - `wantsGL('?gl=1')===true` · `wantsGL('')===false` · `wantsGL('?gl=0')===false` · `wantsGL('?x=1&gl=1')===true`
  - บล็อก `/* BEGIN GL_GLOBE */…/* END GL_GLOBE */` ใน `index.html` = เนื้อ `tools/gl-globe.js` (trim) แบบ `test_paper_material.cjs` บรรทัด 4

- [ ] **Step 2: รันให้ fail** — `node tools/test_gl_globe.cjs` → Expected: `Cannot find module './gl-globe.js'`

- [ ] **Step 3: เขียน `tools/gl-globe.js`** ตาม Interfaces · `viewMatrix` ถอดจากสูตรใน `G.rotate` (หมุนรอบแกน Y ด้วย `rotY` แล้วรอบแกน X ด้วย `rotX`)

- [ ] **Step 4: เพิ่มบล็อกใน embed tool แล้วรัน** — `node tools/embed-pencil-world.cjs` แล้ว `node tools/test_gl_globe.cjs` → Expected: exit 0
  - (เปิดแอปตอนนี้ยังไม่มีอะไรเปลี่ยน เพราะยังไม่มีใครเรียก `DriftGLGlobe`)

- [ ] **Step 5: รันทั้งชุด** — `node tools/embed-pencil-world.cjs --check && node tools/test_all.cjs` → Expected: `ผ่าน 24 / แดง 0`

- [ ] **Step 6: Commit** — `tools/gl-globe.js tools/test_gl_globe.cjs tools/embed-pencil-world.cjs index.html sw.js` · `Add GL globe math module behind the embed tool`

---

### Task 2: ตัววาดผิวลูกโลกด้วย WebGL2

**Files:**
- Modify: `tools/gl-globe.js`
- Modify: `tools/test_gl_globe.cjs`
- อ้างอิง (อ่านอย่างเดียว): `index.html` `G.paint` (~L4247–4382, ชั้น 1–6), `G.segs`/`shadeDay`/`shadeNight`/`terminator`, `SKIN` · `studies/webgl/globe/template.html` โปรแกรม `SURF` (L282) และ `SEG` (L380) เฉพาะทาง `uPersp<.5` (มุมบน/orthographic)

**Interfaces:**
- Consumes: `viewMatrix`, `coastWeights`, `packLines` (Task 1)
- Produces:
  - `create(canvas, lines:{grid, coastOut, coastIn, coastSea}) → Renderer | null` — คืน `null` เมื่อ `canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true,preserveDrawingBuffer:true})` ได้ `null`/โยน error หรือ shader compile/link ไม่ผ่าน (ห้ามโยน error ออกไป)
  - `Renderer.paint(view) → void` · `view = {W, H, dpr, CX, CY, R, rotY, rotX, zoom, sun:{x,y,z}, skin, fast:boolean}` · `skin` = ออบเจกต์ `SKIN` ของแอปตามที่เป็น
  - `Renderer.lost:boolean` — ตั้งเป็น `true` ใน `webglcontextlost`
  - `Renderer.canvas` — canvas ที่ส่งเข้ามา

**สิ่งที่ shader ต้องวาดให้เหมือน `G.paint` (ชั้นต่อชั้น — ค่าตัวเลขเอาจาก `G.paint` ไม่ใช่จาก study):**

| ชั้น | ใน `G.paint` | ใน GL |
|---|---|---|
| 1 ซีกหลัง | grid `.10` / coast `.16×w` เส้น `.7/.8` px สี `84,90,104` × `shadeDay` · ข้ามเมื่อ `fast` | `SEG` วาดจุด z<0 |
| 2 ทรงกลมกลางวัน | radial gradient จุดสว่างทางดวงอาทิตย์ (`R*.04`→`R*1.06`) | `SURF` ortho |
| 3 ซีกกลางคืน | `SKIN.nightBg` + gradient รอบจุดตรงข้ามดวงอาทิตย์ | `SURF` ตาม `dot(n,sun)` |
| 4 เส้นซีกหน้า | grid `.13`/coast `.25×w` สี `SKIN.dayInk` · กลางคืน grid `.15` `SKIN.nightGrid` coast `.33×w` `SKIN.nightCoast` · `stride` 2 เมื่อ `fast` | `SEG` z≥0 แยกกลางวัน/คืนตาม sun |
| 5 เส้นขอบแสง | terminator บาง จาง | `SURF` |
| 6 ขอบโลก + บรรยากาศ | ทองฝั่งแดด น้ำเงินฝั่งมืด | `SURF` rim |

`w` = น้ำหนักจาก `coastWeights(view.zoom)` · ความกว้างเส้นเป็น CSS px คูณ `dpr` (เส้น GL กว้าง 1px เสมอบนหลายเครื่อง — วาดเส้นเป็น quad สองสามเหลี่ยมแบบ `SEG` ของ study ไม่ใช้ `gl.lineWidth`)

- [ ] **Step 1: เขียน test ที่ fail** — `create()` กับ canvas ปลอม:
  - `getContext` คืน `null` → `create` คืน `null`
  - `getContext` โยน `Error` → คืน `null`
  - gl ปลอมที่ `getShaderParameter(…, COMPILE_STATUS)` คืน `false` → คืน `null`
  - gl ปลอมที่ทุกอย่างผ่าน → ได้ Renderer ที่ `lost===false` และเรียก `addEventListener('webglcontextlost', …)` บน canvas แล้ว เมื่อยิง event นั้น → `lost===true` และ `preventDefault` ถูกเรียก
- [ ] **Step 2: รันให้ fail** — `node tools/test_gl_globe.cjs` → Expected: `create is not a function`
- [ ] **Step 3: เขียน `create()` และ shader** ตามตารางด้านบน · buffer ของ grid/ชายฝั่งอัปโหลดครั้งเดียวตอน `create` (`STATIC_DRAW`) · `paint()` ตั้ง viewport = `W*dpr × H*dpr` และขยาย `canvas.width/height` เมื่อไม่เท่า
- [ ] **Step 4: รัน** — `node tools/embed-pencil-world.cjs && node tools/test_gl_globe.cjs` → Expected: exit 0
- [ ] **Step 5: Commit** — `Draw the globe surface with WebGL2 in the GL globe module`

---

### Task 3: เสียบเข้า `G.sphere()` หลังสวิตช์ `?gl=1` + ถอยกลับ Canvas

**Files:**
- Modify: `index.html` `G.sphere()` (~L4383–4418) และเพิ่มตัวแปร `GLG` ใกล้ `const G = {` (~L4013)
- Modify: `tools/test_gl_globe.cjs`

**Interfaces:**
- Consumes: `wantsGL`, `create`, `Renderer.paint/lost/canvas` (Task 1–2)
- Produces: `let GLG` — `undefined` = ยังไม่ลอง · `null` = ใช้ไม่ได้ (ใช้ Canvas ตลอด session) · Renderer = ใช้ GL

**พฤติกรรมใน `G.sphere(ctx)`:**
- ครั้งแรก: `GLG = DriftGLGlobe.wantsGL(location.search) ? DriftGLGlobe.create(document.createElement('canvas'), {grid:GRID, coastOut:COAST_OUT, coastIn:COAST_IN, coastSea:COAST_SEA}) : null`
- `key` คำนวณแบบเดิมทุกตัว (การ cache ไม่เปลี่ยน)
- GL path (`GLG && !GLG.lost`): เมื่อ `key` เปลี่ยน → `GLG.paint({W,H,dpr,CX,CY,R,rotY,rotX,zoom,sun:sunVec(),skin:SKIN,fast})` วัดเวลาเข้า `_cost` เหมือนเดิม · ทุกเฟรม → `ctx.drawImage(GLG.canvas,0,0,this.W,this.H)`
- `GLG.lost` เป็นจริง → `GLG=null`, `this._key=null` แล้วเดิน Canvas path ในเฟรมเดียวกัน (ไม่มีเฟรมว่าง)
- `liftNight` และ `cities` วาดต่อท้ายเหมือนเดิมทั้งสองทาง

- [ ] **Step 1: เขียน test ที่ fail** — ตัด `G` ทั้งออบเจกต์จาก `index.html` ใส่ vm พร้อม stub (`sunVec`, `sunKey`, `SKIN`, `GRID`, `COAST_*`, `document`, `location`, `DriftGLGlobe` ปลอมที่นับการเรียก):
  - `location.search=''` → `DriftGLGlobe.create` ไม่ถูกเรียก, `G.paint` ถูกเรียก (Canvas เดิม)
  - `?gl=1` + `create` คืน `null` → `G.paint` ถูกเรียก ไม่มี error
  - `?gl=1` + Renderer ปลอม: เรียก `sphere` 3 ครั้งโดยไม่หมุน → `paint` ของ GL 1 ครั้ง, `drawImage(GLG.canvas…)` 3 ครั้ง, `G.paint` 0 ครั้ง
  - เปลี่ยน `rotY` → GL `paint` เพิ่มเป็น 2
  - เปลี่ยน `W/H` (resize) → `view.W/H/dpr` ที่ส่งเข้า `paint` ตรงค่าใหม่
  - ตั้ง `lost=true` แล้วเรียก `sphere` → `G.paint` ถูกเรียกในการเรียกนั้นเลย และ `drawImage` ใช้ `G._cv`
  - `liftNight` ถูกเรียกทุกครั้งทั้งสองทาง
- [ ] **Step 2: รันให้ fail** — `node tools/test_gl_globe.cjs` → Expected: assertion ว่า `create` ไม่ถูกเรียกด้วย `?gl=1`
- [ ] **Step 3: แก้ `G.sphere()`** ตามพฤติกรรมด้านบน (เส้นทาง Canvas เดิมห้ามเปลี่ยนแม้แต่บรรทัดเดียวนอกจากการแตกกิ่ง)
- [ ] **Step 4: รัน** — `node tools/embed-pencil-world.cjs && node tools/test_all.cjs` → Expected: `ผ่าน 24 / แดง 0`
- [ ] **Step 5: Commit** — `Route the globe surface through WebGL2 when ?gl=1, falling back to canvas`

---

### Task 4: ตรวจในเบราว์เซอร์จริง + เทียบภาพ + บันทึก

**Files:**
- Create: `studies/webgl/gl-globe-compare.html` — หน้าเทียบ before/after: iframe `../../index.html` สองอัน (ไม่มี / มี `?gl=1`) ขนาด 390×844 วางคู่กัน
- Modify: `DRIFT_DECISIONS.md` (ข้อ 179.8 ต่อจาก 179.7)

- [ ] **Step 1: เปิดผ่าน preview (`.claude/launch.json` เพิ่ม config เสิร์ฟ root ของ worktree)** ที่ 390×844 ทั้งสองโหมด → Expected: console ไม่มี error · ใน `?gl=1` เรียก `GLG.canvas.getContext('webgl2').getError()` ได้ `0` · `GLG` ไม่ใช่ `null`
- [ ] **Step 2: เทียบภาพ 4 สภาพ** — กลางวัน · กลางคืน (ใช้โหมดจำลองเวลา `PREVIEW`) · ซูม 4 (ชายฝั่งสลับชุด) · ธีมมืด → screenshot คู่ before/after ส่งให้กอล์ฟผ่าน `SendUserFile` · แยกบอก "ตรวจแล้ว" (error, getError, ขนาดวงกลม) กับ "ยังไม่ตรวจ" (ความเหมือนด้วยตา = กอล์ฟตัดสิน)
- [ ] **Step 3: บังคับ context หลุด** — `GLG.canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()` → Expected: ลูกโลกยังอยู่ (Canvas) ไม่มีเฟรมว่าง ไม่มี error
- [ ] **Step 4: ขอกอล์ฟวัดบน iPhone** ทั้ง `index.html` และ `index.html?gl=1` (เปิดผ่าน `python -I -m http.server` บน LAN แบบตอน handoff) — หมุน ซูม ดูว่าลื่นไหม และเหมือนเดิมไหม · ตัวเลข fps จากเครื่องมือ `QUALITY` ของแอป ถ้าไม่มีหน้าแสดง ให้กอล์ฟบอกความรู้สึกแทน แล้วจดว่าไม่ใช่ตัวเลข
- [ ] **Step 5: บันทึกข้อ 179.8** — สิ่งที่ทำ, ผลตรวจ (ตรวจแล้ว/ยังไม่ตรวจ), ผลบน iPhone ตามคำกอล์ฟ, การตัดสินว่าจะเปิด GL เป็นค่าเริ่มต้นเมื่อไหร่ (กอล์ฟตัดสิน ไม่เปิดเอง)
- [ ] **Step 6: Commit** — `studies/webgl/gl-globe-compare.html DRIFT_DECISIONS.md` · `Decisions 179.8: GL globe surface behind ?gl=1, checks and phone results`

---

## นอกขอบเขตแผนนี้ (ไปเฟส ②)

ริ้วลม (`G.streams`), เมฆ/ฝน/ฟ้าแลบ, หมอก, มุมไล่ตาม, เมฆขอบฟ้า, กระดาษ — ยังวาด Canvas 2D เหมือนเดิมทั้งหมด · การเปิด GL เป็นค่าเริ่มต้น

---

## แก้แผน 2026-12-21: เล็ง Pencil World (กอล์ฟเลือก "ย้าย Pencil World ทั้งหมด")

**เหตุ:** แอปที่ deploy เรียก `installPencilWorld()` (`tools/pencil-world.js`, บล็อก `PENCIL_WORLD`) ซึ่งเขียน `G.sphere` และ `G.segs` ทับ — hook ใน `G.sphere` ตัวเดิมไม่เคยถูกเรียก ภาพจริงคือ Pencil World ไม่ใช่ `G.paint` ล้วน

**ภาพที่ต้องเหมือน = ชั้น cache ของ Pencil World ตามลำดับ:**
1. ชายฝั่งซีกหลัง `84,90,104` `shadeDay` `.16×w` `.8px` ไม่มี pressure · ไม่มี grid เลย
2. ฟิล์มของ `G.paint` (base, day gradient, night layers) — shader เดิมจาก Task 2
3. material `createSurface` variant `pencil-detail` + `pencil:true` (ต่อ pixel แทน texture 192px)
4. graphite marks 900 ขีด: `40,45,56` `.112×sheen` `.57px` `midtone` และ `182,192,204` `.027×sheen` `.45px` `shadeNight` · pressure
5. ชายฝั่งหน้า: กลางวัน `dayInk` `.25×w×.94` `.85px` · กลางคืน `nightCoast` `.33×w×.94` `.9px` `shadeNight` · pressure (ความกว้าง `[.76,.95,1.13]` ตามน้ำหนัก `<.90 / <1.07 / อื่น`) · ปลายมน · ตัดที่ขอบฟ้าจริง (`clipHorizon`)
6. เส้นขอบแสง, ขอบโลก, บรรยากาศ ของ `G.paint` (ไม่มี `fast` — Pencil World วาด `fast=false` เสมอ)

**คงเป็น 2D สด:** `atmosphere(ctx,true)`, `liftNight`, `cities` · **dpr = 2 คงที่** และ key = `stableLines.poseKey` แบบเดิม

**งานแทน Task 2–3:**
- **Task 2b** — `create(canvas,{coastOut,coastIn,coastSea,marks})` วาดชั้น 1–6 · view เพิ่ม `dark, sheen` · `drawCached(slot,key,viewFn,ctx,W,H) → boolean` (สร้าง renderer ครั้งแรก, lost → `null` แล้วคืน `false`, วาดใหม่เมื่อ key เปลี่ยน, `drawImage` ทุกครั้ง) · test ด้วย gl ปลอม + renderer ปลอม
- **Task 3b** — ถอน hook จาก `G.sphere` ตัวเดิม (`index.html`) · ใน `tools/pencil-world.js` `G.sphere` เรียก `drawCached` ก่อน ถ้าได้ `false` เดินทาง canvas เดิมทุกบรรทัด · test ว่าไม่มี `?gl=1` → ไม่เรียก `create`
- Task 4 เหมือนเดิม แต่เทียบภาพกับ Pencil World
