import type { NextRequest } from 'next/server';

import { ownerAction } from '@/lib/cells/action-route';
import { CellError, resolveCell } from '@/lib/cells/core';
import { cleanAnswers, LearningClient } from '@/lib/cells/learning';
import { answerKey, openChapter, optionCounts } from '@/modules/learn/pages';

export const dynamic = 'force-dynamic';

/** POST { slug, answers }: save today's quiz state of one Security Lab chapter to the learning cell (scored here). */
export function POST(request: NextRequest) {
  return ownerAction(request, async (body, env) => {
    const slug = typeof body.slug === 'string' ? body.slug : '';
    const chapter = openChapter(slug);
    if (!chapter) throw new CellError('invalid', 'learning');
    // An empty object is a deliberate reset; anything that is not an object is refused rather than saved as one.
    if (!body.answers || typeof body.answers !== 'object' || Array.isArray(body.answers)) throw new CellError('invalid', 'learning');
    const key = answerKey(slug);
    const answers = cleanAnswers(body.answers, key, optionCounts(slug));
    const result = await new LearningClient(resolveCell('learning', env)).saveQuiz(chapter, answers, key);
    return { slug, ...result };
  });
}
