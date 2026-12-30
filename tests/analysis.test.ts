import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST as owner } from '../app/api/owner/analysis/route';
import { POST as share } from '../app/api/share/route';
import { DIAGRAMS, diagramFor, DOCUMENTS, kindGroups, kindOf, KINDS, operations, recordId, REQUIREMENT_KINDS } from '../lib/analysis/kinds';
import { OPS, slugFrom, taskFor } from '../lib/analysis/ops';
import { loadAnalysisHandover, loadAnalysisWorkspace } from '../lib/cells/analysis';

const HOST = '127.0.0.1:3600';
const CELL_TOKEN = 'made-up-cell-token';
const LINK = 'a'.repeat(43);
let calls: Array<{ method: string; url: string; body: any }>;
let respond: (method: string, url: string) => Response;

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(`http://${HOST}${path}`, {
    method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { host: HOST, origin: `http://${HOST}`, 'content-type': 'application/json', ...headers },
  });
}
const act = (body: unknown, headers?: Record<string, string>) => owner(post('/api/owner/analysis', body, headers));
let visitor = 0;
const visit = (body: unknown, headers: Record<string, string> = {}) => { visitor += 1; return share(post('/api/share', body, { 'x-forwarded-for': `10.0.0.${visitor}`, ...headers })); };

const project = {
  id: 1, version: 1, name: 'ร้านตัวอย่าง', slug: 'sample-shop', kind: 'internal', client_name: null, summary: null, status: 'active', stage: 'requirements',
  goal_id: null, project_ref: null, repo: 'owner/sample', live_url: null, updated_at: '2026-12-31T00:00:00Z',
};
const item = {
  id: 7, version: 3, project_id: 1, key: 'REQ-001', kind: 'requirement', title: 'จองคิวได้', format: 'markdown', body: 'ลูกค้าจองคิวเอง', acceptance: 'จองแล้วเห็นเลขคิว',
  priority: 'must', status: 'approved', source: null, origin: 'human', client_visible: true, change_note: null, data: null, content_version: 2, approved_version: 2, updated_at: '',
};

beforeEach(() => {
  calls = [];
  respond = () => Response.json({ id: 7, key: 'REQ-001' });
  vi.stubEnv('PORT', '');
  vi.stubEnv('SOLO_WEB_LOCAL_DEMO', 'true');
  vi.stubEnv('EMPIRE_ANALYSIS_API', 'https://analysis.example');
  vi.stubEnv('EMPIRE_TASKS_API', 'https://tasks.example');
  vi.stubEnv('EMPIRE_CELL_TOKEN', CELL_TOKEN);
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ method: String(init.method), url: String(url), body: init.body ? JSON.parse(String(init.body)) : undefined });
    return respond(String(init.method), String(url));
  }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('kinds', () => {
  it('puts every kind in one group of one side, with a starter that fits its format', () => {
    const listed = [...kindGroups('ba'), ...kindGroups('sa')].flatMap((g) => g.kinds.map((k) => k.id));
    expect(listed.toSorted()).toEqual(KINDS.map((k) => k.id).toSorted());
    expect(new Set(listed).size).toBe(listed.length);
    for (const id of REQUIREMENT_KINDS) expect(kindOf(id)?.workspace).toBe('ba');
    for (const kind of KINDS.filter((k) => k.format === 'mermaid')) expect(DIAGRAMS).toContain(diagramFor(kind.id));
    expect(DOCUMENTS.map((d) => d.id)).toEqual(expect.arrayContaining(['brd', 'prd', 'srs', 'frd', 'sad', 'lld', 'api', 'data', 'ux', 'rtm', 'uat']));
  });

  it('starts from diagrams that Mermaid can read', async () => {
    const { default: mermaid } = await import('mermaid');
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' });
    for (const diagram of DIAGRAMS) expect(await mermaid.parse(diagram.source, { suppressErrors: true }), diagram.id).toBeTruthy();
  }, 60_000);

  it('lists the operations of an OpenAPI text, and record numbers only', () => {
    expect(operations(kindOf('openapi')?.body ?? kindOf('api-contract')?.body ?? 'paths:\n  /a:\n    get:\n      summary: x\n').length).toBeGreaterThan(0);
    expect(operations('ไม่ใช่สัญญา')).toEqual([]);
    expect([recordId('12'), recordId('0'), recordId('1e3'), recordId('../1')]).toEqual([12, null, null, null]);
  });
});

