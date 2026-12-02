import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:https';
import { exportJWK, generateKeyPair, jwtVerify, SignJWT } from 'jose';

export const owner = 'release-fixture-owner';
export const accountName = 'Release fixture account';
export const hosts = ['owner.release.test', 'identity.release.test', 'accounts.release.test'];

const json = (res, body, status = 200) => {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};

export async function localServer(tls, host, dispatch) {
  const server = createServer(tls, (req, res) => {
    Promise.resolve().then(() => dispatch(req, res)).catch(() => {
      if (!res.headersSent) json(res, { error: 'fixture_request_failed' }, 500);
      else res.destroy();
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  return {
    port, origin: `https://${host}:${port}`,
    close: () => new Promise(resolve => {
      server.close(() => resolve());
      server.closeAllConnections();
    }),
  };
}

async function readForm(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk.toString();
    if (body.length > 4096) throw new Error('fixture_request_too_large');
  }
  return new URLSearchParams(body);
}

export async function identityFixture(tls, webOrigin, clientId, clientSecret) {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), alg: 'RS256', use: 'sig', kid: 'release-identity-key' };
  const authorizePath = '/authorize';
  const tokenPath = '/token';
  const callback = `${webOrigin}/api/auth/callback`;
  const grants = new Map();
  let issued = 0;
  const server = await localServer(tls, 'identity.release.test', async (req, res) => {
    const { origin } = server;
    const { pathname, searchParams } = new URL(req.url, origin);
    if (req.method === 'GET' && pathname === '/.well-known/openid-configuration') {
      return json(res, {
        issuer: origin, authorization_endpoint: origin + authorizePath, token_endpoint: origin + tokenPath,
        jwks_uri: `${origin}/jwks`, response_types_supported: ['code'], grant_types_supported: ['authorization_code'],
        subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['RS256'],
        token_endpoint_auth_methods_supported: ['client_secret_basic', 'client_secret_post'],
        code_challenge_methods_supported: ['S256'],
      });
    }
    if (req.method === 'GET' && pathname === '/jwks') return json(res, { keys: [jwk] });
    if (req.method === 'GET' && pathname === authorizePath) {
      const state = searchParams.get('state');
      const nonce = searchParams.get('nonce');
      const challenge = searchParams.get('code_challenge');
      if (searchParams.get('client_id') !== clientId || searchParams.get('redirect_uri') !== callback ||
          searchParams.get('response_type') !== 'code' || searchParams.get('code_challenge_method') !== 'S256' ||
          !searchParams.get('scope')?.split(' ').includes('openid') || !state || !nonce || !challenge) {
        return json(res, { error: 'invalid_request' }, 400);
      }
      const code = randomBytes(16).toString('base64url');
      grants.set(code, { nonce, challenge });
      const next = new URL(callback);
      next.searchParams.set('code', code);
      next.searchParams.set('state', state);
      res.writeHead(302, { Location: next.href });
      return res.end();
    }
    if (req.method === 'POST' && pathname === tokenPath) {
      const form = await readForm(req);
      const basic = `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`;
      if (req.headers.authorization !== basic &&
          !(form.get('client_id') === clientId && form.get('client_secret') === clientSecret)) {
        return json(res, { error: 'invalid_client' }, 401);
      }
      const code = form.get('code');
      const grant = grants.get(code);
      const challenge = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url');
      if (form.get('grant_type') !== 'authorization_code' || form.get('redirect_uri') !== callback ||
          !grant || grant.challenge !== challenge) return json(res, { error: 'invalid_grant' }, 400);
      grants.delete(code);
      const idToken = await new SignJWT({ nonce: grant.nonce }).setProtectedHeader({ alg: 'RS256', kid: jwk.kid })
        .setIssuer(origin).setAudience(clientId).setSubject(owner).setIssuedAt().setExpirationTime('5m').sign(privateKey);
      issued += 1;
      return json(res, { access_token: randomBytes(16).toString('base64url'), token_type: 'Bearer', expires_in: 300, id_token: idToken });
    }
    return json(res, { error: 'not_found' }, 404);
  });
  return { ...server, issued: () => issued };
}

export async function accountsFixture(tls, webOrigin, publicKey) {
  let authorized = 0;
  const server = await localServer(tls, 'accounts.release.test', async (req, res) => {
    if (req.method !== 'GET' || new URL(req.url, server.origin).pathname !== '/api/v1/accounts') {
      return json(res, { error: 'not_found' }, 404);
    }
    try {
      const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '';
      const { payload } = await jwtVerify(token, publicKey, {
        issuer: webOrigin, audience: 'accounts-api', subject: owner, algorithms: ['RS256'],
      });
      if (payload.tenant_id !== 'owner' || payload.scope !== 'accounts:read') return json(res, { error: 'denied' }, 403);
    } catch {
      return json(res, { error: 'authentication_required' }, 401);
    }
    authorized += 1;
    const count = value => ({ value, count: 1 });
    return json(res, {
      schema_version: 'solo-empire.accounts.v1', generated_at: '2026-01-01T00:00:00Z',
      source: { path: 'fixture', updated: null, modified_at: '2026-01-01T00:00:00Z', status_definitions: [] },
      summary: { accounts_total: 1, accounts_matched: 1, groups: 1, platforms: 1, active: 1, needs_attention: 0 },
      signals: { statuses: [count('active')], platforms: [count('Fixture')], kinds: [count('existing')] },
      anonymous: { isolation_required: false, identities: 0, platform_slots: 0, by_status: [] },
      groups: [{ id: 'release', kind: 'existing', label: 'Release fixture', description: '', privacy: null,
        face_visible: null, account_count: 1 }],
      accounts: [{ group_id: 'release', group_kind: 'existing', platform: 'Fixture', name: accountName,
        purpose: 'Synthetic browser verification', status: 'active', face_visible: null, evidence: null }],
    });
  });
  return { ...server, authorized: () => authorized };
}
