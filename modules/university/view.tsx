import Link from 'next/link';
import type { Loaded } from '@/lib/cells/core';
import { type Lesson, lessonHref } from '@/lib/expertise';
import {
  type Catalog, count, type Count, type Course, courseHref, coursesOf, type Faculty, HOME, missing, type Paper, RESEARCH, stateOf, type States, type Study, type Subject, subjectsOf, type Suggestion, suggestions,
} from '@/lib/university';
import { Gate } from '@/modules/cells/ui';
import { Markdown } from '@/modules/expertise/markdown';
import { practiceText } from '@/modules/expertise/view';
import { labHref, type LabInfo, LABS } from './labs/catalog';
import type { Progress } from './progress';
import { StateForm } from './state-form';
import '@/modules/expertise/expertise.css';
import './university.css';

const STAGES = ['', 'ขั้น 1 พื้นฐาน', 'ขั้น 2 แกนกลาง', 'ขั้น 3 เชิงลึก'];
const KINDS: Record<string, string> = {
  theory: 'ทฤษฎี', experiment: 'การทดลอง', empirical: 'วิเคราะห์ข้อมูล', observation: 'การสังเกต', review: 'ทบทวนงานวิจัย', 'meta-analysis': 'วิเคราะห์อภิมาน', replication: 'ทำซ้ำงานเดิม',
};
const STUDY: Record<string, string> = { planned: 'วางแผนแล้ว ยังไม่เริ่ม', running: 'กำลังเก็บข้อมูล', reported: 'รายงานผลแล้ว', stopped: 'หยุดแล้ว' };

function status(course: Course, states: States): { text: string; kind: string } {
  const state = stateOf(states, course.id);
  if (state === 'finished') return { text: 'จบแล้ว', kind: 'is-finished' };
  if (state === 'studying') return { text: 'กำลังเรียน', kind: 'is-studying' };
  const left = missing(course, states).length;
  return left ? { text: `ควรเรียนก่อนอีก ${left} วิชา`, kind: 'is-waiting' } : { text: 'พร้อมเรียน', kind: 'is-ready' };
}

function Bar({ value }: { value: Count }) {
  const share = value.target ? (100 * value.finished) / value.target : 0;
  return <span className="uni-bar" aria-hidden="true"><i style={{ width: `${share}%` }} /></span>;
}

function Next({ list }: { list: Suggestion[] }) {
  if (!list.length) return <p className="cells-empty">เรียนครบทุกวิชาของภาคนี้แล้ว เลือกวิชาต่อไปจากผังข้างล่าง</p>;
  return (
    <ol className="exp-next">{list.map(({ course, why }) => (
      <li key={course.id}>
        <h3>{course.title}</h3>
        <p className="exp-muted">{`${course.subject.name} · ${STAGES[course.stage]} · ราว ${course.hours} ชม. · ${why}`}</p>
        <p className="exp-do"><Link className="exp-button" href={courseHref(course.id)}>{course.lesson ? 'เปิดบทเรียน' : 'ดูแผนของวิชา'}</Link></p>
      </li>
    ))}</ol>
  );
}

function CourseRow({ course, states }: { course: Course; states: States }) {
  const now = status(course, states);
  return (
    <li className={`uni-course ${now.kind}`}>
      <Link href={courseHref(course.id)}>{course.title}</Link>
      <span className="uni-status">{now.text}</span>
      <small>{[STAGES[course.stage], course.extra ? 'เสริม' : '', course.lesson ? 'มีบทเรียนเต็ม' : ''].filter(Boolean).join(' · ')}</small>
    </li>
  );
}

