import type { ProjectsView } from '@/lib/cells/work';
import { Progress } from '@/modules/cells/ui';

const STATUS: Record<string, string> = {
  idea: 'ไอเดีย', planning: 'วางแผน', active: 'กำลังทำ', paused: 'พัก', completed: 'เสร็จ', abandoned: 'ยกเลิก', archived: 'เก็บแล้ว',
};
const CATEGORY: Record<string, string> = {
  product: 'สินค้า', client: 'ลูกค้า', internal: 'ภายใน', experiment: 'ทดลอง', portfolio: 'พอร์ต', open_source: 'โอเพนซอร์ส',
};
const day = (value: unknown) => (value ? String(value).slice(0, 10) : '');

export default function ProjectsViewComponent({ data }: { data: ProjectsView }) {
  const closed = (data.statusCounts.completed ?? 0) + (data.statusCounts.abandoned ?? 0) + (data.statusCounts.archived ?? 0);
  return (
    <>
      <div className="cells-totals">
        <div className="cells-total"><span>กำลังทำ</span><strong>{data.statusCounts.active ?? 0}</strong></div>
        <div className="cells-total"><span>วางแผน / ไอเดีย</span><strong>{(data.statusCounts.planning ?? 0) + (data.statusCounts.idea ?? 0)}</strong></div>
        <div className="cells-total"><span>พักไว้</span><strong>{data.statusCounts.paused ?? 0}</strong></div>
        <div className="cells-total"><span>งานย่อยที่ติดขัด</span><strong className={data.blocked.length ? 'cells-danger' : ''}>{data.blocked.length}</strong></div>
      </div>

      {data.blocked.length > 0 && (
        <section className="cells-section">
          <h2>งานย่อยที่ติดขัด</h2>
          <ul className="cells-list">
            {data.blocked.map(({ item, project }) => (
              <li className="cells-row" key={item.id}>
                <div className="cells-row-main"><b>{item.title}</b>
                  <span className="cells-meta"><span>{project}</span><span>{item.item_type === 'epic' ? 'Epic' : 'Story'}</span></span>
                </div>
                <span className="cells-pill st-blocked">ติดขัด</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="cells-section">
        <h2>โปรเจกต์ที่เปิดอยู่<small>ปิดแล้ว {closed}</small></h2>
        {data.rows.length ? (
          <ul className="cells-list">
            {data.rows.map(({ project: p, open, inProgress, blocked }) => (
              <li className="cells-row" key={p.id}>
                <div className="cells-row-main">
                  <b>{p.live_url ? <a href={String(p.live_url)} target="_blank" rel="noreferrer">{p.name}</a> : p.name}</b>
                  <span className="cells-meta">
                    <span className={`cells-pill st-${p.status}`}>{STATUS[p.status] ?? p.status}</span>
                    {p.category && <span>{CATEGORY[p.category] ?? p.category}</span>}
                    {p.phase && <span>{p.phase}</span>}
                    {p.target_launch && <span>เป้าเปิดตัว {day(p.target_launch)}</span>}
                    <span>งานค้าง {open}{inProgress ? ` · กำลังทำ ${inProgress}` : ''}{blocked ? ` · ติดขัด ${blocked}` : ''}</span>
                  </span>
                </div>
                <div className="cells-progress-line"><Progress percent={Number(p.progress_percent) || 0} /><b>{Number(p.progress_percent) || 0}%</b></div>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ไม่มีโปรเจกต์ที่เปิดอยู่</p>}
      </section>
    </>
  );
}
