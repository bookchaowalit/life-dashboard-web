import { decodeJwt, exportPKCS8, generateKeyPair } from 'jose';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { backlog, loadTechnology, parseTechnology, type TechnologyView, totals } from '../lib/technology';
import { Technology } from '../modules/technology/view';

// Made-up works: this repository is public.
const pack = { demo: true, tests: true, case_study: false, architecture: null };
const work = (id: string, level: number, extra = {}) => ({
  id, name: `Work ${id}`, level, status: '', repository: 'example/repo', show: 'private' as const,
  problem: 'Problem.', solution: 'Solution.', limits: ['One limit.'], stack: ['Rust'], test_cases: 12, ci: 'success',
  last_commit: '2026-12-01', live: [], demo: null, case_study: null, sells: [], pack, pack_ready: 2, pack_known: 3,
  next: ['no live address'], ...extra,
});
const sub = (id: string, level: number, extra = {}) => ({ id, name: `Sub ${id}`, level, works: [], partial_works: [], skills: ['x'], gap: null, ...extra });
const view: TechnologyView = {
  schema_version: 'solo-empire.technology-portfolio-view.v1', measured_at: '2026-12-25', contribution: 'Who did what.',
  repositories_measured: 2, could_not_check: ['example/unread'],
  levels: ['ไม่มี', 'เอกสาร', 'แล็บ', 'ใช้ได้', 'ทดสอบแล้ว', 'ใช้จริง', 'มีลูกค้า'].map((name_th, level) => ({ level, name: '', name_th })),
  fields: [
    { id: 'a', name: 'Field A', name_th: 'สาขา ก', level: 5, proven: 1, works: 1, subdomains: [
      sub('a/one', 5, { works: ['w1'] }), sub('a/two', 0, { gap: { route: 'study', plan: 'Read first.' } })] },
    { id: 'b', name: 'Field B', name_th: 'สาขา ข', level: 0, proven: 0, works: 0, subdomains: [
      sub('b/two', 0, { gap: { route: 'build', plan: 'Another lab.' } }),
      sub('b/one', 0, { gap: { route: 'build', plan: 'Build a lab.', sells: ['INC-01'], task: 12 } })] },
  ],
  works: [work('w1', 5, { sells: ['INC-01'], demo: 'https://example.com/demo', production: { what: 'Open to everyone.' } }), work('w2', 2)],
};

const session = { sub: 'owner-1', tenant_id: 'owner' as const, exp: Math.floor(Date.now() / 1000) + 600 };
async function configured() {
  const pair = await generateKeyPair('RS256', { extractable: true });
  return {
    NODE_ENV: 'production', KNOWLEDGE_API_ORIGIN: 'https://knowledge.example.com', KNOWLEDGE_API_ALLOW_REMOTE: 'true',
    SOLO_WEB_PUBLIC_ORIGIN: 'https://owner.example.com', SOLO_WEB_OWNER_SUBJECTS: JSON.stringify(['owner-1']),
    SOLO_WEB_SERVICE_PRIVATE_KEY: await exportPKCS8(pair.privateKey),
  };
}

describe('technology numbers', () => {
  it('counts a field or subdomain only from a working project up', () => {
    expect(totals({ ...view, works: [...view.works, work('paid-service', 6)] }).running).toBe(1);
    expect(totals(view)).toEqual({ fields: 2, fieldsProven: 1, subdomains: 4, subdomainsProven: 1, works: 2, running: 1, demos: 1, caseStudies: 0, sellable: 1 });
  });
  it('puts the gaps that could earn first, then building before studying', () => {
    expect(backlog(view).map((s) => s.id)).toEqual(['b/one', 'b/two', 'a/two']);
  });
  it('refuses a document of another shape', () => {
    expect(() => parseTechnology('{"schema_version":"other"}')).toThrow();
    expect(parseTechnology(JSON.stringify(view)).works).toHaveLength(2);
    for (const broken of [{ levels: undefined }, { measured_at: 'soon' }, { works: [{ id: 'w1' }] }, { fields: [{ id: 'a' }] }, { levels: [null] },
      { works: [work('w1', 4, { problem: { th: 'x' } })] }, { works: [work('w1', 4, { production: { what: ['x'] } })] }, { contribution: {} }, { fields: [{ ...view.fields[0], level: {} }] },
      { works: [work('w1', 4, { test_cases: {} })] }, { works: [work('w1', 4, { ci: {} })] }, { repositories_measured: {} },
      { fields: [{ id: 'a', subdomains: [sub('a/x', 0, { gap: { route: 'build', plan: 'x', sells: 'INC-01' } })] }] }]) {
      expect(() => parseTechnology(JSON.stringify({ ...view, ...broken }))).toThrow('unexpected document');
    }
  });
});

describe('technology page', () => {
  const html = renderToStaticMarkup(<Technology view={view} />);
  it('shows coverage, gaps, works and what could not be read', () => {
    for (const text of ['สาขา ก', '1/2 ด้าน', 'Build a lab.', 'งาน #12', 'Work w1', 'Open to everyone.', 'หลักฐาน 2/3', 'example/unread', 'Who did what.']) expect(html).toContain(text);
  });
  it('keeps "not there" apart from "could not be checked"', () => {
    expect(html).toContain('<dt>ยังไม่มี</dt><dd>หน้าเล่าผลงาน</dd>');
    expect(html).toContain('<dt>ตรวจแยกไม่ได้</dt><dd>แผนผังระบบ</dd>');
  });
});

describe('loading from the private document store', () => {
  it('asks for one fixed document with a read-only grant', async () => {
    const fetcher = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => Response.json({ document: { content: JSON.stringify(view) } }));
    const result = await loadTechnology(session, await configured(), fetcher as typeof fetch);
    expect(result.ok && result.data.works).toHaveLength(2);
    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toBe('https://knowledge.example.com/api/v1/store/document?space=knowledge-base&path=registries%2Ftechnology-portfolio.json');
    const sent = new Headers(init?.headers).get('Authorization') ?? '';
    expect(decodeJwt(sent.split(' ')[1])).toMatchObject({ aud: 'knowledge-api', scope: 'knowledge:read', sub: 'owner-1' });
  });
  it.each([[403, 'unauthorized'], [404, 'not_found'], [500, 'upstream']])('turns %i into %s without the upstream text', async (status, code) => {
    const fetcher = vi.fn(async () => new Response('upstream detail', { status }));
    expect(await loadTechnology(session, await configured(), fetcher as typeof fetch)).toEqual({ ok: false, code, cell: 'Knowledge' });
  });
  it('lets the local demo read a loopback backend only', async () => {
    const demo = { ...session, sub: 'local-demo' };
    const fetcher = vi.fn(async () => Response.json({ document: { content: JSON.stringify(view) } }));
    expect((await loadTechnology(demo, { NODE_ENV: 'development' }, fetcher as typeof fetch)).ok).toBe(true);
    expect(await loadTechnology(demo, await configured(), fetcher as typeof fetch)).toMatchObject({ ok: false, code: 'not_configured' });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('is not available without a configured backend or a network', async () => {
    expect(await loadTechnology(session, { NODE_ENV: 'production' })).toMatchObject({ ok: false, code: 'not_configured' });
    const down = vi.fn(async () => { throw new TypeError('down'); });
    expect(await loadTechnology(session, await configured(), down as unknown as typeof fetch)).toMatchObject({ ok: false, code: 'unreachable' });
  });
});
