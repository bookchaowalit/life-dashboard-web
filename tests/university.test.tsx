import { NextRequest } from 'next/server';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST as postQuiz } from '../app/api/owner/learning/university/quiz/route';
import { POST as postState } from '../app/api/owner/learning/university/route';
import { type Catalog, type Course, type CourseState, count, coursesOf, isCourse, parseCatalog, parseUniversityQuiz, type States, suggestions } from '../lib/university';
import { loadProgress, type Progress, readState } from '../modules/university/progress';
import { CourseView, Research, University } from '../modules/university/view';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }));

// Everything here is made up: this repository is public, so no real progress, lesson or question is in it.
const course = (id: string, more: Partial<Course> = {}): Course => ({
  id, title: `วิชา ${id}`, stage: Number(id.split('-')[1]), extra: false, hours: 15, needs: [], opens: [], topics: ['หัวข้อหนึ่ง'], can: ['ทำได้หนึ่ง'], do: 'ลงมือ', prove: 'พิสูจน์', lesson: null, questions: 0, reviewed: null, papers: [], ...more,
});
const subject = (id: string, field: string, courses: Course[]) => ({ id, name: `สาขา ${id}`, target: 3, can: 'ทำได้', project: 'โปรเจกต์', links: ['อื่น'], field, sources: [{ name: 'หนังสือ', url: 'https://example.com/book' }], courses });
const catalog: Catalog = {
  schema: 'solo-empire.university-catalog.v1', built_on: '2026-01-02',
  fields: [{ id: 'sky', name: 'Sky', name_th: 'ท้องฟ้า', lab: 'heart-output' }, { id: 'sea', name: 'Sea', name_th: 'ทะเล', lab: 'none' }],
  terms: [{ id: 't1', name_th: 'ภาคหนึ่ง', starts: '2026-01-01', main: 'kite', side: 'tide' }, { id: 't2', name_th: 'ภาคสอง', starts: '2026-05-01', main: 'tide', side: 'kite' }],
  faculties: [{
    id: 1, name: 'Play', name_th: 'การเล่น', note_th: null, subjects: [
      subject('kite', 'sky', [course('kite-1-1', { lesson: 'university', questions: 8, reviewed: '2026-01-02', opens: ['kite-2-1', 'tide-2-1'], papers: ['p1'] }), course('kite-2-1', { needs: ['kite-1-1'] }), course('kite-3-1', { extra: true })]),
      subject('tide', 'sea', [course('tide-2-1', { needs: ['kite-1-1'], lesson: 'expertise:tide-tables' })]),
    ],
  }],
  papers: [{ id: 'p1', doi: '10.1234/abc', year: 1999, title: 'On kites', kind: 'theory', courses: ['kite-1-1'], found_th: 'ว่าวลอย', limits_th: 'ในลมเบา', checked_on: null }],
  studies: [{ id: 's1', status: 'planned', title_th: 'ว่าวสูงแค่ไหน', design_th: 'ปล่อยว่าว', measure_th: 'ความสูง', decide_th: 'เกินสิบเมตร', courses: ['kite-1-1'], papers: ['p1'] }], study_rules: ['ขออนุญาตก่อน'],
};
const LESSON = '# ว่าวลำแรก\n\nราว 10 นาที\n\n## ทฤษฎี\n\nลม <script>x</script>\n\n## เฉลยแบบฝึกหัด\n\n1. คำตอบ\n';
const KEY = ['A', 'C', 'B', 'D', 'A', 'B', 'C', 'D'];
const BANK = JSON.stringify({ id: 'kite-1-1', checks: [], questions: KEY.map((answer, i) => ({ id: `q${i + 1}`, prompt: `ถาม ${i + 1}`, choices: { A: `ก${i}`, B: `ข${i}`, C: `ค${i}`, D: `ง${i}` }, answer, explanation: `เพราะ ${i + 1}` })) });
const states = (...rows: Array<[string, CourseState]>): States => new Map(rows);
const progress = (more: Partial<Progress> = {}): Progress => ({ states: states(), practice: new Map(), ok: true, ...more });
const ok = <T,>(data: T) => ({ ok: true as const, data });

