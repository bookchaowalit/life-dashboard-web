import Link from 'next/link';
import type { Saved } from '@/lib/cells/learning';
import type { Area, Certificate, CertificateGroup, Lesson, LessonInfo, NextStep, Overview, Status } from '@/lib/expertise';
import { byDomain, examFee, lessonHref, lessonOfStep } from '@/lib/expertise';
import { Gate } from '@/modules/cells/ui';
import { Inline, Markdown } from './markdown';
import './expertise.css';

const DOMAINS: Record<string, string> = {
  technology: 'เทคโนโลยี', business: 'ธุรกิจ', finance: 'การเงิน', economics: 'เศรษฐศาสตร์', mathematics: 'คณิตศาสตร์',
  science: 'วิทยาศาสตร์', engineering: 'วิศวกรรม', art: 'ศิลปะ', design: 'การออกแบบ', industry: 'อุตสาหกรรม',
};
const EXAM_STATUS: Record<string, string> = { current: 'เปิดสอบอยู่', changing: 'กำลังเปลี่ยนรุ่น', retired: 'เลิกแล้ว' };

const day = (value: string) => new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' }).format(new Date(value));

/** Last practice result of a lesson, always worded as practice. */
export function practiceText(saved: Saved | undefined): string | null {
  if (!saved?.total) return null;
  return `ฝึกล่าสุด ${saved.right ?? 0}/${saved.total} ข้อ${saved.savedAt ? ` · ${day(saved.savedAt)}` : ''}`;
}

function Step({ step, status, lessons }: { step: NextStep; status: Status; lessons: Map<string, LessonInfo> }) {
  const slug = lessonOfStep(step);
  const lesson = slug ? lessons.get(slug) : undefined;
  return (
    <li>
      <h3>{step.name_th}</h3>
      <p className="exp-muted">{`ตอนนี้ระดับ ${step.level} ${status.levels[step.level]} · ขั้นต่อไปคือระดับ ${step.step} ${status.levels[step.step]}`}</p>
      {lesson
        ? <p className="exp-do"><Link className="exp-button" href={lessonHref(lesson.slug)}>{`อ่าน “${lesson.title}”`}</Link><span>แล้วทำแบบทดสอบท้ายบท</span></p>
        : <p><Inline text={step.do_th} /></p>}
      {step.why.length > 0 && <p className="exp-muted">{`เพราะ: ${step.why.join(' · ')}`}</p>}
    </li>
  );
}

/** Five squares: filled up to the proven level, outlined up to the target. */
function Meter({ area }: { area: Area }) {
  return (
    <span className="exp-meter" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= area.proven ? 'is-proven' : n <= area.target ? 'is-target' : ''} />)}
    </span>
  );
}

