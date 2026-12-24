/** Server only: writes the owner's answer to a question (owner-questions.ts) into the decisions cell. */
import { CellClient } from './cell-client';
import { cellRequest, CellError, resolveCell, type Env, type FetchLike } from './core';
import { isQuestion, isWaiting, NONE, readComparison, type Answer } from '../owner-questions';

/** Records the owner's answer. The version is the one the owner looked at: a question changed since is a conflict. */
export async function sendAnswer(answer: Answer, env: Env, options: { fetch?: FetchLike; now?: Date } = {}): Promise<void> {
  const config = resolveCell('decisions', env, options.fetch ? { fetch: options.fetch } : {});
  const record = await new CellClient(config).get('decisions', answer.id);
  if (!record || !isQuestion(record)) throw new CellError('not_found', 'decisions');
  const comparison = readComparison(record);
  if (!isWaiting(record) || !comparison || record.version !== answer.version) throw new CellError('conflict', 'decisions');
  const none = answer.choice === NONE;
  if (!none && !comparison.options.some((o) => o.id === answer.choice)) throw new CellError('invalid', 'decisions');
  const verdict = none ? 'rejected' : 'approved';
  await cellRequest(config, 'PATCH', `/v1/decisions/${answer.id}`, { body: {
    status: verdict, approval_status: verdict, ...(none ? {} : { action_status: 'queued' }),
    decided_at: (options.now ?? new Date()).toISOString(), expected_version: answer.version,
    event: { event_type: verdict, actor: 'owner-web', reason: answer.note || null, metadata: { choice: answer.choice, content_hash: comparison.hash } },
  } });
}
