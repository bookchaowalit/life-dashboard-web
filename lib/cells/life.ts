/**
 * Life and sales pages that read one cell each, read only: content (/content), time (/time), learning
 * (/learning), health (/health), diary (/diary), offers (/offers) and opportunities (/opportunities).
 * Each loader returns a Loaded<T> and never throws, like the loaders in loaders.ts and work.ts.
 */
import { CellClient, type CellRecord } from './cell-client';
import { addDays, bangkokDate, load, resolveCell, weekStart, type Env, type FetchLike, type Loaded } from './core';

export interface LifeOptions { fetch?: FetchLike; now?: Date }
const overrides = (options: LifeOptions) => (options.fetch ? { fetch: options.fetch } : {});
const day = (value: unknown) => (value === null || value === undefined ? '' : String(value).slice(0, 10));
const num = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const countBy = (rows: CellRecord[], key: string) =>
  rows.reduce<Record<string, number>>((out, row) => { const k = String(row[key] ?? ''); out[k] = (out[k] ?? 0) + 1; return out; }, {});
const recent = (n: number): Array<[string, string]> => [['order', 'desc'], ['limit', String(n)]];
const byDesc = (key: string) => (a: CellRecord, b: CellRecord) => String(b[key] ?? '').localeCompare(String(a[key] ?? ''));

// ─── Content ───

export const CALENDAR_DONE = ['published', 'repurposed', 'killed'];
export interface ContentView {
  upcoming: CellRecord[]; calendarCounts: Record<string, number>; published: CellRecord[];
  contentCounts: Record<string, number>; campaigns: CellRecord[]; episodes: CellRecord[];
}

export function loadContent(env: Env, options: LifeOptions = {}): Promise<Loaded<ContentView>> {
  return load('content', async () => {
    const client = new CellClient(resolveCell('content', env, overrides(options)));
    const [calendar, contents, campaigns, episodes] = await Promise.all([
      client.list('content-calendars'), client.list('contents'),
      client.list('campaigns', { status: ['planned', 'active', 'paused'] }), client.items('/v1/content-series-episodes', recent(20)),
    ]);
    return {
      upcoming: calendar.filter((c) => !CALENDAR_DONE.includes(String(c.status)))
        .sort((a, b) => String(a.scheduled_date ?? '9999').localeCompare(String(b.scheduled_date ?? '9999')) || (num(a.priority) || 9) - (num(b.priority) || 9))
        .slice(0, 30),
      calendarCounts: countBy(calendar, 'status'),
      published: contents.filter((c) => c.status === 'published').sort(byDesc('published_at')).slice(0, 10),
      contentCounts: countBy(contents, 'status'),
      campaigns: campaigns.sort((a, b) => String(a.status).localeCompare(String(b.status)) || String(a.name).localeCompare(String(b.name))),
      episodes: episodes.filter((e) => !String(e.status).startsWith('published') && e.status !== 'metrics_reviewed')
        .sort((a, b) => String(a.planned_date ?? '9999').localeCompare(String(b.planned_date ?? '9999'))).slice(0, 10),
    };
  });
}

// ─── Time ───

export interface TimeView {
  today: string; todayMinutes: number; weekMinutes: number; byDomain: Array<{ domain: string; minutes: number }>;
  days: Array<{ day: string; minutes: number }>; logs: CellRecord[]; entries: CellRecord[];
}

export function loadTime(env: Env, options: LifeOptions = {}): Promise<Loaded<TimeView>> {
  return load('time', async () => {
    const client = new CellClient(resolveCell('time', env, overrides(options)));
    const today = bangkokDate(options.now);
    const monday = weekStart(today);
    const [logs, entries] = await Promise.all([client.items('/v1/time-logs', recent(300)), client.items('/v1/time-entries', recent(10))]);
    const week = logs.filter((l) => day(l.log_date) >= monday && day(l.log_date) <= today);
    const domains = new Map<string, number>();
    for (const l of week) domains.set(String(l.domain || 'อื่น ๆ'), (domains.get(String(l.domain || 'อื่น ๆ')) ?? 0) + num(l.minutes));
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((d) => ({
      day: d, minutes: logs.filter((l) => day(l.log_date) === d).reduce((sum, l) => sum + num(l.minutes), 0),
    }));
    return {
      today,
      todayMinutes: days[6].minutes,
      weekMinutes: week.reduce((sum, l) => sum + num(l.minutes), 0),
      byDomain: [...domains].map(([domain, minutes]) => ({ domain, minutes })).sort((a, b) => b.minutes - a.minutes),
      days,
      logs: [...logs].sort(byDesc('log_date')).slice(0, 15),
      entries: [...entries].sort(byDesc('started_at')),
    };
  });
}

// ─── Learning ───

export interface LearningView {
  today: string; todays: Array<{ assignment: CellRecord; challenge: CellRecord | null }>;
  recent: Array<{ assignment: CellRecord; challenge: CellRecord | null }>;
  counts30: Record<string, number>; minutes30: number; activeChallenges: number;
}

