# Drift — Development TODO by master phase

Baseline: 5 ต.ค. 2026 · Phase numbers ใช้ `DRIFT_MASTER_PRODUCT_SPEC.md` v1.0

สถานะ `[x]` = audit หรือ stabilization ที่ทำและตรวจแล้ว, `[ ]` = ยังไม่ได้ทำ ดูหลักฐานและขอบเขต browser/device ใน PHASE0_STABILIZATION ไม่ตีความรายการ visual ที่มีอยู่แล้วเป็นงานเริ่มใหม่

## Phase 0 — Foundation / stabilization

- [x] thesis/pillars/core loop/threat model/data classification อ้าง master และเทียบ implementation
- [x] architecture, states, navigation inventory และ feature → pillar mapping
- [x] rendering layers/caches/lifecycle และ hotspot candidates
- [x] storage/network/data-flow inventory และ privacy risk register
- [x] syntax check, synthetic deterministic/position parity checks และ wind binary structure evidence
- [x] แยก historical benchmark ออกจาก measurements รอบนี้; บันทึก compatibility constraints
- [x] **P0-A: Safe study environment** — 24 studies + embedded app ใช้ synthetic memory; ไม่อ่าน/ล้าง profile จริง; รักษา previewable/G/CFG
- [x] **P0-B: Backup/restore/wipe** — archive v2 + legacy v1, contacts/pid/association/preferences, scoped wipe, rollback/session fallback และ warnings ตรวจด้วย fixtures
- [x] **P0-C: Ingress invariants** — persisted/import validation และ payload/file/count limits; positive durations + total agreement; old wire/path/timing/paper parity ผ่าน
- [x] **P0-D: Weather state lifecycle** — manifest/ambient TTL, origin epoch/reset WC_HERE, bounded timeout, geocode abort/stale-response protection
- [x] **P0-E: Cache ownership** — invalidate derived maps เมื่อ records เปลี่ยน, bounded insertion, parsed-list reuse และ scoped/bounded successful SW caching
- [x] **P0-F: Honest prototype privacy** — plaintext/UI-only waiting copy ใน forecast/sent/account; redact current + legacy diagnostics
- [x] **P0-G: Navigation/browser baseline** — synthetic fresh/existing, link-first, origin/give-back continuation, write/release/sent, waiting/arrival/lost/replay, storage failure + export action และ dialog keyboard/focus ตรวจใน In-app Browser; mobile viewport 390×844 ตรวจ waiting/arrival/read

Stabilization และ local browser baseline เสร็จตาม PHASE0_STABILIZATION; ยังไม่ใช่ physical mobile/PWA/offline/performance หรือ independent security certification ขอบเขตที่ไม่ได้ตรวจระบุไว้ในรายงาน ไม่ถือเป็นผลผ่าน

## Phase 1 — Living World

ลำดับเริ่มจาก lifecycle ของ renderer ก่อนเพิ่ม effects เนื่องจาก stars/rain/snow/city glow/globe rim มีอยู่แล้ว

ผู้ใช้เลือกทิศทาง B แล้ว (5 ต.ค. 2026) และขอปรับโลกให้บังฝน/ฝุ่น/หิมะ พร้อมผิวด้านสว่างที่มีแสงสะท้อนนุ่มขึ้น ศึกษาและปรับใน `living-world-studies.html` ก่อน; 6 ต.ค. ย้ายภาพที่เลือกเข้า `index.html` แล้ว ดู `PHASE1_PENCIL_WORLD.md` ส่วนบันทึกรอบศึกษาด้านล่างเป็นประวัติการเลือกภาพ

แก้ทิศทางล่าสุด: ผู้ใช้ชอบ B เดิมและให้ยึดภาษาเส้นดินสอ ไม่เลือกผิวทวีปถมสี/แยกน้ำสีน้ำเงิน คืนฐานซาตินเดิมแล้วเพิ่มมิติด้วยเงาโค้งและ graphite เบา ๆ; “แบบเดิมที่ชอบ” ใช้เทียบ ยังเป็น study และไม่ถือว่า production visual/device QA เสร็จ

