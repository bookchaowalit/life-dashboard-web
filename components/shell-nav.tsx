'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';

import { LinkPending } from '@/components/link-pending';
import { groupedModules } from '@/lib/nav-groups';
import type { ModuleLink } from '@/lib/modules';

const GROUPS = groupedModules();
const ALL = GROUPS.flatMap((g) => g.modules);

/** The module a path belongs to. The longest address wins: /learn/expertise is its own module inside /learn. */
const currentOf = (pathname: string): ModuleLink | undefined =>
  ALL.filter((m) => m.migrated && (pathname === m.href || pathname.startsWith(`${m.href}/`))).sort((a, b) => b.href.length - a.href.length)[0];

/**
 * Shell navigation. Wide screens: a sidebar with the modules in groups and a menu filter.
 * Narrow screens (under 1280px): a top bar with the current page and a "เมนู" button that opens the same list.
 * Sets --shell-nav-height to the height of the top bar (0 when the sidebar is used) for sticky offsets.
 */
export default function ShellNav() {
  const pathname = usePathname();
  const bar = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    const element = bar.current;
    if (!element) return;
    const root = document.documentElement;
    const update = () => {
      const shown = getComputedStyle(element).display !== 'none';
      root.style.setProperty('--shell-nav-height', `${shown ? element.offsetHeight : 0}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      root.style.removeProperty('--shell-nav-height');
    };
  }, []);

  // Keep the current page visible in a long sidebar. Only the panel's own scroll is changed: scrollIntoView would also
  // move the keyboard's starting point to the menu item, so the first Tab would miss the skip link.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on every route change on purpose
  useEffect(() => {
    const item = document.querySelector('.shell-panel [aria-current="page"]');
    const panel = item?.closest('.shell-panel');
    if (!item || !panel) return;
    const [link, view] = [item.getBoundingClientRect(), panel.getBoundingClientRect()];
    if (link.top < view.top) panel.scrollTop += link.top - view.top;
    else if (link.bottom > view.bottom) panel.scrollTop += link.bottom - view.bottom;
  }, [pathname]);

  // A new page closes the menu; if the menu was open, focus moves to the new page.
  const focusPage = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on every route change on purpose
  useEffect(() => {
    if (focusPage.current) document.getElementById('main-content')?.focus();
    focusPage.current = false;
    setOpen(false);
    setFilter('');
  }, [pathname]);
  const pick = () => { focusPage.current = open; setOpen(false); };

  // Widening the window to the sidebar layout closes the phone menu.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1280px)');
    const onChange = () => { if (wide.matches) setOpen(false); };
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); toggle.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('shell-menu-open');
    // The page behind the open menu cannot be reached by keyboard or screen reader.
    const main = document.getElementById('main-content');
    main?.setAttribute('inert', '');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('shell-menu-open');
      main?.removeAttribute('inert');
    };
  }, [open]);

  // Pages without a session: the sign-in page, and what a client opens from a link of a project.
  if (pathname === '/login' || pathname === '/share') {
    return (
      <nav className="shell-nav shell-nav-login" aria-label="เมนูหลัก">
        <div className="shell-bar" ref={bar}><Link href="/" className="shell-brand">Solo Empire</Link></div>
      </nav>
    );
  }

  const current = currentOf(pathname);
  const needle = filter.trim().toLowerCase();
  const groups = needle
    ? GROUPS.map((g) => ({ ...g, modules: g.modules.filter((m) => `${m.label} ${m.description} ${g.label}`.toLowerCase().includes(needle)) })).filter((g) => g.modules.length)
    : GROUPS;

  return (
    <nav className={open ? 'shell-nav is-open' : 'shell-nav'} aria-label="เมนูหลัก">
      <div className="shell-bar" ref={bar}>
        <Link href="/" className="shell-brand">Solo Empire</Link>
        {current && <span className="shell-here" aria-hidden="true">{current.label}</span>}
        <button ref={toggle} type="button" className="shell-toggle" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)}>
          {open ? 'ปิดเมนู' : 'เมนู'}
        </button>
      </div>
      <div className="shell-panel" id={panelId}>
        <Link href="/" className="shell-brand shell-brand-side">Solo Empire</Link>
        <label className="shell-filter" htmlFor={`${panelId}-filter`}>
          <span className="shell-sr">ค้นหาเมนู</span>
          <input id={`${panelId}-filter`} type="search" placeholder="ค้นหาเมนู" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </label>
        <Link href="/" className={pathname === '/' ? 'shell-home-link is-current' : 'shell-home-link'} aria-current={pathname === '/' ? 'page' : undefined} onClick={pick}>หน้าแรก<LinkPending /></Link>
        <div className="shell-groups">
          {groups.map((g) => (
            <section key={g.id} className="shell-group" aria-labelledby={`${panelId}-${g.id}`}>
              <h2 id={`${panelId}-${g.id}`}>{g.label}</h2>
              <ul>
                {g.modules.map((m) => (
                  <li key={m.id}>
                    {m.migrated ? (
                      <Link href={m.href} aria-current={current?.id === m.id ? 'page' : undefined} onClick={pick}>{m.label}<LinkPending /></Link>
                    ) : (
                      <a href={m.href} target="_blank" rel="noreferrer">{m.label} <span aria-hidden="true">↗</span><span className="shell-sr"> (เปิดแท็บใหม่)</span></a>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="shell-none" role="status">{groups.length === 0 ? `ไม่พบเมนูที่ตรงกับ “${filter}”` : ''}</p>
        </div>
        <form className="shell-logout" action="/api/auth/logout" method="post"><button type="submit">ออกจากระบบ</button></form>
      </div>
      {open && <button type="button" className="shell-scrim" aria-hidden="true" tabIndex={-1} onClick={() => setOpen(false)} />}
    </nav>
  );
}
