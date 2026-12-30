/**
 * What the BA and SA workspaces show: every kind of work product with its Thai name, workspace, group and starter
 * text. Plain data without server imports, so pages, client components and tests share it. The kinds themselves are
 * those of platform-analysis-api (cell.yaml).
 */
export type Workspace = 'ba' | 'sa';
export type Format = 'markdown' | 'mermaid' | 'openapi';

export interface Kind { id: string; label: string; workspace: Workspace; group: string; hint: string; format?: Format; body?: string; acceptance?: string }

const GWT = 'Given สถานการณ์เริ่มต้น\nWhen ผู้ใช้ทำอะไร\nThen ระบบต้องได้ผลอะไร';

export const KINDS: Kind[] = [
  { id: 'intake', label: 'คำขอตั้งต้น', workspace: 'ba', group: 'ค้นหาความต้องการ', hint: 'คำพูดเดิมของลูกค้าหรือเจ้าของงาน ยังไม่ตีความ' },
  { id: 'stakeholder', label: 'ผู้เกี่ยวข้อง', workspace: 'ba', group: 'ค้นหาความต้องการ', hint: 'ใครใช้ ใครตัดสินใจ ใครได้รับผล',
    body: '- บทบาท:\n- ต้องการอะไร:\n- มีอำนาจตัดสินใจเรื่อง:\n- ติดต่อผ่าน:' },
  { id: 'interview', label: 'บันทึกสัมภาษณ์', workspace: 'ba', group: 'ค้นหาความต้องการ', hint: 'คำถามและคำตอบ พร้อมวันที่', body: '- วันที่:\n- ผู้ให้ข้อมูล:\n\n## คำถามและคำตอบ\n\n1. ' },
  { id: 'pain-point', label: 'ปัญหาที่พบ', workspace: 'ba', group: 'ค้นหาความต้องการ', hint: 'ปัญหา ผลกระทบ และหลักฐาน', body: '- ปัญหา:\n- ใครเดือดร้อน:\n- เกิดบ่อยแค่ไหน:\n- หลักฐาน:' },
  { id: 'objective', label: 'เป้าหมาย', workspace: 'ba', group: 'ค้นหาความต้องการ', hint: 'ผลที่ต้องการและวิธีวัด', body: '- ผลที่ต้องการ:\n- วัดจาก:\n- ค่าปัจจุบัน:\n- ค่าเป้าหมาย:\n- ภายในวันที่:' },

  { id: 'business-case', label: 'Business Case', workspace: 'ba', group: 'วิเคราะห์ธุรกิจ', hint: 'คุ้มทำหรือไม่ และทำไมต้องทำตอนนี้',
    body: '## ปัญหาหรือโอกาส\n\n## ทางเลือก\n\n| ทางเลือก | ข้อดี | ข้อเสีย | ค่าใช้จ่าย |\n|---|---|---|---|\n| ไม่ทำอะไร | | | |\n| ทางเลือกที่ 1 | | | |\n\n## ข้อเสนอ\n' },
  { id: 'as-is', label: 'As-Is (ปัจจุบัน)', workspace: 'ba', group: 'วิเคราะห์ธุรกิจ', hint: 'ตอนนี้ทำงานกันอย่างไร', body: '## ขั้นตอนปัจจุบัน\n\n1. \n\n## จุดที่ติดขัด\n\n- ' },
  { id: 'to-be', label: 'To-Be (ที่อยากเป็น)', workspace: 'ba', group: 'วิเคราะห์ธุรกิจ', hint: 'หลังมีระบบแล้วทำงานอย่างไร', body: '## ขั้นตอนใหม่\n\n1. \n\n## สิ่งที่ดีขึ้น\n\n- ' },
  { id: 'gap', label: 'Gap (ช่องว่าง)', workspace: 'ba', group: 'วิเคราะห์ธุรกิจ', hint: 'ต่างกันตรงไหน และต้องทำอะไร', body: '| เรื่อง | ปัจจุบัน | ที่อยากเป็น | ต้องทำ |\n|---|---|---|---|\n| | | | |' },
  { id: 'feasibility', label: 'ความเป็นไปได้', workspace: 'ba', group: 'วิเคราะห์ธุรกิจ', hint: 'ทำได้จริงไหม ด้านเทคนิค เงิน เวลา กฎหมาย',
    body: '| ด้าน | ผล | เหตุผล |\n|---|---|---|\n| เทคนิค | | |\n| การเงิน | | |\n| เวลา | | |\n| กฎหมายและข้อมูลส่วนบุคคล | | |\n\n## สรุป\n' },

  { id: 'requirement', label: 'Requirement', workspace: 'ba', group: 'ความต้องการ', hint: 'ระบบต้องทำอะไร ข้อละหนึ่งเรื่อง', body: 'ระบบต้อง', acceptance: GWT },
  { id: 'user-story', label: 'User Story', workspace: 'ba', group: 'ความต้องการ', hint: 'ใคร อยากได้อะไร เพื่ออะไร', body: 'ในฐานะ \nฉันต้องการ \nเพื่อ ', acceptance: GWT },
  { id: 'nfr', label: 'NFR (คุณภาพ)', workspace: 'ba', group: 'ความต้องการ', hint: 'ความเร็ว ความปลอดภัย ความพร้อมใช้ ที่วัดเป็นตัวเลขได้', body: '- ด้าน:\n- ค่าที่ต้องได้:\n- วัดอย่างไร:', acceptance: 'Given จำนวนผู้ใช้หรือข้อมูลเท่าไร\nWhen วัดด้วยอะไร\nThen ต้องได้ไม่เกินหรือไม่น้อยกว่าเท่าไร' },
  { id: 'business-rule', label: 'กฎธุรกิจ', workspace: 'ba', group: 'ความต้องการ', hint: 'เงื่อนไขที่ต้องเป็นจริงเสมอ', body: '- กฎ:\n- ข้อยกเว้น:\n- ที่มาของกฎ:' },
  { id: 'term', label: 'คำศัพท์', workspace: 'ba', group: 'ความต้องการ', hint: 'คำที่ใช้ในงานนี้และความหมาย' },

  { id: 'process', label: 'กระบวนการ (BPMN)', workspace: 'ba', group: 'กระบวนการ', hint: 'ขั้นตอนงานเป็นแผนภาพ แบ่งเลนตามผู้รับผิดชอบ', format: 'mermaid' },

  { id: 'change-request', label: 'คำขอเปลี่ยนแปลง', workspace: 'ba', group: 'เปลี่ยนแปลงและความเสี่ยง', hint: 'ขอเปลี่ยนอะไร เพราะอะไร ลิงก์ไปที่รายการที่จะเปลี่ยน', body: '- ขอเปลี่ยน:\n- เหตุผล:\n- ผลต่อเวลาและค่าใช้จ่าย:\n- ผู้ขอ:' },
  { id: 'risk', label: 'ความเสี่ยง', workspace: 'ba', group: 'เปลี่ยนแปลงและความเสี่ยง', hint: 'อะไรอาจพลาด และจะรับมืออย่างไร', body: '- สิ่งที่อาจเกิด:\n- โอกาสเกิด:\n- ผลกระทบ:\n- วิธีรับมือ:' },
  { id: 'question', label: 'คำถามที่เปิดอยู่', workspace: 'ba', group: 'เปลี่ยนแปลงและความเสี่ยง', hint: 'เรื่องที่ยังไม่รู้คำตอบ', body: '- ถามใคร:\n- ต้องการคำตอบก่อน:' },
  { id: 'decision', label: 'การตัดสินใจ', workspace: 'ba', group: 'เปลี่ยนแปลงและความเสี่ยง', hint: 'เลือกอะไร เพราะอะไร' },

  { id: 'uat-case', label: 'กรณีทดสอบ UAT', workspace: 'ba', group: 'รับมอบงาน', hint: 'ผู้ใช้ลองทำจริงทีละขั้น', body: '## ขั้นตอน\n\n1. \n\n## ผลที่ต้องได้\n\n- ' },
  { id: 'sign-off', label: 'การรับมอบ', workspace: 'ba', group: 'รับมอบงาน', hint: 'ใครรับมอบอะไร เมื่อไร', body: '- สิ่งที่ส่งมอบ:\n- รุ่นที่รับมอบ:\n- ผู้รับมอบ:\n- ข้อที่ยังค้าง:' },

  { id: 'use-case', label: 'Use Case', workspace: 'sa', group: 'วิเคราะห์ระบบ', hint: 'ผู้ใช้ทำอะไรกับระบบ ทีละขั้น', body: '- ผู้ใช้:\n- เงื่อนไขก่อนเริ่ม:\n\n## ขั้นตอนหลัก\n\n1. \n\n## กรณีอื่น\n\n- \n\n- ผลหลังจบ:' },
  { id: 'diagram', label: 'แผนภาพ', workspace: 'sa', group: 'วิเคราะห์ระบบ', hint: 'UML, Sequence, Activity, State, ERD, C4 และอื่น ๆ', format: 'mermaid' },

  { id: 'architecture', label: 'ภาพรวม (HLD)', workspace: 'sa', group: 'สถาปัตยกรรม', hint: 'ระบบมีส่วนใหญ่อะไรบ้าง และคุยกันอย่างไร', body: '## บริบท\n\n## ส่วนประกอบหลัก\n\n## ข้อมูลไหลอย่างไร\n\n## ความปลอดภัย\n\n## การติดตั้งและดูแล\n' },
  { id: 'component', label: 'ส่วนประกอบ', workspace: 'sa', group: 'สถาปัตยกรรม', hint: 'หนึ่งส่วนของระบบ หน้าที่และขอบเขต', body: '- หน้าที่:\n- เทคโนโลยี:\n- รับข้อมูลจาก:\n- ส่งข้อมูลให้:' },
  { id: 'system', label: 'ระบบ', workspace: 'sa', group: 'สถาปัตยกรรม', hint: 'ระบบหรือ repository ในคลังสถาปัตยกรรม' },
  { id: 'capability', label: 'ความสามารถทางธุรกิจ', workspace: 'sa', group: 'สถาปัตยกรรม', hint: 'ธุรกิจทำอะไรได้ และระบบไหนรองรับ' },
  { id: 'low-level-design', label: 'แบบละเอียด (LLD)', workspace: 'sa', group: 'สถาปัตยกรรม', hint: 'โครงสร้างภายใน ขั้นตอน และกรณีผิดพลาด', body: '## โครงสร้าง\n\n## ลำดับการทำงาน\n\n## กรณีผิดพลาด\n' },
  { id: 'adr', label: 'ADR', workspace: 'sa', group: 'สถาปัตยกรรม', hint: 'ตัดสินใจเรื่องสถาปัตยกรรม พร้อมเหตุผล', body: '## บริบท\n\n## ทางเลือกที่ดูแล้ว\n\n## สิ่งที่เลือก\n\n## ผลที่ตามมา\n' },

  { id: 'entity', label: 'ข้อมูล (Data Dictionary)', workspace: 'sa', group: 'ข้อมูล', hint: 'ตารางหนึ่งตาราง ทุกช่องมีความหมาย', body: '| ช่อง | ชนิด | บังคับ | ความหมาย |\n|---|---|---|---|\n| id | bigint | ใช่ | รหัส |' },
  { id: 'data-flow', label: 'การไหลของข้อมูล', workspace: 'sa', group: 'ข้อมูล', hint: 'ข้อมูลมาจากไหน ไปไหน เก็บที่ไหน', format: 'mermaid' },

  { id: 'api', label: 'API (OpenAPI)', workspace: 'sa', group: 'API และการเชื่อมต่อ', hint: 'สัญญาของ API', format: 'openapi',
    body: 'openapi: 3.1.0\ninfo:\n  title: ชื่อ API\n  version: 1.0.0\npaths:\n  /items:\n    get:\n      summary: ดูรายการ\n      responses:\n        "200":\n          description: รายการทั้งหมด\n' },
  { id: 'integration', label: 'การเชื่อมต่อ', workspace: 'sa', group: 'API และการเชื่อมต่อ', hint: 'คุยกับระบบอื่นอย่างไร และถ้าอีกฝั่งล่มจะทำอย่างไร', body: '- จาก:\n- ไป:\n- วิธีส่ง:\n- ข้อมูลที่ส่ง:\n- ยืนยันตัวตนด้วย:\n- ถ้าส่งไม่สำเร็จ:' },

  { id: 'journey', label: 'User Journey', workspace: 'sa', group: 'UX', hint: 'ผู้ใช้เจออะไรบ้างตั้งแต่ต้นจนจบ', format: 'mermaid' },
  { id: 'screen', label: 'หน้าจอ (Wireframe)', workspace: 'sa', group: 'UX', hint: 'โครงหน้าจอและลิงก์ต้นแบบ',
    body: '```\n+----------------------------------+\n| Page title                [Save] |\n+----------------------------------+\n| List                             |\n|                                  |\n+----------------------------------+\n```\n\n- ผู้ใช้ทำอะไรได้:\n- ตอนไม่มีข้อมูล:\n- ตอนผิดพลาด:\n- ลิงก์ต้นแบบ:' },

  { id: 'test-case', label: 'กรณีทดสอบ', workspace: 'sa', group: 'ทดสอบและเอกสาร', hint: 'ขั้นตอนและผลที่ต้องได้ ลิงก์ไปที่ requirement', body: '## ขั้นตอน\n\n1. \n\n## ผลที่ต้องได้\n\n- ' },
  { id: 'document', label: 'เอกสารอื่น', workspace: 'sa', group: 'ทดสอบและเอกสาร', hint: 'เอกสารที่ไม่เข้าพวก' },
];