รอบรายละเอียดล่าสุด: แรงกดชายฝั่งคงตำแหน่งบนโลก + 900 รอยแรเงาโค้งปลายเบา โดยคงผิวเดิมและ projection cache มี “ดินสอรอบก่อน” ให้เทียบ ดู `LIVING_WORLD_B_DETAIL_QA.json`; regression/geometry ผ่าน เส้นไม่สลับรายละเอียด แต่ median paint เพิ่ม 2–3 ms และ live rain ยังมี spikes ต้องวัด actual device และลดต้นทุนก่อน production

รอบลดต้นทุน: reuse จุด projected/pixel buffer, cache rotation coefficients และ normals/น้ำหนักขอบคงที่ ผิวเทียบ reference 64 กรณีตรงทุกพิกเซล; median paint ฝน 17.35 → 8.65 ms, live rain 59 paints p95 10.1 ms โดยเส้นไม่สลับรายละเอียด ดู `LIVING_WORLD_B_PERF_QA.json` Browser session ดีขึ้นแล้ว แต่ physical device/sustained FPS ยังไม่ยืนยัน

- [x] **P1-A: One render lifecycle** — active scene owner เดียว; cancel inactive hero loops; delta-time/motion policy ร่วม; ไม่มี globe paint ซ้ำต่อ frame; visibility/resume ไม่กระโดด

  รวม runtime/visual clock แล้ว; tests 15 กลุ่ม + Phase 0 regression 19 กลุ่มและ browser fixtures ผ่าน ดู PHASE1_RENDER_LIFECYCLE; native tab/physical mobile benchmark ยังต้องตรวจ
- [x] **P1-B: Shared frame / globe layers** — แยก environment/world/weather/route/letter drawing คงลำดับภาพ; list/state/selection/replay จัดเตรียมครั้งเดียว ตำแหน่งใช้ร่วมและหมดอายุทุกเฟรม ดู `PHASE1_RENDER_LAYERS.md`; drawing parity 221 กรณี + regression/lifecycle ผ่าน ยังไม่ใช่การย้ายภาพ B เข้า production
- [x] ลด canvas resize/reallocation ของ forecast เมื่อ dimensions คงเดิม (Phase 0)
- [ ] บันทึก mobile baseline idle/drag/zoom/forecast/hero cold+warm ก่อนเปลี่ยนภาพ — มี whole-scene local browser หลังย้าย B แล้ว ดู `PHASE1_SCENE_QA.md`; ไม่มี physical baseline ก่อนเปลี่ยนภาพ จึงไม่อ้างว่าปิดข้อนี้
- [x] **P1-D: B pencil world** — ผิว sheen 150, ชายฝั่งแรงกดคงตำแหน่ง, รอยแรเงา 900 เส้น, exact camera cache และ mask ฝน/ฝุ่น/หิมะ/ละอองน้ำ; helper ที่ทดสอบฝังในไฟล์แอปเดียว แบบศึกษายังคง renderer เดิมเพื่อเทียบ
- [x] star depth → haze → foreground particles → subtle parallax ตาม B ที่เลือก; quality ลดเอฟเฟกต์รองและไม่สร้างลมใกล้เมื่อไม่รู้ค่าลม
- [x] atmosphere breathing/city glow ตาม B โดยรักษา quiet/tactile palette และกฎลมเหนือหมอก; local browser ตรวจธีมสว่าง/มืดกับฝน/หิมะแล้ว ยังต้องจูนบนอุปกรณ์จริง
- [x] AUTO/HIGH/LOW แบบ bounded pools/cache; ลด secondary effect ก่อน hero interaction — เพิ่ม quality controller จาก full callback cost, cooldown/recovery/manual lock และ local preference/backup แล้ว ดู `PHASE1_RENDER_QUALITY.md`; physical device tuning ยังไม่เสร็จ
- [x] reduced-motion policy ครอบ particles/paper/candle/hero และ sheet/splash transition พร้อม change event ระหว่าง session; OS/device QA และ transition polish ทั้งแอปยังอยู่ Phase 6
- [ ] QA light/dark/low/reduced motion: idle 10+ วินาทีมีชีวิตไม่ดูเป็น loop, drag ตอบสนอง และ performance regression มีหลักฐาน

