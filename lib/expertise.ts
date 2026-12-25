/**
 * Skills, lessons, quizzes and certificates of the owner's expertise factory, read from the private document
 * store at request time. Levels and held certificates are shown exactly as status.json has them: nothing on
 * this site can raise a level. A quiz passed here is practice until the owner confirms the proof themself.
 */
import { createHash, randomInt } from 'node:crypto';
import type { OwnerSession } from './auth';
import { CellError, type Env, type FetchLike, type Loaded } from './cells/core';
import { type DocumentStore, loaded, openStore } from './knowledge-store';

const ROOT = 'learning/expertise';
export const STATUS_PATH = `${ROOT}/generated/status.json`;
export const CERTIFICATES_PATH = `${ROOT}/generated/CERTIFICATIONS.md`;
export const LESSONS_PREFIX = `${ROOT}/lessons/`;
export const lessonPath = (slug: string) => `${LESSONS_PREFIX}${slug}.md`;
export const quizPath = (slug: string) => `quiz/expertise-${slug}.json`;
export const lessonHref = (slug: string) => `/learn/expertise/${slug}`;
/** The share of right answers that passes, as in the command line tool. */
export const PASS_PERCENT = 80;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const isSlug = (value: unknown): value is string => typeof value === 'string' && value.length <= 80 && SLUG.test(value);

const texts = (...values: unknown[]) => values.every((v) => typeof v === 'string');
const whole = (...values: unknown[]) => values.every((v) => Number.isInteger(v) && (v as number) >= 0);
const level = (...values: unknown[]) => whole(...values) && values.every((v) => (v as number) <= 5);

// ─── status.json: next steps and the competency matrix ───

export interface Area {
  domain: string; area: string; name_th: string; proven: number; target: number;
  delivered_0_to_6: number | ''; waiting: number; why_th: string;
}
export interface NextStep { area: string; name_th: string; level: number; target: number; step: number; do_th: string; why: string[] }
export interface Status {
  schema: string; built_at: string; levels: Record<string, string>; areas: Area[]; next: NextStep[];
  counts: { certifications: number; certifications_held: number };
}

/** What the page reads must be there in the expected shape, or it says "not available" instead of guessing. */
export function parseStatus(text: string): Status {
  const s = JSON.parse(text) as Status;
  const good = s?.schema === 'solo-empire.expertise-status.v1' && texts(s.built_at) && !Number.isNaN(Date.parse(s.built_at))
    && s.levels && [0, 1, 2, 3, 4, 5].every((n) => texts(s.levels[n]))
    && Array.isArray(s.areas) && s.areas.every((a) => a && texts(a.domain, a.area, a.name_th, a.why_th)
      && level(a.proven, a.target) && whole(a.waiting) && (a.delivered_0_to_6 === '' || whole(a.delivered_0_to_6)))
    && Array.isArray(s.next) && s.next.every((n) => n && texts(n.area, n.name_th, n.do_th)
      && level(n.level, n.target, n.step) && Array.isArray(n.why) && texts(...n.why))
    && s.counts && whole(s.counts.certifications, s.counts.certifications_held);
  if (!good) throw new Error('unexpected status');
  return s;
}

/** The lesson a next step points at, when the step is "read the lesson and take its quiz". */
export function lessonOfStep(step: Pick<NextStep, 'do_th'>): string | null {
  return /`quiz start ([a-z0-9-]+)`/.exec(step.do_th)?.[1] ?? null;
}

export function byDomain(areas: Area[]): Array<{ domain: string; areas: Area[] }> {
  const groups = new Map<string, Area[]>();
  for (const a of areas) groups.set(a.domain, [...(groups.get(a.domain) ?? []), a]);
  return [...groups].map(([domain, list]) => ({ domain, areas: list }));
}

// ─── CERTIFICATIONS.md: the generated certificate list ───

export interface Certificate {
  name: string; held: boolean; issuer: string; status: string; change: string;
  why: string; needs: string; qualifies: string; cost: string; validity: string; unknown: string;
}
export interface CertificateGroup { name: string; certificates: Certificate[] }

const LINES = {
  why: 'เรื่องสิทธิ์ของเจ้าของ', needs: 'ต้องมีก่อน', qualifies: 'คุณสมบัติ', cost: 'ค่าใช้จ่าย', validity: 'อายุใบ', unknown: 'ยังไม่รู้',
} as const;

