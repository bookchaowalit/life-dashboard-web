import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { FetchLike } from '../lib/cells/core';
import { loadContent, loadDiary, loadHealth, loadLearning, loadOffers, loadOpportunities, loadTime } from '../lib/cells/life';
import { MODULES, VISIBLE_MODULES } from '../lib/modules';
import ContentView from '../modules/content/view';
import DiaryView from '../modules/diary/view';
import HealthView from '../modules/health/view';
import LearningView from '../modules/learning/view';
import OffersView from '../modules/offers/view';
import OpportunitiesView from '../modules/opportunities/view';
import TimeView from '../modules/time/view';

const NOW = new Date('2026-12-10T05:00:00Z'); // Thursday 10 Dec in Bangkok
const env = {
  EMPIRE_CONTENT_API: 'https://content.example', EMPIRE_TIME_API: 'https://time.example', EMPIRE_LEARNING_API: 'https://learning.example',
  EMPIRE_HEALTH_API: 'https://health.example', EMPIRE_DIARY_API: 'https://diary.example', EMPIRE_OFFERS_API: 'https://offers.example',
  EMPIRE_OPPORTUNITIES_API: 'https://opps.example', EMPIRE_CELL_TOKEN: 'tok-secret-123',
};

const DATA: Record<string, unknown[]> = {
  'content.example/v1/content-calendars': [
    { id: 1, title: 'Thai SEO thread', status: 'scheduled', scheduled_date: '2026-12-12', platform: 'x', content_type: 'thread' },
    { id: 2, title: 'Old post', status: 'published', scheduled_date: '2026-11-01' },
    { id: 3, title: 'Idea later', status: 'idea' },
  ],
  'content.example/v1/contents': [{ id: 1, title: 'SEO guide', status: 'published', published_at: '2026-12-01', views: 1200, content_type: 'blog' }],
  'content.example/v1/campaigns': [{ id: 1, name: 'pSEO launch', channel: 'pseo', status: 'active', budget_thb: 5000, spend_thb: 1200 }],
  'content.example/v1/content-series-episodes': [{ id: 1, series_slug: 'build', day_number: 3, title: 'Day 3', status: 'drafting' }],
  'time.example/v1/time-logs': [
    { id: 1, log_date: '2026-12-10', domain: 'work', activity: 'Owner web', minutes: 90 },
    { id: 2, log_date: '2026-12-08', domain: 'learning', activity: 'Course', minutes: 45 },
    { id: 3, log_date: '2026-12-06', domain: 'work', activity: 'Last week', minutes: 300 },
  ],
  'time.example/v1/time-entries': [{ id: 4, task_id: 7, started_at: '2026-12-10T02:00:00Z', duration_seconds: 1800 }],
  'learning.example/v1/challenge-assignments': [
    { id: 1, challenge_id: 1, assignment_date: '2026-12-10', status: 'assigned' },
    { id: 2, challenge_id: 2, assignment_date: '2026-12-09', status: 'completed', time_spent_minutes: 30, score_percent: 90 },
    { id: 3, challenge_id: 2, assignment_date: '2026-12-01', status: 'skipped' },
  ],
  'learning.example/v1/challenges': [
    { id: 1, title: 'Two sum', challenge_type: 'coding', url: 'https://leet.example/1' },
    { id: 2, title: 'Tax quiz', challenge_type: 'quiz' },
  ],
  'health.example/v1/health-metrics': [
    { id: 1, metric_type: 'weight', value: 70.5, unit: 'kg', recorded_at: '2026-12-09T00:00:00Z', source: 'scale' },
    { id: 2, metric_type: 'weight', value: 71, unit: 'kg', recorded_at: '2026-12-01T00:00:00Z', source: 'scale' },
    { id: 3, metric_type: 'steps', value: 8000, unit: 'steps', recorded_at: '2026-12-09T00:00:00Z', source: 'watch' },
  ],
  'diary.example/v1/journal-entries': [
    { id: 1, entry_type: 'daily', title: 'Good day', content: 'x'.repeat(500), mood: 4, energy_level: 3, entry_date: '2026-12-09', tags: ['work'] },
    { id: 2, entry_type: 'lesson', title: 'Ship smaller', mood: 2, entry_date: '2026-12-08' },
  ],
  'offers.example/v1/offers': [
    { id: 1, title: 'SEO report', kind: 'productized_service', status: 'listed', delivery_days: 7 },
    { id: 2, title: 'Retired one', status: 'retired' },
    { id: 3, title: 'Course draft', kind: 'course', status: 'draft' },
  ],
  'offers.example/v1/offer-prices': [{ id: 1, offer_id: 1, amount: 14900, currency: 'THB', billing_interval: 'monthly', active: true }],
  'offers.example/v1/offer-listings': [{ id: 1, offer_id: 1, channel: 'website', url: 'https://x.example', status: 'live' }],
  'opps.example/v1/opportunities': [
    { id: 1, name: 'AI SEO reports', type: 'service', status: 'validating', total_score: 30, window_status: 'open' },
    { id: 2, name: 'Killed idea', status: 'killed', total_score: 40 },
    { id: 3, name: 'Course', type: 'content', status: 'researching', total_score: 20 },
  ],
  'opps.example/v1/opportunity-actions': [{ id: 1, title: 'Trend X', action: 'monitor', source: 'hn' }],
};

