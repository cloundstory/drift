# Drift — Living World / แบบศึกษาทิศทางภาพ

อัปเดต quality 6 ต.ค.: study เลือก อัตโนมัติ / ละเอียด / เบา ได้แล้ว ลดฝุ่น/ดาว/haze/weather ต้นทางก่อน ส่วนเส้นดินสอและกระดาษคงรายละเอียดเดิม มีปุ่มวัด full callback 10 วินาทีใน desktop study ดู `PHASE1_RENDER_QUALITY.md` เวลาวาดนี้ไม่รวม compositor และไม่ใช่ FPS โทรศัพท์จริง

อัปเดต 6 ต.ค.: เพิ่มตัวเลือก “สภาพกระดาษ” เพื่อเทียบกระดาษแห้ง / ผ่านฝน / ผ่านลมแรงมีรอยพับ / ผ่านฝนเคลือบกันน้ำ ในมุมกล้องเดิม ประวัติเป็นข้อมูลตัวอย่างเฉพาะช่วงที่ผ่านแล้วและแยกจากตัวเลือกอากาศบรรยากาศ Globe material response นำไปใช้ใน `index.html` แล้ว แต่ผิวโลก B ยังเป็น study ดู `GLOBE_PAPER_MOTION.md` และหลักฐาน `GLOBE_PAPER_CONDITION_*` Mobile viewport 390×844 ไม่มี overflow; physical phone FPS ยังไม่ยืนยัน

6 ต.ค. 2026 · ย้าย B ดินสอที่เลือกเข้าแอปหลักแล้ว ดู `PHASE1_PENCIL_WORLD.md` แบบศึกษายังเก็บ renderer ก่อน B เพื่อเทียบ A/B/C และประวัติการทดลองด้านล่างไม่ได้เปลี่ยนเป็นผล device QA

**ทิศทางล่าสุด: กลับสู่ B เดิมและภาษาดินสอ** ผู้ใช้ชอบผิวเดิมมากกว่ารอบน้ำลึก/แผ่นดินอุ่น เพราะ Drift ออกแบบด้วยดินสอเป็นหลัก ลูกโลกเป็นผืนผ้าให้ลมและจดหมาย จึงคืนผิวสีเดียว เส้นทวีป และจุดจดหมายเดิม เพิ่มมิติด้วยน้ำหนักเงาและเนื้อเส้น เลิกใช้แผ่นดินถมสี/น้ำสีน้ำเงินแยกวัสดุในหน้าศึกษาปัจจุบัน

เปิด `living-world-studies.html` ผ่าน local preview เพื่อเทียบภาพและการเคลื่อนไหว บนลูกโลก Canvas ตัวจริงของ `index.html` ใช้จดหมาย กรุงเทพ → โตเกียว กับอากาศตัวอย่างในหน่วยความจำ ทุกแบบใช้มุมกล้องและเวลาแสงเดียวกันและไม่ auto-spin

**จดหมายพริ้วรอบล่าสุด:** กด “ดูจดหมายใกล้ ๆ” และสลับ “ลมจดหมายตัวอย่าง” เพื่อเทียบลมเบา/ตามเส้นทาง/ลมแรง ตัวเลือกเปลี่ยนลมเฉพาะ fixture จดหมาย แยกจากอากาศรอบโลก อนิเมชั่นกระดาษปรับใน `index.html` แล้ว ใช้ความเร็ว/กระโชกของช่วงเดินทาง ส่วนผิวโลก B ยังเป็น study ดู `GLOBE_PAPER_MOTION.md`

