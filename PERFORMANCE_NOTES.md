# Drift — Performance baseline and risks

Baseline: 5 ต.ค. 2026 · local file metrics + source audit + synthetic core execution

> ตัวเลขด้านล่างเป็นก่อน patch; metrics หลังแก้อยู่ใน `PHASE0_STABILIZATION_EVIDENCE.json` แก้ lifecycle/cache บางส่วนแล้วตาม [PHASE0_STABILIZATION.md](PHASE0_STABILIZATION.md) ยังไม่มี FPS/memory benchmark ใหม่
> หลัง P1-A: file metrics อยู่ใน `PHASE1_RENDER_EVIDENCE.json`, synthetic 30/60/120 Hz และ browser callback sample อยู่ใน [PHASE1_RENDER_LIFECYCLE.md](PHASE1_RENDER_LIFECYCLE.md); ยังไม่มี physical FPS/memory/render p95 benchmark
> 7 ต.ค.: whole-scene callback p95/cold/warm/drag/forecast/hero ใน local browser และ release prewarm ก่อน/หลังอยู่ใน [PHASE1_SCENE_QA.md](PHASE1_SCENE_QA.md), ข้อมูลดิบ `PHASE2_RELEASE_BROWSER_QA.json` แล้ว — ยังไม่มี physical device/GPU/memory benchmark และยังมี cold world spike

## ตัวเลขที่วัดในรอบนี้

| File | Raw bytes | Local gzip estimate |
|---|---:|---:|
| index.html | 991,185 | 435,809 |
| sw.js | 2,305 | 1,063 |
| drift-demo.html | 192,974 | 70,351 |
| drift-th.html | 192,997 | 70,368 |
| wind/th.bin | 100,991 | 101,044 |

`index.html` มี 8,525 lines, script text รวม 558,610 characters และ base64 data URLs 12 ชุดรวม 311,175 characters ตัวเลข characters ไม่ใช่ UTF-8 bytes โดยเฉพาะข้อความไทย Gzip วัดจากไฟล์ในเครื่อง ไม่ใช่ transfer size, server compression, load time หรือ browser parse/decode cost ที่วัดจาก deployment

แคชลม inflate ได้ 213,120 bytes ตาม schema v3/nv6; แม้โครงสร้างถูกต้อง แต่ snapshot ใน checkout นี้หมดอายุแล้ว ณ audit date ต้องตรวจ fixture freshness ก่อนตีความฉากที่ไม่มีอากาศ ไม่รัน fetch_wind.py ระหว่าง audit เพราะจะยิง network และเปลี่ยน weather assets

Four synthetic simulations มี position parity/determinism/finite coordinates ครบ เป็น correctness evidence ไม่ใช่ FPS benchmark Case พายุคงที่ให้ 208.56 ชั่วโมง จึงไม่ควรใช้ข้อความเก่า “worst case 144h” เป็น hard invariant ต้องวัดกับ realistic weather/route fixtures และตรวจพฤติกรรมเมื่อเดินทางเกิน forecast horizon โดยคง version ของลิงก์เดิม

## Existing optimizations ที่รักษาไว้

- surface cache ตาม rotation/zoom/viewport/sun bucket; stroke grouping และ viewport culling
- coast resolution ตาม zoom; moving surface LOD เมื่อ average paint cost เกิน 6ms
- DPR cap 2 สำหรับ stage/หลาย canvas; QR cap 3 เพราะเน้นความคมของช่อง
- grain/hero textures/buffers reuse; memoized journey field/path/streams/time buckets
- animated flying mesh cap `CFG.MAX_ANIM=6`; จดหมายที่เหลือเป็นจุด
- particle source caps: stars 55, dust 26, rain 40, snow **42 ตามโค้ด** และ splashes 14; snow pile 72 slots สูงสุด 17px
- main frame ข้ามงานเมื่อ document.hidden และไม่ render globe เมื่อ sheet ทั่วไปเปิด
- weather field ใช้ regional tile เพื่อไม่โหลด 225 forecast points ทุกครั้งในพื้นที่ที่ครอบคลุม

ตัวเลข snow ≤36 ในผลเก่าเป็น observed workload ไม่ใช่ source cap; ความมี cap ของ particles ไม่รับรองว่า archive/ทุก Map/cache storage มี cap

## Hotspot candidates จาก source

