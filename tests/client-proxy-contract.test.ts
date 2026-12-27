import { describe, expect, it, vi } from 'vitest';

import { BACKENDS, isAllowed } from '../lib/backends';
import { getOverview as aiUsageOverview } from '../modules/ai-usage/api';
import { getActionPolicy, getInventory, getUsage } from '../modules/cloud/api';
import { getDetail, getOverview as knowledgeOverview } from '../modules/knowledge/api';
import { api } from '../modules/production/api';

// Every address the pages call must be one the proxy lets through, with the method the page uses.
// A page that calls a path the proxy refuses fails only in the browser, so this is checked here.
// FL-050, FL-056, FL-058, FL-059, FL-060 to FL-077 (the console).
const SHA = `sha256:${'a'.repeat(64)}`;
const JOB = '20260101T000000-abcd1234';
type Seen = { service: string; path: string; method: string };

/** Runs `use` with fetch replaced by a recorder that answers `{}`; returns the proxy service, path and method of each call. */
async function record(use: (fetcher: typeof fetch) => Promise<unknown> | unknown): Promise<Seen[]> {
  const seen: Seen[] = [];
  const fetcher = (async (input: string, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const match = /^\/api\/([^/]+)\/(.+)$/.exec(url.pathname);
    seen.push({ service: match![1], path: match![2], method: String(init?.method ?? 'GET') });
    return new Response(JSON.stringify({ items: [], providers: [] }), { status: 200 });
  }) as unknown as typeof fetch;
  vi.stubGlobal('fetch', fetcher);
  try { await use(fetcher); } finally { vi.unstubAllGlobals(); }
  return seen;
}

describe('pages and proxy agree on the addresses they use', () => {
  it('knowledge: list and open a document are GET and allowed', async () => {
    const seen = await record(async () => {
      await knowledgeOverview({ q: 'a b', root_area: '', document_type: '', status: '', tag: '', offset: 30 }, '', new AbortController().signal).catch(() => {});
      await getDetail('knowledge/a b&c.md', '', new AbortController().signal).catch(() => {});
    });
    expect(seen.map((s) => `${s.method} ${s.service}/${s.path}`)).toEqual(['GET knowledge/v1/knowledge', 'GET knowledge/v1/knowledge/document']);
    for (const s of seen) expect(isAllowed(BACKENDS[s.service], s.method, s.path), s.path).toBe(true);
  });

  it('ai-usage: the quota read is a GET and allowed', async () => {
    const seen = await record(async (fetcher) => { await aiUsageOverview(new AbortController().signal, fetcher).catch(() => {}); });
    expect(seen).toEqual([{ service: 'ai-usage', path: 'v1/ai-usage', method: 'GET' }]);
    expect(isAllowed(BACKENDS['ai-usage'], 'GET', seen[0].path)).toBe(true);
  });

  it('cloud: usage (live and not), inventory and the action policy are GETs and allowed', async () => {
    const seen = await record(async () => {
      await getUsage(false).catch(() => {}); await getUsage(true).catch(() => {});
      await getInventory(true).catch(() => {}); await getActionPolicy().catch(() => {});
    });
    expect(seen).toHaveLength(4);
    for (const s of seen) {
      expect(s.method).toBe('GET');
      expect(isAllowed(BACKENDS[s.service], s.method, s.path), s.path).toBe(true);
    }
  });

  it('cloud: the browser cannot write, and the proxy would refuse it if it tried', () => {
    expect(BACKENDS.cloud.methods).toEqual(['GET']);
    expect(isAllowed(BACKENDS.cloud, 'POST', 'v1/cloud/usage')).toBe(false);
    expect(isAllowed(BACKENDS.cloud, 'POST', 'v1/paas/execute')).toBe(false);
  });

  it('production: every call of the console is allowed with its method', async () => {
    const seen = await record(async (f) => {
      await api.health(f); await api.registry(f);
      await api.artifacts({ kind: 'chart.svg', tool: 'prod-chart', project: 'demo-1' }, f);
      await api.artifact(SHA, f); await api.lineage(SHA, f);
      await api.projects(f); await api.project('demo-1', f);
      await api.createProject({ project_id: 'demo-1', name: 'Demo' }, f);
      await api.review('demo-1', { artifact_id: SHA, status: 'approved' }, f);
      await api.packageProject('demo-1', f);
      await api.flows(f); await api.flow('flow-1', f); await api.flow('flow_1', f);
      await api.flowTemplates(f); await api.startFlowTemplate('chart-report', { inputs: {}, params: {} }, f);
      await api.runFlow({}, f); await api.resumeFlow('flow-1', f); await api.job(JOB, f);
      await api.formats(f); await api.runtimes(true, f);
      await api.path({ from: '.srt', to: 'delivery-package', implementedOnly: true }, f);
      await api.send({ artifact_id: SHA, to: 'prod-report', params: {} }, f);
    });
    expect(seen).toHaveLength(22);
    for (const s of seen) expect(isAllowed(BACKENDS[s.service], s.method, s.path), `${s.method} ${s.path}`).toBe(true);
    // The content link is a plain address in the page, not a fetch.
    expect(api.contentUrl(SHA)).toBe(`/api/production/v1/artifacts/${SHA}/content`);
    expect(isAllowed(BACKENDS.production, 'GET', `v1/artifacts/${SHA}/content`)).toBe(true);
  });

  it('production: reads are GET and the only writes are the ones the console needs', async () => {
    const seen = await record(async (f) => {
      await api.projects(f); await api.createProject({ project_id: 'x', name: 'x' }, f); await api.packageProject('x', f);
    });
    expect(seen.map((s) => `${s.method} ${s.path}`)).toEqual(['GET v1/projects', 'POST v1/projects', 'POST v1/projects/x/package']);
  });

  it('production: the proxy refuses what the console never calls (delete, other versions, odd ids)', () => {
    const production = BACKENDS.production;
    expect(isAllowed(production, 'DELETE', 'v1/projects/demo-1')).toBe(false);
    expect(isAllowed(production, 'GET', 'v2/projects')).toBe(false);
    expect(isAllowed(production, 'GET', 'v1/projects/Demo_1')).toBe(false);
    expect(isAllowed(production, 'GET', 'v1/projects/../health')).toBe(false);
    expect(isAllowed(production, 'GET', 'v1/artifacts/sha256:abc')).toBe(false);
    expect(isAllowed(production, 'GET', 'v1/jobs/not-a-job')).toBe(false);
  });
});
