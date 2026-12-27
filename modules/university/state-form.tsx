'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useState, useTransition } from 'react';
import type { CourseState } from '@/lib/university';

/** Begin, finish or reopen a course. Finishing asks for the three things the curriculum asks for. */
export function StateForm({ course, state, ready }: { course: string; state: CourseState; ready: boolean }) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState({ explained: false, practised: false, link: '' });
  const busy = sending || refreshing;
  const complete = done.explained && done.practised && done.link.trim().length >= 10;

  async function send(next: CourseState) {
    if (busy) return;
    setSending(true);
    setError(null);
    try {
      const response = await fetch('/api/owner/learning/university', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ course, state: next, ...(next === 'finished' ? done : {}) }),
      });
      if (response.ok) startRefresh(() => router.refresh());
      else setError(response.status === 401 ? 'หมดเวลาเข้าสู่ระบบ เข้าสู่ระบบใหม่แล้วลองอีกครั้ง' : 'บันทึกไม่สำเร็จ ลองอีกครั้ง');
    } catch { setError('ติดต่อเว็บไม่ได้ ลองอีกครั้ง'); } finally { setSending(false); }
  }

  return (
    <div className="uni-state">
      {state === 'none' && (
        <>
          <button type="button" className="exp-button" disabled={busy} onClick={() => send('studying')}>{busy ? 'กำลังบันทึก' : 'เริ่มเรียนวิชานี้'}</button>
          {!ready && <p className="exp-muted">ยังมีวิชาที่ควรเรียนก่อน ถ้ารู้เรื่องนั้นอยู่แล้วเริ่มได้เลย</p>}
        </>
      )}
      {state === 'studying' && (
        <form onSubmit={(event: FormEvent) => { event.preventDefault(); if (complete) void send('finished'); }}>
          <p><strong>กำลังเรียนอยู่</strong> จบวิชาเมื่อครบสามข้อนี้</p>
          <label className="uni-check"><input type="checkbox" checked={done.explained} onChange={(e) => setDone((d) => ({ ...d, explained: e.target.checked }))} />อธิบายให้คนอื่นฟังได้โดยไม่ดูโน้ต</label>
          <label className="uni-check"><input type="checkbox" checked={done.practised} onChange={(e) => setDone((d) => ({ ...d, practised: e.target.checked }))} />ทำแบบฝึกหัดท้ายบทถูกอย่างน้อย 80%</label>
          <label className="uni-link"><span>เรื่องนี้เชื่อมกับวิชาอื่นอย่างไร (อย่างน้อย 10 ตัวอักษร)</span>
            <textarea rows={3} maxLength={400} value={done.link} onChange={(e) => setDone((d) => ({ ...d, link: e.target.value }))} /></label>
          <div className="uni-row">
            <button type="submit" className="exp-button" disabled={!complete || busy}>{busy ? 'กำลังบันทึก' : 'จบวิชานี้'}</button>
            <button type="button" className="uni-quiet" disabled={busy} onClick={() => send('none')}>พักไว้ก่อน</button>
          </div>
        </form>
      )}
      {state === 'finished' && (
        <div className="uni-row"><strong className="exp-held">จบแล้ว</strong><button type="button" className="uni-quiet" disabled={busy} onClick={() => send('studying')}>เปิดเรียนใหม่</button></div>
      )}
      {error && <p className="exp-error" role="alert">{error}</p>}
    </div>
  );
}
