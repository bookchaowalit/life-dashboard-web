import type { Field, TechnologyView, Work } from '@/lib/technology';
import { backlog, totals } from '@/lib/technology';

import './technology.css';

const ROUTES = { build: 'สร้างใหม่', package: 'จัดชุดของที่มี', study: 'เรียนก่อน', later: 'ไว้ทีหลัง' } as const;
const PACK: Record<string, string> = {
  overview: 'ภาพรวม', problem: 'โจทย์', solution: 'วิธีแก้', stack: 'เครื่องมือที่ใช้', architecture: 'แผนผังระบบ', source: 'ที่เก็บโค้ด',
  screenshots: 'ภาพหน้าจอ', demo: 'ตัวอย่างให้ลอง', tests: 'ผลทดสอบ', documentation: 'คู่มือ', deployment_guide: 'วิธีติดตั้ง',
  limits: 'ข้อจำกัด', case_study: 'หน้าเล่าผลงาน', commercial_use: 'ช่องทางขาย',
};
const CI: Record<string, string> = { success: 'ผ่าน', failure: 'ไม่ผ่าน', none: 'ยังไม่เคยรัน' };
const day = (value: string) => new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' }).format(new Date(value));

function Level({ level, view }: { level: number; view: TechnologyView }) {
  return <span className={`tech-level lv-${level}`}>{level} {view.levels[level]?.name_th}</span>;
}

function FieldRow({ field, view, names }: { field: Field; view: TechnologyView; names: Map<string, string> }) {
  return (
    <details className="tech-field" id={field.id}>
      <summary>
        <span className="tech-name"><strong>{field.name_th}</strong><small>{field.name}</small></span>
        <span className="tech-strip" aria-hidden="true">{field.subdomains.map((s) => <i key={s.id} className={`lv-${s.level}`} />)}</span>
        <span className="tech-count">{`${field.proven}/${field.subdomains.length} ด้าน · ${field.works} งาน`}</span>
        <Level level={field.level} view={view} />
      </summary>
      <ul className="tech-subs">
        {field.subdomains.map((s) => (
          <li key={s.id}>
            <div><b>{s.name}</b> <Level level={s.level} view={view} /></div>
            {s.works.length > 0 && <p>{`ผลงาน: ${s.works.map((id) => names.get(id) ?? id).join(', ')}`}</p>}
            {s.partial_works.length > 0 && <p>{`มีบางส่วน: ${s.partial_works.map((id) => names.get(id) ?? id).join(', ')}`}</p>}
            {s.gap && <p>{`ยังขาด (${ROUTES[s.gap.route]}): ${s.gap.plan}`}</p>}
          </li>
        ))}
      </ul>
    </details>
  );
}

function evidence(work: Work): string {
  const parts = [work.repository ?? '', `ทดสอบ ${work.test_cases ?? 'ไม่ทราบ'} กรณี`, `ตรวจอัตโนมัติ ${CI[work.ci ?? ''] ?? 'อ่านไม่ได้'}`];
  if (work.last_commit) parts.push(`แก้ล่าสุด ${day(work.last_commit)}`);
  return parts.join(' · ');
}

