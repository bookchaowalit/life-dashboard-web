/** Navigation for the unified shell. `href` is internal for migrated modules and external for legacy apps. */
export interface ModuleLink {
  id: string;
  label: string;
  description: string;
  href: string;
  migrated: boolean;
  /** Kept in code but left out of navigation and the home page until its backend is deployed. */
  hidden?: boolean;
}

export const MODULES: ModuleLink[] = [
  { id: 'tasks', label: 'วันนี้/งาน', description: 'งานวันนี้ เกินกำหนด กำลังทำ เสร็จล่าสุด และเปลี่ยนสถานะงาน', href: '/tasks', migrated: true },
  { id: 'goals', label: 'เป้าหมาย', description: 'เป้าหมาย ความคืบหน้า และงานของแต่ละเป้าหมาย (อ่านอย่างเดียว)', href: '/goals', migrated: true },
  { id: 'habits', label: 'นิสัย', description: 'สตรีค บันทึกสัปดาห์นี้ และบันทึกวันนี้', href: '/habits', migrated: true },
  { id: 'decisions', label: 'การตัดสินใจ', description: 'การตัดสินใจที่ยังเปิดอยู่และประวัติ (อ่านอย่างเดียว)', href: '/decisions', migrated: true },
  { id: 'revenue', label: 'รายได้', description: 'ยอดรายได้ต่อสกุลเงิน รายการล่าสุด และใบแจ้งหนี้ที่ค้าง (อ่านอย่างเดียว)', href: '/revenue', migrated: true },
  { id: 'crm', label: 'ลูกค้า (CRM)', description: 'ดีลแต่ละขั้น งานติดตาม และลูกค้า (อ่านอย่างเดียว)', href: '/crm', migrated: true },
  { id: 'owner-cash', label: 'เงินสดเจ้าของ', description: 'เงินสดที่เจ้าของใช้ได้ต่อเดือน แยกตามสายรายได้ เทียบเป้า 100,000 บาท (อ่านอย่างเดียว)', href: '/owner-cash', migrated: true },
  { id: 'income', label: 'ช่องทางหารายได้', description: 'ทุกสายหาเงินที่ลงมือแล้ว เงินเข้าจริง ชั่วโมง และประเภทรายได้ 140 แบบ (อ่านอย่างเดียว)', href: '/income', migrated: true },
  { id: 'finance', label: 'การเงิน', description: 'บัญชี รายการ งบ subscription หนี้ การลงทุน และภาษี (อ่านอย่างเดียว)', href: '/finance', migrated: true },
  { id: 'life', label: 'ภาพรวมชีวิต', description: 'เป้าหมายที่เลือกเองแยก 7 หมวด ขั้นถัดไป หลักฐาน ภาระงาน และสมดุลเวลา (อ่านอย่างเดียว)', href: '/life', migrated: true },
  { id: 'projects', label: 'โปรเจกต์', description: 'โปรเจกต์ที่เปิดอยู่ ความคืบหน้า และงานย่อยที่ติดขัด (อ่านอย่างเดียว)', href: '/projects', migrated: true },
  { id: 'analysis', label: 'วิเคราะห์ระบบ (BA/SA)', description: 'ความต้องการ แบบระบบ แผนภาพ การอนุมัติ และการตามรอยถึงโค้ดกับผลทดสอบ', href: '/analysis', migrated: true },
  { id: 'operating', label: 'รอบทำงาน', description: 'รอบทำงานปัจจุบัน งานที่รับปาก KPI และการทบทวนล่าสุด (อ่านอย่างเดียว)', href: '/operating', migrated: true },
  { id: 'roles', label: 'บทบาทและทักษะ', description: 'บทบาทที่ทำอยู่ ทักษะที่กำลังเรียนและฝึก และบันทึกการเรียนรู้ (อ่านอย่างเดียว)', href: '/roles', migrated: true },
  { id: 'content', label: 'คอนเทนต์', description: 'แผนคอนเทนต์ แคมเปญ และชิ้นที่เผยแพร่ล่าสุด (อ่านอย่างเดียว)', href: '/content', migrated: true },
  { id: 'offers', label: 'ข้อเสนอขาย', description: 'สินค้าและบริการ ราคา และช่องทางที่วางขาย (อ่านอย่างเดียว)', href: '/offers', migrated: true },
  { id: 'opportunities', label: 'โอกาสธุรกิจ', description: 'โอกาสที่กำลังหาข้อมูล ทดสอบ และลงมือ (อ่านอย่างเดียว)', href: '/opportunities', migrated: true },
  { id: 'time', label: 'เวลา', description: 'เวลาที่ใช้วันนี้ สัปดาห์นี้ และแยกตามเรื่อง (อ่านอย่างเดียว)', href: '/time', migrated: true },
  { id: 'learning', label: 'การเรียนรู้', description: 'โจทย์ฝึกวันนี้ ผล 30 วัน และประวัติ (อ่านอย่างเดียว)', href: '/learning', migrated: true },
  { id: 'health', label: 'สุขภาพ', description: 'ค่าล่าสุดของตัวชี้วัดสุขภาพแต่ละตัว (อ่านอย่างเดียว)', href: '/health', migrated: true },
  { id: 'diary', label: 'บันทึก', description: 'บันทึกประจำวัน บทเรียน และไอเดียล่าสุด (อ่านอย่างเดียว)', href: '/diary', migrated: true },
  { id: 'production', label: 'งานผลิต', description: 'คลังไฟล์ ส่งต่อข้ามเครื่องมือ ตรวจงาน ส่งมอบ', href: '/production', migrated: true, hidden: true },
  { id: 'learn', label: 'เรียน Security', description: 'หลักสูตร Auth Engineering 20 บท แผนภาพทีละขั้น ห้องทดลอง และ quiz ที่บันทึกผลเข้า learning', href: '/learn', migrated: true },
  { id: 'expertise', label: 'ความเชี่ยวชาญ', description: 'สิ่งที่ควรเรียนต่อ ตารางความสามารถ บทเรียนพร้อมแบบทดสอบ และใบรับรอง', href: '/learn/expertise', migrated: true },
  { id: 'university', label: 'มหาวิทยาลัยส่วนตัว', description: 'ผังวิชา 13 ศาสตร์ บทเรียน แบบทดสอบ ห้องทดลองจำลอง และงานวิจัย', href: '/learn/university', migrated: true },
  { id: 'economy', label: 'เงินโลกไหลไปไหน', description: 'เงินย้ายระหว่างประเทศ สินทรัพย์ อุตสาหกรรม และแพลตฟอร์ม พร้อมสาเหตุที่ตรวจแล้วและผลต่อธุรกิจของเรา (อ่านอย่างเดียว)', href: '/economy', migrated: true },
  { id: 'technology', label: 'ผลงานตามเทคโนโลยี', description: 'สาขาที่มีผลงานพิสูจน์แล้ว สาขาที่ยังขาด และความพร้อมของแต่ละงาน (อ่านอย่างเดียว)', href: '/technology', migrated: true },
  { id: 'knowledge', label: 'คลังความรู้', description: 'ค้นเอกสารและความสัมพันธ์', href: '/knowledge', migrated: true },
  { id: 'cloud', label: 'คลาวด์', description: 'ผู้ให้บริการ ค่าใช้จ่าย และทรัพยากร (อ่านอย่างเดียว)', href: '/cloud', migrated: true, hidden: true },
  { id: 'ai-usage', label: 'AI Usage', description: 'โควตา Claude และ Codex ค่าสมาชิก และเตือนก่อนรีเซ็ต', href: '/ai-usage', migrated: true, hidden: true },
  { id: 'accounts', label: 'บัญชี', description: 'บัญชีทุกแพลตฟอร์มและสถานะ (อ่านอย่างเดียว)', href: '/accounts', migrated: true },
  { id: 'integrations', label: 'แอปและ API', description: 'แอปภายนอกที่เชื่อมแล้วและที่วางแผนไว้ (อ่านอย่างเดียว)', href: '/integrations', migrated: true },
  { id: 'saas', label: 'SaaS ฟรี', description: 'แคตตาล็อกบริการ free tier และ starter stacks (อ่านอย่างเดียว)', href: '/saas', migrated: true },
  { id: 'video', label: 'วิดีโอ', description: 'Video Studio (ยังเปิดในแอปเดิม)', href: 'http://127.0.0.1:3400', migrated: false },
];

/** Modules shown in navigation and on the home page. */
export const VISIBLE_MODULES: ModuleLink[] = MODULES.filter((module) => !module.hidden);
