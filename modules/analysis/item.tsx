import Link from 'next/link';

import { DECISION, EVIDENCE, kindLabel, ORIGIN, PRIORITY, PROOF_STATE, RELATION, REQUIREMENT_KINDS } from '@/lib/analysis/kinds';
import type { Artifact, Evidence, ItemData, ItemRef, Link as Join, Review } from '@/lib/analysis/types';

import { Act } from './act';
import { Acceptance, Content } from './content';
import { EvidenceForm, LinkForm, ReviewBox, TaskForm } from './forms';
import { day, Status } from './frame';
import { itemHref } from './views';

function Proof({ proof, item }: { proof: Evidence; item: Artifact }) {
  const old = proof.artifact_version < item.content_version;
  const test = proof.kind === 'test';
  return (
    <li className="cells-row">
      <div className="cells-row-main">
        <strong>{EVIDENCE[proof.kind]} {proof.url ? <a href={proof.url} target="_blank" rel="noopener noreferrer">{proof.ref}</a> : proof.ref}</strong>
        <span className="cells-meta">
          <span className={`cells-pill proof-${proof.state}`}>{PROOF_STATE[proof.state]}</span>{proof.title && <span>{proof.title}</span>}{proof.origin === 'sync' && <span>ระบบตรวจให้</span>}
          {old && <span className="cells-danger">เป็นของฉบับที่ {proof.artifact_version}</span>}
        </span>
      </div>
      <div className="cells-row-actions">
        {test && proof.state !== 'passed' && <Act op="evidence.state" fields={{ id: proof.id, state: 'passed' }} label="ผ่าน" />}
        {test && proof.state !== 'failed' && <Act op="evidence.state" fields={{ id: proof.id, state: 'failed' }} label="ไม่ผ่าน" />}
        {old && <Act op="evidence.confirm" fields={{ id: proof.id }} label="ยังใช้ได้" />}
        <Act op="evidence.delete" fields={{ id: proof.id }} label="ลบ" ask="ลบหลักฐานชิ้นนี้ใช่ไหม" />
      </div>
    </li>
  );
}

function Joined({ join, item, byId }: { join: Join; item: Artifact; byId: Map<number, ItemRef> }) {
  const out = join.from_id === item.id;
  const other = byId.get(out ? join.to_id : join.from_id);
  const old = (byId.get(join.from_id)?.content_version ?? 0) > join.from_version || (byId.get(join.to_id)?.content_version ?? 0) > join.to_version;
  const name = other && <Link href={itemHref(other, item.project_id)}>{other.key} {other.title}</Link>;
  return (
    <li className="cells-row">
      <div className="cells-row-main">
        <strong>{out ? <>รายการนี้ {RELATION[join.relation]} {name}</> : <>{name} {RELATION[join.relation]} รายการนี้</>}</strong>
        <span className="cells-meta">{other && <span>{kindLabel(other.kind)}</span>}{old && <span className="cells-danger">เนื้อหาเปลี่ยนหลังผูก ต้องดูใหม่</span>}</span>
      </div>
      <div className="cells-row-actions">
        {old && <Act op="link.confirm" fields={{ id: join.id }} label="ดูแล้ว ยังถูก" />}
        <Act op="link.delete" fields={{ id: join.id }} label="เลิกผูก" ask="เลิกผูกสองรายการนี้ใช่ไหม" />
      </div>
    </li>
  );
}

const Reviews = ({ reviews }: { reviews: Review[] }) => (
  <ul className="cells-list an-history">
    {reviews.map((r) => (
      <li key={r.id} className="cells-row">
        <div className="cells-row-main"><strong>{DECISION[r.decision]} ฉบับที่ {r.artifact_version}</strong>{r.note && <p>{r.note}</p>}
          <span className="cells-meta"><span>{r.reviewer}</span>{r.reviewer_kind === 'ai' && <span className="cells-pill">AI</span>}{r.reviewer_kind === 'client' && <span className="cells-pill">ลูกค้า</span>}<span>{day(r.created_at)}</span></span>
        </div>
      </li>
    ))}
  </ul>
);

