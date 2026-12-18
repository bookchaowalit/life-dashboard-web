/** Server-side reads of course progress from the learning cell. Never throws: the course works without the cell. */
import { resolveCell, type Env } from '@/lib/cells/core';
import { LearningClient, type Saved } from '@/lib/cells/learning';
import { CONTENT } from './catalog';
import { answerKey } from './pages';
import { type Progress, score } from './progress';

async function saved(env: Env): Promise<Map<string, Saved>> {
  try { return await new LearningClient(resolveCell('learning', env)).saved(); } catch { return new Map(); }
}

export async function loadCourseProgress(env: Env): Promise<Record<string, Progress>> {
  const out: Record<string, Progress> = {};
  for (const [slug, s] of await saved(env)) if (Object.hasOwn(CONTENT, slug)) out[slug] = { ...score(s.answers, answerKey(slug)), savedAt: s.savedAt };
  return out;
}

export async function loadChapterAnswers(env: Env, slug: string): Promise<Saved> {
  return (await saved(env)).get(slug) ?? { answers: {}, savedAt: null };
}
