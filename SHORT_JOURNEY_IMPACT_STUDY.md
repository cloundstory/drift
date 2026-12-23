# Drift · C มุมเล่าเรื่องระยะใกล้ — 8 ต.ค. 2026

ผู้ใช้เห็นว่าการลดสเกล field แทบไม่ต่างและขออิมแพคใกล้เคียงการส่งไกล รอบนี้ปรับองค์ประกอบภาพใน study เท่านั้น ไม่เปลี่ยนการดึง API, simulation, shared record, production renderer หรือ deploy

เปิด `short-journey-studies.html` ค่าเริ่มต้นเป็น C · มุมเล่าเรื่อง มี A และ B เดิมไว้เทียบ ใช้ fixture ของพิกัด/เวลา/ลมชุดเดียวกันกับ B

## แนว C

- โลกดินสอจริงกลับมาเป็นฉากที่เห็นรูปทรงครบ กล้องราว 1.34 เท่า แทนการซูมหลายร้อยเท่าจนโลกกลายเป็นพื้นโล่ง โลกใช้ coastline/material/solar/cache/occlusion เดิม
- ภาพจดหมาย เส้นทาง และชื่อจุดเป็น **foreground journey diagram ที่ขยายระยะบนภาพ** แยกจากตำแหน่งบนแผนที่โลก ไม่อ้างว่าตำแหน่งชื่อ/กระดาษบน diagram เป็นพิกัดที่ฉายลง globe จริง Caption ระบุ “ภาพขยายเพื่อเล่าเรื่อง” และระยะจริงยังอยู่ท้ายหน้า
- diagram ใช้ตำแหน่งจริงจาก `globeFramePosition`/`trailUpto` แปลงเป็นระยะ east/north รอบกึ่งกลางเส้นทาง แล้วปรับขนาดให้กินพื้นที่อ่านได้บนจอ ไม่มีเปลี่ยนปลายทาง ระยะจริง path geometry ใน record หรือนาฬิกาเดินทาง
- กระดาษเด่นขึ้น: desktop 108 px, กรอบ 390 px 91 px, ลดตามความสูงจอเมื่อพื้นที่เตี้ย ใช้ native mesh/glide/wind/condition และ reduced-motion มี shadow เบา ขอบและเส้นข้อความเดิม กระดาษขาวทั้งวัน/คืน ชื่อ endpoint เว้นจากขอบกระดาษ
- ลมเป็นภาพ foreground รอบการร่อน Sample จาก local/broad field ที่เลือกจริงใน study หรือ leg corridor แล้ว trace ตาม vector นั้นก่อนแปลงเข้า diagram ไม่เติม vortex/พายุ/ฝนที่ไม่มีในข้อมูล คลื่นแสงบนเส้นไหลตามความเร็วที่ sample ได้
- ไม่วาดลม local เป็นการพยากรณ์ทั่วโลก การขยายนี้เป็น visual encoding จึงมีคำอธิบายที่ช่วยแยก diagram ออกจาก map
- จำกัด 88 ริ้ว × 34 จุด, cache geometry ตาม route/scale/coverage/time bucket/ขนาดจอ ใช้ render owner และ quality lifecycle ของ native app ไม่มี RAF อีกตัว
- Hit target ตามกลางกระดาษที่เห็น ไม่มีจุดกดค้างจาก A/B ส่วนต่างประเทศที่ local weight เป็นศูนย์กลับใช้ native view เดิม

## API และขั้นต่อไป

ค่าลมเป็นข้อมูล ส่วนความเด่น ขนาดกระดาษ ระยะบนภาพ foreground และองค์ประกอบเป็นการตีความภาพ การเพิ่ม API ไม่ใช่สิ่งจำเป็นสำหรับทดลองแนวนี้

รอบนี้ใช้ analytic synthetic fixture ตาม `SHORT_WEATHER_SCALE_STUDY.md` เท่านั้น หากย้ายเข้าแอพจริงต้องต่อ sampler กับข้อมูลจริงที่มี, คงขอบเขตที่รู้ข้อมูล, เก็บ local geometry metadata/version และ cache/budget ก่อนเพิ่มคำขอ Local wind ไม่ละเอียดกว่าโมเดลต้นทางเพียงเพราะภาพ diagram ใหญ่ขึ้น

## ตรวจ

`tools/test_short_journey.cjs` ผ่าน 16 กรณีเดิม พร้อมตรวจ composition 9 กรณี (3 ขนาด × 3 span): globe อยู่ครบในกรอบ, ขนาดกระดาษพอดี, scale finite และไม่เกินสัดส่วนกรอบ

`SHORT_JOURNEY_IMPACT_BROWSER_QA.json` ผ่าน 9 กรณี: C ในเมือง/B เทียบ/ภายในประเทศ/390 px/ต้นทาง/ปลายทาง/กลางคืน reduced/ต่างประเทศ native/corridor ตรวจ record และ wind C/B เหมือนกัน, API attempts = 0, diagram มีริ้วไม่เกิน budget, paper/endpoint anchors มือถืออยู่ในกรอบ, progress เปลี่ยนตำแหน่งภาพ และ reduced paper นิ่ง

ภาพ `tools/short-journey-C-impact.png`, `tools/short-journey-C-mobile.png`, `tools/short-journey-C-night.png` เป็นภาพ browser study ไม่รับรอง physical phone/FPS และยังไม่ได้ deploy ต้องให้ผู้ใช้ประเมินว่า foreground diagram ให้ความรู้สึกเดินทางที่ต้องการหรือไม่ก่อนย้ายเข้า flow จริง
