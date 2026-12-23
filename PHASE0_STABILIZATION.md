# Drift — Phase 0 stabilization

5 ต.ค. 2026 · ต่อจาก baseline ใน [PHASE0_AUDIT.md](PHASE0_AUDIT.md)

ปิดช่องว่างด้าน storage/backup/ingress/weather/cache/privacy ของ prototype แล้ว และตรวจ core navigation ใน Codex In-app Browser ด้วยข้อมูลจำลอง ขอบเขตนี้ยังไม่มี E2EE และยังเริ่มเวลาการเดินทางตอนยืนยันก่อนปัดปล่อย: ทั้งสองรายการคงอยู่ใน Phase 4 และ Phase 2 ตามลำดับ

## สิ่งที่เปลี่ยน

| รายการ | ผลที่ได้ |
|---|---|
| P0-A Studies | 24 หน้าศึกษาใช้ memory fixture ผ่าน `tools/study-storage.js`; iframe ของแอปใช้ memory ของหน้าแม่ ไม่มี `localStorage.clear()` ของ profile จริง และไม่ลงทะเบียน service worker จาก study |
| P0-B Persistence | Archive v2 รวม letters, me/pid, ports/gave/association และ preferences; รับ v1 เดิมได้; merge ไม่ทับตัวตน/ค่าตั้งต้นที่มีอยู่; import ตรวจทั้งชุดก่อนเขียน พร้อม best-effort rollback เมื่อเขียนล้มเหลวและ session fallback |
| P0-B Wipe | ล้าง keys ของ Drift รวม contacts/preferences/reverse-geocode/diagnostics/session splash และ derived caches; คง keys ของแอปอื่นบน origin เดียวกัน; เริ่มดาวน์โหลด backup ก่อนล้าง แต่ไม่สัญญาว่า browser บันทึกไฟล์สำเร็จแล้ว |
| P0-C Ingress | ตรวจ persisted arrays, identity, contacts และ timing ของ letters; ปฏิเสธ duration ≤ 0/total ไม่สอดคล้อง; จำกัด encoded link 64,000 chars, decoded payload 48,000 bytes, archive 16 MiB/2,000 records ต่อประเภท |
| P0-D Weather | HTTP/body timeout 15 s, response byte cap, manifest/tile validation, manifest + ambient TTL 5 min, retry เมื่อไม่รู้ weather, origin epoch ป้องกันคำตอบเก่าทับต้นทางใหม่; reset `WC_HERE`; geocode abort และ ignore stale responses |
| P0-E Caches | clear path/field/streams/rain/marks/storm caches เมื่อเปลี่ยน records; bounded insertion; reuse parsed storage lists; successful SW responses เท่านั้น; เก็บ wind binary ไม่เกิน 4 entries; SW migration ลบเฉพาะชื่อ cache ของ Drift |
| P0-F Privacy | ข้อความใน forecast/sent/account ระบุ UI-only waiting และ plaintext link/local/archive; diagnostics เก็บเฉพาะหมวดข้อผิดพลาดและตำแหน่งไฟล์ ไม่คัดลอกข้อความ exception/URL fragment เดิม |
| P0-G Navigation | dialog focus, Tab/Shift+Tab containment, Escape/close คืน focus; แก้ข้อความ weather ที่ไม่รู้ให้ไม่อ้างว่านอกพื้นที่เสมอ และไม่สัญญาคัดลอก body สำหรับ lost incoming ที่แอปไม่แสดง body |
| Renderer cleanup | cancel inactive hero RAF; main loop ไม่วาด globe ซ้ำกับ hero; canvas ไม่ resize เมื่อ dimensions เท่าเดิม; candle ใช้สีที่ผู้ใช้เลือก |

รูปแบบ `r`/`z` ของลิงก์, `WF.VER`, seed/simulation, timing/path และกฎคราบหิมะเดิมไม่เปลี่ยน พิกัดใน letter เก่าไม่ถูกปัดใหม่ เพราะจะเปลี่ยนเส้นทางของฉบับที่ส่งไปแล้ว; device origin/contact ที่ตั้งหรือ import ใหม่ถูกปัดก่อนเก็บ

ข้อมูลเสียที่เก็บอยู่เดิมถูกกรองตอนอ่าน โดยไม่เขียนทับ raw letters/ports อัตโนมัติ; import ที่มี record ผิดปฏิเสธทั้งชุด ผู้ใช้จะเห็นคำเตือนเมื่อ identity/contact/import บันทึกไม่ได้ และยังส่งออกข้อมูลใน session ได้

