import Link from 'next/link';

import { STALL_DAYS, type GoalFlag, type GoalsPart, type LifeGoal, type LifeOverview, type Workload } from '@/lib/cells/life-overview';
import type { HabitsView } from '@/lib/cells/loaders';
import type { TimeView } from '@/lib/cells/life';
import type { OperatingView } from '@/lib/cells/work';
import { AREAS } from '@/lib/life/areas';
import { Gate, Progress } from '@/modules/cells/ui';

const FLAG: Record<GoalFlag, string> = {
  overdue: 'เลยกำหนด', due_soon: 'ใกล้ครบกำหนด', stalled: `นิ่งเกิน ${STALL_DAYS} วัน`, no_next_step: 'ไม่มีขั้นถัดไป',
};
/** Kinds of life the evening check-in records time for. */
const KIND: Record<string, string> = { work: 'ทำงาน', learning: 'เรียนรู้', personal: 'ส่วนตัว' };
const hours = (minutes: number) => `${(minutes / 60).toLocaleString('th-TH', { maximumFractionDigits: 1 })} ชม.`;

function reason(g: LifeGoal): string {
  if (g.flags.includes('overdue')) return `เลยกำหนด ${g.due} เลือกได้ว่าจะทำต่อ เลื่อน หรือปิด`;
  if (g.flags.includes('due_soon')) return `ครบกำหนด ${g.due}`;
  if (g.flags.includes('stalled')) return `ไม่มีขั้นไหนเสร็จเกิน ${STALL_DAYS} วัน`;
  if (g.flags.includes('no_next_step')) return 'ยังไม่มีขั้นถัดไป';
  return 'กำลังทำอยู่';
}

function Goal({ g, tasksKnown }: { g: LifeGoal; tasksKnown: boolean }) {
  const percent = g.total ? Math.floor((g.done / g.total) * 100) : null;
  return (
    <article className="cells-card">
      <header>
        <h3>{g.title}</h3>
        <span className="cells-meta">
          {g.flags.map((f) => <span key={f} className={f === 'due_soon' ? 'cells-pill' : 'cells-pill st-blocked'}>{FLAG[f]}</span>)}
          {g.when === 'later' && <span className="cells-pill">เริ่ม {g.start}</span>}
          {g.due && <span>กำหนด {g.due}</span>}
          {g.lastDone && <span>ขั้นล่าสุดเสร็จ {g.lastDone}</span>}
        </span>
      </header>
      {percent === null
        ? <p className="cells-empty">{tasksKnown ? 'ยังไม่มีขั้นงาน จึงวัดความคืบหน้าไม่ได้' : 'อ่านงานที่ผูกไว้ไม่ได้ จึงยังวัดความคืบหน้าไม่ได้'}</p>
        : (
          <>
            <div className="cells-progress-line"><Progress percent={percent} label={`ความคืบหน้า ${g.title}`} /><b>{percent}%</b></div>
            <p className="cells-meta">
              <span>เสร็จ {g.done} จาก {g.total} ขั้น</span>
              {g.blocked > 0 && <span>ติดอยู่ {g.blocked}</span>}
              {Math.abs(g.recorded - (g.done / g.total) * 100) >= 5 && <span>ตัวเลขที่บันทึกไว้ในระบบคือ {g.recorded}%</span>}
              {!tasksKnown && <span>ยังไม่รวมงานที่ผูกไว้ เพราะอ่านไม่ได้</span>}
            </p>
          </>
        )}
      {g.next && <p><b>ขั้นถัดไป:</b> {g.next.title}{g.next.number ? ` (งาน ${g.next.number})` : ''}{g.next.due ? ` · ${g.next.due}` : ''}</p>}
    </article>
  );
}

function Goals({ data, tasksKnown }: { data: GoalsPart; tasksKnown: boolean }) {
  const shown = data.goals.filter((g) => g.when !== 'someday');
  const now = data.goals.filter((g) => g.when === 'now');
  const lost = data.goals.filter((g) => !g.area);
  return (
    <>
      <div className="cells-totals">
        <div className="cells-total"><span>เป้าหมายที่เดินอยู่</span><strong>{now.length}</strong></div>
        <div className="cells-total"><span>ต้องดู</span><strong>{now.filter((g) => g.flags.length).length}</strong></div>
        <div className="cells-total"><span>ยังไม่ถึงเวลาเริ่ม</span><strong>{shown.length - now.length}</strong></div>
      </div>

      <section className="cells-section">
        <h2>ถ้าจะเลือกเน้น <small>ข้อเสนอ ไม่ใช่คำสั่ง</small></h2>
        {data.focus.length ? (
          <ol className="cells-list">
            {data.focus.map((g) => (
              <li className="cells-row" key={g.id}>
                <div className="cells-row-main"><b>{g.title}</b><span className="cells-meta"><span>{reason(g)}</span></span></div>
              </li>
            ))}
          </ol>
        ) : <p className="cells-empty">ไม่มีข้อเสนอตอนนี้</p>}
        <p className="cells-empty">เรื่องสุขภาพ ความสัมพันธ์ และเงินส่วนตัว แสดงแต่ข้อเท็จจริง ระบบไม่เสนออะไร</p>
      </section>

      {AREAS.map((area) => {
        const mine = shown.filter((g) => g.area === area.id);
        const someday = data.goals.filter((g) => g.when === 'someday' && g.area === area.id);
        return (
          <section className="cells-section" key={area.id}>
            <h2>{area.label} <small>{mine.length} เป้าหมาย</small></h2>
            {mine.map((g) => <Goal key={g.id} g={g} tasksKnown={tasksKnown} />)}
            {!mine.length && !someday.length && <p className="cells-empty">ยังไม่มีเป้าหมายในหมวดนี้</p>}
            {someday.length > 0 && (
              <p className="cells-empty">เก็บไว้ทำสักวัน ยังไม่กำหนดเวลา: {someday.map((g) => g.title).join(', ')}</p>
            )}
          </section>
        );
      })}
      {lost.length > 0 && (
        <section className="cells-section">
          <h2>ยังไม่จัดหมวด <small>{lost.length} เป้าหมาย</small></h2>
          {lost.map((g) => <Goal key={g.id} g={g} tasksKnown={tasksKnown} />)}
        </section>
      )}
      {data.generated > 0 && (
        <section className="cells-section">
          <h2>เป้าหมายที่ระบบสร้างให้ <small>{data.generated} เป้าหมาย</small></h2>
          <p className="cells-empty">สร้างตามบทบาท ไม่นับรวมข้างบนเพราะคุณยังไม่ได้เลือกเอง ดูได้ที่ <Link href="/goals">เป้าหมาย</Link></p>
        </section>
      )}
    </>
  );
}

