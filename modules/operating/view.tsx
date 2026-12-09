import type { OperatingView } from '@/lib/cells/work';

const CYCLE_TYPE: Record<string, string> = { sprint: 'สปรินต์', weekly: 'รายสัปดาห์', planning: 'วางแผน', review: 'ทบทวน' };
const CYCLE_STATUS: Record<string, string> = { planned: 'วางไว้', active: 'กำลังทำ', in_review: 'กำลังทบทวน', closed: 'ปิดแล้ว', cancelled: 'ยกเลิก' };
const COMMITMENT: Record<string, string> = { committed: 'รับปาก', stretch: 'ถ้าทำทัน', carried_over: 'ยกมา', dropped: 'ตัดออก' };
const DECISION: Record<string, string> = { continue: 'ทำต่อ', adjust: 'ปรับ', pause: 'พัก', close: 'ปิด' };
const KPI_STATUS: Record<string, string> = { no_data: 'ยังไม่มีข้อมูล', on_track: 'ตามเป้า', at_risk: 'เสี่ยง', off_track: 'หลุดเป้า', achieved: 'ถึงเป้า' };
const DIRECTION: Record<string, string> = { increase: '↑', decrease: '↓', maintain: '=' };
const day = (value: unknown) => (value ? String(value).slice(0, 10) : '');
const num = (value: unknown) => (Number(value) || 0).toLocaleString('th-TH', { maximumFractionDigits: 2 });

export default function OperatingViewComponent({ data }: { data: OperatingView }) {
  const { current, lastReview } = data;
  return (
    <>
      <section className="cells-section">
        <h2>รอบปัจจุบัน</h2>
        {current ? (
          <article className="cells-card">
            <header>
              <h2>{current.name}</h2>
              <span className="cells-meta">
                <span className={`cells-pill st-${current.status === 'in_review' ? 'in_progress' : current.status}`}>{CYCLE_STATUS[current.status] ?? current.status}</span>
                <span>{CYCLE_TYPE[current.cycle_type] ?? current.cycle_type}</span>
                <span>{day(current.start_date)} ถึง {day(current.end_date)}</span>
                {current.capacity_minutes ? <span>เวลาที่มี {Math.round(Number(current.capacity_minutes) / 60)} ชม.</span> : null}
              </span>
            </header>
            <p>{current.focus}</p>
            <p className="cells-meta">
              {Object.keys(data.commitments).length
                ? Object.entries(data.commitments).map(([type, count]) => <span key={type}>{COMMITMENT[type] ?? type} {count}</span>)
                : <span>ยังไม่มีงานในรอบนี้</span>}
            </p>
          </article>
        ) : <p className="cells-empty">ไม่มีรอบที่กำลังทำ</p>}
        {data.upcoming.length > 0 && (
          <ul className="cells-list compact">
            {data.upcoming.map((c) => <li key={c.id}>ถัดไป: {c.name} · {day(c.start_date)} ถึง {day(c.end_date)}</li>)}
          </ul>
        )}
      </section>

      <section className="cells-section">
        <h2>KPI<small>ค่าล่าสุดของแต่ละตัว</small></h2>
        {data.kpis.length ? (
          <table className="cells-table">
            <thead><tr><th>ตัวชี้วัด</th><th>ล่าสุด</th><th>เป้า</th><th>สถานะ</th><th>รอบ</th></tr></thead>
            <tbody>
              {data.kpis.map(({ kpi, latest, cycle }) => (
                <tr key={kpi.id}>
                  <td>{kpi.name} <small>{DIRECTION[kpi.direction] ?? ''}</small></td>
                  <td>{latest ? `${num(latest.value)} ${kpi.unit ?? ''}` : '—'}</td>
                  <td>{num(latest ? latest.target_value : kpi.target_value)} {kpi.unit ?? ''}</td>
                  <td className={latest && ['at_risk', 'off_track'].includes(String(latest.status)) ? 'cells-danger' : ''}>
                    {latest ? KPI_STATUS[latest.status] ?? latest.status : KPI_STATUS.no_data}
                  </td>
                  <td>{cycle ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="cells-empty">ยังไม่มี KPI ที่ใช้อยู่</p>}
      </section>

      <section className="cells-section">
        <h2>ทบทวนรอบล่าสุด</h2>
        {lastReview ? (
          <article className="cells-card">
            <header>
              <h2>{lastReview.cycle.name}</h2>
              <span className="cells-meta">
                <span>ตัดสินใจ: {DECISION[lastReview.review.decision] ?? lastReview.review.decision}</span>
                {lastReview.review.reviewed_at && <span>{day(lastReview.review.reviewed_at)}</span>}
              </span>
            </header>
            <dl className="cells-dl">
              <dt>สรุป</dt><dd>{lastReview.review.summary}</dd>
              {lastReview.review.delivered_summary && <><dt>ส่งมอบแล้ว</dt><dd>{lastReview.review.delivered_summary}</dd></>}
              {lastReview.review.carryover_summary && <><dt>ยกไปรอบหน้า</dt><dd>{lastReview.review.carryover_summary}</dd></>}
              {lastReview.review.blocker_summary && <><dt>ติดขัด</dt><dd>{lastReview.review.blocker_summary}</dd></>}
              {lastReview.review.learning_summary && <><dt>ได้เรียนรู้</dt><dd>{lastReview.review.learning_summary}</dd></>}
            </dl>
          </article>
        ) : <p className="cells-empty">ยังไม่มีการทบทวนรอบ</p>}
      </section>
    </>
  );
}
