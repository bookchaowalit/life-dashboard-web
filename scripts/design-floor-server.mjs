/**
 * Serves the production build for the design floor and the UI review (see design-floor.json).
 *
 * /income and /economy are behind the owner login, so a plain `next start` can only ever show the login page there.
 * This loopback-only server signs in a made-up owner on those two pages, with keys created at start, and answers
 * the knowledge store with the made-up documents below. The app's own guard, token signing, loader and
 * page run unchanged. Every other path is served as an anonymous visitor sees it.
 */
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { EncryptJWT, exportPKCS8, generateKeyPair } from 'jose';
import next from 'next';

import { opportunities, snapshot } from './economy-sample.mjs';

const PORT = 4510;
const WEB = 'https://owner.design-floor.test';
const KNOWLEDGE = 'https://knowledge.design-floor.test';
const OWNER = 'design-floor-owner';

const GROUPS = ['Employment & Contract — รายได้จากการจ้างงาน', 'Services — งานบริการ', 'Content — คอนเทนต์',
  'Commerce — ขายสินค้า', 'Digital Products & Intellectual Property — สินค้าดิจิทัล', 'Software — ซอฟต์แวร์', 'Investment — การลงทุน'];
const NAMED = {
  1: 'งานประจำ (Full-time Employment) | ทำอยู่ | งานประจำ', 4: 'ฟรีแลนซ์ในประเทศ | ทำอยู่ | ฟรีแลนซ์ไทย',
  5: 'ฟรีแลนซ์ต่างประเทศ | ทำอยู่ | ฟรีแลนซ์ต่างประเทศ', 81: 'Digital Templates | วางแผน | สินค้าดิจิทัล',
};

/** 140 types in 7 groups, like the real catalog; most are not looked at yet. */
function catalog() {
  return GROUPS.map((title, group) => {
    const rows = Array.from({ length: 20 }, (_, index) => {
      const id = group * 20 + index + 1;
      return `| INC-${String(id).padStart(2, '0')} | ${NAMED[id] ?? `ประเภทตัวอย่างที่ ${id} | |`} |`;
    });
    return `## ${group + 1}. ${title}\n\n| ID | ประเภท | สถานะ | สาย / เอกสาร |\n|---|---|---|---|\n${rows.join('\n')}\n`;
  }).join('\n');
}

const DOCUMENTS = {
  'opportunities/inventory/INCOME-CHANNELS.md': `## ทุกสาย

| สาย | รหัส INC | เอกสารของสาย | สถานะ | เงินเข้าจริง | ชั่วโมงสะสม | บาทต่อชั่วโมง |
|---|---|---|---|---|---|---|
| งานประจำ (ตัวอย่าง) | INC-01 | - | มีรายได้ | ดูสมุดบัญชี | - | - |
| ฟรีแลนซ์ไทย (ตัวอย่าง) | INC-04, INC-07 | - | มีรายได้ | 50,000 (ตัวอย่าง, ไม่รวมค้างรับ 1,000) | 100 | |
| ฟรีแลนซ์ต่างประเทศ (ตัวอย่าง) | INC-05 | - | มีรายได้ | 120 USD | 12.5 | |
| สินค้าดิจิทัล (ตัวอย่าง) | INC-81 | - | วางแผน | 0 | 25 | |
| Affiliate (ตัวอย่าง) | INC-73 | - | วางแผน | 0 | | |
`,
  'opportunities/inventory/INCOME-CATALOG.md': catalog(),
  'opportunities/inventory/ACCOUNT-REGISTRY.md': `## บัญชีทั้งหมด

| ACC | แพลตฟอร์ม | CH | เจ้าของ | ประเภท | INC | อีเมล | สถานะ | ค่าใช้จ่าย | รับเงิน | หลักฐาน |
|---|---|---|---|---|---|---|---|---|---|---|
| ACC-9001 | Example Market | - | - | Professional | 04, 07 | - | พร้อมใช้ | ฟรี | โอนเข้าธนาคาร | - |
| ACC-9002 | Sample Gigs | - | - | Professional | 05 | - | สมัครแล้ว | ฟรี | - | - |
| ACC-9003 | Demo App Store | - | - | Developer | 37 | - | \`VERIFY\` (ตัวอย่าง) | 10 USD | - | - |
| ACC-9004 | Mock Bounty | - | - | Researcher | 111 | - | ต้องเปิด | ฟรี | โอน 50–499 USD | - |
`,
};

Object.assign(DOCUMENTS, {
  'knowledge/economy/snapshot.json': JSON.stringify(snapshot),
  'knowledge/economy/opportunities.json': JSON.stringify(opportunities),
});
/** Owner pages shown with the made-up owner. */
const SIGNED_IN = ['/income', '/economy'];

const sessionKey = randomBytes(32);
const { privateKey } = await generateKeyPair('RS256', { extractable: true });
Object.assign(process.env, {
  SOLO_WEB_PUBLIC_ORIGIN: WEB,
  SOLO_WEB_OIDC_ISSUER: 'https://identity.design-floor.test',
  SOLO_WEB_OIDC_CLIENT_ID: 'design-floor',
  SOLO_WEB_OIDC_CLIENT_SECRET: randomBytes(24).toString('base64url'),
  SOLO_WEB_OWNER_SUBJECTS: JSON.stringify([OWNER]),
  SOLO_WEB_SESSION_KEY: sessionKey.toString('base64url'),
  SOLO_WEB_SERVICE_PRIVATE_KEY: await exportPKCS8(privateKey),
  KNOWLEDGE_API_ORIGIN: KNOWLEDGE,
  KNOWLEDGE_API_ALLOW_REMOTE: 'true',
});

// Set before Next starts, so its server-side fetch ends here: only the made-up documents, no network.
globalThis.fetch = async (input) => {
  const url = new URL(input instanceof Request ? input.url : input);
  const content = url.origin === KNOWLEDGE && url.pathname === '/api/v1/store/document'
    ? DOCUMENTS[url.searchParams.get('path')] : undefined;
  if (content === undefined) return Response.json({ error: 'not_found' }, { status: 404 });
  return Response.json({ document: { content, encoding: 'utf-8', updated_at: '2026-01-01T00:00:00Z' } });
};

const ownerCookie = async () => `__Host-solo-session=${await new EncryptJWT({ sub: OWNER, tenant_id: 'owner' })
  .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' }).setIssuer(WEB).setAudience('solo-web-session')
  .setIssuedAt().setExpirationTime('5m').encrypt(sessionKey)}`;

const app = next({ dev: false, dir: process.cwd(), hostname: '127.0.0.1', port: PORT });
await app.prepare();
const handle = app.getRequestHandler();

createServer(async (req, res) => {
  try {
    if (SIGNED_IN.includes(new URL(req.url, WEB).pathname.replace(/\/$/, ''))) {
      req.headers.host = new URL(WEB).host;
      req.headers.cookie = await ownerCookie();
    }
    await handle(req, res);
  } catch {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
}).listen(PORT, '127.0.0.1');
