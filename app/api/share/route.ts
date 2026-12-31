/**
 * The client's side of a project link (/share#<token>). No owner session: the token is the only right, and the
 * analysis cell checks it, its end date and what it may do on every call. The token travels in the body, never in
 * an address, so it reaches no log, referrer or page view.
 */
import { type NextRequest, NextResponse } from 'next/server';

import { analysisCall, analysisReason } from '@/lib/cells/analysis';
import { failure } from '@/lib/cells/action-route';
import { CellError } from '@/lib/cells/core';
import { reasonText } from '@/lib/cells/messages';
import { whole, words } from '@/lib/analysis/ops';
import type { SharedView } from '@/lib/analysis/types';
import { guardRequest } from '@/lib/request-guard';

export const dynamic = 'force-dynamic';

const MAX_BODY = 40_000;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const WINDOW_MS = 60_000;
const PER_WINDOW = 40;

/** A small brake per address and server instance; the cell has its own daily limit per link. */
const seen = new Map<string, { since: number; count: number }>();
function tooMany(address: string, now = Date.now()): boolean {
  if (seen.size > 5000) seen.clear();
  const entry = seen.get(address);
  if (!entry || now - entry.since > WINDOW_MS) { seen.set(address, { since: now, count: 1 }); return false; }
  entry.count += 1;
  return entry.count > PER_WINDOW;
}

async function run(body: Record<string, unknown>, token: string): Promise<unknown> {
  if (body.op === 'open') return analysisCall(process.env, 'POST', '/v1/share/open', { token }) as Promise<SharedView>;
  if (body.op === 'submit') {
    return analysisCall(process.env, 'POST', '/v1/share/submit', { token, name: words(body.name, 120), title: words(body.title, 300), text: words(body.text, 10_000) });
  }
  if (body.op === 'decide') {
    return analysisCall(process.env, 'POST', '/v1/share/decide', {
      token, artifact_id: whole(body.artifact_id), content_version: whole(body.content_version), decision: words(body.decision, 40), name: words(body.name, 120),
      note: body.note ? words(body.note, 5000) : null,
    });
  }
  throw new CellError('invalid', 'analysis');
}

export async function POST(request: NextRequest) {
  const guard = guardRequest(request, process.env);
  if (!guard.ok) return failure(guard.status, guard.code, guard.message);
  if (tooMany(request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local')) return failure(429, 'busy', reasonText('busy'));
  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return failure(413, 'payload_too_large', 'ข้อความยาวเกินไป');
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('shape');
    body = parsed as Record<string, unknown>;
  } catch { return failure(400, 'invalid_body', 'รูปแบบคำขอไม่ถูกต้อง'); }
  const token = typeof body.token === 'string' ? body.token : '';
  const closed = () => failure(404, 'not_found', 'ลิงก์นี้ใช้ไม่ได้แล้ว ขอลิงก์ใหม่จากผู้ที่ส่งให้คุณ');
  if (!TOKEN.test(token)) return closed();
  try {
    return NextResponse.json({ ok: true, result: await run(body, token) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (!(error instanceof CellError)) return failure(500, 'internal_error', 'บันทึกไม่สำเร็จ');
    if (error.code === 'not_found') return closed();
    // A client never learns how our own services are set up.
    const known = analysisReason(error);
    if (known) return failure(error.status ?? 400, 'refused', known);
    if (error.code === 'invalid') return failure(400, 'invalid', 'กรอกข้อมูลไม่ครบหรือยาวเกินไป');
    return failure(503, 'unavailable', 'ระบบยังไม่พร้อม ลองใหม่อีกครั้งในอีกสักครู่');
  }
}