| แบบ | ความรู้สึก | สิ่งที่เปลี่ยน | จุดที่ต้องระวัง |
|---|---|---|---|
| A — กระดาษกับลม | สงบ แห้ง ใกล้ตัว | ฟ้าอุ่นอมเทา เนื้อกระดาษมากกว่า หมอกและขอบแสงเบา ฝุ่นใกล้น้อย | ความลึกอาจน้อยในโหมดสว่าง |
| B — หายใจในสนธยา | อากาศมีระยะ แต่โลกยังเงียบ | ฟ้าน้ำเงินจาก palette เดิม หมอกไกลสองผืน ขอบแสงอุ่นที่หายใจช้า ฝุ่นใกล้ระดับกลาง | ไม่ให้ rim กลายเป็นวงเรืองและไม่ให้หมอกแย่งริ้วลม |
| C — คืนที่มีระยะ | ลึก เย็น อยู่ห่างออกไป | พื้นเข้มกว่า ดาวสองระยะ หมอกเย็น ฝุ่นใกล้/relative parallax ชัดขึ้น | ไม่ให้อวกาศนำหน้าความเป็นจดหมายหรือทำให้โลกโดดเดี่ยวเกินไป |

**ผู้ใช้ชอบ B** และขอให้โลกบังฝน ฝุ่น และหิมะ พร้อมลดความด้านของด้านสว่าง รอบนี้ปรับ B ใน study โดยยังยึด Deep Navy / Warm Cream / Gold และคงลม/จดหมายเป็นตัวหลัก

## B — รอบปรับความลึกและผิวแสง

- เนื้อโลกเดิมเป็นฟิล์มโปร่ง แม้ ambient weather วาดก่อนโลกก็ยังมองทะลุได้ จึง clip ฝน ฝุ่น หิมะ และ splash ออกทั้ง silhouette รวมปลายเส้น/ขนาดเม็ด ฝุ่นใกล้ใน study ใช้ขอบเต็มรัศมีเช่นกัน
- อนุภาคเคลื่อนต่อหลังโลกและถูกบัง ไม่ได้จำลองการชน/สะสมบนผิว อากาศของเส้นทางบนโลกยังแสดงตามเดิม
- ผิวรับแสงใช้ normal ของทรงกลมและทิศดวงอาทิตย์เดิม มี diffuse lift, เงาไล่ที่ขอบ และแสงสะท้อนกว้างจาก half-vector แสงขยับตามกล้อง/เวลาแสงและลดลงฝั่งกลางคืน
- Material map 192×192 สร้างใน cache ของ G.paint เดิม ก่อนเส้นชายฝั่ง/กริดด้านหน้า ไม่ทำ pixel pass ทุกเฟรม ไม่เพิ่ม RAF และไม่ใช้ ctx.filter ยังต้องวัดบนเครื่องจริงก่อนใช้ production
- “เทียบ B ก่อนปรับ” ปิดทั้ง mask และผิวใหม่โดยคงกล้อง/เวลา/อนุภาคไว้ ส่วน “ผิวรับแสง B” 0 ปิดเฉพาะผิวใหม่ โดยโลกยังบังอากาศ A/C และ production baseline คงพฤติกรรมเดิม

### รอบผิวซาติน / แสงมุก

ผู้ใช้ยังเห็นว่าด้านสว่างด้านเกินไปหลังรอบแรก จึงเปลี่ยนจาก glaze บางบนสีเทา เป็น material ที่กำหนดเนื้อด้านรับแสงโดยตรง: ฐานน้ำเงินเทาไล่เข้าครีมอุ่นตาม normal/ดวงอาทิตย์ แสงสะท้อนมีทั้งผืนกว้างและใจกลางที่สว่างกว่า รอยต่อแสงกับเงาไล่อย่างต่อเนื่องช่วยลดขั้นที่เห็นจากฟิล์มเงาเดิม เส้นชายฝั่ง/กริดและจดหมายยังอยู่เหนือผิว

ช่อง “ผิว B” เลือก **ซาติน / แสงมุก** เป็นค่าเริ่มต้น หรือ **ผิวรอบก่อน** เพื่อคืน glaze รอบแรก โดย mask บังอากาศยังทำงานทั้งสองแบบ ใช้ slider “ผิวรับแสง B” ปรับน้ำหนักการผสม material ได้ การเทียบ A/C/production baseline ยังไม่ใช้ material นี้ ไม่มีการย้ายผลเข้า `index.html`