describe('POST /api/owner/analysis', () => {
  it('refuses strangers and unknown operations before any call', async () => {
    expect((await act({ op: 'project.create', name: 'x' }, { origin: 'https://evil.example' })).status).toBe(403);
    vi.stubEnv('SOLO_WEB_LOCAL_DEMO', 'false');
    expect((await act({ op: 'project.create', name: 'x' })).status).toBe(401);
    vi.stubEnv('SOLO_WEB_LOCAL_DEMO', 'true');
    for (const op of ['nope', 'constructor', '__proto__', 7]) expect((await act({ op })).status).toBe(400);
    expect(calls).toEqual([]);
  });

  it('sends only the fields an operation names, and never an approval by the back door', async () => {
    await act({ op: 'artifact.update', id: 7, version: 3, title: 'ใหม่', status: 'approved', origin: 'client', approved_version: 9 });
    expect(calls[0]).toEqual({ method: 'PATCH', url: 'https://analysis.example/v1/artifacts/7', body: { title: 'ใหม่', expected_version: 3 } });
    expect((await act({ op: 'artifact.status', id: 7, version: 3, status: 'approved' })).status).toBe(400);
    expect(calls).toHaveLength(1);
    expect((await act({ op: 'artifact.update', id: '7/../8', version: 3, title: 'x' })).status).toBe(400);
  });

  it('takes a long artifact, but not an endless one', async () => {
    const made = { op: 'artifact.create', project_id: 1, kind: 'requirement', title: 'ยาว', body: 'ก'.repeat(90_000) };
    expect((await act(made)).status).toBe(200);
    expect((await act({ ...made, body: 'ก'.repeat(260_000) })).status).toBe(413);
  });

  it('says why in words for known answers, and hides any other text of the cell', async () => {
    respond = () => Response.json({ detail: { error: 'acceptance_missing' } }, { status: 422 });
    const known = await act({ op: 'artifact.review', id: 7, content_version: 2, decision: 'approved' });
    expect(known.status).toBe(400);
    expect((await known.json()).error.message).toContain('เกณฑ์รับงาน');
    respond = () => Response.json({ detail: { error: 'secret internals', url: 'postgres://db' } }, { status: 422 });
    expect(JSON.stringify(await (await act({ op: 'artifact.review', id: 7, content_version: 2, decision: 'approved' })).json())).not.toMatch(/internals|postgres/);
  });

  it('makes one task from an approved requirement and keeps its number as proof', async () => {
    respond = (method, url) => {
      if (url.includes('/v1/evidence') && method === 'GET') return Response.json({ items: [] });
      if (url.endsWith('/v1/artifacts/7')) return Response.json(item);
      if (url.endsWith('/v1/projects/1')) return Response.json(project);
      return Response.json(url.includes('tasks.example') ? { outcome: 'created', task: { number: 1500 } } : {});
    };
    expect(await (await act({ op: 'artifact.task', id: 7, agent: true })).json()).toMatchObject({ ok: true, number: 1500 });
    const task = calls.find((c) => c.url.startsWith('https://tasks.example'));
    expect(task).toMatchObject({ method: 'PUT', url: 'https://tasks.example/v1/tasks/external/analysis/sample-shop%2FREQ-001', body: { tags: ['analysis', 'agent:claude', 'repo:owner/sample'], priority: 1 } });
    expect(task?.body.description).toContain('Acceptance:\nจองแล้วเห็นเลขคิว');
    expect(calls.at(-1)).toMatchObject({ method: 'POST', url: 'https://analysis.example/v1/evidence', body: { kind: 'task', ref: '1500', state: 'planned' } });
  });

  it('lets no agent build what is not approved', async () => {
    respond = (_method, url) => Response.json(url.includes('/evidence') ? { items: [] } : url.includes('/projects/') ? project : { ...item, status: 'draft' });
    expect((await act({ op: 'artifact.task', id: 7, agent: true })).status).toBe(400);
    expect(calls.some((c) => c.url.startsWith('https://tasks.example'))).toBe(false);
    expect(taskFor(project, item, false).tags).toEqual(['analysis']);
    expect(taskFor(project, item, false).description).toContain(`Traces: ${item.key}`);
  });

  it('gives a Thai name an address of its own', () => {
    expect(slugFrom('Sample Shop 2')).toBe('sample-shop-2');
    expect(slugFrom('ร้านตัวอย่าง')).toMatch(/^p-[0-9a-f]{8}$/);
    expect(Object.keys(OPS).filter((op) => op.startsWith('share')).toSorted()).toEqual(['share.create', 'share.revoke']);
  });
});

