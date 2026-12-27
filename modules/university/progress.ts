/** The owner's own progress through the courses, and practice results of the quizzes, both in the learning cell. */
import { CellError, resolveCell, type Env } from '@/lib/cells/core';
import { type Course as CellCourse, LearningClient, type Saved } from '@/lib/cells/learning';
import { asIndexes, type Quiz } from '@/lib/expertise';
import { type Course, courseHref, type CourseState, isCourse, type States } from '@/lib/university';

export const PROGRESS: CellCourse = {
  provider: 'university', track: 'university', category: 'university', title: (chapter) => `รายวิชา ${chapter.title}`, url: (slug) => courseHref(slug),
};
export const PRACTICE: CellCourse = {
  provider: 'university-practice', track: 'university', category: 'university', title: (chapter) => `ฝึก (ยังไม่ยืนยัน): ${chapter.title}`, url: (slug) => courseHref(slug),
};
const STATES: readonly CourseState[] = ['none', 'studying', 'finished'];
export const LINK_MIN = 10;
export const LINK_MAX = 400;

export interface Progress { states: States; practice: Map<string, Saved>; ok: boolean }

/** Never throws: the pages can be read without the cell, and then say that progress is not shown. */
export async function loadProgress(env: Env): Promise<Progress> {
  try {
    const config = resolveCell('learning', env);
    const [kept, practice] = await Promise.all([new LearningClient(config, PROGRESS).states(), new LearningClient(config, PRACTICE).saved()]);
    const states: States = new Map();
    for (const [course, state] of kept) if (isCourse(course) && STATES.includes(state as CourseState)) states.set(course, state as CourseState);
    return { states, practice, ok: true };
  } catch { return { states: new Map(), practice: new Map(), ok: false }; }
}

/**
 * The curriculum's own rule for finishing a course: explained to someone without notes, 80% of the exercises right,
 * and one written link to another subject. Without all three the course stays open.
 */
export function readState(body: Record<string, unknown>): { state: CourseState; link: string } {
  const state = body.state as CourseState;
  const link = typeof body.link === 'string' ? body.link.trim() : '';
  if (!STATES.includes(state)) throw new CellError('invalid', 'learning');
  if (state !== 'finished') return { state, link: '' };
  if (body.explained !== true || body.practised !== true || link.length < LINK_MIN || link.length > LINK_MAX) throw new CellError('invalid', 'learning');
  return { state, link };
}

export async function saveCourseState(env: Env, course: Course, state: CourseState, link: string): Promise<void> {
  await new LearningClient(resolveCell('learning', env), PROGRESS)
    .saveState({ slug: course.id, no: '', title: course.title, en: `ขั้น ${course.stage} ราว ${course.hours} ชม.` }, state, state === 'finished' ? 'completed' : state === 'studying' ? 'in_progress' : 'assigned', link ? { link } : {});
}

export async function savePractice(env: Env, quiz: Quiz, answers: Record<string, unknown>): Promise<boolean> {
  const given = asIndexes(quiz, answers);
  try {
    await new LearningClient(resolveCell('learning', env), PRACTICE).saveQuiz({ slug: quiz.slug, no: '', title: quiz.title, en: 'ผลฝึกบนเว็บ ไม่ใช่หลักฐานความสามารถ' }, given.answers, given.key);
    return true;
  } catch { return false; }
}
