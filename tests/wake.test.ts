import { beforeEach, describe, expect, it, vi } from 'vitest';

const env = {
  EMPIRE_DECISIONS_API: 'https://cells.example/v1/decisions', EMPIRE_GOALS_API: 'https://cells.example/v1/goals',
  EMPIRE_CELL_TOKEN: 'made-up',
};

describe('wakeCells', () => {
  beforeEach(() => { vi.resetModules(); });

  it('asks every configured cell for its health once, and again only after a while', async () => {
    const { wakeCells, WAKE_EVERY_MS } = await import('@/lib/cells/wake');
    const fetch = vi.fn(async (_url: unknown, _init?: unknown) => new Response('{}'));
    const run = (now: number) => wakeCells(env, { fetch: fetch as never, now });
    await run(1_000);
    expect(fetch.mock.calls.map((c) => String(c[0])).sort()).toEqual([
      'https://cells.example/v1/decisions/health', 'https://cells.example/v1/goals/health']);
    await run(1_000 + WAKE_EVERY_MS - 1);
    expect(fetch).toHaveBeenCalledTimes(2);
    await run(1_000 + WAKE_EVERY_MS);
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('never fails the page', async () => {
    const { wakeCells } = await import('@/lib/cells/wake');
    await expect(wakeCells(env, { fetch: (async () => { throw new Error('down'); }) as never })).resolves.toBeUndefined();
  });

  it('is for a page that opens, not for a move between pages', async () => {
    const { isPageOpen } = await import('@/lib/cells/wake');
    expect(isPageOpen(new Headers({ 'sec-fetch-dest': 'document' }))).toBe(true);
    expect(isPageOpen(new Headers({ 'sec-fetch-dest': 'empty' }))).toBe(false);
    expect(isPageOpen(new Headers())).toBe(false);
  });

  it('does nothing without configured cells', async () => {
    const { wakeCells } = await import('@/lib/cells/wake');
    const fetch = vi.fn();
    await wakeCells({}, { fetch: fetch as never });
    expect(fetch).not.toHaveBeenCalled();
  });
});
