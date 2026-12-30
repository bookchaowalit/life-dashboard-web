/** Practice results of the expertise quizzes in the learning cell. Practice only: they never become a level. */
import { resolveCell, type Env } from '@/lib/cells/core';
import { type Course, LearningClient, type Saved } from '@/lib/cells/learning';
import { asIndexes, lessonHref, type Quiz } from '@/lib/expertise';

export const PRACTICE: Course = {
  provider: 'expertise-practice', track: 'expertise', category: 'expertise',
  title: (chapter) => `ฝึก (ยังไม่ยืนยัน): ${chapter.title}`, url: (slug) => lessonHref(slug),
};

/** Never throws: the pages work without the cell. */
export async function loadPractice(env: Env): Promise<Map<string, Saved>> {
  try { return await new LearningClient(resolveCell('learning', env), PRACTICE).saved(); } catch { return new Map(); }
}

export async function savePractice(env: Env, quiz: Quiz, answers: Record<string, unknown>): Promise<boolean> {
  const given = asIndexes(quiz, answers);
  try {
    await new LearningClient(resolveCell('learning', env), PRACTICE)
      .saveQuiz({ slug: quiz.slug, no: '', title: quiz.title, en: 'ผลฝึกบนเว็บ ไม่ใช่หลักฐานความสามารถ' }, given.answers, given.key);
    return true;
  } catch { return false; }
}
