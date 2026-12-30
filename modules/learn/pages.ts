/** Server-side course data: page markup and quiz answer keys of the open chapters. */
import ch00 from './chapters/00-auth-architecture/content';
import ch12 from './chapters/12-machine-identity/content';
import { allChapters, CONTENT, type Chapter } from './catalog';

export const HTML: Record<string, string> = {
  '00-auth-architecture': ch00,
  '12-machine-identity': ch12,
};

type QuizItem = [string, string[], number, string];

/** The correct option index of every question of a chapter. */
const has = (o: object, k: string) => Object.hasOwn(o, k);

export function answerKey(slug: string): number[] {
  if (!has(CONTENT, slug)) return [];
  return ((CONTENT[slug]?.quiz ?? []) as QuizItem[]).map((q) => q[2]);
}

/** How many options each question has (for validating submitted answers). */
export function optionCounts(slug: string): number[] {
  if (!has(CONTENT, slug)) return [];
  return ((CONTENT[slug]?.quiz ?? []) as QuizItem[]).map((q) => q[1].length);
}

export function openChapter(slug: string): Chapter | null {
  return has(CONTENT, slug) && has(HTML, slug) ? (allChapters().find((c) => c.slug === slug) ?? null) : null;
}
