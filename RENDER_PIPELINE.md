# Drift — Render pipeline

Baseline: 5 ต.ค. 2026 · source audit ก่อน patch; เลขบรรทัดและรายละเอียดด้านล่างเป็น snapshot เดิม

> ปัจจุบันรวม continuous RAF ไว้ที่ `RENDER` แล้ว: scene dispatch เดียว, elapsed delta, visual clock หยุดเมื่อ hidden และ reduced-motion hero fallback ดู [PHASE1_RENDER_LIFECYCLE.md](PHASE1_RENDER_LIFECYCLE.md) ส่วน cache/resize/study/storage จาก Phase 0 ดู [PHASE0_STABILIZATION.md](PHASE0_STABILIZATION.md)

> P1-B แยก environment/world/weather/routes/letters และเตรียม shared frame แล้ว ดู [PHASE1_RENDER_LAYERS.md](PHASE1_RENDER_LAYERS.md) รายละเอียดด้านล่างคงไว้เป็น source audit ก่อน patch; ภาพ B ยังอยู่ในแบบศึกษา

## Frame และเจ้าของเวลา

`frame(now)` (`index.html:5919`) ใช้ delta time cap 0.05 วินาที ข้ามงานเมื่อ `document.hidden` และเดิน `T` ช้าลง 4 เท่าเมื่อ `REDUCED` เปิด เมื่อ forecast/sent เปิดจะวาด `fcSky`; ถ้าไม่มี sheet จะวาด globe; sheet อื่นหยุดงานนี้

ยังมีวงจรอื่น: `writeLoop`, `candleStep`, `dTick`, `aTick`, `xTick` แต่ละตัวถือ rAF ของตัวเอง บางตัวเดินเวลา `1/60` ต่อ callback แทน elapsed time `dTick/aTick/xTick` schedule callback ก่อนตรวจ phase=off และ finish ไม่ cancel ทำให้ callback ว่างยังวนหลังใช้ scene ครั้งแรก Main loop กับ hero บาง phase เรียก `renderGlobe()` ร่วมกันได้ ผลเสียต่อ frame time ต้องวัดจริง ไม่ใช้ข้อสังเกตนี้แทน benchmark

## ลำดับภาพจริงใน renderGlobe

```text
clear stage → G.step → paintSky (CSS background light)
  → stars / shooting star
  → grain (cached paper surface)
  → dust (origin wind; disappears in rain)
  → syncDecks / origin rain / snow / splash / lightning glow
  → globeShade
  → build letter states / apply replay sun time
  → G.sphere (cached globe surface + live night lift/city glow)
  → G.fog (destination-out + selected letter opening)
  → G.restoreNight
  → selected journey: hatchClouds / fogWx / rain / snow / ice / bolts
  → selected journey: driftStreams (wind + vortex)
  → trails / sender + recipient nodes / lost ghosts
  → flying letters (up to MAX_ANIM mesh; remaining dots)
```

อ้างอิง `index.html:5740–5891` Background weather อยู่หลังโลกโดยตั้งใจเพื่อให้ globe เด่น ลมของ journey อยู่เหนือหมอกและอากาศเพื่อให้รู้ว่าจดหมายขี่กระแสไหน จดหมายอยู่เหนือหมอกเช่นกัน ห้ามสลับ layer โดยถือว่าเป็นเพียง visual optimization

**แยกอากาศสองพื้นที่:** origin ambient weather ขับดาว/ฝุ่น/ฝนใกล้ผู้ใช้; snapshot ใน record ขับอากาศบน journey globe ไม่ควรผูกสองชุดให้เคลื่อนตามกันโดยไม่มีเหตุผล

## Globe surface

`G.paint()` วาด back coast/grid, globe base, daylight gradient, softened night terminator, front linework และ rim ใช้เส้นหลายชั้นสำหรับ twilight ไม่ใช้ `ctx.filter` เป็นตัวทำ blur ตามการตัดสินใจข้อ 165–168

`G.sphere()` (`3724`) cache surface ด้วย key จากมุมหมุน/zoom ที่ปัด, viewport, fast flag และ `sunKey()` ดวงอาทิตย์ปกติ bucket 5 นาที; replay bucket 15 นาที เฉพาะเมื่อ key เปลี่ยนจึงเรียก paint และเก็บต้นทุนแบบ moving average

Adaptive ที่มีจริงเป็น **surface LOD เฉพาะขณะเคลื่อน** ถ้า `_cost > PAINT_BUDGET=6ms`; ไม่ใช่ quality policy ของทุก layer ไฟเมืองและ liftNight วาดสดทุกเฟรมเพื่อให้โลกมีชีวิต Theme เปลี่ยนต้อง invalidate cache รวมกับ CSS/สี paper

## Canvas/cache inventory

