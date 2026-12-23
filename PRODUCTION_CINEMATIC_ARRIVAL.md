# ฉากรับ B ในแอพหลัก — 8 ต.ค. 2026

ย้ายทิศทางรับ B จาก cinematic study เข้า local app แล้ว ยังไม่ได้ deploy รอบสอง เช่นเดียวกับกระดาษ B ที่ทำต่อหลัง commit `3ef85c1`

โลกค้างให้เห็นปลายทางก่อน แล้วจางพร้อมกระดาษที่ค่อย ๆ ปรากฏ กระดาษเบนซ้าย–ขวาและลดระดับตาม timeline B เดิม ใช้ความแรงลมจาก leg สุดท้ายของจดหมาย ค่อย ๆ แตะพื้น ขอบ flex เบา ๆ แล้วนอนนิ่งทั้งตำแหน่งและรูปทรง รอการหยิบจากผู้ใช้ ก่อนพลิกหน้ากระดาษเข้าหาเราใน 1.6 วินาทีและเปิดหน้าอ่านด้วย fade ภาพทั้งหมดใช้ render owner/visible clock เดิม ไม่มี RAF หรือ weather request เพิ่ม

`tools/arrival-choreography.js` เป็น math ร่วมสำหรับ native app และ study B/C ฝังใน `index.html` เพื่อ offline ด้วย embed script การรับใน A เก็บฟังก์ชันก่อนเปลี่ยนไว้ใน `tools/arrival-reference.js` และไม่โหลดใน app จริง

ระหว่างตรวจมือถือพบขอบแผ่นเลยจอและรอยต่อสามเหลี่ยมบนผิวขาว จึงลดขนาดกล้องของกระดาษสำหรับฉากรับ ใช้ projected outline ตัดทั้งแผ่น ขยาย clip triangle ตามแนวตั้งฉากของขอบแทนแนว centroid และไล่แสงทั้ง silhouette ครั้งเดียว จังหวะปล่อย/หายคงการวาดเดิม กระดาษขณะนอนนิ่งตรึง mesh time ด้วย เพราะ wind=0 ของ mesh เดิมยังมี ripple ฐาน ขยับคำแนะนำให้พ้นปุ่มด้านล่าง

## การหยิบและการออก

- แตะกระดาษ ปุ่มหยิบ หรือ Enter/Space เริ่ม pickup ได้เมื่อเข้าจังหวะ wait เท่านั้น
- กลับสู่โลก/Escape ยกเลิกก่อนหยิบสำเร็จและคืนโฟกัส มี focus trap ใน dialog
- `L.pk` ย้ายจากตอนเริ่มดูฉาก ไปบันทึกหลัง pickup สำเร็จ ตอนเข้า/ยกเลิกยังไม่ mark read หากกลับมาใหม่ยังเห็นฉากรับ
- Reduced motion ข้ามการร่อน ใช้แผ่นนิ่งรอผู้ใช้ แล้ว fade สั้นตอนหยิบ ไม่มีการหมุนกระดาษ

## ตรวจ

`PRODUCTION_CINEMATIC_ARRIVAL_TESTS.json` รัน native aTick 18 กรณี: 3 ขนาดจอ × ลมปลายทาง 5/34 × 30/60/120 Hz; ตรวจ overlap โลก/กระดาษ, approach ต่อเนื่อง, ไม่เปิดอ่านเอง, callback ครั้งเดียวและ state reset ตรวจ actual aPaint/dWarp ที่พักนิ่ง: projected corners อยู่ในจอ, mesh ไม่พริ้วต่อ, lighting gradient ครั้งเดียว และ openRead ไม่บันทึก pickup ก่อน callback

Regression 19 กลุ่ม, render runtime 15 กลุ่ม, cinematic motion 12 กรณี, departure 12 กรณี, paper material และ embedded parity ผ่าน Browser ใช้โปรไฟล์ในหน่วยความจำกับ provider fixtures ดู `PRODUCTION_CINEMATIC_ARRIVAL_BROWSER_QA.json` ภาพล่าสุดตรวจ native renderer ที่ QA resting checkpoint ซึ่งข้ามเวลา visual shot ไปยังท่าพัก ไม่เปลี่ยนเวลาเดินทางของจดหมาย

ตัวอย่างรับเต็มฉาก: `http://127.0.0.1:8735/tools/phase0-browser-qa.html?preview=1&arrival=1` กดเริ่มใหม่เพื่อดูอีกครั้ง รูปภาพ final เป็นจอมือถือจำลอง ยังไม่ได้ตรวจโทรศัพท์จริง/virtual keyboard/FPS หรือ PWA offline/update บนอุปกรณ์ สัตว์ยังพักตามคำขอ
