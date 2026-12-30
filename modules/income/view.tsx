import Link from 'next/link';

import { type CatalogStatus, type IncomeView, REVIEW_HOURS } from '@/lib/income';

const STATUS_LABEL: Record<CatalogStatus, string> = { active: 'ทำอยู่', planned: 'วางแผน', unseen: 'ยังไม่ได้ดู' };
const STATUS_PILL: Record<CatalogStatus, string> = { active: 'st-active', planned: 'st-todo', unseen: 'st-done' };
export const FILTERS: Array<CatalogStatus | 'all'> = ['all', 'active', 'planned', 'unseen'];

const number = (value: number) => value.toLocaleString('th-TH', { maximumFractionDigits: 1 });
/** Money keeps every decimal that was written: 0.04 USD must not show as 0 USD. */
const money = (value: number) => value.toLocaleString('th-TH', { maximumFractionDigits: Math.min((String(value).split('.')[1] ?? '').length, 20) });

export default function IncomeViewComponent({ data, filter }: { data: IncomeView; filter: CatalogStatus | 'all' }) {
  const earning = data.lanes.filter((lane) => lane.earning);
  const review = data.lanes.filter((lane) => lane.needsReview);
  const noHours = data.lanes.filter((lane) => lane.hours === null && !lane.earning);
  const toOpen = data.accounts.filter((account) => account.state === 'to_open');
  const unsure = data.accounts.filter((account) => account.state === 'unsure');
  const groups = data.groups
    .map((group) => ({ ...group, items: filter === 'all' ? group.items : group.items.filter((item) => item.status === filter) }))
    .filter((group) => group.items.length);
  return (
    <>
      <div className="cells-totals">
        <div className="cells-total"><span>สายที่ลงมือแล้ว</span><strong>{data.lanes.length}</strong></div>
        <div className="cells-total"><span>สายที่ได้เงินแล้ว</span><strong>{earning.length}</strong></div>
        <div className="cells-total"><span>ประเภทที่ทำอยู่ / วางแผน</span><strong>{data.counts.active} / {data.counts.planned}</strong></div>
        <div className="cells-total"><span>ประเภทที่ยังไม่ได้ดู</span><strong>{data.counts.unseen} จาก {data.counts.total}</strong></div>
      </div>

      <section className="cells-section">
        <h2>ต้องตัดสินใจ<small>ทำเกิน {REVIEW_HOURS} ชั่วโมงแล้วยังไม่ได้เงิน</small></h2>
        {review.length ? (
          <ul className="cells-list">
            {review.map((lane) => (
              <li className="cells-row" key={lane.name}>
                <div className="cells-row-main"><b>{lane.name}</b>
                  <span className="cells-meta"><span>{lane.hours} ชั่วโมง</span><span>ยกขึ้นคุยในรอบวางแผนสัปดาห์นี้ว่าจะทำต่อหรือพัก</span></span>
                </div>
                <span className="cells-pill st-blocked">ทบทวน</span>
              </li>
            ))}
          </ul>
        ) : <p className="cells-empty">ยังไม่มีสายที่ต้องทบทวน</p>}
        {noHours.length > 0 && (
          <p className="cells-empty">ยังไม่ได้บันทึกชั่วโมงของ {noHours.length} สายที่ยังไม่ได้เงิน ({noHours.map((lane) => lane.name).join(', ')}) จึงยังเตือนไม่ได้</p>
        )}
      </section>

      <section className="cells-section">
        <h2>ทุกสายที่ลงมือแล้ว<small>เงินนับเมื่อเข้าบัญชีแล้วเท่านั้น</small></h2>
        <div className="cells-table-wrap">
          <table className="cells-table">
            <thead>
              <tr><th scope="col">สาย</th><th scope="col">สถานะ</th><th scope="col">เงินเข้าจริง</th><th scope="col">ชั่วโมง</th><th scope="col">ต่อชั่วโมง</th></tr>
            </thead>
            <tbody>
              {data.lanes.map((lane) => (
                <tr key={lane.name}>
                  <td><b>{lane.name}</b><br /><small>{lane.codes.join(', ')}</small></td>
                  <td>{lane.status}</td>
                  <td>{lane.paid !== null ? `${money(lane.paid)} ${lane.currency}` : (lane.paidText || '—')}
                    {lane.paid !== null && lane.paidText.includes('(') && <><br /><small>{lane.paidText.slice(lane.paidText.indexOf('('))}</small></>}</td>
                  <td>{lane.hours !== null ? number(lane.hours) : '—'}</td>
                  <td>{lane.perHour !== null ? `${lane.perHour.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ${lane.currency}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="cells-section">
        <h2>บัญชีที่ใช้หาเงิน<small>
          {data.accounts.length
            ? `พร้อมใช้ ${data.accountCounts.ready} · สมัครแล้ว ${data.accountCounts.signed_up} · ยังไม่แน่ใจ ${data.accountCounts.unsure} · ต้องเปิด ${data.accountCounts.to_open}${data.accountCounts.other ? ` · อื่น ๆ ${data.accountCounts.other}` : ''}`
            : 'อ่านรายการบัญชีไม่ได้ในตอนนี้'}
        </small></h2>
        {toOpen.length > 0 && (
          <ul className="cells-list">
            {toOpen.map((account) => (
              <li className="cells-row" key={account.id}>
                <div className="cells-row-main"><b>{account.platform}</b>
                  <span className="cells-meta">
                    <span>{account.kind}</span>{account.codes && <span>INC {account.codes}</span>}
                    {account.cost && account.cost !== '-' && <span>ค่าใช้จ่าย: {account.cost}</span>}
                    {account.payout && account.payout !== '-' && <span>รับเงิน: {account.payout}</span>}
                  </span>
                </div>
                <span className="cells-pill st-in_progress">{account.status}</span>
              </li>
            ))}
          </ul>
        )}
        {unsure.length > 0 && (
          <details className="cells-group">
            <summary><b>ยังไม่แน่ใจว่าใช้งานได้</b> <small>({unsure.length}, เห็นแค่เมลสมัครหรือยังไม่ได้ตรวจ)</small></summary>
            <ul className="cells-list">
              {unsure.map((account) => (
                <li className="cells-row" key={account.id}>
                  <div className="cells-row-main"><b>{account.platform}</b>
                    <span className="cells-meta"><span>{account.kind}</span><span>{account.status.replace(/`/g, '')}</span></span>
                  </div>
                  <span className="cells-pill st-todo">ตรวจ</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="cells-section">
        <h2>ประเภทการหารายได้ทั้งหมด<small>{data.counts.total} ประเภท ใน {data.groups.length} กลุ่ม</small></h2>
        <nav className="cells-meta cells-filter" aria-label="กรองตามสถานะ">
          {FILTERS.map((value) => (
            <Link key={value} href={value === 'all' ? '/income' : `/income?status=${value}`} aria-current={filter === value ? 'page' : undefined}
              className={`cells-pill ${filter === value ? 'st-active' : ''}`}>
              {value === 'all' ? `ทั้งหมด ${data.counts.total}` : `${STATUS_LABEL[value]} ${data.counts[value]}`}
            </Link>
          ))}
        </nav>
        {groups.length ? groups.map((group) => (
          <details className="cells-group" key={group.title} open={filter !== 'all' || group.items.some((item) => item.status !== 'unseen')}>
            <summary><b>{group.title}</b> <small>({group.items.length})</small></summary>
            <ul className="cells-list">
              {group.items.map((item) => (
                <li className="cells-row" key={item.id}>
                  <div className="cells-row-main"><b>{item.id} {item.name}</b>
                    {item.lane && <span className="cells-meta"><span>{item.lane}</span></span>}
                  </div>
                  <span className={`cells-pill ${STATUS_PILL[item.status]}`}>{STATUS_LABEL[item.status]}</span>
                </li>
              ))}
            </ul>
          </details>
        )) : <p className="cells-empty">ไม่มีประเภทในสถานะนี้</p>}
      </section>
    </>
  );
}
