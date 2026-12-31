/** Geometry of the economy charts: plain functions from figures to positions, drawn by modules/economy/charts.tsx. */
import type { Case, FlowLink, Point } from './economy';

export interface Node { name: string; column: number; x: number; y: number; height: number; value: number }
export interface Band { source: string; target: string; value: number; out: boolean; path: string; width: number }
export interface Sankey { nodes: Node[]; bands: Band[]; width: number; height: number; columns: number }

const REST = 'อื่น ๆ รวมกัน';

/** The middle names beyond the largest `keep` become one, so the picture stays readable. The table keeps every row. */
export function foldSmall(links: FlowLink[], keep: number): FlowLink[] {
  const trades = links.some((l) => /^(ซื้อ|ขาย) /.test(l.source) || /^(ซื้อ|ขาย) /.test(l.target));
  if (!trades) return links;
  const holder = (l: FlowLink) => (l.source.startsWith('ขาย ') ? l.target : l.source);
  const size = new Map<string, number>();
  for (const l of links) size.set(holder(l), (size.get(holder(l)) ?? 0) + l.value);
  if (size.size <= keep + 1) return links;
  const kept = new Set([...size].sort((a, b) => b[1] - a[1]).slice(0, keep).map(([name]) => name));
  const sums = new Map<string, FlowLink>();
  for (const l of links) {
    const name = kept.has(holder(l)) ? holder(l) : `${REST} (${size.size - keep})`;
    const next = l.source.startsWith('ขาย ') ? { ...l, target: name } : { ...l, source: name };
    const key = `${next.source}\n${next.target}`;
    const sum = sums.get(key);
    if (sum) sum.value += next.value; else sums.set(key, next);
  }
  return [...sums.values()];
}

/** Sold things on the left, holders in the middle, bought things on the right; otherwise payer, budget, receiver. */
export function columnOf(name: string, links: FlowLink[]): number {
  if (name.startsWith('ขาย ')) return 0;
  if (name.startsWith('ซื้อ ')) return 2;
  if (links.some((l) => l.source.startsWith('ขาย ') || l.target.startsWith('ซื้อ '))) return 1;
  const pays = links.some((l) => l.source === name);
  const gets = links.some((l) => l.target === name);
  return pays && gets ? 1 : pays ? 0 : 2;
}

export function sankey(links: FlowLink[], { width = 960, bar = 10, gap = 17, row = 32, label = 200 } = {}): Sankey {
  const names = [...new Set(links.flatMap((l) => [l.source, l.target]))];
  const inOf = (n: string) => links.filter((l) => l.target === n).reduce((s, l) => s + l.value, 0);
  const outOf = (n: string) => links.filter((l) => l.source === n).reduce((s, l) => s + l.value, 0);
  const raw = names.map((name) => ({ name, at: columnOf(name, links), value: Math.max(inOf(name), outOf(name)) }));
  const used = [...new Set(raw.map((n) => n.at))].sort();
  const columns = used.map((at) => raw.filter((n) => n.at === at).sort((a, b) => b.value - a.value));
  const most = Math.max(...columns.map((c) => c.length));
  const height = Math.max(280, most * row);
  // The fullest column decides the scale, so every column fits.
  const scale = Math.min(...columns.map((c) => (height - gap * (c.length - 1)) / c.reduce((s, n) => s + n.value, 0)));
  const last = columns.length - 1;
  const nodes = columns.flatMap((column, i) => {
    const full = column.reduce((s, n) => s + n.value * scale, 0);
    const space = column.length > 1 ? Math.min(row, (height - full) / (column.length - 1)) : 0;
    let y = (height - full - space * (column.length - 1)) / 2;
    const x = last === 0 ? label : label + ((width - 2 * label - bar) * i) / last;
    return column.map((n) => {
      const node = { name: n.name, column: i, x, y, height: Math.max(1.5, n.value * scale), value: n.value };
      y += n.value * scale + space;
      return node;
    });
  });
  const place = new Map(nodes.map((n) => [n.name, n]));
  const from = new Map<string, number>();
  const to = new Map<string, number>();
  const ordered = [...links].sort((a, b) => (place.get(a.source)?.y ?? 0) - (place.get(b.source)?.y ?? 0) || (place.get(a.target)?.y ?? 0) - (place.get(b.target)?.y ?? 0));
  const bands = ordered.flatMap((l) => {
    const a = place.get(l.source);
    const b = place.get(l.target);
    if (!a || !b) return [];
    const thick = l.value * scale;
    const y1 = a.y + (from.get(l.source) ?? 0) + thick / 2;
    const y2 = b.y + (to.get(l.target) ?? 0) + thick / 2;
    from.set(l.source, (from.get(l.source) ?? 0) + thick);
    to.set(l.target, (to.get(l.target) ?? 0) + thick);
    const x1 = a.x + bar;
    const mid = (x1 + b.x) / 2;
    const n = (v: number) => v.toFixed(1);
    return [{ ...l, out: l.source.startsWith('ขาย '), width: Math.max(1, thick), path: `M${n(x1)},${n(y1)}C${n(mid)},${n(y1)} ${n(mid)},${n(y2)} ${n(b.x)},${n(y2)}` }];
  });
  return { nodes, bands, width, height, columns: columns.length };
}

