import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { FetchLike } from '../lib/cells/core';
import { loadOperating, loadProjects, loadRoles } from '../lib/cells/work';
import { MODULES, VISIBLE_MODULES } from '../lib/modules';
import OperatingView from '../modules/operating/view';
import ProjectsView from '../modules/projects/view';
import RolesView from '../modules/roles/view';

const NOW = new Date('2026-12-10T05:00:00Z'); // 10 Dec in Bangkok
const env = {
  EMPIRE_PROJECTS_API: 'https://projects.example',
  EMPIRE_OPERATING_API: 'https://operating.example',
  EMPIRE_ROLES_SKILLS_API: 'https://roles.example',
  EMPIRE_CELL_TOKEN: 'tok-secret-123',
};

const DATA: Record<string, unknown[]> = {
  'projects.example/v1/projects': [
    { id: 1, name: 'Owner web', status: 'active', priority: 1, category: 'internal', progress_percent: 60 },
    { id: 2, name: 'Old app', status: 'completed', priority: 1 },
    { id: 3, name: 'New idea', status: 'idea', priority: 2 },
  ],
  'projects.example/v1/work-items': [
    { id: 10, project_id: 1, item_type: 'story', title: 'CRM page', status: 'blocked' },
    { id: 11, project_id: 1, item_type: 'story', title: 'Roles page', status: 'in_progress' },
    { id: 12, project_id: 3, item_type: 'epic', title: 'Research', status: 'todo' },
  ],
  'operating.example/v1/cycles': [
    { id: 3, name: 'W50', slug: 'w50', status: 'planned', cycle_type: 'weekly', start_date: '2026-12-14', end_date: '2026-12-20', focus: 'next' },
    { id: 2, name: 'W49', slug: 'w49', status: 'active', cycle_type: 'weekly', start_date: '2026-12-07', end_date: '2026-12-13', focus: 'ship pages', capacity_minutes: 600 },
    { id: 1, name: 'W48', slug: 'w48', status: 'closed', cycle_type: 'weekly', start_date: '2026-11-30', end_date: '2026-12-06', focus: 'old' },
  ],
  'operating.example/v1/cycle-tasks': [
    { id: 1, cycle_id: 2, task_id: 7, commitment_type: 'committed' },
    { id: 2, cycle_id: 2, task_id: 8, commitment_type: 'stretch' },
  ],
  'operating.example/v1/kpis': [
    { id: 1, name: 'Tasks done', unit: 'count', direction: 'increase', target_value: 10, metric_group: 'operating', status: 'active' },
    { id: 2, name: 'Cash days', unit: 'days', direction: 'increase', target_value: 90, metric_group: 'finance', status: 'active' },
  ],
  'operating.example/v1/kpi-measurements': [
    { id: 1, kpi_id: 1, cycle_id: 1, value: 4, target_value: 10, status: 'off_track' },
    { id: 2, kpi_id: 1, cycle_id: 2, value: 8, target_value: 10, status: 'at_risk' },
  ],
  'operating.example/v1/cycle-reviews': [
    { id: 1, cycle_id: 1, summary: 'Shipped finance page', decision: 'continue', learning_summary: 'smaller slices' },
  ],
  'roles.example/v1/personal-roles': [
    { id: 1, name: 'Software Engineer', category: 'build', status: 'active' },
    { id: 2, name: 'Sales', category: 'growth', status: 'planned' },
  ],
  'roles.example/v1/skills': [
    { id: 1, name: 'Next.js', status: 'practicing', priority: 1, progress_percent: 70, hours_invested: 40, revenue_relevant: true },
    { id: 2, name: 'Accounting', status: 'learning', priority: 2, progress_percent: 10, hours_invested: 2.5 },
    { id: 3, name: 'Python', status: 'expert', hours_invested: 1000 },
  ],
  'roles.example/v1/role-project-allocations': [{ id: 1, role_id: 'software-engineer', project_id: 1, allocation_percent: 50, status: 'active' }],
  'roles.example/v1/progress-log': [{ id: 9, title: 'Built roles page', activity_type: 'project', hours_spent: 2, logged_at: '2026-12-09T10:00:00Z' }],
};

const seen: string[] = [];
const fetchFrom = (failing: string[] = []): FetchLike => (async (input: string | URL | Request) => {
  const url = new URL(String(input));
  seen.push(url.toString());
  if (failing.some((host) => url.host.startsWith(host))) return Response.json({ detail: 'password=hunter2' }, { status: 500 });
  return Response.json({ items: DATA[`${url.host}${url.pathname}`] ?? [] });
}) as FetchLike;

