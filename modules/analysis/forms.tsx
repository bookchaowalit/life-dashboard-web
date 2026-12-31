'use client';

import { type FormEvent, useState } from 'react';

import { EVIDENCE, kindLabel, PHASE, PROJECT_KIND, PROOF_STATE, RELATION, ROLE, SEVERITY } from '@/lib/analysis/kinds';
import type { AiRun, ItemRef, Project } from '@/lib/analysis/types';

import { send, useSend } from './act';
import { Acceptance, Content } from './content';

/** The named fields of a submitted form; an empty number is left out. */
function values(event: FormEvent<HTMLFormElement>): Record<string, any> {
  event.preventDefault();
  const form = event.currentTarget;
  const out: Record<string, any> = {};
  for (const element of Array.from(form.elements)) {
    if (!(element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) || !element.name) continue;
    if (element instanceof HTMLInputElement && element.type === 'checkbox') out[element.name] = element.checked;
    else if (element instanceof HTMLInputElement && element.type === 'number') out[element.name] = element.value === '' ? null : Number(element.value);
    else out[element.name] = element.value;
  }
  return out;
}
const options = (list: Record<string, string>) => Object.entries(list).map(([id, label]) => <option key={id} value={id}>{label}</option>);

function Submit({ label, busy, error }: { label: string; busy: boolean; error: string }) {
  return (
    <div className="an-actions">
      <button type="submit" className="primary" disabled={busy}>{busy ? 'กำลังบันทึก…' : label}</button>
      {error && <span className="cells-danger" role="alert">{error}</span>}
    </div>
  );
}

export function NewProject() {
  const { run, busy, error } = useSend();
  return (
    <form className="an-form" onSubmit={(e) => { void run('project.create', values(e), (made) => `/analysis/${made.id}`); }}>
      <label className="an-field"><span>ชื่อโปรเจกต์</span><input name="name" required maxLength={200} /></label>
      <div className="an-row">
        <label className="an-field an-short"><span>ประเภท</span><select name="kind" defaultValue="internal">{options(PROJECT_KIND)}</select></label>
        <label className="an-field"><span>ชื่อลูกค้า (ถ้ามี)</span><input name="client_name" maxLength={200} /></label>
      </div>
      <label className="an-field"><span>เรื่องย่อ</span><textarea name="summary" rows={3} maxLength={5000} /></label>
      <Submit label="เปิดโปรเจกต์" busy={busy} error={error} />
    </form>
  );
}

export function EditProject({ project }: { project: Project }) {
  const { run, busy, error } = useSend();
  return (
    <form className="an-form" key={project.version} onSubmit={(e) => { void run('project.update', { id: project.id, version: project.version, ...values(e) }); }}>
      <label className="an-field"><span>ชื่อโปรเจกต์</span><input name="name" required maxLength={200} defaultValue={project.name} /></label>
      <label className="an-field"><span>เรื่องย่อ</span><textarea name="summary" rows={3} maxLength={5000} defaultValue={project.summary ?? ''} /></label>
      <div className="an-row">
        <label className="an-field an-short"><span>ขั้นตอนตอนนี้</span><select name="stage" defaultValue={project.stage}>{options(PHASE)}</select></label>
        <label className="an-field an-short"><span>สถานะ</span>
          <select name="status" defaultValue={project.status}><option value="active">กำลังทำ</option><option value="paused">พักไว้</option><option value="done">เสร็จแล้ว</option><option value="archived">เก็บเข้าคลัง</option></select>
        </label>
        <label className="an-field"><span>ชื่อลูกค้า</span><input name="client_name" maxLength={200} defaultValue={project.client_name ?? ''} /></label>
      </div>
      <div className="an-row">
        <label className="an-field an-short"><span>เลขเป้าหมาย (Goal)</span><input name="goal_id" type="number" min={1} defaultValue={project.goal_id ?? ''} /></label>
        <label className="an-field an-short"><span>เลขโปรเจกต์ (Project)</span><input name="project_ref" type="number" min={1} defaultValue={project.project_ref ?? ''} /></label>
        <label className="an-field"><span>GitHub (เจ้าของ/ชื่อ)</span><input name="repo" maxLength={200} pattern="[A-Za-z0-9_.\-]+/[A-Za-z0-9_.\-]+" defaultValue={project.repo ?? ''} /></label>
        <label className="an-field"><span>ที่อยู่ระบบจริง</span><input name="live_url" type="url" maxLength={500} pattern="https://.*" defaultValue={project.live_url ?? ''} /></label>
      </div>
      <Submit label="บันทึก" busy={busy} error={error} />
    </form>
  );
}

