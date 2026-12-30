'use client';

import { type KeyboardEvent, type PointerEvent, useId, useState } from 'react';
import type { Plot as PlotData } from './models';

const [W, H, LEFT, RIGHT, TOP, BOTTOM] = [640, 320, 76, 16, 16, 60];
/** Validated on white for colour-blind readers; a dashed line is always the reference and stays grey. */
const COLORS = ['#2b52c4', '#c2570c'];
const GREY = '#5a5f57';

export const short = (n: number): string => {
  const size = Math.abs(n);
  if (size >= 1e6) return `${Number((n / 1e6).toFixed(1))} ล้าน`;
  return n.toLocaleString('en-US', { maximumFractionDigits: size >= 100 ? 0 : size >= 10 ? 1 : size >= 1 ? 2 : 3 });
};

/** Short enough for the axis on a phone: 200k instead of 200,000. */
const axis = (n: number) => (Math.abs(n) >= 1e4 && Math.abs(n) < 1e6 ? `${Number((n / 1000).toFixed(1))}k` : short(n));

/** Round numbers that cover the range. */
export function ticks(from: number, to: number, want = 4): number[] {
  const rough = (to - from) / want || 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? rough;
  const out: number[] = [];
  for (let n = Math.ceil(from / step - 1e-9); n * step <= to + step * 1e-9; n++) out.push(n * step + 0); // + 0: never a minus zero
  return out;
}

/** The value of a line at x: straight between its points; null outside them. */
export function valueAt(points: Array<[number, number]>, x: number): number | null {
  for (let i = points.length - 1; i > 0; i--) {
    const [a, b] = [points[i - 1], points[i]];
    if (Math.min(a[0], b[0]) <= x && x <= Math.max(a[0], b[0])) return a[0] === b[0] ? b[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  }
  return points.length === 1 && points[0][0] === x ? points[0][1] : null;
}

export function Plot({ plot, title }: { plot: PlotData; title: string }) {
  const clip = useId();
  const [at, setAt] = useState<number | null>(null);
  const all = plot.series.flatMap((s) => s.points);
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]).filter(Number.isFinite);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const y0 = plot.yMin ?? Math.min(...ys);
  const y1 = Math.max(plot.yMax ?? Math.max(...ys) * 1.06, y0 + 1e-6);
  const px = (x: number) => LEFT + ((x - x0) / (x1 - x0 || 1)) * (W - LEFT - RIGHT);
  const py = (y: number) => H - BOTTOM - ((y - y0) / (y1 - y0)) * (H - TOP - BOTTOM);
  let solid = 0;
  const lines = plot.series.map((s) => ({ ...s, color: s.dashed ? GREY : COLORS[solid++ % COLORS.length] }));
  const point = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = x0 + ((((event.clientX - box.left) / box.width) * W - LEFT) / (W - LEFT - RIGHT)) * (x1 - x0);
    setAt(Math.min(x1, Math.max(x0, x)));
  };
  const key = (event: KeyboardEvent) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setAt((now) => Math.min(x1, Math.max(x0, (now ?? (x0 + x1) / 2) + (move * (x1 - x0)) / 40)));
  };
  const read = at === null ? [] : lines.map((s) => ({ ...s, value: valueAt(s.points, at) }));
  const mark = plot.mark && plot.mark.y >= y0 && plot.mark.y <= y1 && plot.mark.x >= x0 && plot.mark.x <= x1 ? plot.mark : null;

  return (
    <figure className="uni-plot">
      {lines.length > 1 && (
        <ul className="uni-legend">{lines.map((s) => <li key={s.name}><i style={{ borderTopColor: s.color, borderTopStyle: s.dashed ? 'dashed' : 'solid' }} />{s.name}</li>)}</ul>
      )}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys read the values, as the pointer does */}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}: ${plot.y} ตาม ${plot.x} ใช้ปุ่มลูกศรซ้ายขวาเพื่ออ่านค่า`} tabIndex={0}
        onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
        <clipPath id={clip}><rect x={LEFT} y={TOP - 4} width={W - LEFT - RIGHT} height={H - TOP - BOTTOM + 8} /></clipPath>
        {ticks(y0, y1).map((t) => <g key={t}><line x1={LEFT} x2={W - RIGHT} y1={py(t)} y2={py(t)} className="uni-grid" /><text x={LEFT - 8} y={py(t) + 4} textAnchor="end">{axis(t)}</text></g>)}
        {ticks(x0, x1, 6).map((t) => <text key={t} x={px(t)} y={H - BOTTOM + 22} textAnchor="middle">{axis(t)}</text>)}
        <text x={(LEFT + W - RIGHT) / 2} y={H - 10} textAnchor="middle">{plot.x}</text>
        <g clipPath={`url(#${clip})`}>
          {lines.map((s) => (
            <polyline key={s.name} points={s.points.filter((p) => Number.isFinite(p[1])).map(([x, y]) => `${px(x).toFixed(1)},${py(Math.min(Math.max(y, y0 - (y1 - y0)), y1 + (y1 - y0) * 4)).toFixed(1)}`).join(' ')}
              fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeDasharray={s.dashed ? '6 5' : undefined} />
          ))}
        </g>
        {mark && <><circle cx={px(mark.x)} cy={py(mark.y)} r="5" fill="#1d211f" stroke="#fff" strokeWidth="2" />
          <text className="uni-mark" x={px(mark.x) + (mark.x > (x0 + x1) / 2 ? -10 : 10)} y={py(mark.y) + (py(mark.y) < TOP + 18 ? 18 : -8)} textAnchor={mark.x > (x0 + x1) / 2 ? 'end' : 'start'}>{mark.label}</text></>}
        {at !== null && <line x1={px(at)} x2={px(at)} y1={TOP} y2={H - BOTTOM} className="uni-cross" />}
      </svg>
      <figcaption aria-live="polite">
        {at === null ? `แกนตั้ง: ${plot.y} · ชี้หรือแตะกราฟเพื่ออ่านค่า`
          : <><strong>{`${plot.x} ${short(at)}`}</strong>{read.map((s) => <span key={s.name}><i style={{ borderTopColor: s.color, borderTopStyle: s.dashed ? 'dashed' : 'solid' }} /><strong>{s.value === null ? '-' : short(s.value)}</strong> {lines.length > 1 ? s.name : ''}</span>)}</>}
      </figcaption>
    </figure>
  );
}

/** The same numbers as rows, for anyone who would rather read than look. */
export function PlotTable({ plot }: { plot: PlotData }) {
  const xs = plot.series.flatMap((s) => s.points.map((p) => p[0]));
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const at = Array.from({ length: 11 }, (_, i) => x0 + ((x1 - x0) * i) / 10);
  return (
    <details className="uni-numbers">
      <summary>ดูเป็นตาราง</summary>
      <div className="exp-table">
        <table>
          <thead><tr><th scope="col">{plot.x}</th>{plot.series.map((s) => <th key={s.name} scope="col">{s.name}</th>)}</tr></thead>
          <tbody>{at.map((x) => <tr key={x}><td>{short(x)}</td>{plot.series.map((s) => { const v = valueAt(s.points, x); return <td key={s.name}>{v === null ? '-' : short(v)}</td>; })}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}
