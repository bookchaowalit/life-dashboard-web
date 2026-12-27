import Link from 'next/link';

import { LinkPending } from '@/components/link-pending';

import type { CellRecord } from '@/lib/cells/cell-client';
import type { DecisionDetail } from '@/lib/cells/loaders';
import { isWaiting, readComparison, type Comparison } from '@/lib/owner-questions';
import Chooser from './chooser';
import './decisions.css';

const OUTCOME: Record<string, string> = {
  queued: 'รอส่งกลับไปที่งาน', executed: 'ส่งกลับไปที่งานแล้ว', failed: 'งานเปลี่ยนไปก่อน คำตอบนี้จึงไม่ถูกใช้',
};
const REPLIED: Record<string, string> = { queued: 'รอส่งให้ AI ที่ถาม', executed: 'ส่งคำตอบให้ AI ที่ถามแล้ว', failed: 'ส่งคำตอบไม่สำเร็จ' };
const outcome = (d: CellRecord): string | undefined => (taskNumber(d) ? OUTCOME : REPLIED)[d.action_status];
const taskNumber = (d: CellRecord) => /^task:(\d+)$/.exec(String(d.source_ref ?? ''))?.[1];
const from = (d: CellRecord, c: Comparison) => [c.askedBy, taskNumber(d) && `งาน #${taskNumber(d)}`].filter(Boolean).join(' · ');

/** What waits for the owner, oldest first, and the last answers with what became of them. */
export function QuestionQueue({ items }: { items: CellRecord[] }) {
  const waiting = waitingInOrder(items);
  const answered = items.filter((d) => d.approval_status === 'approved')
    .sort((a, b) => String(b.decided_at ?? '').localeCompare(String(a.decided_at ?? ''))).slice(0, 5);
  return (
    <>
      <section className="cells-section" aria-label="รอคุณเลือก">
        <h2>รอคุณเลือก <small>{waiting.length}</small></h2>
        {waiting.length ? (
          <ul className="question-list">
            {waiting.map((d) => {
              const c = readComparison(d) as Comparison;
              const best = c.options.find((o) => o.id === c.recommended);
              return (
                <li key={d.id}>
                  <Link href={`/decisions/${d.id}`}>
                    <strong>{c.question}</strong>
                    <span>{best ? `AI แนะนำ: ${best.title}` : `${c.options.length} ทางเลือก`}</span>
                    <small>{from(d, c)}</small>
                    <LinkPending />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : <p className="cells-empty">ไม่มีเรื่องรอคุณเลือก</p>}
      </section>
      {answered.length > 0 && (
        <section className="cells-section" aria-label="ตอบไปล่าสุด">
          <h2>ตอบไปล่าสุด</h2>
          <ul className="cells-list compact">
            {answered.map((d) => <li key={d.id}><Link href={`/decisions/${d.id}`}>{d.title}<LinkPending /></Link> · {outcome(d) ?? d.action_status}</li>)}
          </ul>
        </section>
      )}
    </>
  );
}

export const waitingInOrder = (items: CellRecord[]) => items.filter(isWaiting).sort((a, b) => a.id - b.id);

/** One question: why it is asked, the options side by side, and where the facts come from. */
export function QuestionView({ data, next }: { data: DecisionDetail; next: string }) {
  const d = data.decision;
  const c = readComparison(d);
  if (!c) return null;
  const answer = [...data.events].reverse().find((e) => e.event_type === 'approved' || e.event_type === 'rejected');
  const chosen = c.options.find((o) => o.id === answer?.metadata?.choice);
  return (
    <>
      <p><Link href="/decisions">← กลับรายการ<LinkPending /></Link></p>
      <p className="question-why">{c.why}</p>
      <p className="cells-meta">
        <span>{from(d, c)}</span>
        {c.link && <a href={c.link} target="_blank" rel="noreferrer">ดูต้นเรื่อง</a>}
        {!c.researched && <span className="cells-danger">ยังไม่ได้ค้นข้อมูลเพิ่ม</span>}
      </p>
      {c.scope && (
        <details className="question-scope" open={!c.researched}>
          <summary>รายละเอียดต้นเรื่อง</summary>
          <p>{c.scope}</p>
        </details>
      )}
      {c.recommended && c.recommendReason && <p className="question-best"><b>AI แนะนำ: {c.options.find((o) => o.id === c.recommended)?.title}</b> {c.recommendReason}</p>}
      {isWaiting(d)
        ? <Chooser key={`${d.id}:${d.version}`} id={d.id} version={d.version ?? 0} comparison={c} next={next} onTask={Boolean(taskNumber(d))} />
        : (
          <div className="cells-card">
            <h2>{chosen && d.approval_status === 'approved' ? `คุณเลือก: ${chosen.title}` : 'เรื่องนี้ไม่ต้องเลือกแล้ว'}</h2>
            <p className="cells-empty">{d.approval_status === 'rejected' ? 'AI กำลังหาทางเลือกใหม่' : outcome(d) ?? 'งานเปลี่ยนไปหรือถูกตอบจากที่อื่นแล้ว'}{answer?.reason ? ` · หมายเหตุ: ${answer.reason}` : ''}</p>
          </div>
        )}
      {c.sources.length > 0 && (
        <section className="cells-section question-sources" aria-label="แหล่งข้อมูล">
          <h2>แหล่งข้อมูล</h2>
          <ul>{c.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>)}</ul>
        </section>
      )}
    </>
  );
}
