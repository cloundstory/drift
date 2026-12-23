# Drift — Privacy risks and threat model

Baseline: 5 ต.ค. 2026 · implementation audit, **ไม่ใช่ independent security review**

> Patch ล่าสุดแยก study memory, แก้ privacy copy และ redact diagnostics แล้ว ดู [PHASE0_STABILIZATION.md](PHASE0_STABILIZATION.md); plaintext link/storage และ unauthenticated identity ยังเป็นความเสี่ยงจริง

## ขอบเขตความเป็นส่วนตัวที่มีจริง

ตัวปัจจุบันไม่มี letter backend และไม่มี telemetry upload เนื้อหาไปทำ local filtering/PII scan ใน browser เท่านั้น จุดรับ GPS และการเลือกสถานที่ใหม่ปัดพิกัดก่อนเก็บ/ส่ง ใช้ fragment สำหรับ payload และส่งลิงก์ผ่านช่องทางที่ผู้ใช้เลือก

อย่างไรก็ตาม body อยู่ใน localStorage, JSON backup และ compressed/base64 link แบบถอดอ่านได้ **ยังไม่มี E2EE หรือ authenticated sender** ผู้ถือ full link อ่าน body ได้ก่อน arrival การรอและการหายเป็นกฎ UX/simulation ไม่ใช่ access-control guarantee การมีข้อความ “private” ต้องบอกขอบเขตนี้ก่อนให้คนใช้กับข้อมูลอ่อนไหว

Master Phase 4 ต้องให้ relay เก็บ ciphertext และ device คุม keys; E2EE เพียงอย่างเดียวไม่ได้บังคับ timed arrival ถ้า recipient ได้ ciphertext กับ key ตั้งแต่ต้น อย่าเสนอ cryptographic time-lock ใหม่เอง ควรแยกข้อตกลงเรื่อง ritual delay ออกจาก security guarantees

## Threat model เทียบของจริง

| Threat | Current behavior / target gap |
|---|---|
| letter database leak / relay operator | ไม่มี letter database ตอนนี้; อนาคตต้อง ciphertext-only ตาม master |
| share provider / forwarded link / recipient inspection | full link มี body; decode/tamper ได้; ไม่มี identity signature ที่ตรวจ |
| stolen/unlocked device / compromised profile | local plaintext อ่านได้; ไม่มี active screen lock หรือ key protection |
| malicious extension / same-origin script / XSS | อ่าน DOM/storage/hash ได้; sanitizer + esc ลด attack surface แต่ยังไม่รับรอง XSS ทั้งแอป |
| compromised hosting serving malicious client | script ที่เสิร์ฟจาก origin เข้าถึง content ได้; backend encryption ไม่แก้ trust ของ client code อัตโนมัติ |
| network interception | endpoints เป็น https ใน source; มี warning บน insecure http แต่ไม่ redirect/บังคับ protocol; production headers ยังไม่ตรวจ |
| link preview crawler | fragment ไม่ใช่ส่วน HTTP URL ที่ร้องขอ; crawler ที่รัน JS หรือ share service ที่ได้ full link อาจอ่าน payload ได้ |
| accidental logging / diagnostics share | local bounded errors แต่ msg/stack fragment ไม่ผ่าน redaction; ผู้ใช้เลือกแชร์ diagnostics |
| recipient screenshots/copy/deliberate sharing | อยู่นอก guarantee ตาม master |

## Risk register

Severity ด้านล่างเป็นลำดับงานภายใน ไม่ใช่คะแนน CVSS ข้อค้นพบที่มี VM evidence ระบุใน PHASE0_EVIDENCE

| ID | Priority | Finding / evidence | Next action |
|---|---|---|---|
| PRIV-01 | High | body ถอดจาก link ก่อนถึงได้ทั้ง 4 fixtures (`packPayload/unpackPayload:1342/1390`) | ระบุ prototype privacy; ทำ reviewed E2EE ใน Phase 4 |
| PRIV-02 | High | plaintext archive/storage; body, names, relationship metadata ใน exportJSON (`7582`) | recovery/delete contract ก่อนขยายใช้งาน; ออกแบบ encrypted persistence/backup ใน Phase 4 |
| PRIV-03 | High | sender name เป็น identity heuristic (`ingest:7487`); same-name fixture กลายเป็น out ก่อนถึง | อย่าอ้าง sender verification; แยก local classification จาก authenticated identity ของ Phase 5 |
| PRIV-04 | High | `sanitizeRec:1360` รับ precise incoming coordinates; import `d.me` เข้า store ตรง (`7621`); fresh entry ปัดแต่ imported data ไม่ใช้กฎเดียวกัน | schema validation ทุก ingress; version/migration ที่ไม่เปลี่ยนเส้นทางเก่าเงียบ ๆ |
| PRIV-05 | High | wipe ลบ letters/me แต่ทิ้ง ports/rgeo/errors/preferences; backup ไม่มี ports (`7582/7631`) | backup/restore contacts ครบ; กำหนด wipe scope และ cache clearing ให้ตรง copy |
| PRIV-06 | High | `lost-studies.html:134` ใช้ localStorage.clear ใน iframe origin เดียวกับแอป; line 97 overwrite letters | แยก study origin/storage; ไม่เปิด harness นี้กับ profile ที่มีข้อมูลจริง |
| PRIV-07 | Medium | decompression/JSON/file read ก่อนมี input-byte limit; sanitizer จำกัด fields หลัง decode | จำกัด encoded size, decompressed bytes, file size, record count ก่อนงานหนัก; malformed-input tests |
| PRIV-08 | Medium | รับ zero duration/total ไม่ตรง legs; local storage hydrate ไม่ตรวจ array shape (`1301/1360`) | validation invariants และ migration; อย่าเรียกข้อมูล repaired ว่า verified |
| PRIV-09 | Medium | local error message/location ไม่ redacted (`1121`); bug report share รวม errors/UA/environment | allowlist diagnostics; scrub full URL/body/invite/recovery secrets; synthetic redaction checks |
| PRIV-10 | Medium | ไม่มี CSP meta ใน source; studies ใช้ eval; production response headers ยังไม่ทราบ | แยก studies, ประเมิน CSP deployment พร้อม inline assets; ไม่เติม unsafe-eval ให้ production เพื่อให้ studies รอด |
| PRIV-11 | Medium | fragment ไม่ scrub หลัง ingest; clipboard/download/ICS/OS notification เป็น output นอก delete control | อธิบาย output boundary; ประเมิน history cleanup/notification privacy; ไม่ทำ recovery ปลอม |
| PRIV-12 | Medium | generic exportOne ลบเฉพาะ dir/read/nf; sent caller ใช้ wire record ที่สะอาดอยู่แล้ว | ใช้ serializer allowlist ร่วมกัน; ป้องกัน future caller ส่ง stored tp/flags |
| PRIV-13 | Medium | LS.set failure เก็บ memo แต่ LS.get อ่าน localStorage ก่อน; ถ้า write fail แต่ read สำเร็จ memo อาจไม่ถูกอ่าน (`1292`) | แก้ consistency/failure policy และทดสอบ quota ทั้ง send/contacts/import |

