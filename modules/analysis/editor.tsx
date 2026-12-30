'use client';

import Link from 'next/link';
import { type FormEvent, useEffect, useState } from 'react';

import { DIAGRAMS, diagramFor, kindOf, PRIORITY, REQUIREMENT_KINDS } from '@/lib/analysis/kinds';
import type { Artifact } from '@/lib/analysis/types';

import { useSend } from './act';
import { Content } from './content';

/** Writes a new artifact or a new version of one. The text is previewed as it is written. */
export default function Editor({ projectId, kind, item }: { projectId: number; kind: string; item?: Artifact }) {
  const about = kindOf(kind);
  const starter = diagramFor(kind);
  const format = item?.format ?? about?.format ?? 'markdown';
  const [type, setType] = useState(item ? '' : starter.id);
  const [title, setTitle] = useState(item?.title ?? '');
  const [body, setBody] = useState(item ? item.body ?? '' : format === 'mermaid' ? starter.source : about?.body ?? '');
  const [acceptance, setAcceptance] = useState(item?.acceptance ?? '');
  const [priority, setPriority] = useState(item?.priority ?? '');
  const [source, setSource] = useState(item?.source ?? '');
  const [visible, setVisible] = useState(item?.client_visible ?? false);
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);
  const { run, busy, error } = useSend();
  const home = `/analysis/${projectId}`;
  const isRequirement = REQUIREMENT_KINDS.includes(kind);

  // Leaving the site with unsaved text asks first.
  useEffect(() => {
    if (!touched) return;
    const stay = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', stay);
    return () => window.removeEventListener('beforeunload', stay);
  }, [touched]);

  function start(id: string) {
    const next = DIAGRAMS.find((d) => d.id === id);
    if (!next) return;
    const untouched = !body.trim() || DIAGRAMS.some((d) => d.source === body);
    if (!untouched && !window.confirm('แทนข้อความที่เขียนไว้ด้วยตัวอย่างใหม่ใช่ไหม')) return;
    setType(id); setBody(next.source); setTouched(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const fields = { title, body, acceptance, priority, source, client_visible: visible };
    const saved = item
      ? await run('artifact.update', { id: item.id, version: item.version, ...fields, change_note: note }, () => `${home}/items/${item.id}`)
      : await run('artifact.create', { project_id: projectId, kind, format, ...fields, ...(format === 'mermaid' ? { diagram_type: type } : {}) }, (made) => `${home}/items/${made.id}`);
    if (saved) setTouched(false);
  }

  return (
    <form className="an-editor" onSubmit={save} onChange={() => setTouched(true)}>
      <label className="an-field"><span>ชื่อ</span><input required maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      {format === 'mermaid' && (
        <label className="an-field an-short"><span>เริ่มจากตัวอย่าง</span>
          <select value={type} onChange={(e) => start(e.target.value)}>{item && <option value="">ใช้ข้อความเดิม</option>}{DIAGRAMS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
        </label>
      )}
      <div className="an-split">
        <label className="an-field"><span>{format === 'mermaid' ? 'ข้อความของแผนภาพ (Mermaid)' : format === 'openapi' ? 'สัญญา OpenAPI (YAML หรือ JSON)' : 'รายละเอียด'}</span>
          <textarea className={format === 'markdown' ? '' : 'an-code'} rows={format === 'markdown' ? 12 : 18} maxLength={100000} spellCheck={format === 'markdown'} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <section className="an-preview" aria-label="ตัวอย่างที่จะเห็น"><h2>ตัวอย่างที่จะเห็น</h2><Content format={format} body={body} title={title || 'แผนภาพ'} /></section>
      </div>
      {(isRequirement || acceptance) && (
        <label className="an-field"><span>เกณฑ์รับงาน (ต้องมีก่อนอนุมัติ)</span><textarea rows={5} maxLength={10000} placeholder={about?.acceptance} value={acceptance} onChange={(e) => setAcceptance(e.target.value)} /></label>
      )}
      <div className="an-row">
        <label className="an-field an-short"><span>ความสำคัญ</span>
          <select value={priority} onChange={(e) => setPriority(e.target.value)}><option value="">ยังไม่ระบุ</option>{Object.entries(PRIORITY).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        </label>
        <label className="an-field"><span>ที่มา (ใครบอก หรือเอกสารไหน)</span><input maxLength={500} value={source} onChange={(e) => setSource(e.target.value)} /></label>
      </div>
      <label className="an-check"><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} /> ให้ลูกค้าเห็นผ่านลิงก์ลูกค้า (หลังส่งตรวจแล้ว)</label>
      {item && <label className="an-field"><span>แก้อะไร เพราะอะไร</span><input maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></label>}
      {item?.status === 'approved' && <p className="an-note">รายการนี้อนุมัติแล้ว ถ้าแก้เนื้อหาจะกลับเป็นฉบับร่างและต้องอนุมัติใหม่</p>}
      <div className="an-actions">
        <button type="submit" className="primary" disabled={busy}>{busy ? 'กำลังบันทึก…' : item ? 'บันทึกเป็นฉบับใหม่' : 'บันทึก'}</button>
        <Link className="an-button" href={item ? `${home}/items/${item.id}` : `${home}/${about?.workspace ?? 'ba'}`}>ยกเลิก</Link>
        {error && <span className="cells-danger" role="alert">{error}</span>}
      </div>
    </form>
  );
}