function parseCertificate(block: string): Certificate {
  const [name, ...rest] = block.split('\n');
  const lines = rest.filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());
  const first = /^ได้แล้ว: (ใช่|ยัง) · ผู้ออก: (.+?) · สถานะ: ([a-z_-]+)(?: · (.+))?$/.exec(lines[0] ?? '');
  if (!first) throw new Error('unexpected certificate');
  const value = (key: keyof typeof LINES) => lines.find((l) => l.startsWith(`${LINES[key]}: `))?.slice(LINES[key].length + 2) ?? '';
  return {
    name: name.trim(), held: first[1] === 'ใช่', issuer: first[2], status: first[3], change: first[4] ?? '',
    why: value('why'), needs: value('needs'), qualifies: value('qualifies'), cost: value('cost'), validity: value('validity'), unknown: value('unknown'),
  };
}

/** The list says how many certificates each group has; fewer than that means the file changed shape. */
export function parseCertificates(text: string): CertificateGroup[] {
  const groups = text.split(/^## /m).slice(1).map((section): CertificateGroup => {
    const head = /^(.+) \((\d+)\)$/.exec(section.split('\n', 1)[0].trim());
    const certificates = section.split(/^### /m).slice(1).map(parseCertificate);
    if (!head || certificates.length !== Number(head[2])) throw new Error('unexpected certificate group');
    return { name: head[1], certificates };
  });
  if (!groups.length) throw new Error('no certificates');
  return groups;
}

/** A certificate shows as held only when status.json counts the same number of them; otherwise none does. */
export function confirmHeld(groups: CertificateGroup[], status: Status | null): CertificateGroup[] {
  const marked = groups.flatMap((g) => g.certificates).filter((c) => c.held).length;
  if (status?.counts.certifications_held === marked) return groups;
  return groups.map((g) => ({ ...g, certificates: g.certificates.map((c) => ({ ...c, held: false })) }));
}

/** The first cost when it is the exam fee, for the short row; the full list is in the details. */
export function examFee(cost: string): string | null {
  const first = cost.split(' · ')[0];
  return first.startsWith('ค่าสอบ') ? (/([\d,.]+ [A-Z]{3})$/.exec(first)?.[1] ?? null) : null;
}

// ─── Lessons ───

export interface LessonInfo { slug: string; title: string; description: string; time: string; area: string }
export interface Lesson extends LessonInfo { body: string }