## หลักฐาน

- [PHASE0_REGRESSION_RESULTS.json](PHASE0_REGRESSION_RESULTS.json): 19 regression groups ผ่าน ใช้ VM/memory/network fixtures เท่านั้น ครอบคลุม quota rollback, incoming-link persistence failure, wipe ownership, invalid archive, decompression bomb, origin race, geocode race, TTL, cache invalidation และ service worker policy
- [PHASE0_STABILIZATION_EVIDENCE.json](PHASE0_STABILIZATION_EVIDENCE.json): source metrics + simulation parity; clear/rain/snow/storm ยังใช้ 5.17 / 9.71 / 6.66 / 208.56 ชั่วโมงตาม baseline และ sender/receiver positions ตรงกัน
- [PHASE0_EVIDENCE.json](PHASE0_EVIDENCE.json) คงไว้เป็นหลักฐานก่อนแก้ ไม่เขียนทับ
- Syntax ของ inline scripts ทุกหน้า HTML และ service worker ผ่าน; `git diff --check` ผ่าน

ตรวจ browser ผ่าน localhost ด้วย [tools/phase0-browser-qa.html](tools/phase0-browser-qa.html): app iframe บูตใหม่แต่ละ scenario, ใช้ memory fixture และจำลอง geocoding/forecast ไม่อ่านจดหมาย/contacts จริง

| Browser scenario | สิ่งที่ยืนยัน |
|---|---|
| Fresh | intro → origin search → compose continuation |
| Port-first / give-back | gotport → origin → newport → saved contact → write-to; ไม่เลือกผู้รับภายนอกเพื่อส่งข้อความ |
| Write/release | compose → fixture forecast → confirm → drag release → sent link |
| Waiting link first | เปิด waiting ก่อน onboarding; มี close/journey log/next action |
| Arrived link first | glide → tap pickup → body → close → replay; slider/play state เปลี่ยน |
| Lost link first | loss scene → lost state; ไม่ติด onboarding |
| Storage blocked | app boot ได้, account ใช้งานได้, identity failure มีคำเตือนและ Export JSON; VM ยืนยัน complete backup |
| Keyboard | Tab เข้า dialog, Shift+Tab วนภายใน, Escape กลับปุ่มเปิดหน้า |
| Mobile viewport | 390 × 844: waiting และ arrival/pick/read; เป็น desktop browser viewport ไม่ใช่ physical-device test |

ภาพหลักฐาน: [หน้ารอขนาดมือถือ](tools/phase0-mobile-waiting.png)

## รันซ้ำ

```powershell
node tools/test_phase0.cjs
node tools/audit_phase0.cjs PHASE0_STABILIZATION_EVIDENCE.json
node tools/preview.cjs 8733
```

เปิด `http://127.0.0.1:8733/tools/phase0-browser-qa.html` สำหรับข้อมูลจำลอง หรือ `/` สำหรับแอปจริง ไม่กด wipe ใน profile จริงเพื่อทดสอบ

## ขอบเขตที่ยังต้องตรวจต่อ

ยังไม่ได้ตรวจ physical iOS/Android, native keyboard/share sheet, standalone PWA/offline upgrade ใน browser จริง, actual transfer/FPS/memory, live weather/network failures หรือ UI file picker/download recovery ครบทุก browser; service worker/file import contract ตรวจด้วย fixtures แล้ว

Browser console พบ `MutationObserver.observe` error 1 รายการระหว่าง tooling interaction ที่เลือก target ไม่ได้ ตัว app/harness ไม่มี MutationObserver ใน source จึงสันนิษฐานว่าเกิดจาก browser tooling แต่ยังไม่ยืนยันต้นเหตุ; เส้นทาง app ที่ตรวจไปต่อได้ ไม่ถือว่า console ทั้ง session สะอาด

Phase 1 ยังต้องรวม renderer ownership/delta-time/visibility/reduced-motion ทั้งระบบและเก็บ performance baseline บนอุปกรณ์จริง การหยุด RAF ที่ off ในรอบนี้ไม่ใช่การทำ Phase 1 ครบ ส่วน prepared → released transaction, authenticated sender และ E2EE ยังเป็นงานของ Phase 2/4/5 ไม่มีการ deploy ในรอบนี้
