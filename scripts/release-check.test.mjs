import assert from 'node:assert/strict';
import test from 'node:test';
import { buildReport, offlineEnv, nodeTestCount, vitestEvidence } from './release-check.mjs';

const file = (name, statuses) => ({
  name, assertionResults: statuses.map(status => ({ status })),
});

test('Vitest evidence requires execution including the installed Python parity cases', () => {
  const result = vitestEvidence({ testResults: [
    file('/work/tests/auth.test.ts', ['passed', 'passed']),
    file('/work/tests/service-auth-parity.test.ts', ['passed']),
  ] });
  assert.deepEqual(result, { unitPassed: true, unitTests: 2, parityPassed: true, parityTests: 1 });
  const skipped = vitestEvidence({ testResults: [
    file('/work/tests/auth.test.ts', ['passed']),
    file('/work/tests/service-auth-parity.test.ts', ['skipped']),
  ] });
  assert.equal(skipped.parityPassed, false);
  assert.equal(skipped.unitPassed, true);
  assert.equal(vitestEvidence({ testResults: [] }).unitPassed, false);
  assert.equal(vitestEvidence({ testResults: [file('/work/tests/auth.test.ts', ['failed'])] }).unitPassed, false);
});

test('native script test evidence rejects skips and silent success', () => {
  assert.equal(nodeTestCount('# tests 3\n# pass 3\n# fail 0\n# skipped 0\n# todo 0\n# cancelled 0\n'), 3);
  assert.equal(nodeTestCount('# tests 3\n# pass 2\n# fail 0\n# skipped 1\n# todo 0\n# cancelled 0\n'), null);
  assert.equal(nodeTestCount('OK'), null);
});

test('release evidence fails whenever any required phase is absent or incomplete', () => {
  const checks = { typecheck: 'passed', unit: 'passed', 'auth-parity': 'passed', build: 'passed', browser: 'passed' };
  assert.equal(buildReport(checks).status, 'passed');
  for (const phase of Object.keys(checks)) {
    const { [phase]: omitted, ...partial } = checks;
    assert.equal(omitted, 'passed');
    assert.equal(buildReport(partial).status, 'failed');
    assert.equal(buildReport({ ...checks, [phase]: 'skipped' }).status, 'failed');
  }
});

test('release child processes inherit tool paths without live application credentials', () => {
  const child = offlineEnv('/temporary/release', {
    PATH: '/test/bin', SERVICE_AUTH_PYTHON: '/test/python', PLAYWRIGHT_BROWSERS_PATH: '/test/browser',
    SOLO_WEB_SESSION_KEY: 'synthetic-parent-value', ACCOUNTS_API_ORIGIN: 'https://example.test',
    NODE_OPTIONS: '--require external', NEXT_PUBLIC_POSTHOG_KEY: 'synthetic-analytics',
  });
  assert.equal(child.HOME, '/temporary/release');
  assert.equal(child.SERVICE_AUTH_PYTHON, '/test/python');
  assert.equal(child.PLAYWRIGHT_BROWSERS_PATH, '/test/browser');
  for (const field of ['SOLO_WEB_SESSION_KEY', 'ACCOUNTS_API_ORIGIN', 'NODE_OPTIONS', 'NEXT_PUBLIC_POSTHOG_KEY']) {
    assert.equal(child[field], undefined);
  }
});