const BY_ID = new Map(KINDS.map((k) => [k.id, k]));
export const kindOf = (id: string): Kind | undefined => BY_ID.get(id);
export const kindLabel = (id: string): string => BY_ID.get(id)?.label ?? id;

/** The kinds of a workspace in their groups, in the order above. */
export function kindGroups(workspace: Workspace): Array<{ group: string; kinds: Kind[] }> {
  const groups = new Map<string, Kind[]>();
  for (const kind of KINDS) if (kind.workspace === workspace) groups.set(kind.group, [...(groups.get(kind.group) ?? []), kind]);
  return [...groups].map(([group, kinds]) => ({ group, kinds }));
}

/** Requirements need acceptance criteria before they can be approved. */
export const REQUIREMENT_KINDS = ['requirement', 'user-story', 'nfr'];

export const STATUS: Record<string, string> = { draft: 'ฉบับร่าง', in_review: 'รอตรวจ', changes_requested: 'ขอให้แก้', approved: 'อนุมัติแล้ว', retired: 'เลิกใช้' };
export const PRIORITY: Record<string, string> = { must: 'ต้องมี', should: 'ควรมี', could: 'มีก็ดี', wont: 'ยังไม่ทำ' };
export const ORIGIN: Record<string, string> = { human: 'คนเขียน', ai: 'AI ร่าง', client: 'ลูกค้าส่ง', import: 'นำเข้า' };
export const PROJECT_KIND: Record<string, string> = { internal: 'งานภายใน', client: 'งานลูกค้า', product: 'สินค้าของเรา', catalog: 'คลังสถาปัตยกรรม' };
export const STAGE: Record<string, string> = {
  open: 'ยังไม่เริ่ม', designed: 'ออกแบบแล้ว', in_progress: 'กำลังทำ', implemented: 'ทำเสร็จ ยังไม่มีผลทดสอบ',
  tested_in_part: 'ทดสอบบางส่วน', verified: 'ทดสอบผ่าน', failed: 'ทดสอบไม่ผ่าน',
};
export const PHASE: Record<string, string> = {
  initiation: 'เริ่มโครงการ', discovery: 'ค้นหาความต้องการ', analysis: 'วิเคราะห์ธุรกิจ', feasibility: 'ความเป็นไปได้', planning: 'วางแผน',
  requirements: 'ความต้องการ', architecture: 'สถาปัตยกรรม', design: 'ออกแบบหน้าจอ', development: 'พัฒนา', testing: 'ทดสอบ', release: 'ส่งมอบ', operation: 'ดูแลหลังส่งมอบ',
};
export const RELATION: Record<string, string> = {
  satisfies: 'ตอบโจทย์', 'derives-from': 'มาจาก', refines: 'ขยายความ', realizes: 'ทำให้เกิดจริง', implements: 'ลงมือทำ', verifies: 'ทดสอบ', describes: 'อธิบาย',
  answers: 'ตอบคำถาม', mitigates: 'ลดความเสี่ยง', impacts: 'กระทบ', 'depends-on': 'ต้องใช้', contains: 'ประกอบด้วย', exposes: 'เปิดให้ใช้', consumes: 'เรียกใช้',
  reads: 'อ่านจาก', writes: 'เขียนไปที่', supersedes: 'แทนที่',
};
export const EVIDENCE: Record<string, string> = {
  task: 'งาน (Task)', 'pull-request': 'Pull Request', commit: 'Commit', test: 'ผลทดสอบ', goal: 'เป้าหมาย', project: 'โปรเจกต์', release: 'รุ่นที่ปล่อย', document: 'เอกสาร', url: 'ลิงก์',
};
export const PROOF_STATE: Record<string, string> = { planned: 'วางแผนไว้', open: 'กำลังทำ', done: 'เสร็จ', passed: 'ผ่าน', failed: 'ไม่ผ่าน', unknown: 'ยังไม่รู้ผล' };
export const DECISION: Record<string, string> = { approved: 'อนุมัติ', changes_requested: 'ขอให้แก้', comment: 'ความเห็น' };
export const ROLE: Record<string, string> = { ba: 'AI นักวิเคราะห์ธุรกิจ (BA)', sa: 'AI นักวิเคราะห์ระบบ (SA)', reviewer: 'AI ผู้ตรวจ' };
export const SEVERITY: Record<string, string> = { high: 'สำคัญมาก', medium: 'ควรแก้', low: 'เล็กน้อย' };

