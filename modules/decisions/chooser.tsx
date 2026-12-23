'use client';

import { useRouter } from 'next/navigation';
import { useState, type CSSProperties } from 'react';

import { EFFECTS, NONE, NOTE_MAX, REPLIES, type Comparison, type Option } from '@/lib/owner-questions';
import { submitAction } from '@/modules/cells/action-button';

function Points({ label, items, sign }: { label: string; items: string[]; sign: string }) {
  return (
    <div className="choice-points">
      {items.length > 0 && <><b>{label}</b><ul>{items.map((x) => <li key={x}><span aria-hidden="true">{sign}</span>{x}</li>)}</ul></>}
    </div>
  );
}

function OptionCard({ option, comparison, effects, checked, onPick }: { option: Option; comparison: Comparison; effects: Record<Option['effect'], string>; checked: boolean; onPick: () => void }) {
  const best = comparison.recommended === option.id;
  return (
    <label className={`choice${checked ? ' is-on' : ''}`}>
      <span className="choice-head">
        <input type="radio" name="choice" value={option.id} checked={checked} onChange={onPick} />
        <strong>{option.title}</strong>
        {best && <span className="choice-best">AI แนะนำ</span>}
      </span>
      <span className="choice-summary">{option.summary}<b className={option.effect === 'cancel' ? 'cells-danger' : undefined}>ผล: {effects[option.effect]}</b></span>
      {comparison.criteria.map((name) => (
        <span className="choice-cell" key={name}><small>{name}</small>{option.cells[name] ?? 'ไม่มีข้อมูล'}</span>
      ))}
      <Points label="ข้อดี" items={option.pros} sign="+" />
      <Points label="ข้อเสีย" items={option.cons} sign="−" />
    </label>
  );
}

/** The options side by side. Picking a card only marks it; the button that names the choice sends it. */
export default function Chooser({ id, version, comparison, next, onTask }: { id: number; version: number; comparison: Comparison; next: string; onTask: boolean }) {
  const router = useRouter();
  const [choice, setChoice] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const picked = comparison.options.find((o) => o.id === choice);
  const needsReason = choice === NONE && !note.trim();

  async function send() {
    setBusy(true); setError('');
    const result = await submitAction('/api/owner/decisions/answer', { id, version, choice, note: note.trim() }, undefined);
    if (result.ok) { router.push(next); router.refresh(); return; }
    setError(result.message); setBusy(false);
  }

  return (
    <div className="chooser">
      <fieldset disabled={busy}>
        <legend>ทางเลือก</legend>
        <div className="choices" style={{ '--rows': comparison.criteria.length + 4 } as CSSProperties}>
          {comparison.options.map((o) => (
            <OptionCard key={o.id} option={o} comparison={comparison} effects={onTask ? EFFECTS : REPLIES} checked={choice === o.id} onPick={() => setChoice(o.id)} />
          ))}
        </div>
        <label className={`choice choice-none${choice === NONE ? ' is-on' : ''}`}>
          <span className="choice-head">
            <input type="radio" name="choice" value={NONE} checked={choice === NONE} onChange={() => setChoice(NONE)} />
            <strong>ไม่มีข้อไหนตรงใจ</strong>
          </span>
          <span className="choice-summary">บอกเหตุผล แล้ว AI จะหาทางเลือกมาใหม่</span>
        </label>
        <label className="choice-note">
          {choice === NONE ? 'เหตุผล (จำเป็น)' : 'หมายเหตุถึง AI (ไม่บังคับ)'}
          <textarea rows={2} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </fieldset>
      <div className="choice-send">
        <button type="button" className="primary" onClick={send} disabled={!choice || needsReason || busy}>
          {busy ? 'กำลังส่ง…' : picked ? `${onTask && picked.effect === 'cancel' ? 'ยืนยันยกเลิกงาน' : 'ส่งคำตอบ'}: ${picked.title}` : choice === NONE ? 'ส่งให้หาทางเลือกใหม่' : 'เลือกหนึ่งข้อก่อน'}
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}
