/**
 * Private documents of the owner, read at request time from the hosted knowledge store. This repository is
 * public, so personal content is never in the code. Server only; the token never reaches the page.
 */
import type { OwnerSession } from './auth';
import { serviceAuthorization } from './auth';
import { BACKENDS, resolveOrigin } from './backends';
import { CellError, type Env, type FetchLike, type Loaded } from './cells/core';

export const SPACE = 'knowledge-base';

export interface DocumentStore {
  /** The text of one document. */
  read(path: string): Promise<string>;
  /** The paths under a prefix, at most 1000 (the most the store gives at once). */
  list(prefix: string): Promise<string[]>;
}

export async function openStore(session: OwnerSession, env: Env, doFetch: FetchLike = globalThis.fetch): Promise<DocumentStore> {
  const backend = BACKENDS.knowledge;
  const resolved = resolveOrigin(backend, env);
  if (!resolved.ok) throw new CellError('not_configured', 'knowledge');
  const { origin } = resolved;
  // Like the proxy: the local demo session talks to a loopback backend without a signed grant.
  const demo = session.sub === 'local-demo' && origin.startsWith('http://');
  const authorization = demo ? null : await serviceAuthorization('knowledge', session, env);
  if (!authorization && !demo) throw new CellError('not_configured', 'knowledge');

  async function get<T>(endpoint: string, params: Record<string, string>): Promise<T> {
    let response: Response;
    try {
      response = await doFetch(`${origin}/api/v1/store/${endpoint}?${new URLSearchParams(params)}`, {
        headers: { Accept: 'application/json', ...(authorization ? { Authorization: authorization } : {}) },
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(backend.timeoutMs),
      });
    } catch { throw new CellError('unreachable', 'knowledge'); }
    if (response.status === 401 || response.status === 403) throw new CellError('unauthorized', 'knowledge', response.status);
    if (response.status === 404) throw new CellError('not_found', 'knowledge', 404);
    if (!response.ok) throw new CellError('upstream', 'knowledge', response.status);
    return await response.json() as T;
  }

  return {
    async read(path) {
      const body = await get<{ document?: { content?: string } }>('document', { space: SPACE, path });
      return body.document?.content ?? '';
    },
    async list(prefix) {
      const body = await get<{ documents?: Array<{ path?: unknown }> }>('documents', { space: SPACE, prefix, limit: '1000' });
      return (body.documents ?? []).map((d) => d?.path).filter((p): p is string => typeof p === 'string');
    },
  };
}

/** A failed read becomes a short code the page can show; no upstream text gets through. */
export async function loaded<T>(read: () => Promise<T>): Promise<Loaded<T>> {
  try { return { ok: true, data: await read() }; } catch (error) {
    return { ok: false, code: error instanceof CellError ? error.code : 'upstream', cell: 'Knowledge' };
  }
}