## Phase 2 — Hero Journey

- [x] Globe letter flutter — เพิ่มการบิด/ปลายกระดาษตามลมและกระโชก มี phase รายฉบับ, mesh 80 ช่อง และ reduced motion นิ่ง ดู `GLOBE_PAPER_MOTION.md`; เป็นงานเฉพาะจดหมายบนโลก ยังไม่ปิด release/arrival choreography หรือ physical mobile QA
- [x] Globe paper glide — ร่อนโค้ง/วนที่ขนาดวงและจังหวะเปลี่ยนตาม smooth noise, เอียงโดยไม่พลิกด้าน และ hit target ตามกระดาษ พร้อม mobile study/LAN preview; tests + desktop/mobile viewport ผ่าน ยังต้องดู physical phone/FPS
- [x] Globe paper wind logic — ใช้ recorded field หรือ leg direction บนแกนผิวโลก, มีแรงเฉื่อย/เอียงจากการเบน และกระโชกชุดเดียวสำหรับ body/edge พร้อม phase ต่อเนื่อง; tests 30/60/120 Hz, direction reversal, projection/reduced และ browser/mobile viewport ผ่าน เป็น visual dynamics ไม่เปลี่ยน journey simulation
- [x] Globe paper condition — ฝนและรอยพับเฉพาะเวลาที่ผ่านจริงเปลี่ยนการตอบสนอง/mesh; coating และ replay ไม่พกอนาคต, 14,404 material frames/30–120 Hz + desktop/mobile viewport/reduced ผ่าน ดู `GLOBE_PAPER_CONDITION_*` ยังไม่ได้วัด physical phone FPS
- [ ] Compose texture/focus/typography/mobile keyboard polish จากของเดิม; ไม่รบกวนตอนพิมพ์
- [x] **prepared → released contract (local)**: เริ่ม `s`/commit ที่ gesture หลังสร้าง payload และบันทึกสำเร็จ ยกเลิก/restore ร่างก่อนปล่อยได้ ส่งซ้ำบันทึกครั้งเดียว quota failure ยังถือกระดาษ มี export draft; จุดบันทึกหลักใช้หนึ่ง key และ cleanup draft ล้มเหลวไม่คืนฉบับที่ส่งแล้วเป็นร่าง tests + browser/reload ผ่าน ดู `PHASE2_RELEASE_CONTRACT.md`; physical device ยังต้องตรวจ
- [x] Swipe/keyboard equivalent สำหรับ release — ปัดขึ้น/ค้าง ArrowUp หรือ Space/ปุ่มปล่อยเข้าสู่ transaction เดียว Escape กลับไปเขียน Tab อยู่ในชุดปุ่ม; simulation/record คุมเวลาระยะยาวต่อ ตรวจ desktop และ mobile viewport/reduced แล้ว
- [ ] reuse mesh/render helper เพื่อเพิ่ม resistance/curl/wind capture/camera pass/visual continuity; ไม่แค่ fade
- [ ] sender/recipient/route reveal เริ่มจากจุดปล่อยจริง; ไม่เพิ่ม progress bar เป็น primary feedback
- [x] arrival B glide/shadow/contact/rest/pick เข้า native app ใน local แล้ว; reduced-motion/keyboard/Escape และ delayed pickup flag ผ่าน ดู `PRODUCTION_CINEMATIC_ARRIVAL.md` ยังต้องตรวจ physical phone และ deploy
- [ ] lost scene และ old-link behavior ยังตรง; การเปลี่ยน scene ต้องไม่เปลี่ยน seed/weather/arrival timestamp

เกณฑ์รับ: full WRITE→RELEASE→GLOBE→WAIT→ARRIVE→READ sequence อ่านออกโดยไม่อธิบาย; renderer และ storage-failure checks ผ่าน; mobile test จริง

## Phase 3 — Journey Memory