หลักฐานรอบซาติน: `LIVING_WORLD_B_SATIN_QA.json` · ภาพมุม/เวลาเดียวกัน [ผิวรอบก่อน](tools/living-world-B-first-glaze-detail.png) / [ซาติน](tools/living-world-B-satin-detail.png) และ [กลางวัน](tools/living-world-B-satin-day.png) ตรวจ day/twilight, โหมดสว่าง day/night, การบังฝน/หิมะ และคืน live motion แล้ว regression 19 กลุ่ม + syntax/diff check ผ่าน Hash ของ `index.html` คงเดิม ยังไม่ได้วัดประสิทธิภาพบนเครื่องมือถือจริง

## วิธีดู

1. เริ่มฟ้าใส / สนธยา / มืด อยู่กับภาพ 10+ วินาที แล้วลากโลกช้า ๆ กด A / B / C โดยคงกล้องเดิม
2. กด “เทียบของเดิม” เพื่อดู renderer เดิม ภายใต้มุมกล้อง อากาศ และแสงตัวอย่างเดียวกัน
3. ดูโหมดสว่าง กลางวัน และกลางคืน แยกกัน — สี UI มืดไม่ได้แปลว่าโลกทั้งใบต้องเป็นกลางคืน
4. เปลี่ยนเป็นฝนหรือหิมะ ดาวควรหลบเมฆและฝุ่นใกล้ตาควรหาย ใน B เม็ดอากาศด้านหลังต้องไม่ปรากฏในวงโลก ลองหมุน/ซูมด้วย
5. เปิดลดการเคลื่อนไหว ภาพต้องมีรูปทรงและระยะอยู่แม้ ambient motion หยุด; direct drag ยังใช้ได้
6. ลองน้ำหนักบรรยากาศ 0 / 100 / 150 เพื่อดูว่าระดับไหนยังสงบ ค่านี้คุมหมอก/rim/ฝุ่นใกล้ ไม่ได้ปิดทุก layer ของแอป

## เกณฑ์เลือก

- ภาพแรกอ่านออกว่าโลกนี้มีลมและมีจดหมาย ไม่ใช่แผนที่ขนส่งหรือฉาก screensaver
- texture, ขอบแสง และฝุ่นรองรับโลกและริ้วลม; จดหมายไม่หายจากการเพิ่ม depth
- ความลึกควรรับรู้ได้ แต่ parallax ไม่ควรเรียกร้องสายตา
- ภาพสว่าง มืด ฝน และ reduced motion อยู่ในภาษาภาพเดียวกัน
- เลือกจาก live study เป็นหลัก ภาพนิ่งใช้เทียบสีและองค์ประกอบ; physical mobile performance ยังต้องวัดก่อนย้ายเข้าแอป

## ขอบเขต

`tools/living-world-study.js` แนบ helpers กับ renderer ของ iframe เท่านั้น ใช้ frame clock เดิม ไม่มี continuous RAF เพิ่ม ไม่มี dependency หรือภาพ bitmap ใหม่ สี/STAR/CFG ที่ทดลองอยู่เฉพาะ iframe; หน้าแม่ใช้ `tools/study-storage.js` และไม่อ่าน/เขียน profile จริง ไม่สั่ง unregister service worker หรือเปลี่ยน weather assets

แสงใน study ตรึงไว้ที่ตัวอย่าง 5 ต.ค. 2026 และ journey ตรึงที่ชั่วโมง 2 เพื่อไม่ให้เวลาเดินทางทำให้การเปรียบเทียบสับสน เป็น fixture สำหรับ art direction ไม่ใช่สถานการณ์อากาศสด

ยังไม่ได้ย้าย effects จากแบบศึกษาเข้า `index.html` ทิศทางคือ B; รอบปรับ mask/ผิวแสงนี้เป็นภาพให้ดูต่อก่อนงาน visual production

## ตรวจแล้ว

