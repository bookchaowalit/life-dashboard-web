import type { CrmView } from '@/lib/cells/crm';

const STAGE: Record<string, string> = {
  lead: 'ลีด', contacted: 'ติดต่อแล้ว', discovery: 'คุยความต้องการ', proposal: 'ส่งข้อเสนอ', negotiation: 'ต่อรอง',
  closed_won: 'ได้งาน', closed_lost: 'ไม่ได้งาน', churned: 'เลิกใช้',
};
const CLIENT_STATUS: Record<string, string> = { lead: 'ลีด', prospect: 'กำลังคุย', active: 'ลูกค้าปัจจุบัน', past: 'เคยเป็นลูกค้า', churned: 'เลิกใช้' };
const ACTIVITY: Record<string, string> = { email: 'อีเมล', call: 'โทร', meeting: 'ประชุม', demo: 'เดโม', proposal: 'ข้อเสนอ', follow_up: 'ติดตาม', note: 'บันทึก', task: 'งาน' };
const money = (value: unknown, currency?: unknown) =>
  `${(Number(value) || 0).toLocaleString('th-TH', { maximumFractionDigits: 0 })}${currency ? ` ${currency}` : ''}`;
const day = (value: unknown) => (value ? String(value).slice(0, 10) : '');

export default function CrmViewComponent({ data }: { data: CrmView }) {
  const s = data.summary;
  return (
    <>
      <div className="cells-totals">
        <div className="cells-total"><span>ดีลที่เปิดอยู่</span><strong>{s.active_deals}</strong></div>
        <div className="cells-total"><span>มูลค่าดีลที่เปิดอยู่</span><strong>{money(s.pipeline_value)}</strong></div>
        <div className="cells-total"><span>มูลค่าคาดว่าจะได้ (ถ่วงโอกาส)</span><strong>{money(s.weighted_pipeline_value)}</strong></div>
        <div className="cells-total"><span>ปิดได้แล้ว</span><strong>{money(s.won_value)}</strong></div>
        <div className="cells-total"><span>ลูกค้าปัจจุบัน / ลีด</span><strong>{s.active_clients} / {s.leads}</strong></div>
        <div className="cells-total"><span>ต้องติดตามวันนี้</span><strong>{s.followups_due}</strong></div>
        <div className="cells-total"><span>ทักลูกค้าใหม่วันนี้</span><strong>{s.outreach_today} / {s.outreach_target}</strong></div>
      </div>
      <p className="cells-summary">มูลค่ารวมจากหลายสกุลเงินโดยไม่แปลง ดูสกุลเงินจริงในแต่ละดีล</p>

      <section className="cells-section">
        <h2>ดีลแต่ละขั้น</h2>
        <table className="cells-table">
          <thead><tr><th>ขั้น</th><th>จำนวน</th><th>มูลค่า</th></tr></thead>
          <tbody>
            {data.stages.map((st) => (
              <tr key={st.stage}><td>{STAGE[st.stage] ?? st.stage}</td><td>{st.count}</td><td>{money(st.value)}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="cells-section">
        <h2>ติดตามที่ถึงกำหนด<small>ภายใน 14 วัน</small></h2>
        {data.followups.length ? (
          <ul className="cells-list">
            {data.followups.map((f) => (
              <li className="cells-row" key={f.id}>
                <div className="cells-row-main"><b>{f.title || ACTIVITY[f.activity_type] || 'ติดตาม'}</b>
                  <span className="cells-meta">
                    {f.client_name && <span>{f.client_name}</span>}
                    {f.deal_title && <span>{f.deal_title}</span>}
                    <span>{ACTIVITY[f.activity_type] ?? f.activity_type}</span>
                  </span>
                </div>
                <span className={`cells-pill st-${f.overdue ? 'blocked' : 'todo'}`}>{f.overdue ? 'เลยกำหนด ' : ''}{day(f.follow_up_date)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ไม่มีงานติดตามที่ถึงกำหนด</p>}
      </section>

      <section className="cells-section">
        <h2>ดีลที่เปิดอยู่<small>{data.openDeals.length} ดีล</small></h2>
        {data.openDeals.length ? (
          <ul className="cells-list">
            {data.openDeals.map((d) => (
              <li className="cells-row" key={d.id}>
                <div className="cells-row-main"><b>{d.title}</b>
                  <span className="cells-meta">
                    <span className="cells-pill st-in_progress">{STAGE[d.stage] ?? d.stage}</span>
                    {(d.client_company || d.client_name) && <span>{d.client_company || d.client_name}</span>}
                    {d.next_action && <span>ขั้นต่อไป: {d.next_action}{d.next_action_date ? ` (${day(d.next_action_date)})` : ''}</span>}
                    {d.probability != null && <span>โอกาส {d.probability}%</span>}
                  </span>
                </div>
                <b>{money(d.deal_value, d.currency)}</b>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ยังไม่มีดีลที่เปิดอยู่</p>}
      </section>

      {data.closedRecently.length > 0 && (
        <section className="cells-section">
          <h2>ปิดล่าสุด</h2>
          <ul className="cells-list">
            {data.closedRecently.map((d) => (
              <li className="cells-row" key={d.id}>
                <div className="cells-row-main"><b>{d.title}</b>
                  <span className="cells-meta">{(d.client_company || d.client_name) && <span>{d.client_company || d.client_name}</span>}{d.actual_close_date && <span>{day(d.actual_close_date)}</span>}</span>
                </div>
                <span className={`cells-pill st-${d.stage === 'closed_won' ? 'done' : 'cancelled'}`}>{STAGE[d.stage] ?? d.stage}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="cells-section">
        <h2>ลูกค้า<small>{data.clients.length} ราย</small></h2>
        {data.clients.length ? (
          <table className="cells-table">
            <thead><tr><th>ชื่อ</th><th>สถานะ</th><th>ดีล</th><th>มูลค่าดีลที่เปิดอยู่</th></tr></thead>
            <tbody>
              {data.clients.map((c) => (
                <tr key={c.id}>
                  <td>{c.company ? `${c.company} (${c.name})` : c.name}</td>
                  <td>{CLIENT_STATUS[c.status] ?? c.status}</td>
                  <td>{Number(c.deal_count) || 0}</td>
                  <td>{money(c.pipeline_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="cells-empty">ยังไม่มีลูกค้า</p>}
      </section>
    </>
  );
}
