import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import ShellNav from '@/components/shell-nav';
import { MODULES, VISIBLE_MODULES } from '@/lib/modules';
import { describe as describeModule, groupedModules, NAV_GROUPS, QUICK_IDS } from '@/lib/nav-groups';

const pathname = vi.hoisted(() => ({ value: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.value }));

// Owner pages are behind a login, so the visual gate cannot see the nav there.
describe('ShellNav', () => {
  it('renders a link for every visible module', () => {
    pathname.value = '/';
    const html = renderToStaticMarkup(<ShellNav />);
    expect(VISIBLE_MODULES.length).toBeGreaterThan(0);
    for (const module of VISIBLE_MODULES) {
      expect(html).toContain(`href="${module.href}"`);
      expect(html).toContain(module.label);
    }
  });

  it('shows the logout button except on /login', () => {
    pathname.value = '/';
    expect(renderToStaticMarkup(<ShellNav />)).toContain('ออกจากระบบ');
    pathname.value = '/login';
    expect(renderToStaticMarkup(<ShellNav />)).not.toContain('ออกจากระบบ');
  });

  it('/login: brand only, no module links, no logout', () => {
    pathname.value = '/login';
    const html = renderToStaticMarkup(<ShellNav />);
    expect(html).toContain('Solo Empire');
    expect(html).not.toContain('<ul');
    expect(html).not.toContain('↗');
    expect(html).not.toContain('/api/auth/logout');
  });

  it('/tasks: module links and logout are shown', () => {
    pathname.value = '/tasks';
    const html = renderToStaticMarkup(<ShellNav />);
    expect(html).toContain('Solo Empire');
    expect(html).toContain('<ul');
    expect(html).toContain('/api/auth/logout');
  });
});

describe('navigation groups', () => {
  it('puts every visible module in exactly one group', () => {
    const ids = NAV_GROUPS.flatMap((g) => g.ids);
    expect(new Set(ids).size).toBe(ids.length);
    for (const module of VISIBLE_MODULES) expect(ids, module.id).toContain(module.id);
    for (const id of ids) expect(MODULES.some((m) => m.id === id), id).toBe(true);
    expect(groupedModules().flatMap((g) => g.modules).length).toBe(VISIBLE_MODULES.length);
  });

  it('keeps hidden modules out of the menu and quick links point at visible modules', () => {
    const shown = groupedModules().flatMap((g) => g.modules.map((m) => m.id));
    for (const id of ['cloud', 'ai-usage', 'production']) expect(shown).not.toContain(id);
    for (const id of QUICK_IDS) expect(shown).toContain(id);
  });

  it('moves "(อ่านอย่างเดียว)" out of the description into a flag', () => {
    const goals = VISIBLE_MODULES.find((m) => m.id === 'goals')!;
    expect(describeModule(goals)).toEqual({ text: expect.not.stringContaining('อ่านอย่างเดียว'), readOnly: true });
    const habits = VISIBLE_MODULES.find((m) => m.id === 'habits')!;
    expect(describeModule(habits).readOnly).toBe(false);
  });

  it('renders group headings and a menu button that controls the panel', () => {
    pathname.value = '/goals';
    const html = renderToStaticMarkup(<ShellNav />);
    for (const g of NAV_GROUPS) expect(html).toContain(g.label);
    expect(html).toMatch(/aria-expanded="false"/);
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*>เป้าหมาย</);
  });
});
