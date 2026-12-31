import { exportPKCS8, generateKeyPair } from 'jose';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import {
  amount, changeText, DOCUMENTS, type Economy, isStale, type Latest, loadEconomy, parseScores, parseSnapshot, periodText, pick, type Scores, type Snapshot, VIEWS,
} from '../lib/economy';
import { columnOf, foldSmall, line, network, sankey, ticks, tone, treemap } from '../lib/economy-charts';
import { EconomyPage } from '../modules/economy/view';
import { opportunities, snapshot as sample } from '../scripts/economy-sample.mjs';

// Made-up figures: this repository is public.
const snapshot = sample as unknown as Snapshot;
const economy: Economy = { snapshot, scores: opportunities as unknown as Scores };
const show = (params: Record<string, string>, data = economy) => renderToStaticMarkup(<EconomyPage economy={data} at={pick(params, data)} />);

describe('economy documents', () => {
  it('reads the documents and refuses another shape', () => {
    expect(parseSnapshot(JSON.stringify(sample)).series.length).toBe(sample.series.length);
    expect(parseScores(JSON.stringify(opportunities)).divisions).toHaveLength(3);
    const first = snapshot.series[0];
    for (const broken of [{ schema: 'other' }, { generated_at: 'soon' }, { series: [{ ...first, points: [] }] }, { series: [{ ...first, level: 'moon' }] },
      { flows: [{ ...snapshot.flows[0], links: [{ source: 'a', target: 'b', value: -1 }] }] }, { sources: [{ ...snapshot.sources[0], home: 'javascript:alert(1)' }] },
      { cases: [{ ...snapshot.cases[0], hypotheses: [{ ...snapshot.cases[0].hypotheses[0], verdict: 'proven' }] }] }]) {
      expect(() => parseSnapshot(JSON.stringify({ ...sample, ...broken }))).toThrow('unexpected document');
    }
    expect(() => parseScores(JSON.stringify({ ...opportunities, divisions: [{ id: 'x' }] }))).toThrow('unexpected document');
  });
  it('falls back to the first choice for an unknown address', () => {
    expect(pick({ v: 'nope', flow: '<script>', s: ['a', 'b'] }, economy)).toMatchObject({ view: 'overview', flow: 'who-buys', series: '', case: 'platform' });
  });
  it('says when the figures were not checked for three days', () => {
    const now = Date.parse(snapshot.generated_at);
    expect(isStale(economy, now + 2 * 86_400_000)).toBe(false);
    expect(isStale(economy, now + 4 * 86_400_000)).toBe(true);
    const checked = { snapshot, scores: { ...economy.scores as Scores, checked_at: new Date(now + 3 * 86_400_000).toISOString() } };
    expect(isStale(checked, now + 4 * 86_400_000)).toBe(false);
  });
  it('writes periods, amounts and changes in plain Thai', () => {
    expect([periodText('2026-Q3'), periodText('2026-11'), periodText('2026-12-08'), periodText('2025')]).toEqual(['ไตรมาส 3/2026', 'พ.ย. 2026', '8 ธ.ค. 2026', '2025']);
    expect([amount(1234.5), amount(12.34), amount(-1.234)]).toEqual(['1,235', '12.3', '-1.23']);
    const latest: Latest = { ...snapshot.series[0].latest, change: -8 };
    expect(changeText(latest)).toBe('−8% จากปีก่อน');
    expect(changeText({ ...latest, break: true })).toContain('ไม่ได้');
  });
});

