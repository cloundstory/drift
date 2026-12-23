# ฉากปล่อย B ในแอพหลัก

7 ต.ค. 2026 — deploy ฉากปล่อย B ที่ commit `3ef85c1b18adff393b3925593c3475735f779f27` แล้ว GitHub Pages build สำเร็จ ตรวจไฟล์เว็บจริงตรงกับ commit ดู `DEPLOY_2026_10_07_VERIFIED.json`

การปัดขึ้น แรงต้านตามลม ระยะปัด การปัดสั้นคืนมือ และคีย์บอร์ดใช้เส้นทางเดิม ช่วงบินหลังลมรับกระดาษยาว 5.4 วินาที รวมช่วงรอลมเดิมจะอยู่ประมาณ 5.6–6 วินาที กล้องตามการยกบางส่วน กระดาษกับริ้วลมจางพร้อมกัน ลูกโลกเริ่มปรากฏก่อนกระดาษหาย และซูมลงสู่ค่าพอดีเส้นทางก่อนคืน UI เตรียมโลกและสีพื้นหลังตั้งแต่กระดาษอยู่ในมือเพื่อไม่ให้พื้นหลังกระโดดตอน dissolve เมื่อสลับโหมดสีในช่วงถือกระดาษจะเตรียมฉากใหม่ด้วย

เนื้อกระดาษที่เขียน อ่าน และบินใช้พื้นขาวเหมือนกันทั้งสองโหมด ยังเก็บร่องรอยฝน พายุ น้ำแข็ง และอายุตามจดหมายจริง แสงเทียนเป็น CSS illumination แยกบนหน้าเขียน/อ่าน หมึกยังเข้มบนกระดาษขาว ไม่ย้ายสีแสงเข้า texture กระดาษ ทั้งหมดใช้ render owner เดิม ไม่มี RAF เพิ่ม

`tools/release-choreography.js` เป็น math ต้นทาง ฝังในแอพออฟไลน์ด้วย `tools/embed-pencil-world.cjs` และใช้ร่วมกับ study การเปรียบเทียบ A ใช้ release tick/paint เดิมที่เก็บใน `tools/release-reference.js` ซึ่งไม่โหลดในแอพจริง B ใช้ production tick/paint โดยตรง C ใช้ cadence ของ study ผ่าน engine เดียวกัน การรับแบบ B/C ยังไม่ได้ย้ายเข้าฉากจริง สัตว์พักตามคำขอ หลัง deploy ทำเส้นใย/ขอบ B และหน้าเขียนต่อใน local app แล้ว ดู `PAPER_MATERIAL.md` ชุดกระดาษใหม่นี้ยังไม่ได้ deploy รอบสอง

## การตรวจ

- `tools/test_production_release.cjs`: รัน dTick ที่ส่งจริง 12 กรณี ขนาดเดสก์ท็อป/มือถือ × ลมเบา/แรง × 30/60/120 Hz ตรวจการถอย/ยก/ซูมไม่ย้อน จุดซ้อน fade กล้องปลายทาง exact และ reduced motion รวม embedded parity
- `PRODUCTION_CINEMATIC_BROWSER_QA.json`: native app กับ memory-only profile/provider fixtures; ปัดสั้น/เต็มเดสก์ท็อปและ 390 px, durable send เพิ่มหนึ่งฉบับ, storage failure อยู่ในมือ, cancel/reload ร่างยังอยู่, พิกเซลพื้นกระดาษกลางวัน/กลางคืนตรงกัน, camera/fades/UI ตรง math และพื้นหลังต่อเนื่อง มี 32/30 samples
- Transaction 9 กลุ่ม, prewarm geometry 12 กรณี, regression 19 กลุ่ม และ cinematic math ผ่านทั้งหมด ไม่มี weather API จริงหรือข้อความส่งออกในการทดสอบ
- `DEPLOY_2026_10_07_BROWSER_QA.json`: เปิด app จาก GitHub Pages ผ่าน QA memory profile, compose/forecast/confirm/ปล่อยด้วยปุ่มสำเร็จ; 30 release samples, sent, letters 3→4, draft false, world/UI opacity คืน 1

ตัวอย่าง renderer จริง: `http://127.0.0.1:8735/tools/phase0-browser-qa.html?preview=1` มีข้อมูลทดสอบในหน่วยความจำ ปุ่มเริ่มใหม่และกลางวัน/กลางคืน ไม่แตะโปรไฟล์จริง หน้าศึกษาเดิมยังใช้เปรียบเทียบ A/B/C ได้

ยังต้องตรวจโทรศัพท์จริง รวม virtual keyboard/touch responsiveness และเครื่องกำลังต่ำ ก่อนอ้างผลด้าน frame rate ของอุปกรณ์

8 ต.ค.: ฉากรับ B ย้ายเข้า native local app แล้ว ดู `PRODUCTION_CINEMATIC_ARRIVAL.md` ยังไม่ deploy รอบสอง
