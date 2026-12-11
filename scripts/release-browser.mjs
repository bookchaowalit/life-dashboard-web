import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import dns from 'node:dns';
import { readFile } from 'node:fs/promises';
import { exportPKCS8, generateKeyPair } from 'jose';
import next from 'next';
import { chromium } from 'playwright';
import { accountName, accountsFixture, hosts, identityFixture, localServer, owner } from './release-browser-fixtures.mjs';

const lookup = dns.lookup;

// This process hosts only disposable HTTPS fixtures.
dns.lookup = function fixtureLookup(hostname, ...args) {
  if (hosts.includes(hostname)) return lookup.call(dns, '127.0.0.1', ...args);
  if (['127.0.0.1', '::1', 'localhost'].includes(hostname)) return lookup.call(dns, hostname, ...args);
  queueMicrotask(() => args.at(-1)(Object.assign(new Error('fixture_host_only'), { code: 'ENOTFOUND' })));
};

const pass = name => process.stdout.write(`PASS ${name}\n`);
const getStatus = (page, path) => page.evaluate(async route => (await fetch(route, { cache: 'no-store' })).status, path);
let stage = 'fixture_setup';
const servers = [];
let browser;
let app;

try {
  const [cert, key] = await Promise.all([readFile(process.argv[2]), readFile(process.argv[3])]);
  const tls = { cert, key };
  let handle;
  const web = await localServer(tls, 'owner.release.test', (req, res) => {
    if (handle) return handle(req, res);
    res.writeHead(503).end();
  });
  servers.push(web);
  const clientId = 'owner-web-release';
  const clientSecret = randomBytes(24).toString('base64url');
  const idp = await identityFixture(tls, web.origin, clientId, clientSecret);
  servers.push(idp);
  const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true });
  const accounts = await accountsFixture(tls, web.origin, publicKey);
  servers.push(accounts);
  Object.assign(process.env, {
    SOLO_WEB_PUBLIC_ORIGIN: web.origin,
    SOLO_WEB_OIDC_ISSUER: idp.origin,
    SOLO_WEB_OIDC_CLIENT_ID: clientId,
    SOLO_WEB_OIDC_CLIENT_SECRET: clientSecret,
    SOLO_WEB_OWNER_SUBJECTS: JSON.stringify([owner]),
    SOLO_WEB_SESSION_KEY: randomBytes(32).toString('base64url'),
    SOLO_WEB_SERVICE_PRIVATE_KEY: await exportPKCS8(privateKey),
    ACCOUNTS_API_ORIGIN: accounts.origin,
    ACCOUNTS_API_ALLOW_REMOTE: 'true',
  });

  stage = 'next_start';
  app = next({ dev: false, dir: process.cwd(), hostname: '127.0.0.1', port: web.port });
  await app.prepare();
  handle = app.getRequestHandler();

  stage = 'chromium_launch';
  browser = await chromium.launch({ args: [
    `--host-resolver-rules=${hosts.map(host => `MAP ${host} 127.0.0.1`).join(', ')}`,
    '--no-proxy-server', '--disable-background-networking',
  ] });
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 800 } });
  const origins = new Set([web.origin, idp.origin]);
  let unexpectedRequests = 0;
  await context.route('**/*', route => {
    if (origins.has(new URL(route.request().url()).origin)) return route.continue();
    unexpectedRequests += 1;
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  let browserErrors = 0;
  page.on('pageerror', () => { browserErrors += 1; });

  stage = 'anonymous_guard';
  await page.goto(`${web.origin}/accounts`);
  await page.waitForURL(`${web.origin}/login`);
  assert.equal(await getStatus(page, '/api/accounts/v1/accounts'), 401);
  assert.equal(accounts.authorized(), 0);
  pass(stage);

  stage = 'oidc_owner_login';
  await page.getByRole('link', { name: 'เข้าสู่ระบบ', exact: true }).click();
  await page.waitForURL(`${web.origin}/`);
  await page.getByRole('heading', { name: 'Solo Empire', exact: true }).waitFor();
  assert.equal(idp.issued(), 1);
  assert.equal(await getStatus(page, '/api/auth/session'), 200);
  pass(stage);

  stage = 'signed_accounts_read';
  await page.getByRole('navigation', { name: 'เมนูหลัก' }).getByRole('link', { name: 'บัญชี', exact: true }).click();
  await page.waitForURL(`${web.origin}/accounts`);
  await page.getByText(accountName, { exact: true }).waitFor();
  assert.ok(accounts.authorized() > 0);
  pass(stage);

  stage = 'logout';
  await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).click();
  await page.waitForURL(`${web.origin}/login`);
  assert.equal(await getStatus(page, '/api/auth/session'), 401);
  await page.goto(`${web.origin}/accounts`);
  await page.waitForURL(`${web.origin}/login`);
  assert.equal(browserErrors, 0);
  assert.equal(unexpectedRequests, 0);
  pass(stage);
} catch (error) {
  process.stderr.write(`${stage}: ${error?.name ?? 'Error'}\n`);
  process.exitCode = 1;
} finally {
  await Promise.allSettled([browser?.close(), ...servers.map(server => server.close())]);
  await app?.close();
  dns.lookup = lookup;
}