export interface Tile { id: string; x: number; y: number; width: number; height: number }

/** Squarified treemap (Bruls, Huizing, van Wijk): tiles as near to squares as the sizes allow. */
export function treemap(items: Array<{ id: string; value: number }>, width: number, height: number): Tile[] {
  const rows = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const total = rows.reduce((s, i) => s + i.value, 0);
  const left = rows.map((i) => ({ id: i.id, area: (i.value / total) * width * height }));
  const tiles: Tile[] = [];
  let box = { x: 0, y: 0, width, height };
  const worst = (row: typeof left, side: number) => {
    const sum = row.reduce((s, r) => s + r.area, 0);
    return Math.max(...row.map((r) => Math.max((side * side * r.area) / (sum * sum), (sum * sum) / (side * side * r.area))));
  };
  while (left.length) {
    const side = Math.min(box.width, box.height);
    const row = [left.shift() as (typeof left)[number]];
    while (left.length && worst([...row, left[0]], side) <= worst(row, side)) row.push(left.shift() as (typeof left)[number]);
    const depth = row.reduce((s, r) => s + r.area, 0) / side;
    let at = 0;
    for (const r of row) {
      const along = r.area / depth;
      tiles.push(box.width >= box.height
        ? { id: r.id, x: box.x, y: box.y + at, width: depth, height: along }
        : { id: r.id, x: box.x + at, y: box.y, width: along, height: depth });
      at += along;
    }
    box = box.width >= box.height
      ? { ...box, x: box.x + depth, width: box.width - depth }
      : { ...box, y: box.y + depth, height: box.height - depth };
  }
  return tiles;
}

/** Round steps for an axis that covers the figures. */
export function ticks(low: number, high: number, count = 4): number[] {
  const span = high - low || Math.abs(high) || 1;
  const rough = span / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((s) => s * power >= rough) ?? 10) * power;
  const first = Math.floor(low / step);
  const end = Math.ceil((low + span) / step);
  return Array.from({ length: end - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
}

export interface Line { path: string; dots: Array<{ x: number; y: number; period: string; value: number }>; axis: Array<{ y: number; value: number }>; zero: number | null }

/** One line. Money that moves is measured from zero; a level keeps its own range. */
export function line(points: Point[], width: number, height: number, fromZero: boolean): Line {
  const values = points.map((p) => p[1]);
  const steps = ticks(Math.min(...values, ...(fromZero ? [0] : [])), Math.max(...values, ...(fromZero ? [0] : [])));
  const low = steps[0];
  const high = steps[steps.length - 1];
  const y = (v: number) => height - ((v - low) / (high - low)) * height;
  const dots = points.map(([period, value], i) => ({ x: points.length > 1 ? (i / (points.length - 1)) * width : width / 2, y: y(value), period, value }));
  return {
    dots, axis: steps.map((value) => ({ value, y: y(value) })), zero: low < 0 && high > 0 ? y(0) : null,
    path: dots.map((d, i) => `${i ? 'L' : 'M'}${d.x.toFixed(1)},${d.y.toFixed(1)}`).join(''),
  };
}

export interface Graph {
  height: number; hypotheses: Array<{ id: string; y: number }>; signals: Array<{ series: string; y: number }>;
  edges: Array<{ hypothesis: string; series: string; result: string }>; subject: number;
}

/** Subject, causes and evidence in three columns; a figure that several causes use is one node with several lines. */
export function network(item: Case, row = 34): Graph {
  const series = [...new Set(item.hypotheses.flatMap((h) => h.signals.map((s) => s.series)))];
  const height = Math.max(series.length * row, item.hypotheses.length * 64, 160);
  const spread = (count: number, i: number) => ((i + 0.5) * height) / count;
  return {
    height, subject: height / 2,
    hypotheses: item.hypotheses.map((h, i) => ({ id: h.id, y: spread(item.hypotheses.length, i) })),
    signals: series.map((id, i) => ({ series: id, y: spread(series.length, i) })),
    edges: item.hypotheses.flatMap((h) => h.signals.map((s) => ({ hypothesis: h.id, series: s.series, result: s.result }))),
  };
}

export type Tone = 'down2' | 'down1' | 'same' | 'up1' | 'up2' | 'none';
/** Five steps of change with a neutral middle. */
export function tone(change: number | null, small: number, large: number): Tone {
  if (change === null) return 'none';
  if (Math.abs(change) < small) return 'same';
  const step = Math.abs(change) >= large ? 2 : 1;
  return `${change > 0 ? 'up' : 'down'}${step}` as Tone;
}
