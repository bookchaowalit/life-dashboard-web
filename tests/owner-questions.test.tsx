import { NextRequest } from 'next/server';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => undefined, push: () => undefined }) }));

import { POST } from '../app/api/owner/decisions/answer/route';
import { isShown, isWaiting, readAnswer, readComparison } from '../lib/owner-questions';
import { QuestionQueue, QuestionView } from '../modules/decisions/question';

const HOST = '127.0.0.1:3600';
const option = (id: string, title: string) => ({ id, title, summary: `สรุป ${title}`, pros: ['ถูก'], cons: ['ช้า'], cells: { ราคา: `${title} บาท` }, effect: 'go' });
const comparison = {
  kind: 'owner-comparison', v: 1, question: 'ใช้ที่เก็บรูปแบบไหน', why: 'มีค่าใช้จ่าย', criteria: ['ราคา'], options: [option('a', 'แบบเดิม'), option('b', 'แบบใหม่')],
  recommended: 'b', recommend_reason: 'เร็วกว่า', sources: [{ title: 'Docs', url: 'https://example.com/a' }, { title: 'x', url: 'javascript:alert(1)' }],
  asked_by: 'AI', link: '', researched_at: '2026-12-24', content_hash: 'h1',
};
const record = (more: Record<string, unknown> = {}) => ({
  id: 5, version: 3, title: comparison.question, status: 'proposed', approval_status: 'pending', action_status: 'pending_approval',
  source_type: 'owner-question', source_ref: 'task:12', evidence_refs: [comparison], ...more,
});
const post = (body: unknown, headers: Record<string, string> = {}) => POST(new NextRequest(`http://${HOST}/api/owner/decisions/answer`, {
  method: 'POST', body: JSON.stringify(body), headers: { host: HOST, origin: `http://${HOST}`, 'content-type': 'application/json', ...headers },
}));