const fetchFrom = (failing: string[] = []): FetchLike => (async (input: string | URL | Request) => {
  const url = new URL(String(input));
  if (failing.some((host) => url.host.startsWith(host))) return Response.json({ detail: 'password=hunter2' }, { status: 500 });
  return Response.json({ items: DATA[`${url.host}${url.pathname}`] ?? [] });
}) as FetchLike;

const PAGES = ['content', 'offers', 'opportunities', 'time', 'learning', 'health', 'diary'];

describe('life pages navigation', () => {
  it('registers and shows the seven pages', () => {
    for (const id of PAGES) {
      expect(MODULES.find((m) => m.id === id)).toMatchObject({ href: `/${id}`, migrated: true });
      expect(VISIBLE_MODULES.some((m) => m.id === id)).toBe(true);
    }
  });
});

describe('life pages', () => {
  it('content: upcoming plan, campaigns and published', async () => {
    const r = await loadContent(env, { fetch: fetchFrom() });
    if (!r.ok) throw new Error(r.code);
    expect(r.data.upcoming.map((x) => x.title)).toEqual(['Thai SEO thread', 'Idea later']);
    const html = renderToStaticMarkup(<ContentView data={r.data} />);
    expect(html).toContain('pSEO launch');
    expect(html).toContain('SEO guide');
    expect(html).toContain('ตั้งเวลาแล้ว');
  });

  it('time: today, this week from Monday and per domain', async () => {
    const r = await loadTime(env, { fetch: fetchFrom(), now: NOW });
    if (!r.ok) throw new Error(r.code);
    expect(r.data.todayMinutes).toBe(90);
    expect(r.data.weekMinutes).toBe(135);
    expect(r.data.byDomain).toEqual([{ domain: 'work', minutes: 90 }, { domain: 'learning', minutes: 45 }]);
    expect(r.data.days).toHaveLength(7);
    expect(renderToStaticMarkup(<TimeView data={r.data} />)).toContain('1 ชม. 30 นาที');
  });

  it('learning: today, 30-day counts and challenge titles', async () => {
    const r = await loadLearning(env, { fetch: fetchFrom(), now: NOW });
    if (!r.ok) throw new Error(r.code);
    expect(r.data.todays.map((i) => i.challenge?.title)).toEqual(['Two sum']);
    expect(r.data.counts30).toEqual({ assigned: 1, completed: 1, skipped: 1 });
    expect(r.data.minutes30).toBe(30);
    expect(renderToStaticMarkup(<LearningView data={r.data} />)).toContain('Tax quiz');
  });

  it('health: newest value per metric', async () => {
    const r = await loadHealth(env, { fetch: fetchFrom() });
    if (!r.ok) throw new Error(r.code);
    expect(r.data.latest.map((m) => [m.metric, m.row.value, m.count])).toEqual([['steps', 8000, 1], ['weight', 70.5, 2]]);
    expect(renderToStaticMarkup(<HealthView data={r.data} />)).toContain('70.5 kg');
  });

  it('diary: newest first, content cut short, averages', async () => {
    const r = await loadDiary(env, { fetch: fetchFrom() });
    if (!r.ok) throw new Error(r.code);
    expect(r.data.entries[0].title).toBe('Good day');
    expect(String(r.data.entries[0].content)).toHaveLength(280);
    expect(r.data.avgMood).toBe(3);
    expect(renderToStaticMarkup(<DiaryView data={r.data} />)).toContain('#work');
  });

  it('offers: listed first, retired hidden, prices and listings joined', async () => {
    const r = await loadOffers(env, { fetch: fetchFrom() });
    if (!r.ok) throw new Error(r.code);
    expect(r.data.rows.map((x) => x.offer.title)).toEqual(['SEO report', 'Course draft']);
    const html = renderToStaticMarkup(<OffersView data={r.data} />);
    expect(html).toContain('14,900 THB /เดือน');
    expect(html).not.toContain('Retired one');
  });

  it('opportunities: open ones by score, recent decisions', async () => {
    const r = await loadOpportunities(env, { fetch: fetchFrom() });
    if (!r.ok) throw new Error(r.code);
    expect(r.data.open.map((o) => o.name)).toEqual(['AI SEO reports', 'Course']);
    expect(renderToStaticMarkup(<OpportunitiesView data={r.data} />)).toContain('เฝ้าดู');
  });

  it('a failing cell shows only the closed error code and leaks nothing', async () => {
    const results = await Promise.all([
      loadContent(env, { fetch: fetchFrom(['content']) }), loadTime(env, { fetch: fetchFrom(['time']) }),
      loadLearning(env, { fetch: fetchFrom(['learning']) }), loadHealth(env, { fetch: fetchFrom(['health']) }),
      loadDiary(env, { fetch: fetchFrom(['diary']) }), loadOffers(env, { fetch: fetchFrom(['offers']) }),
      loadOpportunities(env, { fetch: fetchFrom(['opps']) }),
    ]);
    expect(results.map((r) => (r.ok ? 'ok' : `${r.cell}:${r.code}`))).toEqual(
      ['content:upstream', 'time:upstream', 'learning:upstream', 'health:upstream', 'diary:upstream', 'offers:upstream', 'opportunities:upstream']);
    expect(JSON.stringify(results)).not.toMatch(/hunter2|tok-secret/);
  });

  it('without configuration every page reports not_configured', async () => {
    for (const r of await Promise.all([loadContent({}), loadTime({}), loadLearning({}), loadHealth({}), loadDiary({}), loadOffers({}), loadOpportunities({})])) {
      expect(r).toMatchObject({ ok: false, code: 'not_configured' });
    }
  });

  it('empty cells render the empty states', async () => {
    const empty = (async () => Response.json({ items: [] })) as FetchLike;
    const views = [
      [await loadContent(env, { fetch: empty }), ContentView, 'ยังไม่มีแผนคอนเทนต์'], [await loadTime(env, { fetch: empty, now: NOW }), TimeView, 'ยังไม่มีบันทึกเวลา'],
      [await loadLearning(env, { fetch: empty, now: NOW }), LearningView, 'วันนี้ยังไม่มีโจทย์'], [await loadHealth(env, { fetch: empty }), HealthView, 'ยังไม่มีข้อมูลสุขภาพ'],
      [await loadDiary(env, { fetch: empty }), DiaryView, 'ยังไม่มีบันทึก'], [await loadOffers(env, { fetch: empty }), OffersView, 'ยังไม่มีข้อเสนอขาย'],
      [await loadOpportunities(env, { fetch: empty }), OpportunitiesView, 'ไม่มีโอกาสที่เปิดอยู่'],
    ] as const;
    for (const [result, View, text] of views) {
      if (!result.ok) throw new Error(result.code);
      expect(renderToStaticMarkup(<View data={result.data as never} />)).toContain(text);
    }
  });
});
