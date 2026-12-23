import type { NextRequest } from 'next/server';

import { ownerAction } from '@/lib/cells/action-route';
import { CellError } from '@/lib/cells/core';
import { sendAnswer } from '@/lib/cells/owner-answers';
import { readAnswer } from '@/lib/owner-questions';

export const dynamic = 'force-dynamic';

/** POST { id, version, choice, note? }: the owner's answer to a question an AI filed ("none" = none of the options). */
export function POST(request: NextRequest) {
  return ownerAction(request, async (body, env) => {
    const answer = readAnswer(body);
    if (!answer) throw new CellError('invalid', 'decisions');
    await sendAnswer(answer, env);
    return { id: answer.id };
  });
}
