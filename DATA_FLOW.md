# Drift — Data flow and persistence

Baseline: 5 ต.ค. 2026 · source + synthetic VM audit

> ตาราง storage/network และข้อสังเกต audit ด้านล่างเป็น baseline ก่อน patch; archive v2/validated import/scoped wipe/weather refresh ล่าสุดดู [PHASE0_STABILIZATION.md](PHASE0_STABILIZATION.md) และ [WEATHER_API_BUDGET.md](WEATHER_API_BUDGET.md) วันที่ 7 ต.ค. ย้าย release boundary แล้วตาม flow ที่ปรับด้านล่าง ดู [PHASE2_RELEASE_CONTRACT.md](PHASE2_RELEASE_CONTRACT.md); wire/simulation คงเดิม

## Write → prepare → release

```text
DOM draft (body/from/to) + coarse origin + destination/optional saved Port
  → local PII scan
  → wfPoints: 225 field points + 13 route points
  → fetchWx: regional field cache + live route forecast / live fallback
  → simulate (seeded, quantized wind, weather legs, total, loss)
  → pending: plaintext draft + raw weather + coating variants
  → persist validated local draft (separate from outgoing)
  → forecast / coating choice
  → confirmSend: hold prepared paper, cancellable; prewarm weather/curves
  → release gesture/button/keyboard: commit once + s=gesture time
  → packPayload(record): JSON → deflate-raw if available → base64url
  → durable outbound copy in one critical write (failure returns to held paper)
  → best-effort draft tombstone (committed id cannot revive as a draft)
  → fragment URL + share/file handlers + flight animation
  → sent: user shares link, copies it, or exports one letter
```

`confirmSend()` ยังไม่ commit; transaction ตรวจ weather TTL สร้าง payload และบันทึกก่อนเริ่มบิน ส่งซ้ำใช้ผลเดียว ยกเลิก/ปิดก่อนปล่อยคืนร่างได้หลังผ่านพยากรณ์แล้ว Draft ระหว่างพิมพ์ก่อนถามสายลมยังอยู่ใน DOM/memory เมื่อได้พยากรณ์จึงเก็บใน `lw.v1.draft`; การบันทึกล้มเหลวต้อง export ก่อนปิด session

Journey ถูก snapshot ตอนเตรียมส่ง ไม่ reroute ตามอากาศใหม่ทุกครั้งที่เปิด Progress คำนวณจากเวลาเครื่องกับช่วง `lg` ผู้รับสร้างเส้นทางจาก snapshot เดียวกัน ไม่ต้องขอ weather API เพื่อคำนวณ journey แต่ boot/ambient scene อาจโหลด wind cache ของตัวผู้รับเอง

## Wire record

`preparedRecord()` สร้าง allowlist นี้ และ transaction กำหนด `s` ใหม่ตอนปล่อย สำหรับลิงก์/ไฟล์จากหน้า sent:

| Field | Meaning |
|---|---|
| `id` | local journey id; ไม่ใช่ authenticated identity |
| `f`, `t` | `{n, la, lo, p}` ชื่อ/พิกัด/ชื่อสถานที่ ผู้ส่งและผู้รับ |
| `s`, `th` | start timestamp (ms), total hours |
| `ct` | coating 0/1/2 |
| `lg` | leg arrays: `[durationHours, holdHours, speed, direction, precipitation, kind, severity, gust, weatherCode]` |
| `lo` | loss leg index; -1 = ไม่หาย |
| `wf` | versioned wind field + rain appendix; ปัจจุบัน WF.VER=`4` |
| `bd` | body text; **plaintext หลัง decode** |

รหัส payload `z` = compressed, `r` = uncompressed; Port link ใช้ `#p` นำ payload ไม่มี encryption/authentication ใน codec (`1330–1399`) Record ในเครื่องเพิ่ม `dir/read/nf/pk/gs/sw/tp`; เส้นทางส่งปกติไม่ใส่ flags เหล่านี้ลง wire

`exportOne()` เป็น shallow copy แล้วลบเฉพาะ dir/read/nf ปัจจุบัน caller จาก sent ส่ง wire record ที่สะอาดอยู่แล้ว แต่ helper ยังไม่ปลอดภัยถ้า caller ในอนาคตส่ง stored record ที่มี tp/pk/gs/sw ควรใช้ serializer เดียวแบบ allowlist

## Receive / pairing / archive

Fragment/hashchange หรือ pasted code → unpack → sanitizeRec → store.put → select/focus → openRead ก่อนถึง UI ซ่อน body; เมื่อถึงขาเข้าที่ยังไม่ picked จะเล่น arrival scene ก่อนอ่าน การซ่อนนี้ไม่กันการ decode หรือแก้เวลาของผู้รับ

ทิศ `in/out` ตอน ingest เดาจากชื่อผู้ส่งเทียบชื่อเรา; ชื่อเหมือนกันถูกจำแนกเป็น out ได้ทั้งที่ยังไม่ถึง ไม่ใช่การยืนยันผู้ส่ง Import ยอมรับ raw dir=`in/out`; exported archive เป็นข้อมูลส่วนตัวที่ผู้ใช้แก้เองได้

Port payload `{v,i,n,a,o,p}` มี pid/name/coarse coordinates/place ไม่มี private key ลงทะเบียนกับ server การเก็บ Port คือเพิ่ม contact ในเครื่อง ผู้ใช้ต้องเลือกให้ที่อยู่กลับ; `gave` หมายถึงเรา share แล้ว ไม่ใช่ยืนยันว่าอีกฝ่ายเก็บแล้ว QR เป็น representation ของลิงก์เดิม

