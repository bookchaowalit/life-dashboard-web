'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export type Sent = { ok: true; data: Record<string, any> } | { ok: false; message: string };

/** One operation of the BA and SA workspaces. Errors come back as text that can be shown. */
export async function send(op: string, fields: Record<string, unknown>, post: typeof fetch = fetch): Promise<Sent> {
  let response: Response;
  try {
    response = await post('/api/owner/analysis', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, ...fields }), cache: 'no-store' });
  } catch { return { ok: false, message: 'ติดต่อเซิร์ฟเวอร์ไม่ได้ ข้อความที่พิมพ์ยังอยู่ ลองกดใหม่' }; }
  const data = await response.json().catch(() => null);
  return response.ok && data ? { ok: true, data } : { ok: false, message: data?.error?.message ?? 'บันทึกไม่สำเร็จ' };
}

/** Sends, then shows the page again with the new data (or goes to `then`). */
export function useSend() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(op: string, fields: Record<string, unknown>, then?: (data: Record<string, any>) => string | undefined): Promise<boolean> {
    setBusy(true); setError('');
    const result = await send(op, fields);
    setBusy(false);
    if (!result.ok) { setError(result.message); return false; }
    const next = then?.(result.data);
    if (next) router.push(next);
    else router.refresh();
    return true;
  }
  return { run, busy, error, setError };
}

export function Act({ op, fields, label, className, ask }: { op: string; fields: Record<string, unknown>; label: string; className?: string; ask?: string }) {
  const { run, busy, error } = useSend();
  return (
    <span className="cells-action">
      <button type="button" className={className} disabled={busy} onClick={() => { if (!ask || window.confirm(ask)) void run(op, fields); }}>{busy ? 'กำลังบันทึก…' : label}</button>
      {error && <small role="alert">{error}</small>}
    </span>
  );
}