/** What each finding of the completeness check means. */
export const FINDING: Record<string, string> = {
  no_acceptance: 'ยังไม่มีเกณฑ์รับงาน', vague_words: 'มีคำที่ทดสอบไม่ได้ เช่น "รวดเร็ว" "ใช้งานง่าย"', nfr_without_number: 'ข้อกำหนดคุณภาพยังไม่มีตัวเลข',
  no_source: 'ไม่รู้ว่ามาจากใครหรือเรื่องไหน', test_failed: 'ทดสอบไม่ผ่าน', no_design: 'อนุมัติแล้วแต่ยังไม่มีแบบ', no_work: 'อนุมัติแล้วแต่ยังไม่มีงานที่ลงมือทำ',
  no_test: 'อนุมัติแล้วแต่ยังไม่มีการทดสอบ', old_evidence: 'หลักฐานเป็นของเนื้อหาเก่า ต้องยืนยันใหม่', open_question: 'คำถามยังไม่มีคำตอบ', open_change: 'คำขอเปลี่ยนแปลงยังไม่ตัดสิน',
  design_not_linked: 'แบบนี้ยังไม่ผูกกับอะไรเลย', empty: 'ยังไม่มีเนื้อหา', suspect_link: 'อีกฝั่งของลิงก์เปลี่ยนไปแล้ว ต้องดูใหม่',
};

