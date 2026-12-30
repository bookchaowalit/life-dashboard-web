import type { NextRequest } from 'next/server';

import { OPS } from '@/lib/analysis/ops';
import { analysisReason } from '@/lib/cells/analysis';
import { ownerAction } from '@/lib/cells/action-route';
import { CellError } from '@/lib/cells/core';

export const dynamic = 'force-dynamic';
export const maxDuration = 150; // an AI analyst may think for two minutes

/** One artifact: 100,000 characters of text and 10,000 of acceptance criteria, which JSON may escape. */
const MAX_BODY = 250_000;

/** POST { op, ...fields }: one operation of the BA and SA workspaces (lib/analysis/ops.ts). */
export function POST(request: NextRequest) {
  return ownerAction(request, (body, env) => {
    const op = typeof body.op === 'string' && Object.hasOwn(OPS, body.op) ? OPS[body.op] : null;
    if (!op) throw new CellError('invalid', 'analysis');
    return op(body, env);
  }, { maxBody: MAX_BODY, explain: analysisReason });
}
