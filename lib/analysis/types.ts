/** What the analysis cell answers, as the pages use it. Types only, so client components may import this file. */

export interface Project {
  id: number; version: number; name: string; slug: string; kind: string; client_name: string | null; summary: string | null; status: string;
  stage: string; goal_id: number | null; project_ref: number | null; repo: string | null; live_url: string | null; updated_at: string;
}
export interface Artifact {
  id: number; version: number; project_id: number; key: string; kind: string; title: string; format: string; body: string | null; acceptance: string | null;
  priority: string | null; status: string; source: string | null; origin: string; client_visible: boolean; change_note: string | null;
  data: Record<string, unknown> | null; content_version: number; approved_version: number; updated_at: string;
}
export interface Link { id: number; from_id: number; to_id: number; relation: string; note: string | null; from_version: number; to_version: number }
export interface Evidence { id: number; artifact_id: number; kind: string; ref: string; title: string | null; url: string | null; state: string; origin: string; artifact_version: number }
export interface Review { id: number; artifact_version: number; decision: string; reviewer: string; reviewer_kind: string; note: string | null; created_at: string }
export interface Revision { id: number; content_version: number; title: string; format: string; body: string | null; acceptance: string | null; change_note: string | null; created_at: string }
export interface MatrixRow {
  id: number; key: string; title: string; kind: string; status: string; priority: string | null; stage: string; sources: number[]; designs: number[]; tests: number[];
  evidence: number[]; stale_evidence: number; suspect_links: number;
}
export interface Finding { code: string; severity: string; id: number; key: string; title: string }
export interface Trace {
  project: Project; matrix: MatrixRow[]; coverage: Record<string, number>; findings: Finding[];
  readiness: Array<{ phase: string; gate: string; needed: string[]; missing: string[]; approved: string[]; ready: boolean }>;
}
export interface Impact { artifacts: Array<{ id: number; key: string; title: string; kind: string; status: string; distance: number }>; evidence: Evidence[] }
export interface DocumentItem {
  id: number; key: string; kind: string; title: string; status: string; priority: string | null; format: string; body: string | null; acceptance: string | null;
  source: string | null; version: number;
}
export interface DocumentRow {
  id: number; key: string; title: string; status: string; priority: string | null; stage: string; sources: string[]; designs: string[]; tests: string[];
  evidence: Array<{ kind: string; ref: string; title: string | null; url: string | null; state: string }>;
}
export interface DocumentData {
  document: string; title: string; project: { name: string; slug: string; client_name: string | null; summary: string | null };
  approved_only: boolean; approved: boolean; sections: Array<{ title: string; items: DocumentItem[] }>; empty: string[]; matrix: DocumentRow[];
}
export interface Baseline { id: number; name: string; note: string | null; items: Array<{ key: string; title: string; version: number }>; created_at: string }
/** Without the hash the cell keeps, which no page needs. */
export interface Share { id: number; label: string; can_submit: boolean; can_approve: boolean; expires_at: string; revoked_at: string | null }
export interface AiRun {
  id: number; role: string; instruction: string | null; status: string; model: string | null; summary: string | null; cost_usd: string | null; created_at: string;
  output: { items: Array<Record<string, any>>; left_out?: string[] };
}
export interface SharedItem {
  id: number; key: string; kind: string; title: string; format: string; body: string | null; acceptance: string | null; priority: string | null; status: string; content_version: number;
}
export interface SharedView {
  project: { name: string; summary: string | null; client_name: string | null; stage: string }; label: string; can_submit: boolean; can_approve: boolean; expires_at: string;
  items: SharedItem[]; sent: Array<{ key: string; title: string; created_at: string }>;
}

export interface WorkspaceData { trace: Trace; items: Artifact[] }
export type ItemRef = Pick<Artifact, 'id' | 'key' | 'title' | 'kind' | 'status' | 'content_version'>;
export interface ItemData {
  project: Project; item: Artifact; others: ItemRef[]; links: Link[]; evidence: Evidence[]; reviews: Review[]; revisions: Revision[]; impact: Impact;
}
