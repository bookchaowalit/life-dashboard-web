/**
 * Income lanes and the 140-type income catalog, read from the owner's knowledge store.
 *
 * The source of truth is two Markdown documents in space `knowledge-base`
 * (`opportunities/inventory/INCOME-CHANNELS.md` and `INCOME-CATALOG.md`); this module
 * only reads them with the same short-lived `knowledge:read` service token the
 * /knowledge page uses, and parses their tables. It never writes.
 */
import { serviceAuthorization, type OwnerSession } from './auth';
import { BACKENDS, resolveOrigin } from './backends';
import type { CellErrorCode, Env, FetchLike } from './cells/core';

export const SPACE = 'knowledge-base';
export const CHANNELS_PATH = 'opportunities/inventory/INCOME-CHANNELS.md';
export const CATALOG_PATH = 'opportunities/inventory/INCOME-CATALOG.md';
/** A lane past this many hours with no money is raised in weekly planning. */
export const REVIEW_HOURS = 20;

export interface Lane {
  name: string;
  codes: string[];
  status: string;
  /** The money cell as written (keeps notes like "ไม่รวมค้างรับ"). */
  paidText: string;
  /** First amount in the money cell, or null when it holds no number. */
  paid: number | null;
  currency: 'บาท' | 'USD';
  hours: number | null;
  perHour: number | null;
  /** Money has come in: an amount above zero, or the lane is marked "มีรายได้". */
  earning: boolean;
  /** Hours past REVIEW_HOURS and no money yet. */
  needsReview: boolean;
}

export type CatalogStatus = 'active' | 'planned' | 'unseen';
export interface CatalogItem { id: string; name: string; status: CatalogStatus; lane: string }
export interface CatalogGroup { title: string; items: CatalogItem[] }

export const ACCOUNTS_PATH = 'opportunities/inventory/ACCOUNT-REGISTRY.md';

/** unsure: marked VERIFY (checked first); to_open: "ต้องเปิด"; signed_up: "สมัครแล้ว"; ready: "พร้อมใช้"; other: พัก / ปิด. */
export type AccountState = 'to_open' | 'unsure' | 'signed_up' | 'ready' | 'other';
export interface Account {
  id: string; platform: string; kind: string; codes: string; status: string; state: AccountState; cost: string; payout: string;
}

export interface IncomeView {
  lanes: Lane[];
  groups: CatalogGroup[];
  counts: Record<CatalogStatus, number> & { total: number };
  accounts: Account[];
  accountCounts: Record<AccountState, number>;
  updatedAt: string | null;
}

export type IncomeLoaded = { ok: true; data: IncomeView } | { ok: false; code: CellErrorCode; cell: string };

function splitRow(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
}

/** Cells of each Markdown table row under the heading that starts with `heading`. */
function tableRows(markdown: string, heading: RegExp): string[][] {
  const lines = markdown.split('\n');
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) return [];
  const rows: string[][] = [];
  let seenTable = false;
  for (const line of lines.slice(start + 1)) {
    const trimmed = line.trim();
    if (trimmed.startsWith('#')) break;
    if (!trimmed.startsWith('|')) { if (seenTable) break; continue; }
    seenTable = true;
    const cells = splitRow(trimmed);
    if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue;
    rows.push(cells);
  }
  return rows.slice(1); // drop the header row
}

