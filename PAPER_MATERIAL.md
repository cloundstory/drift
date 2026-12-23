# กระดาษ B และหน้าเขียน — 7 ต.ค. 2026

งานต่อหลัง deploy `3ef85c1` ใช้ทิศทาง B ที่ผู้ใช้เลือก: พื้นกระดาษขาวทั้งวัน/คืน มีเส้นใยละเอียด ขอบอัดเนื้อ เงาบางและ deckle เล็กน้อย แสงเทียนเป็น illumination แยกบนหน้าเขียน/อ่าน ภาษาดินสอและ native swipe เดิมคงอยู่ ชุดนี้อยู่ใน local preview ยังไม่ได้ deploy รอบสอง

`tools/paper-material.js` เป็นแหล่งเดียวของวัสดุและ LRU cache ฝังเข้า `index.html` เพื่อ offline ผ่าน embed script เส้นใยและ grain ใช้ seed คงที่ วาดตอนสร้างผิวแล้วนำ canvas กลับมาใช้ ไม่สร้างรายละเอียดต่อเฟรม แคชสูงสุด 3 ผิว / 6 ล้านพิกเซล ล้างและคืนขนาด canvas ที่หมดอายุ รวมถึงเมื่อ wipe local data แต่ละผิวปรับ resolution ให้ไม่เกิน 6 ล้านพิกเซลและแกนละ 8,192 เพื่อรองรับข้อความที่เว้นบรรทัดจำนวนมาก โดยข้อความ DOM ยังอ่านขนาดปกติ

หน้าเขียนเพิ่มระยะห่างและพื้นที่หายใจ วางเงาให้เห็นกระดาษเป็นแผ่น Textarea ยืดตามข้อความและให้ stage เลื่อนทั้งกระดาษ การย่อ/หมุนจอคำนวณความสูงใหม่ กระดาษหยุดขยับขณะพิมพ์ตาม render lifecycle เดิม รอยเปียก/พายุ/น้ำแข็ง/อายุยังใช้ข้อมูลจริง ไม่เติมรอยเก่าให้จดหมายใหม่

ภาพกระดาษขณะบินเพิ่มจาก 380 px เป็น 760×1,079 หน้าหลัง ตัวอักษรใช้พิกัดเดิมที่ scale 2 จึงรักษาสัดส่วนและระยะขอบ หลังแผ่นยังว่าง เก็บช่องว่างระหว่างย่อหน้า และยกเพดานบรรทัดให้รองรับ body 1,100 ตัวอักษรครบ รวมถึงกรณีขึ้นบรรทัดจำนวนมาก ปรับ font ให้พอดีภาพแผ่นเล็ก หน้าอ่านจริงใช้ข้อความ DOM เต็มตามปกติ

หน้าศึกษา A เก็บ paper/print เดิมใน `tools/paper-reference.js`; B/C เรียก native implementation โดยตรง ไม่ใช้ duplicated material/string rewrite ใน production

## การตรวจ

- `PAPER_MATERIAL_TESTS.json`: deterministic fibers/deckle, bounded cache/eviction/wipe, adaptive canvas, source parity, front/back/UV, ย่อหน้าและ Thai body ยาวครบทั้ง 1,100 ตัวอักษร
- `PAPER_MATERIAL_BROWSER_QA.json`: desktop 733 px, mobile 390×844 และ landscape 844×390; ไม่มี horizontal overflow, textarea ไม่ตัดข้อความ, stage เลื่อนทั้งแผ่น, focused transform none, day/night substrate pixels เท่ากัน, candle แยกและธีมใช้ cache เดิม
- Native mobile swipe จบใน sent มีจดหมายเพิ่มหนึ่งฉบับ ร่างถูกล้าง print หน้า/หลัง 760 px
- Regression 19 กลุ่ม, render runtime 15 กลุ่ม, production cinematic math 12 กรณีและ embedded parity ผ่าน
- Study A/B โหลดและแสดง texture ขนาดเดิม/ใหม่ตาม variant

เปิด `http://127.0.0.1:8735/tools/phase0-browser-qa.html?preview=1` เป็น native renderer กับ memory-only profile/provider fixtures ไม่มีข้อความจริงหรือ weather API จริงในการตรวจ ภาพ `tools/paper-B-native-final.png` คือ local หลัง deploy

ยังไม่ได้ตรวจ physical phone, virtual keyboard จริงหรือ frame rate บนอุปกรณ์ ต้องตรวจควบคู่กับฉากรับก่อนอ้างผลด้านนั้น
