import type { LearningView } from '@/lib/cells/life';

const STATUS: Record<string, string> = { assigned: 'ได้รับแล้ว', in_progress: 'กำลังทำ', completed: 'เสร็จ', skipped: 'ข้าม' };
const PILL: Record<string, string> = { assigned: 'todo', in_progress: 'in_progress', completed: 'done', skipped: 'cancelled' };
const TYPE: Record<string, string> = { coding: 'เขียนโค้ด', quiz: 'ควิซ', study: 'อ่าน/เรียน', project: 'โปรเจกต์', competition: 'แข่งขัน' };
const day = (v: unknown) => (v ? String(v).slice(0, 10) : '');

function Row({ item }: { item: LearningView['recent'][number] }) {
  const { assignment: a, challenge: c } = item;
  return (
    <li className="cells-row">
      <div className="cells-row-main">
        <b>{c?.url ? <a href={String(c.url)} target="_blank" rel="noreferrer noopener">{c.title}</a> : (c?.title ?? `โจทย์ #${a.challenge_id}`)}</b>
        <span className="cells-meta">
          <span>{day(a.assignment_date)}</span>
          {c?.challenge_type && <span>{TYPE[c.challenge_type] ?? c.challenge_type}</span>}
          {c?.track && <span>{c.track}</span>}
          {Number(a.time_spent_minutes) > 0 && <span>{Number(a.time_spent_minutes)} นาที</span>}
          {a.score_percent != null && <span>คะแนน {Number(a.score_percent)}%</span>}
        </span>
      </div>
      <span className={`cells-pill st-${PILL[a.status] ?? 'todo'}`}>{STATUS[a.status] ?? a.status}</span>
    </li>
  );
}

export default function LearningViewComponent({ data }: { data: LearningView }) {
  const c = data.counts30;
  const total = Object.values(c).reduce((s, v) => s + v, 0);
  return (
    <>
      <div className="cells-totals">
        <div className="cells-total"><span>โจทย์วันนี้</span><strong>{data.todays.length}</strong></div>
        <div className="cells-total"><span>ทำเสร็จ 30 วัน</span><strong>{c.completed ?? 0} / {total}</strong></div>
        <div className="cells-total"><span>ข้ามไป 30 วัน</span><strong>{c.skipped ?? 0}</strong></div>
        <div className="cells-total"><span>เวลาที่ใช้ 30 วัน</span><strong>{Math.round(data.minutes30 / 60 * 10) / 10} ชม.</strong></div>
        <div className="cells-total"><span>โจทย์ในคลัง</span><strong>{data.activeChallenges}</strong></div>
      </div>
      <section className="cells-section">
        <h2>วันนี้</h2>
        {data.todays.length ? <ul className="cells-list">{data.todays.map((i) => <Row key={i.assignment.id} item={i} />)}</ul>
          : <p className="cells-empty">วันนี้ยังไม่มีโจทย์</p>}
      </section>
      <section className="cells-section">
        <h2>ก่อนหน้านี้<small>15 รายการ</small></h2>
        {data.recent.length ? <ul className="cells-list">{data.recent.map((i) => <Row key={i.assignment.id} item={i} />)}</ul>
          : <p className="cells-empty">ยังไม่มีประวัติ</p>}
      </section>
    </>
  );
}