export function loadLearning(env: Env, options: LifeOptions = {}): Promise<Loaded<LearningView>> {
  return load('learning', async () => {
    const client = new CellClient(resolveCell('learning', env, overrides(options)));
    const today = bangkokDate(options.now);
    const since = addDays(today, -29);
    const [assignments, challenges] = await Promise.all([client.items('/v1/challenge-assignments', recent(100)), client.list('challenges')]);
    const byId = new Map(challenges.map((c) => [c.id, c]));
    const withChallenge = (a: CellRecord) => ({ assignment: a, challenge: byId.get(a.challenge_id) ?? null });
    const last30 = assignments.filter((a) => day(a.assignment_date) >= since && day(a.assignment_date) <= today);
    return {
      today,
      todays: assignments.filter((a) => day(a.assignment_date) === today).map(withChallenge),
      recent: [...assignments].sort(byDesc('assignment_date')).filter((a) => day(a.assignment_date) !== today).slice(0, 15).map(withChallenge),
      counts30: countBy(last30, 'status'),
      minutes30: last30.reduce((sum, a) => sum + num(a.time_spent_minutes), 0),
      activeChallenges: challenges.filter((c) => c.is_active !== false).length,
    };
  });
}

// ─── Health ───

export interface HealthView { latest: Array<{ metric: string; row: CellRecord; count: number }>; recent: CellRecord[] }

export function loadHealth(env: Env, options: LifeOptions = {}): Promise<Loaded<HealthView>> {
  return load('health', async () => {
    const client = new CellClient(resolveCell('health', env, overrides(options)));
    const rows = [...await client.items('/v1/health-metrics', recent(500))].sort(byDesc('recorded_at'));
    const latest = new Map<string, { metric: string; row: CellRecord; count: number }>();
    for (const row of rows) {
      const metric = String(row.metric_type ?? '');
      const seen = latest.get(metric);
      if (seen) seen.count += 1; else latest.set(metric, { metric, row, count: 1 });
    }
    return { latest: [...latest.values()].sort((a, b) => a.metric.localeCompare(b.metric)), recent: rows.slice(0, 15) };
  });
}

// ─── Diary ───

export interface DiaryView { entries: CellRecord[]; typeCounts: Record<string, number>; avgMood: number | null; avgEnergy: number | null }

export function loadDiary(env: Env, options: LifeOptions = {}): Promise<Loaded<DiaryView>> {
  return load('diary', async () => {
    const client = new CellClient(resolveCell('diary', env, overrides(options)));
    const entries = [...await client.items('/v1/journal-entries', recent(30))].sort(byDesc('entry_date'));
    const avg = (key: string) => {
      const values = entries.map((e) => Number(e[key])).filter((v) => Number.isFinite(v) && v > 0);
      return values.length ? Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10 : null;
    };
    return {
      entries: entries.map((e) => ({ ...e, content: e.content ? String(e.content).slice(0, 280) : e.content })),
      typeCounts: countBy(entries, 'entry_type'), avgMood: avg('mood'), avgEnergy: avg('energy_level'),
    };
  });
}

// ─── Offers ───

export const OFFER_ORDER: Record<string, number> = { listed: 0, priced: 1, draft: 2, paused: 3, retired: 4 };
export interface OfferRow { offer: CellRecord; prices: CellRecord[]; listings: CellRecord[] }
export interface OffersView { rows: OfferRow[]; statusCounts: Record<string, number> }

export function loadOffers(env: Env, options: LifeOptions = {}): Promise<Loaded<OffersView>> {
  return load('offers', async () => {
    const client = new CellClient(resolveCell('offers', env, overrides(options)));
    const [offers, prices, listings] = await Promise.all([client.list('offers'), client.list('offer-prices'), client.list('offer-listings')]);
    return {
      rows: offers.filter((o) => o.status !== 'retired')
        .sort((a, b) => (OFFER_ORDER[a.status] ?? 9) - (OFFER_ORDER[b.status] ?? 9) || String(a.title).localeCompare(String(b.title)))
        .map((offer) => ({
          offer,
          prices: prices.filter((p) => p.offer_id === offer.id && p.active !== false),
          listings: listings.filter((l) => l.offer_id === offer.id && l.status !== 'removed'),
        })),
      statusCounts: countBy(offers, 'status'),
    };
  });
}

// ─── Opportunities ───

export const OPEN_OPPORTUNITY = ['researching', 'validating', 'active', 'paused'];
export interface OpportunitiesView { open: CellRecord[]; statusCounts: Record<string, number>; actions: CellRecord[] }

export function loadOpportunities(env: Env, options: LifeOptions = {}): Promise<Loaded<OpportunitiesView>> {
  return load('opportunities', async () => {
    const client = new CellClient(resolveCell('opportunities', env, overrides(options)));
    const [opportunities, actions] = await Promise.all([client.list('opportunities'), client.items('/v1/opportunity-actions', recent(15))]);
    return {
      open: opportunities.filter((o) => OPEN_OPPORTUNITY.includes(String(o.status)))
        .sort((a, b) => num(b.total_score) - num(a.total_score) || String(a.name).localeCompare(String(b.name))),
      statusCounts: countBy(opportunities, 'status'),
      actions: [...actions].sort(byDesc('created_at')),
    };
  });
}