| พื้นที่ | เหตุผลที่ควร profile | การแก้ที่ควรทดลอง |
|---|---|---|
| store.letters → render/UI | JSON.parse whole archive หลายครั้ง/เฟรม; all records ประเมิน state ทุก frame | in-memory validated store + selectors; serialize เฉพาะ mutation |
| hero + main frame | multiple rAF ownership และ renderGlobe อาจวาดซ้ำ | scene owner เดียว, explicit start/stop/cancel |
| off hero loops | dTick/aTick/xTick schedule ก่อน phase check; callbacks ยังวน | cancel/clear RAF id เมื่อ finish และ handle visibility |
| renderSky/sizeCanvas | assign width/height ทุก frame แม้ขนาดคงเดิม; reset context | resize เฉพาะ viewport/size เปลี่ยน |
| drawPaper/cBody input | repaint procedural texture ระหว่างทุก keystroke | coalesce resize/input redraw โดยไม่ทำ paper ยืดเมื่อ layout เปลี่ยน |
| cold path/streams/rainMarks | decode/integration/geometry ใหม่เมื่อเลือกฉบับหรือเปลี่ยน bucket | วัด cold vs warm; incremental bounded caching |
| globe rotation/twilight/cities | cache miss ตอนลาก, multi-layer terminator และ live city gradients | รักษา batching/culling; adaptive ลด secondary work ก่อน hero |
| layout query | fitBox/pads และ DOM rect reads จาก camera paths | snapshot layout เมื่อ dirty; ระวัง status/keyboard เปลี่ยนจริง |
| caches after record changes | rain cache ไม่ clear/cap; maps บางชุด global clear จนงาน cold burst | explicit invalidation + bounded retention/LRU เมื่อมีหลักฐาน |
| wind freshness | memoized manifest และ cached ambient values ค้าง session | TTL/revalidation + abort/timeouts; loading state ที่ไม่แต่งอากาศ |
| service-worker wind versions | query issued สร้าง cache entry ใหม่ไม่มี eviction | bounded version retention; cache only successful responses |

แต่ละข้อเป็น candidate ยังไม่ได้ยืนยันต้นทุนบนมือถือ ไม่ควรลดจำนวนดาว/ฝนเพื่อกลบ lifecycle/storage hotspot โดยยังไม่ได้วัด

## Reduced motion / adaptive quality gap

มี motion reduction บางส่วน แต่ยังไม่ใช่ policy ครบฉาก T-based motion ช้าลง ขณะที่ dt-based particles, hero clocks และบาง UI transition ยังแยกกัน ไม่พบ user AUTO/HIGH/LOW หรือ capability policy ของทุก layer ห้ามถือว่า existing surface LOD เท่ากับ adaptive quality ตาม master

## ตัวเลขเดิมและข้อจำกัด

`DRIFT_DECISIONS.md` ข้อ 178 รายงาน background scene 0.72–0.93ms/frame และ array counts จาก 800 frames; ข้อ 166 รายงาน multi-layer terminator ถูกกว่า blur ตัวเลขเหล่านี้เก็บเป็น historical evidence เท่านั้น ไม่ใช้ยืนยัน whole-app 60fps บน mobile Safari/Android ปัจจุบัน ไม่ได้วัด contrast/FPS/network/memory/load time ใหม่ด้วย browser รอบนี้

## แผนวัดก่อนเข้า Living World

ทดสอบด้วย fresh browser profile/isolated origin เพราะ study harness บางตัวล้างข้อมูลจริง สร้าง fixture fixed seed/time/weather 0/1/6 animated letters และ archive 10/100/500 ฉบับ เก็บ case idle ≥10s, drag/pinch, select/cold cache, forecast, compose keyboard, release, arrival, replay และ background/resume ใน light/dark/low/reduced motion

บันทึก: device/browser/version, viewport/DPR, seed/source freshness, cold/warm cache, frame median/p95/max, long frames, layer CPU timing, active callbacks, memory delta, cache/particle count และ network waterfall เทียบ before/after ด้วย fixture เดียวกัน ภาพต้องดูที่ขนาดจริงและพ้น transition; service worker ต้องยืนยันว่ารับ build ใหม่แล้ว

เป้าหมาย mobile-first: frame budget อ้างอิง 60Hz ≈16.7ms; touch ต้องตอบสนอง, hero sequence ยัง coherent ใน low quality, ไม่มี allocation/Map/CacheStorage โตต่อเนื่อง และ reduced motion ไม่ต้องดู movement-heavy scene เพื่อทำงานหลัก ไม่ตั้ง acceptance ว่า “ผ่าน” จาก desktop source timing เพียงตัวเดียว