describe('economy charts', () => {
  const links = snapshot.flows[0].links;
  it('keeps the money of every node in the diagram', () => {
    const plot = sankey(links);
    expect(plot.columns).toBe(3);
    expect([columnOf('ขาย หุ้น', links), columnOf('ต่างชาติ', links), columnOf('ซื้อ หุ้น', links)]).toEqual([0, 1, 2]);
    expect(plot.nodes.find((n) => n.name === 'ซื้อ หุ้น')?.value).toBe(140);
    for (const n of plot.nodes) { expect(n.y).toBeGreaterThanOrEqual(-0.01); expect(n.y + n.height).toBeLessThanOrEqual(plot.height + 2); }
  });
  it('folds small holders without losing money', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ source: `ประเทศ ${i}`, target: 'ซื้อ หุ้น', value: i + 1 }));
    const folded = foldSmall(many, 5);
    expect(folded).toHaveLength(6);
    expect(folded.reduce((s, l) => s + l.value, 0)).toBe(210);
    expect(many[0].value).toBe(1);
  });
  it('gives every treemap tile its share of the area', () => {
    const tiles = treemap([{ id: 'a', value: 6 }, { id: 'b', value: 3 }, { id: 'c', value: 1 }, { id: 'none', value: 0 }], 100, 50);
    expect(tiles.map((t) => [t.id, Math.round(t.width * t.height)])).toEqual([['a', 3000], ['b', 1500], ['c', 500]]);
  });
  it('measures money from zero and a level from its own range', () => {
    expect(ticks(0, 100)).toEqual([0, 25, 50, 75, 100]);
    expect(line([['2025', 90], ['2026', 100]], 10, 10, true).axis[0].value).toBe(0);
    expect(line([['2025', 90], ['2026', 100]], 10, 10, false).axis[0].value).toBeGreaterThan(80);
    expect(line([['2026', 5]], 10, 10, false).dots[0].x).toBe(5);
  });
  it('draws one node for a figure that two causes use', () => {
    const graph = network(snapshot.cases[0]);
    expect(graph.signals.filter((s) => s.series === 'company-c')).toHaveLength(1);
    expect(graph.edges.filter((e) => e.series === 'company-c')).toHaveLength(2);
  });
  it('has a neutral step in the middle and none for no figure', () => {
    expect([tone(-9, 1, 8), tone(-2, 1, 8), tone(0.5, 1, 8), tone(3, 1, 8), tone(12, 1, 8), tone(null, 1, 8)]).toEqual(['down2', 'down1', 'same', 'up1', 'up2', 'none']);
  });
});

describe('broken documents', () => {
  const first = (change: object) => JSON.stringify({ ...sample, cases: [{ ...sample.cases[0], ...change }, ...sample.cases.slice(1)] });
  it.each([
    ['no modules', JSON.stringify({ ...sample, modules: null })],
    ['an empty refusal', JSON.stringify({ ...sample, refused: [null] })],
    ['parts without rows', first({ parts: { total: 1 } })],
    ['a ceiling without receivers', first({ hypotheses: [{ ...sample.cases[0].hypotheses[0], ceiling: { share: 1 } }] })],
  ])('refuses %s instead of breaking the page', (_, text) => {
    expect(() => parseSnapshot(text)).toThrow('unexpected document');
  });
});

