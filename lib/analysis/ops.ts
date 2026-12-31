/**
 * The owner's writes on the analysis cell, one function per operation. Each takes only the fields it names, so a
 * request cannot set anything else; the cell checks the values again. Server only.
 */
import { randomBytes } from 'node:crypto';

import { analysisCall } from '@/lib/cells/analysis';
import { CellError, cellRequest, type Env, resolveCell } from '@/lib/cells/core';
import { kindLabel, REQUIREMENT_KINDS } from './kinds';
import type { Artifact, Evidence, Project } from './types';

type Body = Record<string, unknown>;
type Op = (body: Body, env: Env) => Promise<unknown>;

/** Who approves here: the page is open to the owner only. */
const REVIEWER = 'เจ้าของ (Solo Web)';

const bad = () => new CellError('invalid', 'analysis');

export function whole(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) throw bad();
  return value;
}
function optionalWhole(value: unknown): number | null {
  return value === null || value === undefined || value === '' ? null : whole(value);
}
export function words(value: unknown, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw bad();
  return value.trim();
}
/** Empty text clears the field. */
function optionalWords(value: unknown, max: number): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || value.length > max) throw bad();
  return value.trim() ? value : null;
}
const yes = (value: unknown) => value === true;
function list(value: unknown, max: number): number[] {
  if (!Array.isArray(value) || value.length > max || value.some((v) => !Number.isSafeInteger(v) || v < 0)) throw bad();
  return value as number[];
}

/** A readable address part from the name; a Thai name gets a random one. */
export function slugFrom(name: string): string {
  const ascii = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  return ascii.length >= 3 ? ascii : `p-${randomBytes(4).toString('hex')}`;
}

/** Only the fields that were sent, so a form can change one thing. */
function pick(body: Body, readers: Record<string, (value: unknown) => unknown>): Body {
  return Object.fromEntries(Object.entries(readers).filter(([name]) => body[name] !== undefined).map(([name, read]) => [name, read(body[name])]));
}

const PROJECT = {
  name: (v: unknown) => words(v, 200), kind: (v: unknown) => words(v, 40), client_name: (v: unknown) => optionalWords(v, 200),
  summary: (v: unknown) => optionalWords(v, 5000), status: (v: unknown) => words(v, 40), stage: (v: unknown) => words(v, 40),
  goal_id: optionalWhole, project_ref: optionalWhole, repo: (v: unknown) => optionalWords(v, 200), live_url: (v: unknown) => optionalWords(v, 500),
};
const ARTIFACT = {
  title: (v: unknown) => words(v, 300), format: (v: unknown) => words(v, 20), body: (v: unknown) => optionalWords(v, 100_000),
  acceptance: (v: unknown) => optionalWords(v, 10_000), priority: (v: unknown) => optionalWords(v, 20), source: (v: unknown) => optionalWords(v, 500),
  client_visible: yes, change_note: (v: unknown) => optionalWords(v, 1000),
};
/** Approval is not here: it goes through `artifact.review`. */
const OPEN_STATUS = ['draft', 'in_review', 'retired'];

/** The task of an artifact: what to build, the acceptance criteria, and where to read more. */
export function taskFor(project: Project, item: Artifact, agent: boolean): Body {
  const lines = [`${kindLabel(item.kind)} ${item.key} (ฉบับที่ ${item.content_version}) ของโปรเจกต์ ${project.name}`, '', item.body ?? ''];
  if (item.acceptance) lines.push('', 'Acceptance:', item.acceptance);
  // platform-analysis-api `analysis-sync` finds the pull request by this line.
  lines.push('', `Traceability: ${project.slug}/${item.key}`, `Put this line in the pull request description: Traces: ${item.key}`);
  return {
    title: `${item.key} ${item.title}`.slice(0, 300), description: lines.join('\n').slice(0, 15_000), status: 'todo',
    priority: item.priority === 'must' ? 1 : item.priority === 'should' ? 2 : 3, project: project.slug,
    tags: ['analysis', ...(agent && project.repo ? ['agent:claude', `repo:${project.repo}`] : [])],
  };
}

