# เมฆบนลูกโลกที่เลิกใช้แล้ว (23 ธ.ค. 2026)

- `standing-clouds.js` + `test_standing_clouds.cjs` — เมฆดินสอตั้งบนโลก เคยอยู่หลัง `?gl=1` (เดิมชื่อ `tools/globe-weather.js`)
- `cloud-patches.js` — แผ่นเมฆเป็นหย่อม (แบบ W) ที่อยู่ในแอปก่อน "ต่อเป็นผืนตามลม" · `try.html` ยังโหลดมาเทียบที่ปุ่ม "แบบก่อน"
- `weather-sheet-study.js` — ไฟล์ทดลองของ "ต่อเป็นผืนตามลม" (เดิม `studies/webgl/weather-sheet.js`) เข้าแอปแล้ว ตัวจริงแก้ที่ `tools/globe-weather.js`
- `weather-look.js` — ไฟล์ทดลองที่มีทุกแบบที่เคยเทียบ: a, b, c, d, e, w (แบบ w เคยเข้าแอป ตอนนี้คือ `cloud-patches.js`)

แบบที่ใช้จริงอยู่ที่ `tools/globe-weather.js` เหตุผลที่เลือกอยู่ใน `DRIFT_DECISIONS.md` ข้อ 179.12 ไฟล์ในโฟลเดอร์นี้เก็บไว้ดู ไม่ได้ต่อกับแอป และ path ข้างในไม่ได้ปรับตามที่ย้ายมา
