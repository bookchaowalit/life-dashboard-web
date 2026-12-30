'use client';

import { useLinkStatus } from 'next/link';
import { useEffect, useSyncExternalStore } from 'react';

let opening = 0;
const listeners = new Set<() => void>();
const change = (by: number) => {
  opening += by;
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** Put inside a <Link>: while its page is on the way, <LoadingBar> shows at the top of the window. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  useEffect(() => {
    if (!pending) return;
    change(1);
    return () => change(-1);
  }, [pending]);
  return null;
}

/** One for the whole app, outside the menu: on a phone the menu closes as soon as a link is pressed. */
export function LoadingBar() {
  const busy = useSyncExternalStore(subscribe, () => opening > 0, () => false);
  return <div className={busy ? 'shell-loading is-busy' : 'shell-loading'} aria-live="polite">{busy ? <span>กำลังเปิดหน้า…</span> : null}</div>;
}
