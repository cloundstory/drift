# เฟส ② มุมไล่ตาม + กระดาษ + เมฆขอบฟ้า บน WebGL — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เพิ่ม "มุมไล่ตาม" เข้าแอปหลัง `?gl=1`: ปุ่มสลับ มุมบน/ตามหลัง ระหว่างจดหมายเดินทาง เห็นกระดาษนิ่ม (ฟิสิกส์จาก paper study) ลอยตามเส้นทางจริงของจดหมาย มีเมฆขอบฟ้าตาม `weather_code` ของ legs

**Architecture:** โมดูลใหม่ 3 ตัวใน `tools/` ฝังเข้า `index.html` ด้วย `tools/embed-pencil-world.cjs` แบบเดียวกับเฟส ① — (1) `gl-chase-model.js` ตรรกะล้วน (ตาราง `weather_code`, ชั้นเมฆ, สถานะจดหมาย → ฉาก) (2) `gl-paper-cloth.js` ฟิสิกส์ผ้า + ท่าบิน ย้ายจาก study (3) `gl-chase.js` ตัววาด WebGL2 ของมุมไล่ตาม ย้ายจาก study รวมเมฆแบบวาดเก็บรูปทรง (`CLOUD_BAKE`) · แอปวาดมุมไล่ตามลง canvas ของตัวเอง ซ้อนเหนือ `#stage` เฉพาะตอนเปิดมุมนี้ · ความจริงเรื่องเวลา/ตำแหน่งยังมาจาก `letterState()` + `posAt()` เท่านั้น

**Tech Stack:** WebGL2 ดิบ ไม่มี dependency · node vm tests (`tools/test_*.cjs` ผ่าน `tools/test_all.cjs`)

**Spec:** `docs/superpowers/specs/2026-12-20-webgl-release-receive-design.md` §2 เฟส ②, §6, §7 · `studies/webgl/HANDOFF.md` §2.2, §4 · ต้นฉบับโค้ด: `studies/webgl/paper/index.html` (สร้างจาก `build_paper.py` — อ่านจากไฟล์ที่ build แล้ว ห้ามอ่าน `base.html` อย่างเดียว เพราะ build แทนที่หลายส่วน)

**กอล์ฟตัดสินแล้ว (21 ธ.ค. "ตามแนะนำได้เลย"):**
1. มุมไล่ตาม = ปุ่มสลับ "มุมบน / ตามหลัง" ระหว่างจดหมายเดินทาง เริ่มที่มุมบนเหมือนเดิม
2. ช่วงติดพายุ (`parked`) = กระดาษหมุนวนอยู่กับที่ในลมพายุ + คำบรรยายว่าติดพายุ
3. เส้นทางเอียงตามลม = ภาพอย่างเดียว เวลาและเส้นทางจริงจาก `simulate()`/`letterState()`/`posAt()`
4. (ก่อนหน้า) สเกลแบบหนังสือภาพ ไม่ใช่สัดส่วนจริง · กระดาษอยู่ใต้ฐานเมฆเสมอ · ไม่มีฉากบินทะลุเมฆ · เมฆวาดเก็บรูปทรงแล้วคิดแสงสด

## Global Constraints

