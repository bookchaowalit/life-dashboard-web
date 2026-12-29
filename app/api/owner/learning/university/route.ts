import type { NextRequest } from 'next/server';

import { ownerAction } from '@/lib/cells/action-route';
import { CellError } from '@/lib/cells/core';
import { coursesOf, isCourse, loadCatalog } from '@/lib/university';
import { readState, saveCourseState } from '@/modules/university/progress';

export const dynamic = 'force-dynamic';

/** POST { course, state, explained?, practised?, link? }: begin, finish or reopen one course of the curriculum. */
export function POST(request: NextRequest) {
  return ownerAction(request, async (body, env, session) => {
    if (!isCourse(body.course)) throw new CellError('invalid', 'learning');
    const { state, link } = readState(body);
    const catalog = await loadCatalog(session, env);
    if (!catalog.ok) throw new CellError(catalog.code, 'knowledge');
    const course = coursesOf(catalog.data).get(body.course);
    if (!course) throw new CellError('invalid', 'learning');
    await saveCourseState(env, course, state, link);
    return { course: course.id, state };
  });
}