export function parseLesson(slug: string, text: string): Lesson {
  const front = /^---\n([\s\S]*?)\n---\n/.exec(text);
  const meta = (key: string) => (front?.[1] ?? '').split('\n').find((l) => l.startsWith(`${key}: `))
    ?.slice(key.length + 2).trim().replace(/^(["'])(.*)\1$/, '$2') ?? '';
  const body = text.slice(front?.[0].length ?? 0).replace(/^\s*# .+\n/, '').trim();
  if (!body) throw new Error('empty lesson');
  return {
    slug, title: meta('title') || slug, description: meta('description'), body,
    time: /ใช้เวลาราว ([^·\n]+)/.exec(body)?.[1].trim() ?? '', area: /กลุ่มวิชา `([a-z0-9-]+)`/.exec(body)?.[1] ?? '',
  };
}

async function lessonList(store: DocumentStore): Promise<LessonInfo[]> {
  const slugs = (await store.list(LESSONS_PREFIX)).filter((p) => p.startsWith(LESSONS_PREFIX) && p.endsWith('.md'))
    .map((p) => p.slice(LESSONS_PREFIX.length, -3)).filter(isSlug);
  return Promise.all(slugs.map(async (slug) => {
    try {
      const { body: _body, ...info } = parseLesson(slug, await store.read(lessonPath(slug)));
      return info;
    } catch { // One unreadable lesson keeps its row; its own page then says what is wrong.
      return { slug, title: slug, description: '', time: '', area: '' };
    }
  }));
}

// ─── Quizzes: the key stays on the server ───

type Letter = 'A' | 'B' | 'C' | 'D';
export const LETTERS: readonly Letter[] = ['A', 'B', 'C', 'D'];
interface Question { id: string; prompt: string; choices: Record<Letter, string>; answer: Letter; explanation: string }
/** `bank` is a fingerprint of the whole quiz, so answers are never marked against a changed one. */
export interface Quiz { slug: string; title: string; bank: string; questions: Question[] }
/** What the browser gets: no answer and no explanation. */
export interface QuizSheet {
  slug: string; bank: string;
  questions: Array<{ id: string; prompt: string; choices: Array<{ id: Letter; text: string }> }>;
}
export interface Marked {
  right: number; total: number; passed: boolean; wrong: string[];
  /** Only after a pass, as in the command line tool. */
  review: Array<{ id: string; answer: Letter; explanation: string }> | null;
}

export function parseQuiz(slug: string, text: string): Quiz {
  const raw = JSON.parse(text) as { id: string; title: string; questions: Question[] };
  const list = raw?.questions;
  const good = raw?.id === `expertise-${slug}` && texts(raw.title) && Array.isArray(list) && list.length > 0
    && new Set(list.map((q) => q?.id)).size === list.length
    && list.every((q) => q && texts(q.id, q.prompt, q.explanation) && q.choices && Object.keys(q.choices).length === LETTERS.length
      && texts(...LETTERS.map((l) => q.choices[l])) && LETTERS.includes(q.answer));
  if (!good) throw new Error('unexpected quiz');
  return { slug, title: raw.title, bank: createHash('sha256').update(text).digest('hex'), questions: list };
}

function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A fresh sheet: questions and choices in a new order every time. Fields are picked one by one on purpose. */
export function sheetOf(quiz: Quiz): QuizSheet {
  return {
    slug: quiz.slug, bank: quiz.bank,
    questions: shuffled(quiz.questions).map((q) => ({
      id: q.id, prompt: q.prompt, choices: shuffled(LETTERS).map((id) => ({ id, text: q.choices[id] })),
    })),
  };
}

/** Marks a complete sheet. Every question needs an answer, so the key cannot be read out one question at a time. */
export function markQuiz(quiz: Quiz, bank: unknown, answers: unknown): Marked {
  if (bank !== quiz.bank) throw new CellError('conflict', 'knowledge');
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) throw new CellError('invalid', 'knowledge');
  const given = answers as Record<string, unknown>;
  const complete = Object.keys(given).length === quiz.questions.length
    && quiz.questions.every((q) => Object.hasOwn(given, q.id) && LETTERS.includes(given[q.id] as Letter));
  if (!complete) throw new CellError('invalid', 'knowledge');
  const wrong = quiz.questions.filter((q) => given[q.id] !== q.answer).map((q) => q.id);
  const total = quiz.questions.length;
  const right = total - wrong.length;
  const passed = right * 100 >= total * PASS_PERCENT;
  return { right, total, passed, wrong, review: passed ? quiz.questions.map(({ id, answer, explanation }) => ({ id, answer, explanation })) : null };
}

/** Answers and key as numbers by question position, the form the learning cell keeps. */
export function asIndexes(quiz: Quiz, answers: Record<string, unknown>): { answers: Record<string, number>; key: number[] } {
  return {
    answers: Object.fromEntries(quiz.questions.map((q, i) => [String(i), LETTERS.indexOf(answers[q.id] as Letter)])),
    key: quiz.questions.map((q) => LETTERS.indexOf(q.answer)),
  };
}

// ─── Loaders ───

export interface Overview { status: Loaded<Status>; lessons: Loaded<LessonInfo[]>; certificates: Loaded<CertificateGroup[]> }

/** Each part loads on its own: a broken certificate list does not hide the lessons. */
export async function loadOverview(session: OwnerSession, env: Env, doFetch?: FetchLike): Promise<Overview> {
  const store = await loaded(() => openStore(session, env, doFetch));
  if (!store.ok) return { status: store, lessons: store, certificates: store };
  const [status, lessons, certificates] = await Promise.all([
    loaded(async () => parseStatus(await store.data.read(STATUS_PATH))),
    loaded(() => lessonList(store.data)),
    loaded(async () => parseCertificates(await store.data.read(CERTIFICATES_PATH))),
  ]);
  return {
    status, lessons,
    certificates: certificates.ok ? { ok: true, data: confirmHeld(certificates.data, status.ok ? status.data : null) } : certificates,
  };
}

export function loadLesson(session: OwnerSession, env: Env, slug: string, doFetch?: FetchLike): Promise<Loaded<Lesson>> {
  return loaded(async () => parseLesson(slug, await (await openStore(session, env, doFetch)).read(lessonPath(slug))));
}

export function loadQuiz(session: OwnerSession, env: Env, slug: string, doFetch?: FetchLike): Promise<Loaded<Quiz>> {
  return loaded(async () => parseQuiz(slug, await (await openStore(session, env, doFetch)).read(quizPath(slug))));
}