- ไม่เปิด `?gl=1` = แอปทำงานเหมือนเดิมทุกไบต์ของภาพ ไม่มีปุ่มใหม่ ไม่มี canvas ใหม่
- ไม่มี WebGL2 หรือ context หลุด = ไม่มีปุ่มตามหลัง / กลับมุมบนทันที ไม่มี error ใน console
- ห้ามเปลี่ยนเวลาเดินทาง เส้นทาง หรือรูปแบบลิงก์ · ไม่เพิ่มคำขอ API (spec §7)
- WebGL2 ดิบ ไฟล์เดียว เปิดออฟไลน์ได้ · CPU คำนวณ GPU วาดอย่างเดียว · ห้าม post-process
- DPR สูงสุด 2 (`Math.min(devicePixelRatio||1,2)`) · ปรับความละเอียดอัตโนมัติแบบ study (RS/QL) คงไว้
- หลังแก้ไฟล์ใน `tools/` ที่ฝัง ต้องรัน `node tools/embed-pencil-world.cjs` แล้ว `--check` ผ่าน
- `node tools/test_all.cjs` เขียวทุกตัวก่อน commit · ไม่ commit `*_TESTS.json`
- commit ได้ ห้าม push ห้าม merge เข้า `main` ห้าม deploy · commit message อังกฤษ ลงท้าย `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- งานภาพ: เปลี่ยนทีละตัวแปร · ไม่แน่ใจเรื่องโทน → ไฟล์ทดลองแยก + ภาพก่อน/หลังให้กอล์ฟดูก่อน
- วัดบน iPhone ด้วย `?gl=1&prof=1` · เป้า ≥ 50 fps ตอนนิ่ง/หมุน/ฝนหนัก (ค่าที่ study ทำได้แล้ว)

## Review Focus

1. **ลิงก์เก่าไม่มีช่อง `wc` (legs[i][8] ไม่มี)** → ต้องถือเป็นรหัส 2 (เมฆก้อนเรียงขอบฟ้า) ไม่ใช่ 0 (ฟ้าโล่ง) — `letterState().wc` แปลง "ไม่มี" เป็น 0 จึงห้ามใช้ค่านั้นตัดสิน · test ใน Task 1
2. **จดหมายถึง/หายระหว่างเปิดมุมไล่ตาม** → กลับมุมบนเอง องก์รับ/องก์หายเดิมทำงานเหมือนไม่เคยเปิดมุมนี้ · test ใน Task 4
3. **เลื่อนดูการเดินทาง (`PREVIEW`) ขณะอยู่มุมไล่ตาม** → กระดาษ/อากาศตามเวลา `PREVIEW.h` ไม่ใช่เวลาจริง · test ใน Task 4
4. **จดหมายเคลือบกันน้ำ/หนาบินผ่านฝน** → ไม่เปียก ไม่ยวบ (ใช้ `globePaperCondition` ที่เคารพการเคลือบอยู่แล้ว) · test ใน Task 1
5. **context หลุดตอน iPhone สลับแอป** → เฟรมถัดไปเป็นมุมบน ปุ่มตามหลังหาย ไม่มีเฟรมดำ · test ใน Task 4

---

### Task 1: ตรรกะฉาก (ไม่แตะ GPU)

**Files:**
- Create: `tools/gl-chase-model.js` (บล็อก `GL_CHASE_MODEL`, global `DriftChaseModel`)
- Modify: `tools/embed-pencil-world.cjs` (เพิ่ม `['GL_CHASE_MODEL','gl-chase-model.js']` ในกลุ่มที่ฝังเป็น `<script>` ก่อนสคริปต์หลัก เหมือน `GL_GLOBE`)
- Test: `tools/test_gl_chase_model.cjs` (เพิ่มเข้า `tools/test_all.cjs`)

**Interfaces:**
- Produces:
  - `horizonSky(leg: Array|undefined) → {code:number, cumulus:[min,max], overcast:0..1, rain:boolean, giants:number, flash:boolean}` — อ่าน `leg[8]` ตรง ๆ; `undefined`/`null` → ใช้รหัส 2
  - `CLOUD_LAYERS: {low:{types:[0,1,2], base:[.07,.14]}, mid:{types:[2], base:[.30,.42]}, high:{types:[3], base:[1.45,1.85]}, giant:{types:[4], base:[.07,.14]}}` — ฐานเป็นสัดส่วนของ `chaseD()` แบบ study (`hb()`); ชั้นกลางเป็นของใหม่ ใช้ทรงก้อนเล็ก (แบบ 2) ที่ความสูงชั้นกลาง
  - `PAPER_ALT_MAX = .05` (สัดส่วนของ `chaseD()`) — กระดาษต้องต่ำกว่าฐานเมฆต่ำสุดเสมอ
  - `chaseScene(L, st, condition) → {prog, parked, sky, wet, crease, storm:boolean}` — `st` = ผล `letterState(L, t)`, `condition` = ผล `globePaperCondition(L, st, cache)`; `sky = horizonSky(L.lg[st.legIdx])`; `storm = st.parked`

- [ ] **Step 1: เขียน test ที่ล้ม** — `tools/test_gl_chase_model.cjs`:
  - `horizonSky([1,0,0,0,0,0,0,0,0]).cumulus[1] <= 2` และ `.giants===0` (รหัส 0)
  - `horizonSky([1,0,0,0,0,0,0,0,2]).cumulus[0] >= 4` (รหัส 2 = ก้อนหลายก้อน)
  - `horizonSky([1,0,0,0,0,0,0,0]).code === 2` (ไม่มีช่อง 8 = ถือเป็น 2) และ `horizonSky(undefined).code === 2`
  - `horizonSky([..., 3]).overcast > horizonSky([..., 2]).overcast`
  - รหัส 45, 61, 80 → `.rain===true`; รหัส 95, 99 → `.giants>=1 && .flash===true`
  - ทุกชั้นใน `CLOUD_LAYERS`: `base[0] > PAPER_ALT_MAX`
  - `chaseScene` กับ `condition={wet:0,crease:0}` (จดหมายเคลือบในฝน) → `.wet===0`; กับ `st.parked=true` → `.storm===true`
- [ ] **Step 2: รัน `node tools/test_gl_chase_model.cjs`** — Expected: FAIL (`Cannot find module` / `DriftChaseModel` undefined)
- [ ] **Step 3: เขียน `tools/gl-chase-model.js`** — รูปแบบโมดูลเหมือน `tools/gl-globe.js` (IIFE ใช้ได้ทั้ง node `module.exports` และ browser global) · ค่าในตาราง 0–1 / 2 / 3 / 45–67,80–82 / 95–99 ตาม spec §6 ตัวเลขจำนวนก้อนเลือกเองได้ ขอแค่ผ่าน test
- [ ] **Step 4: รัน test** — Expected: PASS · แล้ว `node tools/embed-pencil-world.cjs && node tools/embed-pencil-world.cjs --check && node tools/test_all.cjs` เขียว
- [ ] **Step 5: Commit** `tools/gl-chase-model.js tools/test_gl_chase_model.cjs tools/test_all.cjs tools/embed-pencil-world.cjs index.html sw.js`

### Task 2: ฟิสิกส์กระดาษ (ย้ายจาก study)

**Files:**
- Create: `tools/gl-paper-cloth.js` (บล็อก `GL_PAPER_CLOTH`, global `DriftPaperCloth`)
- Modify: `tools/embed-pencil-world.cjs`, `tools/test_all.cjs`
- Test: `tools/test_gl_paper_cloth.cjs`
- ต้นฉบับ: `studies/webgl/paper/index.html` — `CL` (ผ้า Verlet 13×17 + ตาข่าย Catmull-Rom 25×33, ~L202–260) และ `FLT` (ท่าบิน flutter/tumble APW 2005, ~L362 และที่ใช้ใน `frame`)

**Interfaces:**
- Produces:
  - `DriftPaperCloth.createCloth() → {step(dt:number, f:{wind:[x,y,z], gust:number, wet:0..1}):void, mesh():Float32Array /* (25*33)*6: pos xyz + normal xyz */, reset():void}` — ก้าวคงที่ 1/60 วิ ภายใน แล้วประมาณค่าระหว่างก้าวเหมือนเดิม
  - `DriftPaperCloth.createFlight(seed:number) → {step(dt, f:{wind:[e,n], gust, wet, storm:boolean, reduced:boolean}) → {yaw, roll, pitch, dx, dy, flat}}` — `storm:true` = หมุนวนอยู่กับที่ (ไม่ไถลตามลม, yaw หมุนต่อเนื่อง, ตีลังกาบ่อยขึ้น) · `reduced:true` = ท่านิ่ง ไม่ตีลังกา พลิ้วเบา
- ห้ามเปลี่ยนค่าคงที่ฟิสิกส์ระหว่างย้าย (study คือมาตรฐานการพลิ้วที่กอล์ฟบอกว่า "คล้ายแล้ว")

- [ ] **Step 1: เขียน test ที่ล้ม** — `tools/test_gl_paper_cloth.cjs`:
  - ผ้า 6000 ก้าวด้วยลมสุ่ม (seed คงที่): ไม่มี NaN ใน `mesh()`; ความยาวขอบโครงทุกเส้นอยู่ใน ±2% ของความยาวพัก (ยืดไม่ได้)
  - `wet:1` เทียบ `wet:0` ลมเดียวกัน 600 ก้าว: ค่าเฉลี่ย |ความเร็วเชิงมุม roll| ของ `createFlight` ต่ำกว่า (เปียกพลิ้วช้าลง)
  - `storm:true` 600 ก้าว: ระยะสะสม |dx|+|dy| ต่ำกว่า `storm:false` และ yaw เปลี่ยนรวมเกิน 2π (หมุนวน)
  - seed เดียวกัน → ผลเท่ากันทุกบิต (เล่นซ้ำได้)
- [ ] **Step 2: รัน** — Expected: FAIL
- [ ] **Step 3: ย้ายโค้ด** — คัด `CL` และ `FLT` มาเป็นฟังก์ชันสร้าง ไม่ใช้ global ของ study (`T`, `REDUCED`, ลม) ผ่านพารามิเตอร์แทน · เพิ่มโหมด `storm` เป็นตัวแปรเดียวที่ของใหม่
- [ ] **Step 4: รัน test + embed + `test_all`** — Expected: PASS ทั้งหมด
- [ ] **Step 5: Commit**

### Task 3: ตัววาดมุมไล่ตาม

**Files:**
- Create: `tools/gl-chase.js` (บล็อก `GL_CHASE`, global `DriftGLChase`)
- Modify: `tools/embed-pencil-world.cjs`, `tools/test_all.cjs`
- Test: `tools/test_gl_chase.cjs` (WebGL ปลอมแบบ `tools/test_gl_globe.cjs`)
- ต้นฉบับ shader/กล้อง: `studies/webgl/paper/index.html` ที่ build แล้ว — `SURF`, `SEG`, `SPR`, `PAP`, `CLD` + ส่วนแยกรูปทรง/แสง (`CBK`, `CLT`), `LIN`, `chaseCam`, `chaseD`, `buildClouds`, ฝน, ดาว/ดวงจันทร์, ไฟเมือง · **ไม่เอา** `FOG`/`gate`/`PASS` (ตัดฉากบินทะลุแล้ว), มุมบน, ปุ่มทดสอบอากาศ, ลมฝังในไฟล์

**Interfaces:**
- Consumes: Task 1 `chaseScene`, `CLOUD_LAYERS`, `PAPER_ALT_MAX` · Task 2 `createCloth`, `createFlight`
- Produces:
  - `DriftGLChase.create(canvas: HTMLCanvasElement) → {ok:boolean, draw(f:FrameInput):boolean, lost:boolean, dispose():void}` — `ok:false` เมื่อไม่มี WebGL2 · `draw` คืน `false` เมื่อ context หลุด
  - `FrameInput = {W, H, dpr, now:number /* ms */, dark:boolean, reduced:boolean, route:{posAt(prog)→{lat,lng}}, scene /* chaseScene */, wind(lat,lng)→{e,n}, coast:Array<Array<{lat,lng}>>, k:number /* zoom */, yaw:number /* ลาก */}`
- กล้อง/เมฆ: ใช้ `chaseCam` ของ study · เมฆสร้างครั้งเดียวต่อจดหมายจาก `scene.sky` ตลอดเส้นทาง (ไม่สุ่มใหม่ทุกเฟรม) วางตาม `CLOUD_LAYERS` · ฐานเมฆทุกก้อน > ความสูงกระดาษ
- เมฆใช้วิธีวาดเก็บรูปทรง + แสงสด ตามที่ `CLOUD_BAKE` ใน study ทำ (วาดเก็บใหม่ >1.4 เท่า, ระหว่างซูมยืดได้ 3 เท่า, เมฆแบบ 3 วาดสด)

- [ ] **Step 1: เขียน test ที่ล้ม** — `tools/test_gl_chase.cjs`:
  - ไม่มี `webgl2` → `create(canvas).ok===false` ไม่ throw
  - WebGL ปลอม: `draw(f)` 120 เฟรมด้วย `scene` ฟ้าโล่ง/ฝน/พายุ → ไม่ throw, ไม่มี NaN ใน uniform ใด ๆ ที่ส่งเข้า GL ปลอม
  - เมฆชุดเดียวกันทุกเฟรมเมื่อ `scene.sky` เท่าเดิม (นับก้อน + seed ก้อนแรกไม่เปลี่ยน)
  - ทุกก้อน: ความสูงฐาน > `PAPER_ALT_MAX * chaseD`
  - GL ปลอมแจ้ง context lost → `draw` คืน `false` และ `.lost===true`
- [ ] **Step 2: รัน** — Expected: FAIL
- [ ] **Step 3: ย้ายตัววาด** — โครงตาม test; ลม/ชายฝั่ง/เส้นทางมาจาก `FrameInput` แทนข้อมูลฝังของ study
- [ ] **Step 4: รัน test + embed + `test_all`** — Expected: PASS
- [ ] **Step 5: Commit**

### Task 4: เสียบเข้าแอป — ปุ่มสลับ มุมบน/ตามหลัง

**Files:**
- Modify: `index.html` (markup ใน `.veil` ใต้ `#status`; สคริปต์หลักใกล้ `syncPlay()` ~L6000 และ frame loop ~L7135)
- Test: `tools/test_gl_chase_app.cjs` (node vm โหลด `index.html` แบบ test เดิม)