| พื้นที่ | ของที่ cache / lifecycle |
|---|---|
| `stage`, `G._cv` | stage กับ surface offscreen; DPR cap 2 |
| `G._fcv`, `G._rcv` | fog mask / night restoration buffers; resize เมื่อ viewport เปลี่ยน |
| `GRAIN` | texture ตาม W/H; ป้าย “paper surface” ไม่ใช่ foreground particle |
| `_skyKey`, `_deckKey` | CSS sky และ DOM collision decks; ลด style/layout งานซ้ำ |
| `_driftCache`, `_wfCache` | path/decoded field ตาม letter id; clear เมื่อ saveAll |
| `_rainCache` | rain field ตาม letter id; ไม่พบ cap/clear ใน saveAll |
| `_rainMarks` | ตาม id + time bucket; clear ทั้งชุดเมื่อ size > 40 ก่อน insert |
| `_streamCache` | id + bucket; saveAll clear; clear ทั้งชุดเมื่อ size > 60 หลัง insert |
| `_ssCache` | storm strands id + bucket; clear ทั้งชุดเมื่อ size > 24 ก่อน insert |
| `dTEX`, `dTEX_BACK`, `D_GRAIN`, `D_PAT` | hero paper front/back textures, noise และ pattern |
| `cPaper`, `rCanvas`, `rSnow` | compose/read paper และ removable snow; แยก DOM text จาก texture |
| `fcSky`, `flycv`, `myQR` | forecast, hero mesh, pairing QR |

ข้อควรระวัง: cap ของ particle ไม่ได้แปลว่า cache ทั้งแอปมี cap และ saveAll ไม่ clear `_rainCache/_rainMarks/_ssCache` ข้อมูลฝนเก่าอาจค้างเมื่อ record id เดิมถูกเปลี่ยน ต้องมี invalidation contract ครบทุกระบบ

## Paper และ hero scenes

- `drawFlutter()` + `meshPoints()` ใช้กระดาษขนาดเล็กบน globe/forecast
- `drawPaper()` (`4759`) สร้างกระดาษหน้าเขียน/อ่านจาก id, age, wet/gust/storm/ice; ใช้ seeded patterns เพื่อให้เปิดซ้ำเห็นใบเดิม
- `tracesOf()` (`5229`) เปลี่ยน journey snapshot เป็นร่องรอย; snow ปัจจุบันนับเป็น wet ด้วย เก็บพฤติกรรมเก่าไว้จนมี version
- `dBuildTex()` สร้าง texture พร้อมข้อความ; `dWarp()` ฉาย mesh มี curl/perspective และ LOD ตามระยะ; release/arrival/lost ใช้ renderer ร่วมกัน
- Gesture ใช้กับช่วง release animation; simulation ถูกคำนวณและบันทึกก่อนหน้าแล้ว จึงไม่ได้ใช้แรง swipe เร่งเส้นทางจริง
- Arrival มี globe hold → fall → landing → wait for tap → pickup; lost มี globe → snatch → tumble → gone → callback

## Reduced motion และ depth gap

มี CSS ลด transition/transform ในบางส่วน และ `REDUCED` ลด `T` แต่ origin particles ใช้ `dt` ของตัวเอง Hero/write/candle clocks ไม่ได้ผ่าน motion policy เดียวกัน และ `REDUCED` อ่านครั้งเดียวตอนโหลด ยังไม่รองรับ preference เปลี่ยนระหว่าง session ครบทุกระบบ

มีดาว ฝุ่น grain shadow/rim/cloud depth และ city twinkle แล้ว **ยังไม่พบระบบ parallax layer coefficients ร่วมกัน**, quality AUTO/HIGH/LOW ที่ครอบทั้งฉาก หรือ reduced-motion hero fallback ตาม master จึงควร audit/แยกของเดิมก่อนเติม depth เพิ่ม

## Boundary สำหรับ Phase 1

เสนอ API แนวคิด ไม่ใช่ไฟล์ที่สร้างแล้ว: `renderEnvironment(ctx, frameState)`, `renderWorld(ctx, journeyState)`, `renderJourney(ctx, journeyState)`, `renderLetters(ctx, letterStates)`, `renderHero(ctx, sceneState)` โดย frameState ถือ delta/time/viewport/theme/quality/reduced-motion การวาดควรไม่ทำ network หรืออ่าน/parse persistence ทุก layer

เกณฑ์รับ refactor: order เดิมคงอยู่, path/arrival timestamp/link format ไม่เปลี่ยน, scene clock ไม่เดินซ้ำ, inactive scene ไม่สร้าง rAF ต่อ, resize/theme invalidation ครบ และ study adapters ยังทำงาน ก่อนเทียบภาพ/FPS บนจอมือถือขนาดจริง
