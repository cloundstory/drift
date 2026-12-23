# drift

จดหมายที่ใช้เวลาเดินทางจริง เพราะลมจริงเป็นคนพาไป

เขียนจดหมาย เลือกปลายทาง แล้วปล่อยให้ลมพา — เส้นทางกับเวลาที่ใช้
คำนวณจากพยากรณ์ลมจริงของ [Open-Meteo](https://open-meteo.com/)
จดหมายอาจถูกลมพาอ้อม จอดรอพายุ หรือหลงทางไปเลยก็ได้

**หลักการกำกับ: ลมคือพระเอก** — ทุกอย่างในแอปมีอยู่เพื่อให้เห็นลม
ไม่ใช่ให้ลมเป็นฉากหลังของอย่างอื่น

---

## โครงสร้าง

| ไฟล์ | คืออะไร |
|---|---|
| `index.html` | ตัวแอปทั้งหมด — ไฟล์เดียว ไม่มี dependency ไม่มี build step |
| `sw.js` | service worker · ใช้งานออฟไลน์ได้ |
| `wind/` | แคชลมของภูมิภาค — สร้างอัตโนมัติ อย่าแก้มือ |
| `tools/fetch_wind.py` | ตัวดึงลมมาเก็บเป็นแคช |
| `.github/workflows/wind.yml` | รันตัวดึงทุก 6 ชั่วโมง |
| `drift-demo.html` · `drift-th.html` | หน้าโชว์ สร้างจากแกนเดียวกับแอป |
| `proto/` | ต้นแบบงานภาพ |
| `cinematic-letter-studies.html` | ศึกษาฉากปล่อย–รับและผิวกระดาษ · A เดิม / B ละเมียด / C ร่อนต่อเนื่อง · ข้อมูลจำลองแยกจากแอป |
| `sea-creature-studies.html` | ศึกษางูทะเลบนผิวลูกโลก · เทียบภาษาเส้นสามแบบก่อนสร้างสัตว์และตำนานตามภูมิภาค |

**เอกสารหลัก**

- `DRIFT_MASTER_PRODUCT_SPEC.md` — ทิศทางผลิตภัณฑ์และ roadmap Phase 0–6 ปัจจุบัน
- `PHASE0_AUDIT.md` — ผลตรวจ source ล่าสุด 5 ต.ค. 2026 และทางเข้าเอกสาร architecture/render/data/privacy/performance
- `PHASE0_STABILIZATION.md` — ช่องว่างที่แก้แล้ว พร้อม regression/browser evidence และขอบเขตที่ยังต้องตรวจ
- `PHASE1_RENDER_LIFECYCLE.md` — P1-A วงจรวาดเดียว, visual clock/visibility และ reduced motion พร้อม tests/browser evidence
- `PHASE1_RENDER_LAYERS.md` — P1-B แยกชั้น globe/shared frame คงลำดับภาพ พร้อม drawing parity และ browser evidence
- `PHASE1_SCENE_QA.md` — whole-scene browser timings หลังย้าย B, cold/warm/drag/forecast/hero พร้อมขอบเขตที่ยังต้องตรวจบนอุปกรณ์จริง
- `PHASE2_RELEASE_CONTRACT.md` — เริ่มเดินทางตอนปล่อยจริง, ร่าง/ยกเลิก/retry/export และการทยอยเตรียมภาพก่อนปล่อย
- `living-world-studies.html` + `LIVING_WORLD_STUDY.md` — เทียบงานภาพ A / B / C บนลูกโลกจริงก่อนเลือกทิศทางและย้ายเข้าแอป
- `DEVELOPMENT_TODO.md` — รายการงานตาม master phase; แยกงานที่ทำและตรวจแล้วจากงานถัดไป
- `NEXT.md` — เหลืออะไรบ้าง **เปิด session ใหม่เริ่มที่นี่**
- `DRIFT_DECISIONS.md` — บันทึกการตัดสินใจทุกข้อพร้อมเหตุผลและตัวเลขที่วัดได้ **อ่านอันนี้ก่อน**
- `BUILD_NOTES.md` — วิธี build หน้าโชว์และแคชลม
- `LETTER_WIND_CONCEPT.md` — สเปกตั้งต้น (บางส่วนถูกแทนที่แล้ว อ่านคู่กับ DECISIONS เสมอ)
- `AUDIT_20260824.md` — ผลตรวจงานรอบล่าสุด

## รันในเครื่อง

```bash
python -m http.server 8777
```

แล้วเปิด <http://localhost:8777/>

ถ้ามี Node.js ใช้ `node tools/preview.cjs 8733` ได้โดยไม่ต้องติดตั้ง dependency
ทดสอบข้อมูลด้วย `node tools/test_phase0.cjs`; browser fixtures อยู่ที่ `/tools/phase0-browser-qa.html`

เปิดจากไฟล์ตรง ๆ (`file://`) ก็ได้ แต่ลิงก์จดหมายจะใช้ได้เฉพาะเครื่องตัวเอง
และแคชลมจะโหลดไม่ได้ (แอปจะถอยไปยิง API เอง)

## แคชลม

```bash
python tools/fetch_wind.py
```

ดึงลม 1,480 จุดครอบไทยและทะเลรอบข้าง เขียน `wind/th-<hash>.bin` กับ manifest
ใช้ไลบรารีมาตรฐานล้วน เว้น batches อย่างน้อย 61 วินาที รวมเวลาปกติอย่างน้อย 3 นาที

workflow ตั้งให้รันทุก 6 ชั่วโมง; ต้องนำการแก้ worker/workflow ล่าสุดขึ้น repo จึงจะใช้ guard รุ่นใหม่
ถ้าเพียงต้องการอัปเดต checkout ใช้ `tools/sync_wind.py --revision <commit SHA เต็ม>`
เพื่ออ่านแคชที่มีแล้วจาก GitHub โดยไม่ใช้โควตา weather API เพิ่ม
ตรวจ bundle ด้วย `python tools/validate_wind.py` ก่อนใช้งาน ดูผลล่าสุดใน `WEATHER_CACHE_REFRESH.md`
รายละเอียดและงบโควตาอยู่ใน `BUILD_NOTES.md` กับข้อ 58 ของ `DRIFT_DECISIONS.md`

## สถานะ

เฟส 1 — **ไม่มี backend** ทุกอย่างที่ผู้รับต้องใช้อยู่ในลิงก์
ผู้ส่งกับผู้รับต้องคำนวณเส้นทางออกมาตรงกันทุกหลัก

เฟส 2 (ยังไม่เริ่ม) — ล็อกอิน โควตา และของที่ระลึกระหว่างทาง
