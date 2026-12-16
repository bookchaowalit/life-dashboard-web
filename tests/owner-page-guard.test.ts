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

// Every route file Next.js can render: page.tsx, page.ts, page.jsx or page.js, at any depth under the app folder.
function findPageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return findPageFiles(full);
    return /^page\.(tsx|ts|jsx|js)$/.test(name) ? [full] : [];
  });
}

// A `/` opens a regex literal (not a division) when it follows one of these, or starts the file.
const BEFORE_REGEX = '(,=:[!&|?{;+-*%~^';

// Reads the source once and returns it twice, both with comments removed: `code` keeps string and
// regex literals as written, `masked` has the same length with their text blanked, so text inside a
// literal never counts as code. Strings are followed so the // in 'https://x' is not a comment;
// anywhere else `//` starts one, also right after code (`const x = 1// ...`). In a template only
// the text is blanked: what is inside ${...} is code and is read as code.
function scan(source: string): { code: string; masked: string } {
  let code = '';
  let masked = '';
  let last = ''; // last non-space character of code, to tell a regex from a division
  let i = 0;
  const emit = (text: string, hide = false) => {
    code += text;
    masked += hide ? text.replace(/[^\n]/g, ' ') : text;
  };
  // Reads the text of a template up to its closing backtick; i is just past the opening one.
  const readTemplate = () => {
    while (i < source.length) {
      const ch = source[i];
      if (ch === '`') {
        emit(ch);
        i++;
        return;
      }
      if (ch === '$' && source[i + 1] === '{') {
        emit('${');
        i += 2;
        last = '{';
        readCode(true);
        if (i < source.length) emit(source[i++]);
      } else {
        const length = ch === '\\' ? 2 : 1;
        emit(source.slice(i, i + length), true);
        i += length;
      }
    }
  };
  // Reads code to the end of the source, or inside ${...} to the `}` that closes it.
  const readCode = (inTemplate: boolean) => {
    let depth = 0;
    while (i < source.length) {
      const ch = source[i];
      const next = source[i + 1];
      if (inTemplate && ch === '}' && depth === 0) return;
      if (ch === '/' && next === '/') {
        while (i < source.length && source[i] !== '\n') i++;
      } else if (ch === '/' && next === '*') {
        const end = source.indexOf('*/', i + 2);
        i = end === -1 ? source.length : end + 2;
        emit(' ');
      } else if (ch === '`') {
        emit(ch);
        i++;
        readTemplate();
        last = ch;
      } else if (ch === "'" || ch === '"' || (ch === '/' && (last === '' || BEFORE_REGEX.includes(last)))) {
        // A string or regex ends at its unescaped closing character, on the same line.
        let j = i + 1;
        while (j < source.length && source[j] !== ch && source[j] !== '\n') j += source[j] === '\\' ? 2 : 1;
        j = Math.min(j, source.length);
        emit(ch);
        emit(source.slice(i + 1, j), true);
        if (source[j] === ch) emit(source[j++]);
        i = j;
        last = ch;
      } else {
        if (ch === '{') depth++;
        if (ch === '}') depth--;
        emit(ch);
        if (!/\s/.test(ch)) last = ch;
        i++;
      }
    }
  };
  readCode(false);
  return { code, masked };
}

// Index just past the bracket that closes the one at `open`, or -1 when it never closes.
function closingIndex(masked: string, open: number): number {
  let depth = 0;
  for (let i = open; i < masked.length; i++) {
    if ('([{'.includes(masked[i])) depth++;
    else if (')]}'.includes(masked[i]) && --depth === 0) return i + 1;
  }
  return -1;
}

// Index of the `{` that opens a function body, searching from just past its parameter list. A
// return type may come first (`): Promise<{ id: string }> {`): a `{` that belongs to the type sits
// inside <...> or follows a character a type goes on after, and is skipped with its contents.
// Returns -1 when no body is found.
function bodyOpenIndex(masked: string, paramsEnd: number): number {
  let angle = 0;
  let last = '';
  for (let i = paramsEnd; i < masked.length; i++) {
    const ch = masked[i];
    if (/\s/.test(ch)) continue;
    if (ch === '>' && last === '=') continue; // the arrow of a function type: a type still follows
    if (ch === '<') angle++;
    else if (ch === '>') angle--;
    else if (ch === '(' || ch === '[' || ch === '{') {
      if (ch === '{' && angle === 0 && !/[:,|&=]/.test(last)) return i;
      const end = closingIndex(masked, i);
      if (end === -1) return -1;
      i = end - 1;
      last = masked[i];
      continue;
    }
    last = ch;
  }
  return -1;
}

// The text with the bodies of nested functions (`function ... {}` and `=> {}`) taken out, so a
// return or throw inside one of them is not read as leaving the outer function.
function withoutFunctionBodies(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const end = text[i] === '{' && /(=>|\bfunction\b[^{}]*\))\s*$/.test(out) ? closingIndex(text, i) : -1;
    if (end === -1) out += text[i];
    else i = end - 1;
  }
  return out;
}

