import { decodeJwt, exportPKCS8, generateKeyPair } from 'jose';
import { NextRequest } from 'next/server';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '../app/api/owner/learning/expertise/route';
import {
  type Area, confirmHeld, examFee, isSlug, lessonOfStep, loadLesson, loadOverview, markQuiz, parseCertificates, parseLesson, parseQuiz, parseStatus, sheetOf, type Status,
} from '../lib/expertise';
import { blocks, Markdown } from '../modules/expertise/markdown';
import { loadPractice } from '../modules/expertise/practice';
import { Quiz } from '../modules/expertise/quiz';
import { Expertise, LessonView } from '../modules/expertise/view';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }));

// Everything here is made up: this repository is public, so no real level, gap, proof or question is in it.
const area = (id: string, extra: Partial<Area> = {}): Area => ({
  domain: 'science', area: id, name_th: `วิชา ${id}`, proven: 0, target: 2, delivered_0_to_6: '', waiting: 0, why_th: `เหตุผล ${id}`, ...extra,
});
const status: Status = {
  schema: 'solo-empire.expertise-status.v1', built_at: '2026-01-02T03:04:05+00:00',
  levels: { 0: 'ศูนย์', 1: 'หนึ่ง', 2: 'สอง', 3: 'สาม', 4: 'สี่', 5: 'ห้า' },
  areas: [area('kites', { proven: 1, delivered_0_to_6: 4, waiting: 2 }), area('tides'), area('origami', { domain: 'art', target: 3 })],
  next: [
    { area: 'tides', name_th: 'วิชา tides', level: 0, target: 2, step: 1, do_th: 'อ่านบทเรียน แล้วทำ `quiz start tide-tables`', why: ['ใช้กับงานสมมติ'] },
    { area: 'origami', name_th: 'วิชา origami', level: 0, target: 3, step: 1, do_th: 'พับ **นก** หนึ่งตัว', why: [] },
  ],
  counts: { certifications: 2, certifications_held: 0 },
};
const certificates = (held = 'ยัง') => `# ใบรับรอง

## สอบได้เลย (1)

### Example Kite Pilot

- ได้แล้ว: ${held} · ผู้ออก: Example Board · สถานะ: current
- เรื่องสิทธิ์ของเจ้าของ: เปิดให้ทุกคน
- ค่าใช้จ่าย: ค่าสอบ 1,234 USD · ค่าหนังสือ 5 USD

## ยังสอบไม่ได้ (1)

### Example Tide Master

- ได้แล้ว: ยัง · ผู้ออก: Example Board · สถานะ: changing · รุ่นใหม่ปีหน้า
- ต้องมีก่อน: Example Kite Pilot
`;
const lesson = `---
title: "อ่านตารางน้ำ"
description: บทสมมติ
---
# อ่านตารางน้ำ

กลุ่มวิชา \`tides\` · ใช้เวลาราว 20 นาที

## เริ่ม

ข้อความ **หนา** และ \`code\` กับ [ลิงก์](https://example.com/a) และ [อันตราย](javascript:alert(1)) <script>x</script>

| เวลา | ระดับ |
|---|---|
| เช้า | สูง |

1. หนึ่ง
2. สอง

## เฉลยแบบฝึกหัด

คำตอบลับ
`;
const KEY = ['A', 'C', 'B', 'D', 'A'] as const;
const quizText = JSON.stringify({
  id: 'expertise-tide-tables', title: 'ตารางน้ำ', track: 'science',
  questions: KEY.map((answer, i) => ({
    id: `q${i + 1}`, prompt: `คำถามที่ ${i + 1}`, choices: { A: `ก${i}`, B: `ข${i}`, C: `ค${i}`, D: `ง${i}` }, answer, explanation: `อธิบายข้อ ${i + 1}`, source: 'https://example.com',
  })),
});
const quiz = parseQuiz('tide-tables', quizText);
const right = Object.fromEntries(KEY.map((answer, i) => [`q${i + 1}`, answer as string]));
const DOCS: Record<string, string> = {
  'learning/expertise/generated/status.json': JSON.stringify(status),
  'learning/expertise/generated/CERTIFICATIONS.md': certificates(),
  'learning/expertise/lessons/tide-tables.md': lesson,
  'quiz/expertise-tide-tables.json': quizText,
};
/** A made-up document store: one document, or the paths under a prefix. */
function store(url: string): Response {
  const { pathname, searchParams } = new URL(url);
  if (pathname.endsWith('/documents')) return Response.json({ documents: Object.keys(DOCS).filter((p) => p.startsWith(searchParams.get('prefix') ?? '')).map((path) => ({ path })) });
  const content = DOCS[searchParams.get('path') ?? ''];
  return content === undefined ? new Response('no such document', { status: 404 }) : Response.json({ document: { content } });
}

