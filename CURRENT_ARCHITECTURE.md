# Drift — Current architecture

Baseline: 5 ต.ค. 2026 · source audit · เลขบรรทัดอ้างอิง baseline นี้

> Snapshot ก่อน patch; storage/study/SW/dialog lifecycle ล่าสุดดู [PHASE0_STABILIZATION.md](PHASE0_STABILIZATION.md) ขอบเขต simulation/rendering architecture หลักยังเดิม
> P1-A รวม scene loops เป็น continuous `RENDER` owner แล้ว ดู [PHASE1_RENDER_LIFECYCLE.md](PHASE1_RENDER_LIFECYCLE.md) สำหรับ delta/visibility/motion contract ล่าสุด
> 7 ต.ค.: release มี transaction, persisted draft แยก outgoing และ cooperative weather prewarm แล้ว ดู [PHASE2_RELEASE_CONTRACT.md](PHASE2_RELEASE_CONTRACT.md); whole-scene browser timings ใน [PHASE1_SCENE_QA.md](PHASE1_SCENE_QA.md)

## โครงสร้างปัจจุบัน

Static web app ไม่มี package/build step สำหรับหน้าแอปหลัก `index.html` รวม HTML, CSS, font/icon แบบ data URL และ JavaScript ไว้ในไฟล์เดียว Canvas 2D ฉายทรงกลมเป็นภาพ 2.5D; DOM sheets รองรับเขียน อ่าน Port และการตั้งค่า ยังไม่มี relay, account authentication, encrypted storage หรือ sync

```mermaid
flowchart LR
  DOM[DOM sheets / gestures] --> State[global app state]
  State --> Core[weather snapshot / deterministic simulation]
  Core --> Render[Canvas globe / paper / weather]
  State --> Storage[LS / store / localStorage]
  State --> Codec[JSON / compression / base64url]
  Codec --> Share[fragment link / file / clipboard / share sheet]
  Weather[Open-Meteo / regional wind cache] --> Core
  SW[service worker] --> Shell[offline shell / same-origin cache]
```

| พื้นที่ | หน้าที่/จุดอ้างอิง |
|---|---|
| `index.html:1–1103` | splash preflight, styles, sheets, canvas และ controls |
| `index.html:1111` | local error log; `CFG` เริ่ม 1143 |
| `index.html:1287` | LS wrapper, store, codec และ validation |
| `index.html:1402` | geocode/reverse lookup และ weather cache/live services |
| `index.html:1708` | simulate; field codec, drift geometry, storms, state และ copy |
| `index.html:2880` | weather drawing; `G` เริ่ม 3361; paper drawing เริ่ม 4291 |
| `index.html:4825` | app state, viewport, gestures, local text filters |
| `index.html:5131` | Port identity, address link, contacts, weather at origin |
| `index.html:5282` | environment rendering; main frame เริ่ม 5919 |
| `index.html:5944` | status/Port/inbox navigation; onboarding และ pairing |
| `index.html:6885` | identity/compose; send/forecast เริ่ม 7111; read เริ่ม 7296 |
| `index.html:7487` | receive, notifications, export/import/wipe, event wiring |
| `index.html:7721` | paper hero mesh และ release/arrival/lost scenes |
| `index.html:8405` | boot route, theme synchronization และ periodic arrival polling |
| `sw.js` | shell install, same-origin caching, offline fallback |
| `tools/fetch_wind.py`, `.github/workflows/wind.yml`, `wind/` | สร้าง weather tiles ตาม schedule; ไม่ใช่ letter backend |
| `proto/`, `*-studies.html` | studies บางหน้าใช้ runtime จริงผ่าน iframe/eval |
| `drift-demo.html`, `drift-th.html`, `all-on-globe.html`, mobile studies | หน้าโชว์/ทดลองแยก; ไม่ถือว่า feature parity กับ index |
| `brand/`, `tools/` | brand assets และสคริปต์สร้าง/แก้ไฟล์ระหว่างพัฒนา |

ไฟล์ `index.backup-*`, ภาพตรวจงาน และ `.claude/` บางส่วนถูก ignore; ไม่ใช่ runtime entry point ไม่ลบโดยอาศัยเพียงว่าไม่ถูก track

## State ownership

| State | ความหมาย |
|---|---|
| `sheetOpen` | sheet เดียวที่เปิด; `openSheet()` ปิด sheet ก่อนหน้า ไม่ใช่ navigation stack |
| `selected` / `current` | จดหมายที่ globe เลือก / จดหมายหน้าอ่าน |
| `pending` | prepared draft พร้อม body, weather, simulation 3 แบบเคลือบ |
| `releaseSession` | prepared/committing/committed/cancelled transaction; cancel/commit ครั้งเดียวและ guards ของงานเตรียมภาพ |
| `lw.v1.draft` | validated local draft หลังถามสายลม; restore ใน compose และรวม archive v2 แยกจาก outgoing |
| `pendTo`, `pendPortTo`, `sendOK` | destination, local contact association, ยืนยัน PII warning |
| `firstRun`, `originAfter`, `resumeSwap` | continuation ระหว่าง onboarding/ตั้งต้นทาง/แลกที่อยู่ |
| `pendPort`, `viewPort`, `inboxPort`, `inboxMode` | pairing และ filter ของกองจดหมาย |
| `PREVIEW` / `SUN_MS` | virtual replay time; ไม่แก้ record เวลาเดินทางจริง |
| `G` | globe camera, inertial drag/zoom, cached surface และ render helpers |
| `WIND_HERE`, `RAIN_HERE`, `WC_HERE` ฯลฯ | weather ของต้นทางสำหรับฉาก; แยกจาก snapshot ของจดหมาย |
| `dPHASE` | `off → prepare → wait → commit → fly → done → off`; cancel กลับ compose, failure กลับ wait |
| `aPHASE` | `off → globe → fall → land → wait → pick → read → off` |
| `xPHASE` | `off → globe → snatch → tumble → gone → off` |
| `dir/read/nf/pk/gs/sw/tp` ใน record | local direction/read/notification/picked/lost-scene/snow-swept/contact flags |

