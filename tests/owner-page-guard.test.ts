import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';
import { parseAst } from 'vitest/node';

const APP_DIR = join(__dirname, '..', 'app');

// The only page allowed to render without the owner guard.
const PUBLIC_PAGES = new Set(['login/page.tsx', 'share/page.tsx']);

// Every route file Next.js can render: page.tsx, page.ts, page.jsx or page.js, at any depth under the app folder.
function findPageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return findPageFiles(full);
    return /^page\.(tsx|ts|jsx|js)$/.test(name) ? [full] : [];
  });
}

type Program = ReturnType<typeof parseAst>;
type Statement = Program['body'][number];

// True when the file has `import { name } from 'from'`, under that same local name.
function importsByName(program: Program, name: string, from: string): boolean {
  return program.body.some(
    (node) =>
      node.type === 'ImportDeclaration' &&
      node.source.value === from &&
      node.specifiers.some(
        (item) =>
          item.type === 'ImportSpecifier' &&
          item.imported.type === 'Identifier' &&
          item.imported.name === name &&
          item.local.name === name,
      ),
  );
}

// How many times an identifier with this name appears anywhere under the node, except where it is only the name of a
// property (`flags.requirePageOwner`, `{ requirePageOwner: true }`), which cannot replace the import.
function countIdentifier(node: unknown, name: string): number {
  if (typeof node !== 'object' || node === null) return 0;
  if ('type' in node && 'computed' in node && !node.computed) {
    if (node.type === 'MemberExpression' && 'object' in node) return countIdentifier(node.object, name);
    if (node.type === 'Property' && 'value' in node) return countIdentifier(node.value, name);
  }
  const self = 'type' in node && node.type === 'Identifier' && 'name' in node && node.name === name ? 1 : 0;
  return Object.values(node).reduce<number>((sum, child) => sum + countIdentifier(child, name), self);
}

// True when a parameter holds code of its own, a default value (`{ data = load() }`) or a computed key
// (`{ [load()]: data }`): it runs before the first statement of the body.
function runsCode(node: unknown): boolean {
  if (typeof node !== 'object' || node === null) return false;
  if ('type' in node && node.type === 'AssignmentPattern') return true;
  if ('computed' in node && node.computed === true) return true;
  return Object.values(node).some(runsCode);
}

// The expression a guard statement evaluates: the statement itself, or the value of `const name = <value>;`
// when that is all the statement declares.
function guardExpression(node: Statement | undefined) {
  if (node?.type === 'ExpressionStatement') return node.expression;
  if (node?.type !== 'VariableDeclaration' || node.kind !== 'const' || node.declarations.length !== 1) return null;
  const [only] = node.declarations;
  return only.id.type === 'Identifier' ? only.init : null;
}

// True for exactly `await requirePageOwner();` or `const session = await requirePageOwner();`: nothing chained to
// the call or combined with it.
function isGuardStatement(node: Statement | undefined): boolean {
  const awaited = guardExpression(node);
  if (awaited?.type !== 'AwaitExpression') return false;
  const call = awaited.argument;
  return (
    call.type === 'CallExpression' &&
    call.callee.type === 'Identifier' &&
    call.callee.name === 'requirePageOwner' &&
    call.arguments.length === 0
  );
}

// True for a page that is only `redirect('/fixed/path')`: it renders no data, so it needs no guard
// (e.g. /today).
function isStaticRedirect(program: Program): boolean {
  if (program.body.length !== 2 || !importsByName(program, 'redirect', 'next/navigation')) return false;
  const page = program.body[1];
  if (page.type !== 'ExportDefaultDeclaration' || page.declaration.type !== 'FunctionDeclaration') return false;
  const { params, body } = page.declaration;
  const only = body?.body[0];
  if (params.length !== 0 || body?.body.length !== 1 || only?.type !== 'ExpressionStatement') return false;
  const call = only.expression;
  if (call.type !== 'CallExpression' || call.callee.type !== 'Identifier' || call.callee.name !== 'redirect') return false;
  const [target] = call.arguments;
  return (
    call.arguments.length === 1 &&
    target.type === 'Literal' &&
    typeof target.value === 'string' &&
    /^\/[\w/-]*$/.test(target.value)
  );
}

