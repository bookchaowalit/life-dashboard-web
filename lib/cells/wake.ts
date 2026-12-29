/**
 * The cells sleep when nobody uses them and need 2-4 seconds to start. The first page the owner opens wakes all
 * of them, so that the next pages do not wait. Server only. /health reads no database.
 */
import { CELLS, cellRequest, resolveCell, type CellId, type Env, type FetchLike } from './core';

/** Shorter than the ten idle minutes after which the host puts a cell to sleep. */
export const WAKE_EVERY_MS = 5 * 60_000;

/**
 * True when the browser loads a whole page, not when the owner moves between pages. `last` below lives in one server
 * instance and the host runs several, so each new one would wake every cell again; the gateway counts those requests
 * and refused the page's own reads for the rest of the minute (2026-12-29). Next hides its own RSC header from pages.
 */
export const isPageOpen = (headers: Headers): boolean => headers.get('sec-fetch-dest') === 'document';

let last = Number.NEGATIVE_INFINITY;

/** Never throws and tells nothing about a cell: a page shows its own state when it reads one. */
export async function wakeCells(env: Env, options: { fetch?: FetchLike; now?: number } = {}): Promise<void> {
  const now = options.now ?? Date.now();
  if (now - last < WAKE_EVERY_MS) return;
  last = now;
  const configs = new Map<string, ReturnType<typeof resolveCell>>();
  for (const id of Object.keys(CELLS) as CellId[]) {
    try {
      const config = resolveCell(id, env, options.fetch ? { fetch: options.fetch } : {});
      configs.set(config.baseUrl, config);
    } catch { /* not configured */ }
  }
  await Promise.allSettled([...configs.values()].map((config) => cellRequest(config, 'GET', '/health')));
}
