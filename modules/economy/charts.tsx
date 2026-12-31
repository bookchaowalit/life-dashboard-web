import type { ReactNode } from 'react';

import { amount, type Case, changeText, type Flow, type Industry, periodText, type Series, type Snapshot, signed, VERDICT } from '@/lib/economy';
import { foldSmall, line, network, sankey, type Tone, tone, treemap } from '@/lib/economy-charts';

const short = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1)}…` : text);

/** Shown on a narrow screen only. */
const Hint = () => <p className="eco-hint">เลื่อนภาพไปทางขวาเพื่อดูส่วนที่เหลือ</p>;

/** A wide picture scrolls inside its own frame, never the page. */
function Wide({ label, children }: { label: string; children: ReactNode }) {
  // biome-ignore lint/a11y/noNoninteractiveTabindex: a frame that scrolls must be reachable with the keyboard
  return <section className="eco-wide" aria-label={label} tabIndex={0}>{children}</section>;
}

export function Table({ title, head, rows }: { title: string; head: string[]; rows: Array<{ key: string; cells: ReactNode[] }> }) {
  return (
    <details className="eco-table">
      <summary>{title}</summary>
      <Wide label={title}>
        <table>
          <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.key}>{r.cells.map((c, i) => <td key={head[i]}>{c}</td>)}</tr>)}</tbody>
        </table>
      </Wide>
    </details>
  );
}

export function SankeyChart({ flow }: { flow: Flow }) {
  const plot = sankey(foldSmall(flow.links, 11));
  const trades = plot.bands.some((b) => b.source.startsWith('ขาย ') || b.target.startsWith('ซื้อ '));
  const last = plot.columns - 1;
  return (
    <>
      {trades && (
        <ul className="eco-legend">
          <li><i className="in" />เงินเข้าไปซื้อ</li><li><i className="out" />ขายออกได้เงินคืน</li>
        </ul>
      )}
      <Hint />
      <Wide label={`แผนภาพเงินไหล ${flow.name}`}>
        <svg viewBox={`0 -8 ${plot.width} ${plot.height + 16}`} className="eco-sankey" role="img" aria-label={`${flow.name} ${periodText(flow.period)} ตัวเลขทุกเส้นอยู่ในตารางข้างล่าง`}>
          {plot.bands.map((b) => (
            <path key={`${b.source}>${b.target}`} d={b.path} strokeWidth={b.width} className={b.out ? 'band out' : 'band'} data-tip={`${b.source} → ${b.target}\n${amount(b.value)} ${flow.unit}`} />
          ))}
          {plot.nodes.map((n) => {
            const left = n.column === 0 && last > 0;
            return (
              <g key={n.name} data-tip={`${n.name}\nรวม ${amount(n.value)} ${flow.unit}`}>
                <rect x={n.x} y={n.y} width="10" height={n.height} rx="2" className="node" />
                <text x={left ? n.x - 8 : n.x + 18} y={n.y + n.height / 2} textAnchor={left ? 'end' : 'start'} dominantBaseline="central" className={n.column > 0 && n.column < last ? 'halo' : undefined}>
                  {short(n.name, 26)} <tspan className="soft">{amount(n.value)}</tspan>
                </text>
              </g>
            );
          })}
        </svg>
      </Wide>
      <Table title={`ดูเป็นตาราง (${flow.links.length} เส้น)`} head={['จาก', 'ไป', flow.unit]}
        rows={[...flow.links].sort((a, b) => b.value - a.value).map((l) => ({ key: `${l.source}>${l.target}`, cells: [l.source, l.target, amount(l.value)] }))} />
    </>
  );
}

const STEPS: Array<[Tone, string]> = [['down2', 'ลดมาก'], ['down1', 'ลด'], ['same', 'แทบไม่เปลี่ยน'], ['up1', 'เพิ่ม'], ['up2', 'เพิ่มมาก'], ['none', 'ไม่มีข้อมูล']];
const ToneLegend = () => <ul className="eco-legend">{STEPS.map(([id, text]) => <li key={id}><i className={`t-${id}`} />{text}</li>)}</ul>;
const toneOf = (s: Series | undefined) => (!s || s.latest.break ? 'none' : s.latest.change_unit === '%' ? tone(s.latest.change, 1, 8) : tone(s.latest.change, 1, 5));
const describe = (s: Series) => `${s.name}\n${amount(s.latest.value)} ${s.unit} (${periodText(s.latest.period)})\n${changeText(s.latest)}`;

export function Heatmap({ snapshot, href }: { snapshot: Snapshot; href: (series: string) => string }) {
  const byId = new Map(snapshot.series.map((s) => [s.id, s]));
  const measures = Object.entries(snapshot.industry_measures);
  const cell = (row: Industry, key: string) => {
    const s = byId.get(row.cells[key]);
    if (!s) return <td key={key} className="t-none"><span className="eco-sr">ไม่มีข้อมูล</span></td>;
    const text = s.latest.change === null || s.latest.break ? '–' : signed(s.latest.change);
    return <td key={key} className={`t-${toneOf(s)}`} data-tip={describe(s)}><a href={href(s.id)}>{text}</a></td>;
  };
  return (
    <>
      <ToneLegend />
      <Hint />
      <Wide label="ตารางสีของแต่ละอุตสาหกรรม">
        <table className="eco-heat">
          <thead><tr><th scope="col">อุตสาหกรรม</th>{measures.map(([k, name]) => <th key={k} scope="col">{name}</th>)}<th scope="col">แรงส่งรวม</th></tr></thead>
          <tbody>
            {snapshot.industries.map((row) => (
              <tr key={row.industry}><th scope="row">{row.name}</th>{measures.map(([k]) => cell(row, k))}<td className="sum">{row.momentum === null ? '–' : signed(row.momentum)}</td></tr>
            ))}
          </tbody>
        </table>
      </Wide>
      <p className="eco-note">ตัวเลขคือการเปลี่ยนจากปีก่อน เป็น % หรือเป็นจุดถ้าต้นทางให้มาเป็นสัดส่วน แรงส่งรวมคือค่าเฉลี่ยว่าแต่ละช่องสูงหรือต่ำกว่าปกติของตัวเองแค่ไหน (0 คือปกติ) จึงติดลบได้แม้ยังโต ถ้าโตช้ากว่าที่เคย ไม่รวมการใช้ AI และกองทุน</p>
    </>
  );
}

interface TreeProps { flow: Flow; series: Series[]; href: (series: string) => string }

function Tiles({ flow, series, href, width, height, screen }: TreeProps & { width: number; height: number; screen: 'wide' | 'narrow' }) {
  const byName = new Map(series.map((s) => [s.name.replace(/^.*?จ่าย: /, ''), s]));
  const value = new Map(flow.links.map((l) => [l.target, l.value]));
  return (
    <section className={`eco-tree ${screen}`} aria-label={`${flow.name} ขนาดกล่องคือจำนวนเงิน สีคือการเปลี่ยนจากปีก่อน`}>
      {treemap(flow.links.map((l) => ({ id: l.target, value: l.value })), width, height).map((t) => {
        const s = byName.get(t.id);
        const spent = `${t.id}\n${amount(value.get(t.id) ?? 0)} ${flow.unit}`;
        const box = { left: `${(t.x / width) * 100}%`, top: `${(t.y / height) * 100}%`, width: `${(t.width / width) * 100}%`, height: `${(t.height / height) * 100}%` };
        const inside = <><b>{t.id}</b><span>{amount(value.get(t.id) ?? 0)}{s && s.latest.change !== null && !s.latest.break ? ` · ${signed(s.latest.change)}${s.latest.change_unit === '%' ? '%' : ` ${s.latest.change_unit}`}` : ''}</span></>;
        return s
          ? <a key={t.id} href={href(s.id)} className={`t-${toneOf(s)}`} style={box} data-tip={`${spent}\n${changeText(s.latest)}`}>{inside}</a>
          : <div key={t.id} className="t-none" style={box} data-tip={spent}>{inside}</div>;
      })}
    </section>
  );
}

/** Laid out twice, for a wide and a narrow screen, because squeezed tiles cannot hold their names. CSS shows one. */
export function Treemap(props: TreeProps) {
  return (
    <>
      <ToneLegend />
      <Tiles {...props} width={960} height={420} screen="wide" />
      <Tiles {...props} width={350} height={620} screen="narrow" />
    </>
  );
}

export function LineChart({ series }: { series: Series }) {
  const width = 860;
  const height = 240;
  const plot = line(series.points, width, height, series.kind === 'flow' || series.kind === 'count');
  const step = plot.dots.length > 1 ? plot.dots[1].x - plot.dots[0].x : width;
  const end = plot.dots[plot.dots.length - 1];
  const marks = [0, Math.floor((plot.dots.length - 1) / 2), plot.dots.length - 1].filter((v, i, all) => all.indexOf(v) === i);
  return (
    <>
      <svg viewBox={`-64 -14 ${width + 84} ${height + 44}`} className="eco-line" role="img" aria-label={`${series.name} ตั้งแต่ ${periodText(plot.dots[0].period)} ถึง ${periodText(end.period)} ล่าสุด ${amount(end.value)} ${series.unit}`}>
        {plot.axis.map((a) => <g key={a.value}><line x1="0" x2={width} y1={a.y} y2={a.y} className={a.value === 0 ? 'base' : 'grid'} /><text x="-8" y={a.y} textAnchor="end" dominantBaseline="central">{amount(a.value)}</text></g>)}
        {marks.map((i) => <text key={i} x={plot.dots[i].x} y={height + 22} textAnchor={i === 0 ? 'start' : i === plot.dots.length - 1 ? 'end' : 'middle'}>{periodText(plot.dots[i].period)}</text>)}
        <path d={plot.path} className="line" />
        <circle cx={end.x} cy={end.y} r="4" className="dot" />
        {plot.dots.map((d) => (
          <g key={d.period} className="hit" data-tip={`${periodText(d.period)}\n${amount(d.value)} ${series.unit}`}>
            <rect x={d.x - step / 2} y="-10" width={step} height={height + 10} />
            <line x1={d.x} x2={d.x} y1="0" y2={height} />
            <circle cx={d.x} cy={d.y} r="4" />
          </g>
        ))}
      </svg>
      <Table title={`ดูเป็นตาราง (${series.points.length} งวด)`} head={['งวด', series.unit]} rows={[...series.points].reverse().map(([p, v]) => ({ key: p, cells: [periodText(p), amount(v)] }))} />
    </>
  );
}

export function Spark({ series }: { series: Series }) {
  const points = series.points.slice(-24);
  const plot = line(points, 96, 24, false);
  return <svg viewBox="-2 -2 100 28" className="eco-spark" aria-hidden="true"><path d={plot.path} className="line" /></svg>;
}

const RESULT: Record<string, string> = { supports: 'สนับสนุน', contradicts: 'ค้าน', flat: 'แทบไม่เปลี่ยน', broken: 'วิธีนับเปลี่ยน ใช้ไม่ได้', 'too-old': 'ตัวเลขเก่าเกินไป', 'no-data': 'ไม่มีข้อมูล' };
export const resultText = (result: string) => RESULT[result] ?? result;
const kindOf = (result: string) => (result === 'supports' || result === 'contradicts' ? result : 'other');

export function NetworkGraph({ item, series }: { item: Case; series: Map<string, Series> }) {
  const plot = network(item);
  const at = { hypotheses: new Map(plot.hypotheses.map((h) => [h.id, h.y])), signals: new Map(plot.signals.map((s) => [s.series, s.y])) };
  const curve = (x1: number, y1: number, x2: number, y2: number) => `M${x1},${y1}C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
  const subject = series.get(item.subject);
  return (
    <>
      <ul className="eco-legend">
        <li><i className="supports" />สนับสนุน</li><li><i className="contradicts" />ค้าน</li><li><i className="other" />ไม่ชี้ไปทางไหน หรือใช้ไม่ได้</li>
      </ul>
      <Hint />
      <Wide label={`ผังสาเหตุ ${item.title}`}>
        <svg viewBox={`0 0 960 ${plot.height}`} className="eco-net" role="img" aria-label={`${item.title} ผังจากเรื่อง ไปสมมติฐาน ${item.hypotheses.length} ข้อ ไปตัวเลขที่ใช้ตรวจ รายละเอียดอยู่ในรายการข้างล่าง`}>
          {item.hypotheses.map((h) => <path key={h.id} d={curve(172, plot.subject, 268, at.hypotheses.get(h.id) ?? 0)} className="edge root" />)}
          {plot.edges.map((e) => (
            <path key={`${e.hypothesis}>${e.series}`} d={curve(532, at.hypotheses.get(e.hypothesis) ?? 0, 628, at.signals.get(e.series) ?? 0)} className={`edge ${kindOf(e.result)}`}
              data-tip={`${series.get(e.series)?.name ?? e.series}\n${resultText(e.result)}`} />
          ))}
          <g data-tip={subject ? describe(subject) : item.title}>
            <rect x="4" y={plot.subject - 30} width="168" height="60" rx="6" className="box root" />
            <text x="16" y={plot.subject - 9}>{short(subject?.name ?? item.subject, 24)}</text>
            <text x="16" y={plot.subject + 13} className="soft">{subject ? short(changeText(subject.latest), 26) : ''}</text>
          </g>
          {item.hypotheses.map((h) => {
            const y = at.hypotheses.get(h.id) ?? 0;
            return (
              <g key={h.id} data-tip={`${h.name}\n${VERDICT[h.verdict].text}`}>
                <rect x="268" y={y - 24} width="264" height="48" rx="6" className={`box ${h.verdict}`} />
                <text x="280" y={y - 7}>{short(h.name, 36)}</text>
                <text x="280" y={y + 13} className="soft">{`${VERDICT[h.verdict].mark} ${VERDICT[h.verdict].text}`}</text>
              </g>
            );
          })}
          {plot.signals.map((s) => (
            <g key={s.series} data-tip={series.has(s.series) ? describe(series.get(s.series) as Series) : s.series}>
              <circle cx="632" cy={s.y} r="4" className="node" />
              <text x="644" y={s.y} dominantBaseline="central">{short(series.get(s.series)?.name ?? s.series, 44)}</text>
            </g>
          ))}
        </svg>
      </Wide>
    </>
  );
}
