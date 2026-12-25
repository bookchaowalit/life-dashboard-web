/**
 * Technology portfolio for the owner: read at request time from the private document store, because this
 * repository is public and the registry names private work. Server only; the token never reaches the page.
 */
import type { OwnerSession } from './auth';
import { serviceAuthorization } from './auth';
import { BACKENDS, resolveOrigin } from './backends';
import { type CellErrorCode, CellError, type Env, type FetchLike } from './cells/core';

export const DOCUMENT = { space: 'knowledge-base', path: 'registries/technology-portfolio.json' } as const;
const SCHEMA = 'solo-empire.technology-portfolio-view.v1';
/** The level from which a subdomain counts as proven: a working project with tests. */
export const PROVEN = 3;
/** The level from which a work runs in production. */
export const RUNNING = 5;

export interface Gap { route: 'build' | 'package' | 'study' | 'later'; plan: string; sells?: string[]; task?: number }
export interface Subdomain { id: string; name: string; level: number; works: string[]; partial_works: string[]; skills: string[]; gap: Gap | null }
export interface Field { id: string; name: string; name_th: string; level: number; proven: number; works: number; subdomains: Subdomain[] }
export interface Work {
  id: string; name: string; level: number; status: string; repository: string | null; show: 'public' | 'private';
  problem: string; solution: string; limits: string[]; stack: string[]; test_cases: number | null; ci: string | null;
  production?: { what: string; proves?: string[] } | null;
  last_commit: string | null; live: string[]; demo: string | null; case_study: string | null; sells: string[];
  pack: Record<string, boolean | null>; pack_ready: number; pack_known: number; next: string[];
}
export interface TechnologyView {
  schema_version: string; measured_at: string; levels: Array<{ level: number; name: string; name_th: string }>;
  contribution: string; repositories_measured: number; could_not_check: string[]; fields: Field[]; works: Work[];
}
export type LoadedTechnology = { ok: true; data: TechnologyView } | { ok: false; code: CellErrorCode; cell: string };

const isDay = (value: unknown) => typeof value === 'string' && !Number.isNaN(Date.parse(value));
const isTexts = (value: unknown) => Array.isArray(value) && value.every((item) => typeof item === 'string');
const areTexts = (...values: unknown[]) => isTexts(values);
const areNumbers = (...values: unknown[]) => values.every((value) => typeof value === 'number');
const isGap = (gap: Gap | null | undefined) => !gap || (typeof gap.plan === 'string' && (gap.sells === undefined || isTexts(gap.sells)));

/** What the page reads without a fallback must be there, or it says "not available" instead of breaking. */
export function parseTechnology(text: string): TechnologyView {
  const data = JSON.parse(text) as TechnologyView;
  const whole = data?.schema_version === SCHEMA && isDay(data.measured_at)
    && [data.fields, data.works, data.levels].every(Array.isArray) && isTexts(data.could_not_check)
    && areTexts(data.contribution) && areNumbers(data.repositories_measured) && data.levels.every((l) => typeof l?.level === 'number' && areTexts(l.name_th))
    && data.fields.every((f) => Array.isArray(f?.subdomains) && areTexts(f.id, f.name, f.name_th) && areNumbers(f.level, f.proven, f.works)
      && f.subdomains.every((s) => s && areTexts(s.id, s.name) && areNumbers(s.level) && isTexts(s.works) && isTexts(s.partial_works) && isGap(s.gap)))
    && data.works.every((w) => w?.pack && typeof w.pack === 'object' && [w.limits, w.stack, w.sells, w.next].every(isTexts)
      && areTexts(w.id, w.name, w.problem, w.solution, w.repository ?? '', w.demo ?? '', w.case_study ?? '', w.production?.what ?? '', w.ci ?? '')
      && areNumbers(w.level, w.test_cases ?? 0, w.pack_ready, w.pack_known)
      && (!w.last_commit || isDay(w.last_commit)));
  if (!whole) throw new Error('unexpected document');
  return data;
}

async function read(session: OwnerSession, env: Env, doFetch: FetchLike): Promise<TechnologyView> {
  const backend = BACKENDS.knowledge;
  const origin = resolveOrigin(backend, env);
  if (!origin.ok) throw new CellError('not_configured', 'knowledge');
  // Like the proxy: the local demo session talks to a loopback backend without a signed grant.
  const demo = session.sub === 'local-demo' && origin.origin.startsWith('http://');
  const authorization = demo ? null : await serviceAuthorization('knowledge', session, env);
  if (!authorization && !demo) throw new CellError('not_configured', 'knowledge');
  let response: Response;
  try {
    response = await doFetch(`${origin.origin}/api/v1/store/document?${new URLSearchParams(DOCUMENT)}`, {
      headers: { Accept: 'application/json', ...(authorization ? { Authorization: authorization } : {}) },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(backend.timeoutMs),
    });
  } catch { throw new CellError('unreachable', 'knowledge'); }
  if (response.status === 401 || response.status === 403) throw new CellError('unauthorized', 'knowledge', response.status);
  if (response.status === 404) throw new CellError('not_found', 'knowledge', 404);
  if (!response.ok) throw new CellError('upstream', 'knowledge', response.status);
  const body = await response.json() as { document?: { content?: string } };
  return parseTechnology(body.document?.content ?? '');
}

export async function loadTechnology(session: OwnerSession, env: Env, doFetch: FetchLike = globalThis.fetch): Promise<LoadedTechnology> {
  try { return { ok: true, data: await read(session, env, doFetch) }; } catch (error) {
    return { ok: false, code: error instanceof CellError ? error.code : 'upstream', cell: 'Knowledge' };
  }
}

export interface Totals {
  fields: number; fieldsProven: number; subdomains: number; subdomainsProven: number;
  works: number; running: number; demos: number; caseStudies: number; sellable: number;
}

export function totals(view: TechnologyView): Totals {
  const subdomains = view.fields.flatMap((f) => f.subdomains);
  return {
    fields: view.fields.length, fieldsProven: view.fields.filter((f) => f.level >= PROVEN).length,
    subdomains: subdomains.length, subdomainsProven: subdomains.filter((s) => s.level >= PROVEN).length,
    works: view.works.length, // A paid service reaches level 6 without a system of its own, so the production record decides too.
    running: view.works.filter((w) => w.level >= RUNNING && w.production).length, demos: view.works.filter((w) => w.demo).length,
    caseStudies: view.works.filter((w) => w.case_study).length,
    sellable: view.works.filter((w) => w.sells.length && w.level >= PROVEN).length,
  };
}

const ROUTE_ORDER = ['build', 'package', 'study', 'later'];

/** Missing subdomains, the ones that could earn first. */
export function backlog(view: TechnologyView): Array<Subdomain & { field: string; gap: Gap }> {
  return view.fields
    .flatMap((f) => f.subdomains.filter((s) => s.gap).map((s) => ({ ...s, field: f.name_th, gap: s.gap as Gap })))
    .sort((a, b) => Number(!a.gap.sells?.length) - Number(!b.gap.sells?.length)
      || ROUTE_ORDER.indexOf(a.gap.route) - ROUTE_ORDER.indexOf(b.gap.route));
}
