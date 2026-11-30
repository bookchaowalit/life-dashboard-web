import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { UsageRoi } from '../modules/ai-usage/api';
import RoiSection from '../modules/ai-usage/roi';
import { roiFixture, subscriptionsFixture } from '../modules/ai-usage/roi-fixture';

const render = (roi?: UsageRoi, subscriptions = subscriptionsFixture()) =>
  renderToStaticMarkup(<RoiSection roi={roi} subscriptions={subscriptions} />);

describe('AI Usage ROI view', () => {
  it('renders meets_target with THB spend, ratio against the 3× target and the budget band', () => {
    const html = render(roiFixture());
    for (const text of ['ค่า AI รวม / เดือน', '฿6,050', '4.96 เท่า', 'เป้า 3 เท่า', 'ถึงเป้า', 'คุ้มค่า', 'กรอบ 5–10%', '6.05%', 'อยู่ในกรอบ',
      '฿5,000', '฿10,000', 'รวมค่าสมาชิกทั้ง 5 เจ้า', roiFixture().message]) expect(html).toContain(text);
    expect(html).not.toContain('ต่ำกว่าเป้า');
  });
  it('renders below_target and over-band spend as not paying for itself', () => {
    const html = render({ ...roiFixture(), profit_before_ai_thb: 9000, profit_to_ai_ratio: 1.4876, ratio_status: 'below_target',
      max_ai_spend_by_ratio_thb: 3000, revenue_thb: 50000, ai_spend_percent_of_revenue: 12.1, budget_band_thb: { min: 2500, max: 5000 },
      budget_status: 'over_band', verdict: 'not_paying_for_itself', message: 'ค่า AI สูงเกินกำไร' });
    for (const text of ['1.49 เท่า', 'ต่ำกว่าเป้า', 'ยังไม่คุ้มค่า', 'เกินกรอบ', '12.1%', 'จ่าย AI ได้ไม่เกิน ฿3,000', 'roi-not_paying_for_itself']) expect(html).toContain(text);
  });
  it('renders incomplete spend with missing providers and no ratio', () => {
    const subscriptions = subscriptionsFixture().map(item => item.id === 'gemini' ? { ...item, monthly_fee_thb: null } : item);
    const html = render({ ...roiFixture(), ai_spend_thb: null, spend_complete: false, missing_fees: ['gemini'], profit_to_ai_ratio: null,
      ratio_status: 'unknown', ai_spend_percent_of_revenue: null, budget_status: 'unknown', budget_band_thb: null, revenue_thb: null,
      max_ai_spend_by_ratio_thb: null, verdict: 'incomplete', message: 'ยังระบุค่าสมาชิกไม่ครบ' }, subscriptions);
    for (const text of ['ข้อมูลยังไม่ครบ', 'ยังไม่ระบุค่าสมาชิก: Gemini', 'ยังคำนวณไม่ได้', 'ยังไม่ทราบรายได้', 'ยังไม่ระบุรายได้รายเดือน']) expect(html).toContain(text);
    expect(html).not.toContain('ถึงเป้า');
    expect(html).not.toMatch(/\d เท่า<small>/);
  });
  it('lists all five AIs and marks only consider_pausing entries', () => {
    const html = render(roiFixture());
    for (const name of ['Claude', 'Codex', 'Gemini', 'Grok', 'Muse']) expect(html).toContain(`<strong>${name}</strong>`);
    expect(html.match(/พิจารณาพักใช้/g)).toHaveLength(1);
    expect(html).toMatch(/<li class="consider-pausing"><div><strong>Grok<\/strong>/);
    expect(html).toContain('ใช้ 1 วันใน 30 วัน (กรอกเอง)');
  });
  it('shows a neutral notice when an older API sends no ROI fields', () => {
    const html = renderToStaticMarkup(<RoiSection />);
    expect(html).toContain('ยังไม่มีข้อมูลความคุ้มค่าจาก API');
    expect(html).not.toContain('฿');
  });
});
