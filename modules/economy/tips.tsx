'use client';

import { type ReactNode, useRef, useState } from 'react';

interface Tip { text: string; x: number; y: number; flip: boolean }

/** One tooltip for every mark that carries data-tip. The same figures are in the table under each chart, so nothing is hover-only. */
export function Tips({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const show = (event: React.PointerEvent) => {
    const mark = (event.target as Element).closest?.('[data-tip]');
    const frame = box.current?.getBoundingClientRect();
    const text = mark?.getAttribute('data-tip');
    if (!frame || !text) { setTip(null); return; }
    const x = event.clientX - frame.left;
    setTip({ text, x, y: event.clientY - frame.top, flip: x > frame.width / 2 });
  };
  return (
    <div className="eco-tips" ref={box} onPointerMove={show} onPointerDown={show} onPointerLeave={() => setTip(null)}>
      {children}
      {tip && <div className={`eco-tip${tip.flip ? ' flip' : ''}`} style={{ left: tip.x, top: tip.y }} aria-hidden="true">{tip.text}</div>}
    </div>
  );
}
