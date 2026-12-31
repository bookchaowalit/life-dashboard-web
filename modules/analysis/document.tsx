import Link from 'next/link';

import { kindLabel, PRIORITY } from '@/lib/analysis/kinds';
import type { DocumentData } from '@/lib/analysis/types';

import { Acceptance, Content } from './content';
import ExportBar from './export';
import { Status } from './frame';
import { Rtm } from './views';

/** A document as it prints: the browser's own print makes the PDF. */
export function DocumentView({ data, projectId, printed }: { data: DocumentData; projectId: number; printed: string }) {
  const path = `/analysis/${projectId}/documents/${data.document}`;
  return (
    <>
      <div className="an-actions an-lead an-noprint">
        <ExportBar data={data} printed={printed} />
        {data.approved_only ? <Link className="an-button" href={path}>แสดงฉบับร่างด้วย</Link> : <Link className="an-button" href={`${path}?approved=1`}>เฉพาะที่อนุมัติแล้ว</Link>}
      </div>
      <article className="an-paper">
        <header>
          <p>{data.project.client_name ? `สำหรับ ${data.project.client_name}` : data.project.name}</p>
          <h2>{data.title}</h2>
          <p className="cells-meta"><span>{data.project.name}</span><span>วันที่ {printed}</span><span>{data.approved ? 'อนุมัติครบทุกข้อ' : 'ฉบับร่าง ยังอนุมัติไม่ครบ'}</span></p>
          {data.project.summary && <p>{data.project.summary}</p>}
        </header>
        {data.sections.map((s) => (
          <section key={s.title}><h2>{s.title}</h2>
            {s.items.map((i) => (
              <div key={i.id} className="an-entry"><h3>{i.key} {i.title}</h3>
                <p className="cells-meta"><span>{kindLabel(i.kind)}</span><Status value={i.status} /><span>ฉบับที่ {i.version}</span>{i.priority && <span>{PRIORITY[i.priority]}</span>}{i.source && <span>ที่มา: {i.source}</span>}</p>
                <Content format={i.format} body={i.body} title={i.title} /><Acceptance text={i.acceptance} /></div>
            ))}
          </section>
        ))}
        {data.matrix.length > 0 && <section><h2>ตารางตามรอยความต้องการ</h2><Rtm rows={data.matrix} /></section>}
        {!data.sections.length && !data.matrix.length && <p className="cells-empty">ยังไม่มีเนื้อหาสำหรับเอกสารนี้</p>}
        {data.empty.length > 0 && <p className="an-note an-noprint">หัวข้อที่ยังไม่มีเนื้อหา: {data.empty.join(', ')}</p>}
      </article>
    </>
  );
}
