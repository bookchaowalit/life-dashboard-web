/**
 * Where money moves in the world, and what that means for the owner's own businesses. Two documents are read at request
 * time from the private store: figures of public publishers (made by data-lake-pipelines) and the private scores
 * (made next to business-catalog). Nothing private is in this public repository. Server only.
 */
import type { OwnerSession } from './auth';
import { CellError, type Env, type FetchLike, type Loaded } from './cells/core';
import { loaded, openStore } from './knowledge-store';

export const DOCUMENTS = { snapshot: 'knowledge/economy/snapshot.json', opportunities: 'knowledge/economy/opportunities.json' } as const;
const SCHEMA = 'solo-empire.economy.v1';
const SCORES = 'solo-empire.economy-opportunities.v1';
/** A snapshot older than this is shown with a warning. */
export const STALE_DAYS = 3;

export const LEVELS = { world: 'โลก', country: 'ประเทศ', industry: 'อุตสาหกรรม', business: 'บริษัท', platform: 'แพลตฟอร์ม', asset: 'สินทรัพย์' } as const;
export type Level = keyof typeof LEVELS;
export type Point = [string, number];
export interface Latest {
  period: string; value: number; previous: number | null; year_ago: number | null; change: number | null;
  change_unit: string; unusual: number | null; break: boolean;
}
export interface Series {
  id: string; source: string; name: string; module: string; level: Level; entity: string; unit: string; freq: string; kind: string;
  status: string; note: string; tags: string[]; points: Point[]; latest: Latest; confidence: number; fresh: boolean;
}
export interface FlowLink { source: string; target: string; value: number }
export interface Flow {
  id: string; source: string; name: string; module: string; unit: string; period: string; status: string; note: string;
  confidence: number; links: FlowLink[];
}
export interface Asset {
  asset: string; name: string; direction: string; flows: Array<{ who: string; series: string; direction: string }>; position?: string; price?: string;
}
export interface Industry { industry: string; name: string; momentum: number | null; measures: number; cells: Record<string, string> }
export interface Signal { series: string; expect: string; weight: number; result: string; confidence: number | null }
export interface Hypothesis {
  id: string; name: string; verdict: 'supported' | 'undecided' | 'contradicted' | 'untestable'; score: number | null; confidence: number;
  why: string; signals: Signal[]; ceiling: { receivers: string[]; share: number; status: string } | null;
}
export interface Case {
  id: string; title: string; subject: string; state: string; small: boolean; unidentified: string; hypotheses: Hypothesis[];
  parts: { total: number; rest: number; rows: Array<{ series: string; change: number }> } | null;
}
export interface Change { series: string; period: string; direction: 'up' | 'down'; pace: string; unusual: number; confidence: number }
export interface Source {
  id: string; name: string; publisher: string; home: string; licence: string; licence_url: string; resale: boolean; attribution: string;
  cadence: string; confidence: number; state: string; checked_at: string | null; series: number; last_period: string | null;
}
export interface Coverage {
  module: string; name: string; state: string; series: number; fresh: number; sources: string[]; gaps: Array<{ what: string; why: string }>;
}
export interface Snapshot {
  schema: string; generated_at: string; modules: Record<string, string>; sources: Source[]; refused: Array<{ name: string; why: string }>;
  series: Series[]; flows: Flow[]; assets: Asset[]; industries: Industry[]; industry_measures: Record<string, string>;
  cases: Case[]; changes: Change[]; coverage: Coverage[];
}
export interface Measure {
  id: string; name: string; status: string; score: number | null;
  signals: Array<{ series: string; good: boolean; score: number; confidence: number; period: string }>;
}
export interface Division {
  id: string; name: string; name_th: string; tier: string; own: number | null; outside: number | null; wind: 'tail' | 'level' | 'head' | 'unknown';
  confidence: number; score: number; rank: number; measures: Measure[]; helps: string[]; hurts: string[]; cases: string[];
  next?: { who?: string; do?: string; by?: string } | null; channels: Channel[];
}
export interface Channel { code: string; name: string; level: string; own_signals: boolean; outside: number | null; wind: Division['wind']; confidence: number; signals: unknown[] }
/** What came of a business's figures: the question to the owner, the answer, the task and its document. */
export interface Loop {
  question?: { day: string; effect: string; choice: string }; task?: { number: number; day: string; why: 'answer' | 'wind'; doc: string }; waiting?: boolean;
}
export interface Scores {
  schema: string; snapshot_at: string; checked_at?: string; outside_share: number; note: string; divisions: Division[]; loop?: Record<string, Loop>;
}
export interface Economy { snapshot: Snapshot; scores: Scores | null }