ยังไม่พบ hardcoded service credential/private key ใน runtime sections ที่ตรวจ มี `crypto.getRandomValues()` สำหรับสร้าง pid เท่านั้น ไม่ใช่ encryption key lifecycle ไม่ได้ตรวจ git history เพื่อรับรองว่าไม่มี secret เคยถูก commit

## Data classification และ backend questions

ไม่มี backend schema ที่ finalize ตารางนี้อธิบาย current exposure กับ target จาก master ไม่ใช่อนุญาตให้เก็บ fields เหล่านี้บน server

| Data | Sensitivity | Current storage/exposure | Target server need / retention |
|---|---|---|---|
| body `bd` | Critical | DOM/memory/localStorage/link/JSON | ciphertext เท่านั้น; retention/delete ต้องออกแบบ |
| attachments | Critical | ยังไม่มี | หากเพิ่มต้อง encrypted; ไม่ส่ง plaintext |
| names / places / endpoint coords | Sensitive metadata | me/ports/letters/link/export; rounded ปกติแต่ import gap | ลดเท่าที่ delivery จำเป็น; ไม่ใช้พิกัดบ้าน |
| `pid`, recipient `tp`, contact relations | Sensitive identity metadata | me/ports/outbound archive; tp ไม่อยู่ใน normal wire | pairing/routing อาจต้องใช้; ไม่ใช่ public profile; revoke/retention ต้องชัด |
| `id`, send/arrival estimate, delivery/loss | Metadata | letters/link/archive | delivery state อาจต้อง visible; minimize timestamps |
| `lg/wf`, path/weather snapshots | Route-sensitive metadata | letters/link/memory; weather โดยลำพังเป็น public data | ไม่ควรเก็บ route ทั้งชุดเพียงเพื่อ convenience; วิเคราะห์แยกจาก payload |
| read/picked/snow/scene flags | Private local behavior | letters/archive; normal wire ไม่ส่ง | ไม่ต้องใช้สำหรับ relay delivery โดย default |
| device private key / recovery secret | Critical | ยังไม่มี | device only ตาม design ที่ review; ไม่ raw server/localStorage/logs |
| device public key | Public/security | ยังไม่มี | server อาจต้องใช้สำหรับ approved devices |
| push subscription | Sensitive metadata | ยังไม่มี | server อาจต้องใช้; retention/revoke และ content-free notification |
| errors/UA/device viewport | Technical metadata | local errors + user-triggered share | ไม่ควรมี body/secrets; bounded retention + redaction |

Current retention คือไม่มี TTL สำหรับ letters/contacts; errors cap 12, rgeo cap 300; ไม่ใช่ promise ว่าถาวร Browser storage อาจถูกล้างได้ JSON export อยู่ในความรับผิดชอบของคนที่ได้รับไฟล์ ไม่มี remote deletion/revocation ของ link ที่แจกแล้ว

ก่อนเพิ่ม backend field ทุกช่องต้องตอบ: server จำเป็นต้องใช้ทำอะไร, ตัดได้ไหม, encrypt ได้ไหม, เก็บนานเท่าไร, database dump เปิดเผยอะไร ส่วน retention “ถาวร” และ wrapped-key recovery ใน NEXT เก่าต้อง review กับ master ไม่ย้ายลงโค้ดตรง ๆ

## Security gates ก่อน Phase 4–5 จบ

ใช้ established reviewed construction/library; design review แยกจาก implementation; key enrollment/backup/loss/revocation จริง; no plaintext in relay/analytics/logs; dependency/secret/XSS/CSP review; HTTPS production; database-dump exercise ต้องไม่พบ letter content; เอกสาร privacy ต้องระบุ metadata ที่ server เห็นตามของที่ deploy จริง ไม่มีคำว่า “100% private”
