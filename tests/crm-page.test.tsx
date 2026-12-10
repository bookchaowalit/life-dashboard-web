import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { loadCrm } from '../lib/cells/crm';
import type { FetchLike } from '../lib/cells/core';
import { MODULES, VISIBLE_MODULES } from '../lib/modules';
import CrmView from '../modules/crm/view';

const NOW = new Date('2026-12-10T05:00:00Z');
const env = { EMPIRE_CRM_LEDGER_API: 'https://pipeline.example', EMPIRE_CRM_LEDGER_TOKEN: 'tok-secret-123' };

const OVERVIEW = {
  summary: { clients_total: 3, leads: 1, active_clients: 1, deals_total: 4, active_deals: 2, pipeline_value: 60000,
    weighted_pipeline_value: 21000, won_value: 30000, followups_due: 1, outreach_today: 2, outreach_target: 5 },
  pipeline: [{ stage: 'lead', count: 1, value: 10000 }, { stage: 'proposal', count: 1, value: 50000 }, { stage: 'closed_won', count: 1, value: 30000 }],
  deals: [
    { id: 1, title: 'SEO retainer', stage: 'proposal', deal_value: 50000, currency: 'THB', probability: 40, next_action: 'Send revised quote', next_action_date: '2026-12-12', client_company: 'Acme', notes: 'secret note' },
    { id: 2, title: 'Landing page', stage: 'lead', deal_value: 10000, currency: 'THB', next_action_date: '2026-12-11', client_name: 'Bee' },
    { id: 3, title: 'Shopify funnel', stage: 'closed_won', deal_value: 30000, currency: 'THB', actual_close_date: '2026-11-20' },
    { id: 4, title: 'Lost one', stage: 'closed_lost', actual_close_date: '2026-10-01' },
  ],
  clients: [{ id: 5, name: 'Ann', company: 'Acme', status: 'active', email: 'ann@acme.example', phone: '0812345678', deal_count: 2, pipeline_value: 50000 }],
  followups: [{ id: 7, activity_type: 'call', title: 'Call Ann', follow_up_date: '2026-12-08', overdue: true, client_name: 'Ann' }],
};

let seen = '';
const fetchOk: FetchLike = (async (input: string | URL | Request, init?: RequestInit) => {
  seen = String(input);
  expect((init?.headers as Record<string, string> | undefined)?.Authorization).toBe('Bearer tok-secret-123');
  return Response.json(OVERVIEW);
}) as FetchLike;

describe('crm page', () => {
  it('is an internal page in the navigation', () => {
    expect(MODULES.find((m) => m.id === 'crm')).toMatchObject({ href: '/crm', migrated: true });
    expect(VISIBLE_MODULES.some((m) => m.id === 'crm')).toBe(true);
  });

  it('reads the overview for today and shows stages, open deals, follow-ups and clients', async () => {
    const result = await loadCrm(env, { fetch: fetchOk, now: NOW });
    expect(seen).toBe('https://pipeline.example/api/v1/crm?as_of=2026-12-10&limit=100');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.openDeals.map((d) => d.title)).toEqual(['Landing page', 'SEO retainer']);
    expect(result.data.closedRecently.map((d) => d.title)).toEqual(['Shopify funnel', 'Lost one']);
    expect(result.data.stages.map((s) => s.stage)).toEqual(['lead', 'contacted', 'discovery', 'proposal', 'negotiation']);
    const html = renderToStaticMarkup(<CrmView data={result.data} />);
    expect(html).toContain('Send revised quote');
    expect(html).toContain('ส่งข้อเสนอ');
    expect(html).toContain('เลยกำหนด');
    expect(html).toContain('Acme (Ann)');
    expect(html).not.toMatch(/ann@acme|0812345678|secret note/);
  });

  it('a failing CRM shows only the closed error code', async () => {
    const failing = (async () => Response.json({ detail: 'password=hunter2' }, { status: 503 })) as FetchLike;
    const result = await loadCrm(env, { fetch: failing, now: NOW });
    expect(result).toEqual({ ok: false, code: 'upstream', cell: 'ledger' });
    expect(JSON.stringify(result)).not.toMatch(/hunter2|tok-secret/);
  });

  it('without configuration reports not_configured', async () => {
    expect(await loadCrm({})).toMatchObject({ ok: false, code: 'not_configured', cell: 'ledger' });
  });

  it('an empty CRM shows the empty states', async () => {
    const result = await loadCrm(env, { fetch: (async () => Response.json({})) as FetchLike, now: NOW });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const html = renderToStaticMarkup(<CrmView data={result.data} />);
    expect(html).toContain('ยังไม่มีดีลที่เปิดอยู่');
    expect(html).toContain('ยังไม่มีลูกค้า');
  });
});