**Interfaces:**
- Consumes: `DriftGLChase.create`, `DriftChaseModel.chaseScene`, แอป: `wantsGL(location.search)`, `selected`, `store.letters()`, `letterState(L,t)`, `PREVIEW` (`t = PREVIEW ? L.s + PREVIEW.h*3600000 : Date.now()`), `posAt(L,prog)`, `globePaperCondition(L,st,cache)`, `wfAt`/ลมของจดหมาย, ชายฝั่งชุดเดียวกับลูกโลก
- Produces: `<button id="btnView" hidden aria-label="มุมมอง">ตามหลัง</button>` + `<canvas id="chasecv" hidden>` ซ้อนเหนือ `#stage` ใต้ `.veil` · ตัวแปร `VIEW_CHASE:boolean`

**พฤติกรรม:**
- ปุ่มโผล่เมื่อ: `wantsGL` + `create().ok` + มี `selected` ที่ยังเดินทาง (`!arrived && !gone`) หรือกำลัง `PREVIEW` · ไม่งั้นซ่อนและ `VIEW_CHASE=false` (ข้อ 100.2: ห้ามมีปุ่มที่กดแล้วว่าง)
- กด = สลับ ข้อความปุ่มเป็นมุมที่จะไป ("ตามหลัง" / "มุมบน") · มุมไล่ตาม: `#chasecv` แสดง วาดทุกเฟรม; ลูกโลกหยุดวาด (ประหยัดแบต)
- `st.parked` → คำบรรยายใน `#status` บอกว่าติดพายุ (ใช้คำแบบเดียวกับที่แอปพูดถึงพายุอยู่แล้ว — หาใน `KIND_WORD`/คำบรรยาย hold เดิม ห้ามแต่งใหม่ถ้ามีอยู่แล้ว)
- จดหมายถึง/หาย, context หลุด, ปุ่มเปลี่ยนฉบับ → กลับมุมบนทันที
- ลาก = หมุน `yaw` · ถ่าง/ล้อ = ซูม `k` (ค่าและความเฉื่อยแบบ study)

