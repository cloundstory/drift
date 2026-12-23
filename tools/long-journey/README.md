# กรุงเทพฯ–โตเกียว · ห้องทดลองแยก

วันที่ 9 ต.ค. 2569 ผู้ใช้ให้ทดลองภาพที่พัฒนาจาก Thailand lab กับจดหมายระยะไกล และอนุญาตให้ดึงข้อมูลอากาศจริงครั้งเดียวแล้วเก็บเป็นแคช หน้าใหม่ `bangkok-tokyo-lab.html` ไม่แก้ production หรือ Thailand lab

ใช้เส้นดินสอเคลื่อน หัวริ้ว/หางเรียว น้ำหนักหลัก–รอง จังหวะจาก gust กระดาษขาวขนาดเล็ก spring/glide/mesh และริ้วลมส่งใต้กระดาษจากงานก่อนหน้า เส้นทาง/เวลาตาม driftRun และ letterState ที่แยกไว้ใน journey-layout รอยมีเฉพาะทางที่ผ่านมา ไม่มีเส้นนำทางไปข้างหน้า ไม่มีจดหมายจริงถูกส่ง

แผนที่ Mercator แบนบริเวณเอเชียตะวันออก ใช้ชายฝั่ง Natural Earth ที่อยู่ใน COAST_RAW ของแอปเดิม (110m, simplified 0.35°, quantized 0.25°) ไม่แสดงกริด วาดลม/ฝนทั้งแผ่นดินและทะเล ขอบประเทศละเอียด/เส้นทางถนนไม่มีในแผนที่ชุดนี้ มีมุมภูมิภาค ทั้งเส้นทาง และใกล้จดหมายที่ตามพิกัด กระดาษ overview 13×19 px / มุมใกล้ประมาณ 27.8×40.3 px

## ข้อมูลและต้นทุน

Open-Meteo best_match, cell_selection=nearest ให้เลือกเซลล์ใกล้จริงทั้งฝั่งและทะเล จับข้อมูล 9 ต.ค. 2569 12:28 ไทย จาก lat 8..42 / lng 94..146 จุดห่าง 2° (ประมาณ 180–222 กม. ไม่ใช่ความละเอียด native model) 27×18 = 486 จุด ดึงพยากรณ์ 3 วัน / 6 ตัวแปร 1 HTTP batch แล้วเก็บทุก 3 ชั่วโมงเป็น 24 slices ตามรูปแบบ binary ของแคชเดิม ดู [API docs](https://open-meteo.com/en/docs)

HTTP batch หนึ่งครั้งไม่ควรตีความว่าโควตาเพียงหนึ่งหน่วย: ประเมินแบบระวังเป็น 486 location calls สำหรับ 6 variables / 3 วัน / model auto นี้ การเรียกซ้ำเพราะเปิดหน้า เปลี่ยนเวลา ซูม หรือเล่น = 0 provider calls ไม่มี auto-refresh ใน viewer ตัวเลขหน่วยเป็นการประเมิน ไม่ใช่ใบแจ้งยอดจาก provider ดู [Pricing / definition of API calls](https://open-meteo.com/en/pricing)

weather.bin 36,582 bytes + manifest 15,940 bytes = **52,522 bytes** สำหรับสองคำขอไฟล์หน้าเว็บ ข้อมูล decoded 69,984 bytes ตำแหน่ง/ค่าอากาศเป็นข้อมูล public พยากรณ์ที่ quantize และ bilinear blend ไม่ใช่ radar หรือข้อมูล 3 กม. แคชเก่าของไทยเก็บไว้เดิม ดู capture-weather.cjs / weather-index.json ส่วน capture script ข้าม provider ทันทีถ้ามี manifest แล้ว

## เวลาและสเกลภาพ

กรุงเทพฯ–โตเกียวระยะตรง **4,599 กม.** ครบ 24 departures ใช้เวลาตามกติกาแอป 13.65–19.20 ชั่วโมง ไม่มี missing samples / integration fallback / hold ในชุดเส้นทางนี้ พื้นเวลาและ hold rules อยู่ใน helper เดิม ปุ่มเล่นหน้าระยะไกลใช้อัตราคงที่ **600 เท่า** ทุกเวลาออกเดินทาง (หนึ่งชั่วโมง = ภาพเล่น 6 วินาที) ไม่ normalize ทุกเที่ยวให้จบเท่ากัน ค่าเดิมของ Thailand lab ยัง 120 เท่า ข้อมูลอากาศยังตรึงตาม slice ที่เลือกทั้งเที่ยว เพื่อเทียบภาพและทางเดินชุดเดียวกัน ยังไม่ไล่ forecast ตาม elapsed time ระหว่างทาง

ริ้ว global field ใช้ geographic spacing 160 projected km / near 80 / integration 20 projected km / สูงสุด 260 lines และเสริมใกล้ต้นทางจากข้อมูลเดิม ไม่ตีความว่าได้ข้อมูลอากาศเพิ่ม Geometry ถูกสร้างตาม bounds และใช้ซ้ำเมื่อซูม ปรับอัตรา clock กับความยาวหางให้สัมพันธ์กับ flowScale ใหม่ ฝนใช้ LOD ตามสเกลโดยยอมลดความหนาแน่น geographic ได้ถึง power 8 สำหรับภาพกว้าง จึงไม่สร้างรอยทุก 3 กม. ตลอด 5,000 กม.

มุมตามจดหมายใช้ bitmap cache สองชั้นเดิม เปลี่ยนเมื่อกล้องเลื่อน 12 px และเตรียม rain marks ใหม่เมื่อเลื่อน 40 px แบบย่อยงานประมาณ 5 ms ยังใช้ geometry ลมเดิม / ข้อมูลเดิม ไม่เก็บกล้องที่ผ่านมาเป็นหลาย bitmap

## การตรวจ

test-study.cjs ผ่าน: ค่าแคชครบ/ไม่มี clipping, 24 departures ไปถึงโตเกียว, เวลาต่างกันมากกว่า 4 ชั่วโมง, trail ผ่านมาเท่านั้น, geometry ลมตรงกันเมื่อเปลี่ยน viewport/zoom, bound งานลม/ฝน, projection finite และ source hashes ของ production / Thailand lab 9 ไฟล์คงเดิม Global sample ชั่วโมง 1 ได้ 64 lines / 7,133 points (ก่อนเสริมต้นทาง); browser รวม 89 lines / 8,945 points

Browser กรอบมือถือ Canvas 390×447 / DPR1: มุมทั้งเส้นทางระหว่างเล่น warmup 60 + 360 frames (~6 วินาที) ได้ **60 FPS / CPU เฉลี่ย 1.25 ms / p95 1.50 ms**, ไม่มี RAF >25 ms ในช่วงวัด มุมตามจดหมาย probe สั้น warmup5 +30 frames (~0.5 วินาที) ได้60 FPS / CPU0.51ms / p95 0.70ms เป็นผลคอมกรอบมือถือ ไม่ใช่โทรศัพท์จริงหรือผลครอบคลุมทุกสภาพอากาศ ช่วงเตรียม geometry / bitmap แยกจาก steady frames ดู browser-qa.json / tests.json

ภาพศึกษา: overview-night.jpg / close-night.jpg / overview-day.jpg ไม่ deploy งานทดลองนี้