export function ReviewBox({ id, contentVersion, needsAcceptance, approved }: { id: number; contentVersion: number; needsAcceptance: boolean; approved: boolean }) {
  const [note, setNote] = useState('');
  const { run, busy, error } = useSend();
  const decide = async (decision: string) => { if (await run('artifact.review', { id, content_version: contentVersion, decision, note })) setNote(''); };
  return (
    <div className="an-form">
      <label className="an-field"><span>ความเห็นหรือสิ่งที่ต้องแก้</span><textarea rows={3} maxLength={5000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {needsAcceptance && <p className="an-note">ยังอนุมัติไม่ได้ เพราะยังไม่มีเกณฑ์รับงาน</p>}
      <div className="an-actions">
        {!approved && <button type="button" className="primary" disabled={busy || needsAcceptance} onClick={() => { void decide('approved'); }}>อนุมัติฉบับที่ {contentVersion}</button>}
        <button type="button" disabled={busy || !note.trim()} onClick={() => { void decide('changes_requested'); }}>ขอให้แก้</button>
        <button type="button" disabled={busy || !note.trim()} onClick={() => { void decide('comment'); }}>แค่ให้ความเห็น</button>
        {error && <span className="cells-danger" role="alert">{error}</span>}
      </div>
    </div>
  );
}

/** "This item <relation> that item", chosen from the project's own items. */
export function LinkForm({ item, others }: { item: ItemRef; others: ItemRef[] }) {
  const { run, busy, error } = useSend();
  const choices = others.filter((o) => o.id !== item.id && o.status !== 'retired');
  if (!choices.length) return <p className="cells-empty">ยังไม่มีรายการอื่นให้ผูก</p>;
  return (
    <form className="an-form" onSubmit={(e) => { const v = values(e); void run('link.create', { from_id: item.id, to_id: Number(v.to_id), relation: v.relation }); }}>
      <div className="an-row">
        <label className="an-field an-short"><span>{item.key} นี้</span><select name="relation" defaultValue="satisfies">{options(RELATION)}</select></label>
        <label className="an-field"><span>รายการ</span><select name="to_id">{choices.map((o) => <option key={o.id} value={o.id}>{o.key} {o.title} ({kindLabel(o.kind)})</option>)}</select></label>
      </div>
      <Submit label="ผูกกัน" busy={busy} error={error} />
    </form>
  );
}

export function EvidenceForm({ itemId }: { itemId: number }) {
  const { run, busy, error } = useSend();
  return (
    <form className="an-form" onSubmit={(e) => { void run('evidence.create', { artifact_id: itemId, ...values(e) }); }}>
      <div className="an-row">
        <label className="an-field an-short"><span>ชนิด</span><select name="kind" defaultValue="pull-request">{options(EVIDENCE)}</select></label>
        <label className="an-field an-short"><span>ผล</span><select name="state" defaultValue="open">{options(PROOF_STATE)}</select></label>
        <label className="an-field"><span>เลขหรือชื่ออ้างอิง</span><input name="ref" required maxLength={500} placeholder="เช่น owner/repo#12 หรือ tests/test_x.py" /></label>
      </div>
      <div className="an-row">
        <label className="an-field"><span>ชื่อ</span><input name="title" maxLength={300} /></label>
        <label className="an-field"><span>ลิงก์</span><input name="url" type="url" maxLength={1000} /></label>
      </div>
      <Submit label="เพิ่มหลักฐาน" busy={busy} error={error} />
    </form>
  );
}

export function TaskForm({ id, agentReady }: { id: number; agentReady: boolean }) {
  const { run, busy, error } = useSend();
  return (
    <form className="an-form" onSubmit={(e) => { void run('artifact.task', { id, agent: values(e).agent === true }); }}>
      {agentReady && <label className="an-check"><input type="checkbox" name="agent" /> ให้ AI นักพัฒนาเริ่มทำเลย (เปิด Pull Request ให้ตรวจ)</label>}
      <Submit label="สร้างงาน (Task) จากรายการนี้" busy={busy} error={error} />
    </form>
  );
}

export function BaselineForm({ projectId }: { projectId: number }) {
  const { run, busy, error } = useSend();
  return (
    <form className="an-form" onSubmit={(e) => { void run('baseline.create', { project_id: projectId, ...values(e) }); }}>
      <div className="an-row">
        <label className="an-field"><span>ชื่อ Baseline</span><input name="name" required maxLength={200} placeholder="เช่น ขอบเขตรอบที่ 1" /></label>
        <label className="an-field"><span>หมายเหตุ</span><input name="note" maxLength={2000} /></label>
      </div>
      <Submit label="ล็อกรายการที่อนุมัติแล้วเป็น Baseline" busy={busy} error={error} />
    </form>
  );
}

export function ShareForm({ projectId }: { projectId: number }) {
  const { run, busy, error } = useSend();
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  return (
    <form className="an-form" onSubmit={(e) => {
      void run('share.create', { project_id: projectId, ...values(e) }, (made) => { setLink(`${window.location.origin}/share#${made.token}`); setCopied(false); return undefined; });
    }}>
      <div className="an-row">
        <label className="an-field"><span>ลิงก์นี้ให้ใคร</span><input name="label" required maxLength={200} /></label>
        <label className="an-field an-short"><span>ใช้ได้กี่วัน</span><input name="days" type="number" min={1} max={180} defaultValue={30} required /></label>
      </div>
      <label className="an-check"><input type="checkbox" name="can_submit" defaultChecked /> ส่งความต้องการได้</label>
      <label className="an-check"><input type="checkbox" name="can_approve" /> อนุมัติเอกสารได้</label>
      <Submit label="สร้างลิงก์" busy={busy} error={error} />
      {link && (
        <div className="an-once" role="status">
          <strong>คัดลอกตอนนี้ ลิงก์นี้แสดงครั้งเดียว</strong>
          <code>{link}</code>
          <button type="button" onClick={() => { void navigator.clipboard.writeText(link).then(() => setCopied(true)); }}>{copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}</button>
        </div>
      )}
    </form>
  );
}

export function AiForm({ projectId, items, clientWork }: { projectId: number; items: ItemRef[]; clientWork: boolean }) {
  const { run, busy, error } = useSend();
  const [chosen, setChosen] = useState<number[]>([]);
  const toggle = (id: number) => setChosen((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]));
  return (
    <form className="an-form" onSubmit={(e) => { const v = values(e); void run('ai.run', { project_id: projectId, role: v.role, instruction: v.instruction, artifact_ids: chosen }); }}>
      <div className="an-row">
        <label className="an-field an-short"><span>ให้ใครช่วย</span><select name="role" defaultValue="ba">{options(ROLE)}</select></label>
        <label className="an-field"><span>สั่งเพิ่ม (ไม่ใส่ก็ได้)</span><textarea name="instruction" rows={2} maxLength={10000} placeholder="เช่น แตกคำขอ IN-001 เป็น requirement ที่ทดสอบได้" /></label>
      </div>
      {items.length > 0 && (
        <details className="an-more">
          <summary>เลือกรายการที่ให้อ่าน ({chosen.length ? `${chosen.length} รายการ` : 'ทั้งหมด'})</summary>
          <ul className="an-picks">{items.map((i) => <li key={i.id}><label className="an-check"><input type="checkbox" checked={chosen.includes(i.id)} onChange={() => toggle(i.id)} /> {i.key} {i.title}</label></li>)}</ul>
        </details>
      )}
      {clientWork && <p className="an-note">งานลูกค้า: ข้อมูลจะถูกส่งเป็นข้อมูลส่วนตัว และ AI จะไม่รับจนกว่าเจ้าของจะอนุญาตผู้ให้บริการ</p>}
      <div className="an-actions">
        <button type="submit" className="primary" disabled={busy}>{busy ? 'AI กำลังทำ อาจนานถึง 2 นาที…' : 'ให้ AI ช่วย'}</button>
        {error && <span className="cells-danger" role="alert">{error}</span>}
      </div>
    </form>
  );
}