- [ ] **Step 1: เขียน test ที่ล้ม** — `tools/test_gl_chase_app.cjs`:
  - ไม่มี `?gl=1`: ไม่มี `#btnView` ที่ `hidden=false` ในทุกขั้น และ `DriftGLChase.create` ไม่ถูกเรียก
  - `?gl=1` แต่ไม่มี webgl2: `#btnView.hidden===true`
  - `?gl=1` + GL ปลอม + จดหมายกำลังเดินทาง: ปุ่มโผล่; กดแล้ว `VIEW_CHASE===true`, `#chasecv.hidden===false`
  - เลื่อนเวลาให้จดหมายถึง → `VIEW_CHASE===false`, องก์รับเริ่มเหมือนไม่มี GL (เทียบลำดับการเรียก `openArrive`)
  - `PREVIEW.h` ครึ่งทาง → `scene.prog` ≈ 0.5 ตาม `letterState` ไม่ใช่เวลาจริง
  - GL ปลอมแจ้ง context lost → เฟรมถัดไป `VIEW_CHASE===false`, ปุ่มซ่อน
- [ ] **Step 2: รัน** — Expected: FAIL
- [ ] **Step 3: เขียนโค้ดในแอป** ตามพฤติกรรมข้างบน
- [ ] **Step 4: `node tools/embed-pencil-world.cjs --check && node tools/test_all.cjs`** — Expected: เขียวทั้งหมด
- [ ] **Step 5: Commit**

