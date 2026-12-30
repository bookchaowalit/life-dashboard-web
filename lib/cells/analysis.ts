/** Analysis cell (platform-analysis-api): reads for the BA and SA pages, and the writes of the owner. Server only. */
import type { AiRun, Artifact, Baseline, DocumentData, Evidence, Impact, ItemData, Link, Project, Review, Revision, Share, Trace, WorkspaceData } from '@/lib/analysis/types';
import { CellClient, type CellRecord } from './cell-client';
import { type CellConfig, CellError, cellRequest, type Env, type FetchLike, load, type Loaded, resolveCell } from './core';

/** Answers of the cell that the reader can act on. Any other text of the cell stays on the server. */
const REASONS: Record<string, string> = {
  version_conflict: 'มีคนแก้รายการนี้ไปแล้ว รีเฟรชแล้วดูฉบับล่าสุดก่อน',
  acceptance_missing: 'ต้องมีเกณฑ์รับงานก่อนอนุมัติ',
  note_missing: 'บอกด้วยว่าต้องแก้อะไร',
  retired: 'รายการนี้เลิกใช้แล้ว',
  nothing_approved: 'ยังไม่มีรายการที่อนุมัติ จึงยังทำ Baseline ไม่ได้',
  nothing_to_work_on: 'ยังไม่มีข้อมูลให้ AI อ่าน เพิ่มคำขอตั้งต้นหรือเขียนคำสั่งก่อน',
  ai_not_configured: 'ยังไม่ได้เปิดใช้ AI บนระบบนี้',
  ai_unreachable: 'ติดต่อ AI ไม่ได้ ลองใหม่อีกครั้ง',
  ai_private_data_off: 'ข้อมูลลูกค้ายังส่งให้ AI ไม่ได้ จนกว่าเจ้าของจะอนุญาตผู้ให้บริการ AI',
  ai_busy: 'AI มีคนใช้เยอะ รอสักครู่แล้วลองใหม่',
  ai_budget: 'ใช้งบ AI ของวันนี้หมดแล้ว',
  ai_refused: 'AI ไม่รับงานนี้ ลองใหม่อีกครั้ง',
  ai_answer_too_long: 'คำตอบของ AI ยาวเกินไป เลือกรายการให้น้อยลงแล้วลองใหม่',
  invalid_answer: 'AI ตอบมาไม่ถูกรูปแบบ ลองใหม่อีกครั้ง',
  already_closed: 'ผลนี้ตัดสินไปแล้ว',
  already_exists: 'มีรายการนี้อยู่แล้ว',
  not_allowed: 'ลิงก์นี้ทำสิ่งนี้ไม่ได้',
  too_many: 'วันนี้ส่งครบจำนวนแล้ว ลองใหม่พรุ่งนี้',
};
const KNOWN = new Set(Object.keys(REASONS));
export const analysisReason = (error: CellError): string | null => (error.reason ? REASONS[error.reason] ?? null : null);

const READ_TIMEOUT = 20_000; // the cell and its database may both be asleep
const AI_TIMEOUT = 140_000;

export type Options = { fetch?: FetchLike };
const config = (env: Env, options: Options = {}, timeoutMs = READ_TIMEOUT): CellConfig =>
  resolveCell('analysis', env, { ...(options.fetch ? { fetch: options.fetch } : {}), timeoutMs });
const as = <T>(value: unknown) => value as T;
const whole = (row: CellRecord) => as<Artifact>(row);

export function loadAnalysisProjects(env: Env, options: Options = {}): Promise<Loaded<Project[]>> {
  return load('analysis', async () => as<Project[]>(await new CellClient(config(env, options)).list('projects', {}, 'desc')));
}

export function loadAnalysisWorkspace(env: Env, projectId: number, options: Options = {}): Promise<Loaded<WorkspaceData | null>> {
  return load('analysis', async () => {
    const cell = config(env, options);
    try {
      const [trace, items] = await Promise.all([
        cellRequest(cell, 'GET', `/v1/projects/${projectId}/trace`),
        new CellClient(cell).list('artifacts', { project_id: projectId }),
      ]);
      return { trace: as<Trace>(trace), items: items.map(whole) };
    } catch (error) {
      if (error instanceof CellError && error.code === 'not_found') return null;
      throw error;
    }
  });
}

export function loadAnalysisItem(env: Env, projectId: number, itemId: number, options: Options = {}): Promise<Loaded<ItemData | null>> {
  return load('analysis', async () => {
    const cell = config(env, options);
    const client = new CellClient(cell);
    const [project, item] = await Promise.all([client.get('projects', projectId), client.get('artifacts', itemId)]);
    if (!project || item?.project_id !== projectId) return null;
    const [others, outgoing, incoming, evidence, reviews, revisions, impact] = await Promise.all([
      client.list('artifacts', { project_id: projectId }),
      client.list('links', { from_id: itemId }), client.list('links', { to_id: itemId }),
      client.list('evidence', { artifact_id: itemId }),
      client.list('reviews', { artifact_id: itemId }, 'desc'), client.list('revisions', { artifact_id: itemId }, 'desc'),
      cellRequest(cell, 'GET', `/v1/artifacts/${itemId}/impact`),
    ]);
    return {
      project: as<Project>(project), item: whole(item),
      others: others.map(whole).map(({ id, key, title, kind, status, content_version }) => ({ id, key, title, kind, status, content_version })),
      links: as<Link[]>([...outgoing, ...incoming]), evidence: as<Evidence[]>(evidence), reviews: as<Review[]>(reviews),
      revisions: as<Revision[]>(revisions), impact: as<Impact>(impact),
    };
  });
}

export function loadAnalysisDocument(env: Env, projectId: number, name: string, approvedOnly: boolean, options: Options = {}): Promise<Loaded<DocumentData>> {
  return load('analysis', async () => as<DocumentData>(await cellRequest(config(env, options), 'GET',
    `/v1/projects/${projectId}/documents/${encodeURIComponent(name)}`, { params: [['approved_only', String(approvedOnly)]] })));
}

export function loadAnalysisRuns(env: Env, projectId: number, options: Options = {}): Promise<Loaded<{ configured: boolean; runs: AiRun[] }>> {
  return load('analysis', async () => {
    const cell = config(env, options);
    const [status, runs] = await Promise.all([cellRequest(cell, 'GET', '/v1/ai/status'), new CellClient(cell).list('ai-runs', { project_id: projectId }, 'desc')]);
    return { configured: status?.configured === true, runs: as<AiRun[]>(runs) };
  });
}

export function loadAnalysisHandover(env: Env, projectId: number, options: Options = {}): Promise<Loaded<{ shares: Share[]; baselines: Baseline[] }>> {
  return load('analysis', async () => {
    const client = new CellClient(config(env, options));
    const [shares, baselines] = await Promise.all([
      client.list('shares', { project_id: projectId }, 'desc'), client.list('baselines', { project_id: projectId }, 'desc')]);
    return {
      shares: shares.map((s) => ({ id: s.id, label: s.label, can_submit: s.can_submit, can_approve: s.can_approve, expires_at: s.expires_at, revoked_at: s.revoked_at })),
      baselines: as<Baseline[]>(baselines),
    };
  });
}

/** One request that may change something; REASONS decides which answers of the cell may be shown. */
export function analysisCall(env: Env, method: string, path: string, body?: unknown, options: Options & { ai?: boolean } = {}): Promise<any> {
  return cellRequest(config(env, options, options.ai ? AI_TIMEOUT : READ_TIMEOUT), method, path, { body, reasons: KNOWN });
}