const session = { sub: 'owner-1', tenant_id: 'owner' as const, exp: Math.floor(Date.now() / 1000) + 600 };
async function configured() {
  const pair = await generateKeyPair('RS256', { extractable: true });
  return {
    NODE_ENV: 'production', KNOWLEDGE_API_ORIGIN: 'https://knowledge.example.com', KNOWLEDGE_API_ALLOW_REMOTE: 'true',
    SOLO_WEB_PUBLIC_ORIGIN: 'https://owner.example.com', SOLO_WEB_OWNER_SUBJECTS: JSON.stringify(['owner-1']),
    SOLO_WEB_SERVICE_PRIVATE_KEY: await exportPKCS8(pair.privateKey),
  };
}

describe('expertise documents', () => {
  it('refuses a status of another shape instead of guessing', () => {
    expect(parseStatus(JSON.stringify(status)).areas).toHaveLength(3);
    for (const broken of [{ schema: 'other' }, { built_at: 'soon' }, { levels: {} }, { areas: [area('x', { proven: 9 })] }, { areas: [{ area: 'x' }] },
      { next: [{ ...status.next[0], why: 'x' }] }, { counts: undefined }]) {
      expect(() => parseStatus(JSON.stringify({ ...status, ...broken }))).toThrow();
    }
  });
  it('reads the certificate list and refuses one with a missing entry', () => {
    const groups = parseCertificates(certificates());
    expect(groups.map((g) => [g.name, g.certificates.length])).toEqual([['สอบได้เลย', 1], ['ยังสอบไม่ได้', 1]]);
    expect(groups[1].certificates[0]).toMatchObject({ name: 'Example Tide Master', held: false, status: 'changing', change: 'รุ่นใหม่ปีหน้า', needs: 'Example Kite Pilot' });
    expect(examFee(groups[0].certificates[0].cost)).toBe('1,234 USD');
    expect(() => parseCertificates(certificates().replace('(1)', '(2)'))).toThrow();
    expect(() => parseCertificates('# ว่าง')).toThrow();
  });
  it('shows a certificate as held only when status.json counts it too', () => {
    const marked = parseCertificates(certificates('ใช่'));
    const held = (s: Status | null) => confirmHeld(marked, s)[0].certificates[0].held;
    expect(held(status)).toBe(false);
    expect(held(null)).toBe(false);
    expect(held({ ...status, counts: { certifications: 2, certifications_held: 1 } })).toBe(true);
  });
  it('reads a lesson and finds the lesson of a next step', () => {
    expect(parseLesson('tide-tables', lesson)).toMatchObject({ title: 'อ่านตารางน้ำ', description: 'บทสมมติ', time: '20 นาที', area: 'tides' });
    expect(status.next.map(lessonOfStep)).toEqual(['tide-tables', null]);
  });
  it.each(['../secrets', 'a/b', 'A', '', 'a--b', 7, null])('does not accept %j as a lesson address', (value) => expect(isSlug(value)).toBe(false));
});

describe('quiz sheet and marking', () => {
  it('gives the browser neither the key nor the explanations', () => {
    const sheet = sheetOf(quiz);
    expect(sheet.questions.map((q) => q.id).sort()).toEqual(['q1', 'q2', 'q3', 'q4', 'q5']);
    for (const q of sheet.questions) expect(Object.keys(q).sort()).toEqual(['choices', 'id', 'prompt']);
    const sent = JSON.stringify(sheet) + renderToStaticMarkup(<Quiz sheet={sheet} lessonHref="/learn/expertise/tide-tables" />);
    for (const hidden of ['อธิบาย', 'answer', 'explanation']) expect(sent).not.toContain(hidden);
  });
  it('names only the wrong questions after a fail and shows the answers after a pass', () => {
    expect(markQuiz(quiz, quiz.bank, { ...right, q1: 'B', q2: 'A' })).toEqual({ right: 3, total: 5, passed: false, wrong: ['q1', 'q2'], review: null });
    const passed = markQuiz(quiz, quiz.bank, { ...right, q1: 'B' });
    expect(passed).toMatchObject({ right: 4, passed: true, wrong: ['q1'] });
    expect(passed.review?.[1]).toEqual({ id: 'q2', answer: 'C', explanation: 'อธิบายข้อ 2' });
  });
  it('refuses a partial sheet, strange answers and a quiz that has changed', () => {
    const code = (bank: unknown, answers: unknown) => { try { markQuiz(quiz, bank, answers); return 'marked'; } catch (error) { return (error as { code?: string }).code; } };
    for (const answers of [{ q1: 'A' }, { ...right, q1: 'E' }, { ...right, extra: 'A' }, null, []]) expect(code(quiz.bank, answers)).toBe('invalid');
    expect(code('old', right)).toBe('conflict');
  });
  it('refuses a quiz of another lesson or shape', () => {
    expect(() => parseQuiz('kite-lines', quizText)).toThrow();
    expect(() => parseQuiz('tide-tables', quizText.replace('"answer":"A"', '"answer":"E"'))).toThrow();
  });
});