Browser ตรวจ A/B/C ว่าคงกล้องและเวลาแสงเดียวกัน โหมดสว่าง/มืด กลางวัน/สนธยา/กลางคืน ฝน/หิมะ baseline toggle และ reduced motion ที่ยังลากโลกได้ตรวจแล้ว Viewport 390×844 ไม่มี horizontal overflow (In-app Browser มี scrollbar 15px จึงได้ parent clientWidth 375 และ iframe 337) ยังไม่ใช่ physical mobile/FPS test

Regression เดิม 19 กลุ่มผ่าน โดย isolation check ครอบ 25 studies แล้ว JavaScript syntax และ `git diff --check` ผ่าน SHA-256 ของ `index.html` ก่อน/หลัง task ตรงกัน: `43F9DC86A6E12380133E697A4A2EE04FCC5B01AA0A287B4EB7346722E156E5BC`

ดูหลักฐาน `LIVING_WORLD_STUDY_QA.json` และภาพ [A](tools/living-world-A.png) · [B](tools/living-world-B.png) · [C](tools/living-world-C.png) · [mobile viewport](tools/living-world-mobile.png) ภาพ A/B/C ใช้ reduced motion เพื่อถือ visual time เดียวกัน; เปิด live study เพื่อดูการเคลื่อนไหว Console session มี MutationObserver errors จากแหล่งที่ยังระบุไม่ได้ จึงไม่อ้างว่า console ทั้ง session สะอาด

รอบ B ความลึก/ผิวแสง: Canvas pixel check ของ clip เดียวกับที่ใช้วาด ตรวจ radius 29 และ 68 (วงเลยขอบจอ) ได้ insideLeaks 0 / outsideMissing 0 และ restore clip ผ่านทั้งคู่ Browser ตรวจฝน/หิมะ/ฝุ่น clear, หมุนและซูมในฝน, light/day, light/night, baseline, ผิวรับแสง 0 และคืน live motion แล้ว regression 19 กลุ่ม + syntax + diff check ผ่าน `index.html` ยังมี hash เดิม ดู `LIVING_WORLD_B_DEPTH_QA.json` และภาพ [ฝนก่อนปรับ](tools/living-world-B-before-rain.png) · [ฝนหลังปรับ](tools/living-world-B-depth-rain.png) · [หิมะ](tools/living-world-B-depth-snow.png) · [ด้านสว่าง](tools/living-world-B-depth-day.png) รอบนี้ไม่ได้วัด physical device performance หรือทำ mobile viewport รอบใหม่

## รอบแก้เส้นสั่นขณะหมุน — 5 ต.ค. 2026

วัดก่อนแก้ระหว่างลากพบ renderer สลับรายละเอียดเส้น 33 ครั้งใน 57 paints เพราะเลือก fast/full จากค่า paint cost ของเฟรมก่อน (หลักฐาน `LIVING_WORLD_LINES_BEFORE.json`) รอบนี้แก้เฉพาะ B ที่ปรับแล้ว ให้ใช้ vertices ครบทุกเฟรม คงความละเอียด canvas 2× และ cache ตามมุม/ซูมจริงโดยไม่ปัดค่า ลดขั้นความทึบจากประมาณ 1/36 เป็น 1/160 พร้อมตัดเส้นที่ขอบโลกให้หน้าและหลังใช้จุดร่วมเดียวกัน เก็บ projection ไว้ใช้ซ้ำระหว่าง shade passes ไม่มี RAF ใหม่

ตรวจลากและซูมใน browser หลังแก้: 61 paints, fastPaints 0, detailSwitches 0, pose lag ที่วัดได้ 0; median paint 7.1 ms และ p95 13.2 ms เมื่อไม่นับ paint แรกที่เริ่ม cache ค่านี้เป็น paint cost ของ session ทดสอบ ไม่ใช่ sustained FPS หรือผลบนโทรศัพท์จริง Property checks ของ exact pose cache, horizon clipping, topology, opacity และ projection reuse ผ่าน พร้อม regression เดิม 19 กลุ่ม, syntax และ diff check ผ่าน `index.html` มี hash เดิม

