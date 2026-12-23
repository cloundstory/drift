# Whole-scene browser QA — 7 ต.ค. 2026

วัด renderer จริงหลังย้ายภาพ B ด้วย `/tools/phase0-browser-qa.html` ใน Codex In-app Browser ขนาดปกติ 1280×720 ข้อมูลส่วนตัว/จดหมาย/API เป็น fixture ในหน่วยความจำ ส่วนสนามลมอ่าน cache ใน checkout ไม่ใช้ provider API ในการทดสอบรอบนี้

นี่เป็น local baseline **หลัง** เปลี่ยนภาพ ไม่ใช่ physical mobile baseline ก่อนเปลี่ยนภาพ ตัวเลขเป็นเวลาทำงานของ JS render callback มี histogram ตลอดหน้าต่างวัด ไม่รวม GPU/compositor/presented frame time ค่า callbacks/s จึงไม่ใช่คำรับรอง FPS บนอุปกรณ์จริง

## ผลที่สังเกต

| ฉาก | ช่วงวัด | p95 callback (ms) | สูงสุด (ms) |
|---|---|---:|---:|
| เปิดโลกครั้งแรก | callback แรก | — | 28.4 |
| โลก idle หลังอุ่น | 10 s / 600 callbacks | 1.7 | 2.4 |
| forecast เปิดครั้งแรก | callback แรก 2.0 ms | — | 2.6 |
| forecast หลังอุ่น | 10 s / 600 callbacks | 1.7 | 2.6 |
| ถือกระดาษ | 10 s / 597 callbacks | 4.9 | 17.0 |
| หมุน/ซูมโลก | 10 s / 516 callbacks | 7.8 | 9.3 |
| arrival รอหยิบ | 10.01 s / 600 callbacks | 3.5 | 5.7 |
| ปล่อยก่อนแก้ prewarm | 10 s, hero 178 callbacks | 12.7 | 143.4 |
| ปล่อยหลังทยอยเตรียมเมฆ | 10 s, hero 180 callbacks | 12.2 | 38.9 |
| ปล่อยหลังเตรียมเมฆ+ริ้วลม | 10 s, hero 167 callbacks | 12.5 | 40.7 |

ผลสุดท้ายวัดก่อนปรับพื้นที่เผื่อคำใบ้ใต้กระดาษจาก 72% เป็น 64% ของความสูงจอ; เส้นเมฆ/ลมและ pipeline ไม่เปลี่ยนหลังวัด

การหมุนเป็น 8 drag สลับซ้าย/ขวา ตามด้วย scroll ซูมออกและพักภายในหน้าต่างเดียว ไม่ใช่ sustained drag 10 วินาที รายละเอียดเส้นไม่สลับและ cache pose lag = 0

## Cold release spike

เพิ่ม wrapper timing เฉพาะใน fixture โดยส่ง arguments/return values เดิม ก่อนแก้พบ:

- `rainMarks` สร้างชุดเส้นในครั้งเดียว สูงสุด 95.5 ms
- `driftStreams` สร้างริ้วลมครั้งแรก 10.5 ms
- ทั้ง hero callback สูงสุด 130.8 ms ในรอบที่มี wrapper (รอบแรกไม่มี wrapper 143.4 ms)

แก้โดยแบ่งงานสร้างเมฆเป็นช่วงประมาณ 3 ms ระหว่างถือกระดาษ จากนั้นสร้างริ้วลมใน task ถัดไป และเก็บ cache เมื่อต่อ outgoing id ใหม่ ทดสอบ output ตรงกับ reference 12 กรณีทุกค่า รวม cancellation

รอบสุดท้ายในช่วงบิน `rainMarks` และ `driftStreams` ใช้ cache สูงสุดอย่างละ 0.1 ms; whole callback ยังมี spike 40.7 ms โดย `renderGlobeWorld` สูงสุด 24.7 ms และ routes 8.9 ms ค่า p95 callback gap ของ hero ยังประมาณ 49.9 ms จึง **ยังไม่ปิด performance/device tuning และไม่อ้าง locked 60 FPS** การเตรียม cache ป้องกัน first-release build spike; cold arrival/record อื่นและ bucket อากาศถัดไปยังอาจสร้างแบบ synchronous

## การใช้งานและหน้าจอแคบ

ตรวจ prepared ไม่มี outgoing เพิ่ม, reload คืนร่าง, กลับไปเขียน/Escape, Tab ไปปุ่ม, Enter/ปุ่ม/swipe เริ่มจริง, reload หลัง commit, quota failure และ export feedback ตรวจ arrival→pickup→read กับ lost link จาก prototype เดิมแล้ว ยังไม่ได้ออกแบบ choreography รอบใหม่หรือ keyboard pickup

หน้าจอจำลอง 390×844: iframe ของชุด QA ประมาณ 390×530 เพราะมี toolbar/diagnostics ตรวจทั้ง normal/reduced motion กระดาษและปุ่มอยู่ในจอ ร่างกลับไปแก้ได้และ reduced release บันทึกหนึ่งฉบับ ต้องตรวจ visual viewport/keyboard/DPI/safe area/orientation บนโทรศัพท์จริงต่อ

พบ console error ที่ไม่ระบุ URL เกี่ยวกับ `MutationObserver.observe` หนึ่งรายการ แอปไม่มี MutationObserver จึงยังระบุที่มาไม่ได้ ไม่ใช้ผลนี้รับรองว่า browser log สะอาดทุกส่วน

หลักฐานดิบและสถานะอยู่ใน `PHASE2_RELEASE_BROWSER_QA.json`; รูป `tools/phase2-release-mobile.png`, `tools/phase2-release-prepared.png`, `tools/phase2-release-storage-failure.png` ไม่มีผล physical phone หรือ published-site/PWA ในรายงานนี้