function SubjectTree({ subject, states }: { subject: Subject; states: States }) {
  const n = count(subject.courses, states);
  return (
    <details>
      <summary><span className="exp-name"><strong>{subject.name}</strong><small>{`เป้า ${subject.target}/5`}</small></span><span className="exp-muted">{`จบ ${n.finished} จาก ${n.target}`}</span></summary>
      <div className="uni-subject">
        <p>{subject.can}</p>
        <ol className="uni-courses">{subject.courses.map((c) => <CourseRow key={c.id} course={c} states={states} />)}</ol>
        <p className="exp-muted">{`โปรเจกต์ของวิชา: ${subject.project}`}</p>
        <p className="exp-muted">{`เชื่อมกับ: ${subject.links.join(', ')}`}</p>
      </div>
    </details>
  );
}

function FacultyTree({ faculty, states }: { faculty: Faculty; states: States }) {
  const n = count(faculty.subjects.flatMap((s) => s.courses), states);
  return (
    <details className="exp-group">
      <summary><h3>{faculty.name_th}</h3><span className="exp-muted">{`${faculty.subjects.length} วิชา · จบ ${n.finished} จาก ${n.target}`}</span></summary>
      <div>{faculty.note_th && <p className="exp-muted uni-note">{faculty.note_th}</p>}{faculty.subjects.map((s) => <SubjectTree key={s.id} subject={s} states={states} />)}</div>
    </details>
  );
}

function Fields({ catalog, states }: { catalog: Catalog; states: States }) {
  const subjects = subjectsOf(catalog);
  return (
    <ul className="uni-fields">{catalog.fields.map((f) => {
      const courses = subjects.filter((s) => s.field === f.id).flatMap((s) => s.courses);
      const n = count(courses, states);
      const lab = LABS.find((l) => l.id === f.lab);
      return (
        <li key={f.id}>
          <strong>{f.name_th}</strong>
          <span className="exp-muted">{`จบ ${n.finished} จาก ${n.target} วิชา · มีบทเรียนเต็ม ${courses.filter((c) => c.lesson).length}`}</span>
          <Bar value={n} />
          {lab && <Link href={labHref(lab.id)}>{`ห้องทดลอง: ${lab.title}`}</Link>}
        </li>
      );
    })}</ul>
  );
}

export function University({ catalog, progress, today }: { catalog: Loaded<Catalog>; progress: Progress; today: string }) {
  return (
    <div className="m-exp m-uni">
      <Gate result={catalog}>{(c) => {
        const { states } = progress;
        const total = count(subjectsOf(c).flatMap((s) => s.courses), states);
        return (
          <>
            <nav className="exp-jump" aria-label="ไปที่ส่วนของหน้า"><a href="#next">เรียนต่อ</a><a href="#fields">13 ศาสตร์</a><a href="#tree">ผังวิชา</a><Link href={RESEARCH}>งานวิจัย</Link></nav>
            {!progress.ok && <p className="exp-error" role="alert">อ่านความคืบหน้าไม่ได้ตอนนี้ หน้านี้จึงแสดงเหมือนยังไม่เริ่มเรียน</p>}
            <section className="cells-section" id="next"><h2>เรียนต่อ</h2><Next list={suggestions(c, states, today)} /></section>
            <section className="cells-section" id="fields">
              <h2>13 ศาสตร์ <small>{`จบ ${total.finished} จาก ${total.target} วิชาในเป้า`}</small></h2>
              <p className="exp-muted">“จบ” คือบันทึกการเรียนของตัวเอง ไม่ใช่หลักฐานความสามารถ ระดับที่พิสูจน์แล้วอยู่ที่หน้า <Link href="/learn/expertise">ความเชี่ยวชาญ</Link></p>
              <Fields catalog={c} states={states} />
            </section>
            <section className="cells-section" id="tree"><h2>ผังวิชา</h2>{c.faculties.map((f) => <FacultyTree key={f.id} faculty={f} states={states} />)}</section>
          </>
        );
      }}</Gate>
    </div>
  );
}

function CourseLinks({ ids, all, states, none }: { ids: string[]; all: ReturnType<typeof coursesOf>; states: States; none: string }) {
  if (!ids.length) return <p className="exp-muted">{none}</p>;
  return <ul className="uni-links">{ids.map((id) => { const c = all.get(id); return c && <li key={id}><Link href={courseHref(id)}>{c.title}</Link><small>{`${c.subject.name} · ${status(c, states).text}`}</small></li>; })}</ul>;
}

