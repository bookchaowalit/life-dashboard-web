import { describe, expect, it } from 'vitest';

import type { CellConfig, FetchLike } from '../lib/cells/core';
import { CELLS } from '../lib/cells/core';
import { answersFromNotes, challengeKey, cleanAnswers, LearningClient, PROVIDER, savedFromNotes, scoreQuiz } from '../lib/cells/learning';
import { VISIBLE_MODULES } from '../lib/modules';
import { allChapters, CERTS, CONTENT, neighbors, OVERVIEW_SLUG, TRACKS } from '../modules/learn/catalog';
import { b32, totp } from '../modules/learn/chapters/00-auth-architecture/labs.js';
import { LABS } from '../modules/learn/labs';
import { answerKey, HTML, openChapter, optionCounts } from '../modules/learn/pages';
import { score } from '../modules/learn/progress';

type Step = { f: string; t: string; k: string; lb: string };
type Flow = { actors: Array<{ id: string }>; steps: Step[] };
type QuizItem = [string, string[], number, string];

describe('course catalog', () => {
  it('has unique slugs and numbers, known certs and number order', () => {
    const list = allChapters();
    expect(new Set(list.map((c) => c.slug)).size).toBe(list.length);
    expect(new Set(list.map((c) => c.no)).size).toBe(list.length);
    const certs = new Set(CERTS.map((c) => c.id));
    for (const c of list) for (const id of c.certs) expect(certs.has(id), `${c.slug} ${id}`).toBe(true);
    const nums = list.map((c) => Number.parseInt(c.no, 10));
    expect(nums).toEqual([...nums].sort((a, b) => a - b));
    expect(list[0].slug).toBe(OVERVIEW_SLUG);
    expect(neighbors(list[1].slug).prev?.slug).toBe(list[0].slug);
    expect(TRACKS.flatMap((t) => t.chapters).length).toBe(list.length);
  });

  it('gives every open chapter content and markup, and nothing else', () => {
    const open = allChapters().filter((c) => c.status === 'open').map((c) => c.slug).sort();
    expect(Object.keys(CONTENT).sort()).toEqual(open);
    expect(Object.keys(HTML).sort()).toEqual(open);
    for (const slug of Object.keys(LABS)) expect(open).toContain(slug);
    expect(openChapter('constructor')).toBeNull();
    expect(answerKey('toString')).toEqual([]);
  });

  it('points planned chapters at sections that exist in chapter 00', () => {
    for (const c of allChapters()) if (c.overview) expect(HTML[OVERVIEW_SLUG], c.slug).toContain(`id="${c.overview}"`);
  });

  it('links only to course pages that exist', () => {
    for (const [slug, html] of Object.entries(HTML)) {
      for (const [, target] of html.matchAll(/href="\/learn\/([^"#]+)/g)) expect(CONTENT[target], `${slug} → ${target}`).toBeTruthy();
      expect(html).not.toContain('href="/chapters/');
    }
  });

  for (const [slug, content] of Object.entries(CONTENT)) {
    it(`${slug}: every trace has a flow, every flow is used, steps point at actors`, () => {
      const ids = [...HTML[slug].matchAll(/data-flow="([^"]+)"/g)].map((m) => m[1]);
      const flows = content.flows as Record<string, Flow>;
      for (const id of ids) expect(flows[id], id).toBeTruthy();
      for (const id of Object.keys(flows)) expect(ids).toContain(id);
      for (const [id, flow] of Object.entries(flows)) {
        const actors = new Set(flow.actors.map((a) => a.id));
        flow.steps.forEach((s, i) => {
          expect(actors.has(s.f) && actors.has(s.t), `${id} step ${i + 1}`).toBe(true);
          expect(['wire', 'key', 'ok', 'bad']).toContain(s.k);
        });
      }
    });

    it(`${slug}: quiz answers point at real options`, () => {
      const quiz = content.quiz as QuizItem[];
      expect(quiz.length).toBeGreaterThanOrEqual(10);
      for (const [q, options, answer, why] of quiz) {
        expect(q && why).toBeTruthy();
        expect(answer >= 0 && answer < options.length, q).toBe(true);
      }
      expect(answerKey(slug)).toHaveLength(quiz.length);
      expect(optionCounts(slug)).toEqual(quiz.map((item) => item[1].length));
    });
  }
});

describe('TOTP lab', () => {
  const toBase32 = (bytes: Uint8Array) => {
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = '';
    let out = '';
    for (const b of bytes) bits += b.toString(2).padStart(8, '0');
    for (let i = 0; i < bits.length; i += 5) out += A[Number.parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
    return out;
  };

  it('decodes base32', () => {
    expect(new TextDecoder().decode(b32('MZXW6YTBOI======'))).toBe('foobar');
  });

  it('matches the RFC 6238 SHA-1 vectors (last 6 digits)', async () => {
    const seed = toBase32(new TextEncoder().encode('1234567890'.repeat(2)));
    for (const [t, want] of [[59, '287082'], [1111111109, '081804'], [1234567890, '005924'], [2000000000, '279037']] as const) {
      expect((await totp(seed, Math.floor(t / 30))).code).toBe(want);
    }
  });
});

describe('quiz scoring', () => {
  const key = [2, 0, 1];
  it('keeps only real answers and scores against the key', () => {
    const clean = cleanAnswers({ 0: 2, 1: 3, 2: 1, 7: 0, x: 1, 0.5: 1 }, key, [4, 3, 4]);
    expect(clean).toEqual({ 0: 2, 2: 1 });
    expect(scoreQuiz(clean, key)).toEqual({ done: 2, right: 2, total: 3, percent: 67 });
    expect(cleanAnswers(null, key, [4, 4, 4])).toEqual({});
    expect(score({ 0: 1, 1: 0, 9: 0 }, key)).toEqual({ done: 2, right: 1, total: 3 });
  });

  it('reads answers only from notes it wrote', () => {
    expect(answersFromNotes(JSON.stringify({ source: PROVIDER, answers: { 0: 1 } }))).toEqual({ 0: 1 });
    expect(answersFromNotes(JSON.stringify({ source: 'other', answers: { 0: 1 } }))).toEqual({});
    expect(answersFromNotes('plain note')).toEqual({});
    expect(answersFromNotes(null)).toEqual({});
    expect(savedFromNotes(JSON.stringify({ source: PROVIDER, answers: { 0: 1 }, saved_at: '2026-12-19T00:00:00Z' })).savedAt).toBe('2026-12-19T00:00:00Z');
  });
});

describe('learning cell writes', () => {
  const chapter = openChapter('12-machine-identity');
  const keyOf = answerKey('12-machine-identity');

  function fakeCell(state: { challenges: Record<string, unknown>[]; assignments: Record<string, unknown>[] }) {
    const calls: Array<{ method: string; path: string; body?: Record<string, unknown> }> = [];
    const fetch: FetchLike = async (input, init) => {
      const url = new URL(String(input));
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path: url.pathname + url.search, body });
      const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
      if (method === 'GET' && url.pathname === '/v1/challenges') return json({ items: state.challenges });
      if (method === 'GET' && url.pathname === '/v1/challenge-assignments') {
        const ids = url.searchParams.getAll('challenge_id').map(Number);
        return json({ items: state.assignments.filter((a) => ids.includes(Number(a.challenge_id))) });
      }
      if (method === 'POST' && url.pathname === '/v1/challenges') { const row = { id: 10, ...body }; state.challenges.push(row); return json(row, 201); }
      if (method === 'POST' && url.pathname === '/v1/challenge-assignments') { const row = { id: 20, ...body }; state.assignments.push(row); return json(row, 201); }
      if (method === 'PATCH') {
        const id = Number(url.pathname.split('/').pop());
        const row = state.assignments.find((a) => Number(a.id) === id);
        if (!row) return json({}, 404);
        Object.assign(row, body);
        return json(row);
      }
      return json({}, 404);
    };
    const config: CellConfig = { cell: CELLS.learning, baseUrl: 'https://learning.example', token: 'test-token', fetch };
    return { client: new LearningClient(config), calls };
  }

  it('creates the chapter challenge and today\'s assignment the first time', async () => {
    const state = { challenges: [] as Record<string, unknown>[], assignments: [] as Record<string, unknown>[] };
    const { client, calls } = fakeCell(state);
    expect(chapter).toBeTruthy();
    const all = Object.fromEntries(keyOf.map((a, i) => [String(i), a]));
    const result = await client.saveQuiz(chapter!, all, keyOf, new Date('2026-12-19T05:00:00Z'));
    expect(result).toMatchObject({ done: keyOf.length, right: keyOf.length, percent: 100, status: 'completed' });
    const created = calls.find((c) => c.method === 'POST' && c.path === '/v1/challenges');
    expect(created?.body).toMatchObject({ challenge_key: challengeKey('12-machine-identity'), provider: PROVIDER, challenge_type: 'quiz', url: '/learn/12-machine-identity' });
    const assignment = calls.find((c) => c.method === 'POST' && c.path === '/v1/challenge-assignments');
    expect(assignment?.body).toMatchObject({ challenge_id: 10, assignment_date: '2026-12-19', status: 'completed', score_percent: 100 });
    expect(answersFromNotes(assignment?.body?.notes)).toEqual(all);
  });

  it('updates today\'s assignment instead of adding another, and keeps other days', async () => {
    const state = {
      challenges: [{ id: 3, challenge_key: challengeKey('12-machine-identity'), provider: PROVIDER, challenge_type: 'quiz' }],
      assignments: [
        { id: 7, challenge_id: 3, assignment_date: '2026-12-18', status: 'in_progress' },
        { id: 8, challenge_id: 3, assignment_date: '2026-12-19', status: 'in_progress' },
      ],
    };
    const { client, calls } = fakeCell(state);
    const result = await client.saveQuiz(chapter!, { 0: keyOf[0] === 0 ? 1 : 0 }, keyOf, new Date('2026-12-19T05:00:00Z'));
    expect(result).toMatchObject({ done: 1, right: 0, status: 'in_progress' });
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    expect(calls.find((c) => c.method === 'PATCH')?.path).toBe('/v1/challenge-assignments/8');
    expect(answersFromNotes((state.assignments[1] as Record<string, unknown>).notes)).toEqual({ 0: keyOf[0] === 0 ? 1 : 0 });
    expect(state.assignments[1]).toMatchObject({ status: 'in_progress', completed_at: null });
    expect(state.assignments[0]).toEqual({ id: 7, challenge_id: 3, assignment_date: '2026-12-18', status: 'in_progress' });
  });

  it('reads the newest saved answers per chapter', async () => {
    const notes = (a: Record<string, number>) => JSON.stringify({ source: PROVIDER, answers: a });
    const state = {
      challenges: [{ id: 3, challenge_key: challengeKey('12-machine-identity'), provider: PROVIDER, challenge_type: 'quiz' }, { id: 4, challenge_key: 'other/x', provider: 'leetcode', challenge_type: 'quiz' }],
      assignments: [
        { id: 7, challenge_id: 3, assignment_date: '2026-12-18', notes: notes({ 0: 1 }) },
        { id: 9, challenge_id: 3, assignment_date: '2026-12-19', notes: notes({ 0: 1, 1: 2 }) },
      ],
    };
    const saved = await fakeCell(state).client.savedAnswers();
    expect([...saved.keys()]).toEqual(['12-machine-identity']);
    expect(saved.get('12-machine-identity')).toEqual({ 0: 1, 1: 2 });
  });
});

describe('learning cell writes: duplicates and completion time', () => {
  it('converges on the lowest challenge id and keeps the first completion time', async () => {
    const key = answerKey('12-machine-identity');
    const all = Object.fromEntries(key.map((a, i) => [String(i), a]));
    const notes = JSON.stringify({ source: PROVIDER, answers: all });
    const state = {
      challenges: [
        { id: 6, challenge_key: challengeKey('12-machine-identity'), provider: PROVIDER, challenge_type: 'quiz' },
        { id: 5, challenge_key: challengeKey('12-machine-identity'), provider: PROVIDER, challenge_type: 'quiz' },
      ],
      assignments: [{ id: 30, challenge_id: 5, assignment_date: '2026-12-19', status: 'completed', completed_at: '2026-12-19T01:00:00Z', notes }],
    };
    const calls: Array<{ method: string; path: string; body?: Record<string, unknown> }> = [];
    const fetch: FetchLike = async (input, init) => {
      const url = new URL(String(input));
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path: url.pathname, body });
      const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
      if (url.pathname === '/v1/challenges') return json({ items: state.challenges });
      if (url.pathname === '/v1/challenge-assignments') {
        const ids = url.searchParams.getAll('challenge_id').map(Number);
        return json({ items: state.assignments.filter((a) => ids.includes(a.challenge_id)) });
      }
      return json({ id: 30, ...body });
    };
    const client = new LearningClient({ cell: CELLS.learning, baseUrl: 'https://learning.example', token: 'test-token', fetch });
    await client.saveQuiz(openChapter('12-machine-identity')!, all, key, new Date('2026-12-19T09:00:00Z'));
    const patch = calls.find((c) => c.method === 'PATCH');
    expect(patch?.path).toBe('/v1/challenge-assignments/30');
    expect(patch?.body).not.toHaveProperty('completed_at');
    expect((await client.saved()).get('12-machine-identity')?.answers).toEqual(all);
  });
});

describe('accessibility of course markup', () => {
  it('names every select and keeps inline text at 12px or more', () => {
    for (const [slug, html] of Object.entries(HTML)) {
      for (const [tag] of html.matchAll(/<select[^>]*>/g)) expect(tag, slug).toMatch(/aria-label=|id="[^"]+"[^>]*aria-labelledby=/);
      for (const [, px] of html.matchAll(/font-size:(\d+(?:\.\d+)?)px/g)) expect(Number(px), slug).toBeGreaterThanOrEqual(12);
    }
  });
});

describe('navigation', () => {
  it('shows the course in the main menu', () => {
    expect(VISIBLE_MODULES.find((m) => m.id === 'learn')?.href).toBe('/learn');
  });
});