let calls: Array<{ url: string; init: RequestInit }>;
let stored: Record<string, unknown>;
let patchStatus: number;
beforeEach(() => {
  calls = []; stored = record(); patchStatus = 200;
  vi.stubEnv('PORT', '');
  vi.stubEnv('SOLO_WEB_LOCAL_DEMO', 'true');
  vi.stubEnv('EMPIRE_DECISIONS_API', 'https://decisions.example');
  vi.stubEnv('EMPIRE_CELL_TOKEN', 'tok');
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return init.method === 'GET' ? Response.json(stored) : Response.json({}, { status: patchStatus });
  }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const patched = () => calls.filter((c) => c.init.method === 'PATCH').map((c) => JSON.parse(String(c.init.body)));

describe('answering', () => {
  it('records the choice as an approval of the version the owner saw, with nothing else changed', async () => {
    expect((await post({ id: 5, version: 3, choice: 'b', note: ' เอาเลย ' })).status).toBe(200);
    const [body] = patched();
    expect(Object.keys(body).sort()).toEqual(['action_status', 'approval_status', 'decided_at', 'event', 'expected_version', 'status']);
    expect(body).toMatchObject({ approval_status: 'approved', action_status: 'queued', expected_version: 3,
      event: { event_type: 'approved', reason: 'เอาเลย', metadata: { choice: 'b', content_hash: 'h1' } } });
  });

  it('sends "none of these" back as a rejection, only with a reason', async () => {
    expect((await post({ id: 5, version: 3, choice: 'none' })).status).toBe(400);
    expect((await post({ id: 5, version: 3, choice: 'none', note: 'แพงไป' })).status).toBe(200);
    expect(patched()).toMatchObject([{ approval_status: 'rejected', event: { event_type: 'rejected', reason: 'แพงไป' } }]);
  });

  it.each([
    ['a changed question', { version: 4 }, 409], ['an answered question', { approval_status: 'approved' }, 409],
    ['a sensitive question', { privacy_class: 'sensitive' }, 404], ['a withdrawn question', { status: 'superseded' }, 409], ['another kind of decision', { source_type: 'manual' }, 404],
    ['an option that is not there', { evidence_refs: [{ ...comparison, options: [option('a', 'x'), option('c', 'y')] }] }, 400],
  ])('refuses %s without writing', async (_name, change, status) => {
    stored = record(change);
    expect((await post({ id: 5, version: 3, choice: 'b' })).status).toBe(status);
    expect(patched()).toEqual([]);
  });

  it('refuses other sites and visitors without a session, and says when the token may not answer', async () => {
    expect((await post({ id: 5, version: 3, choice: 'b' }, { origin: 'https://evil.example' })).status).toBe(403);
    vi.stubEnv('SOLO_WEB_LOCAL_DEMO', 'false');
    expect((await post({ id: 5, version: 3, choice: 'b' })).status).toBe(401);
    expect(calls).toEqual([]);
    vi.stubEnv('SOLO_WEB_LOCAL_DEMO', 'true');
    patchStatus = 403;
    const refused = await post({ id: 5, version: 3, choice: 'b' });
    expect(refused.status).toBe(502);
    expect(JSON.stringify(await refused.json())).toContain('ยังไม่มีสิทธิ์');
  });

  it('checks every field of the request', () => {
    for (const bad of [{}, { id: '5', version: 3, choice: 'a' }, { id: 5, version: 0, choice: 'a' }, { id: 5, version: 3, choice: 'zz' },
      { id: 5, version: 3, choice: 'a', note: 'x'.repeat(501) }, { id: 5, version: 3, choice: 'a', note: 1 }]) expect(readAnswer(bad)).toBeNull();
  });
});

describe('showing', () => {
  it('drops unusable comparisons and links that are not web addresses', () => {
    expect(readComparison(record() as never)?.sources).toEqual([{ title: 'Docs', url: 'https://example.com/a' }]);
    expect(isWaiting(record({ evidence_refs: [] }) as never)).toBe(false);
    expect(isWaiting(record({ evidence_refs: [{ ...comparison, options: [option('a', 'x')] }] }) as never)).toBe(false);
  });

  it('lists what waits, with the recommendation, and what became of the last answers', () => {
    const html = renderToStaticMarkup(<QuestionQueue items={[record(), record({ id: 6, approval_status: 'approved', status: 'approved', action_status: 'executed' })] as never} />);
    expect(html).toContain('href="/decisions/5"');
    expect(html).toContain('AI แนะนำ: แบบใหม่');
    expect(html).toContain('ส่งกลับไปที่งานแล้ว');
  });

  it('compares the options side by side and cannot send before one is picked', () => {
    const html = renderToStaticMarkup(<QuestionView data={{ decision: record() as never, events: [] }} next="/decisions" />);
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html).toContain('แบบเดิม บาท');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>เลือกหนึ่งข้อก่อน/);
    expect(html).not.toContain('javascript:');
  });

  it('says what each option does to the task in fixed words, and drops one with an unknown effect', () => {
    const options = [option('a', 'x'), { ...option('b', 'ทำต่อ'), effect: 'cancel' }, { ...option('c', 'y'), effect: 'other' }];
    const decision = record({ evidence_refs: [{ ...comparison, options }] });
    const html = renderToStaticMarkup(<QuestionView data={{ decision: decision as never, events: [] }} next="/decisions" />);
    expect(html).toContain('งานจะเดินต่อ');
    expect(html).toContain('งานจะถูกยกเลิก');
    expect(readComparison(decision as never)?.options).toHaveLength(2);
  });

  it('shows what the answer covers, and only speaks of a task when there is one', () => {
    const evidence_refs = [{ ...comparison, scope: 'repo:a/b รายละเอียดเต็ม', options: [option('a', 'x'), { ...option('b', 'y'), effect: 'cancel' }] }];
    const view = (more: object) => renderToStaticMarkup(<QuestionView data={{ decision: record({ evidence_refs, ...more }) as never, events: [] }} next="/decisions" />);
    expect(view({})).toContain('repo:a/b รายละเอียดเต็ม');
    expect(view({ source_ref: 'ask:0123456789abcdef' })).toContain('บอก AI ว่าไม่ต้องทำ');
    expect(view({ source_ref: 'ask:0123456789abcdef' })).not.toContain('งานจะถูกยกเลิก');
  });

  it('says that an answer without a task went to the AI that asked', () => {
    const done = record({ source_ref: 'ask:0123456789abcdef', status: 'approved', approval_status: 'approved', action_status: 'executed' });
    expect(renderToStaticMarkup(<QuestionQueue items={[done] as never} />)).toContain('ส่งคำตอบให้ AI ที่ถามแล้ว');
  });

  it('leaves a question it cannot compare to the plain list', () => {
    expect(isShown(record() as never)).toBe(true);
    expect(isShown(record({ evidence_refs: [] }) as never)).toBe(false);
    expect(isShown(record({ status: 'deferred' }) as never)).toBe(false);
    expect(isShown(record({ privacy_class: 'sensitive' }) as never)).toBe(false);
  });

  it('lists the latest answers first', () => {
    const done = [1, 2, 3, 4, 5, 6].map((id) => record({ id, title: `เรื่อง ${id}`, approval_status: 'approved', status: 'approved', action_status: 'executed', decided_at: `2026-12-${30 - id}` }));
    const html = renderToStaticMarkup(<QuestionQueue items={done.reverse() as never} />);
    expect(html.indexOf('เรื่อง 1')).toBeLessThan(html.indexOf('เรื่อง 2'));
    expect(html).not.toContain('เรื่อง 6');
  });

  it('shows an answered question without the buttons', () => {
    const events = [{ id: 1, event_type: 'approved', reason: 'ดี', metadata: { choice: 'b' } }];
    const html = renderToStaticMarkup(<QuestionView data={{ decision: record({ approval_status: 'approved', status: 'approved', action_status: 'executed' }) as never, events: events as never }} next="/decisions" />);
    expect(html).toContain('คุณเลือก: แบบใหม่');
    expect(html).not.toContain('type="radio"');
  });
});