ดู `LIVING_WORLD_LINES_QA.json`, `tools/test_study_lines.cjs` และภาพ [B หลังแก้เส้น](tools/living-world-B-stable-lines.png) ยังใช้ผิวซาตินและ mask อากาศเดิม การแก้ครั้งนี้อยู่ในแบบศึกษาเท่านั้น

## B — น้ำลึก / แผ่นดินอุ่น (รอบทดลองที่ผู้ใช้ไม่เลือก)

รอบทดลองนี้เคยใช้ **น้ำลึก / แผ่นดินอุ่น** เป็นค่าเริ่มต้น ผู้ใช้ไม่เลือกเพราะเสียตัวตนดินสอ เก็บ adapter ไว้ที่ `tools/living-world-tidal-archive.js` และหลักฐานภาพ/QA เดิมไว้เพื่ออ้างอิง ปัจจุบันไม่โหลด adapter นี้หรือ `tools/study-earth-material.js` และไม่มี WebGL material ในหน้าศึกษา

- ใช้ polygon ชายฝั่ง COAST เดิมสร้าง atlas ครั้งเดียว แยกน้ำสีน้ำเงินกับแผ่นดินครีมอุ่น แก้ polygon ข้ามเส้นวันที่และการปิดทวีปแอนตาร์กติกา
- ผิวน้ำสะท้อนแสงตาม normal/half-vector ส่วนแผ่นดินมีแสงสะท้อนเบากว่าและเนื้อสีละเอียดที่ยึดตำแหน่งบนโลก ม่านเมฆเป็น procedural art shading ตามอากาศตัวอย่าง ไม่ใช่ภาพดาวเทียมหรือข้อมูลเมฆสด
- รอยต่อสนธยาไล่น้ำหนักต่อเนื่อง ขอบบรรยากาศอุ่นฝั่งรับแสงและเย็นจางฝั่งเงา แทนวงเรืองเท่ากันรอบโลก
- ลดกริดและหมอกเพื่อให้เนื้อโลกอ่านออก ปรับไฟเมืองให้เป็นจุดอุ่นเล็ก ๆ จุดผู้ส่ง/ผู้รับยังใช้รูปทรงแยกกัน และจดหมายมีแกนแสงครีมที่เด่นขึ้น
- Material ใช้ WebGL 1 บน canvas ซ่อน 512×512 แล้ว blit เข้า Canvas renderer เดิม เฉพาะตอน pose/solar cache เปลี่ยน ไม่มี render loop เพิ่ม ไม่มี dependency หรือ network asset ใหม่ ถ้า WebGL ใช้ไม่ได้/เกิด context loss ใช้ Canvas material 224×224 ที่คงรูปทรง/แสงเดิม ไม่สลับ topology เส้นระหว่างหมุน

ตรวจ browser: dark day/twilight/night, light day/night, rain drag/zoom, snow, reduced motion, mobile viewport 390×844 (clientWidth/scrollWidth 375 เท่ากัน), satin comparison, sheen 0/50/100, A/C และ production baseline ตรวจ sample land/ocean 7 แห่งผ่านและ mask ไม่รั่ว รอบลาก/ซูม GPU ที่วัดได้ยังมี detailSwitches 0 และ pose lag 0; median paint ของ 32 samples ท้าย 2.5 ms, p95 5.3 ms เป็นเวลาของ paint call รวม copy ไม่ใช่ sustained FPS/เวลาทั้งเฟรม

Canvas fallback บังคับผ่าน `?material=canvas` ตรวจภาพและลากจริงแล้ว ค่า paint ใน session นี้ประมาณ 19–30 ms จึงยังต้องวัดบนอุปกรณ์จริงก่อนตัดสินงบ production การคืน context ของ WebGL/Safari/physical mobile ยังไม่ได้ตรวจ Browser viewport ไม่เท่ากับโทรศัพท์จริง

