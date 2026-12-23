# Drift — Phase 0 audit

วันที่ตรวจ: 5 ตุลาคม 2026 · อ้างอิง `DRIFT_MASTER_PRODUCT_SPEC.md` v1.0

> เอกสารนี้เป็น baseline **ก่อนแก้ runtime** ผลแก้และการตรวจล่าสุดอยู่ใน [PHASE0_STABILIZATION.md](PHASE0_STABILIZATION.md) เก็บข้อค้นพบด้านล่างไว้เพื่อเทียบก่อน/หลัง

## ผลสรุป

Drift มีแกนประสบการณ์อยู่แล้ว: เขียน → พยากรณ์/เตรียมกระดาษ → ปัดปล่อย → ดูการเดินทาง → รับ/อ่าน → ย้อนดูเส้นทาง รวมถึงฉากจดหมายหลงทาง ระบบลมจริง และโลก Canvas 2D ที่มีดาว ฝน หิมะ และกลางวัน/กลางคืน งานถัดไปควรต่อจากระบบเหล่านี้ ไม่สร้างใหม่ทั้งหมด

**งาน audit และเอกสาร Phase 0 รอบนี้เสร็จแล้ว** แต่ยังไม่รับรองว่า acceptance criteria ทั้งหมดของ Phase 0 ผ่าน: มีความต่างระหว่างพฤติกรรมจริงกับสเปก และยังไม่ได้ตรวจ navigation/ภาพบนเบราว์เซอร์หรือมือถือรอบใหม่ ความเสี่ยงด้าน privacy ถูกระบุแล้ว ไม่ได้ถูกแก้ด้วยการเขียนรายงาน

ไม่มีการแก้ runtime, เปลี่ยนรูปแบบลิงก์, เปลี่ยน simulation หรือสร้าง backend ในรอบนี้ การแยกโมดูลทั้งแอปยังไม่จำเป็นต่อการทำ audit; ขอบเขตที่ควรแยกก่อนงานภาพถัดไปอยู่ในเอกสารสถาปัตยกรรม

## เอกสารส่งมอบ

| เอกสาร | ใช้อ่านเรื่อง |
|---|---|
| [CURRENT_ARCHITECTURE.md](CURRENT_ARCHITECTURE.md) | ระบบหลัก สถานะ หน้าจอ navigation และหนี้ทางเทคนิค |
| [RENDER_PIPELINE.md](RENDER_PIPELINE.md) | ลำดับวาด cache วงจร animation และขอบเขตที่ควรแยก |
| [DATA_FLOW.md](DATA_FLOW.md) | เขียน/ส่ง/รับ ข้อมูลในลิงก์ storage และ network |
| [PRIVACY_RISKS.md](PRIVACY_RISKS.md) | threat model การจำแนกข้อมูล ข้อค้นพบและแนวทางแก้ |
| [PERFORMANCE_NOTES.md](PERFORMANCE_NOTES.md) | ตัวเลขที่ตรวจซ้ำได้ จุดเสี่ยง และแผนวัดบนมือถือ |
| [DEVELOPMENT_TODO.md](DEVELOPMENT_TODO.md) | งานตามเฟสพร้อมเกณฑ์รับงาน |
| [PHASE0_EVIDENCE.json](PHASE0_EVIDENCE.json) | ผลตรวจ source และข้อมูลจำลองแบบ machine-readable |

## ขอบเขตและหลักฐาน

ตรวจ `index.html`, `sw.js`, pipeline แคชลม, README/NEXT, บันทึกการตัดสินใจที่เกี่ยวข้อง และ dependency จากหน้าศึกษาบางหน้า ใช้เครื่องมือ [tools/audit_phase0.cjs](tools/audit_phase0.cjs) กับ VM แยกจากแอปและข้อมูลจำลองเท่านั้น ไม่มีการเปิด storage ของผู้ใช้ ยิง API หรือเปิดหน้าศึกษาที่แก้ข้อมูลร่วมกับแอป

รันซ้ำได้ด้วย Node:

```powershell
node tools/audit_phase0.cjs PHASE0_STABILIZATION_EVIDENCE.json
```

- JavaScript ใน `index.html` ทั้ง 2 script blocks และ `sw.js` parse ผ่าน
- จำลองฟ้าเปิด ฝน หิมะ และพายุ: deterministic, เวลารวมตรงกับผลรวมช่วงเดินทาง, ตำแหน่งผู้ส่ง/ผู้รับตรงกันที่สัดส่วน 0/25/50/75/100%, พิกัด finite ครบ
- ลิงก์ทั้ง 4 กรณีถอดเนื้อหาได้ตั้งแต่ก่อนถึง: compression/base64 ไม่ใช่ encryption
- ไบนารีแคชลมขนาดถูกต้อง: 213,120 bytes หลัง inflate = 1,480 จุด × 24 เวลา × 6 ตัวแปร
- **แคชใน checkout นี้เก่า**: issued 6 ก.ย. 2026; sample สุดท้าย 9 ก.ย. 2026 เวลา 12:00 UTC จึงไม่ผ่านเงื่อนไข freshness ณ 5 ต.ค. ผลนี้ไม่ยืนยันสถานะของเว็บที่ deploy อยู่

