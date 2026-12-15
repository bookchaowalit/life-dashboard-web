import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

const APP_DIR = join(__dirname, '..', 'app');

// The only page allowed to render without the owner guard.
const PUBLIC_PAGES = new Set(['login/page.tsx']);

// A page that only redirects to a fixed path renders no data, so it needs no guard (e.g. /today).
const STATIC_REDIRECT =
  /^import \{ redirect \} from 'next\/navigation';\s*export default function \w+\(\)\s*\{\s*redirect\('\/[\w/-]*'\);\s*\}$/;

// Every route file Next.js can render: page.tsx, page.ts or page.jsx, at any depth under the app folder.
function findPageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return findPageFiles(full);
    return /^page\.(tsx|ts|jsx)$/.test(name) ? [full] : [];
  });
}

// Removes block and line comments, so a commented-out guard does not count. A `//` starts a comment
// only at a line start or after whitespace or ;{} (so the // in an https:// string is kept).
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}])\/\/[^\n]*/g, '$1');
}

// Rule: the file imports requirePageOwner from @/lib/page-auth, and inside its default export the
// first await is `await requirePageOwner()`, so no data is read before the guard runs.
// Returns a problem description, or null when the page satisfies the rule.
function guardProblem(source: string): string | null {
  const code = stripComments(source).trim();
  if (STATIC_REDIRECT.test(code)) return null;
  if (!/import\s*\{[^}]*\brequirePageOwner\b[^}]*\}\s*from\s*['"]@\/lib\/page-auth['"]/.test(code)) {
    return 'does not import requirePageOwner from @/lib/page-auth';
  }
  const exportAt = code.search(/\bexport\s+default\b/);
  if (exportAt === -1) return 'has no default export';
  const body = code.slice(exportAt);
  const call = /\bawait\s+requirePageOwner\s*\(\s*\)/.exec(body);
  if (!call) return 'does not await requirePageOwner() in its default export';
  if (/\bawait\b/.test(body.slice(0, call.index))) return 'awaits something before requirePageOwner()';
  return null;
}

type GuardFinding = { page: string; problem: string };

// Checks every owner page under appDir (all route files except the public ones) and returns the ones
// that break the rule. Pages are named relative to appDir, e.g. `decisions/[id]/page.tsx`.
function checkOwnerPages(appDir: string): GuardFinding[] {
  return listPages(appDir)
    .filter((page) => !PUBLIC_PAGES.has(page))
    .flatMap((page) => {
      const problem = guardProblem(readFileSync(join(appDir, page), 'utf8'));
      return problem ? [{ page, problem }] : [];
    });
}

function listPages(appDir: string): string[] {
  return findPageFiles(appDir)
    .map((file) => relative(appDir, file).split(sep).join('/'))
    .sort();
}

const allPages = listPages(APP_DIR);
const ownerPages = allPages.filter((page) => !PUBLIC_PAGES.has(page));

describe('owner pages call requirePageOwner()', () => {
  it('walks nested routes under app/ and excludes only /login', () => {
    expect(allPages).toContain('page.tsx');
    expect(allPages).toContain('decisions/[id]/page.tsx');
    expect(allPages).toContain('login/page.tsx');
    expect(ownerPages).toContain('decisions/[id]/page.tsx');
    expect(ownerPages).not.toContain('login/page.tsx');
    expect(ownerPages.length).toBeGreaterThan(10);
  });

  it.each(ownerPages)('app/%s is guarded', (page) => {
    const problem = guardProblem(readFileSync(join(APP_DIR, page), 'utf8'));
    expect(problem, `app/${page} ${problem}`).toBeNull();
  });

  it('keeps /login public', () => {
    const src = readFileSync(join(APP_DIR, 'login', 'page.tsx'), 'utf8');
    expect(src).not.toMatch(/requirePageOwner/);
  });
});

describe('checker on fixture directories', () => {
  const root = mkdtempSync(join(tmpdir(), 'owner-guard-'));
  const write = (rel: string, source: string) => {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), source);
  };
  const guarded = [
    "import { requirePageOwner } from '@/lib/page-auth';",
    'export default async function Page() { await requirePageOwner(); return null; }',
  ].join('\n');
  const unguarded = 'export default async function Page() { const d = await load(); return d; }';

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('names a page without the guard by its file, at any depth, and skips /login', () => {
    write('ok/page.tsx', guarded);
    write('nested/deep/page.tsx', unguarded);
    write('login/page.tsx', unguarded);
    write('raw/page.ts', unguarded);
    const findings = checkOwnerPages(root);
    expect(findings.map((f) => f.page)).toEqual(['nested/deep/page.tsx', 'raw/page.ts']);
    const message = findings.map((f) => `app/${f.page} ${f.problem}`).join('\n');
    expect(message).toContain('app/nested/deep/page.tsx');
  });

  it('rejects a guard that only appears in a comment', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      '// await requirePageOwner();',
      '/* await requirePageOwner(); */',
      'export default async function Page() { return null; }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not await/);
  });

  it('rejects a page that loads data before the guard', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { const d = await load(); await requirePageOwner(); return null; }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/before/);
  });

  it('does not exempt a redirect that also loads data', () => {
    const bad = [
      "import { redirect } from 'next/navigation';",
      "export default async function P() { await load(); redirect('/x'); }",
    ].join('\n');
    expect(guardProblem(bad)).not.toBeNull();
  });

  it('accepts a static redirect page that reads no data', () => {
    const redirectOnly = [
      "import { redirect } from 'next/navigation';",
      "export default function Today() { redirect('/tasks'); }",
    ].join('\n');
    expect(guardProblem(redirectOnly)).toBeNull();
  });
});