const texts = (...values: unknown[]) => values.every((v) => typeof v === 'string');
const numbers = (...values: unknown[]) => values.every((v) => typeof v === 'number' && Number.isFinite(v));
const maybe = (...values: unknown[]) => values.every((v) => v === null || v === undefined || numbers(v));
const lists = (...values: unknown[]) => values.every(Array.isArray);
const isDay = (value: unknown) => typeof value === 'string' && !Number.isNaN(Date.parse(value));
const isMap = (value: unknown) => typeof value === 'object' && value !== null && !Array.isArray(value);
/** Links go to publishers only over https, whatever a document says. */
const isWeb = (value: unknown) => typeof value === 'string' && value.startsWith('https://');

const isSeries = (s: Series) => s && texts(s.id, s.source, s.name, s.module, s.entity, s.unit, s.status, s.note) && s.level in LEVELS && numbers(s.confidence)
  && lists(s.points) && s.points.length > 0 && s.points.every((p) => Array.isArray(p) && texts(p[0]) && numbers(p[1]))
  && s.latest && texts(s.latest.period, s.latest.change_unit) && numbers(s.latest.value) && maybe(s.latest.change, s.latest.year_ago, s.latest.unusual);
const isFlow = (f: Flow) => f && texts(f.id, f.source, f.name, f.unit, f.period, f.note, f.status) && numbers(f.confidence) && lists(f.links)
  && f.links.every((l) => l && texts(l.source, l.target) && numbers(l.value) && l.value > 0);
const isCase = (c: Case) => c && texts(c.id, c.title, c.subject, c.state, c.unidentified) && lists(c.hypotheses)
  && c.hypotheses.every((h) => h && texts(h.id, h.name, h.why) && h.verdict in VERDICT && numbers(h.confidence) && lists(h.signals) && h.signals.every((s) => s && texts(s.series, s.result))
    && (!h.ceiling || (lists(h.ceiling.receivers) && numbers(h.ceiling.share))))
  && (!c.parts || (numbers(c.parts.total, c.parts.rest) && lists(c.parts.rows) && c.parts.rows.every((r) => r && texts(r.series) && numbers(r.change))));

/** What the page reads without a fallback must be there, or it says "not available" instead of breaking. */
export function parseSnapshot(text: string): Snapshot {
  const d = JSON.parse(text) as Snapshot;
  const whole = d?.schema === SCHEMA && isDay(d.generated_at) && isMap(d.modules) && isMap(d.industry_measures)
    && lists(d.sources, d.refused, d.series, d.flows, d.assets, d.industries, d.cases, d.changes, d.coverage)
    && d.sources.every((s) => s && texts(s.id, s.name, s.publisher, s.licence, s.state) && isWeb(s.home) && isWeb(s.licence_url) && numbers(s.confidence))
    && d.series.every(isSeries) && d.flows.every(isFlow) && d.cases.every(isCase)
    && d.assets.every((a) => a && texts(a.asset, a.name, a.direction) && lists(a.flows) && a.flows.every((f) => f && texts(f.who, f.series, f.direction)))
    && d.industries.every((i) => i && texts(i.industry, i.name) && maybe(i.momentum) && isMap(i.cells))
    && d.refused.every((r) => r && texts(r.name, r.why))
    && d.changes.every((c) => c && texts(c.series, c.period, c.direction) && numbers(c.unusual, c.confidence))
    && d.coverage.every((c) => c && texts(c.module, c.name, c.state) && lists(c.gaps) && c.gaps.every((g) => g && texts(g.what, g.why)));
  if (!whole) throw new Error('unexpected document');
  return d;
}

export function parseScores(text: string): Scores {
  const d = JSON.parse(text) as Scores;
  const whole = d?.schema === SCORES && isDay(d.snapshot_at) && texts(d.note) && lists(d.divisions) && numbers(d.outside_share)
    && d.divisions.every((v) => v && texts(v.id, v.name_th, v.wind) && numbers(v.score, v.rank, v.confidence) && maybe(v.own, v.outside)
      && v.wind in WIND && lists(v.measures, v.helps, v.hurts, v.cases, v.channels) && v.measures.every((m) => m && texts(m.id, m.name, m.status) && maybe(m.score) && lists(m.signals) && m.signals.every((s) => s && texts(s.series, s.period)))
      && v.channels.every((c) => c && texts(c.code, c.name) && c.wind in WIND && maybe(c.outside) && numbers(c.confidence) && lists(c.signals)));
  const loops = d?.loop === undefined || (typeof d.loop === 'object' && d.loop !== null && Object.values(d.loop).every((l) => l
    && (!l.question || (isDay(l.question.day) && texts(l.question.effect, l.question.choice)))
    && (!l.task || ((l.task.day === '' || isDay(l.task.day)) && Number.isInteger(l.task.number) && ['answer', 'wind'].includes(l.task.why) && texts(l.task.doc)))));
  if (!whole || !loops) throw new Error('unexpected document');
  return d;
}