ตัวเลข FPS/contrast จาก `NEXT.md` และ `DRIFT_DECISIONS.md` เป็นผลรอบเก่า ไม่ใช่การวัดใหม่ครั้งนี้ ดูข้อจำกัดใน `PERFORMANCE_NOTES.md`

## ข้อค้นพบที่ควรทำก่อนเพิ่มภาพ

| ลำดับ | ข้อค้นพบ | หลักฐาน/ผลกระทบ | งานต่อ |
|---|---|---|---|
| 1 | เนื้อหาจดหมายอยู่ในลิงก์และ localStorage แบบถอดอ่านได้ | ไม่มี E2EE; การรอเป็น UI gate | ระบุความสามารถจริงให้ชัด; ทำ E2EE ตาม Phase 4 |
| 2 | บันทึกและเริ่มเวลาเดินทางก่อนปัดปล่อย | `confirmSend()` สร้าง `s`/บันทึก ก่อน `openDrift()` | แยก prepared/released ใน Phase 2; อย่าย้ายจุด commit โดยไม่ทดสอบ quota/ปิดแอป |
| 3 | Backup และ wipe ไม่ครอบคลุม Port | backup ไม่มี `ports`; wipe ลบเพียง letters/me | แก้ storage contract และ recovery ก่อนใช้กับข้อมูลจริง |
| 4 | หน้าศึกษาบางหน้าแก้ storage เดียวกับแอป | `lost-studies.html:134` มี `localStorage.clear()` | แยก origin หรือ storage ของ study harness ก่อนเปิดทดสอบ |
| 5 | Validation ยังมีช่องว่าง | รับ duration=0, `th` ไม่ตรง legs, incoming letter พิกัดละเอียด; import `me` ไม่ผ่าน sanitizer | เพิ่ม invariant/validation แบบคงพฤติกรรมลิงก์เก่า |
| 6 | Animation และ cache ownership กระจาย | hero rAF วนต่อแม้ off; renderer หลายตัวเรียก globe; cache บางตัวไม่ถูก clear เมื่อ save | รวม lifecycle และ invalidation ก่อนเพิ่ม depth |
| 7 | ข้อมูลอากาศในฉากอาจค้างใน session | `_wcMan` และ `WIND_HERE` memoize; เปลี่ยนต้นทางยังไม่ reset `WC_HERE` | แก้ freshness/lifecycle ของสภาพอากาศ |

## ความสัมพันธ์กับเอกสารเดิม

ใช้ master spec เป็นทิศทางผลิตภัณฑ์ปัจจุบัน แต่ใช้โค้ดเป็นหลักฐานว่าอะไรทำแล้ว `NEXT.md`/`DRIFT_DECISIONS.md` เก็บเหตุผลและข้อห้าม compatibility ที่ยังต้องรักษา

คำว่า “เฟส 1/2” ใน README/NEXT เดิมหมายถึง local prototype/backend ไม่ตรงกับ Phase 0–6 ของ master spec เอกสารชุดนี้ใช้เลขเฟสของ master spec เสมอ ข้อเสนอเรื่องบัญชี กู้กุญแจ retention ถาวร และผู้ให้บริการในเอกสารเก่าต้องทบทวนตอนออกแบบ Phase 4–5 ไม่ถือว่าเป็น implementation ที่มีอยู่แล้ว

## เกณฑ์ Phase 0

| เกณฑ์จากสเปก | สถานะรอบนี้ |
|---|---|
| ทุก major feature สัมพันธ์กับ pillar | จัดทำ mapping แล้วใน CURRENT_ARCHITECTURE |
| data flow และ local persistence ชัดเจน | จัดทำแล้วใน DATA_FLOW |
| privacy risks เป็นที่รู้กัน | มีทะเบียนความเสี่ยงและหลักฐานแล้ว |
| ไม่มี core navigation ที่กำกวม | ระบุ actual flow/target flow แล้ว; release boundary และ browser QA ยังเป็น gate |
| อธิบาย Drift ได้โดยไม่เพิ่ม feature | product thesis และ core loop ใช้ได้จากของเดิม |

เริ่มงานถัดไปจากรายการ Phase 0 stabilization ใน `DEVELOPMENT_TODO.md` แล้วจึงแยก render lifecycle เพื่อเข้า Phase 1