`letterState(L, now)` คำนวณ progress/parked/arrived/gone จากเวลาและ `lg/th/lo`; ไม่มี server lifecycle ความเที่ยงตรงขึ้นกับนาฬิกาเครื่องด้วย

## Core navigation และ interaction inventory

| จุดเริ่ม | เส้นทางจริง | Pillar |
|---|---|---|
| เปิดพร้อม fragment | ingest letter หรือ Port ก่อน onboarding | Privacy, Distance |
| ผู้ใช้ใหม่ไม่มี fragment | intro → ตั้ง origin → compose ฉบับแรก → forecast → release → ask → newport | Time, Distance |
| เขียนตามปกติ | compose → ถ้าจำเป็นเตือน PII → forecast/เลือก coating → confirm → release scene → sent/share | Privacy, Weather, Time |
| อยู่บน globe | drag, pinch, wheel, tap marker/status → เลือก/อ่านจดหมาย | Distance, Time, Weather |
| ปุ่ม Port บนแถบ | porthome → inbox ตามคน/สถานะ, port1, mine/QR; เก็บ/ให้ที่อยู่กลับ | Privacy, Distance, Memory |
| เขียนถึงคนที่เก็บไว้ | port1/fillWho → applyPort/pickPort → compose | Privacy, Distance |
| รับก่อนถึง | waiting world/ข้อความสถานะ; calendar หรือ browser notification | Time, Weather |
| รับเมื่อถึง | arrival globe → paper fall/landing → แตะหยิบ → read | Distance, Time, Memory |
| จดหมายหาย | lost scene → read state; ผู้ส่งยังเห็นสำเนา | Weather, Memory |
| อ่าน/ย้อนดู | paper traces, snow sweep, journey log, replay เฉพาะถึง/หายแล้ว | Weather, Memory |
| เมนู | vault/settings, install help, bug report | Privacy / ความน่าเชื่อถือของ core loop |

Supporting features: theme/contrast/mobile keyboard/reduced motion สนับสนุนการเข้าถึง core loop; local content filter/PII warning สนับสนุน Privacy; coating เป็นการเตรียมกระดาษต่อ Weather ไม่ใช่ achievement ไม่มี feed/followers/likes ที่ต้องเพิ่มเพื่ออธิบายผลิตภัณฑ์

**Target จาก master:** WRITE → RELEASE → DRIFT → WAIT → ARRIVE → READ → REMEMBER

Actual flow มี forecast/confirmation ก่อน swipe และ **commit จดหมายก่อน swipe** (`confirmSend:7242`, `openDrift:8090`, `dLaunch:8018`) จุด commit เป้าหมายควรผูกกับ release; เป็นงาน Phase 2 ที่ต้องออกแบบการคืน draft/ปิดแอป/พื้นที่เต็ม ไม่ใช่ safe refactor ที่ย้ายบรรทัดได้ทันที คง forecast เป็นการเตรียมตัวระหว่างนี้ และไม่ให้ gesture เปลี่ยนเวลาเดินทางระยะยาว

## Coupling, duplication และ technical debt

- `renderGlobe`, UI และ hero scenes ร่วม global state/canvas; ควรมีเจ้าของ frame lifecycle เดียวก่อนเพิ่ม layer
- Inbox/Port/status ประกอบ grouping และ `letterState` ซ้ำหลายทาง ไม่ได้พิสูจน์ว่าทุกส่วนเป็น duplicate ที่ลบทิ้งได้ ควรแยก selector/query หลังมี behavioral checks
- `store.letters()` JSON.parse ใหม่ทุกครั้งและ `saveAll()` invalidate cache เพียงบางชุด
- `sanitizeRec`, `sanitizePort`, import `me`, local storage hydration ใช้ความเข้ม validation ต่างกัน
- Receive จำแนก owner ด้วยชื่อ; Port ขาเข้าจับกลุ่มด้วยชื่อ ไม่ใช่ authenticated identity
- Theme CSS, `SKIN`, `PAPER`, `CFG.FOG` ต้อง sync กัน; candle ยังอ่าน OS scheme โดยตรง
- Comments บางส่วนเก่า เช่น `sampleWx` บอก cache ไม่มี wc/prs ทั้งที่ manifest nv=6; README กล่าว zero dependencies แต่ runtime ใช้ Web APIs ที่มี fallback ต่างกัน
- Study harness อาศัยชื่อ global ผ่าน eval เช่น `previewable`; ย้ายเป็น modules โดยไม่ทำ adapter จะทำ study พัง
- ข้อห้ามเดิมที่ยังรักษา: ไม่ปรับ `WF.VER` จนลิงก์เก่าตก fallback, ไม่แก้ snow/wet สำหรับ record เก่าโดยไม่มี version, ไม่เอา Port/inbox คืนเมนู settings

## ขอบเขต refactor ที่เสนอ (ยังไม่ได้สร้าง)

เริ่มจาก render orchestrator + environment layers + quality/lifecycle ให้คง API เดิมก่อน จากนั้น storage validation/serialization, journey selectors และ motion scene lifecycle แยก simulation/codec ออกจาก DOM เป็นลำดับถัดไป ใช้ namespaced adapters ให้ studies จนเปลี่ยน harness เสร็จ ไม่จำเป็นต้องเพิ่ม framework/3D engine/build tool ใน Phase 0
