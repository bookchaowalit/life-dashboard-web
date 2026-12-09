/**
 * CRM page (/crm), read only: the pipeline overview of the income CRM instance (`GET /api/v1/crm`), read
 * with the same base URL and owner token as the ledger (EMPIRE_CRM_LEDGER_API / EMPIRE_CRM_LEDGER_TOKEN).
 * Contact details (email, phone) and notes are dropped here, so they never reach the page.
 */
import { bangkokDate, cellRequest, load, resolveCell, type Env, type FetchLike, type Loaded } from './core';

export interface CrmOptions { fetch?: FetchLike; now?: Date }
type Row = Record<string, any>;

export const OPEN_STAGES = ['lead', 'contacted', 'discovery', 'proposal', 'negotiation'];
const CLOSED_STAGES = ['closed_won', 'closed_lost', 'churned'];

export interface CrmSummary {
  clients_total: number; leads: number; active_clients: number; deals_total: number; active_deals: number;
  pipeline_value: number; weighted_pipeline_value: number; won_value: number; followups_due: number;
  outreach_today: number; outreach_target: number;
}
export interface CrmView {
  asOf: string;
  summary: CrmSummary;
  stages: Array<{ stage: string; count: number; value: number }>;
  openDeals: Row[];
  closedRecently: Row[];
  followups: Row[];
  clients: Row[];
}

const num = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const pick = (row: Row, keys: string[]) => Object.fromEntries(keys.filter((k) => k in row).map((k) => [k, row[k]]));
const DEAL_KEYS = ['id', 'title', 'stage', 'deal_value', 'currency', 'probability', 'priority', 'next_action', 'next_action_date',
  'expected_close_date', 'actual_close_date', 'last_contact_date', 'client_name', 'client_company', 'vertical', 'source', 'updated_at'];
const CLIENT_KEYS = ['id', 'name', 'company', 'status', 'deal_count', 'pipeline_value', 'contract_value', 'contract_end'];
const FOLLOWUP_KEYS = ['id', 'activity_type', 'title', 'follow_up_date', 'overdue', 'client_name', 'deal_title'];

export function loadCrm(env: Env, options: CrmOptions = {}): Promise<Loaded<CrmView>> {
  return load('ledger', async () => {
    const config = resolveCell('ledger', env, options.fetch ? { fetch: options.fetch } : {});
    const asOf = bangkokDate(options.now);
    const out = await cellRequest(config, 'GET', '', { pathPrefix: '/api/v1/crm', params: [['as_of', asOf], ['limit', '100']] });
    const s = out?.summary ?? {};
    const deals: Row[] = (Array.isArray(out?.deals) ? out.deals : []).map((d: Row) => pick(d, DEAL_KEYS));
    const byDate = (key: string) => (a: Row, b: Row) => String(a[key] ?? '9999').localeCompare(String(b[key] ?? '9999'));
    return {
      asOf,
      summary: {
        clients_total: num(s.clients_total), leads: num(s.leads), active_clients: num(s.active_clients),
        deals_total: num(s.deals_total), active_deals: num(s.active_deals), pipeline_value: num(s.pipeline_value),
        weighted_pipeline_value: num(s.weighted_pipeline_value), won_value: num(s.won_value), followups_due: num(s.followups_due),
        outreach_today: num(s.outreach_today), outreach_target: num(s.outreach_target),
      },
      stages: OPEN_STAGES.map((stage) => {
        const row = (Array.isArray(out?.pipeline) ? out.pipeline : []).find((p: Row) => p.stage === stage) ?? {};
        return { stage, count: num(row.count), value: num(row.value) };
      }),
      openDeals: deals.filter((d) => OPEN_STAGES.includes(String(d.stage)))
        .sort((a, b) => byDate('next_action_date')(a, b) || num(a.priority || 3) - num(b.priority || 3)),
      closedRecently: deals.filter((d) => CLOSED_STAGES.includes(String(d.stage)))
        .sort((a, b) => String(b.actual_close_date ?? b.updated_at ?? '').localeCompare(String(a.actual_close_date ?? a.updated_at ?? ''))).slice(0, 5),
      followups: (Array.isArray(out?.followups) ? out.followups : []).map((f: Row) => pick(f, FOLLOWUP_KEYS)),
      clients: (Array.isArray(out?.clients) ? out.clients : []).map((c: Row) => pick(c, CLIENT_KEYS)),
    };
  });
}