describe('the catalog', () => {
  it('refuses another shape and references that point nowhere', () => {
    expect(coursesOf(parseCatalog(JSON.stringify(catalog))).size).toBe(4);
    const broken = (change: (c: Catalog) => void) => { const c = structuredClone(catalog); change(c); return () => parseCatalog(JSON.stringify(c)); };
    expect(broken((c) => { c.schema = 'other'; })).toThrow();
    expect(broken((c) => { c.faculties = []; })).toThrow();
    expect(broken((c) => { c.faculties[0].subjects[0].courses[0].needs = ['moon-1-1']; })).toThrow();
    expect(broken((c) => { c.faculties[0].subjects[0].sources[0].url = 'javascript:alert(1)'; })).toThrow();
    expect(broken((c) => { c.terms[0].main = 'moon'; })).toThrow();
    expect(broken((c) => { c.papers[0].courses = ['moon-1-1']; })).toThrow();
  });
  it.each(['../secrets', 'kite-1', 'kite-4-1', 'KITE-1-1', 'kite-1-1/quiz', 7, null])('does not accept %j as a course', (value) => expect(isCourse(value)).toBe(false));
  it('suggests what was begun, then the term, and never a course whose ground is missing', () => {
    const ids = (s: States, day = '2026-02-01') => suggestions(catalog, s, day).map((x) => x.course.id);
    expect(ids(states())).toEqual(['kite-1-1']); // the side subject rests on the same course
    expect(ids(states(['kite-1-1', 'studying']))).toEqual(['kite-1-1']);
    expect(ids(states(['kite-1-1', 'finished']))).toEqual(['kite-2-1', 'tide-2-1']);
    expect(ids(states(['kite-1-1', 'finished']), '2026-06-01')).toEqual(['tide-2-1', 'kite-2-1']);
    expect(ids(states(['kite-1-1', 'finished'], ['kite-2-1', 'finished'], ['tide-2-1', 'finished']))).toEqual([]);
    expect(suggestions(catalog, states(), '2025-12-01')[0].why).toContain('ภาคที่จะถึง');
  });
  it('counts only the courses of the target', () => {
    const all = catalog.faculties[0].subjects.flatMap((s) => s.courses);
    expect(count(all, states(['kite-1-1', 'finished'], ['kite-3-1', 'finished']))).toEqual({ finished: 1, studying: 0, target: 3 });
  });
});