// Rule: the file imports requirePageOwner from @/lib/page-auth, and inside the body of its default
// export the first await is `await requirePageOwner()`, as a statement of that function itself (not
// of a nested function or block), so no data is read before the guard runs. Code after the default
// export does not count. A default export that is not a plain function declaration is reported,
// because its body cannot be read here.
// Returns a problem description, or null when the page satisfies the rule.
function guardProblem(source: string): string | null {
  const { code, masked } = scan(source);
  if (STATIC_REDIRECT.test(code.trim())) return null;
  if (!/import\s*\{[^}]*\brequirePageOwner\b[^}]*\}\s*from\s*['"]@\/lib\/page-auth['"]/.test(code)) {
    return 'does not import requirePageOwner from @/lib/page-auth';
  }
  const exportAt = masked.search(/\bexport\s+default\b/);
  if (exportAt === -1) return 'has no default export';
  const head = /^export\s+default\s+(?:async\s+)?function\b\s*\w*\s*\(/.exec(masked.slice(exportAt));
  if (!head) return 'has a default export that is not a function declaration';
  const paramsEnd = closingIndex(masked, exportAt + head[0].length - 1);
  const bodyStart = paramsEnd === -1 ? -1 : bodyOpenIndex(masked, paramsEnd);
  const bodyEnd = bodyStart === -1 ? -1 : closingIndex(masked, bodyStart);
  if (bodyEnd === -1) return 'has a default export whose body cannot be read';
  const body = masked.slice(bodyStart + 1, bodyEnd - 1);
  const call = /\bawait\s+requirePageOwner\s*\(\s*\)/.exec(body);
  if (!call) return 'does not await requirePageOwner() in its default export';
  const before = body.slice(0, call.index);
  if (/\bawait\b/.test(before)) return 'awaits something before requirePageOwner()';
  const opened = before.replace(/[^([{]/g, '').length - before.replace(/[^)\]}]/g, '').length;
  if (opened !== 0) return 'awaits requirePageOwner() only inside a nested function or block';
  // The guard must be a statement of its own that always runs: it starts the body or follows a `;`
  // or `}`, so `() => await ...`, `if (x) await ...` and `x || await ...` do not count, and nothing
  // before it may leave the function (a return or throw inside a nested function does not).
  if (!/(^|[;}])\s*$/.test(before)) return 'awaits requirePageOwner() as part of another statement';
  if (/\b(return|throw)\b/.test(withoutFunctionBodies(before))) return 'can return or throw before requirePageOwner()';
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
    write('plain/page.js', unguarded);
    const findings = checkOwnerPages(root);
    expect(findings.map((f) => f.page)).toEqual(['nested/deep/page.tsx', 'plain/page.js', 'raw/page.ts']);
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

  it('rejects a guard in a comment that follows code without a space', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() {',
      '  const x = 1// await requirePageOwner();',
      '  return x;',
      '}',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not await/);
  });

  it('rejects a guard that only appears in a string', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      "export default async function Page() { return 'await requirePageOwner()'; }",
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not await/);
  });

  it('keeps the code that follows a // inside a string', () => {
    const ok = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      "export default async function Page() { const u = 'https://x'; await requirePageOwner(); return u; }",
    ].join('\n');
    expect(guardProblem(ok)).toBeNull();
  });

  it('rejects a guard that is only in a helper after the default export', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { return null; }',
      'async function helper() { await requirePageOwner(); }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/does not await/);
  });

  it('rejects a guard that is only in a nested function of the default export', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { async function unused() { await requirePageOwner(); } return null; }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/nested/);
  });

  it('rejects a guard that is only the body of an unused arrow function', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { const unused = async () => await requirePageOwner(); return null; }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/another statement/);
  });

  it('rejects a guard that runs only on a condition', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { if (process.env.X) await requirePageOwner(); return null; }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/another statement/);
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
    expect(guardProblem(bad)).toMatch(/before/);
  });

  it('rejects a guard that only appears inside a template literal', () => {
    const bad = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() { return `' + '$' + '{await requirePageOwner()}`; }',
    ].join('\n');
    expect(guardProblem(bad)).toMatch(/nested function or block/);
  });

  it('accepts a guarded page with brackets and words in template text before the guard', () => {
    const ok = [
      "import { requirePageOwner } from '@/lib/page-auth';",
      'export default async function Page() {',
      '  const label = `( return await {`;',
      '  await requirePageOwner();',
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
    expect(guardProblem(bad)).toMatch(/does not await/);
  });

  it('accepts a return inside a helper declared before the guard, not one of the page itself', () => {
    const page = (first: string) =>
      [
        "import { requirePageOwner } from '@/lib/page-auth';",
        'export default async function Page() {',
        first,
        '  await requirePageOwner();',
        '  return null;',
        '}',
      ].join('\n');
    expect(guardProblem(page('  const label = (n: number) => { return String(n); };'))).toBeNull();
    expect(guardProblem(page('  function label(n: number) { return String(n); }'))).toBeNull();
    expect(guardProblem(page('  if (process.env.X) { return null; }'))).toMatch(/return or throw/);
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