### Task 5: เมฆพายุรูปทรงใหม่ (ไฟล์ทดลองก่อน มีด่านกอล์ฟ)

กอล์ฟ (21 ธ.ค.): *"รูปทรงบางก้อนยังไม่สวยนะ anvil อะไรแบบนี้"*

**Files:**
- Create: `studies/webgl/paper/bench-giants.html` — เมฆแบบ 4 ทั้ง 5 ทรง (`gv` 1–5) ทรงเดิมเทียบทรงใหม่ เรียงคู่ ซูม 2 เท่า แสง 2 ทิศ (โครงเดียวกับ `bench-bake.html`)
- ทรงใหม่อยู่ในไฟล์ทดลองนี้เท่านั้นจนกอล์ฟเลือก

- [ ] **Step 1:** ทำ bench ทรงเดิม 5 ทรง แล้วให้กอล์ฟชี้ว่าทรงไหนไม่สวยและไม่สวยตรงไหน (ห้ามเดา)
- [ ] **Step 2:** แก้ทีละทรง ทีละตัวแปร ภาพก่อน/หลังให้กอล์ฟดูทุกรอบ
- [ ] **Step 3 (หลังกอล์ฟเลือก):** ย้ายทรงที่ผ่านเข้า shader `CLD` ใน `studies/webgl/paper/build_paper.py`/`base.html` และ `tools/gl-chase.js` · รัน `node tools/test_gl_chase.cjs` + `test_all` · Commit

