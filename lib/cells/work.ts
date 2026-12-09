/**
 * Work pages that read one cell each, read only: projects (/projects), the operating rhythm (/operating) and
 * roles and skills (/roles). Each loader returns a Loaded<T> and never throws, like the loaders in loaders.ts.
 */
import { CellClient, type CellRecord } from './cell-client';
import { bangkokDate, load, resolveCell, type Env, type FetchLike, type Loaded } from './core';

export interface WorkOptions { fetch?: FetchLike; now?: Date }
const overrides = (options: WorkOptions) => (options.fetch ? { fetch: options.fetch } : {});
const day = (value: unknown) => (value === null || value === undefined ? '' : String(value).slice(0, 10));
const countBy = (rows: CellRecord[], key: string) =>
  rows.reduce<Record<string, number>>((out, row) => { const k = String(row[key] ?? ''); out[k] = (out[k] ?? 0) + 1; return out; }, {});

// ─── Projects ───

export const OPEN_PROJECT_STATUSES = ['active', 'planning', 'paused', 'idea'];
const PROJECT_ORDER: Record<string, number> = { active: 0, planning: 1, paused: 2, idea: 3 };

export interface ProjectRow { project: CellRecord; open: number; inProgress: number; blocked: number }
export interface ProjectsView { rows: ProjectRow[]; statusCounts: Record<string, number>; blocked: Array<{ item: CellRecord; project: string }> }

export function loadProjects(env: Env, options: WorkOptions = {}): Promise<Loaded<ProjectsView>> {
  return load('projects', async () => {
    const client = new CellClient(resolveCell('projects', env, overrides(options)));
    const [projects, items] = await Promise.all([
      client.list('projects'),
      client.list('work-items', { status: ['todo', 'in_progress', 'blocked'] }),
    ]);
    const names = new Map(projects.map((p) => [p.id, String(p.name)]));
    const rows = projects
      .filter((p) => OPEN_PROJECT_STATUSES.includes(String(p.status)))
      .sort((a, b) => (PROJECT_ORDER[a.status] ?? 9) - (PROJECT_ORDER[b.status] ?? 9)
        || (Number(a.priority) || 9) - (Number(b.priority) || 9) || String(a.name).localeCompare(String(b.name)))
      .map((project) => {
        const own = items.filter((i) => i.project_id === project.id);
        return {
          project,
          open: own.length,
          inProgress: own.filter((i) => i.status === 'in_progress').length,
          blocked: own.filter((i) => i.status === 'blocked').length,
        };
      });
    const blocked = items.filter((i) => i.status === 'blocked')
      .map((item) => ({ item, project: names.get(item.project_id) ?? `#${item.project_id}` }));
    return { rows, statusCounts: countBy(projects, 'status'), blocked };
  });
}

// ─── Operating rhythm ───

export interface KpiRow { kpi: CellRecord; latest: CellRecord | null; cycle: string | null }
export interface OperatingView {
  today: string;
  current: CellRecord | null;
  commitments: Record<string, number>;
  upcoming: CellRecord[];
  lastReview: { cycle: CellRecord; review: CellRecord } | null;
  kpis: KpiRow[];
}

export function loadOperating(env: Env, options: WorkOptions = {}): Promise<Loaded<OperatingView>> {
  return load('operating', async () => {
    const today = bangkokDate(options.now);
    const client = new CellClient(resolveCell('operating', env, overrides(options)));
    const [cycles, kpis, measurements, reviews] = await Promise.all([
      client.list('cycles', {}, 'desc'),
      client.list('kpis', { status: 'active' }),
      client.list('kpi-measurements'),
      client.list('cycle-reviews'),
    ]);
    const covering = (c: CellRecord) => day(c.start_date) <= today && today <= day(c.end_date);
    // The running cycle: active or in review first, then any open cycle whose dates cover today.
    const current = cycles.find((c) => ['active', 'in_review'].includes(String(c.status)) && covering(c))
      ?? cycles.find((c) => ['active', 'in_review'].includes(String(c.status)))
      ?? cycles.find((c) => c.status === 'planned' && covering(c))
      ?? null;
    const commitments = current
      ? countBy(await client.list('cycle-tasks', { cycle_id: current.id }), 'commitment_type')
      : {};
    const upcoming = cycles.filter((c) => c.status === 'planned' && c !== current && day(c.start_date) >= today)
      .sort((a, b) => day(a.start_date).localeCompare(day(b.start_date))).slice(0, 3);

    const byId = new Map(cycles.map((c) => [c.id, c]));
    const reviewed = reviews
      .map((review) => ({ review, cycle: byId.get(review.cycle_id) }))
      .filter((r): r is { review: CellRecord; cycle: CellRecord } => Boolean(r.cycle))
      .sort((a, b) => day(b.cycle.end_date).localeCompare(day(a.cycle.end_date)));

    const kpiRows = kpis
      .sort((a, b) => String(a.metric_group).localeCompare(String(b.metric_group)) || String(a.name).localeCompare(String(b.name)))
      .map((kpi) => {
        // The newest measurement is the one of the cycle that started last.
        const latest = measurements.filter((m) => m.kpi_id === kpi.id)
          .sort((a, b) => day(byId.get(b.cycle_id)?.start_date).localeCompare(day(byId.get(a.cycle_id)?.start_date)))[0] ?? null;
        return { kpi, latest, cycle: latest ? String(byId.get(latest.cycle_id)?.name ?? '') || null : null };
      });

    return { today, current, commitments, upcoming, lastReview: reviewed[0] ?? null, kpis: kpiRows };
  });
}

// ─── Roles and skills ───

export const ACTIVE_SKILL_STATUSES = ['learning', 'practicing'];

export interface RolesView {
  roles: CellRecord[];
  allocations: CellRecord[];
  learning: CellRecord[];
  skillCounts: Record<string, number>;
  hours: number;
  recent: CellRecord[];
}

export function loadRoles(env: Env, options: WorkOptions = {}): Promise<Loaded<RolesView>> {
  return load('roles-skills', async () => {
    const client = new CellClient(resolveCell('roles-skills', env, overrides(options)));
    const [roles, skills, allocations, recent] = await Promise.all([
      client.list('personal-roles', { status: ['active', 'planned'] }),
      client.list('skills'),
      client.list('role-project-allocations', { status: 'active' }),
      client.items('/v1/progress-log', [['order', 'desc'], ['limit', '10']]),
    ]);
    return {
      roles: roles.sort((a, b) => String(a.category).localeCompare(String(b.category)) || String(a.name).localeCompare(String(b.name))),
      allocations: allocations.sort((a, b) => (Number(b.allocation_percent) || 0) - (Number(a.allocation_percent) || 0)),
      learning: skills.filter((s) => ACTIVE_SKILL_STATUSES.includes(String(s.status)))
        .sort((a, b) => (Number(a.priority) || 9) - (Number(b.priority) || 9) || (Number(b.progress_percent) || 0) - (Number(a.progress_percent) || 0)),
      skillCounts: countBy(skills, 'status'),
      hours: skills.reduce((sum, s) => sum + (Number(s.hours_invested) || 0), 0),
      recent,
    };
  });
}
