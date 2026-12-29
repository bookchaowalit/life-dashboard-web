/**
 * The owner's personal university: courses, prerequisites, lessons, quizzes and research, read from the private
 * document store at request time. The file catalog.json is made by the hub's university.py. Progress is not in it:
 * that is kept in the learning cell, and it is the owner's own note, never proof of ability.
 */
import { createHash } from 'node:crypto';
import type { OwnerSession } from './auth';
import type { Env, FetchLike, Loaded } from './cells/core';
import { type Lesson, parseLesson, parseQuiz, type Quiz } from './expertise';
import { loaded, openStore } from './knowledge-store';

const ROOT = 'learning/university';
export const CATALOG_PATH = `${ROOT}/generated/catalog.json`;
export const lessonFile = (course: string) => `${ROOT}/lessons/${course}.md`;
export const quizFile = (course: string) => `${ROOT}/banks/${course}.json`;
export const HOME = '/learn/university';
export const courseHref = (course: string) => `${HOME}/${course}`;
export const RESEARCH = `${HOME}/research`;

const COURSE = /^[a-z]{2,12}-[1-3]-\d$/;
export const isCourse = (value: unknown): value is string => typeof value === 'string' && COURSE.test(value);

export type CourseState = 'none' | 'studying' | 'finished';
export interface Course {
  id: string; title: string; stage: number; extra: boolean; hours: number; needs: string[]; opens: string[]; topics: string[]; can: string[]; do: string; prove: string;
  lesson: string | null; questions: number; reviewed: string | null; papers: string[];
}
export interface Subject {
  id: string; name: string; target: number; can: string; project: string; links: string[]; field: string; sources: Array<{ name: string; url: string }>; courses: Course[];
}
export interface Faculty { id: number; name: string; name_th: string; note_th: string | null; subjects: Subject[] }
export interface Field { id: string; name: string; name_th: string; lab: string }
export interface Term { id: string; name_th: string; starts: string; main: string; side: string }
export interface Paper { id: string; doi: string; year: number; title: string; kind: string; courses: string[]; found_th: string; limits_th: string; checked_on: string | null }
export interface Study { id: string; status: string; title_th: string; design_th: string; measure_th: string; decide_th: string; courses: string[]; papers: string[] }
export interface Catalog { schema: string; built_on: string; fields: Field[]; terms: Term[]; faculties: Faculty[]; papers: Paper[]; studies: Study[]; study_rules: string[] }

const texts = (...values: unknown[]) => values.every((v) => typeof v === 'string');
const lines = (value: unknown): value is string[] => Array.isArray(value) && texts(...value);
const https = (value: unknown) => typeof value === 'string' && value.startsWith('https://');

function goodCourse(c: Course): boolean {
  return Boolean(c) && isCourse(c.id) && texts(c.title, c.do, c.prove) && [1, 2, 3].includes(c.stage) && typeof c.extra === 'boolean' && Number.isInteger(c.hours) && Number.isInteger(c.questions)
    && [c.needs, c.opens, c.topics, c.can, c.papers].every(lines) && (c.lesson === null || texts(c.lesson)) && (c.reviewed === null || texts(c.reviewed));
}
function goodSubject(s: Subject): boolean {
  return Boolean(s) && texts(s.id, s.name, s.can, s.project, s.field) && Number.isInteger(s.target) && lines(s.links)
    && Array.isArray(s.sources) && s.sources.every((x) => x && texts(x.name) && https(x.url)) && Array.isArray(s.courses) && s.courses.every(goodCourse);
}

/** The expected shape with every reference pointing at something, or an error: the page then says "not available". */
export function parseCatalog(text: string): Catalog {
  const c = JSON.parse(text) as Catalog;
  const shape = c?.schema === 'solo-empire.university-catalog.v1' && texts(c.built_on) && lines(c.study_rules)
    && Array.isArray(c.faculties) && c.faculties.length > 0 && c.faculties.every((f) => f && texts(f.name, f.name_th) && (f.note_th === null || texts(f.note_th)) && Array.isArray(f.subjects) && f.subjects.every(goodSubject))
    && Array.isArray(c.fields) && c.fields.every((f) => f && texts(f.id, f.name, f.name_th, f.lab))
    && Array.isArray(c.terms) && c.terms.every((t) => t && texts(t.id, t.name_th, t.starts, t.main, t.side))
    && Array.isArray(c.papers) && c.papers.every((p) => p && texts(p.id, p.doi, p.title, p.kind, p.found_th, p.limits_th) && Number.isInteger(p.year) && lines(p.courses) && (p.checked_on === null || texts(p.checked_on)))
    && Array.isArray(c.studies) && c.studies.every((s) => s && texts(s.id, s.status, s.title_th, s.design_th, s.measure_th, s.decide_th) && lines(s.courses) && lines(s.papers));
  if (!shape) throw new Error('unexpected catalog');
  const subjects = subjectsOf(c);
  const courses = new Set(subjects.flatMap((s) => s.courses.map((x) => x.id)));
  const [subjectIds, fields, papers] = [new Set(subjects.map((s) => s.id)), new Set(c.fields.map((f) => f.id)), new Set(c.papers.map((p) => p.id))];
  const linked = subjects.every((s) => fields.has(s.field) && s.courses.every((x) => [...x.needs, ...x.opens].every((n) => courses.has(n)) && x.papers.every((p) => papers.has(p))))
    && c.terms.every((t) => subjectIds.has(t.main) && subjectIds.has(t.side)) && [...c.papers, ...c.studies].every((x) => x.courses.every((n) => courses.has(n)));
  if (!linked) throw new Error('unexpected catalog');
  return c;
}

