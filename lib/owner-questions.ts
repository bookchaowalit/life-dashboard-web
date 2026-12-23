/**
 * Questions an AI filed for the owner (hub `infra/scripts/agent/decision_desk.py`), kept as records of the
 * decisions cell: `source_type` owner-question, the comparison in `evidence_refs[0]`. The desk carries out an
 * answer only when its event names one of the options shown and this app's own identity approved it.
 * No server code here: the chooser runs in the browser and imports this file (sending is in cells/owner-answers.ts).
 */
import type { CellRecord } from './cells/cell-client';

export const SOURCE = 'owner-question';
export const NONE = 'none';
export const NOTE_MAX = 500;

export interface Option {
  id: string; title: string; summary: string; pros: string[]; cons: string[]; cells: Record<string, string>; effect: Effect;
}
/** What the desk does with a task when the option is chosen; shown in fixed words, whatever the option's text says. */
export const EFFECTS = { go: 'งานจะเดินต่อ', hold: 'งานจะรอไว้ก่อน', cancel: 'งานจะถูกยกเลิก' } as const;
/** The same for a question an AI asked without a task: the answer only goes back to that AI. */
export const REPLIES = { go: 'บอก AI ให้ทำตามข้อนี้', hold: 'บอก AI ให้รอไว้ก่อน', cancel: 'บอก AI ว่าไม่ต้องทำ' } as const;
export type Effect = keyof typeof EFFECTS;
export interface Comparison {
  question: string; why: string; criteria: string[]; options: Option[]; recommended: string; recommendReason: string;
  sources: Array<{ title: string; url: string }>; askedBy: string; link: string; researched: boolean; hash: string; scope: string;
}

const str = (value: unknown) => (typeof value === 'string' ? value : '');
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v !== '') : []);
const webLink = (value: unknown) => (/^https?:\/\/[^\s"'<>]+$/.test(str(value)) ? str(value) : '');

/** A sensitive one is left to the plain list, which hides its text. */
export const isQuestion = (d: CellRecord) => d.source_type === SOURCE && d.privacy_class !== 'sensitive';
/** One the queue lists; any other (deferred, not comparable) stays in the plain list, so that it is never lost. */
export const isShown = (d: CellRecord) => isWaiting(d) || (isQuestion(d) && d.approval_status === 'approved');
export const isWaiting = (d: CellRecord) => isQuestion(d) && d.approval_status === 'pending' && d.status === 'proposed' && readComparison(d) !== null;

/** The comparison of a record, checked field by field; null when it is not one the page can show. */
export function readComparison(record: CellRecord): Comparison | null {
  const c = Array.isArray(record.evidence_refs) ? record.evidence_refs[0] : null;
  if (!c || typeof c !== 'object' || c.kind !== 'owner-comparison' || c.v !== 1 || !str(c.content_hash) || !Array.isArray(c.options)) return null;
  const options: Option[] = c.options.filter((o: any) => o && /^[a-e]$/.test(str(o.id)) && str(o.title) && Object.hasOwn(EFFECTS, str(o.effect))).map((o: any) => ({
    id: o.id, title: o.title, summary: str(o.summary), pros: strings(o.pros), cons: strings(o.cons), effect: o.effect,
    cells: Object.fromEntries(Object.entries(o.cells ?? {}).filter((e): e is [string, string] => typeof e[1] === 'string')),
  }));
  if (options.length < 2 || new Set(options.map((o) => o.id)).size !== options.length) return null;
  return {
    question: str(c.question) || str(record.title), why: str(c.why), criteria: strings(c.criteria), options,
    recommended: options.some((o) => o.id === c.recommended) ? c.recommended : '', recommendReason: str(c.recommend_reason),
    sources: (Array.isArray(c.sources) ? c.sources : []).filter((s: any) => webLink(s?.url)).map((s: any) => ({ title: str(s.title) || s.url, url: s.url })),
    askedBy: str(c.asked_by), link: webLink(c.link), researched: str(c.researched_at) !== '', hash: c.content_hash, scope: str(c.scope),
  };
}

export interface Answer { id: number; version: number; choice: string; note: string }

/** The request body as an answer; null when a field is wrong ("none of these" needs a reason). */
export function readAnswer(body: Record<string, unknown>): Answer | null {
  const { id, version, choice } = body;
  const note = body.note === undefined ? '' : body.note;
  const whole = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
  if (!whole(id) || !whole(version) || typeof choice !== 'string' || typeof note !== 'string') return null;
  if (!(choice === NONE || /^[a-e]$/.test(choice)) || note.length > NOTE_MAX || (choice === NONE && !note.trim())) return null;
  return { id, version, choice, note: note.trim() };
}
