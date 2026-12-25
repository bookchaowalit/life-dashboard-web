/**
 * Life overview (/life), read only: the goals the owner chose by area, each with its next step and its evidence,
 * plus workload, habits, the planning cycle and time per kind of life. Every part has its own Loaded state, so one
 * cell that cannot be read does not hide the rest. What has no data is null, never 0.
 */
import { areaOfContext, ownerOnlyContext, type AreaId } from '@/lib/life/areas';
import { CellClient, type CellRecord } from './cell-client';
import { addDays, bangkokDate, load, MAX_PAGES, resolveCell, type Env, type Loaded } from './core';
import { loadTime, type LifeOptions, type TimeView } from './life';
import { loadHabits, type HabitsView } from './loaders';
import { TasksClient, type Task } from './tasks';
import { loadOperating, type OperatingView } from './work';

/** An active goal with no finished step for this many days is standing still. */
export const STALL_DAYS = 14;
export const SOON_DAYS = 14;
const FOCUS_MAX = 3;

export type GoalFlag = 'overdue' | 'due_soon' | 'stalled' | 'no_next_step';
export interface LifeStep { title: string; status: string; due: string | null; done: string | null; priority: number; sort: number; number: number | null }
export interface LifeGoal {
  id: number; title: string; status: string; area: AreaId | null; ownerOnly: boolean; priority: number;
  start: string | null; due: string | null; when: 'now' | 'later' | 'someday'; flags: GoalFlag[];
  next: LifeStep | null; done: number; total: number; blocked: number; lastDone: string | null; recorded: number;
}
export interface Workload { open: number; ai: number; doing: number; blocked: number; overdue: number; undated: number; week: number }
export interface GoalsPart { goals: LifeGoal[]; generated: number; focus: LifeGoal[] }
export interface LifeOverview {
  today: string; goals: Loaded<GoalsPart>; workload: Loaded<Workload>;
  /** false: tasks linked to goals could not be read, so "no next step" is not claimed for a goal. */
  tasksKnown: boolean;
  habits: Loaded<HabitsView>; operating: Loaded<OperatingView>; time: Loaded<TimeView>;
}

const OPEN_GOAL = ['active', 'planning'];

/** The owner's calendar day (Bangkok) of a date or timestamp. */
export function ownerDay(value: unknown): string | null {
  if (!value) return null;
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const time = new Date(text);
  return Number.isNaN(time.getTime()) ? null : bangkokDate(time);
}

/** Goals a script made for every role in the catalog; the owner never picked them. */
const isGenerated = (g: CellRecord) => /^(personal-)?role:/.test(String(g.domain ?? ''));
/** Done by an AI. `agent:gate` marks a task only the owner may close, so that one is the owner's. */
const isAgentTask = (t: Task) => !t.tags.includes('agent:gate') && t.tags.some((tag) => tag.startsWith('agent:'));

const priorityOf = (value: unknown): number => (typeof value === 'number' ? value : 99);
/** A finished step without a finish date counts from its last change. */
const finished = (r: CellRecord) => ownerDay(r.completed_at ?? r.updated_at);

const stepOrder = (a: LifeStep, b: LifeStep) =>
  Number(b.status === 'in_progress') - Number(a.status === 'in_progress')
  || (a.due ?? '9').localeCompare(b.due ?? '9') || a.priority - b.priority || a.sort - b.sort;

interface GoalRows { goals: CellRecord[]; goalTasks: CellRecord[]; contextLinks: CellRecord[] }
interface TaskRows { tasks: Task[]; links: Array<{ task: number; goal: number }> }