### Task 6: ตรวจจริง + บันทึก

- [ ] เปิด `index.html?gl=1` ในเบราว์เซอร์ จอ 390×844: ฟ้าโล่ง / รหัส 2 / 3 / ฝน / พายุ / กลางคืน / ติดพายุ / ลิงก์เก่าไม่มี `wc` / จดหมายเคลือบในฝน — ไม่มี error, ภาพแต่ละแบบส่งให้กอล์ฟ (แยก "ตรวจแล้ว" กับ "ยังไม่ตรวจ")
- [ ] เปิดโดยไม่มี `?gl=1`: เทียบภาพกับ commit ก่อนเฟส ② ต้องเหมือนเดิม
- [ ] กอล์ฟวัด iPhone `?gl=1&prof=1` ผ่าน LAN: นิ่ง / ลากหมุน / ซูม / ฝนหนัก / ติดพายุ — เป้า ≥ 50 fps
- [ ] บันทึก `DRIFT_DECISIONS.md` ข้อ 179.x: ปุ่มสลับมุม, ติดพายุ = หมุนวน, เส้นทางเอียงเป็นภาพอย่างเดียว, สเกลหนังสือภาพ + ชั้นเมฆ, ตัดฉากบินทะลุเมฆ, เมฆวาดเก็บรูปทรง/แสงสด, ผล fps iPhone
- [ ] Commit (ไม่ push)

---

## นอกขอบเขตแผนนี้

- ฉากปล่อย/ฉากรับ (เฟส ③) — ใช้ `DriftPaperCloth` จาก Task 2 ต่อ · ตัดสินเรื่อง merge WIP ก่อนเริ่ม ③ (spec §10)
- เปิด GL เป็นค่าตั้งต้น / deploy — หลังครบทุกเฟส (กอล์ฟ 179.8)
- `cloud_cover`, เสียง, ภูเขา, จุดพัก (spec §8)
- หาที่มาของ ~7 ms ใน `clouds` ของ study (ไฟเมือง/กระดาษ) — ทำถ้า Task 6 วัดได้ต่ำกว่าเป้า