export const DOCUMENTS: Array<{ id: string; label: string; about: string }> = [
  { id: 'brd', label: 'BRD', about: 'ความต้องการทางธุรกิจ' }, { id: 'prd', label: 'PRD', about: 'ความต้องการของสินค้า' },
  { id: 'srs', label: 'SRS', about: 'ข้อกำหนดของซอฟต์แวร์' }, { id: 'frd', label: 'FRD', about: 'ข้อกำหนดของแต่ละฟังก์ชัน' },
  { id: 'sad', label: 'HLD / SAD', about: 'สถาปัตยกรรมระบบ' }, { id: 'lld', label: 'LLD', about: 'แบบละเอียด' },
  { id: 'api', label: 'API', about: 'สัญญา API และการเชื่อมต่อ' }, { id: 'data', label: 'Data Design', about: 'โครงข้อมูลและพจนานุกรม' },
  { id: 'ux', label: 'UX', about: 'เส้นทางผู้ใช้และหน้าจอ' }, { id: 'rtm', label: 'RTM', about: 'ตารางตามรอยจากความต้องการถึงผลทดสอบ' },
  { id: 'uat', label: 'UAT', about: 'การทดสอบรับมอบ' },
];

export interface DiagramType { id: string; label: string; source: string }

/** Starter diagrams. BPMN, C4 and data flow use Mermaid's own notation for the same ideas. */
export const DIAGRAMS: DiagramType[] = [
  { id: 'flowchart', label: 'Flowchart', source: 'flowchart TD\n  A([เริ่ม]) --> B[รับข้อมูล]\n  B --> C{ข้อมูลครบไหม}\n  C -->|ครบ| D[บันทึก]\n  C -->|ไม่ครบ| B\n  D --> E([จบ])' },
  { id: 'bpmn', label: 'BPMN / Swimlane', source: 'swimlane LR\n  subgraph customer[ลูกค้า]\n    start((เริ่ม))\n    send[ส่งคำขอ]\n    receive[รับผล]\n  end\n  subgraph team[ทีมงาน]\n    check[ตรวจคำขอ]\n    ok{ครบไหม}\n    work[ทำงาน]\n  end\n  start --> send --> check --> ok\n  ok -->|ไม่ครบ| send\n  ok -->|ครบ| work --> receive' },
  { id: 'use-case', label: 'UML Use Case', source: 'usecase\ndirection LR\nactor Customer("ลูกค้า")\nactor Staff("พนักงาน")\nsystemBoundary shop["ระบบ"]\n  Order("สั่งซื้อ")\n  Pay("ชำระเงิน")\n  Review("ตรวจคำสั่งซื้อ")\nend\nCustomer --> Order\nOrder ..> : include Pay\nStaff --> Review' },
  { id: 'sequence', label: 'UML Sequence', source: 'sequenceDiagram\n  actor U as ผู้ใช้\n  participant W as เว็บ\n  participant A as API\n  participant D as ฐานข้อมูล\n  U->>W: กดบันทึก\n  W->>A: POST /items\n  A->>D: เพิ่มข้อมูล\n  D-->>A: สำเร็จ\n  A-->>W: 201\n  W-->>U: บันทึกแล้ว' },
  { id: 'activity', label: 'UML Activity', source: 'flowchart TD\n  S((เริ่ม)) --> A[ตรวจสิทธิ์]\n  A --> B{มีสิทธิ์ไหม}\n  B -->|มี| C[ทำรายการ]\n  B -->|ไม่มี| D[แจ้งเตือน]\n  C --> E(((จบ)))\n  D --> E' },
  { id: 'class', label: 'UML Class', source: 'classDiagram\n  class Order {\n    +int id\n    +Date createdAt\n    +total() Money\n  }\n  class OrderItem {\n    +int quantity\n    +Money price\n  }\n  Order "1" --> "1..*" OrderItem : contains' },
  { id: 'state', label: 'UML State', source: 'stateDiagram-v2\n  [*] --> Draft\n  Draft --> InReview : ส่งตรวจ\n  InReview --> Approved : อนุมัติ\n  InReview --> Draft : ขอให้แก้\n  Approved --> [*]' },
  { id: 'er', label: 'ERD', source: 'erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER ||--|{ ORDER_ITEM : contains\n  CUSTOMER {\n    bigint id PK\n    text name\n  }\n  ORDER {\n    bigint id PK\n    bigint customer_id FK\n    text status\n  }\n  ORDER_ITEM {\n    bigint id PK\n    bigint order_id FK\n    int quantity\n  }' },
  { id: 'c4-context', label: 'C4 Context', source: 'C4Context\n  Person(user, "ผู้ใช้", "คนที่ใช้ระบบ")\n  System(app, "ระบบของเรา", "ทำอะไรให้ผู้ใช้")\n  System_Ext(mail, "ระบบอีเมล", "ส่งแจ้งเตือน")\n  Rel(user, app, "ใช้งาน", "HTTPS")\n  Rel(app, mail, "ส่งอีเมล", "API")' },
  { id: 'c4-container', label: 'C4 Container', source: 'C4Container\n  Person(user, "ผู้ใช้")\n  System_Boundary(sys, "ระบบของเรา") {\n    Container(web, "เว็บ", "Next.js", "หน้าจอ")\n    Container(api, "API", "FastAPI", "กฎและข้อมูล")\n    ContainerDb(db, "ฐานข้อมูล", "PostgreSQL", "เก็บข้อมูล")\n  }\n  Rel(user, web, "ใช้งาน", "HTTPS")\n  Rel(web, api, "เรียก", "JSON")\n  Rel(api, db, "อ่านและเขียน", "SQL")' },
  { id: 'dfd', label: 'Data Flow (DFD)', source: 'flowchart LR\n  C[ลูกค้า] -->|คำสั่งซื้อ| P1(("1. รับคำสั่งซื้อ"))\n  P1 -->|รายการ| D1[("คำสั่งซื้อ")]\n  D1 --> P2(("2. ออกใบแจ้งหนี้"))\n  P2 -->|ใบแจ้งหนี้| C' },
  { id: 'journey', label: 'User Journey', source: 'journey\n  title การสั่งซื้อครั้งแรก\n  section ค้นหา\n    เปิดเว็บ: 4: ลูกค้า\n    หาสินค้า: 3: ลูกค้า\n  section ซื้อ\n    ใส่ที่อยู่: 2: ลูกค้า\n    ชำระเงิน: 3: ลูกค้า' },
  { id: 'screen-flow', label: 'ลำดับหน้าจอ', source: 'flowchart LR\n  L[เข้าสู่ระบบ] --> H[หน้าแรก]\n  H --> I[รายการ]\n  I --> D[รายละเอียด]\n  D --> I' },
];