export function loadEconomy(session: OwnerSession, env: Env, doFetch?: FetchLike): Promise<Loaded<Economy>> {
  return loaded(async () => {
    const store = await openStore(session, env, doFetch);
    // The public figures are useful without the private scores, so a missing score document does not close the page.
    const scores = store.read(DOCUMENTS.opportunities).then(parseScores).catch((error) => {
      if (error instanceof CellError && error.code !== 'not_found') throw error;
      return null;
    });
    const [snapshot, own] = await Promise.all([store.read(DOCUMENTS.snapshot).then(parseSnapshot), scores]);
    return { snapshot, scores: own };
  });
}

/** The day the figures were last checked: the scores are written every day, the snapshot only when a figure changed. */
export function checkedAt({ snapshot, scores }: Economy): string {
  const other = scores?.checked_at;
  return isDay(other) && Date.parse(other as string) > Date.parse(snapshot.generated_at) ? other as string : snapshot.generated_at;
}
export const isStale = (economy: Economy, now = Date.now()) => now - Date.parse(checkedAt(economy)) > STALE_DAYS * 86_400_000;

export const VIEWS = {
  overview: 'ภาพรวม', flows: 'เงินไหล', industries: 'อุตสาหกรรม', causes: 'หาสาเหตุ', figures: 'ตัวเลขทั้งหมด', business: 'ธุรกิจของเรา', sources: 'แหล่งข้อมูล',
} as const;
export type View = keyof typeof VIEWS;
export interface Pick { view: View; flow: string; case: string; level: Level | ''; module: string; series: string; division: string }

/** What the address asks for; anything unknown falls back to the first choice. */
export function pick(params: Record<string, string | string[] | undefined>, { snapshot, scores }: Economy): Pick {
  const one = (key: string) => { const v = params[key]; return typeof v === 'string' ? v : ''; };
  const among = (value: string, ids: string[], fallback = '') => (ids.includes(value) ? value : fallback);
  return {
    view: among(one('v'), Object.keys(VIEWS), 'overview') as View,
    flow: among(one('flow'), snapshot.flows.map((f) => f.id), snapshot.flows[0]?.id),
    case: among(one('case'), snapshot.cases.map((c) => c.id), snapshot.cases[0]?.id),
    level: among(one('level'), Object.keys(LEVELS)) as Level | '',
    module: among(one('module'), Object.keys(snapshot.modules)),
    series: among(one('s'), snapshot.series.map((s) => s.id)),
    division: among(one('d'), scores?.divisions.map((d) => d.id) ?? []),
  };
}

export const hrefFor = (view: View, extra: Record<string, string> = {}) => `/economy?${new URLSearchParams({ v: view, ...extra })}`;

const plain = (digits: number) => new Intl.NumberFormat('th-TH', { maximumFractionDigits: digits });
export function amount(value: number): string {
  const size = Math.abs(value);
  return plain(size >= 100 ? 0 : size >= 10 ? 1 : 2).format(value);
}
export const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${amount(Math.abs(value))}`;
export function changeText(latest: Latest): string {
  if (latest.break) return 'เทียบปีก่อนไม่ได้ (วิธีนับเปลี่ยน)';
  if (latest.change === null) return 'ยังเทียบปีก่อนไม่ได้';
  return `${signed(latest.change)}${latest.change_unit === '%' ? '%' : ` ${latest.change_unit}`} จากปีก่อน`;
}

const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
/** 2026-Q3, 2026-11, 2026-12-28 and 2026 in Thai, with the common-era year the publishers use. */
export function periodText(period: string): string {
  const quarter = /^(\d{4})-Q([1-4])$/.exec(period);
  if (quarter) return `ไตรมาส ${quarter[2]}/${quarter[1]}`;
  const day = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(period);
  if (!day) return period;
  return `${day[3] ? `${Number(day[3])} ` : ''}${MONTHS[Number(day[2]) - 1] ?? day[2]} ${day[1]}`;
}

export const STATUS: Record<string, string> = { observed: 'ข้อเท็จจริง', estimated: 'ค่าประมาณ', hypothesis: 'สมมติฐาน', unknown: 'บอกไม่ได้' };
/** What the outside figures do to a business: the arrow never stands without its words. */
export const WIND = {
  tail: { mark: '▲', text: 'ลมหนุน' }, level: { mark: '■', text: 'ทรงตัว' }, head: { mark: '▼', text: 'ลมต้าน' }, unknown: { mark: '–', text: 'ไม่มีข้อมูล' },
} as const;
export const VERDICT = {
  supported: { mark: '✓', text: 'ข้อมูลสนับสนุน' }, undecided: { mark: '?', text: 'ยังตัดสินไม่ได้' },
  contradicted: { mark: '✕', text: 'ข้อมูลค้าน' }, untestable: { mark: '–', text: 'ไม่มีข้อมูลให้ตรวจ' },
} as const;
