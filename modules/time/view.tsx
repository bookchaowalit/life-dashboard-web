import type { TimeView } from '@/lib/cells/life';
import { Progress } from '@/modules/cells/ui';

const hm = (minutes: number) => { const m = Math.round(minutes); return m >= 60 ? `${Math.floor(m / 60)} ชม. ${m % 60} นาที` : `${m} นาที`; };
const day = (v: unknown) => (v ? String(v).slice(0, 10) : '');
const time = (v: unknown) => (v ? String(v).slice(0, 16).replace('T', ' ') : '');

export default function TimeViewComponent({ data }: { data: TimeView }) {
  const max = Math.max(1, ...data.days.map((d) => d.minutes));
  return (
    <>
      <div className="cells-totals">
        <div className="cells-total"><span>วันนี้</span><strong>{hm(data.todayMinutes)}</strong></div>
        <div className="cells-total"><span>สัปดาห์นี้ (ตั้งแต่วันจันทร์)</span><strong>{hm(data.weekMinutes)}</strong></div>
        <div className="cells-total"><span>เรื่องที่ใช้เวลามากสุดสัปดาห์นี้</span><strong>{data.byDomain[0]?.domain ?? '—'}</strong></div>
      </div>

      <section className="cells-section">
        <h2>7 วันล่าสุด</h2>
        <table className="cells-table">
          <thead><tr><th>วันที่</th><th>เวลา</th><th></th></tr></thead>
          <tbody>
            {data.days.map((d) => (
              <tr key={d.day}><td>{d.day}</td><td>{hm(d.minutes)}</td>
                <td><Progress percent={Math.round((d.minutes / max) * 100)} label="สัดส่วนเวลา" /></td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="cells-section">
        <h2>สัปดาห์นี้แยกตามเรื่อง</h2>
        {data.byDomain.length ? (
          <table className="cells-table">
            <thead><tr><th>เรื่อง</th><th>เวลา</th></tr></thead>
            <tbody>{data.byDomain.map((d) => <tr key={d.domain}><td>{d.domain}</td><td>{hm(d.minutes)}</td></tr>)}</tbody>
          </table>
        ) : <p className="cells-empty">สัปดาห์นี้ยังไม่ได้ลงเวลา</p>}
      </section>

      <section className="cells-section">
        <h2>บันทึกเวลาล่าสุด</h2>
        {data.logs.length ? (
          <ul className="cells-list">
            {data.logs.map((l) => (
              <li className="cells-row" key={l.id}>
                <div className="cells-row-main"><b>{l.activity || l.domain}</b>
                  <span className="cells-meta"><span>{day(l.log_date)}</span>{l.domain && <span>{l.domain}</span>}{l.notes && <span>{String(l.notes).slice(0, 120)}</span>}</span>
                </div>
                <b>{hm(Number(l.minutes) || 0)}</b>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ยังไม่มีบันทึกเวลา</p>}
      </section>

      {data.entries.length > 0 && (
        <section className="cells-section">
          <h2>จับเวลางานล่าสุด</h2>
          <ul className="cells-list">
            {data.entries.map((e) => (
              <li className="cells-row" key={e.id}>
                <div className="cells-row-main"><b>{e.task_id ? `งาน #${e.task_id}` : 'ไม่ผูกงาน'}</b>
                  <span className="cells-meta"><span>{time(e.started_at)}</span>{e.source && <span>{e.source}</span>}{e.notes && <span>{String(e.notes).slice(0, 120)}</span>}</span>
                </div>
                <b>{e.duration_seconds ? hm(Number(e.duration_seconds) / 60) : e.ended_at ? '' : 'กำลังจับ'}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