const START: Record<string, string> = { process: 'bpmn', 'data-flow': 'dfd', journey: 'journey', diagram: 'flowchart' };
export const diagramFor = (kind: string): DiagramType => DIAGRAMS.find((d) => d.id === (START[kind] ?? 'flowchart')) ?? DIAGRAMS[0];

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];
export interface Operation { method: string; path: string; summary: string }

function jsonOperations(source: string): Operation[] | null {
  try {
    const paths = (JSON.parse(source)?.paths ?? {}) as Record<string, Record<string, { summary?: unknown }> | null>;
    return Object.entries(paths).flatMap(([path, item]) => METHODS.filter((m) => item?.[m])
      .map((m) => ({ method: m.toUpperCase(), path, summary: String(item?.[m]?.summary ?? '') })));
  } catch { return null; }
}

/** The operations an OpenAPI text describes (JSON, or YAML in the usual layout), for a table above the source. */
export function operations(source: string): Operation[] {
  const json = jsonOperations(source);
  if (json) return json;
  const found: Operation[] = [];
  let path = '';
  let indent = 0;
  let inPaths = false;
  for (const line of source.split('\n')) {
    if (/^\S/.test(line)) inPaths = line.startsWith('paths:');
    if (!inPaths) continue;
    const place = /^(\s+)["']?(\/[^"'\s]*?)["']?:\s*$/.exec(line);
    const verb = /^(\s+)(get|post|put|patch|delete):/.exec(line);
    const summary = /^\s+summary:\s*["']?(.*?)["']?\s*$/.exec(line);
    const last = found.at(-1);
    if (place) { path = place[2]; indent = place[1].length; }
    else if (verb && path && verb[1].length > indent) found.push({ method: verb[2].toUpperCase(), path, summary: '' });
    else if (summary && last?.path === path && !last.summary) last.summary = summary[1];
  }
  return found;
}

/** A record number from an address, or null when it is not one. */
export const recordId = (value: string): number | null => (/^[1-9][0-9]{0,14}$/.test(value) ? Number(value) : null);
