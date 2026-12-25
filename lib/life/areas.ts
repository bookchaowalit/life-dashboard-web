/**
 * The seven areas of the life overview (/life). A goal's area comes from its primary portfolio context
 * (goals cell, goal-context-links). The context ids are listed here because the projects cell, which owns their
 * names, may be unreadable; the weekly review job (hub life_review.py) holds the same list by name.
 * A context that is not listed shows as "ยังไม่จัดหมวด", never as a guess.
 */
export const AREAS = [
  { id: 'career', label: 'งานและอาชีพ' },
  { id: 'business', label: 'ธุรกิจ' },
  { id: 'learning', label: 'การเรียนรู้' },
  { id: 'creative', label: 'งานสร้างสรรค์' },
  { id: 'health', label: 'สุขภาพ' },
  { id: 'relationships', label: 'ความสัมพันธ์' },
  { id: 'lifestyle', label: 'ไลฟ์สไตล์และชีวิตส่วนตัว' },
] as const;
export type AreaId = (typeof AREAS)[number]['id'];

const CONTEXTS: Record<AreaId, number[]> = {
  career: [24, 49, 50],
  business: [19, 20, 21, 22, 23, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 39, 44, 45, 46, 47, 48, 51, 52,
    54, 55, 56, 57, ...Array.from({ length: 27 }, (_, i) => 70 + i), 1000000, 1000001],
  learning: [5, 6, 7, 8, 9, 11, 62, 64, 65, 67, 68, 69],
  creative: [12, 14, 38, 42],
  health: [2, 3, 60, 61],
  relationships: [1000002],
  lifestyle: [1, 4, 10, 13, 15, 16, 17, 18, 40, 41, 43, 53, 58, 59, 63, 66],
};
const BY_CONTEXT = new Map(AREAS.flatMap((a) => CONTEXTS[a.id].map((id) => [id, a.id] as const)));

export const areaOfContext = (id: unknown): AreaId | null => BY_CONTEXT.get(Number(id)) ?? null;

/**
 * Personal money (17, 53), health and relationships: facts only, never a suggestion. The owner decides these alone.
 * A goal without a known area may be about any of them, so it is not suggested either.
 */
const PERSONAL_MONEY = new Set([17, 53]);
export function ownerOnlyContext(id: unknown): boolean {
  const area = areaOfContext(id);
  return area === null || area === 'health' || area === 'relationships' || PERSONAL_MONEY.has(Number(id));
}
