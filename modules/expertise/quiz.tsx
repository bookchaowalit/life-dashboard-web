'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState, useTransition } from 'react';
import type { Marked, QuizSheet } from '@/lib/expertise';

type Result = Marked & { saved: boolean };
const SHOWN = ['ก', 'ข', 'ค', 'ง'];

/**
 * One sheet of a lesson's quiz. The browser never has the key: the server marks the whole sheet once, names the
 * wrong questions, and sends the answers only after a pass. A new try is a new sheet in a new order.
 */
export function Quiz({ sheet, lessonHref, endpoint = '/api/owner/learning/expertise', passedNote }: { sheet: QuizSheet; lessonHref: string; endpoint?: string; passedNote?: string }) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const outcome = useRef<HTMLDivElement>(null);
  const left = sheet.questions.length - Object.keys(answers).length;

  useEffect(() => { if (result) outcome.current?.focus(); }, [result]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (sending || result) return;
    setSending(true);
    setError(null);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: sheet.slug, bank: sheet.bank, answers }),
      });
      const body = await response.json().catch(() => null);
      if (response.ok && body) setResult(body as Result);
      else if (response.status === 409) setError('ข้อสอบชุดนี้ถูกแก้ไขระหว่างที่ทำ กดเริ่มชุดใหม่');
      else if (response.status === 401) setError('หมดเวลาเข้าสู่ระบบ เข้าสู่ระบบใหม่แล้วทำอีกครั้ง');
      else setError('ตรวจคำตอบไม่สำเร็จ คำตอบยังอยู่ ลองส่งอีกครั้ง');
    } catch {
      setError('ติดต่อเว็บไม่ได้ คำตอบยังอยู่ ลองส่งอีกครั้ง');
    } finally { setSending(false); }
  }

  const restart = () => startRefresh(() => router.refresh());
  const numberOf = (id: string) => sheet.questions.findIndex((q) => q.id === id) + 1;

  return (
    <form className="exp-quiz" onSubmit={send}>
      {result && (
        <div className={result.passed ? 'exp-outcome is-passed' : 'exp-outcome'} ref={outcome} tabIndex={-1}>
          <h2>{result.passed ? `ผ่านรอบฝึก ถูก ${result.right} จาก ${result.total} ข้อ` : `ยังไม่ผ่าน ถูก ${result.right} จาก ${result.total} ข้อ`}</h2>
          {result.passed
            ? passedNote ? <p>{passedNote}</p> : <p>ผลนี้เป็นการฝึก ระดับความสามารถยังไม่เปลี่ยน ถ้าจะใช้เป็นหลักฐาน ให้ทำชุดจริงในเทอร์มินัลด้วย <code>{`expertise.py quiz start ${sheet.slug}`}</code> แล้วยืนยันเอง เฉลยอยู่ใต้แต่ละข้อ</p>
            : <p>{`ข้อที่ผิด: ${result.wrong.map(numberOf).sort((a, b) => a - b).join(', ')} กลับไปอ่านบทเรียนแล้วเริ่มชุดใหม่ เฉลยจะแสดงเมื่อผ่าน`}</p>}
          {!result.saved && <p>บันทึกผลฝึกครั้งนี้ไม่สำเร็จ คะแนนจะไม่ขึ้นในหน้ารวม</p>}
          <div className="exp-actions">
            <button type="button" className="exp-button" onClick={restart} disabled={refreshing}>{refreshing ? 'กำลังเตรียมชุดใหม่' : 'เริ่มชุดใหม่'}</button>
            <Link href={lessonHref}>กลับไปบทเรียน</Link>
          </div>
        </div>
      )}
      {sheet.questions.map((q, i) => {
        const review = result?.review?.find((r) => r.id === q.id);
        const wrong = result?.wrong.includes(q.id);
        return (
          <fieldset key={q.id} disabled={Boolean(result) || sending}>
            <legend><span className="exp-number">{i + 1}</span>{q.prompt}</legend>
            {q.choices.map((c, n) => (
              <label key={c.id} className={review?.answer === c.id ? 'is-answer' : undefined}>
                <input type="radio" name={q.id} value={c.id} checked={answers[q.id] === c.id} onChange={() => setAnswers((a) => ({ ...a, [q.id]: c.id }))} />
                <span>{`${SHOWN[n]}. ${c.text}`}{review?.answer === c.id && <strong>{' · คำตอบที่ถูก'}</strong>}</span>
              </label>
            ))}
            {result && <p className={wrong ? 'exp-mark is-wrong' : 'exp-mark'}>{wrong ? 'ผิด' : 'ถูก'}{review && <span>{` · ${review.explanation}`}</span>}</p>}
          </fieldset>
        );
      })}
      {!result && (
        <div className="exp-submit">
          <button type="submit" className="exp-button" disabled={left > 0 || sending}>{sending ? 'กำลังตรวจ' : 'ส่งคำตอบ'}</button>
          <span className="exp-muted" role="status">{left > 0 ? `เหลืออีก ${left} ข้อ` : 'ตอบครบแล้ว ส่งได้ครั้งเดียวต่อชุด'}</span>
        </div>
      )}
      {error && (
        <div className="exp-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={restart} disabled={refreshing}>เริ่มชุดใหม่</button>
        </div>
      )}
    </form>
  );
}