export function assessGoals(rows: GoalRows, taskRows: TaskRows | null, today: string): GoalsPart {
  const steps = new Map<number, LifeStep[]>();
  const add = (goal: number, step: LifeStep) => {
    if (step.status !== 'cancelled') steps.set(goal, [...(steps.get(goal) ?? []), step]);
  };
  for (const t of rows.goalTasks) {
    add(Number(t.goal_id), { title: String(t.title ?? ''), status: String(t.status), due: ownerDay(t.due_date),
      done: finished(t), priority: priorityOf(t.priority), sort: Number(t.sort_order) || 0, number: null });
  }
  const byNumber = new Map((taskRows?.tasks ?? []).map((t) => [t.number, t]));
  for (const link of taskRows?.links ?? []) {
    const t = byNumber.get(link.task);
    if (t) add(link.goal, { title: t.title, status: t.status, due: t.due_date, done: ownerDay(t.completed_at), priority: t.priority ?? 99, sort: 0, number: t.number });
  }
  const contexts = new Map<number, unknown[]>(); // a goal may have more than one primary context
  for (const l of rows.contextLinks) {
    if (l.relation_type === 'primary') contexts.set(Number(l.goal_id), [...(contexts.get(Number(l.goal_id)) ?? []), l.context_id]);
  }

  const open = rows.goals.filter((g) => OPEN_GOAL.includes(String(g.status)));
  const goals = open.filter((g) => !isGenerated(g)).map((g): LifeGoal => {
    const mine = steps.get(g.id) ?? [];
    const about = contexts.get(g.id) ?? [undefined];
    const done = mine.filter((s) => ['done', 'completed'].includes(s.status));
    const todo = mine.filter((s) => ['todo', 'in_progress'].includes(s.status)).sort(stepOrder);
    const start = ownerDay(g.start_date);
    const due = ownerDay(g.due_date);
    const lastDone = done.map((s) => s.done).filter((d): d is string => d !== null).sort().at(-1) ?? null;
    const when = start && start > today ? 'later' : g.status === 'planning' && !start && !due ? 'someday' : 'now';
    const flags: GoalFlag[] = [];
    if (when === 'now') {
      if (due && due < today) flags.push('overdue');
      else if (due && due <= addDays(today, SOON_DAYS)) flags.push('due_soon');
      const since = lastDone ?? start ?? ownerDay(g.created_at);
      if (taskRows && g.status === 'active' && since && since < addDays(today, -STALL_DAYS)) flags.push('stalled');
      if (taskRows && !todo.length) flags.push('no_next_step');
    }
    return {
      id: g.id, title: String(g.title ?? ''), status: String(g.status), area: about.map(areaOfContext).find((a) => a !== null) ?? null,
      ownerOnly: about.some(ownerOnlyContext), priority: priorityOf(g.priority), start, due, when, flags,
      next: todo[0] ?? null, done: done.length, total: mine.length, blocked: mine.filter((s) => s.status === 'blocked').length,
      lastDone, recorded: Number(g.progress_percent) || 0,
    };
  }).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9') || a.priority - b.priority || a.id - b.id);

  const RANK: GoalFlag[] = ['overdue', 'due_soon', 'stalled', 'no_next_step'];
  const rank = (g: LifeGoal) => { const i = RANK.findIndex((f) => g.flags.includes(f)); return i < 0 ? RANK.length : i; };
  const focus = goals.filter((g) => g.when === 'now' && !g.ownerOnly).sort((a, b) => rank(a) - rank(b)).slice(0, FOCUS_MAX);
  return { goals, generated: open.length - goals.length, focus };
}

export function countWorkload(tasks: Task[], today: string): Workload {
  const open = tasks.filter((t) => ['todo', 'in_progress', 'blocked'].includes(t.status));
  const mine = open.filter((t) => !isAgentTask(t));
  const until = addDays(today, 6);
  return {
    open: mine.length, ai: open.length - mine.length,
    doing: mine.filter((t) => t.status === 'in_progress').length, blocked: mine.filter((t) => t.status === 'blocked').length,
    overdue: mine.filter((t) => t.due_date && t.due_date < today).length, undated: mine.filter((t) => !t.due_date).length,
    week: mine.filter((t) => t.due_date && t.due_date >= today && t.due_date <= until).length,
  };
}

const GOAL_REF = /^(?:empire:goals:goal:(?:legacy-)?)?(\d+)$/;
const NUMBERS_PER_CALL = 100;

async function goalLinks(client: CellClient): Promise<TaskRows['links']> {
  // A task may be tied to the same goal in several ways, and by an old or a new reference: once each.
  const out = new Map<string, TaskRows['links'][number]>();
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const rows = await client.items('/v1/task-links', [['target_type', 'goal'], ['limit', '500'], ['offset', String(page * 500)]]);
    for (const r of rows) {
      const goal = GOAL_REF.exec(String(r.target_ref ?? ''))?.[1];
      if (goal) out.set(`${r.task_number}:${goal}`, { task: Number(r.task_number), goal: Number(goal) });
    }
    if (rows.length < 500) break;
  }
  return [...out.values()];
}

export async function loadLifeOverview(env: Env, options: LifeOptions = {}): Promise<LifeOverview> {
  const today = bangkokDate(options.now);
  const overrides = options.fetch ? { fetch: options.fetch } : {};
  const [goalRows, tasks, linked, habits, operating, time] = await Promise.all([
    load('goals', async (): Promise<GoalRows> => {
      const client = new CellClient(resolveCell('goals', env, overrides));
      const [goals, goalTasks, contextLinks] = await Promise.all([client.list('goals'), client.list('goal-tasks'), client.list('goal-context-links')]);
      return { goals, goalTasks, contextLinks };
    }),
    load('tasks', () => new TasksClient(resolveCell('tasks', env, overrides)).list({ status: ['todo', 'in_progress', 'blocked'] })),
    // Finished tasks only by number, for the ones tied to a goal: the whole history is long and not needed.
    load('tasks', async () => {
      const config = resolveCell('tasks', env, overrides);
      const links = await goalLinks(new CellClient(config));
      const numbers = [...new Set(links.map((l) => l.task))];
      const calls: Array<Promise<Task[]>> = [];
      for (let i = 0; i < numbers.length; i += NUMBERS_PER_CALL) {
        calls.push(new TasksClient(config).list({ status: ['done'], include_archived: true, numbers: numbers.slice(i, i + NUMBERS_PER_CALL) }));
      }
      return { links, done: (await Promise.all(calls)).flat() };
    }),
    loadHabits(env, options), loadOperating(env, options), loadTime(env, options),
  ]);
  const taskRows = tasks.ok && linked.ok ? { tasks: [...tasks.data, ...linked.data.done], links: linked.data.links } : null;
  return {
    today, tasksKnown: taskRows !== null, habits, operating, time,
    goals: goalRows.ok ? { ok: true, data: assessGoals(goalRows.data, taskRows, today) } : goalRows,
    workload: tasks.ok ? { ok: true, data: countWorkload(tasks.data, today) } : tasks,
  };
}