Tests geometry/material properties ผ่าน พร้อม regression 19 กลุ่มและ render lifecycle 15 กลุ่ม; syntax/diff check ผ่าน `index.html` ยังมี SHA-256 เดิม หลักฐาน `LIVING_WORLD_B_TIDAL_QA.json` · [สนธยา](tools/living-world-B-tidal-twilight.png) · [กลางวัน](tools/living-world-B-tidal-day.png) · [กลางคืน](tools/living-world-B-tidal-night.png) · [ฝนตอนลาก](tools/living-world-B-tidal-rain-drag.png) · [mobile](tools/living-world-B-tidal-mobile.png) การเปลี่ยนครั้งนี้ยังอยู่เฉพาะแบบศึกษา

## B — ดินสอ / มิตินุ่ม (รอบคืนภาษาดินสอ)

คืน shader ซาติน 192×192 และ renderer เส้นแบบเดิม พร้อมไฟเมือง/จุดผู้ส่ง–ผู้รับเดิม สีทวีปกับทะเลกลับเป็นผิวเดียวกัน ค่าเริ่มต้น **ดินสอ / มิตินุ่ม** ใช้ผิวนี้เป็นฐาน เพิ่มเงาเบาตาม `1-normal.z` ให้ขอบโค้งหนีสายตาลึกขึ้นโดยคงแสงมุกเดิม เติมเส้น graphite จาง 1,100 marks ที่ยึดกับ tangent plane บนโลกและวาดใต้ชายฝั่ง/ลม ลด study rim เหลือ 36% และช่วงกว้างแคบลง ไม่มีสุ่มใหม่ขณะ paint ไม่มี RAF/GPU เพิ่ม

เลือก **แบบเดิมที่ชอบ** เพื่อคืน B ซาตินก่อนรอบน้ำลึกแบบครบ: ปิด form shadow/graphite และใช้ rim เดิม พร้อมคงการแก้เส้นสั่นและการบังฝน หิมะ ฝุ่น ค่านี้ไว้ให้เทียบในมุมเดียวกัน

ตรวจ browser: เทียบผิวเดิม/ดินสอด้วยกล้องและ visual time เดียวกัน, day/night, live rain drag, snow และ light day; detailSwitches 0 / pose lag 0 ในรอบลากที่บันทึก mask insideLeaks/outsideMissing 0 ทั้ง radius 29 และ 68 ค่า paint ระหว่างลากอยู่ประมาณ 8.8–13.7 ms ใน session นี้ ไม่ใช่ sustained FPS หรือ physical mobile benchmark Regression 19 กลุ่ม, geometry properties, syntax และ diff check ผ่าน `index.html` hash เดิม ดู `LIVING_WORLD_B_PENCIL_QA.json` และภาพ `tools/living-world-B-pencil-*.png`

## B — ดินสอ / น้ำหนักเส้น (รอบปัจจุบัน)

ใช้ผิวซาตินและ form shadow จากรอบดินสอเดิม เติมแรงกดชายฝั่งที่ยึดกับตำแหน่งบนโลก ทั้งความทึบและความหนา เส้นกริดยังใช้ความหนาเดิม เปลี่ยน graphite เป็น 900 รอยโค้งบนทรงกลม รอยละ 4 vertices ปลายจางกว่าช่วงกลาง เน้นส่วนกึ่งสว่าง วาดใต้ชายฝั่ง/ลม ไม่มีถมสีทวีปหรือสุ่มรอยใหม่ขณะหมุน เก็บน้ำหนักรอยและ projection ใน cache ใช้ topology เดิมทุกเฟรม ไม่มี RAF ใหม่

ค่าเริ่มต้น **ดินสอ / น้ำหนักเส้น**; เลือก **ดินสอรอบก่อน** เพื่อเทียบโดยถือมุม/เวลาเดิม หรือ **แบบเดิมที่ชอบ** เพื่อเทียบฐานซาตินก่อนเติมเงา/graphite

