import type { DiaryView } from '@/lib/cells/life';

const TYPE: Record<string, string> = { daily: 'ประจำวัน', weekly: 'ประจำสัปดาห์', monthly: 'ประจำเดือน', lesson: 'บทเรียน', idea: 'ไอเดีย', reflection: 'ทบทวน' };
const day = (v: unknown) => (v ? String(v).slice(0, 10) : '');
const tags = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? v.split(',').map((t) => t.trim()).filter(Boolean) : []);

export default function DiaryViewComponent({ data }: { data: DiaryView }) {
  return (
    <>
      <div className="cells-totals">
        <div className="cells-total"><span>บันทึกล่าสุด</span><strong>{data.entries.length}</strong></div>
        <div className="cells-total"><span>อารมณ์เฉลี่ย</span><strong>{data.avgMood ?? '—'}</strong></div>
        <div className="cells-total"><span>พลังงานเฉลี่ย</span><strong>{data.avgEnergy ?? '—'}</strong></div>
      </div>
      <section className="cells-section">
        <h2>บันทึก<small>30 รายการล่าสุด</small></h2>
        {data.entries.length ? (
          <ul className="cells-list">
            {data.entries.map((e) => (
              <li className="cells-row" key={e.id}>
                <div className="cells-row-main"><b>{e.title || TYPE[e.entry_type] || 'บันทึก'}</b>
                  <span className="cells-meta">
                    <span>{day(e.entry_date ?? e.created_at)}</span><span>{TYPE[e.entry_type] ?? e.entry_type}</span>
                    {e.mood != null && <span>อารมณ์ {e.mood}</span>}{e.energy_level != null && <span>พลังงาน {e.energy_level}</span>}
                    {tags(e.tags).slice(0, 5).map((t) => <span key={t}>#{t}</span>)}
                  </span>
                  {e.content && <span className="cells-meta"><span>{String(e.content)}</span></span>}
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ยังไม่มีบันทึก</p>}
      </section>
    </>
  );
}
