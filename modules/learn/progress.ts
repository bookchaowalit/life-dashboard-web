/** Per-browser progress (instant, offline) mirrored to the learning cell through /api/owner/learning/progress. */
const LAST = 'seclab:last';
export const quizKey = (slug: string) => `seclab:quiz:${slug}`;
const atKey = (slug: string) => `seclab:quiz-at:${slug}`;

export type Answers = Record<string, number>;
export type Progress = { done: number; right: number; total: number; savedAt?: string | null };

export function remember(slug: string) {
  try { localStorage.setItem(LAST, slug); } catch {}
}

export function lastVisited(): string | null {
  try { return localStorage.getItem(LAST); } catch { return null; }
}

export function readAnswers(slug: string): Answers {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(quizKey(slug)) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Answers) : {};
  } catch { return {}; }
}

/** True when this browser can keep answers; without it the page must not sync (it would send an empty set). */
export function storageWorks(): boolean {
  try {
    localStorage.setItem('seclab:probe', '1');
    localStorage.removeItem('seclab:probe');
    return true;
  } catch { return false; }
}

/** When this browser last changed its answers (ISO), or null. */
export function localAt(slug: string): string | null {
  try { return localStorage.getItem(atKey(slug)); } catch { return null; }
}

/** Mark this browser's answers as changed now (compared with the cell's saved_at). */
export function touch(slug: string) {
  try { localStorage.setItem(atKey(slug), new Date().toISOString()); } catch {}
}

/** Take the cell's answers when this browser has none or older ones (another device answered later). */
export function seedAnswers(slug: string, saved: Answers, savedAt: string | null) {
  try {
    const local = localStorage.getItem(quizKey(slug));
    const localAt = localStorage.getItem(atKey(slug));
    const newer = !local || (savedAt !== null && (!localAt || savedAt > localAt));
    if (newer && (Object.keys(saved).length || local)) {
      localStorage.setItem(quizKey(slug), JSON.stringify(saved));
      if (savedAt) localStorage.setItem(atKey(slug), savedAt);
    }
  } catch {}
}

export function score(answers: Answers, key: number[]): Progress {
  const valid = Object.entries(answers).filter(([i, a]) => {
    const n = Number(i);
    return Number.isInteger(n) && n >= 0 && n < key.length && Number.isInteger(a);
  });
  return { done: valid.length, right: valid.filter(([i, a]) => key[Number(i)] === a).length, total: key.length };
}

export async function pushAnswers(slug: string, answers: Answers, keepalive = false): Promise<boolean> {
  try {
    const response = await fetch('/api/owner/learning/progress', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, answers }), keepalive,
    });
    return response.ok;
  } catch { return false; }
}