function PaperItem({ paper }: { paper: Paper }) {
  return (
    <li>
      <a href={`https://doi.org/${paper.doi}`} target="_blank" rel="noopener noreferrer">{paper.title}</a>
      <small>{`${paper.year} · ${KINDS[paper.kind] ?? paper.kind}${paper.checked_on ? ' · ตรวจ DOI แล้ว' : ' · ยังไม่ได้ตรวจ DOI'}`}</small>
      <p>{paper.found_th}</p>
      <p className="exp-muted">{`ข้อจำกัด: ${paper.limits_th}`}</p>
    </li>
  );
}

const plainList = (items: string[]) => <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>;

export function CourseView({ catalog, id, lesson, progress }: { catalog: Catalog; id: string; lesson: Loaded<Lesson> | null; progress: Progress }) {
  const all = coursesOf(catalog);
  const course = all.get(id);
  if (!course) return null;
  const { states } = progress;
  const papers = catalog.papers.filter((p) => course.papers.includes(p.id));
  const lab = LABS.find((l) => l.course === id);
  const practice = practiceText(progress.practice.get(id));
  const elsewhere = course.lesson?.startsWith('expertise:') ? course.lesson.slice(10) : null;
  return (
    <div className="m-exp m-uni">
      <p className="exp-muted">{`${STAGES[course.stage]}${course.extra ? ' (เสริม)' : ''} · ราว ${course.hours} ชม.`}</p>
      {progress.ok ? <StateForm key={stateOf(states, id)} course={id} state={stateOf(states, id)} ready={!missing(course, states).length} /> : <p className="exp-error" role="alert">อ่านและบันทึกความคืบหน้าไม่ได้ตอนนี้</p>}
      <div className="uni-plan">
        <section><h2>ทำอะไรได้เมื่อจบ</h2>{plainList(course.can)}</section>
        <section><h2>หัวข้อ</h2>{plainList(course.topics)}</section>
        <section><h2>ลงมือทำ</h2><p>{course.do}</p></section>
        <section><h2>พิสูจน์ว่าจบ</h2><p>{course.prove}</p></section>
        <section><h2>ควรเรียนก่อน</h2><CourseLinks ids={course.needs} all={all} states={states} none="เริ่มได้เลย ไม่ต้องเรียนวิชาไหนก่อน" /></section>
        <section><h2>เปิดทางไป</h2><CourseLinks ids={course.opens} all={all} states={states} none="ยังไม่มีวิชาที่ต้องใช้วิชานี้" /></section>
      </div>
      {lesson && (
        <Gate result={lesson}>{(l) => (
          <>
            <p className="uni-checked">{course.reviewed ? `บทเรียนนี้เขียนโดย AI และให้ AI อีกค่ายอ่านหาข้อผิดแล้วเมื่อ ${course.reviewed} ยังไม่มีผู้เชี่ยวชาญตรวจ` : 'บทเรียนนี้เขียนโดย AI ฉบับปัจจุบันยังไม่ผ่านการตรวจซ้ำ อ่านอย่างระวัง'}</p>
            <article className="exp-lesson"><Markdown source={l.body} /></article>
          </>
        )}</Gate>
      )}
      {elsewhere && <p><Link className="exp-button" href={lessonHref(elsewhere)}>เปิดบทเรียนเต็ม</Link></p>}
      {!course.lesson && <p className="uni-checked">ยังไม่มีบทเรียนเต็ม ระหว่างนี้เรียนจากแหล่งข้างล่างตามหัวข้อ ระบบเขียนบทเรียนเพิ่มทุกสัปดาห์ตามแผนภาคเรียน</p>}
      {lab && <section className="exp-end"><h2>{`ห้องทดลองจำลอง: ${lab.title}`}</h2><p>{lab.intro}</p><Link className="exp-button" href={labHref(lab.id)}>เข้าห้องทดลอง</Link></section>}
      {course.questions > 0 && (
        <section className="exp-end"><h2>แบบทดสอบ</h2><p>{`${course.questions} ข้อ ทำเองโดยไม่เปิดบทเรียนและไม่ใช้ AI ผ่านเมื่อถูก 80% ขึ้นไป`}</p>{practice && <p className="exp-practice">{practice}</p>}
          <Link className="exp-button" href={`${courseHref(id)}/quiz`}>เริ่มแบบทดสอบ</Link></section>
      )}
      <section className="cells-section"><h2>แหล่งเรียน</h2><ul className="uni-links">{course.subject.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a></li>)}</ul></section>
      {papers.length > 0 && <section className="cells-section"><h2>งานวิจัยที่เกี่ยวข้อง</h2><ul className="uni-papers">{papers.map((p) => <PaperItem key={p.id} paper={p} />)}</ul></section>}
      <p><Link href={HOME}>กลับไปผังวิชา</Link></p>
    </div>
  );
}

