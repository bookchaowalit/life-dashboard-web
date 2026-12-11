import { spawn } from 'node:child_process';
import { constants } from 'node:fs';
import { copyFile, cp, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const PHASES = ['typecheck', 'unit', 'auth-parity', 'build', 'browser'];
const UNIT_PAYLOAD_LIMIT = 8 * 1024 * 1024;

export function offlineEnv(home, source = process.env) {
  const env = {};
  for (const key of ['PATH', 'LANG', 'LC_ALL', 'TZ', 'SYSTEMROOT', 'WINDIR', 'COMSPEC',
    'PATHEXT', 'LD_LIBRARY_PATH', 'SERVICE_AUTH_PYTHON', 'PLAYWRIGHT_BROWSERS_PATH']) {
    if (source[key] !== undefined) env[key] = source[key];
  }
  return {
    ...env, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, XDG_CACHE_HOME: join(home, 'cache'),
    PLAYWRIGHT_BROWSERS_PATH: env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), '.cache', 'ms-playwright'),
    TMPDIR: tmpdir(), CI: '1', NEXT_TELEMETRY_DISABLED: '1', PYTHONNOUSERSITE: '1', FORCE_COLOR: '0',
  };
}

function completeVitestFile(file) {
  return Array.isArray(file.assertionResults) && file.assertionResults.length > 0 &&
    file.assertionResults.every(result => result.status === 'passed');
}

export function vitestEvidence(report) {
  const files = Array.isArray(report?.testResults) ? report.testResults : [];
  const parity = files.filter(file => basename(file.name || '') === 'service-auth-parity.test.ts');
  const unit = files.filter(file => !parity.includes(file));
  const assertions = suite => suite.flatMap(file => Array.isArray(file.assertionResults) ? file.assertionResults : []);
  const completed = suite => suite.length > 0 && suite.every(completeVitestFile);
  return { unitPassed: completed(unit), unitTests: assertions(unit).length,
    parityPassed: completed(parity), parityTests: assertions(parity).length };
}

export function nodeTestCount(stdout) {
  const counts = new Map([...stdout.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)\s*$/gm)]
    .map(([, key, value]) => [key, Number(value)]));
  const total = counts.get('tests');
  return total > 0 && total === counts.get('pass') &&
    ['fail', 'cancelled', 'skipped', 'todo'].every(key => counts.get(key) === 0) ? total : null;
}

export function buildReport(checks, evidence = {}, failures = {}) {
  const phases = Object.fromEntries(PHASES.map(name => [name, checks[name] ?? 'not_run']));
  return {
    status: Object.values(phases).every(result => result === 'passed') ? 'passed' : 'failed',
    scope: 'owner-web-local-release', phases, evidence, failures,
  };
}

function run(command, args, { cwd, env, timeout = 120_000 }) {
  return new Promise(resolve => {
    const child = spawn(command, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let failure;
    const timer = setTimeout(() => { failure = 'timeout'; child.kill('SIGKILL'); }, timeout);
    const capture = (current, chunk) => {
      if (current.length + chunk.length > UNIT_PAYLOAD_LIMIT) {
        failure = 'output_limit';
        child.kill('SIGKILL');
        return current;
      }
      return current + chunk.toString();
    };
    child.stdout.on('data', chunk => { stdout = capture(stdout, chunk); });
    child.stderr.on('data', chunk => { stderr = capture(stderr, chunk); });
    child.on('error', () => { failure = 'command_unavailable'; });
    child.on('close', code => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, failure: failure ?? (code !== 0 ? 'command_failed' : undefined) });
    });
  });
}

async function stageProject(source, cwd, env) {
  const files = await run('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: source, env });
  if (files.failure) throw new Error('source_inventory_unavailable');
  for (const relative of new Set(files.stdout.split('\0').filter(Boolean))) {
    const parts = relative.split('/');
    if (isAbsolute(relative) || parts.some(part => part === '..' || part.startsWith('.env') || part === '.npmrc')) continue;
    const path = join(source, relative);
    const stat = await lstat(path).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (!stat) continue;
    if (!stat.isFile() || await realpath(path) !== path) throw new Error('source_is_not_regular_file');
    const target = join(cwd, relative);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(path, target, constants.COPYFILE_FICLONE);
  }
  // Turbopack resolves with the staged project as its root.
  await cp(join(source, 'node_modules'), join(cwd, 'node_modules'), {
    recursive: true, mode: constants.COPYFILE_FICLONE, verbatimSymlinks: true,
  });
}

function executable(cwd, name) {
  return join(cwd, 'node_modules', '.bin', name);
}

async function readJson(path) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch { return null; }
}

function isChildSuccess(result) {
  return !result.failure && result.code === 0;
}

function noteFailure(result, phase, failures, jsonOnly, fallback) {
  failures[phase] = result.failure ?? fallback;
  if (!jsonOnly) {
    process.stderr.write(`${phase}: ${failures[phase]}\n`);
    process.stderr.write(result.stderr.trim() ? `${result.stderr.trim().slice(-1600)}\n` : '');
  }
}