export const subjectsOf = (c: Catalog): Subject[] => c.faculties.flatMap((f) => f.subjects);
export const coursesOf = (c: Catalog): Map<string, Course & { subject: Subject }> => new Map(subjectsOf(c).flatMap((s) => s.courses.map((x) => [x.id, { ...x, subject: s }] as const)));

export type States = Map<string, CourseState>;
export const stateOf = (states: States, course: string): CourseState => states.get(course) ?? 'none';
export const missing = (course: Course, states: States): string[] => course.needs.filter((n) => stateOf(states, n) !== 'finished');

export interface Suggestion { course: Course & { subject: Subject }; why: string }

/** What to study now: courses already begun, then this term's main and side subject, one open course of each. */
export function suggestions(c: Catalog, states: States, today: string): Suggestion[] {
  const all = coursesOf(c);
  const begun = [...all.values()].filter((x) => stateOf(states, x.id) === 'studying').map((course) => ({ course, why: 'กำลังเรียนอยู่' }));
  const terms = [...c.terms].sort((a, b) => a.starts.localeCompare(b.starts));
  const term = terms.filter((t) => t.starts <= today).pop() ?? terms[0];
  const out = [...begun];
  for (const [subject, role] of term ? [[term.main, 'วิชาหลัก'], [term.side, 'วิชาเสริม']] as const : []) {
    if (begun.some((b) => b.course.subject.id === subject)) continue;
    const todo = [...all.values()].filter((x) => x.subject.id === subject && !x.extra && stateOf(states, x.id) === 'none');
    // A subject may rest on another one: then its first unfinished ground comes first.
    const first = todo.find((x) => !missing(x, states).length);
    const ground = first ?? [...all.values()].find((x) => stateOf(states, x.id) === 'none' && !missing(x, states).length && todo.some((t) => reaches(all, t.id, x.id)));
    if (ground && !out.some((o) => o.course.id === ground.id)) out.push({ course: ground, why: `${role}ของ${term.starts > today ? 'ภาคที่จะถึง' : 'ภาคนี้'} (${term.name_th})${first ? '' : ' ต้องเรียนตัวนี้ก่อน'}` });
  }
  return out;
}

function reaches(all: Map<string, Course>, from: string, to: string, seen = new Set<string>()): boolean {
  if (seen.has(from)) return false;
  seen.add(from);
  return (all.get(from)?.needs ?? []).some((n) => n === to || reaches(all, n, to, seen));
}

export interface Count { finished: number; studying: number; target: number }
/** Progress over the courses that belong to the owner's targets; extra ones do not make the total larger. */
export function count(courses: Course[], states: States): Count {
  const wanted = courses.filter((x) => !x.extra);
  const is = (state: CourseState) => wanted.filter((x) => stateOf(states, x.id) === state).length;
  return { finished: is('finished'), studying: is('studying'), target: wanted.length };
}

// ─── Loaders ───

export function loadCatalog(session: OwnerSession, env: Env, doFetch?: FetchLike): Promise<Loaded<Catalog>> {
  return loaded(async () => parseCatalog(await (await openStore(session, env, doFetch)).read(CATALOG_PATH)));
}

export function loadUniversityLesson(session: OwnerSession, env: Env, course: string, doFetch?: FetchLike): Promise<Loaded<Lesson>> {
  return loaded(async () => {
    const text = await (await openStore(session, env, doFetch)).read(lessonFile(course));
    return { ...parseLesson(course, text), title: /^\s*# (.+)$/m.exec(text)?.[1].trim() ?? course };
  });
}

/** The quiz files of the university carry no title; the course gives it. */
export function parseUniversityQuiz(course: string, title: string, text: string): Quiz {
  const raw = JSON.parse(text) as { id?: unknown };
  if (raw?.id !== course) throw new Error('unexpected quiz');
  return { ...parseQuiz(course, JSON.stringify({ ...raw, id: `expertise-${course}`, title })), bank: createHash('sha256').update(text).digest('hex') };
}

export function loadUniversityQuiz(session: OwnerSession, env: Env, course: string, title: string, doFetch?: FetchLike): Promise<Loaded<Quiz>> {
  return loaded(async () => parseUniversityQuiz(course, title, await (await openStore(session, env, doFetch)).read(quizFile(course))));
}