- [ ] สร้าง Journey Record view model จาก id/f/t/s/th/lg/wf/lo ที่มีแล้ว โดยยังไม่ finalize backend schema
- [ ] narrative summary ของระยะ/เวลาลม/ฝน/พายุ/quiet periods; แยก derived estimate จาก measured snapshot
- [ ] เก็บ departure/arrival ที่นิยามชัด และ scene/read flags เป็นคนละชั้น
- [ ] revisitable journey + meaningful delivered object; log/replay ไม่กลายเป็น dashboard/inbox หนา
- [ ] private memory traces บน globe แบบเลือก/cluster/fade; จำกัด archive/render cost
- [ ] snow/wet model หากเปลี่ยนต้อง version เพื่อให้ record เก่าได้กระดาษใบเดิม

## Phase 4 — Private Drift

- [ ] threat model/design review + established crypto construction/library; ไม่ custom protocol
- [ ] device key generation/storage/enrollment/export policy และ recovery/lost-key behavior จริง
- [ ] encrypted payload/attachments/local archive strategy, retention/delete และ metadata minimization
- [ ] ciphertext-only relay; body/secrets ไม่อยู่ใน analytics/logs/debug/notification
- [ ] schema ทุก field มี necessity/encryption/retention/database-leak analysis
- [ ] CSP/XSS/dependency/secrets/HTTPS review; studies ไม่บังคับให้ production เปิด eval
- [ ] independent security review และ dump test: ไม่มี letter body/private key plaintext
- [ ] แยก recipient possession/privacy guarantee ออกจาก timed-arrival UX; ไม่สัญญา “กู้คืนได้” ถ้าไม่มีกุญแจ

## Phase 5 — Drift Network

- [ ] Port invite/QR/private pairing พร้อม identity confirmation/revocation; migrate pid เดิมอย่างตั้งใจ
- [ ] authenticated incoming association แทนชื่อ; account recovery แยก letter recovery
- [ ] authorized-device list/approval/revocation และ multi-device encryption; ไม่ silently copy private keys
- [ ] arrival/journey notifications แบบไม่ใส่ body; optional milestones และไม่กลายเป็น instant chat
- [ ] offline shell/sync/failure recovery; cache only successful responses และ bounded old wind versions

  8 ต.ค.: offline shell + safe worker update/cache ownership ทำและตรวจ local แล้ว ดู `PWA_OFFLINE.md` (12 กลุ่ม + native browser). งาน sync/delivery recovery/backend และ physical PWA installation ยังไม่ทำ จึงไม่ปิดรายการรวมนี้
- [ ] duplicate/import conflict/retry/idempotency/deletion scope ระหว่างสองฝ่ายชัดเจน
- [ ] ทบทวน hosting/account/retention proposals ใน NEXT เดิมหลัง core experience + crypto design stable

## Phase 6 — Portfolio Polish

- [ ] mobile Safari/Android Chrome/desktop Chrome/Safari ตามที่เข้าถึงได้; actual device/ratio/DPI/safe area/keyboard/orientation
- [ ] keyboard navigation/focus/ARIA/contrast/non-color weather/audio mute/reduced motion
- [ ] cold/warm load, actual transfer size, render p95, memory, particle/cache count, image decode และ network audit
- [ ] privacy page: can see/cannot see ตาม deployed architecture; ไม่ย้าย target claims ไปเป็น current claims
- [ ] case study ตาม master: question/problem/concept/loop/interaction/world/motion/privacy/architecture/result
- [ ] feature freeze เมื่อ Definition of Done ผ่านทั้ง experience/memory/privacy

## เริ่ม patch ถัดไป

ทิศทางคือ B ภาษาดินสอ; P1-A/B/C/D และ release contract เสร็จใน local มี whole-scene browser timings หลังย้ายภาพแล้ว (`PHASE1_SCENE_QA.md`) และทยอยเตรียมเมฆ/ริ้วลมก่อนปล่อย (`PHASE2_RELEASE_CONTRACT.md`) ถัดไป arrival keyboard path กับ choreography ต่อเนื่อง, compose keyboard/orientation และ physical mobile QA ก่อนรับ Phase 1/2 ทั้งหมด; ไม่เพิ่ม backend/3D engine หรือแก้ version ของลิงก์เพื่อทำให้ refactor ง่ายขึ้น
