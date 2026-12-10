import type { OffersView } from '@/lib/cells/life';

const STATUS: Record<string, string> = { draft: 'ร่าง', priced: 'ตั้งราคาแล้ว', listed: 'วางขายแล้ว', paused: 'พักไว้', retired: 'เลิกขาย' };
const PILL: Record<string, string> = { draft: 'todo', priced: 'in_progress', listed: 'done', paused: 'blocked' };
const KIND: Record<string, string> = { service: 'บริการ', productized_service: 'บริการแบบแพ็กเกจ', digital_product: 'สินค้าดิจิทัล', subscription: 'สมาชิกรายเดือน', course: 'คอร์ส' };
const INTERVAL: Record<string, string> = { one_time: 'ครั้งเดียว', monthly: '/เดือน', quarterly: '/ไตรมาส', yearly: '/ปี' };
const price = (p: Record<string, any>) =>
  `${p.tier ? `${p.tier}: ` : ''}${(Number(p.amount) || 0).toLocaleString('th-TH')} ${p.currency ?? ''} ${INTERVAL[p.billing_interval] ?? ''}`.trim();

export default function OffersViewComponent({ data }: { data: OffersView }) {
  const s = data.statusCounts;
  return (
    <>
      <div className="cells-totals">
        <div className="cells-total"><span>วางขายแล้ว</span><strong>{s.listed ?? 0}</strong></div>
        <div className="cells-total"><span>ตั้งราคาแล้ว ยังไม่วางขาย</span><strong>{s.priced ?? 0}</strong></div>
        <div className="cells-total"><span>ร่าง</span><strong>{s.draft ?? 0}</strong></div>
        <div className="cells-total"><span>พักไว้</span><strong>{s.paused ?? 0}</strong></div>
      </div>
      <section className="cells-section">
        <h2>ข้อเสนอขาย</h2>
        {data.rows.length ? (
          <ul className="cells-list">
            {data.rows.map(({ offer: o, prices, listings }) => (
              <li className="cells-row" key={o.id}>
                <div className="cells-row-main"><b>{o.title}</b>
                  <span className="cells-meta">
                    <span>{KIND[o.kind] ?? o.kind}</span>{o.stream && <span>{o.stream}</span>}
                    {o.delivery_days != null && <span>ส่งมอบ {o.delivery_days} วัน</span>}
                    {prices.length ? prices.map((p) => <span key={p.id}>{price(p)}</span>) : <span>ยังไม่มีราคา</span>}
                    {listings.map((l) => <span key={l.id}>{l.url ? <a href={String(l.url)} target="_blank" rel="noreferrer noopener">{l.channel}</a> : l.channel} ({l.status})</span>)}
                  </span>
                  {o.summary && <span className="cells-meta"><span>{String(o.summary).slice(0, 200)}</span></span>}
                </div>
                <span className={`cells-pill st-${PILL[o.status] ?? 'todo'}`}>{STATUS[o.status] ?? o.status}</span>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ยังไม่มีข้อเสนอขาย</p>}
      </section>
    </>
  );
}