describe('expertise pages', () => {
  const ready = (certs = certificates()) => ({
    status: { ok: true as const, data: status }, lessons: { ok: true as const, data: [parseLesson('tide-tables', lesson)] },
    certificates: { ok: true as const, data: confirmHeld(parseCertificates(certs), status) },
  });
  it('shows next steps, matrix, lessons, practice and certificates', () => {
    const html = renderToStaticMarkup(<Expertise overview={ready()} practice={new Map([['tide-tables', { answers: {}, savedAt: '2026-01-03T00:00:00Z', right: 5, total: 5 }]])} />);
    for (const text of ['สิ่งที่ควรทำต่อ', 'href="/learn/expertise/tide-tables"', '<strong>นก</strong>', 'พิสูจน์แล้ว 1 จาก 2 วิชา', 'รอยืนยัน 2 ชิ้น', '1 หนึ่ง', '4/6',
      'ศิลปะ', 'ฝึกล่าสุด 5/5 ข้อ', 'Example Kite Pilot', 'ค่าสอบ 1,234 USD', 'กำลังเปลี่ยนรุ่น']) expect(html).toContain(text);
  });
  it('a full practice score changes no level, and an unconfirmed certificate is never shown as held', () => {
    const practice = new Map([['tide-tables', { answers: {}, savedAt: null, right: 5, total: 5 }]]);
    const html = renderToStaticMarkup(<Expertise overview={ready(certificates('ใช่'))} practice={practice} />);
    expect(html).toContain('ตอนนี้ระดับ 0 ศูนย์');
    expect(html).not.toContain('ได้แล้ว</span>');
    const more = { ...ready(), status: { ok: true as const, data: { ...status, counts: { certifications: 2, certifications_held: 1 } } } };
    expect(renderToStaticMarkup(<Expertise overview={more} practice={practice} />)).toContain('ตรวจไม่ได้</span>'); // one is held, but the list does not say which
  });
  it('one part that fails leaves the others readable', () => {
    const html = renderToStaticMarkup(<Expertise overview={{ ...ready(), status: { ok: false, code: 'upstream', cell: 'Knowledge' } }} practice={new Map()} />);
    expect(html).toContain('ไม่พร้อมใช้งาน');
    expect(html).toContain('อ่านตารางน้ำ');
    expect(html).toContain('Example Tide Master');
    expect(html).toContain('ตรวจไม่ได้</span>'); // not known is not the same as not held
  });
  it('renders a lesson as text, never as markup from the document, with the answers folded', () => {
    const html = renderToStaticMarkup(<LessonView lesson={parseLesson('tide-tables', lesson)} />);
    expect(html).toContain('<strong>หนา</strong>');
    expect(html).toContain('<td>สูง</td>');
    expect(html).toContain('href="https://example.com/a"');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('href="javascript');
    expect(html).toMatch(/<details[^>]*><summary>เฉลยแบบฝึกหัด<\/summary>[\s\S]*คำตอบลับ[\s\S]*<\/details>/);
    expect(html).toContain('href="/learn/expertise/tide-tables/quiz"');
  });
  it('keeps list numbers, wrapped items and unclosed code', () => {
    expect(blocks('3. a\n   b\n4. c\n- d')).toEqual([{ kind: 'list', ordered: true, start: 3, items: ['a b', 'c'] }, { kind: 'list', ordered: false, start: 1, items: ['d'] }]);
    expect(blocks('```bash\nls | wc')).toEqual([{ kind: 'code', text: 'ls | wc' }]);
    expect(renderToStaticMarkup(<Markdown source="a | b" />)).toBe('<p>a | b</p>');
  });
});