describe('POST /api/share', () => {
  it('needs a whole token, from our own page, and gives nothing away', async () => {
    expect((await visit({ op: 'open', token: LINK }, { origin: 'https://evil.example' })).status).toBe(403);
    for (const token of ['', 'short', `${LINK}/`, 5]) expect((await visit({ op: 'open', token })).status).toBe(404);
    expect(calls).toEqual([]);
    respond = () => Response.json({ detail: 'relation shares of workspace owner' }, { status: 500 });
    const failed = await visit({ op: 'open', token: LINK });
    expect(failed.status).toBe(503);
    expect(await failed.text()).not.toMatch(/workspace|analysis|relation/);
    respond = () => Response.json({}, { status: 404 });
    expect((await visit({ op: 'open', token: LINK })).status).toBe(404);
  });

  it('works without an owner session and only for its three operations', async () => {
    vi.stubEnv('SOLO_WEB_LOCAL_DEMO', 'false');
    respond = () => Response.json({ project: { name: 'ร้านตัวอย่าง' }, items: [] });
    expect((await visit({ op: 'open', token: LINK })).status).toBe(200);
    expect((await visit({ op: 'share.create', token: LINK })).status).toBe(400);
    await visit({ op: 'decide', token: LINK, artifact_id: 7, content_version: 2, decision: 'approved', name: 'ลูกค้า', reviewer_kind: 'human' });
    expect(calls.at(-1)?.body).toEqual({ token: LINK, artifact_id: 7, content_version: 2, decision: 'approved', name: 'ลูกค้า', note: null });
  });

  it('slows down one address that keeps asking', async () => {
    respond = () => Response.json({});
    const ask = () => share(post('/api/share', { op: 'open', token: LINK }, { 'x-forwarded-for': '10.9.9.9' }));
    const answers = await Promise.all(Array.from({ length: 41 }, ask));
    expect(answers.filter((a) => a.status === 429)).toHaveLength(1);
  });
});

describe('reads', () => {
  const env = { EMPIRE_ANALYSIS_API: 'https://analysis.example', EMPIRE_CELL_TOKEN: CELL_TOKEN };

  it('answers null for a project that is not there, and an error for a cell that is down', async () => {
    respond = () => Response.json({}, { status: 404 });
    expect(await loadAnalysisWorkspace(env, 5)).toEqual({ ok: true, data: null });
    respond = () => Response.json({}, { status: 503 });
    expect(await loadAnalysisWorkspace(env, 5)).toMatchObject({ ok: false, code: 'upstream' });
    expect(await loadAnalysisWorkspace({}, 5)).toMatchObject({ ok: false, code: 'not_configured' });
  });

  it('leaves the hash of a client link on the server', async () => {
    respond = (_method, url) => Response.json({ items: url.includes('/shares') ? [{ id: 1, label: 'ลูกค้า', can_submit: true, can_approve: false, expires_at: '', revoked_at: null, token_hash: 'do-not-send' }] : [] });
    const found = await loadAnalysisHandover(env, 1);
    expect(found.ok).toBe(true);
    expect(JSON.stringify(found)).not.toContain('do-not-send');
  });
});