describe('economy page', () => {
  it('opens every view, with the source and a warning about advice', () => {
    for (const v of Object.keys(VIEWS)) expect(show({ v })).toContain('ไม่ใช่คำแนะนำการลงทุน');
    expect(show({ v: 'flows' })).toContain('ที่มา สำนักสถิติตัวอย่าง');
  });
  it('keeps fact, estimate, hypothesis and unknown apart', () => {
    const html = show({ v: 'causes', case: 'platform' });
    for (const text of ['ข้อเท็จจริง', 'สมมติฐาน', 'ค่าประมาณ', 'บอกไม่ได้', 'ส่วนที่ยังระบุไม่ได้', 'ไม่มีใครนับการจ้างนอกเว็บ', 'อธิบายได้มากที่สุด 42%']) expect(html).toContain(text);
    expect(show({ v: 'causes', case: 'small' })).toContain('จึงไม่ตัดสินสาเหตุ');
  });
  it('drills down to one figure and marks an old one', () => {
    const html = show({ v: 'figures', s: 'gold-fund' });
    expect(html).toContain('เก่ากว่ารอบปกติ');
    expect(html).toContain('ดูเป็นตาราง (12 งวด)');
    expect(show({ v: 'figures', level: 'platform' })).toContain('รายได้แพลตฟอร์มตัวอย่าง B');
  });
  it('shows a business with its ten measures, and says when there are no scores', () => {
    const html = show({ v: 'business', d: 'one' });
    for (const text of ['ธุรกิจตัวอย่างหนึ่ง', 'ลมหนุน', 'เราประเมินเอง', 'INC-00', 'ตัวเลขตลาดเป็นของประเทศตัวอย่าง', 'คิดเมื่อ', '40%', 'ของช่องทางเอง 1 ตัวเลข']) expect(html).toContain(text);
    expect(show({ v: 'business' }, { snapshot, scores: null })).toContain('ยังไม่มีคะแนน');
  });
  it('shows what came of the figures: the question, the answer, the task and its document', () => {
    for (const text of ['คุณเลือก: คำตอบตัวอย่าง', 'งาน #7', 'จากคำตอบของคุณ · สร้างเมื่อ', 'work/results/t7.md']) expect(show({ v: 'business', d: 'three' })).toContain(text);
    const open = show({ v: 'business', d: 'two' });
    for (const text of ['href="/decisions"', 'งานถัดไปรอคิว']) expect(open).toContain(text);
    expect(show({ v: 'business', d: 'one' })).toContain('ยังไม่มีคำถามหรืองาน');
    const { loop, ...before } = opportunities;
    expect(Object.keys(loop)).toHaveLength(2);
    expect(parseScores(JSON.stringify(before)).loop).toBeUndefined();
    const task = { number: 8, day: '', why: 'wind', doc: '' };
    const scores = parseScores(JSON.stringify({ ...before, loop: { one: { task } } }));
    expect(show({ v: 'business', d: 'one' }, { snapshot, scores })).toContain('เพราะทิศทางตลาดเปลี่ยน');
    expect(show({ v: 'business', d: 'one' }, { snapshot, scores })).toContain('ยังไม่มีเอกสาร');
    const later = { ...scores, loop: { one: { question: { day: '2026-12-31', effect: '', choice: '' }, task: { ...task, why: 'answer' as const, day: '2026-09-01' } } } };
    expect(show({ v: 'business', d: 'one' }, { snapshot, scores: later })).toContain('จากคำตอบครั้งก่อน');
    for (const bad of [{ number: 'x' }, { why: 'other' }, { day: 'soon' }]) {
      expect(() => parseScores(JSON.stringify({ ...before, loop: { one: { task: { ...task, ...bad } } } }))).toThrow('unexpected document');
    }
  });
});

describe('loading from the private document store', () => {
  const session = { sub: 'owner-1', tenant_id: 'owner' as const, exp: Math.floor(Date.now() / 1000) + 600 };
  const configured = async () => ({
    NODE_ENV: 'production', KNOWLEDGE_API_ORIGIN: 'https://knowledge.example.com', KNOWLEDGE_API_ALLOW_REMOTE: 'true',
    SOLO_WEB_PUBLIC_ORIGIN: 'https://owner.example.com', SOLO_WEB_OWNER_SUBJECTS: JSON.stringify(['owner-1']),
    SOLO_WEB_SERVICE_PRIVATE_KEY: await exportPKCS8((await generateKeyPair('RS256', { extractable: true })).privateKey),
  });
  const answers = (bodies: Record<string, unknown>) => vi.fn(async (input: string | URL | Request) => {
    const body = bodies[new URL(String(input)).searchParams.get('path') ?? ''];
    return body ? Response.json({ document: { content: JSON.stringify(body) } }) : Response.json({}, { status: 404 });
  });
  it('reads two fixed documents', async () => {
    const fetcher = answers({ [DOCUMENTS.snapshot]: sample, [DOCUMENTS.opportunities]: opportunities });
    const result = await loadEconomy(session, await configured(), fetcher as typeof fetch);
    expect(result.ok && result.data.scores?.divisions.length).toBe(3);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('still shows the market when the scores are missing, and nothing without the figures', async () => {
    const part = await loadEconomy(session, await configured(), answers({ [DOCUMENTS.snapshot]: sample }) as typeof fetch);
    expect(part.ok && part.data.scores).toBe(null);
    expect(await loadEconomy(session, await configured(), answers({}) as typeof fetch)).toMatchObject({ ok: false, code: 'not_found' });
    expect(await loadEconomy(session, {}, answers({}) as typeof fetch)).toMatchObject({ ok: false, code: 'not_configured' });
  });
});