describe('university pages', () => {
  it('shows the tree, the fields and what comes first', () => {
    const html = renderToStaticMarkup(<University catalog={ok(catalog)} progress={progress({ states: states(['kite-1-1', 'finished']) })} today="2026-02-01" />);
    for (const text of ['วิชา kite-2-1', 'ท้องฟ้า', 'ห้องทดลอง: หัวใจกับออกซิเจน', 'จบ 1 จาก 3 วิชาในเป้า', 'จบแล้ว', 'พร้อมเรียน', 'ไม่ใช่หลักฐานความสามารถ', 'href="/learn/university/research"']) expect(html).toContain(text);
  });
  it('says so when progress or the catalog cannot be read', () => {
    expect(renderToStaticMarkup(<University catalog={ok(catalog)} progress={progress({ ok: false })} today="2026-02-01" />)).toContain('อ่านความคืบหน้าไม่ได้');
    expect(renderToStaticMarkup(<University catalog={{ ok: false, code: 'upstream', cell: 'Knowledge' }} progress={progress()} today="2026-02-01" />)).toContain('ไม่พร้อมใช้งาน');
  });
  it('a course page links what comes before and after, its lab, quiz and paper, and says how the lesson was checked', () => {
    const lesson = ok({ slug: 'kite-1-1', title: 'ว่าว', description: '', time: '', area: '', body: LESSON });
    const html = renderToStaticMarkup(<CourseView catalog={catalog} id="kite-1-1" lesson={lesson} progress={progress()} />);
    for (const text of ['href="/learn/university/kite-2-1"', 'href="/learn/university/kite-1-1/quiz"', 'https://doi.org/10.1234/abc', 'ยังไม่ได้ตรวจ DOI', 'AI อีกค่ายอ่านหาข้อผิดแล้ว', 'เริ่มเรียนวิชานี้']) expect(html).toContain(text);
    expect(html).not.toContain('<script');
    const unchecked = structuredClone(catalog);
    unchecked.faculties[0].subjects[0].courses[0].reviewed = null;
    expect(renderToStaticMarkup(<CourseView catalog={unchecked} id="kite-1-1" lesson={lesson} progress={progress()} />)).toContain('ยังไม่ผ่านการตรวจซ้ำ');
    expect(renderToStaticMarkup(<CourseView catalog={catalog} id="tide-2-1" lesson={null} progress={progress()} />)).toContain('href="/learn/expertise/tide-tables"');
    expect(renderToStaticMarkup(<CourseView catalog={catalog} id="kite-2-1" lesson={null} progress={progress()} />)).toContain('ยังไม่มีบทเรียนเต็ม');
  });
  it('shows the studies with the rule that was set first, and the papers by field', () => {
    const html = renderToStaticMarkup(<Research catalog={ok(catalog)} />);
    for (const text of ['ว่าวสูงแค่ไหน', 'เกินสิบเมตร', 'วางแผนแล้ว ยังไม่เริ่ม', 'On kites', 'ข้อจำกัด: ในลมเบา']) expect(html).toContain(text);
  });
  it('reads a quiz only when it belongs to the course', () => {
    expect(parseUniversityQuiz('kite-1-1', 'ว่าว', BANK)).toMatchObject({ slug: 'kite-1-1', title: 'ว่าว' });
    expect(() => parseUniversityQuiz('tide-2-1', 'น้ำ', BANK)).toThrow();
  });
  it('a course is finished only with all three proofs', () => {
    const full = { state: 'finished', explained: true, practised: true, link: 'เชื่อมกับเรื่องลมและคลื่น' };
    expect(readState(full)).toEqual({ state: 'finished', link: full.link });
    expect(readState({ state: 'studying', link: 'x' })).toEqual({ state: 'studying', link: '' });
    for (const bad of [{ ...full, explained: false }, { ...full, practised: 'yes' }, { ...full, link: 'สั้น' }, { ...full, link: 'ก'.repeat(401) }, { state: 'expert' }, {}]) expect(() => readState(bad)).toThrow();
  });
});

