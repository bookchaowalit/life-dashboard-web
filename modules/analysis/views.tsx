import Link from 'next/link';
import { Fragment } from 'react';

import {
  DOCUMENTS, EVIDENCE, FINDING, type Kind, kindGroups, kindLabel, ORIGIN, PHASE, PRIORITY, PROJECT_KIND, PROOF_STATE, ROLE, SEVERITY, STAGE, type Workspace,
} from '@/lib/analysis/kinds';
import type { AiRun, Artifact, Baseline, DocumentRow, Project, Share, Trace, WorkspaceData } from '@/lib/analysis/types';

import { Act } from './act';
import { AiForm, BaselineForm, EditProject, NewProject, RunPicker, SendAllToReview, ShareForm } from './forms';
import { day, Status } from './frame';

export const itemHref = (item: { id: number }, projectId: number) => `/analysis/${projectId}/items/${item.id}`;

export function ProjectList({ projects }: { projects: Project[] }) {
  const open = projects.filter((p) => p.status !== 'archived');
  return (
    <>
      {open.length ? (
        <ul className="cells-list">
          {open.map((p) => (
            <li key={p.id} className="cells-row">
              <div className="cells-row-main">
                <strong><Link href={`/analysis/${p.id}`}>{p.name}</Link></strong>
                <span className="cells-meta">
                  <span className="cells-pill">{PROJECT_KIND[p.kind]}</span><span>ขั้นตอน: {PHASE[p.stage]}</span>
                  {p.client_name && <span>{p.client_name}</span>}{p.repo && <span>{p.repo}</span>}<span>แก้ล่าสุด {day(p.updated_at)}</span>
                </span>
              </div>
              <div className="cells-row-actions">
                <Link className="an-button" href={`/analysis/${p.id}/ba`} aria-label={`BA ของ ${p.name}`}>BA</Link>
                <Link className="an-button" href={`/analysis/${p.id}/sa`} aria-label={`SA ของ ${p.name}`}>SA</Link>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="cells-empty">ยังไม่มีโปรเจกต์ เริ่มจากเปิดโปรเจกต์แรกด้านล่าง</p>}
      <section className="cells-section an-gap"><h2>เปิดโปรเจกต์ใหม่</h2><div className="cells-card"><NewProject /></div></section>
    </>
  );
}

function Findings({ trace, limit = Number.POSITIVE_INFINITY }: { trace: Trace; limit?: number }) {
  const shown = trace.findings.slice(0, limit);
  if (!shown.length) return <p className="cells-empty">ไม่พบเรื่องที่ขาด</p>;
  return (
    <>
      <ul className="cells-list">
        {shown.map((f) => (
          <li key={`${f.code}:${f.id}`} className="cells-row">
            <div className="cells-row-main">
              <strong>{FINDING[f.code] ?? f.code}</strong>
              <span className="cells-meta"><Link href={itemHref(f, trace.project.id)}>{f.key} {f.title}</Link></span>
            </div>
            <span className={`cells-pill sev-${f.severity}`}>{SEVERITY[f.severity]}</span>
          </li>
        ))}
      </ul>
      {shown.length < trace.findings.length && <p><Link href={`/analysis/${trace.project.id}/trace`}>ดูทั้งหมด {trace.findings.length} เรื่อง</Link></p>}
    </>
  );
}

function readinessText(r: Trace['readiness'][number]): string {
  if (r.ready) return 'พร้อมแล้ว';
  if (r.missing.length) return `ยังไม่มี: ${r.missing.map(kindLabel).join(', ')}`;
  return `รออนุมัติ: ${r.needed.filter((k) => !r.approved.includes(k)).map(kindLabel).join(', ')}`;
}

export function Overview({ data }: { data: WorkspaceData }) {
  const { trace, items } = data;
  const { project, coverage: c } = trace;
  const waiting = items.filter((i) => i.status === 'in_review');
  const share = (value: number) => `${value} / ${c.requirements}`;
  const figures = [
    ['ความต้องการทั้งหมด', String(c.requirements)], ['อนุมัติแล้ว', share(c.approved)], ['มีแบบแล้ว', share(c.designed)], ['มีงานลงมือทำ', share(c.with_work)], ['ทดสอบผ่าน', share(c.verified)],
  ];
  return (
    <>
      <div className="cells-totals">{figures.map(([label, value]) => <div key={label} className="cells-total"><span>{label}</span><strong>{value}</strong></div>)}</div>
      <section className="cells-section"><h2>รอคุณตรวจ <small>{waiting.length}</small></h2>
        {waiting.length ? <ul className="cells-list">{waiting.slice(0, 10).map((i) => <Row key={i.id} item={i} />)}</ul> : <p className="cells-empty">ไม่มีรายการรอตรวจ</p>}
      </section>
      <section className="cells-section"><h2>สิ่งที่ยังขาด <small>{trace.findings.length}</small></h2><Findings trace={trace} limit={8} /></section>
      <section className="cells-section"><h2>ความพร้อมแต่ละขั้น</h2>
        <ul className="an-phases">
          {trace.readiness.map((r) => (
            <li key={r.phase} className={r.ready ? 'is-ready' : ''}><strong>{PHASE[r.phase]}{r.gate && ` (${r.gate})`}</strong><span>{readinessText(r)}</span></li>
          ))}
        </ul>
      </section>
      <section className="cells-section"><h2>ข้อมูลโปรเจกต์</h2>
        <div className="cells-card">
          {project.summary && <p>{project.summary}</p>}
          <dl className="cells-dl">
            <dt>เป้าหมาย</dt><dd>{project.goal_id ? <Link href="/goals">#{project.goal_id}</Link> : 'ยังไม่ผูก'}</dd>
            <dt>โปรเจกต์กลาง</dt><dd>{project.project_ref ? <Link href="/projects">#{project.project_ref}</Link> : 'ยังไม่ผูก'}</dd>
            <dt>GitHub</dt><dd>{project.repo ? <a href={`https://github.com/${project.repo}`} target="_blank" rel="noopener noreferrer">{project.repo}</a> : 'ยังไม่ผูก'}</dd>
            <dt>ระบบจริง</dt><dd>{project.live_url ? <a href={project.live_url} target="_blank" rel="noopener noreferrer">{project.live_url}</a> : 'ยังไม่มี'}</dd>
          </dl>
          <details className="an-more"><summary>แก้ข้อมูลโปรเจกต์</summary><EditProject project={project} /></details>
        </div>
      </section>
    </>
  );
}

function Row({ item }: { item: Artifact }) {
  return (
    <li className="cells-row">
      <div className="cells-row-main">
        <strong><Link href={itemHref(item, item.project_id)}>{item.key} {item.title}</Link></strong>
        <span className="cells-meta">
          <Status value={item.status} />{item.priority && <span>{PRIORITY[item.priority]}</span>}<span>ฉบับที่ {item.content_version}</span>
          {item.origin !== 'human' && <span>{ORIGIN[item.origin]}</span>}{item.client_visible && <span>ลูกค้าเห็น</span>}
        </span>
      </div>
    </li>
  );
}

export interface Filter { q: string; kind: string; status: string }

export function matching(items: Artifact[], kinds: Set<string>, filter: Filter): Artifact[] {
  const needle = filter.q.trim().toLowerCase();
  return items.filter((i) => kinds.has(i.kind) && (!filter.kind || i.kind === filter.kind) && (filter.status ? i.status === filter.status : i.status !== 'retired')
    && (!needle || `${i.key} ${i.title} ${i.body ?? ''}`.toLowerCase().includes(needle)));
}

function KindCard({ kind, found, projectId }: { kind: Kind; found: Artifact[]; projectId: number }) {
  return (
    <div className="an-kind">
      <div className="an-kind-head">
        <div><h3>{kind.label} <small>{found.length}</small></h3><p>{kind.hint}</p></div>
        <Link className="an-button" href={`/analysis/${projectId}/new?kind=${kind.id}`} aria-label={`เพิ่ม ${kind.label}`}>เพิ่ม</Link>
      </div>
      {found.length > 0 && <ul className="cells-list">{found.map((i) => <Row key={i.id} item={i} />)}</ul>}
    </div>
  );
}

/** The BA or SA side: every group of work products, with what exists and a way to add what does not. */
export function WorkspaceView({ data, workspace, filter }: { data: WorkspaceData; workspace: Workspace; filter: Filter }) {
  const project = data.trace.project;
  const groups = kindGroups(workspace);
  const items = matching(data.items, new Set(groups.flatMap((g) => g.kinds.map((k) => k.id))), filter);
  const filtered = Boolean(filter.q.trim() || filter.kind || filter.status);
  const drafts = items.filter((i) => i.status === 'draft' && i.origin === 'ai').map(({ id, version }) => ({ id, version }));
  return (
    <>
      <form className="an-filter" action={`/analysis/${project.id}/${workspace}`}>
        <label className="an-field"><span>ค้นหา</span><input type="search" name="q" defaultValue={filter.q} /></label>
        <label className="an-field an-short"><span>ชนิด</span>
          <select name="kind" defaultValue={filter.kind}>
            <option value="">ทั้งหมด</option>
            {groups.map((g) => <optgroup key={g.group} label={g.group}>{g.kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</optgroup>)}
          </select>
        </label>
        <label className="an-field an-short"><span>สถานะ</span>
          <select name="status" defaultValue={filter.status}>
            <option value="">ทั้งหมดที่ใช้อยู่</option><option value="draft">ฉบับร่าง</option><option value="in_review">รอตรวจ</option>
            <option value="changes_requested">ขอให้แก้</option><option value="approved">อนุมัติแล้ว</option><option value="retired">เลิกใช้</option>
          </select>
        </label>
        <button type="submit">ค้นหา</button>
        {filtered && <Link className="an-button" href={`/analysis/${project.id}/${workspace}`}>ล้าง</Link>}
      </form>
      <div className="cells-summary"><span>พบ {items.length} รายการ</span><SendAllToReview items={drafts} /></div>
      {groups.map((g) => {
        const kinds = g.kinds.map((kind) => ({ kind, found: items.filter((i) => i.kind === kind.id) })).filter((k) => !filtered || k.found.length);
        return kinds.length > 0 && (
          <section key={g.group} className="cells-section"><h2>{g.group}</h2>
            {kinds.map(({ kind, found }) => <KindCard key={kind.id} kind={kind} found={found} projectId={project.id} />)}
          </section>
        );
      })}
    </>
  );
}

const Head = () => (
  <thead><tr><th scope="col">ความต้องการ</th><th scope="col">มาจาก</th><th scope="col">แบบ</th><th scope="col">กรณีทดสอบ</th><th scope="col">งานและหลักฐาน</th><th scope="col">ถึงขั้นไหน</th></tr></thead>
);

export function TraceView({ data }: { data: WorkspaceData }) {
  const { trace, items } = data;
  const byId = new Map(items.map((i) => [i.id, i]));
  const refs = (ids: number[]) => (ids.length
    ? ids.map((i, n) => <span key={i}>{n > 0 && ', '}<Link href={itemHref({ id: i }, trace.project.id)} title={byId.get(i)?.title}>{byId.get(i)?.key ?? i}</Link></span>)
    : <span className="cells-empty">ไม่มี</span>);
  return (
    <>
      <section className="cells-section"><h2>จากความต้องการถึงผลทดสอบ <small>{trace.matrix.length}</small></h2>
        {trace.matrix.length ? (
          <table className="cells-table an-stack">
            <Head />
            <tbody>
              {trace.matrix.map((row) => (
                <tr key={row.id}>
                  <td data-label="ความต้องการ"><Link href={itemHref(row, trace.project.id)}>{row.key} {row.title}</Link> <Status value={row.status} /></td>
                  <td data-label="มาจาก">{refs(row.sources)}</td>
                  <td data-label="แบบ">{refs(row.designs)}</td>
                  <td data-label="กรณีทดสอบ">{refs(row.tests)}</td>
                  <td data-label="งานและหลักฐาน">{row.evidence.length} ชิ้น{row.stale_evidence > 0 && <span className="cells-danger"> (ของฉบับเก่า {row.stale_evidence})</span>}</td>
                  <td data-label="ถึงขั้นไหน"><span className={`cells-pill stage-${row.stage}`}>{STAGE[row.stage] ?? row.stage}</span>
                    {row.suspect_links > 0 && <span className="cells-danger"> ลิงก์ที่ต้องดูใหม่ {row.suspect_links}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="cells-empty">ยังไม่มีความต้องการให้ตามรอย</p>}
      </section>
      <section className="cells-section"><h2>ตรวจความครบ <small>{trace.findings.length}</small></h2><Findings trace={trace} /></section>
    </>
  );
}

export function DocumentList({ projectId }: { projectId: number }) {
  return (
    <>
      <p className="cells-summary">ระบบประกอบเอกสารจากรายการที่มีอยู่ แก้ที่รายการแล้วเอกสารเปลี่ยนตาม เปิดแล้วพิมพ์เป็น PDF หรือโหลดเป็น Word ได้</p>
      <ul className="an-docs">{DOCUMENTS.map((d) => <li key={d.id}><Link href={`/analysis/${projectId}/documents/${d.id}`}><strong>{d.label}</strong><span>{d.about}</span></Link></li>)}</ul>
    </>
  );
}

/** Keys such as REQ-001, none of them broken over two lines. */
function Keys({ values }: { values: string[] }) {
  if (!values.length) return '-';
  return values.map((value, i) => <Fragment key={value}>{i > 0 && ', '}<span className="an-key">{value}</span></Fragment>);
}

export function Rtm({ rows }: { rows: DocumentRow[] }) {
  return (
    <table className="cells-table an-stack">
      <Head />
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td data-label="ความต้องการ">{r.key} {r.title}</td>
            <td data-label="มาจาก"><Keys values={r.sources} /></td>
            <td data-label="แบบ"><Keys values={r.designs} /></td>
            <td data-label="กรณีทดสอบ"><Keys values={r.tests} /></td>
            <td data-label="งานและหลักฐาน">{r.evidence.map((e) => `${EVIDENCE[e.kind]} ${e.ref} (${PROOF_STATE[e.state]})`).join(', ') || '-'}</td>
            <td data-label="ถึงขั้นไหน">{STAGE[r.stage] ?? r.stage}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const RUN: Record<string, string> = { proposed: 'รอคุณเลือก', applied: 'รับแล้ว', dismissed: 'ไม่ใช้' };

function Run({ run }: { run: AiRun }) {
  const count = run.output.items.length;
  return (
    <section className="cells-card"><h2>{ROLE[run.role]}</h2>
      <p className="cells-meta">
        <span className="cells-pill">{RUN[run.status]}</span><span>{day(run.created_at)}</span>{run.model && <span>{run.model}</span>}{run.cost_usd && <span>ค่า AI ${Number(run.cost_usd).toFixed(4)}</span>}
      </p>
      {run.instruction && <p><strong>คำสั่ง:</strong> {run.instruction}</p>}
      {run.summary && <p>{run.summary}</p>}
      {Boolean(run.output.left_out?.length) && <p className="an-note">ข้อมูลยาวเกิน AI ยังไม่ได้อ่าน: {run.output.left_out?.join(', ')}</p>}
      {run.status === 'proposed' && count > 0 ? <RunPicker run={run} /> : <p className="cells-empty">{count ? `มี ${count} ข้อเสนอ` : 'ไม่มีข้อเสนอ'}</p>}
    </section>
  );
}

export function AiView({ data, configured, runs }: { data: WorkspaceData; configured: boolean; runs: AiRun[] }) {
  const project = data.trace.project;
  const items = data.items.filter((i) => i.status !== 'retired').map(({ id, key, title, kind, status, content_version }) => ({ id, key, title, kind, status, content_version }));
  return (
    <>
      <p className="cells-summary">AI อ่านรายการของโปรเจกต์แล้วเสนอฉบับร่าง คุณเลือกว่าจะรับข้อไหน AI อนุมัติเองไม่ได้</p>
      <div className="cells-card">
        {configured ? <AiForm projectId={project.id} items={items} clientWork={project.kind === 'client'} /> : <p className="cells-empty">ยังไม่ได้เปิดใช้ AI บนระบบนี้</p>}
      </div>
      {runs.map((run) => <Run key={run.id} run={run} />)}
    </>
  );
}

function shareState(s: Share, now: number): string {
  if (s.revoked_at) return 'ปิดแล้ว';
  return Date.parse(s.expires_at) <= now ? 'หมดอายุ' : 'ใช้ได้';
}

export function Handover({ projectId, shares, baselines, now }: { projectId: number; shares: Share[]; baselines: Baseline[]; now: number }) {
  return (
    <>
      <section className="cells-section"><h2>ลิงก์สำหรับลูกค้า <small>{shares.length}</small></h2>
        <p className="cells-summary">ลูกค้าเห็นเฉพาะรายการที่ติ๊กว่าให้ลูกค้าเห็น และส่งตรวจแล้ว</p>
        {shares.length > 0 && (
          <ul className="cells-list">
            {shares.map((s) => {
              const state = shareState(s, now);
              return (
                <li key={s.id} className="cells-row">
                  <div className="cells-row-main"><strong>{s.label}</strong>
                    <span className="cells-meta"><span className="cells-pill">{state}</span><span>ถึง {day(s.expires_at)}</span>{s.can_submit && <span>ส่งความต้องการได้</span>}{s.can_approve && <span>อนุมัติได้</span>}</span>
                  </div>
                  {state === 'ใช้ได้' && <Act op="share.revoke" fields={{ id: s.id }} label="ปิดลิงก์" ask="ปิดลิงก์นี้ใช่ไหม ลูกค้าจะเปิดไม่ได้อีก" />}
                </li>
              );
            })}
          </ul>
        )}
        <div className="cells-card an-gap"><ShareForm projectId={projectId} /></div>
      </section>
      <section className="cells-section"><h2>Baseline <small>{baselines.length}</small></h2>
        {baselines.map((b) => (
          <details key={b.id} className="an-more"><summary>{b.name} · {b.items.length} รายการ · {day(b.created_at)}</summary>
            {b.note && <p>{b.note}</p>}<ul>{b.items.map((i) => <li key={i.key}>{i.key} {i.title} (ฉบับที่ {i.version})</li>)}</ul></details>
        ))}
        <div className="cells-card an-gap"><BaselineForm projectId={projectId} /></div>
      </section>
    </>
  );
}
