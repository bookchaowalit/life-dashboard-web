---
title: Solo Web — กฎธุรกิจและข้อมูล
doc_id: SWB-DOC-11
doc_type: business-rules-data
version: 0.2
date: 2026-12-23
status: ร่างเพื่อพิจารณา
owner: Business Analyst และ Data Steward
related: 03-nfr-security.md, 12-trd-api-data.md
---

# กฎธุรกิจและข้อมูล

## Decision table

| ID | เงื่อนไข | การตัดสินใจ | ผลหรือผู้รับ |
|---|---|---|---|
| BR-01 | OIDC callback ผ่านและ subject อยู่ใน allowlist | เปิด owner session ตาม auth policy | owner ไปหน้าแรก |
| BR-02 | ไม่มี owner session | หน้า protected ไป login; JSON API ที่ต้องมี session ส่ง 401 | UI หรือ API caller เลือก sign-in |
| BR-03 | service/method/path อยู่นอก allowlist | ปฏิเสธโดยไม่ forward | web operator ตรวจ contract |
| BR-04 | เซิร์ฟเวอร์ไม่มี routing/auth configuration สำหรับ upstream | ให้สถานะ unavailability ตาม route | owner เห็นข้อความและ operator ตรวจ scope |
| BR-05 | การเปลี่ยน task/habit ผ่าน guard และ input ถูกต้อง | ส่งไป cell ที่เป็นเจ้าของข้อมูล งานใช้ complete/PATCH ตามสถานะ ส่วน habit ส่ง log ของวันด้วย upsert | caller ตรวจ response และผลที่ cell ก่อนส่งงานซ้ำ; habit server เป็นผู้เลือกวัน |
| BR-06 | analytics เปิดใน deployment และ consent อนุญาต | ส่งเฉพาะ event/property ที่อนุญาต | เจ้าของถอน consent ได้จาก Analytics choices |

```mermaid
stateDiagram-v2
  [*] --> Anonymous
  Anonymous --> OwnerSession: OIDC ผ่านและได้รับอนุญาต
  OwnerSession --> Anonymous: Logout หรือ session หมดอายุ
```

| Entity | นิยามและแหล่งอ้างอิง | ชั้นข้อมูล/การจัดการ |
|---|---|---|
| Owner session | ค่า scope และเวลาหมดอายุใน cookie JWE | จำกัดที่ auth boundary; ใช้ผล boolean สำหรับ evidence |
| Service JWT | ออกต่อ request ตาม audience/scope | ค่าลับฝั่ง server; หลักฐานใช้ผล validation |
| Tasks และ Habits | record จาก cell เจ้าของ domain; web ส่ง action | ข้อมูล owner-only; เก็บผล test ด้วย fixture |
| Metadata views | JSON projection ตาม backend contract | จำกัด owner; บันทึกจำนวนและ error code |
| Analytics consent และ KPI event | allow/deny และ allowlisted event | เก็บ aggregate ใน outcome review ตาม KPI plan |

## โค้ดและการทดสอบของกฎ

รูปแบบ `ไฟล์::ชื่อ` ตรวจอัตโนมัติว่ามีอยู่จริงด้วย `task report:business-rules` ใน platform-ops-cli แก้ตารางนี้เมื่อย้ายโค้ดหรือเปลี่ยนชื่อการทดสอบ

| ID | โค้ด | การทดสอบ |
|---|---|---|
| BR-01 | `lib/auth.ts::finishLogin`<br>`lib/auth.ts::createOwnerSession` | `tests/auth.test.ts::performs actual OIDC code exchange with S256 PKCE, state and nonce`<br>`tests/auth.test.ts::rejects missing, altered, expired and removed-owner sessions` |
| BR-02 | `lib/page-auth.ts::requirePageOwner`<br>`lib/cells/action-route.ts::ownerAction`<br>`app/api/[service]/[...path]/route.ts::forward` | `tests/owner-page-guard.test.ts::app/%s is guarded`<br>`tests/api-proxy-route.test.ts::denies anonymous HTTPS reads and ignores a forged forwarded host` |
| BR-03 | `lib/backends.ts::isAllowed`<br>`app/api/[service]/[...path]/route.ts::forward` | `tests/backends.test.ts::allows only registered methods and routes` |
| BR-04 | `lib/backends.ts::resolveOrigin`<br>`lib/auth.ts::serviceAuthorization`<br>`lib/cells/action-route.ts::ownerAction` | `tests/backends.test.ts::never falls back to loopback in production`<br>`tests/auth.test.ts::fails closed for %s until service authorization is implemented`<br>`tests/cells-actions.test.ts::answers 503 ไม่พร้อมใช้งาน when the cell is not configured, 502 on cell errors, without leaking bodies` |
| BR-05 | `app/api/owner/tasks/status/route.ts::POST`<br>`app/api/owner/habits/log/route.ts::POST`<br>`lib/cells/action-route.ts::ownerAction` | `tests/cells-actions.test.ts::rejects malformed JSON and invalid fields with 400 before any cell call`<br>`tests/cells-actions.test.ts::marks a task done through the Tasks API with the shared token`<br>`tests/cells-actions.test.ts::logs today for a habit; the server picks the date even if the client sends one` |
| BR-06 | `lib/browser-analytics.ts::readConsent`<br>`lib/browser-analytics.ts::CONSENT_KEY` | `tests/browser-analytics.test.ts::nothing before consent: nothing loads, nothing is sent, nothing is queued`<br>`tests/browser-analytics.test.ts::withdrawing consent opts out and stops sending`<br>`tests/browser-analytics.test.ts::drops titles, habit names, money amounts, notes, decision text, ids, URLs and unknown events` |

## การอนุมัติ

| บทบาท | สถานะ | วันที่ | หลักฐาน |
|---|---|---|---|
| Business Analyst และ Data Steward | รอทบทวน | — | — |
| System Owner | รอรับรอง | — | — |

## แหล่งข้อมูล

- [`lib/auth.ts`](../lib/auth.ts)
- [`lib/backends.ts`](../lib/backends.ts)
- [`app/api/[service]/[...path]/route.ts`](../app/api/[service]/[...path]/route.ts)
- [`tests/cells-actions.test.ts`](../tests/cells-actions.test.ts)
- [`docs/measurement/KPI-PLAN.md`](../docs/measurement/KPI-PLAN.md)
- [`tests/event-catalog.test.ts`](../tests/event-catalog.test.ts)
