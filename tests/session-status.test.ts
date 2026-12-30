import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as sessionGET } from '../app/api/auth/session/route';
import { SESSION_COOKIE, SESSION_SECONDS, createOwnerSession } from '../lib/auth';

// FL-005 (GET /api/auth/session) and FL-014 (the old /today link). All values are made up.
const ORIGIN = 'https://solo.example';
const owner = 'test-owner';
const now = () => Math.floor(Date.now() / 1000);
const env: Record<string, string> = {
  NODE_ENV: 'production', SOLO_WEB_PUBLIC_ORIGIN: ORIGIN,
  SOLO_WEB_OIDC_ISSUER: 'https://issuer.example', SOLO_WEB_OIDC_CLIENT_ID: 'test-client', SOLO_WEB_OIDC_CLIENT_SECRET: 'test-only',
  SOLO_WEB_OWNER_SUBJECTS: JSON.stringify([owner]), SOLO_WEB_SESSION_KEY: Buffer.alloc(32, 7).toString('base64url'),
};

const ask = (headers: Record<string, string>, method = 'GET') =>
  sessionGET(new NextRequest(`${ORIGIN}/api/auth/session`, { method, headers: { host: 'solo.example', ...headers } }));
const withCookie = (value: string) => ({ cookie: `${SESSION_COOKIE}=${value}` });

beforeEach(() => { for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value); });
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

describe('FL-005 session status', () => {
  it('answers 200 authenticated:true for a valid session cookie, never cached', async () => {
    const { value } = await createOwnerSession(owner, now() + 600, ORIGIN, env);
    const response = await ask(withCookie(value));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ authenticated: true });
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('answers 401 authenticated:false when there is no cookie', async () => {
    const response = await ask({});
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ authenticated: false });
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('answers 401 for a changed, empty or unrelated cookie value', async () => {
    const { value } = await createOwnerSession(owner, now() + 600, ORIGIN, env);
    for (const bad of [`${value}x`, `x${value}`, '', 'not-a-session']) {
      const response = await ask(withCookie(bad));
      expect(response.status, bad).toBe(401);
      expect(await response.json()).toEqual({ authenticated: false });
    }
  });

  it('answers 401 once the session has expired', async () => {
    const { value } = await createOwnerSession(owner, now() + 30, ORIGIN, env);
    expect((await ask(withCookie(value))).status).toBe(200);
    vi.useFakeTimers({ now: Date.now() + (SESSION_SECONDS + 1) * 1000, toFake: ['Date'] });
    expect((await ask(withCookie(value))).status).toBe(401);
  });

  it('answers 401 when the owner was removed from the allowed list after the session was made', async () => {
    const { value } = await createOwnerSession(owner, now() + 600, ORIGIN, env);
    vi.stubEnv('SOLO_WEB_OWNER_SUBJECTS', JSON.stringify(['someone-else']));
    expect((await ask(withCookie(value))).status).toBe(401);
  });

  it('answers 401 while sign-in is not set up, even with a cookie from before', async () => {
    const { value } = await createOwnerSession(owner, now() + 600, ORIGIN, env);
    vi.stubEnv('SOLO_WEB_SESSION_KEY', '');
    const response = await ask(withCookie(value));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ authenticated: false });
  });

  it('refuses a host that is not allowed with 403 and gives no answer about the session', async () => {
    const { value } = await createOwnerSession(owner, now() + 600, ORIGIN, env);
    const response = await sessionGET(new NextRequest('https://evil.example/api/auth/session', { headers: { host: 'evil.example', ...withCookie(value) } }));
    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.authenticated).toBeUndefined();
    expect(body.error.code).toBe('host_not_allowed');
  });

  it('does not trust a forwarded host', async () => {
    const response = await sessionGET(new NextRequest('https://evil.example/api/auth/session', { headers: { host: 'evil.example', 'x-forwarded-host': 'solo.example' } }));
    expect(response.status).toBe(403);
  });

  it('only exposes a read (GET) and runs on the Node runtime', async () => {
    const route = await import('../app/api/auth/session/route');
    expect(Object.keys(route).filter((name) => /^[A-Z]+$/.test(name))).toEqual(['GET']);
    expect(route.runtime).toBe('nodejs');
  });

  it('never echoes the cookie or any owner id back', async () => {
    const { value } = await createOwnerSession(owner, now() + 600, ORIGIN, env);
    const response = await ask(withCookie(value));
    const raw = JSON.stringify(await response.json()) + [...response.headers.entries()].join(';');
    expect(raw).not.toContain(value);
    expect(raw).not.toContain(owner);
    expect(response.headers.get('set-cookie')).toBeNull();
  });
});

describe('FL-014 old /today link', () => {
  it('redirects to /tasks and reads no data itself', async () => {
    const redirect = vi.fn(() => { throw new Error('NEXT_REDIRECT'); });
    vi.resetModules();
    vi.doMock('next/navigation', () => ({ redirect }));
    const page = (await import('../app/today/page')).default;
    expect(() => page()).toThrow('NEXT_REDIRECT');
    expect(redirect).toHaveBeenCalledTimes(1);
    expect(redirect).toHaveBeenCalledWith('/tasks');
    vi.doUnmock('next/navigation');
  });

  it('lands on a page that exists and checks the session itself (the target keeps the guard)', async () => {
    const { readFileSync, existsSync } = await import('node:fs');
    expect(existsSync('app/tasks/page.tsx')).toBe(true);
    expect(readFileSync('app/tasks/page.tsx', 'utf8')).toMatch(/await requirePageOwner\(\)/);
  });

  it('has no guard of its own on purpose: it imports nothing but redirect', async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync('app/today/page.tsx', 'utf8');
    expect(source.match(/^import .*$/gm)).toEqual(["import { redirect } from 'next/navigation';"]);
    expect(source).not.toMatch(/fetch|process\.env|cookies\(/);
  });
});