describe('writing progress', () => {
  const HOST = '127.0.0.1:3600';
  const DOCS: Record<string, string> = { 'learning/university/generated/catalog.json': JSON.stringify(catalog), 'learning/university/banks/kite-1-1.json': BANK };
  let rows: Record<string, Array<Record<string, unknown>>>;
  let writes: string[];
  let cellDown: boolean;
  const send = (path: string, post: typeof postState) => (body: unknown, headers: Record<string, string> = {}) => post(new NextRequest(`http://${HOST}${path}`, {
    method: 'POST', body: JSON.stringify(body), headers: { host: HOST, origin: `http://${HOST}`, 'content-type': 'application/json', ...headers },
  }));
  const state = send('/api/owner/learning/university', postState);
  const quiz = send('/api/owner/learning/university/quiz', postQuiz);
  beforeEach(() => {
    rows = { challenges: [], 'challenge-assignments': [] };
    writes = [];
    cellDown = false;
    vi.stubEnv('PORT', '');
    vi.stubEnv('SOLO_WEB_LOCAL_DEMO', 'true');
    vi.stubEnv('KNOWLEDGE_API_ORIGIN', 'http://127.0.0.1:3430');
    vi.stubEnv('EMPIRE_LEARNING_API', 'https://learning.example');
    vi.stubEnv('EMPIRE_CELL_TOKEN', 'made-up');
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
      const { pathname, searchParams, origin } = new URL(String(url));
      if (origin === 'http://127.0.0.1:3430') {
        const content = DOCS[searchParams.get('path') ?? ''];
        return content ? Response.json({ document: { content } }) : new Response('', { status: 404 });
      }
      if (cellDown) return new Response('down', { status: 503 });
      const [, , kind, id] = pathname.split('/');
      const method = init.method ?? 'GET';
      const wanted = searchParams.getAll('challenge_id').flatMap((x) => x.split(',')).map(Number);
      if (method === 'GET') return Response.json({ items: rows[kind].filter((r) => !wanted.length || wanted.includes(Number(r.challenge_id))) });
      const body = JSON.parse(String(init.body));
      writes.push(`${method} ${JSON.stringify(body)}`);
      if (method === 'PATCH') return Response.json(Object.assign(rows[kind].find((r) => r.id === Number(id)) ?? {}, body));
      const row = { id: rows[kind].length + 1, ...body };
      rows[kind].push(row);
      return Response.json(row);
    }));
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  const right = Object.fromEntries(KEY.map((answer, i) => [`q${i + 1}`, answer]));
  const finish = { course: 'kite-1-1', state: 'finished', explained: true, practised: true, link: 'เชื่อมกับเรื่องลมและคลื่น' };

  it('refuses another site, no session, an unknown course and an unproven finish, and writes nothing', async () => {
    expect((await state(finish, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await state({ ...finish, course: 'moon-1-1' })).status).toBe(400);
    expect((await state({ ...finish, practised: false })).status).toBe(400);
    expect((await quiz({ slug: 'kite-2-1', bank: 'x', answers: right })).status).toBeGreaterThanOrEqual(400);
    vi.stubEnv('SOLO_WEB_LOCAL_DEMO', 'false');
    expect((await state(finish)).status).toBe(401);
    expect(writes).toEqual([]);
  });
  it('keeps a state and a quiz result under their own providers', async () => {
    expect(await (await state({ course: 'kite-1-1', state: 'studying' })).json()).toMatchObject({ ok: true, state: 'studying' });
    expect((await loadProgress(process.env)).states).toEqual(states(['kite-1-1', 'studying']));
    expect((await state(finish)).status).toBe(200);
    const bank = parseUniversityQuiz('kite-1-1', '', BANK).bank;
    expect(await (await quiz({ slug: 'kite-1-1', bank, answers: right })).json()).toMatchObject({ passed: true, right: 8, saved: true });
    const now = await loadProgress(process.env);
    expect(now.states).toEqual(states(['kite-1-1', 'finished']));
    expect(now.practice.get('kite-1-1')).toMatchObject({ right: 8, total: 8 });
    expect(rows.challenges.map((c) => c.provider)).toEqual(['university', 'university-practice']);
    expect(rows['challenge-assignments'][0]).toMatchObject({ status: 'completed' });
    await state({ course: 'kite-1-1', state: 'studying' });
    expect(rows['challenge-assignments'][0]).toMatchObject({ status: 'in_progress', completed_at: null });
    expect(String(rows['challenge-assignments'][0].notes)).toContain(finish.link); // what the owner wrote stays
    await state({ course: 'kite-1-1', state: 'none' });
    expect(rows['challenge-assignments'][0]).toMatchObject({ status: 'assigned' });
  });
  it('a failed quiz sheet returns no answer from the key', async () => {
    const text = await (await quiz({ slug: 'kite-1-1', bank: parseUniversityQuiz('kite-1-1', '', BANK).bank, answers: { ...right, q1: 'B', q2: 'A' } })).text();
    expect(JSON.parse(text)).toMatchObject({ passed: false, wrong: ['q1', 'q2'], review: null });
    expect(text).not.toContain('เพราะ');
  });
  it('says so when the learning cell is down', async () => {
    cellDown = true;
    expect((await state({ course: 'kite-1-1', state: 'studying' })).status).toBe(502);
    expect((await loadProgress(process.env)).ok).toBe(false);
  });
});