Archive export `{app,v,at,me,letters}` มี plaintext letters แต่ **ไม่เก็บ ports/settings** Import sanitize letters, merge ตาม id, รับ `d.me` โดยตรงถ้ายังไม่มี identity และไม่ restore local read/picked flags จาก sanitizer ลิงก์อยู่ใน address bar ต่อ; ไม่มีการ scrub fragment หลัง ingest

## Storage inventory

| Storage/key | ข้อมูล | Retention / delete |
|---|---|---|
| localStorage `lw.v1.letters` | whole records + body + local flags | จนลบ/overwrite/storage ถูกล้าง; wipe ลบ key นี้ |
| `lw.v1.me` | name/place/coarse coords/pid | store.me migrate coarse coords; wipe ลบ |
| `lw.v1.ports` | contacts/pid/name/coords/gave/at | delPort ลบรายคน; **wipe ไม่ลบ** |
| `lw.v1.intro` | onboarding done | ไม่มี TTL; wipe ไม่ลบ |
| `lw.v1.inst` | install-help shown | ไม่มี TTL; wipe ไม่ลบ |
| `lw.v1.scheme` | auto/light/dark preference | ไม่มี TTL; wipe ไม่ลบ |
| `drift.wf` | local content-filter preference | ไม่มี TTL; wipe ไม่ลบ |
| `drift.rgeo` | rounded coordinate → name cache | cap 300 entries; ไม่ใช่ TTL; wipe ไม่ลบ |
| `drift.err` | time/kind/message/location | ล่าสุด 12 รายการ; clear ใน bug screen; wipe ไม่ลบ |
| `lw.probe` | storage capability probe | เขียนตอน boot; ไม่ถูกลบทันที |
| `drift.lock` | legacy key | ลบตอน boot; ไม่มี lock system ที่ใช้งานอยู่ |
| sessionStorage `lw.v1.splash` | shown this session | จน session สิ้นสุด |
| memory `memo` | LS fallback เมื่อ browser storage throw | หายเมื่อ reload; LS.get ไม่ได้อ่าน memo เสมอถ้า getItem ยังใช้ได้ |
| memory maps/buffers | journey geometry, weather, render data, draft/hero textures | ตาม session; cap/clear ดู RENDER_PIPELINE |
| CacheStorage `letter-wind-v1` | shell + fetched same-origin GET responses + versioned wind tiles | activate ลบชื่อ cache อื่น; ไม่มี per-entry TTL/eviction ของ wind versions |
| Blob URLs / downloaded JSON/ICS / clipboard / share target | export/share/manifest | JSON/ICS/clipboard หลังส่งออกอยู่นอก app delete control; download Blob URL revoke หลัง 4s; manifest Blob URL คงตาม page |

ไม่พบ IndexedDB, cookies API, browser key store, push subscription หรือ server persistence ของจดหมายใน app entry point ที่ตรวจ

## Network inventory

| Call/trigger | ปลายทาง | ข้อมูลออกจากเครื่อง |
|---|---|---|
| load / service worker | app origin | shell/path/query, รวม query ของ studies ถ้าเปิด; fragment ไม่อยู่ใน HTTP request URL |
| `geocode:1402`, debounce 450ms | `geocoding-api.open-meteo.com/v1/search` | คำค้นสถานที่ raw query |
| GPS reverse lookup `1444` | `nominatim.openstreetmap.org/reverse` | rounded lat/lon; locale/zoom |
| `wcManifest:1478` | same origin `wind/index.json` | ขอ manifest; ไม่ส่ง body |
| `wcLoad:1509` | same origin `wind/<tile>.bin?v=<issued>` | tile/version; ไม่ส่ง body |
| `fetchWxLive:1618` | `api.open-meteo.com/v1/forecast` | field/route coordinates และ hourly variables; ไม่ส่ง body |
| share/copy/export/bug report | OS share sheet, clipboard หรือ file download | ผู้ใช้เลือกส่ง link/QR/backup/diagnostics; letter link รวม body ที่ถอดอ่านได้ |
| fetch_wind.py in scheduled job | Open-Meteo | fixed regional grid 1,480 จุด; ไม่มีข้อมูลจดหมายผู้ใช้ |

ไม่มี analytics/beacon, WebSocket, relay, remote letter upload หรือ push request ใน runtime ที่ตรวจ ผู้ให้บริการที่รับ request ยังเห็น network metadata ตามการเชื่อมต่อ; รอบนี้ไม่ได้ตรวจ access logs/headers บน production

ในพื้นที่ cache: field 225 จุดจาก tile + route 13 จุด live (1 forecast request) ไม่มี field cache: source ขอ 13 จุดก่อน แล้วขอครบ 238 จุดอีกครั้ง รวม 2 HTTP calls/251 coordinate entries ไม่ได้หมายความว่าเป็น 251 HTTP calls

`fetchWxLive` timeout 15s; manifest/tile/geocode/reverse lookup ไม่มี timeout explicit Geocode debounce ไม่มี abort/stale-result guard `_wcMan` memoize Promise ทั้ง session; `windHere` ข้าม refresh เมื่อรู้ค่าลมแล้ว Weather background จึงต้องมี refresh policy ก่อนเรียกว่าตรงกับอากาศปัจจุบันตลอด session

## Contract ที่ควรล็อก

ส่ง/รับใช้ wire serializer เดียว; persisted record ผ่าน validation ทั้ง shape และ invariants; backup มี contacts และ schema version; wipe มี scope อธิบายตรงกับ keys ที่ลบ; mutation invalidate derived caches ทั้งชุด; network functions รับ geography/weather arguments โดยไม่รับ body; diagnostics ไม่รับ raw payload/private secrets ไม่ finalize backend schema จนทำ privacy analysis ของ Phase 4