function Impacted({ data }: { data: ItemData }) {
  const { impact, item } = data;
  const work = impact.evidence.filter((e) => e.artifact_id !== item.id);
  return (
    <section className="cells-section"><h2>ถ้าแก้รายการนี้จะกระทบอะไร <small>{impact.artifacts.length + work.length}</small></h2>
      {impact.artifacts.length + work.length > 0 ? (
        <ul className="cells-list">
          {impact.artifacts.map((a) => (
            <li key={a.id} className="cells-row">
              <div className="cells-row-main"><strong><Link href={itemHref(a, item.project_id)}>{a.key} {a.title}</Link></strong>
                <span className="cells-meta"><span>{kindLabel(a.kind)}</span><span>{a.distance === 1 ? 'กระทบโดยตรง' : `ต่อไปอีก ${a.distance} ทอด`}</span></span></div>
              <Status value={a.status} />
            </li>
          ))}
          {work.map((e) => (
            <li key={`e${e.id}`} className="cells-row"><div className="cells-row-main"><strong>{EVIDENCE[e.kind]} {e.ref}</strong><span className="cells-meta">{e.title}</span></div><span className="cells-pill">{PROOF_STATE[e.state]}</span></li>
          ))}
        </ul>
      ) : <p className="cells-empty">ยังไม่มีอะไรผูกกับรายการนี้</p>}
    </section>
  );
}

export function ItemView({ data }: { data: ItemData }) {
  const { item, project, others, links, evidence, reviews, revisions } = data;
  const byId = new Map(others.map((o) => [o.id, o]));
  const requirement = REQUIREMENT_KINDS.includes(item.kind);
  const live = item.status !== 'retired';
  const isTest = item.kind === 'test-case' || item.kind === 'uat-case';
  const change = { id: item.id, version: item.version };
  return (
    <>
      <p className="cells-meta an-lead">
        <span className="cells-pill">{kindLabel(item.kind)}</span><Status value={item.status} /><span>ฉบับที่ {item.content_version}</span>
        {item.approved_version > 0 && <span>อนุมัติล่าสุดฉบับที่ {item.approved_version}</span>}{item.priority && <span>{PRIORITY[item.priority]}</span>}
        <span>{ORIGIN[item.origin]}</span>{item.source && <span>ที่มา: {item.source}</span>}{item.client_visible && <span>ลูกค้าเห็นได้</span>}
      </p>
      <div className="an-actions an-lead">
        {live && <Link className="an-button primary" href={`${itemHref(item, project.id)}/edit`}>แก้ไข</Link>}
        {(item.status === 'draft' || item.status === 'changes_requested') && <Act op="artifact.status" fields={{ ...change, status: 'in_review' }} label="ส่งตรวจ" />}
        {live ? <Act op="artifact.status" fields={{ ...change, status: 'retired' }} label="เลิกใช้" ask="เลิกใช้รายการนี้ใช่ไหม ประวัติยังอยู่และนำกลับมาได้" />
          : <Act op="artifact.status" fields={{ ...change, status: 'draft' }} label="นำกลับมาใช้" />}
      </div>
      <article className="cells-card"><Content format={item.format} body={item.body} title={item.title} /><Acceptance text={item.acceptance} /></article>

      {live && (
        <section className="cells-section"><h2>ตรวจและอนุมัติ</h2>
          <div className="cells-card"><ReviewBox id={item.id} contentVersion={item.content_version} needsAcceptance={requirement && !item.acceptance?.trim()} approved={item.status === 'approved'} /></div>
        </section>
      )}
      {reviews.length > 0 && <Reviews reviews={reviews} />}

      <section className="cells-section"><h2>ผูกกับรายการอื่น <small>{links.length}</small></h2>
        {links.length > 0 && <ul className="cells-list">{links.map((l) => <Joined key={l.id} join={l} item={item} byId={byId} />)}</ul>}
        <details className="an-more"><summary>ผูกกับรายการอื่นเพิ่ม</summary><LinkForm item={item} others={others} /></details>
      </section>

      <section className="cells-section"><h2>งาน โค้ด และผลทดสอบ <small>{evidence.length}</small></h2>
        {evidence.length > 0 && <ul className="cells-list">{evidence.map((e) => <Proof key={e.id} proof={e} item={item} />)}</ul>}
        {live && !isTest && !evidence.some((e) => e.kind === 'task') && (
          <div className="cells-card an-gap"><TaskForm id={item.id} agentReady={requirement && item.status === 'approved' && Boolean(project.repo)} /></div>
        )}
        <details className="an-more"><summary>เพิ่มหลักฐานเอง</summary><EvidenceForm itemId={item.id} /></details>
      </section>

      <Impacted data={data} />

      <section className="cells-section"><h2>ประวัติเนื้อหา <small>{revisions.length}</small></h2>
        {revisions.map((r) => (
          <details key={r.id} className="an-more"><summary>ฉบับที่ {r.content_version} · {day(r.created_at)}{r.change_note && ` · ${r.change_note}`}</summary>
            <p><strong>{r.title}</strong></p><pre className="an-old">{r.body ?? ''}</pre><Acceptance text={r.acceptance} /></details>
        ))}
      </section>
    </>
  );
}
