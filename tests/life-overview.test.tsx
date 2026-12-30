import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { FetchLike } from '../lib/cells/core';
import { loadLifeOverview } from '../lib/cells/life-overview';
import { AREAS, areaOfContext, ownerOnlyContext } from '../lib/life/areas';
import LifeOverviewView from '../modules/life/view';

const NOW = new Date('2030-05-15T05:00:00Z'); // Wednesday 15 May 2030, noon in Bangkok
const env = {
  EMPIRE_GOALS_API: 'https://goals.example', EMPIRE_TASKS_API: 'https://tasks.example', EMPIRE_HABITS_API: 'https://habits.example',
  EMPIRE_OPERATING_API: 'https://operating.example', EMPIRE_TIME_API: 'https://time.example', EMPIRE_CELL_TOKEN: 'fixture',
};
const goal = (id: number, more: object = {}) => ({ id, title: `Goal ${id}`, status: 'active', priority: 2, start_date: '2030-05-10', created_at: '2030-01-01T00:00:00Z', progress_percent: 0, ...more });
const task = (number: number, more: object = {}) => ({ id: `t${number}`, number, title: `Task ${number}`, status: 'todo', tags: [], ...more });

// Made-up goals. Contexts: 24 career, 2 health, 17 personal money, 5 learning.
const DATA: Record<string, unknown[]> = {
  'goals.example/v1/goals': [
    goal(1, { title: 'Portfolio', due_date: '2030-05-20' }),
    goal(2, { title: 'Run', due_date: '2030-05-01' }),
    goal(3, { title: 'Savings', due_date: '2030-05-01' }),
    goal(4, { title: 'Languages', status: 'planning', start_date: '2030-07-01' }),
    goal(5, { title: 'See the world', status: 'planning', start_date: null }),
    goal(6, { title: 'Role goal', domain: 'personal-role:cook' }),
    goal(7, { title: 'Closed', status: 'completed' }),
    goal(8, { title: 'Old promise', start_date: '2030-01-01' }),
    goal(9, { title: 'No area yet', category: 'health', due_date: '2030-05-01' }),
    goal(11, { title: 'Marathon club', due_date: '2030-05-01', start_date: '2030-01-01' }), // health and career
    goal(10, { title: 'No area someday', status: 'planning', start_date: null }),
  ],
  'goals.example/v1/goal-tasks': [
    { id: 1, goal_id: 2, title: 'Week one', status: 'done', completed_at: '2030-04-01T00:00:00Z' },
    { id: 2, goal_id: 2, title: 'Week two', status: 'todo', sort_order: 2, priority: 2 },
    { id: 3, goal_id: 11, title: 'No finish date', status: 'done', updated_at: '2030-05-14T00:00:00Z' },
    { id: 4, goal_id: 11, title: 'Second', status: 'todo', priority: 2 },
    { id: 5, goal_id: 11, title: 'First', status: 'todo', priority: 0 },
  ],
  'goals.example/v1/goal-context-links': [[1, 24], [2, 2], [3, 17], [4, 5], [5, 4], [8, 19], [11, 2], [11, 24]]
    .map(([goal_id, context_id], i) => ({ id: i + 1, goal_id, context_id, relation_type: 'primary' })),
  'tasks.example/v1/tasks': [
    task(11, { status: 'done', completed_at: '2030-05-14T18:30:00Z' }), task(12, { due_date: '2030-05-16' }),
    task(13, { status: 'in_progress', title: 'In hand' }), task(14, { status: 'blocked' }),
    task(15, { tags: ['agent:claude'] }), task(16, { due_date: '2030-05-01', tags: ['agent:gate'] }),
  ],
  'tasks.example/v1/task-links': [11, 12, 13, 14].map((n) => ({ task_number: n, target_type: 'goal', target_ref: 'empire:goals:goal:legacy-1' }))
    .concat([{ task_number: 11, target_type: 'goal', target_ref: 'empire:goals:goal:1' }, // tied twice, counted once
      { task_number: 12, target_type: 'goal', target_ref: 'empire:goals:goal:marathon-2' }]), // not goal 2
  'habits.example/v1/habits': [], 'habits.example/v1/habit-logs': [],
  'time.example/v1/time-logs': [
    { id: 1, log_date: '2030-05-14', domain: 'work', minutes: 300 }, { id: 2, log_date: '2030-05-14', domain: 'personal', minutes: 100 },
  ],
};

const fetchFrom = (failing: string[] = [], data = DATA): FetchLike => (async (input: string | URL | Request) => {
  const url = new URL(String(input));
  const key = `${url.host}${url.pathname}`;
  if (failing.some((f) => key.startsWith(f))) return Response.json({ detail: 'inner detail' }, { status: 403 });
  const status = url.searchParams.getAll('status');
  const numbers = url.searchParams.getAll('numbers').map(Number);
  const rows = (data[key] ?? []) as Array<{ status?: string; number?: number }>;
  return Response.json({ items: key.endsWith('/v1/tasks') ? rows.filter((r) => status.includes(r.status ?? '') && (!numbers.length || numbers.includes(r.number ?? 0))) : rows });
}) as FetchLike;

async function goalsOf(failing: string[] = []) {
  const overview = await loadLifeOverview(env, { fetch: fetchFrom(failing), now: NOW });
  if (!overview.goals.ok) throw new Error('goals not loaded');
  return { overview, part: overview.goals.data, by: (title: string) => overview.goals.ok ? overview.goals.data.goals.find((g) => g.title === title)! : undefined! };
}
const html = async (failing: string[] = [], data = DATA) =>
  renderToStaticMarkup(<LifeOverviewView data={await loadLifeOverview(env, { fetch: fetchFrom(failing, data), now: NOW })} />);

