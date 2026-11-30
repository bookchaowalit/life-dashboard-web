import type { UsageRoi, UsageSubscription } from './api';

/** Shared test fixtures for the additive v1 ROI fields; not imported by the app. */
export function subscriptionsFixture(): UsageSubscription[] {
  const entry = (id: UsageSubscription['id'], name: string, fee: number | null, level: UsageSubscription['usage']['level'] = 'active'): UsageSubscription => ({
    id, name, plan: 'Pro', monthly_fee_thb: fee, has_quota_collector: id === 'claude' || id === 'codex',
    usage: id === 'claude' || id === 'codex' ? { signal: 'quota', level, used_percent: level === 'near_zero' ? 2 : 40, active_days_30d: null } :
      { signal: level === 'unknown' ? 'unknown' : 'self_reported', level, used_percent: null, active_days_30d: level === 'unknown' ? null : level === 'near_zero' ? 1 : 20 },
    consider_pausing: level === 'near_zero' && (fee ?? 0) > 0,
  });
  return [entry('claude', 'Claude', 3500), entry('codex', 'Codex', 700), entry('gemini', 'Gemini', 750),
    entry('grok', 'Grok', 1100, 'near_zero'), entry('muse', 'Muse', 0, 'unknown')];
}

export function roiFixture(): UsageRoi {
  return {
    currency: 'THB', month: '2026-09', ai_spend_thb: 6050, spend_complete: true, missing_fees: [],
    revenue_thb: 100000, profit_before_ai_thb: 30000, profit_to_ai_ratio: 4.9587, target_ratio: 3, ratio_status: 'meets_target',
    max_ai_spend_by_ratio_thb: 10000, ai_spend_percent_of_revenue: 6.05, budget_band_percent: { min: 5, max: 10 },
    budget_band_thb: { min: 5000, max: 10000 }, budget_status: 'within_band', consider_pausing: ['grok'],
    verdict: 'paying_for_itself', message: 'กำไรก่อนหักค่า AI เป็น 4.96 เท่าของค่า AI ถึงเป้า 3 เท่า',
  };
}