function StudyItem({ study, all }: { study: Study; all: ReturnType<typeof coursesOf> }) {
  return (
    <details>
      <summary><strong>{study.title_th}</strong><span className="exp-muted">{STUDY[study.status] ?? study.status}</span></summary>
      <dl className="exp-detail">
        <div><dt>ออกแบบ</dt><dd>{study.design_th}</dd></div><div><dt>วัดอะไร</dt><dd>{study.measure_th}</dd></div><div><dt>เกณฑ์ตัดสิน</dt><dd>{study.decide_th}</dd></div>
        <div><dt>ใช้วิชา</dt><dd>{study.courses.map((id) => all.get(id)?.title).join(', ')}</dd></div>
      </dl>
    </details>
  );
}

export function Research({ catalog }: { catalog: Loaded<Catalog> }) {
  return (
    <div className="m-exp m-uni">
      <Gate result={catalog}>{(c) => {
        const all = coursesOf(c);
        const groups = c.fields.map((f) => ({ field: f, papers: c.papers.filter((p) => all.get(p.courses[0])?.subject.field === f.id) })).filter((g) => g.papers.length);
        return (
          <>
            <section className="cells-section"><h2>งานวิจัยของตัวเอง <small>{`${c.studies.length} แผน`}</small></h2>
              {plainList(c.study_rules)}{c.studies.map((s) => <StudyItem key={s.id} study={s} all={all} />)}</section>
            <section className="cells-section"><h2>คลังงานวิจัย <small>{`${c.papers.length} ชิ้น`}</small></h2>
              <p className="exp-muted">สรุปและข้อจำกัดเขียนโดยเรา เปิดต้นฉบับก่อนนำไปอ้างอิง</p>
              {groups.map((g) => (
                <details key={g.field.id} className="exp-group"><summary><h3>{g.field.name_th}</h3><span className="exp-muted">{`${g.papers.length} ชิ้น`}</span></summary>
                  <div><ul className="uni-papers">{g.papers.map((p) => <PaperItem key={p.id} paper={p} />)}</ul></div></details>
              ))}</section>
            <p><Link href={HOME}>กลับไปผังวิชา</Link></p>
          </>
        );
      }}</Gate>
    </div>
  );
}

export function LabFrame({ lab, children }: { lab: LabInfo; children: React.ReactNode }) {
  return (
    <div className="m-exp m-uni">
      <section className="uni-tasks"><h2>ลองทำ</h2><ol>{lab.tasks.map((t) => <li key={t}>{t}</li>)}</ol></section>
      <section className="uni-bench" aria-label="ห้องทดลอง">{children}</section>
      <p className="exp-muted">{`ข้อจำกัด: ${lab.limits}`}</p>
      <p><Link href={courseHref(lab.course)}>ไปบทเรียนของห้องนี้</Link></p>
    </div>
  );
}
