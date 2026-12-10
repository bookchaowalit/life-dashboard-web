import type { ContentView } from '@/lib/cells/life';

const CAL: Record<string, string> = { idea: 'ไอเดีย', researching: 'หาข้อมูล', outlining: 'วางโครง', drafting: 'กำลังเขียน', review: 'ตรวจ', scheduled: 'ตั้งเวลาแล้ว', published: 'เผยแพร่แล้ว', repurposed: 'นำไปใช้ต่อแล้ว', killed: 'ยกเลิก' };
const CHANNEL: Record<string, string> = { seo: 'SEO', pseo: 'pSEO', social_organic: 'โซเชียล', social_paid: 'โฆษณาโซเชียล', email: 'อีเมล', community: 'คอมมูนิตี้', marketplace: 'มาร์เก็ตเพลส', outreach: 'ทักหาลูกค้า', referral: 'แนะนำต่อ', partner: 'พาร์ตเนอร์', ads_search: 'โฆษณาค้นหา', event: 'อีเวนต์', other: 'อื่น ๆ' };
const CAMPAIGN: Record<string, string> = { planned: 'วางแผน', active: 'กำลังทำ', paused: 'พักไว้' };
const day = (v: unknown) => (v ? String(v).slice(0, 10) : '');
const n = (v: unknown) => (Number(v) || 0).toLocaleString('th-TH');

export default function ContentViewComponent({ data }: { data: ContentView }) {
  const c = data.calendarCounts;
  return (
    <>
      <div className="cells-totals">
        <div className="cells-total"><span>ในแผนที่ยังไม่ออก</span><strong>{data.upcoming.length}</strong></div>
        <div className="cells-total"><span>ตั้งเวลาแล้ว</span><strong>{c.scheduled ?? 0}</strong></div>
        <div className="cells-total"><span>เผยแพร่แล้ว (ปฏิทิน)</span><strong>{c.published ?? 0}</strong></div>
        <div className="cells-total"><span>บทความ/ชิ้นงานที่เผยแพร่</span><strong>{data.contentCounts.published ?? 0}</strong></div>
        <div className="cells-total"><span>แคมเปญที่เปิดอยู่</span><strong>{data.campaigns.length}</strong></div>
      </div>

      <section className="cells-section">
        <h2>แผนคอนเทนต์ที่จะออก<small>เรียงตามวัน</small></h2>
        {data.upcoming.length ? (
          <ul className="cells-list">
            {data.upcoming.map((x) => (
              <li className="cells-row" key={x.id}>
                <div className="cells-row-main"><b>{x.title}</b>
                  <span className="cells-meta">
                    {x.platform && <span>{x.platform}</span>}<span>{x.content_type}</span>{x.topic && <span>{x.topic}</span>}
                  </span>
                </div>
                <span className={`cells-pill st-${x.status === 'scheduled' ? 'in_progress' : 'todo'}`}>{CAL[x.status] ?? x.status}{x.scheduled_date ? ` · ${day(x.scheduled_date)}` : ''}</span>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ยังไม่มีแผนคอนเทนต์</p>}
      </section>

      {data.episodes.length > 0 && (
        <section className="cells-section">
          <h2>ตอนของซีรีส์ที่ยังไม่ออก</h2>
          <ul className="cells-list">
            {data.episodes.map((e) => (
              <li className="cells-row" key={e.id}>
                <div className="cells-row-main"><b>{e.title || `${e.series_slug} วันที่ ${e.day_number}`}</b>
                  <span className="cells-meta"><span>{e.series_slug}</span>{e.platform && <span>{e.platform}</span>}{e.planned_date && <span>{day(e.planned_date)}</span>}</span>
                </div>
                <span className="cells-pill st-todo">{e.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="cells-section">
        <h2>แคมเปญ</h2>
        {data.campaigns.length ? (
          <table className="cells-table">
            <thead><tr><th>ชื่อ</th><th>ช่องทาง</th><th>สถานะ</th><th>ช่วงเวลา</th><th>ใช้ไป / งบ (บาท)</th></tr></thead>
            <tbody>
              {data.campaigns.map((x) => (
                <tr key={x.id}>
                  <td>{x.name}</td><td>{CHANNEL[x.channel] ?? x.channel}</td><td>{CAMPAIGN[x.status] ?? x.status}</td>
                  <td>{day(x.start_date)}{x.end_date ? ` – ${day(x.end_date)}` : ''}</td><td>{n(x.spend_thb)} / {n(x.budget_thb)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="cells-empty">ไม่มีแคมเปญที่เปิดอยู่</p>}
      </section>

      <section className="cells-section">
        <h2>เผยแพร่ล่าสุด<small>10 ชิ้น</small></h2>
        {data.published.length ? (
          <table className="cells-table">
            <thead><tr><th>วันที่</th><th>ชื่อ</th><th>ประเภท</th><th>ยอดดู</th><th>แชร์</th><th>ลีด</th></tr></thead>
            <tbody>
              {data.published.map((x) => (
                <tr key={x.id}><td>{day(x.published_at)}</td><td>{x.title}</td><td>{x.content_type}</td><td>{n(x.views)}</td><td>{n(x.shares)}</td><td>{n(x.leads_generated)}</td></tr>
              ))}
            </tbody>
          </table>
        ) : <p className="cells-empty">ยังไม่มีชิ้นที่เผยแพร่</p>}
      </section>
    </>
  );
}