function Domain({ name, areas, levels }: { name: string; areas: Area[]; levels: Record<string, string> }) {
  const proven = areas.filter((a) => a.proven > 0).length;
  return (
    <details>
      <summary>
        <strong>{name}</strong>
        <span className="exp-muted">{`พิสูจน์แล้ว ${proven} จาก ${areas.length} วิชา`}</span>
      </summary>
      <table className="exp-matrix">
        <thead><tr><th scope="col">วิชา</th><th scope="col">พิสูจน์แล้ว</th><th scope="col">เป้า</th><th scope="col">ผลงานส่งมอบ</th></tr></thead>
        <tbody>
          {areas.map((a) => (
            <tr key={a.area}>
              <th scope="row">{a.name_th}<small>{a.waiting > 0 ? `${a.why_th} · รอยืนยัน ${a.waiting} ชิ้น` : a.why_th}</small></th>
              <td data-label="พิสูจน์แล้ว"><span><Meter area={a} />{`${a.proven} ${levels[a.proven]}`}</span></td>
              <td data-label="เป้า">{`${a.target} ${levels[a.target]}`}</td>
              <td data-label="ผลงานส่งมอบ">{a.delivered_0_to_6 === '' ? '-' : `${a.delivered_0_to_6}/6`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function Matrix({ status }: { status: Status }) {
  return (
    <>
      <p className="exp-muted">{`คำนวณเมื่อ ${day(status.built_at)} “พิสูจน์แล้ว” มาจากหลักฐานที่ทำเองและยืนยันแล้วเท่านั้น ส่วน “ผลงานส่งมอบ” คือระดับของระบบที่สร้างเสร็จโดยมี AI ช่วย ใช้แทนกันไม่ได้`}</p>
      <ul className="exp-legend" aria-label="ความหมายของระดับ">
        {[0, 1, 2, 3, 4, 5].map((n) => <li key={n}>{`${n} ${status.levels[n]}`}</li>)}
      </ul>
      {byDomain(status.areas).map((d) => <Domain key={d.domain} name={DOMAINS[d.domain] ?? d.domain} areas={d.areas} levels={status.levels} />)}
    </>
  );
}

function LessonRow({ lesson, area, saved }: { lesson: LessonInfo; area?: string; saved?: Saved }) {
  const practice = practiceText(saved);
  return (
    <li>
      <Link href={lessonHref(lesson.slug)}>{lesson.title}</Link>
      <span className="exp-muted">{[area ?? '', lesson.time].filter(Boolean).join(' · ')}</span>
      {practice && <span className="exp-practice">{practice}</span>}
    </li>
  );
}

function CertificateRow({ certificate: c, known }: { certificate: Certificate; known: boolean }) {
  const fee = examFee(c.cost);
  const rows: Array<[string, string]> = [
    ['สิทธิ์สอบ', c.why], ['ต้องมีก่อน', c.needs], ['คุณสมบัติ', c.qualifies], ['ค่าใช้จ่าย', c.cost], ['อายุใบ', c.validity],
    ['สถานะข้อสอบ', [EXAM_STATUS[c.status] ?? c.status, c.change].filter(Boolean).join(' · ')], ['ยังไม่รู้', c.unknown],
  ];
  return (
    <details>
      <summary className="exp-certificate">
        <span className="exp-name"><strong>{c.name}</strong><small>{c.issuer}</small></span>
        <span className="exp-muted">{fee ? `ค่าสอบ ${fee}` : 'ดูค่าใช้จ่ายข้างใน'}</span>
        <span className={c.held ? 'exp-held' : 'exp-muted'}>{c.held ? 'ได้แล้ว' : known ? 'ยังไม่ได้' : 'ตรวจไม่ได้'}</span>
      </summary>
      <dl className="exp-detail">
        {rows.filter(([, value]) => value && value !== '- / -').map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </details>
  );
}

function Certificates({ groups, known }: { groups: CertificateGroup[]; known: boolean }) {
  return (
    <>
      {!known && <p className="exp-error" role="alert">ข้อมูลใบรับรองสองแหล่งไม่ตรงกันหรืออ่านไม่ได้ จึงยังบอกไม่ได้ว่าใบไหนได้แล้ว</p>}
      <p className="exp-muted">ราคาและเงื่อนไขเปลี่ยนได้ เปิดหน้าทางการตรวจซ้ำก่อนจ่ายเงินทุกครั้ง</p>
      {groups.map((g, i) => (
        <details key={g.name} className="exp-group" open={i === 0}>
          <summary><h3>{g.name}</h3><span className="exp-muted">{`${g.certificates.length} ใบ`}</span></summary>
          <div>{g.certificates.map((c) => <CertificateRow key={c.name} certificate={c} known={known} />)}</div>
        </details>
      ))}
    </>
  );
}

export function Expertise({ overview, practice }: { overview: Overview; practice: Map<string, Saved> }) {
  const { status, lessons, certificates } = overview;
  const bySlug = new Map((lessons.ok ? lessons.data : []).map((l) => [l.slug, l]));
  const areaName = new Map((status.ok ? status.data.areas : []).map((a) => [a.area, a.name_th]));
  return (
    <div className="m-exp">
      <nav className="exp-jump" aria-label="ไปที่ส่วนของหน้า">
        <a href="#next">ทำต่อ</a><a href="#matrix">ความสามารถ</a><a href="#lessons">บทเรียน</a><a href="#certificates">ใบรับรอง</a>
      </nav>
      <section className="cells-section" id="next">
        <h2>สิ่งที่ควรทำต่อ</h2>
        <Gate result={status}>{(s) => (s.next.length
          ? <ol className="exp-next">{s.next.map((n) => <Step key={n.area} step={n} status={s} lessons={bySlug} />)}</ol>
          : <p className="cells-empty">ยังไม่มีขั้นต่อไป</p>)}
        </Gate>
      </section>
      <section className="cells-section" id="matrix">
        <h2>ตารางความสามารถ</h2>
        <Gate result={status}>{(s) => <Matrix status={s} />}</Gate>
      </section>
      <section className="cells-section" id="lessons">
        <h2>บทเรียน {lessons.ok && <small>{`${lessons.data.length} บท`}</small>}</h2>
        <Gate result={lessons}>{(list) => (list.length
          ? <ul className="exp-lessons">{list.map((l) => <LessonRow key={l.slug} lesson={l} area={areaName.get(l.area)} saved={practice.get(l.slug)} />)}</ul>
          : <p className="cells-empty">ยังไม่มีบทเรียน</p>)}
        </Gate>
      </section>
      <section className="cells-section" id="certificates">
        <h2>ใบรับรอง</h2>
        <Gate result={certificates}>{(groups) => <Certificates groups={groups} known={status.ok && status.data.counts.certifications_held === groups.flatMap((g) => g.certificates).filter((c) => c.held).length} />}</Gate>
      </section>
    </div>
  );
}

export function LessonView({ lesson, saved }: { lesson: Lesson; saved?: Saved }) {
  const practice = practiceText(saved);
  return (
    <div className="m-exp">
      <article className="exp-lesson"><Markdown source={lesson.body} /></article>
      <section className="exp-end" aria-labelledby="exp-end-title">
        <h2 id="exp-end-title">พร้อมแล้วทำแบบทดสอบ</h2>
        <p>ปิดบทเรียนและไม่ใช้ AI ช่วย ผ่านเมื่อถูก 80% ขึ้นไป</p>
        {practice && <p className="exp-practice">{practice}</p>}
        <Link className="exp-button" href={`${lessonHref(lesson.slug)}/quiz`}>เริ่มแบบทดสอบ</Link>
      </section>
    </div>
  );
}
