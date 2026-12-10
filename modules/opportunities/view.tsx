import type { OpportunitiesView } from '@/lib/cells/life';

const STATUS: Record<string, string> = { researching: 'หาข้อมูล', validating: 'ทดสอบตลาด', active: 'กำลังทำ', paused: 'พักไว้', killed: 'เลิก', completed: 'จบแล้ว' };
const PILL: Record<string, string> = { researching: 'todo', validating: 'in_progress', active: 'done', paused: 'blocked' };
const WINDOW: Record<string, string> = { opening: 'กำลังเปิด', open: 'เปิดอยู่', narrowing: 'กำลังแคบลง', closed: 'ปิดแล้ว' };
const ACTION: Record<string, string> = { act_on: 'ลงมือ', skip: 'ข้าม', monitor: 'เฝ้าดู' };

export default function OpportunitiesViewComponent({ data }: { data: OpportunitiesView }) {
  const s = data.statusCounts;
  return (
    <>
      <div className="cells-totals">
        <div className="cells-total"><span>กำลังทำ</span><strong>{s.active ?? 0}</strong></div>
        <div className="cells-total"><span>ทดสอบตลาด</span><strong>{s.validating ?? 0}</strong></div>
        <div className="cells-total"><span>หาข้อมูล</span><strong>{s.researching ?? 0}</strong></div>
        <div className="cells-total"><span>เลิก / จบแล้ว</span><strong>{(s.killed ?? 0) + (s.completed ?? 0)}</strong></div>
      </div>
      <section className="cells-section">
        <h2>โอกาสที่ยังเปิดอยู่<small>เรียงตามคะแนน</small></h2>
        {data.open.length ? (
          <ul className="cells-list">
            {data.open.map((o) => (
              <li className="cells-row" key={o.id}>
                <div className="cells-row-main"><b>{o.name}</b>
                  <span className="cells-meta">
                    <span>{o.type}</span>{o.window_status && <span>ช่วงโอกาส {WINDOW[o.window_status] ?? o.window_status}</span>}
                    {o.target_market && <span>{o.target_market}</span>}{o.price_range && <span>{o.price_range}</span>}
                  </span>
                </div>
                <span className="cells-meta"><span className={`cells-pill st-${PILL[o.status] ?? 'todo'}`}>{STATUS[o.status] ?? o.status}</span><b>{o.total_score ?? '—'}</b></span>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ไม่มีโอกาสที่เปิดอยู่</p>}
      </section>
      <section className="cells-section">
        <h2>สัญญาณที่ตัดสินใจล่าสุด</h2>
        {data.actions.length ? (
          <ul className="cells-list">
            {data.actions.map((a) => (
              <li className="cells-row" key={a.id}>
                <div className="cells-row-main"><b>{a.url ? <a href={String(a.url)} target="_blank" rel="noreferrer noopener">{a.title}</a> : a.title}</b>
                  <span className="cells-meta">{a.source && <span>{a.source}</span>}{a.category && <span>{a.category}</span>}{a.action_notes && <span>{String(a.action_notes).slice(0, 160)}</span>}</span>
                </div>
                <span className="cells-pill st-todo">{ACTION[a.action] ?? a.action}</span>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ยังไม่มีสัญญาณที่ตัดสินใจ</p>}
      </section>
    </>
  );
}