async function runRelease(jsonOnly) {
  const scratch = await mkdtemp(join(tmpdir(), 'owner-web-release-'));
  const cwd = join(scratch, 'source');
  const home = join(scratch, 'home');
  const env = offlineEnv(home);
  const checks = {};
  const evidence = {};
  const failures = {};
  try {
    await mkdir(home);
    await mkdir(cwd);
    await stageProject(root, cwd, env);
    const next = executable(cwd, 'next');
    const get = (command, args, extras = {}) => run(command, args, { cwd, env, ...extras });
    const types = await get(next, ['typegen']);
    const typecheck = isChildSuccess(types) ? await get(executable(cwd, 'tsc'), ['--noEmit']) : types;
    checks.typecheck = isChildSuccess(typecheck) ? 'passed' : 'failed';
    if (checks.typecheck === 'failed') noteFailure(typecheck, 'typecheck', failures, jsonOnly, 'typecheck_failed');

    const vitestReport = join(scratch, 'vitest.json');
    const vitest = await get(executable(cwd, 'vitest'), ['run', '--reporter=json', '--outputFile', vitestReport]);
    const vitestOutput = await readJson(vitestReport);
    const unit = vitestEvidence(vitestOutput);
    const scriptTests = (await readdir(join(cwd, 'scripts'))).filter(name => name.endsWith('.test.mjs')).sort();
    const native = scriptTests.length > 0
      ? await get(process.execPath, ['--test', '--test-reporter=tap', ...scriptTests.map(name => `scripts/${name}`)])
      : { failure: 'script_tests_missing', stdout: '', stderr: '' };
    const scriptCount = nodeTestCount(native.stdout);
    const vitestExited = !['timeout', 'output_limit', 'command_unavailable'].includes(vitest.failure);
    checks.unit = unit.unitPassed && isChildSuccess(vitest) && isChildSuccess(native) && scriptCount > 0 ? 'passed' : 'failed';
    checks['auth-parity'] = unit.parityPassed && vitestExited ? 'passed' : 'failed';
    evidence.vitest_tests = unit.unitTests;
    evidence.script_tests = scriptCount ?? 0;
    evidence.auth_parity_tests = unit.parityTests;
    if (Array.isArray(vitestOutput?.testResults)) {
      const affected = vitestOutput.testResults.filter(file => !completeVitestFile(file) && typeof file.name === 'string');
      if (affected.length > 0) evidence.vitest_issue_files = affected.map(file => basename(file.name));
    }
    if (checks.unit === 'failed') noteFailure(isChildSuccess(native) ? vitest : native, 'unit', failures, jsonOnly, 'unit_evidence_incomplete');
    if (checks['auth-parity'] === 'failed') failures['auth-parity'] = env.SERVICE_AUTH_PYTHON ? 'python_parity_incomplete' : 'python_parity_dependency_missing';

    const build = await get(next, ['build'], { timeout: 240_000 });
    checks.build = isChildSuccess(build) ? 'passed' : 'failed';
    if (checks.build === 'failed') noteFailure(build, 'build', failures, jsonOnly, 'build_failed');
    if (checks.build === 'passed') {
      const cert = join(scratch, 'release.crt');
      const key = join(scratch, 'release.key');
      const tls = await get('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes',
        '-days', '1', '-subj', '/CN=owner.release.test',
        '-addext', 'subjectAltName=DNS:owner.release.test,DNS:identity.release.test,DNS:accounts.release.test',
        '-keyout', key, '-out', cert], { timeout: 20_000 });
      const browser = isChildSuccess(tls) ? await get(process.execPath, ['scripts/release-browser.mjs', cert, key], {
        env: { ...env, NODE_EXTRA_CA_CERTS: cert, NODE_ENV: 'production' }, timeout: 90_000,
      }) : tls;
      const journeys = browser.stdout.split(/\r?\n/).filter(line => line.startsWith('PASS ')).map(line => line.slice(5));
      const required = ['anonymous_guard', 'oidc_owner_login', 'signed_accounts_read', 'logout'];
      checks.browser = isChildSuccess(browser) && required.every(journey => journeys.includes(journey)) ? 'passed' : 'failed';
      evidence.browser_journeys = journeys;
      if (checks.browser === 'failed') noteFailure(browser, 'browser', failures, jsonOnly, 'browser_evidence_incomplete');
    }
  } catch (error) {
    failures.setup = error instanceof Error && /^source_/.test(error.message) ? error.message : 'release_fixture_unavailable';
    if (!jsonOnly) process.stderr.write(`${failures.setup}\n`);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
  return buildReport(checks, evidence, failures);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const result = args.some(arg => arg !== '--json')
    ? buildReport({}, {}, { setup: 'invalid_cli_arguments' })
    : await runRelease(args.includes('--json'));
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  process.exitCode = result.status === 'passed' ? 0 : 1;
}