function Load({ data }: { data: Workload }) {
  return (
    <dl className="cells-dl">
      <dt>งานเปิดของคุณ</dt><dd>{data.open} (กำลังทำ {data.doing}, ติดอยู่ {data.blocked})</dd>
      <dt>เลยกำหนด</dt><dd>{data.overdue}</dd>
      <dt>ถึงกำหนดใน 7 วัน</dt><dd>{data.week}</dd>
      <dt>ไม่มีกำหนด</dt><dd>{data.undated}</dd>
      <dt>งานที่ AI ทำให้</dt><dd>{data.ai} (ไม่นับเป็นภาระของคุณ)</dd>
    </dl>
  );
}

function Balance({ data }: { data: TimeView }) {
  if (!data.weekMinutes) return <p className="cells-empty">สัปดาห์นี้ยังไม่ได้ลงเวลา จึงบอกสมดุลไม่ได้ ตอบเช็กอินตอนเย็นใน Telegram แล้วตัวเลขจะขึ้นที่นี่</p>;
  return (
    <ul className="cells-list">
      {data.byDomain.map((d) => (
        <li className="cells-row" key={d.domain}>
          <span>{KIND[d.domain] ?? d.domain}</span>
          <span className="cells-progress-line"><Progress percent={(d.minutes / data.weekMinutes) * 100} label={`สัดส่วนเวลา ${KIND[d.domain] ?? d.domain}`} /><b>{hours(d.minutes)}</b></span>
        </li>
      ))}
    </ul>
  );
}

function Habits({ data }: { data: HabitsView }) {
  if (!data.rows.length) return <p className="cells-empty">ยังไม่ได้ตั้งนิสัยที่อยากทำ จึงยังวัดความสม่ำเสมอไม่ได้</p>;
  return (
    <ul className="cells-list">
      {data.rows.map(({ habit, week, logged }) => (
        <li className="cells-row" key={habit.id}><span>{habit.name}</span><b>{logged ? `สัปดาห์นี้บันทึกว่าทำ ${week.filter((d) => d.completed).length} วัน` : 'สัปดาห์นี้ยังไม่มีบันทึก'}</b></li>
      ))}
    </ul>
  );
}

function Cycle({ data }: { data: OperatingView }) {
  return (
    <>
      <p>{data.current ? `รอบวางแผนที่เปิดอยู่: ${data.current.name}` : 'ยังไม่มีรอบวางแผนที่กำลังเดิน คุณเป็นคนเริ่มรอบเอง'}</p>
      <p className="cells-empty">{data.lastReview ? `ทบทวนรอบล่าสุด: ${data.lastReview.cycle.name}` : 'ยังไม่เคยปิดรอบพร้อมบททบทวน'}</p>
    </>
  );
}

export default function LifeOverviewView({ data }: { data: LifeOverview }) {
  return (
    <>
      <Gate result={data.goals}>{(goals) => <Goals data={goals} tasksKnown={data.tasksKnown} />}</Gate>
      <section className="cells-section"><h2>ภาระงาน</h2><Gate result={data.workload}>{(w) => <Load data={w} />}</Gate></section>
      <section className="cells-section"><h2>สมดุลเวลาสัปดาห์นี้</h2><Gate result={data.time}>{(t) => <Balance data={t} />}</Gate></section>
      <section className="cells-section"><h2>นิสัย</h2><Gate result={data.habits}>{(h) => <Habits data={h} />}</Gate></section>
      <section className="cells-section">
        <h2>การทบทวน</h2>
        <Gate result={data.operating}>{(o) => <Cycle data={o} />}</Gate>
        <p className="cells-empty">ใบทบทวนสัปดาห์ เดือน และไตรมาส ถูกเขียนให้เองเมื่อจบช่วง อยู่ในคลังความรู้ที่ reviews/life/ มีช่องให้คุณเติมคำตอบ</p>
      </section>
    </>
  );
}