/** "[Label](link)" → "Label"; backticks removed. */
const plain = (cell: string) => cell.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/`/g, '').trim();

function firstNumber(cell: string): number | null {
  const match = /\d[\d,]*(?:\.\d+)?/.exec(cell);
  if (!match) return null;
  const value = Number(match[0].replace(/,/g, ''));
  return Number.isFinite(value) ? value : null;
}

export function parseChannels(markdown: string): Lane[] {
  return tableRows(markdown, /^##\s+ทุกสาย/).filter((cells) => cells.length >= 7 && cells[0]).map((cells) => {
    const [name, codes, , status, paidText, hoursText] = cells.map(plain);
    const paid = firstNumber(paidText);
    const hours = firstNumber(hoursText);
    const currency = /USD|\$/i.test(paidText) ? 'USD' as const : 'บาท' as const;
    const perHour = paid !== null && hours ? paid / hours : null; // rounded only when shown
    const earning = Boolean(paid) || /(?<!ไม่)มีรายได้/.test(status); // not "ยังไม่มีรายได้"
    return {
      name, status, paidText, paid, currency, hours, perHour, earning,
      codes: codes.split(/[,\s]+/).filter((code) => /^INC-\d+$/.test(code)),
      needsReview: (hours ?? 0) > REVIEW_HOURS && !earning,
    };
  });
}

const CATALOG_STATUS: Record<string, CatalogStatus> = { 'ทำอยู่': 'active', 'วางแผน': 'planned' };

export function parseCatalog(markdown: string): CatalogGroup[] {
  const groups: CatalogGroup[] = [];
  let current: CatalogGroup | null = null;
  for (const line of markdown.split('\n')) {
    const heading = /^##\s+(.+?)\s*$/.exec(line);
    if (heading) {
      // Only numbered group headings ("## 1. ...") hold catalog rows.
      current = /^\d+\.\s/.test(heading[1]) ? { title: heading[1], items: [] } : null;
      if (current) groups.push(current);
      continue;
    }
    if (!current || !line.trim().startsWith('|')) continue;
    const [id = '', name = '', status = '', lane = ''] = splitRow(line);
    if (!/^INC-\d+$/.test(id)) continue;
    current.items.push({ id, name: plain(name), status: CATALOG_STATUS[plain(status)] ?? 'unseen', lane: plain(lane) });
  }
  return groups.filter((group) => group.items.length);
}

function accountState(status: string): AccountState {
  // VERIFY first: "ต้องเปิด `VERIFY` (อาจมีแล้ว)" may already exist, so check before opening.
  if (/VERIFY/.test(status)) return 'unsure';
  if (status.startsWith('ต้องเปิด')) return 'to_open';
  if (status.startsWith('สมัครแล้ว')) return 'signed_up';
  if (status.startsWith('พร้อมใช้')) return 'ready';
  return 'other';
}

/** Rows of the "บัญชีทั้งหมด" table. The email column is left out on purpose. */
export function parseAccounts(markdown: string): Account[] {
  return tableRows(markdown, /^##\s+บัญชีทั้งหมด/)
    .filter((cells) => cells.length >= 11 && /^ACC-\d+$/.test(cells[0]))
    .map((cells) => {
      const [id, platform, , , kind, codes, , status, cost, payout] = cells.map(plain);
      return { id, platform, kind, codes, status, state: accountState(status), cost, payout };
    });
}

export function buildView(channels: string, catalog: string, updatedAt: string | null = null, accountsDoc: string | null = null): IncomeView {
  const groups = parseCatalog(catalog);
  const items = groups.flatMap((group) => group.items);
  const count = (status: CatalogStatus) => items.filter((item) => item.status === status).length;
  const accounts = accountsDoc ? parseAccounts(accountsDoc) : [];
  const accountCount = (state: AccountState) => accounts.filter((account) => account.state === state).length;
  return {
    lanes: parseChannels(channels),
    groups,
    counts: { active: count('active'), planned: count('planned'), unseen: count('unseen'), total: items.length },
    accounts,
    accountCounts: { to_open: accountCount('to_open'), unsure: accountCount('unsure'), signed_up: accountCount('signed_up'), ready: accountCount('ready'), other: accountCount('other') },
    updatedAt,
  };
}

type StoreDocument = { content?: unknown; encoding?: unknown; updated_at?: unknown };

function codeFor(status: number): CellErrorCode {
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 404) return 'not_found';
  if (status === 400 || status === 422) return 'invalid';
  return 'upstream';
}

export async function loadIncome(session: OwnerSession, env: Env, fetchImpl: FetchLike = fetch): Promise<IncomeLoaded> {
  const backend = BACKENDS.knowledge;
  const fail = (code: CellErrorCode): IncomeLoaded => ({ ok: false, code, cell: backend.label });
  const origin = resolveOrigin(backend, env);
  if (!origin.ok) return fail('not_configured');
  const read = async (path: string): Promise<StoreDocument> => {
    // A fresh token per request: each one is single-use (jti) and lives at most two minutes.
    const authorization = await serviceAuthorization('knowledge', session, env);
    if (!authorization) throw Object.assign(new Error('service auth'), { code: 'not_configured' as CellErrorCode });
    const query = new URLSearchParams({ space: SPACE, path });
    let response: Response;
    try {
      response = await fetchImpl(`${origin.origin}/api/v1/store/document?${query}`, {
        headers: { Accept: 'application/json', Authorization: authorization },
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(backend.timeoutMs),
      });
    } catch {
      throw Object.assign(new Error('unreachable'), { code: 'unreachable' as CellErrorCode });
    }
    if (!response.ok) throw Object.assign(new Error('status'), { code: codeFor(response.status) });
    const body = (await response.json()) as { document?: StoreDocument };
    if (!body.document || typeof body.document.content !== 'string' || body.document.encoding !== 'utf-8') {
      throw Object.assign(new Error('shape'), { code: 'upstream' as CellErrorCode });
    }
    return body.document;
  };
  try {
    // The account list is extra: if it cannot be read, the lanes and catalog still show.
    const [channels, catalog, accounts] = await Promise.all([
      read(CHANNELS_PATH), read(CATALOG_PATH), read(ACCOUNTS_PATH).catch(() => null),
    ]);
    const updated = [channels.updated_at, catalog.updated_at].filter((v): v is string => typeof v === 'string').sort().pop() ?? null;
    const data = buildView(String(channels.content), String(catalog.content), updated, accounts ? String(accounts.content) : null);
    // An empty or changed document must not look like "no lanes, nothing to review".
    if (!data.lanes.length || !data.counts.total) return fail('upstream');
    return { ok: true, data };
  } catch (error) {
    return fail((error as { code?: CellErrorCode }).code ?? 'upstream');
  }
}
