/** Navigation groups for the shell: every visible module belongs to exactly one group (tests/shell-nav.test.tsx). */
import { type ModuleLink, VISIBLE_MODULES } from './modules';

export interface NavGroup { id: string; label: string; blurb: string; ids: string[] }

export const NAV_GROUPS: NavGroup[] = [
  { id: 'daily', label: 'ชีวิตประจำวัน', blurb: 'งานวันนี้ นิสัย เวลา สุขภาพ และบันทึก', ids: ['tasks', 'habits', 'time', 'health', 'diary'] },
  { id: 'plan', label: 'เป้าหมายและการวางแผน', blurb: 'เป้าหมาย รอบทำงาน โปรเจกต์ และการตัดสินใจ', ids: ['life', 'goals', 'operating', 'projects', 'analysis', 'decisions'] },
  { id: 'money', label: 'เงินและรายได้', blurb: 'รายได้ เงินสดที่ใช้ได้ และภาพรวมการเงิน', ids: ['revenue', 'income', 'owner-cash', 'finance'] },
  { id: 'business', label: 'ธุรกิจและการขาย', blurb: 'ลูกค้า ข้อเสนอขาย โอกาส ทิศของตลาด และคอนเทนต์', ids: ['crm', 'offers', 'opportunities', 'economy', 'content'] },
  { id: 'grow', label: 'เรียนรู้และพัฒนาตัวเอง', blurb: 'หลักสูตร โจทย์ฝึก ทักษะ และคลังความรู้', ids: ['university', 'learn', 'expertise', 'learning', 'roles', 'technology', 'knowledge'] },
  { id: 'system', label: 'ระบบและบัญชี', blurb: 'บัญชีแพลตฟอร์ม แอปที่เชื่อม และเครื่องมือ', ids: ['accounts', 'integrations', 'saas', 'video'] },
];

/** Modules used most, shown first on the home page. */
export const QUICK_IDS = ['tasks', 'habits', 'goals', 'learn'];

export type GroupedModules = Array<NavGroup & { modules: ModuleLink[] }>;

/** Visible modules grouped in menu order; a module missing from every group lands in the last group. */
export function groupedModules(modules: ModuleLink[] = VISIBLE_MODULES): GroupedModules {
  const placed = new Set(NAV_GROUPS.flatMap((g) => g.ids));
  const groups = NAV_GROUPS.map((g) => ({ ...g, modules: g.ids.map((id) => modules.find((m) => m.id === id)).filter((m): m is ModuleLink => Boolean(m)) }));
  const rest = modules.filter((m) => !placed.has(m.id));
  if (rest.length) groups[groups.length - 1].modules.push(...rest);
  return groups.filter((g) => g.modules.length);
}

const READ_ONLY = /\s*\(อ่านอย่างเดียว\)\s*$/;

/** Description without the trailing "(อ่านอย่างเดียว)", which the UI shows as a tag instead. */
export function describe(module: ModuleLink): { text: string; readOnly: boolean } {
  return { text: module.description.replace(READ_ONLY, ''), readOnly: READ_ONLY.test(module.description) };
}