// Rule: the file imports requirePageOwner from @/lib/page-auth, and the first statement of its
// default export is exactly `await requirePageOwner();`, alone or kept in one const. Being first, nothing can read data, return
// or throw before it; being exact, its redirect cannot be caught or made conditional. The default
// export must be a function declaration, so its body can be read here.
// Returns a problem description, or null when the page satisfies the rule.
function guardProblem(source: string, file = 'page.tsx'): string | null {
  // `<T>value` is a type assertion in .ts but JSX in .tsx, so the syntax follows the extension.
  const lang = file.endsWith('.ts') ? 'ts' : file.endsWith('.tsx') ? 'tsx' : 'jsx';
  const program = parseAst(source, { lang });
  if (isStaticRedirect(program)) return null;
  if (!importsByName(program, 'requirePageOwner', '@/lib/page-auth')) {
    return 'does not import requirePageOwner from @/lib/page-auth';
  }
  const page = program.body.find((node) => node.type === 'ExportDefaultDeclaration')?.declaration;
  if (!page) return 'has no default export';
  if (page.type !== 'FunctionDeclaration' || page.generator) {
    return 'has a default export that is not a function declaration';
  }
  if (runsCode(page.params)) return 'has a parameter with a default value or computed key, which runs before the guard';
  if (!isGuardStatement(page.body?.body[0])) {
    return 'does not start its default export with the statement `await requirePageOwner();`';
  }
  // Any second mention inside the page could be a parameter or local that replaces the import.
  if (countIdentifier(page, 'requirePageOwner') !== 1) return 'uses the name requirePageOwner again in its default export';
  return null;
}

type GuardFinding = { page: string; problem: string };

