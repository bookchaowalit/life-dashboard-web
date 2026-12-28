/** CRM ledger client (income instance), adapted from infra/mcp-server/src/crm-ledger.ts. Read only. */
import { cellRequest, type CellConfig } from './core';

export type LedgerRow = Record<string, any>;
export type Totals = Record<string, number>;

const PREFIX = '/api/v1/crm/ledger';
/** Most revenue rows the API returns for one request. */
export const LEDGER_PAGE_ROWS = 500;
/** Most revenue rows all pages together keep, so the reading always ends. Rows beyond it are left out. */
export const LEDGER_MAX_ROWS = 20 * LEDGER_PAGE_ROWS;
const clean = (params: Record<string, string | number | boolean | undefined>): Array<[string, string]> =>
  Object.entries(params).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]);

export class LedgerClient {
  constructor(private readonly config: CellConfig) {}

  /** Newest rows and the totals per currency for the same filters. */
  async revenue(filters: { since?: string; until?: string; received?: boolean; limit?: number; offset?: number } = {}): Promise<{ rows: LedgerRow[]; totals: Totals }> {
    const out = await cellRequest(this.config, 'GET', '/revenue', {
      pathPrefix: PREFIX,
      params: clean({ since: filters.since, until: filters.until, received: filters.received, limit: Math.min(filters.limit ?? 20, LEDGER_PAGE_ROWS), offset: filters.offset }),
    });
    const totals: Totals = {};
    for (const [currency, value] of Object.entries(out?.totals ?? {})) totals[currency] = Number(value) || 0;
    return { rows: Array.isArray(out?.items) ? out.items : [], totals };
  }

  /** Every matching row, page after page until a short one; `truncated` when there are more than LEDGER_MAX_ROWS. */
  async allRevenue(filters: { since?: string; until?: string } = {}): Promise<{ rows: LedgerRow[]; truncated: boolean }> {
    // By id: a row added between two requests shifts the offsets and would otherwise be counted twice.
    const rows = new Map<unknown, LedgerRow>();
    let more = true;
    for (let offset = 0; more && offset <= LEDGER_MAX_ROWS; offset += LEDGER_PAGE_ROWS) {
      const page = (await this.revenue({ ...filters, limit: LEDGER_PAGE_ROWS, offset })).rows;
      for (const row of page) rows.set(row.id, row);
      more = page.length >= LEDGER_PAGE_ROWS;
    }
    return { rows: [...rows.values()].slice(0, LEDGER_MAX_ROWS), truncated: more || rows.size > LEDGER_MAX_ROWS };
  }

  async invoices(status: string, limit = 100): Promise<LedgerRow[]> {
    const out = await cellRequest(this.config, 'GET', '/invoices', { pathPrefix: PREFIX, params: clean({ status, limit }) });
    return Array.isArray(out?.items) ? out.items : [];
  }
}
