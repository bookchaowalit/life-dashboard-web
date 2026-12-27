import type { NextRequest } from 'next/server';

import { ownerAction } from '@/lib/cells/action-route';
import { CellError } from '@/lib/cells/core';
import { markQuiz } from '@/lib/expertise';
import { coursesOf, isCourse, loadCatalog, loadUniversityQuiz } from '@/lib/university';
import { savePractice } from '@/modules/university/progress';

export const dynamic = 'force-dynamic';

/** POST { slug, bank, answers }: mark one complete quiz sheet of a course here; the key goes back only with a pass. */
export function POST(request: NextRequest) {
  return ownerAction(request, async (body, env, session) => {
    if (!isCourse(body.slug)) throw new CellError('invalid', 'knowledge');
    const catalog = await loadCatalog(session, env);
    if (!catalog.ok) throw new CellError(catalog.code, 'knowledge');
    const course = coursesOf(catalog.data).get(body.slug);
    if (!course) throw new CellError('invalid', 'knowledge');
    const quiz = await loadUniversityQuiz(session, env, course.id, course.title);
    if (!quiz.ok) throw new CellError(quiz.code, 'knowledge');
    const marked = markQuiz(quiz.data, body.bank, body.answers);
    return { ...marked, saved: await savePractice(env, quiz.data, body.answers as Record<string, unknown>) };
  });
}
