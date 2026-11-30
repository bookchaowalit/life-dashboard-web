import type { UsageRoi, UsageSubscription } from './api';

const baht = (value: number | null | undefined) => value == null ? 'ยังไม่ระบุ' :
  new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value);
const times = (value: number) => `${Number(value.toFixed(2))} เท่า`;
const ratioLabels = { meets_target: 'ถึงเป้า', below_target: 'ต่ำกว่าเป้า', unknown: 'ยังคำนวณไม่ได้' };
const ratioPills = { meets_target: 'normal', below_target: 'exhausted', unknown: 'muted' };
const budgetLabels = { under_band: 'ต่ำกว่ากรอบ', within_band: 'อยู่ในกรอบ', over_band: 'เกินกรอบ', unknown: 'ยังไม่ทราบรายได้' };
const budgetPills = { under_band: 'normal', within_band: 'normal', over_band: 'exhausted', unknown: 'muted' };
const verdictLabels = {
  paying_for_itself: 'คุ้มค่า', not_paying_for_itself: 'ยังไม่คุ้มค่า', no_spend: 'ไม่มีค่า AI เดือนนี้', incomplete: 'ข้อมูลยังไม่ครบ',
};
const usageLabels = { active: 'ใช้งานอยู่', near_zero: 'แทบไม่ได้ใช้', unknown: 'ยังไม่ทราบการใช้' };

function usageDetail(item: UsageSubscription) {
  if (item.usage.signal === 'quota' && item.usage.used_percent !== null) return `ใช้โควตารอบยาว ${Number(item.usage.used_percent.toFixed(1))}%`;
  if (item.usage.signal === 'self_reported' && item.usage.active_days_30d !== null) return `ใช้ ${item.usage.active_days_30d} วันใน 30 วัน (กรอกเอง)`;
  return 'ยังไม่มีสัญญาณการใช้';
}

/** Monthly AI value against profit (≥ target ×) and the revenue budget band; renders only what the API reports. */
export default function RoiSection({ roi, subscriptions }: { roi?: UsageRoi; subscriptions?: UsageSubscription[] }) {
  if (!roi && !subscriptions) {
    return <section className="roi-panel" aria-labelledby="roi-title"><div className="section-heading"><h2 id="roi-title">ความคุ้มค่าค่า AI รายเดือน</h2></div>
      <p className="roi-empty" role="status">ยังไม่มีข้อมูลความคุ้มค่าจาก API · อัปเดต AI Usage API เพื่อดูค่า AI เทียบกำไรและรายได้</p></section>;
  }
  const names = new Map(subscriptions?.map(item => [item.id, item.name]));
  const nameOf = (id: string) => names.get(id as UsageSubscription['id']) ?? id;
  const verdictPill = roi?.verdict === 'paying_for_itself' ? 'normal' : roi?.verdict === 'not_paying_for_itself' ? 'exhausted' :
    roi?.verdict === 'incomplete' ? 'low' : 'muted';
  return <section className="roi-panel" aria-labelledby="roi-title">
    <div className="section-heading"><div><h2 id="roi-title">ความคุ้มค่าค่า AI รายเดือน</h2>
      <p>{roi?.month ? `ตัวเลขธุรกิจเดือน ${roi.month}` : 'ยังไม่ระบุเดือนของตัวเลขธุรกิจ'} · ตัวเลขทั้งหมดมาจากที่ตั้งไว้เอง</p></div>
      {roi && <span className={`pill ${verdictPill}`}>{verdictLabels[roi.verdict]}</span>}</div>
    {roi ? <>
      <p className={`roi-message roi-${roi.verdict}`}>{roi.message}</p>
      <div className="roi-grid">
        <div className="overview-card total-cost"><span className="metric-label">ค่า AI รวม / เดือน</span>
          <strong className="metric-value">{baht(roi.ai_spend_thb)}</strong>
          <p>{roi.spend_complete ? 'รวมค่าสมาชิกทั้ง 5 เจ้า' : `ยังไม่ระบุค่าสมาชิก: ${roi.missing_fees.map(nameOf).join(', ') || 'บางเจ้า'}`}</p></div>
        <div className={`overview-card ratio-${roi.ratio_status}`}><span className="metric-label">กำไร ÷ ค่า AI</span>
          <strong className="metric-value">{roi.profit_to_ai_ratio === null ? '—' : times(roi.profit_to_ai_ratio)}<small> / เป้า {roi.target_ratio} เท่า</small></strong>
          <p><span className={`pill ${ratioPills[roi.ratio_status]}`}>{ratioLabels[roi.ratio_status]}</span>{' '}
            กำไรก่อนหักค่า AI {baht(roi.profit_before_ai_thb)}
            {roi.max_ai_spend_by_ratio_thb !== null && ` · จ่าย AI ได้ไม่เกิน ${baht(roi.max_ai_spend_by_ratio_thb)}`}</p></div>
        <div className={`overview-card budget-${roi.budget_status}`}><span className="metric-label">
          ค่า AI เทียบรายได้ (กรอบ {roi.budget_band_percent.min}–{roi.budget_band_percent.max}%)</span>
          <strong className="metric-value">{roi.ai_spend_percent_of_revenue === null ? '—' : `${Number(roi.ai_spend_percent_of_revenue.toFixed(2))}%`}</strong>
          <p><span className={`pill ${budgetPills[roi.budget_status]}`}>{budgetLabels[roi.budget_status]}</span>{' '}
            {roi.budget_band_thb ? `กรอบ ${baht(roi.budget_band_thb.min)}–${baht(roi.budget_band_thb.max)} จากรายได้ ${baht(roi.revenue_thb)}` : 'ยังไม่ระบุรายได้รายเดือน'}</p></div>
      </div></> : <p className="roi-empty" role="status">ยังไม่มีข้อมูลกำไรและรายได้จาก API</p>}
    {subscriptions && <ul className="subscription-list" aria-label="ค่าสมาชิก AI แต่ละเจ้า">{subscriptions.map(item =>
      <li key={item.id} className={item.consider_pausing ? 'consider-pausing' : undefined}>
        <div><strong>{item.name}</strong><span>{item.plan || 'ยังไม่ระบุแพ็ก'} · {usageDetail(item)}</span></div>
        <div className="subscription-meta"><strong>{baht(item.monthly_fee_thb)}<small> / เดือน</small></strong>
          {item.consider_pausing ? <span className="pill exhausted">พิจารณาพักใช้</span> :
            <span className={`pill ${item.usage.level === 'active' ? 'normal' : 'muted'}`}>{usageLabels[item.usage.level]}</span>}</div>
      </li>)}</ul>}
  </section>;
}
