import type { RolesView } from '@/lib/cells/work';
import { Progress } from '@/modules/cells/ui';

const SKILL_STATUS: Record<string, string> = { not_started: 'ยังไม่เริ่ม', learning: 'กำลังเรียน', practicing: 'กำลังฝึก', proficient: 'ใช้งานได้', expert: 'เชี่ยวชาญ' };
const LEVEL: Record<string, string> = { L1_deep: 'ลึก', L2_capable: 'ทำเองได้', L3_overview: 'รู้ภาพรวม', L4_outsource: 'จ้างคนอื่น' };
const ACTIVITY: Record<string, string> = { study: 'เรียน', practice: 'ฝึก', project: 'ทำโปรเจกต์', teaching: 'สอน', review: 'ทบทวน', other: 'อื่น ๆ' };
const ROLE_STATUS: Record<string, string> = { planned: 'วางไว้', active: 'ทำอยู่' };
const day = (value: unknown) => (value ? String(value).slice(0, 10) : '');

export default function RolesViewComponent({ data }: { data: RolesView }) {
  return (
    <>
      <div className="cells-totals">
        <div className="cells-total"><span>บทบาทที่ทำอยู่</span><strong>{data.roles.filter((r) => r.status === 'active').length}</strong></div>
        <div className="cells-total"><span>ทักษะที่กำลังเรียน/ฝึก</span><strong>{data.learning.length}</strong></div>
        <div className="cells-total"><span>ทักษะที่ใช้งานได้ขึ้นไป</span><strong>{(data.skillCounts.proficient ?? 0) + (data.skillCounts.expert ?? 0)}</strong></div>
        <div className="cells-total"><span>ชั่วโมงที่ลงไปทั้งหมด</span><strong>{Math.round(data.hours).toLocaleString('th-TH')}</strong></div>
      </div>

      <section className="cells-section">
        <h2>บทบาท</h2>
        {data.roles.length ? (
          <ul className="cells-list">
            {data.roles.map((r) => (
              <li className="cells-row" key={r.id}>
                <div className="cells-row-main"><b>{r.name}</b>
                  <span className="cells-meta"><span>{r.category}</span>{r.description && <span>{r.description}</span>}</span>
                </div>
                <span className={`cells-pill st-${r.status}`}>{ROLE_STATUS[r.status] ?? r.status}</span>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ยังไม่มีบทบาท</p>}
      </section>

      {data.allocations.length > 0 && (
        <section className="cells-section">
          <h2>แบ่งเวลาของแต่ละบทบาท<small>ที่ใช้อยู่</small></h2>
          <ul className="cells-list">
            {data.allocations.map((a) => (
              <li className="cells-row" key={a.id}>
                <div className="cells-row-main"><b>{a.role_id}</b>
                  <span className="cells-meta"><span>โปรเจกต์ #{a.project_id}</span>{a.end_date && <span>ถึง {day(a.end_date)}</span>}</span>
                </div>
                <b>{Number(a.allocation_percent) || 0}%</b>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="cells-section">
        <h2>ทักษะที่กำลังเรียนและฝึก</h2>
        {data.learning.length ? (
          <ul className="cells-list">
            {data.learning.map((s) => (
              <li className="cells-row" key={s.id}>
                <div className="cells-row-main"><b>{s.name}</b>
                  <span className="cells-meta">
                    <span className={`cells-pill st-${s.status === 'practicing' ? 'in_progress' : 'todo'}`}>{SKILL_STATUS[s.status] ?? s.status}</span>
                    {s.level && <span>ตอนนี้ {LEVEL[s.level] ?? s.level}</span>}
                    {s.target_level && <span>เป้า {LEVEL[s.target_level] ?? s.target_level}</span>}
                    {Number(s.hours_invested) > 0 && <span>{Number(s.hours_invested)} ชม.</span>}
                    {s.last_practiced && <span>ฝึกล่าสุด {day(s.last_practiced)}</span>}
                    {s.revenue_relevant === true && <span>ช่วยหารายได้</span>}
                  </span>
                </div>
                <div className="cells-progress-line"><Progress percent={Number(s.progress_percent) || 0} /><b>{Number(s.progress_percent) || 0}%</b></div>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ยังไม่มีทักษะที่กำลังเรียนหรือฝึก</p>}
      </section>

      <section className="cells-section">
        <h2>บันทึกการเรียนรู้ล่าสุด<small>10 รายการ</small></h2>
        {data.recent.length ? (
          <ul className="cells-list">
            {data.recent.map((p) => (
              <li className="cells-row" key={p.id}>
                <div className="cells-row-main"><b>{p.title}</b>
                  <span className="cells-meta">
                    {p.logged_at && <span>{day(p.logged_at)}</span>}
                    <span>{ACTIVITY[p.activity_type] ?? p.activity_type}</span>
                    {Number(p.hours_spent) > 0 && <span>{Number(p.hours_spent)} ชม.</span>}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ยังไม่มีบันทึก</p>}
      </section>
    </>
  );
}
