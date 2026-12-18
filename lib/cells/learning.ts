/**
 * Course progress in the learning cell. Each open chapter of the Security Lab course is one challenge
 * (challenge_type quiz, provider security-lab, challenge_key security-lab/<slug>); each day the owner
 * answers its quiz is one assignment holding the score and, in notes, the answers as JSON.
 * The server scores answers against the course's own answer key; the browser's numbers are not trusted.
 */
import { CellClient, type CellRecord } from './cell-client';
import { bangkokDate, CellError, cellRequest, type CellConfig } from './core';

export const PROVIDER = 'security-lab';
export const TRACK = 'auth-engineering';
export const challengeKey = (slug: string) => `${PROVIDER}/${slug}`;

export type Answers = Record<string, number>;
export interface QuizScore { done: number; right: number; total: number; percent: number }
export interface CourseChapter { slug: string; no: string; title: string; en: string; minutes?: number }

/** Keep only answers to real questions with a real option index. */
export function cleanAnswers(raw: unknown, key: number[], optionCounts: number[]): Answers {
  const out: Answers = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const i = Number(k);
    if (!Number.isInteger(i) || i < 0 || i >= key.length) continue;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= (optionCounts[i] ?? 0)) continue;
    out[String(i)] = v;
  }
  return out;
}

export function scoreQuiz(answers: Answers, key: number[]): QuizScore {
  const entries = Object.entries(answers);
  const right = entries.filter(([i, a]) => key[Number(i)] === a).length;
  const total = key.length;
  return { done: entries.length, right, total, percent: total ? Math.round((right / total) * 100) : 0 };
}

export interface Saved { answers: Answers; savedAt: string | null }

/** Answers (and when they were saved) from an assignment's notes; empty when the notes are not ours. */
export function savedFromNotes(notes: unknown): Saved {
  const none = { answers: {}, savedAt: null };
  if (typeof notes !== 'string' || !notes.startsWith('{')) return none;
  try {
    const parsed = JSON.parse(notes) as { source?: string; answers?: unknown; saved_at?: unknown };
    if (parsed?.source !== PROVIDER || !parsed.answers || typeof parsed.answers !== 'object' || Array.isArray(parsed.answers)) return none;
    return { answers: parsed.answers as Answers, savedAt: typeof parsed.saved_at === 'string' ? parsed.saved_at : null };
  } catch { return none; }
}

export const answersFromNotes = (notes: unknown): Answers => savedFromNotes(notes).answers;

const slugOf = (record: CellRecord) => String(record.challenge_key ?? '').slice(PROVIDER.length + 1);
/** Newest day first; within a day the lowest id, so concurrent duplicates always resolve to the same row. */
const newest = (a: CellRecord, b: CellRecord) =>
  String(b.assignment_date ?? '').localeCompare(String(a.assignment_date ?? '')) || Number(a.id) - Number(b.id);

export class LearningClient {
  private readonly cells: CellClient;
  constructor(private readonly config: CellConfig) { this.cells = new CellClient(config); }

  /** The course's challenges keyed by chapter slug. */
  async challenges(): Promise<Map<string, CellRecord>> {
    const rows = [...await this.cells.list('challenges', { challenge_type: 'quiz' })].sort((a, b) => Number(a.id) - Number(b.id));
    const out = new Map<string, CellRecord>();
    for (const row of rows) {
      if (row.provider === PROVIDER && String(row.challenge_key ?? '').startsWith(`${PROVIDER}/`) && !out.has(slugOf(row))) out.set(slugOf(row), row);
    }
    return out;
  }

  /** The newest assignment of each given challenge. */
  async latest(challengeIds: number[]): Promise<Map<number, CellRecord>> {
    const out = new Map<number, CellRecord>();
    if (!challengeIds.length) return out;
    const rows = await this.cells.list('challenge-assignments', { challenge_id: challengeIds }, 'desc');
    for (const row of [...rows].sort(newest)) if (!out.has(Number(row.challenge_id))) out.set(Number(row.challenge_id), row);
    return out;
  }

  /** Saved answers per chapter slug (newest assignment). */
  async saved(): Promise<Map<string, Saved>> {
    const challenges = await this.challenges();
    const latest = await this.latest([...challenges.values()].map((c) => Number(c.id)));
    const out = new Map<string, Saved>();
    for (const [slug, c] of challenges) {
      const a = latest.get(Number(c.id));
      if (a) out.set(slug, savedFromNotes(a.notes));
    }
    return out;
  }

  async savedAnswers(): Promise<Map<string, Answers>> {
    return new Map([...(await this.saved())].map(([slug, s]) => [slug, s.answers]));
  }

  private async ensureChallenge(chapter: CourseChapter, existing: Map<string, CellRecord>): Promise<CellRecord> {
    const found = existing.get(chapter.slug);
    if (found) return found;
    const created = await cellRequest(this.config, 'POST', '/v1/challenges', {
      body: {
        challenge_key: challengeKey(chapter.slug), track: TRACK, challenge_type: 'quiz', provider: PROVIDER,
        title: `บท ${chapter.no} ${chapter.title}`, description: chapter.en, url: `/learn/${chapter.slug}`,
        category: 'security', estimated_minutes: chapter.minutes ?? null, is_external: 0, access_model: 'local',
      },
    });
    if (!created || typeof created.id !== 'number') throw new CellError('upstream', this.config.cell.id);
    // Two first saves at once can both create one; everyone then uses the lowest id.
    return (await this.challenges()).get(chapter.slug) ?? created;
  }

  /** Records today's quiz state for one chapter: one assignment per chapter per Bangkok day. */
  async saveQuiz(chapter: CourseChapter, answers: Answers, key: number[], now: Date = new Date()): Promise<QuizScore & { status: string }> {
    const score = scoreQuiz(answers, key);
    const challenge = await this.ensureChallenge(chapter, await this.challenges());
    const today = bangkokDate(now);
    const status = score.done >= score.total ? 'completed' : 'in_progress';
    const rows = [...await this.cells.list('challenge-assignments', { challenge_id: Number(challenge.id) }, 'desc')].sort(newest);
    const todays = rows.find((row) => String(row.assignment_date ?? '').slice(0, 10) === today);
    const wasCompleted = todays?.status === 'completed';
    const body = {
      status, score_percent: score.percent,
      notes: JSON.stringify({ source: PROVIDER, answers, done: score.done, right: score.right, total: score.total, saved_at: now.toISOString() }),
      // First completion keeps its time; going back to in progress clears it.
      ...(status === 'completed' ? (wasCompleted ? {} : { completed_at: now.toISOString() }) : { completed_at: null }),
    };
    if (todays) await cellRequest(this.config, 'PATCH', `/v1/challenge-assignments/${Number(todays.id)}`, { body });
    else await cellRequest(this.config, 'POST', '/v1/challenge-assignments', {
      body: { challenge_id: Number(challenge.id), assignment_date: today, started_at: now.toISOString(), ...body },
    });
    return { ...score, status };
  }
}