/** What an AI proposed. A person picks what becomes a draft; the rest is dropped. */
export function RunPicker({ run: found }: { run: AiRun }) {
  const items = found.output.items;
  const [chosen, setChosen] = useState<number[]>(() => items.map((_, index) => index));
  const { run, busy, error } = useSend();
  const toggle = (index: number) => setChosen((now) => (now.includes(index) ? now.filter((x) => x !== index) : [...now, index].sort((a, b) => a - b)));
  const reviewer = found.role === 'reviewer';
  return (
    <div className="an-form">
      <ul className="an-proposals">
        {items.map((item, index) => (
          // The proposal never changes, so its place in the list is its identity.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          <li key={index}>
            <label className="an-check"><input type="checkbox" checked={chosen.includes(index)} onChange={() => toggle(index)} />
              <strong>{reviewer ? `${item.key}: ${item.problem}` : item.title}</strong></label>
            <span className="cells-meta">
              <span className="cells-pill">{reviewer ? SEVERITY[item.severity] : kindLabel(item.kind)}</span>
              {!reviewer && item.refs?.length > 0 && <span>{RELATION[item.relation]} {item.refs.join(', ')}</span>}
            </span>
            {reviewer ? <p>{item.advice}</p> : (
              <details className="an-more"><summary>ดูรายละเอียด</summary><Content format={item.format} body={item.body} title={item.title} /><Acceptance text={item.acceptance} /></details>
            )}
          </li>
        ))}
      </ul>
      <div className="an-actions">
        <button type="button" className="primary" disabled={busy || !chosen.length} onClick={() => { void run('ai.apply', { id: found.id, items: chosen }); }}>
          {reviewer ? `บันทึกเป็นความเห็น ${chosen.length} ข้อ` : `รับ ${chosen.length} รายการเป็นฉบับร่าง`}</button>
        <button type="button" disabled={busy} onClick={() => { void run('ai.dismiss', { id: found.id }); }}>ไม่ใช้</button>
        {error && <span className="cells-danger" role="alert">{error}</span>}
      </div>
    </div>
  );
}

/** Sends every draft of a list to review in one go, one request at a time. */
export function SendAllToReview({ items }: { items: Array<{ id: number; version: number }> }) {
  const { busy, error, setError } = useSend();
  const [done, setDone] = useState(-1);
  async function all() {
    setDone(0); setError('');
    for (const [index, item] of items.entries()) {
      const result = await send('artifact.status', { ...item, status: 'in_review' });
      if (!result.ok) { setError(result.message); break; }
      setDone(index + 1);
    }
    window.location.reload();
  }
  if (!items.length) return null;
  return (
    <span className="cells-action">
      <button type="button" disabled={busy || done >= 0} onClick={() => { void all(); }}>{done >= 0 ? `ส่งแล้ว ${done} จาก ${items.length}` : `ส่งฉบับร่างทั้งหมดไปตรวจ (${items.length})`}</button>
      {error && <small role="alert">{error}</small>}
    </span>
  );
}