export const OPS: Record<string, Op> = {
  'project.create': async (body, env) => {
    const fields = pick(body, PROJECT);
    if (!fields.name) throw bad();
    const made = await analysisCall(env, 'POST', '/v1/projects', { ...fields, slug: slugFrom(String(fields.name)) });
    return { id: made.id };
  },
  'project.update': async (body, env) => {
    await analysisCall(env, 'PATCH', `/v1/projects/${whole(body.id)}`, { ...pick(body, PROJECT), expected_version: whole(body.version) });
  },
  'artifact.create': async (body, env) => {
    const data = body.diagram_type ? { diagram_type: words(body.diagram_type, 40) } : undefined;
    const made = await analysisCall(env, 'POST', '/v1/artifacts', {
      ...pick(body, ARTIFACT), title: words(body.title, 300), project_id: whole(body.project_id), kind: words(body.kind, 40), ...(data ? { data } : {}),
    });
    return { id: made.id, key: made.key };
  },
  'artifact.update': async (body, env) => {
    const after = await analysisCall(env, 'PATCH', `/v1/artifacts/${whole(body.id)}`, { ...pick(body, ARTIFACT), expected_version: whole(body.version) });
    return { id: after.id };
  },
  'artifact.status': async (body, env) => {
    const status = words(body.status, 40);
    if (!OPEN_STATUS.includes(status)) throw bad();
    await analysisCall(env, 'PATCH', `/v1/artifacts/${whole(body.id)}`, { status, expected_version: whole(body.version) });
  },
  'artifact.review': async (body, env) => {
    await analysisCall(env, 'POST', `/v1/artifacts/${whole(body.id)}/review`, {
      content_version: whole(body.content_version), decision: words(body.decision, 40), reviewer: REVIEWER, note: optionalWords(body.note, 5000),
    });
  },
  'artifact.task': async (body, env) => {
    const item: Artifact = await analysisCall(env, 'GET', `/v1/artifacts/${whole(body.id)}`);
    const project: Project = await analysisCall(env, 'GET', `/v1/projects/${item.project_id}`);
    const known = await analysisCall(env, 'GET', `/v1/evidence?artifact_id=${item.id}&kind=task`);
    if ((known?.items as Evidence[] | undefined)?.length) throw new CellError('conflict', 'analysis', 409, 'already_exists');
    // An agent builds only what was approved as it is written now.
    const agent = yes(body.agent);
    if (agent && (item.status !== 'approved' || !REQUIREMENT_KINDS.includes(item.kind) || !project.repo)) throw bad();
    const made = await cellRequest(resolveCell('tasks', env, { timeoutMs: 20_000 }), 'PUT',
      `/v1/tasks/external/analysis/${encodeURIComponent(`${project.slug}/${item.key}`)}`, { body: taskFor(project, item, agent) });
    const number = made?.task?.number ?? made?.number;
    if (!number) throw new CellError('upstream', 'tasks');
    await analysisCall(env, 'POST', '/v1/evidence', { artifact_id: item.id, kind: 'task', ref: String(number), title: `${item.key} ${item.title}`.slice(0, 300), state: 'planned' });
    return { number };
  },
  'link.create': async (body, env) => {
    await analysisCall(env, 'POST', '/v1/links', { from_id: whole(body.from_id), to_id: whole(body.to_id), relation: words(body.relation, 40), note: optionalWords(body.note, 1000) });
  },
  'link.confirm': async (body, env) => { await analysisCall(env, 'POST', `/v1/links/${whole(body.id)}/confirm`); },
  'link.delete': async (body, env) => { await analysisCall(env, 'DELETE', `/v1/links/${whole(body.id)}`); },
  'evidence.create': async (body, env) => {
    await analysisCall(env, 'POST', '/v1/evidence', {
      artifact_id: whole(body.artifact_id), kind: words(body.kind, 40), ref: words(body.ref, 500), title: optionalWords(body.title, 300),
      url: optionalWords(body.url, 1000), state: words(body.state, 40),
    });
  },
  'evidence.state': async (body, env) => { await analysisCall(env, 'PATCH', `/v1/evidence/${whole(body.id)}`, { state: words(body.state, 40) }); },
  'evidence.confirm': async (body, env) => { await analysisCall(env, 'POST', `/v1/evidence/${whole(body.id)}/confirm`); },
  'evidence.delete': async (body, env) => { await analysisCall(env, 'DELETE', `/v1/evidence/${whole(body.id)}`); },
  'baseline.create': async (body, env) => {
    await analysisCall(env, 'POST', '/v1/baselines', { project_id: whole(body.project_id), name: words(body.name, 200), note: optionalWords(body.note, 2000) });
  },
  'share.create': async (body, env) => {
    const made = await analysisCall(env, 'POST', '/v1/shares', {
      project_id: whole(body.project_id), label: words(body.label, 200), can_submit: yes(body.can_submit), can_approve: yes(body.can_approve), days: whole(body.days),
    });
    return { token: made.token }; // shown once; the cell keeps only its hash
  },
  'share.revoke': async (body, env) => { await analysisCall(env, 'POST', `/v1/shares/${whole(body.id)}/revoke`); },
  'ai.run': async (body, env) => {
    const run = await analysisCall(env, 'POST', '/v1/ai-runs', {
      project_id: whole(body.project_id), role: words(body.role, 20), instruction: optionalWords(body.instruction, 10_000) ?? '', artifact_ids: list(body.artifact_ids ?? [], 200),
    }, { ai: true });
    return { id: run.id };
  },
  'ai.apply': async (body, env) => { await analysisCall(env, 'POST', `/v1/ai-runs/${whole(body.id)}/apply`, { items: list(body.items, 25) }); },
  'ai.dismiss': async (body, env) => { await analysisCall(env, 'POST', `/v1/ai-runs/${whole(body.id)}/dismiss`); },
};