describe('life overview data', () => {
  it('keeps the goals the owner chose and counts the generated ones apart', async () => {
    const { part } = await goalsOf();
    expect(part.goals.map((g) => g.title).sort()).toEqual(['Languages', 'Marathon club', 'No area someday', 'No area yet', 'Old promise', 'Portfolio', 'Run', 'Savings', 'See the world']);
    expect(part.generated).toBe(1);
  });

  it('handles two primary areas, a step without a finish date, priority 0 and foreign references', async () => {
    const { part, by } = await goalsOf();
    const club = by('Marathon club');
    expect(club.ownerOnly).toBe(true);
    expect(part.focus.map((g) => g.title)).not.toContain('Marathon club');
    expect(club.flags).not.toContain('stalled');
    expect(club.next?.title).toBe('First');
    expect(by('Run').total).toBe(2);
  });

  it('counts the workload when the tasks of the goals cannot be read', async () => {
    const { overview } = await goalsOf(['tasks.example/v1/task-links']);
    expect(overview.workload.ok).toBe(true);
    expect(overview.tasksKnown).toBe(false);
  });

  it('takes progress from finished steps, linked tasks included, and the step in hand comes first', async () => {
    const { by } = await goalsOf();
    expect(by('Portfolio')).toMatchObject({ area: 'career', done: 1, total: 4, blocked: 1, lastDone: '2030-05-15', flags: ['due_soon'] });
    expect(by('Portfolio').next).toMatchObject({ title: 'In hand', number: 13 });
  });

  it('tells overdue, standing still and no next step from not started and someday', async () => {
    const { by } = await goalsOf();
    expect(by('Run').flags).toEqual(['overdue', 'stalled']);
    expect(by('Old promise').flags).toEqual(['stalled', 'no_next_step']);
    expect(by('Languages')).toMatchObject({ when: 'later', flags: [] });
    expect(by('See the world')).toMatchObject({ when: 'someday', flags: [] });
  });

  it('never suggests health, relationships or personal money', async () => {
    const { part } = await goalsOf();
    expect(part.focus.map((g) => g.title)).toEqual(['Portfolio', 'Old promise']);
    for (const id of [2, 17, 1000002]) expect(ownerOnlyContext(id)).toBe(true);
    expect(ownerOnlyContext(24)).toBe(false);
    expect(ownerOnlyContext(undefined)).toBe(true); // no area: it may be about health or money
  });

  it('counts the work of the AI apart from the owner', async () => {
    const { overview } = await goalsOf();
    expect(overview.workload).toEqual({ ok: true, data: { open: 4, ai: 1, doing: 1, blocked: 1, overdue: 1, undated: 2, week: 1 } });
  });

  it('claims nothing about steps when the linked tasks cannot be read', async () => {
    const { overview, by } = await goalsOf(['tasks.example/v1/task-links']);
    expect(overview.tasksKnown).toBe(false);
    expect(by('Old promise').flags).toEqual([]);
    expect(overview.workload.ok).toBe(true);
  });
});

describe('life overview page', () => {
  it('shows the seven areas, the evidence and the time balance', async () => {
    const page = await html();
    for (const area of AREAS) expect(page).toContain(area.label);
    expect(page).toContain('เสร็จ 1 จาก 4 ขั้น');
    expect(page).toContain('ข้อเสนอ ไม่ใช่คำสั่ง');
    expect(page).toContain('ทำงาน');
    expect(page).toContain('5 ชม.');
    expect(page).not.toContain('Role goal');
    expect(page).toContain('ยังไม่จัดหมวด');
    expect(page).toContain('No area someday');
  });

  it('says there is no data instead of showing 0%', async () => {
    const page = await html([], { ...DATA, 'time.example/v1/time-logs': [] });
    expect(page).toContain('ยังไม่มีขั้นงาน จึงวัดความคืบหน้าไม่ได้');
    expect(page).toContain('ยังไม่ได้ลงเวลา จึงบอกสมดุลไม่ได้');
    expect(page).toContain('ยังไม่ได้ตั้งนิสัยที่อยากทำ');
  });

  it('one unreadable cell leaves the rest and leaks nothing', async () => {
    const page = await html(['time.example', 'operating.example']);
    expect(page).toContain('Portfolio');
    expect(page.match(/ไม่พร้อมใช้งาน/g)).toHaveLength(2);
    expect(page).not.toContain('inner detail');
    expect(await html(['goals.example'])).toContain('งานเปิดของคุณ');
  });
});

describe('areas', () => {
  it('puts a context in one area and an unknown one in none', () => {
    expect(areaOfContext('49')).toBe('career');
    expect(areaOfContext(1000002)).toBe('relationships');
    expect(areaOfContext(999)).toBeNull();
    expect(areaOfContext(undefined)).toBeNull();
  });

  it('tells a habit without a record from one that was recorded as not done', async () => {
    const page = await html([], { ...DATA,
      'habits.example/v1/habits': [{ id: 1, name: 'Draw', status: 'active' }, { id: 2, name: 'Walk', status: 'active' }],
      'habits.example/v1/habit-logs': [{ habit_id: 2, log_date: '2030-05-14', completed: false }] });
    expect(page).toContain('<span>Draw</span><b>สัปดาห์นี้ยังไม่มีบันทึก</b>');
    expect(page).toContain('<span>Walk</span><b>สัปดาห์นี้บันทึกว่าทำ 0 วัน</b>');
  });
});