describe('loading from the private document store', () => {
  it('reads every part with one read-only grant', async () => {
    const fetcher = vi.fn(async (url: string | URL | Request, _init?: RequestInit) => store(String(url)));
    const overview = await loadOverview(session, await configured(), fetcher as typeof fetch);
    expect([overview.status.ok, overview.lessons.ok, overview.certificates.ok]).toEqual([true, true, true]);
    expect(overview.lessons.ok && overview.lessons.data.map((l) => l.slug)).toEqual(['tide-tables']);
    const grants = fetcher.mock.calls.map(([, init]) => new Headers(init?.headers).get('Authorization') ?? '');
    expect(new Set(grants).size).toBe(1);
    expect(decodeJwt(grants[0].split(' ')[1])).toMatchObject({ aud: 'knowledge-api', scope: 'knowledge:read', sub: 'owner-1' });
    for (const [url] of fetcher.mock.calls) expect(new URL(String(url)).searchParams.get('space')).toBe('knowledge-base');
  });
  it('says what is wrong without the upstream text', async () => {
    const fetcher = vi.fn(async (url: string | URL | Request) => store(String(url)));
    expect(await loadLesson(session, await configured(), 'no-such-lesson', fetcher as typeof fetch)).toEqual({ ok: false, code: 'not_found', cell: 'Knowledge' });
    const all = await loadOverview(session, { NODE_ENV: 'production' });
    expect([all.status, all.lessons, all.certificates].map((r) => !r.ok && r.code)).toEqual(['not_configured', 'not_configured', 'not_configured']);
  });
});

describe('POST /api/owner/learning/expertise', () => {
  const HOST = '127.0.0.1:3600';
  let cell: Array<{ method: string; url: string; body: Record<string, unknown> | null }>;
  let cellDown: boolean;
  let rows: Record<string, unknown[]>;
  const post = (body: unknown, headers: Record<string, string> = {}) => POST(new NextRequest(`http://${HOST}/api/owner/learning/expertise`, {
    method: 'POST', body: JSON.stringify(body), headers: { host: HOST, origin: `http://${HOST}`, 'content-type': 'application/json', ...headers },
  }));
  beforeEach(() => {
    cell = [];
    cellDown = false;
    rows = {};
    vi.stubEnv('PORT', '');
    vi.stubEnv('SOLO_WEB_LOCAL_DEMO', 'true');
    vi.stubEnv('KNOWLEDGE_API_ORIGIN', 'http://127.0.0.1:3430');
    vi.stubEnv('EMPIRE_LEARNING_API', 'https://learning.example');
    vi.stubEnv('EMPIRE_CELL_TOKEN', 'made-up');
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
      if (String(url).startsWith('http://127.0.0.1:3430')) return store(String(url));
      if (cellDown) return new Response('down', { status: 503 });
      const body = init.body ? JSON.parse(String(init.body)) : null;
      const method = init.method ?? 'GET';
      cell.push({ method, url: String(url), body });
      const kind = new URL(String(url)).pathname.split('/')[2];
      if (method === 'POST') rows[kind] = [...(rows[kind] ?? []), { id: 1, ...body }];
      return Response.json(method === 'GET' ? { items: rows[kind] ?? [] } : { id: 1, ...body });
    }));
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it('refuses another site, no session, a bad lesson address and a partial sheet, and writes nothing', async () => {
    const good = { slug: 'tide-tables', bank: quiz.bank, answers: right };
    expect((await post(good, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await post({ ...good, slug: '../generated/status' })).status).toBe(400);
    expect((await post({ ...good, answers: { q1: 'A' } })).status).toBe(400);
    expect((await post({ ...good, bank: 'old' })).status).toBe(409);
    expect((await post({ ...good, slug: 'no-such-lesson' })).status).toBeGreaterThanOrEqual(400);
    vi.stubEnv('SOLO_WEB_LOCAL_DEMO', 'false');
    expect((await post(good)).status).toBe(401);
    expect(cell).toHaveLength(0);
  });
  it('a failed sheet returns no answer from the key', async () => {
    const response = await post({ slug: 'tide-tables', bank: quiz.bank, answers: { ...right, q1: 'B', q2: 'A' } });
    const text = await response.text();
    expect(JSON.parse(text)).toMatchObject({ ok: true, passed: false, wrong: ['q1', 'q2'], review: null });
    expect(text).not.toContain('อธิบาย');
  });
  it('keeps a pass as practice under its own provider', async () => {
    const body = await (await post({ slug: 'tide-tables', bank: quiz.bank, answers: right })).json();
    expect(body).toMatchObject({ ok: true, passed: true, right: 5, saved: true });
    const written = cell.filter((c) => c.method !== 'GET');
    expect(written.length).toBeGreaterThan(0);
    const all = JSON.stringify(written);
    expect(all).toContain('expertise-practice/tide-tables');
    expect(all).toContain('ยังไม่ยืนยัน');
    expect(all).not.toContain('security-lab');
    expect((await loadPractice(process.env)).get('tide-tables')).toMatchObject({ right: 5, total: 5 });
  });
  it('still gives the result when the practice record cannot be saved', async () => {
    cellDown = true;
    expect(await (await post({ slug: 'tide-tables', bank: quiz.bank, answers: right })).json()).toMatchObject({ passed: true, saved: false });
    expect((await loadPractice(process.env)).size).toBe(0);
  });
});
