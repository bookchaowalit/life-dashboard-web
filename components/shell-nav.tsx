'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { VISIBLE_MODULES } from '@/lib/modules';

export default function ShellNav() {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = nav.current;
    if (!element) return;
    const root = document.documentElement;
    const updateHeight = () => {
      root.style.setProperty('--shell-nav-height', `${element.offsetHeight}px`);
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--shell-nav-height');
    };
  }, []);

  if (pathname === '/login') {
    return (
      <nav ref={nav} className="shell-nav" aria-label="เมนูหลัก">
        <Link href="/" className="shell-brand">Solo Empire</Link>
      </nav>
    );
  }
  return (
    <nav ref={nav} className="shell-nav" aria-label="เมนูหลัก">
      <Link href="/" className="shell-brand">Solo Empire</Link>
      <ul>
        {VISIBLE_MODULES.map((module) => (
          <li key={module.id}>
            {module.migrated ? (
              <Link href={module.href} aria-current={pathname.startsWith(module.href) ? 'page' : undefined}>
                {module.label}
              </Link>
            ) : (
              <a href={module.href} target="_blank" rel="noreferrer">{module.label} ↗</a>
            )}
          </li>
        ))}
      </ul>
      <form action="/api/auth/logout" method="post"><button type="submit">ออกจากระบบ</button></form>
    </nav>
  );
}