ตรวจภาพ day/twilight/night, light day, snow, live rain drag, zoom และ production baseline; mask ไม่รั่ว เส้นไม่สลับรายละเอียดและ pose lag ที่วัดได้เป็น 0 รอบลากที่ถือเวลาเดียวกัน 8 samples ต่อแบบ: median clear 11.6 → 13.45 ms, rain 10.5 → 13.4 ms; cold outliers รวมอยู่ในหลักฐาน รอบ live rain/inertia มี paint spike สูงถึงประมาณ 80 ms จึงยังไม่รับรอง sustained FPS หรือ device budget ต้องวัดและลดต้นทุนบนมือถือจริงก่อนย้ายเข้า production

Regression 19 กลุ่ม, geometry properties (รวมแรงกดไม่เปลี่ยนตามมุม/แสง และใช้ projection ซ้ำ), syntax/diff check ผ่าน `index.html` hash เดิม หลักฐาน `LIVING_WORLD_B_DETAIL_QA.json` · [รอบก่อน](tools/living-world-B-detail-before.png) · [สนธยา](tools/living-world-B-detail-twilight.png) · [กลางวัน](tools/living-world-B-detail-day.png) · [ซูม](tools/living-world-B-detail-zoom.png) · [โหมดสว่าง](tools/living-world-B-detail-light.png)

## รอบลดต้นทุนดินสอ (5 ต.ค. 2026)

คงภาพ/ความละเอียด 2×/topology เดิม: เก็บ sine/cosine ของมุมจริงไว้ร่วมกันทุก vertex, ใช้ projected point objects ซ้ำ และสร้างจุดตัดใหม่เฉพาะเส้นที่ข้ามขอบโลก ผิวแสงแยกการสร้าง normals/น้ำหนักขอบคงที่ออกจากการเปลี่ยนไฟ ใช้ pixel buffer และ ImageData เดิม ลด allocation ระหว่างหมุน ไม่มี frame owner ใหม่ ทุกอย่างอยู่ใน adapter/helper ของแบบศึกษา

ตรวจ RGBA ของผิว 192×192 เทียบ reference ก่อนแก้ครบ 64 กรณี (4 ทิศแสง × 2 theme × 4 surface × 2 sheen) ตรงทุกพิกเซล; Canvas path/pressure/horizon ของ projector ใหม่ตรงกับวิธีเดิมในมุม/ซูมที่ทดสอบ Geometry properties, regression 19 กลุ่ม, render lifecycle 15 กลุ่ม, syntax/diff check ผ่าน `index.html` hash เดิม

Browser ลากในฝนด้วย 8 pose เดียวกันก่อน/หลัง: median paint 17.35 → 8.65 ms (ลดประมาณ 50%), max 21.8 → 16.2 ms รอบ live rain/inertia 59 paints: median 7.3 / p95 10.1 / max 11.5 ms; detailSwitches 0 / pose lag 0, mask insideLeaks/outsideMissing 0 ตรวจ zoom, day/light และ night/snow แล้ว ค่านี้เป็น paint call ใน desktop session นี้ ไม่ใช่ sustained FPS หรือผลบนมือถือจริง ไม่ถือว่า device budget/production visual QA เสร็จ

ดู `LIVING_WORLD_B_PERF_QA.json`, `tools/fixtures/study-surface-reference.json` และภาพ [หลังลดต้นทุน](tools/living-world-B-perf-final.png) · [ฝน](tools/living-world-B-perf-rain.png) · [ซูม](tools/living-world-B-perf-zoom.png) · [โหมดสว่าง](tools/living-world-B-perf-light.png)

## เปิดดู

```powershell
node tools/preview.cjs 8735
```

จากนั้นเปิด `http://127.0.0.1:8735/living-world-studies.html` สำหรับการเทียบแบบเคลื่อนไหว หรือเปิด HTML ในเบราว์เซอร์ปกติผ่าน local server ที่ใช้อยู่
