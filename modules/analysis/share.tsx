'use client';

import { type FormEvent, useCallback, useEffect, useState } from 'react';

import { kindLabel, REQUIREMENT_KINDS } from '@/lib/analysis/kinds';
import type { SharedItem, SharedView } from '@/lib/analysis/types';

import { Acceptance, Content } from './content';
import { day, Status } from './frame';

type Answer = { ok: true; result: any } | { ok: false; message: string };

async function ask(token: string, op: string, fields: Record<string, unknown> = {}): Promise<Answer> {
  try {
    const response = await fetch('/api/share', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, token, ...fields }), cache: 'no-store' });
    const data = await response.json();
    return response.ok ? { ok: true, result: data.result } : { ok: false, message: data?.error?.message ?? 'ทำไม่สำเร็จ ลองใหม่อีกครั้ง' };
  } catch { return { ok: false, message: 'ติดต่อระบบไม่ได้ ข้อความที่พิมพ์ยังอยู่ ลองใหม่อีกครั้ง' }; }
}

type Decide = (item: SharedItem, decision: string, note: string) => Promise<string>;

function Decision({ item, name, decide }: { item: SharedItem; name: string; decide: Decide }) {
  const [note, setNote] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });
  async function press(decision: string) {
    setState({ busy: true, error: '' });
    const error = await decide(item, decision, note);
    if (!error) setNote('');
    setState({ busy: false, error });
  }
  const off = state.busy || !name.trim();
  const missing = REQUIREMENT_KINDS.includes(item.kind) && !item.acceptance?.trim();
  return (
    <div className="an-form an-gap">
      <label className="an-field"><span>ความเห็นหรือสิ่งที่อยากให้แก้</span><textarea rows={2} maxLength={5000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {!name.trim() && <p className="an-note">ใส่ชื่อของคุณด้านบนก่อน จึงจะอนุมัติได้</p>}
      <div className="an-actions">
        <button type="button" className="primary" disabled={off || missing} onClick={() => { void press('approved'); }}>อนุมัติ</button>
        <button type="button" disabled={off || !note.trim()} onClick={() => { void press('changes_requested'); }}>ขอให้แก้</button>
        {state.error && <span className="cells-danger" role="alert">{state.error}</span>}
      </div>
    </div>
  );
}

function Item({ item, canApprove, name, decide }: { item: SharedItem; canApprove: boolean; name: string; decide: Decide }) {
  return (
    <article className="cells-card">
      <h3>{item.key} {item.title}</h3>
      <p className="cells-meta"><span>{kindLabel(item.kind)}</span><Status value={item.status} /><span>ฉบับที่ {item.content_version}</span></p>
      <Content format={item.format} body={item.body} title={item.title} /><Acceptance text={item.acceptance} />
      {canApprove && item.status !== 'approved' && <Decision item={item} name={name} decide={decide} />}
    </article>
  );
}

function Request({ token, name, sent, reload }: { token: string; name: string; sent: SharedView['sent']; reload: () => Promise<void> }) {
  const [state, setState] = useState({ busy: false, message: '', error: '' });
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setState({ busy: true, message: '', error: '' });
    const answer = await ask(token, 'submit', { name, title: data.get('title'), text: data.get('text') });
    if (!answer.ok) { setState({ busy: false, message: '', error: answer.message }); return; }
    form.reset();
    setState({ busy: false, message: `ได้รับแล้ว เลขที่ ${answer.result.key}`, error: '' });
    await reload();
  }
  return (
    <section className="cells-section"><h2>ส่งความต้องการ</h2>
      <form className="cells-card an-form" onSubmit={(e) => { void submit(e); }}>
        <label className="an-field"><span>เรื่อง</span><input name="title" required maxLength={300} /></label>
        <label className="an-field"><span>อยากได้อะไร และตอนนี้ติดขัดตรงไหน</span><textarea name="text" required rows={6} maxLength={10000} /></label>
        {!name.trim() && <p className="an-note">ใส่ชื่อของคุณด้านบนก่อนส่ง</p>}
        <div className="an-actions">
          <button type="submit" className="primary" disabled={state.busy || !name.trim()}>{state.busy ? 'กำลังส่ง…' : 'ส่ง'}</button>
          {state.message && <span role="status">{state.message}</span>}{state.error && <span className="cells-danger" role="alert">{state.error}</span>}
        </div>
      </form>
      {sent.length > 0 && (
        <><h3>ที่ส่งมาแล้ว</h3><ul className="cells-list">{sent.map((s) => <li key={s.key} className="cells-row"><strong>{s.key} {s.title}</strong><span className="cells-meta">{day(s.created_at)}</span></li>)}</ul></>
      )}
    </section>
  );
}

/** What a client sees of one project: read, approve and send requirements. The token stays after the # of the address. */
export default function ClientSpace() {
  const [token, setToken] = useState('');
  const [view, setView] = useState<SharedView | null>(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');

  const open = useCallback(async (value: string) => {
    const answer = await ask(value, 'open');
    if (answer.ok) { setView(answer.result); setError(''); } else { setView(null); setError(answer.message); }
  }, []);
  useEffect(() => {
    const read = () => {
      const value = window.location.hash.slice(1);
      setToken(value);
      if (value) void open(value);
      else setError('ลิงก์ไม่ครบ เปิดจากลิงก์เต็มที่ได้รับอีกครั้ง');
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [open]);

  const decide: Decide = async (item, decision, note) => {
    const answer = await ask(token, 'decide', { artifact_id: item.id, content_version: item.content_version, decision, name, note });
    if (!answer.ok) return answer.message;
    await open(token);
    return '';
  };

  return (
    <div className="m-cells m-analysis">
      <main className="cells-main">
        {!view && (error
          ? <div className="cells-unavailable" role="alert"><h1>เปิดเอกสารไม่ได้</h1><p>{error}</p></div>
          : <><h1>เอกสารโปรเจกต์</h1><p role="status">กำลังเปิด…</p></>)}
        {view && (
          <>
            <header className="cells-head"><h1>{view.project.name}</h1>
              <p>{view.project.client_name ? `สำหรับ ${view.project.client_name} · ` : ''}ลิงก์นี้ใช้ได้ถึง {day(view.expires_at)}</p>{view.project.summary && <p>{view.project.summary}</p>}</header>
            {(view.can_submit || view.can_approve) && <label className="an-field an-lead"><span>ชื่อของคุณ</span><input value={name} maxLength={120} autoComplete="name" onChange={(e) => setName(e.target.value)} /></label>}
            <section className="cells-section"><h2>เอกสารให้ดู <small>{view.items.length}</small></h2>
              {view.items.length ? view.items.map((item) => <Item key={`${item.id}:${item.content_version}`} item={item} canApprove={view.can_approve} name={name} decide={decide} />)
                : <p className="cells-empty">ยังไม่มีเอกสารให้ดู</p>}</section>
            {view.can_submit && <Request token={token} name={name} sent={view.sent} reload={() => open(token)} />}
          </>
        )}
      </main>
    </div>
  );
}
