import { createServer } from 'node:http';

import { expect, test } from '@playwright/test';

import { STUB_PORT } from './test-env.mjs';

// Routes that send their own, stricter headers: the site-wide ones in next.config.ts must not replace them.
// A stand-in backend on this machine answers for the Knowledge API (test-env.mjs points the server at it).
let stub;
test.beforeAll(async () => {
  stub = createServer((request, response) => {
    const html = request.url.includes('document');
    response.writeHead(200, { 'Content-Type': html ? 'text/html' : 'application/json' });
    response.end(html ? '<p>made up</p>' : '{"items":[]}');
  });
  await new Promise((done) => stub.listen(STUB_PORT, '127.0.0.1', done));
});
test.afterAll(async () => { await new Promise((done) => stub.close(done)); });

test('a proxied file that is not JSON keeps default-src none, and may not be framed', async ({ request }) => {
  const response = await request.get('/api/knowledge/v1/knowledge/document');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-security-policy'])
    .toBe("default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'");
  expect(response.headers()['x-content-type-options']).toBe('nosniff');
  expect(response.headers()['strict-transport-security']).toBe('max-age=31536000');
});

test('proxied JSON and a refused proxy request may not be framed', async ({ request }) => {
  for (const [path, status] of [['/api/knowledge/v1/knowledge', 200], ['/api/nothing/v1/here', 404]]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(status);
    expect(response.headers()['content-security-policy'], path).toBe("frame-ancestors 'none'");
  }
});

test('the sign-in, callback and sign-out redirects send no referrer', async ({ request, baseURL }) => {
  const calls = [
    ['/api/auth/login', () => request.get('/api/auth/login', { maxRedirects: 0 })],
    ['/api/auth/callback', () => request.get('/api/auth/callback?code=made-up&state=made-up', { maxRedirects: 0 })],
    ['/api/auth/logout', () => request.post('/api/auth/logout', { maxRedirects: 0, headers: { origin: baseURL } })],
  ];
  for (const [path, call] of calls) {
    const response = await call();
    expect(response.status(), path).toBe(303);
    expect(response.headers()['referrer-policy'], path).toBe('no-referrer');
    expect(response.headers()['content-security-policy'], path).toBe("frame-ancestors 'none'");
  }
});
