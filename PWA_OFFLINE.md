# Drift — offline shell / safe update · 8 ต.ค. 2026

ทำต่อใน local app หลังกระดาษ B และฉากรับ B ยังไม่ได้ deploy รอบสอง

## พฤติกรรม

- หน้าแอพมีภาพ ฟอนต์ และ choreography ฝังครบ ใช้ offline shell เดียวที่ผูกกับ SHA-256 ของ `index.html` แทนแคช URL หลายสำเนา การเปิดจากลิงก์/query ออฟไลน์ fallback มาที่ shell นี้โดยยังเก็บ URL ของจดหมายไว้
- ติดตั้ง worker เมื่อหน้าแอพที่ดาวน์โหลดตรงกับ build เท่านั้น หาก CDN ส่งหน้าอื่น จะไม่ทำให้ offline fallback รุ่นเดิมเสีย
- Worker ใหม่รอจนไม่มีหน้าแอพที่ใช้ worker เดิมเปิดอยู่ ไม่เรียก skipWaiting หรือ reload ขณะเขียน/อ่าน การเปิดหน้าใหม่ออนไลน์ยังเป็น network-first
- แยก weather cache ตาม directory ของแอพ จำกัด binary สี่รุ่นและ manifest หนึ่ง URL เก็บข้ามการเปลี่ยน shell ย้ายข้อมูลลมจาก legacy cache เฉพาะเมื่อพบ index ของแอพนี้ ล้างเฉพาะ shell เก่าที่เป็นเจ้าของ
- เฉพาะหน้าแอพ การอ่าน manifest และ binary ลมเข้ากลยุทธ์ cache; API, studies, QA, tools และ URL อื่นผ่านตรง HTTP 500/503 หรือ network failure ไม่แทนที่ไฟล์ดีที่มีอยู่
- Manifest ที่สร้างในแอพใช้ id/start_url/scope เป็น directory แบบ absolute การเปิดจากไอคอนจึงไม่พ่วง query/hash ของจดหมายที่เปิดตอนติดตั้ง
- `node tools/embed-pencil-world.cjs` สร้าง revision ของ worker จากแอพหลังฝัง helper; `--check` ตรวจว่า shell/worker ยังตรงกัน ต้องรันก่อน deploy เมื่อแก้ `index.html`

## ตรวจแล้ว

`PWA_OFFLINE_TESTS.json`: worker จริงใน fixture 12 กลุ่ม ครอบคลุม build mismatch/install failure, offline + HTTP error, incoming URL fallback, update lifecycle, cache ownership/migration/bounds, CacheStorage ใช้ไม่ได้ และ app manifest launch identity

`PWA_OFFLINE_BROWSER_QA.json`: Chromium/In-app Browser, server จำลองที่ `127.0.0.1:8740` คนละ origin กับ preview และ profile ในหน่วยความจำ

1. ติดตั้ง native shell A และเปิดอ่านได้
2. เตรียม B ระหว่างเขียน: B waiting, A ยังควบคุมหน้า, ข้อความสองย่อหน้าอยู่ครบ
3. เซิร์ฟเวอร์คืน HTTP 503: เปิด native A/read ได้จากแคช
4. ปิดทุก client ของ fixture: B activated, shell A ล้างแล้ว, weather cache ยังอยู่
5. ยังมี HTTP 503: เปิด native B/read และ arrival B เต็มฉาก → wait → pickup → read ได้
6. คืนเซิร์ฟเวอร์และล้างเฉพาะ registration/cache ของ fixture หลังตรวจ

Browser fixture ใช้โค้ด SW จริง เปลี่ยนเฉพาะ revision ให้ตรงกับ native app ที่เพิ่มตัวแทน API/marker รุ่นจำลองใน shell ไม่มี profile จริงหรือ external API call

Regression 19 กลุ่ม, render runtime 15 กลุ่ม และ arrival 18 กรณีผ่าน งานนี้ตรวจ server failure เป็นตัวแทน offline ไม่ใช่การปิดวิทยุจริง/ติดตั้งหน้าจอโฮมบนโทรศัพท์จริง ยังต้องตรวจ iOS/Android, OS eviction, touch/virtual keyboard และ FPS

การรอ worker ป้องกันการ reload อัตโนมัติ ไม่ได้เพิ่ม autosave ข้อความที่กำลังเขียนก่อน prepare การ reload ด้วยมือยังเป็นพฤติกรรม draft เดิม และไม่มี offline forecast ใหม่เมื่อข้อมูลไม่พอ ไม่สร้างคำรับรองว่าข้อมูลลมที่แคชไว้เป็นการวัดปัจจุบัน

## ทำซ้ำ

`node tools/pwa-qa-server.cjs 8740` → `http://127.0.0.1:8740/` ปุ่ม A/B เป็นชื่อ build จำลองสำหรับ lifecycle ไม่ใช่ตัวเลือกงานภาพ กด “จบการตรวจ” เพื่อคืนพื้นที่ของ fixture