describe('work pages navigation', () => {
  it('registers and shows the three pages', () => {
    for (const [id, href] of [['projects', '/projects'], ['operating', '/operating'], ['roles', '/roles']]) {
      expect(MODULES.find((m) => m.id === id)).toMatchObject({ href, migrated: true });
      expect(VISIBLE_MODULES.some((m) => m.id === id)).toBe(true);
    }
  });
});

describe('projects page', () => {
  it('lists open projects active first with their open, in-progress and blocked work', async () => {
    const result = await loadProjects(env, { fetch: fetchFrom() });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.rows.map((r) => r.project.name)).toEqual(['Owner web', 'New idea']);
    expect(result.data.rows[0]).toMatchObject({ open: 2, inProgress: 1, blocked: 1 });
    expect(result.data.blocked).toEqual([{ item: expect.objectContaining({ title: 'CRM page' }), project: 'Owner web' }]);
    const html = renderToStaticMarkup(<ProjectsView data={result.data} />);
    expect(html).toContain('Owner web');
    expect(html).toContain('งานย่อยที่ติดขัด');
    expect(html).not.toContain('Old app');
  });

  it('a failing cell shows only the closed error code', async () => {
    const result = await loadProjects(env, { fetch: fetchFrom(['projects']) });
    expect(result).toEqual({ ok: false, code: 'upstream', cell: 'projects' });
    expect(JSON.stringify(result)).not.toMatch(/hunter2|tok-secret/);
  });

  it('without configuration reports not_configured', async () => {
    expect(await loadProjects({})).toMatchObject({ ok: false, code: 'not_configured', cell: 'projects' });
  });
});

describe('operating page', () => {
  it('finds the running cycle, its commitments, the newest KPI value and the last review', async () => {
    const result = await loadOperating(env, { fetch: fetchFrom(), now: NOW });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.current?.name).toBe('W49');
    expect(result.data.commitments).toEqual({ committed: 1, stretch: 1 });
    expect(seen.some((u) => u.includes('/v1/cycle-tasks') && u.includes('cycle_id=2'))).toBe(true);
    expect(result.data.upcoming.map((c) => c.name)).toEqual(['W50']);
    const tasksDone = result.data.kpis.find((k) => k.kpi.name === 'Tasks done');
    expect(tasksDone).toMatchObject({ latest: { value: 8, status: 'at_risk' }, cycle: 'W49' });
    expect(result.data.kpis.find((k) => k.kpi.name === 'Cash days')).toMatchObject({ latest: null, cycle: null });
    expect(result.data.lastReview?.cycle.name).toBe('W48');
    const html = renderToStaticMarkup(<OperatingView data={result.data} />);
    expect(html).toContain('ship pages');
    expect(html).toContain('เสี่ยง');
    expect(html).toContain('smaller slices');
  });

  it('with no cycles shows the empty states', async () => {
    const result = await loadOperating(env, { fetch: (async () => Response.json({ items: [] })) as FetchLike, now: NOW });
    expect(result).toMatchObject({ ok: true, data: { current: null, kpis: [], lastReview: null } });
    if (!result.ok) return;
    expect(renderToStaticMarkup(<OperatingView data={result.data} />)).toContain('ไม่มีรอบที่กำลังทำ');
  });

  it('without configuration reports not_configured', async () => {
    expect(await loadOperating({})).toMatchObject({ ok: false, code: 'not_configured', cell: 'operating' });
  });
});

describe('roles page', () => {
  it('lists roles, skills being learned, hours and recent progress', async () => {
    const result = await loadRoles(env, { fetch: fetchFrom() });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.learning.map((s) => s.name)).toEqual(['Next.js', 'Accounting']);
    expect(result.data.hours).toBe(1042.5);
    expect(result.data.skillCounts).toMatchObject({ expert: 1, practicing: 1, learning: 1 });
    expect(seen.some((u) => u.includes('/v1/progress-log') && u.includes('limit=10'))).toBe(true);
    const html = renderToStaticMarkup(<RolesView data={result.data} />);
    expect(html).toContain('Software Engineer');
    expect(html).toContain('Built roles page');
    expect(html).toContain('ช่วยหารายได้');
  });

  it('a failing cell leaks nothing', async () => {
    const result = await loadRoles(env, { fetch: fetchFrom(['roles']) });
    expect(result).toEqual({ ok: false, code: 'upstream', cell: 'roles-skills' });
  });
});