// Checks every owner page under appDir (all route files except the public ones) and returns the ones
// that break the rule. Pages are named relative to appDir, e.g. `decisions/[id]/page.tsx`.
function checkOwnerPages(appDir: string): GuardFinding[] {
  return listPages(appDir)
    .filter((page) => !PUBLIC_PAGES.has(page))
    .flatMap((page) => {
      const problem = guardProblem(readFileSync(join(appDir, page), 'utf8'), page);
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
  it('walks nested routes under app/ and excludes only /login and /share', () => {
    expect(allPages).toContain('page.tsx');
    expect(allPages).toContain('decisions/[id]/page.tsx');
    expect(allPages).toContain('login/page.tsx');
    expect(ownerPages).toContain('decisions/[id]/page.tsx');
    expect(ownerPages).not.toContain('login/page.tsx');
    expect(ownerPages.length).toBeGreaterThan(10);
  });

  it.each(ownerPages)('app/%s is guarded', (page) => {
    const problem = guardProblem(readFileSync(join(APP_DIR, page), 'utf8'), page);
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
    write('plain/page.js', unguarded);
    const findings = checkOwnerPages(root);
    expect(findings.map((f) => f.page)).toEqual(['nested/deep/page.tsx', 'plain/page.js', 'raw/page.ts']);
    const message = findings.map((f) => `app/${f.page} ${f.problem}`).join('\n');
    expect(message).toContain('app/nested/deep/page.tsx');
  });

  it.each(['{ data = load() }', 'data = load()', '{ params: { id = load() } }', '{ [load()]: data }'])('rejects a parameter that runs code: %s', (param) => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      `export default async function Page(${param}) { await requirePageOwner(); return null; }`,
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/default value/);
  });

  it('accepts a property that only shares the name of the guard', () => {
    const ok = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { await requirePageOwner(); const o = { requirePageOwner: 1 }; return flags.requirePageOwner + o; }',
    ].join('\n');
    expect(guardProblem(ok)).toBeNull();
    expect(guardProblem(ok.replace('Page()', 'Page({ requirePageOwner })'))).toMatch(/again/);
  });

  it('accepts a page that keeps the session in one const, and nothing looser', () => {
    const page = (first: string) =>
      [
        "import { requirePageOwner } from '@/lib/page-auth';",
        `export default async function Page() { ${first} return null; }`,
      ].join('\n');
    expect(guardProblem(page('const session = await requirePageOwner();'))).toBeNull();
    for (const first of [
      'let session = await requirePageOwner();',
      'const session = requirePageOwner();',
      'const session = await requirePageOwner().catch(() => null);',
      'const session = await requirePageOwner() ?? load();',
      'const data = await load(), session = await requirePageOwner();',
      'const session = await requirePageOwner(), data = await load();',
      'const { id = load() } = await requirePageOwner();',
    ]) {
      expect(guardProblem(page(first)), first).toMatch(/does not start/);
    }
  });

  it('rejects a guard that only appears in a comment', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      '// await requirePageOwner();',
      '/* await requirePageOwner(); */',
      'export default async function Page() { return null; }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
  });

  it('rejects a guard in a comment that follows code without a space', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() {',
      '  const x = 1// await requirePageOwner();',
      '  return x;',
      '}',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
  });

  it('rejects a guard that only appears in a string', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      "export default async function Page() { return 'await requirePageOwner()'; }",
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
  });

  it('keeps the code that follows a // inside a string', () => {
    const ok = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      "export default async function Page() { await requirePageOwner(); const u = 'https://x'; return u; }",
    ].join('\n');
    expect(guardProblem(ok)).toBeNull();
  });

  it('rejects a guard that is only in a helper after the default export', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { return null; }',
      'async function helper() { await requirePageOwner(); }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
  });

  it('rejects a guard that is only in a nested function of the default export', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { async function unused() { await requirePageOwner(); } return null; }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
  });

  it('rejects a guard that is only the body of an unused arrow function', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { const unused = async () => await requirePageOwner(); return null; }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
  });

  it('rejects a guard that runs only on a condition', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { if (process.env.X) await requirePageOwner(); return null; }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
  });

  it('rejects data awaited inside a template literal before the guard', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() {',
      '  const title = `' + '$' + '{await load()}`;',
      '  await requirePageOwner();',
      '  return title;',
      '}',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
  });

  it('rejects a guard that only appears inside a template literal', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { return `' + '$' + '{await requirePageOwner()}`; }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
  });

  it('accepts a guarded page with brackets and words in template text', () => {
    const ok = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() {',
      '  await requirePageOwner();',
      '  const label = `( return await {`;',
      '  return label;',
      '}',
    ].join('\n');
    expect(guardProblem(ok)).toBeNull();
  });

  it('accepts a guarded page with a return type', () => {
    const page = (returnType: string) =>
      [
        "import { requirePageOwner } from '@/lib/page-auth';",
        `export default async function Page(): ${returnType} {`,
        '  await requirePageOwner();',
        '  return null;',
        '}',
        'async function helper() { await load(); }',
      ].join('\n');
    expect(guardProblem(page('Promise<React.ReactNode>'))).toBeNull();
    expect(guardProblem(page('Promise<{ id: string } | null>'))).toBeNull();
    expect(guardProblem(page('{ id: string } | null'))).toBeNull();
  });

  it('still rejects an unguarded page with a return type whose helper has the guard', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page(): Promise<{ id: string } | null> { return null; }',
      'async function helper() { await requirePageOwner(); }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
  });

  it.each([
    'const d = load();',
    'if (process.env.X) { return null; }',
    'const label = (n: number) => { return String(n); };',
  ])('rejects any statement before the guard: %s', (first) => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      `export default async function Page() { ${first} await requirePageOwner(); return null; }`,
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
  });

  it.each([
    'await requirePageOwner().catch(() => null);',
    'await requirePageOwner().then(() => null, () => null);',
    'await requirePageOwner() || null;',
    'await requirePageOwner?.();',
    'try { await requirePageOwner(); } catch {}',
    'requirePageOwner();',
  ])('rejects a guard whose redirect can be lost: %s', (guard) => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      `export default async function Page() { ${guard} return null; }`,
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
  });

  it.each([
    "import { requirePageOwner } from './fake'; const s = \"import { requirePageOwner } from '@/lib/page-auth'\";",
    "import { requirePageOwner } from './fake'; import { requirePageOwner as real } from '@/lib/page-auth';",
    "import { other as requirePageOwner } from '@/lib/page-auth';",
  ])('rejects a requirePageOwner that is not the one from @/lib/page-auth: %s', (head) => {
    const bad = `${head}\nexport default async function Page() { await requirePageOwner(); return null; }`;
    expect(guardProblem(bad)).toMatch(/does not import/);
  });

  it('rejects a parameter or local function that replaces the imported guard', () => {
    const page = (params: string, rest: string) =>
      [
        "import { requirePageOwner } from '@/lib/page-auth';",
        `export default async function Page(${params}) { await requirePageOwner(); return null; ${rest} }`,
      ].join('\n');
    expect(guardProblem(page('{ requirePageOwner }: any', ''))).toMatch(/again/);
    expect(guardProblem(page('', 'async function requirePageOwner() {}'))).toMatch(/again/);
  });

  it('accepts a guarded page with an apostrophe in JSX text', () => {
    const ok = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      "export default async function Page() { await requirePageOwner(); return <p>Don't panic</p>; }",
    ].join('\n');
    expect(guardProblem(ok)).toBeNull();
  });

  it('accepts a guarded page.ts with an angle-bracket type assertion', () => {
    const ok = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { await requirePageOwner(); return <string>String(1); }',
    ].join('\n');
    expect(guardProblem(ok, 'raw/page.ts')).toBeNull();
  });

  it('reports a default export it cannot read instead of passing it', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'async function Page() { await requirePageOwner(); return null; }',
      'export default Page;',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/not a function declaration/);
  });

  it('accepts a guarded page with typed params', () => {
    const ok = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page({ params }: { params: Promise<{ id: string }> }) {',
      '  await requirePageOwner();',
      '  const { id } = await params;',
      '  return id;',
      '}',
    ].join('\n');
    expect(guardProblem(ok)).toBeNull();
  });

  it('rejects a page that loads data before the guard', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { const d = await load(); await requirePageOwner(); return null; }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not start/);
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