function WorkRow({ work, view }: { work: Work; view: TechnologyView }) {
  const labels = (state: boolean | null) => Object.entries(work.pack).filter(([, has]) => has === state).map(([key]) => PACK[key] ?? key).join(', ');
  const rows: Array<[string, string]> = [
    ['โจทย์', work.problem],
    ['วิธีแก้', work.solution],
    ['ข้อจำกัด', work.limits.join(' ')],
    ['หลักฐาน', work.repository ? evidence(work) : ''],
    ['ที่เปิดใช้จริง', work.production?.what ?? ''],
    ['ช่องทางขาย', work.sells.join(', ')],
    ['ยังไม่มี', labels(false)],
    ['ตรวจแยกไม่ได้', labels(null)],
    ['ขั้นต่อไปติดที่', work.next.join('; ')],
    ['การเผยแพร่', work.show === 'public' ? 'แสดงต่อสาธารณะได้' : 'เก็บไว้ดูเอง'],
  ];
  return (
    <details className="tech-work">
      <summary>
        <span className="tech-name"><strong>{work.name}</strong><small>{work.stack.join(' · ') || 'งานบริการ'}</small></span>
        <span className="tech-count">{`หลักฐาน ${work.pack_ready}/${work.pack_known}`}</span>
        <Level level={work.level} view={view} />
      </summary>
      <dl className="tech-detail">
        {rows.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {(work.demo || work.case_study) && (
        <p className="tech-links">
          {work.demo && <a href={work.demo} aria-label={`เปิดตัวอย่าง ${work.name}`} target="_blank" rel="noopener noreferrer">เปิดตัวอย่าง</a>}
          {work.case_study && <a href={work.case_study} aria-label={`อ่านหน้าเล่าผลงาน ${work.name}`} target="_blank" rel="noopener noreferrer">อ่านหน้าเล่าผลงาน</a>}
        </p>
      )}
    </details>
  );
}

/** The share of an evidence pack that is there; 0 when nothing could be read. */
const ready = (work: Work) => (work.pack_known ? work.pack_ready / work.pack_known : 0);

export function Technology({ view }: { view: TechnologyView }) {
  const sum = totals(view);
  const names = new Map(view.works.map((w) => [w.id, w.name]));
  const missing = backlog(view);
  const works = [...view.works].sort((a, b) => b.level - a.level || ready(b) - ready(a));
  const numbers: Array<[string, number, number]> = [
    ['สาขาที่มีผลงานใช้ได้', sum.fieldsProven, sum.fields],
    ['ด้านย่อยที่มีผลงาน', sum.subdomainsProven, sum.subdomains],
    ['เปิดระบบจริงแล้ว', sum.running, sum.works],
    ['ผลงานที่เปิดลองได้', sum.demos, sum.works],
    ['มีหน้าเล่าผลงาน', sum.caseStudies, sum.works],
    ['ใช้ได้และมีช่องทางขาย', sum.sellable, sum.works],
  ];
  return (
    <div className="m-tech">
      <p className="tech-note">{`ตรวจล่าสุด ${day(view.measured_at)} จาก ${view.repositories_measured} ที่เก็บโค้ด ระดับคิดจากหลักฐานที่วัดได้ ไม่ได้กรอกเอง`}</p>
      <dl className="tech-totals">
        {numbers.map(([label, value, all]) => <div key={label}><dt>{label}</dt><dd>{value}<small>{`/${all}`}</small></dd></div>)}
      </dl>
      <ul className="tech-legend" aria-label="ความหมายของระดับ">
        {view.levels.map((l) => <li key={l.level}><i className={`lv-${l.level}`} aria-hidden="true" />{`${l.level} ${l.name_th}`}</li>)}
      </ul>
      <section className="cells-section">
        <h2>ความครอบคลุมแต่ละสาขา</h2>
        {view.fields.map((f) => <FieldRow key={f.id} field={f} view={view} names={names} />)}
      </section>
      <section className="cells-section">
        <h2>สิ่งที่ยังขาด <small>{`${missing.length} ด้าน เรียงจากที่มีโอกาสสร้างรายได้`}</small></h2>
        <ul className="tech-backlog">
          {missing.map((s) => (
            <li key={s.id}>
              <div><b>{s.name}</b> <small>{s.field}</small></div>
              <p>{s.gap.plan}</p>
              <small>{[ROUTES[s.gap.route], s.gap.sells?.length ? `ขายได้ใน ${s.gap.sells.join(', ')}` : '', s.gap.task ? `งาน #${s.gap.task}` : ''].filter(Boolean).join(' · ')}</small>
            </li>
          ))}
        </ul>
      </section>
      <section className="cells-section">
        <h2>ผลงานทั้งหมด <small>{`${works.length} งาน`}</small></h2>
        {works.map((w) => <WorkRow key={w.id} work={w} view={view} />)}
      </section>
      {view.could_not_check.length > 0 && <p className="tech-note">{`อ่านผลไม่ได้ (ไม่ได้แปลว่าไม่มี): ${view.could_not_check.join(', ')}`}</p>}
      <p className="tech-note">{view.contribution}</p>
    </div>
  );
}
