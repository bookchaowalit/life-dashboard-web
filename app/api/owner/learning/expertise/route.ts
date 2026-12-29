import type { NextRequest } from 'next/server';

import { ownerAction } from '@/lib/cells/action-route';
import { CellError } from '@/lib/cells/core';
import { isSlug, loadQuiz, markQuiz } from '@/lib/expertise';
import { savePractice } from '@/modules/expertise/practice';

export const dynamic = 'force-dynamic';

/**
 * POST { slug, bank, answers }: mark one complete quiz sheet. The key is read from the document store here and
 * goes back only with a pass. The result is kept as practice; a failed save does not lose the marking.
 */
export function POST(request: NextRequest) {
  return ownerAction(request, async (body, env, session) => {
    if (!isSlug(body.slug)) throw new CellError('invalid', 'knowledge');
    const quiz = await loadQuiz(session, env, body.slug);
    if (!quiz.ok) throw new CellError(quiz.code, 'knowledge');
    const marked = markQuiz(quiz.data, body.bank, body.answers);
    const saved = await savePractice(env, quiz.data, body.answers as Record<string, unknown>);
    return { ...marked, saved };
  });
}
