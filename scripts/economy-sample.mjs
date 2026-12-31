// Made-up figures for the visual gate and the tests of /economy. No row is real: this repository is public.
const months = Array.from({ length: 36 }, (_, i) => `${2024 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`);
const quarters = Array.from({ length: 12 }, (_, i) => `${2024 + Math.floor(i / 4)}-Q${(i % 4) + 1}`);

const series = (id, name, level, module, change, extra = {}) => {
  const periods = extra.freq === 'M' ? months : quarters;
  const back = extra.freq === 'M' ? 12 : 4;
  const points = periods.map((p, i) => [p, Number((100 + (i * change) / back + (i % 4)).toFixed(2))]);
  const [period, value] = points[points.length - 1];
  return {
    id, source: 'sample-office', name, module, level, entity: id, unit: 'พันล้าน USD ต่อปี', freq: 'Q', kind: 'flow', status: 'observed',
    note: 'ตัวเลขตัวอย่าง ไม่ใช่ข้อมูลจริง', tags: [], points, confidence: 0.9, fresh: true,
    latest: { period, value, previous: points[points.length - 2][1], year_ago: points[points.length - 1 - back][1], change, change_unit: '%', unusual: change / 5, break: false },
    ...extra,
  };
};

const industries = ['ซอฟต์แวร์ (ตัวอย่าง)', 'ร้านอาหาร (ตัวอย่าง)', 'การศึกษา (ตัวอย่าง)', 'ก่อสร้าง (ตัวอย่าง)'];
const jobs = industries.map((name, i) => series(`jobs-${i}`, `จำนวนงาน: ${name}`, 'industry', 'labor-market', [9, 2, -3, -12][i], { unit: 'พันคน', freq: 'M', kind: 'level' }));
const spend = ['ที่อยู่อาศัย', 'สุขภาพ', 'อาหาร', 'ท่องเที่ยว', 'เสื้อผ้า'].map((name, i) => series(`spend-${i}`, `ผู้บริโภคตัวอย่างจ่าย: ${name}`, 'industry', 'consumer-spending', [4, 9, 0.4, -2, -9][i]));

const all = [
  series('platform-a', 'รายได้แพลตฟอร์มตัวอย่าง A', 'platform', 'freelance-economy', -8, { unit: 'ล้าน USD ต่อไตรมาส' }),
  series('platform-b', 'รายได้แพลตฟอร์มตัวอย่าง B', 'platform', 'freelance-economy', 6, { unit: 'ล้าน USD ต่อไตรมาส' }),
  series('ai-use', 'ธุรกิจตัวอย่างที่ใช้ AI', 'country', 'technology-adoption', 7.5, { unit: '% ของธุรกิจ', kind: 'share' }),
  series('world-credit', 'เงินกู้ทั่วโลก (ตัวอย่าง)', 'world', 'global-liquidity', 5),
  series('company-c', 'รายได้บริษัทตัวอย่าง C', 'business', 'business-spending', 3),
  series('gold-fund', 'เงินเข้ากองทุนทองตัวอย่าง', 'asset', 'asset-rotation', -14, { fresh: false }),
  ...jobs, ...spend,
];

const link = (source, target, value) => ({ source, target, value });
const flow = (id, name, links) => ({ id, source: 'sample-office', name, module: 'capital-flow', unit: 'พันล้าน USD ต่อปี', period: '2026-Q4', status: 'observed', note: 'ตัวเลขตัวอย่าง ไม่ใช่ข้อมูลจริง', confidence: 0.9, links });
const signal = (id, result) => ({ series: id, expect: 'up', weight: 1, result, confidence: 0.9 });
const cause = (id, name, verdict, signals, extra = {}) => ({ id, name, verdict, score: 0.5, confidence: verdict === 'untestable' ? 0 : 0.4, why: '', signals, ceiling: null, ...extra });

const now = new Date().toISOString();
export const snapshot = {
  schema: 'solo-empire.economy.v1', generated_at: now,
  modules: {
    'global-liquidity': 'สภาพคล่องโลก', 'capital-flow': 'เงินทุนไหล', 'asset-rotation': 'สลับสินทรัพย์', 'labor-market': 'ตลาดแรงงาน', 'consumer-spending': 'ผู้บริโภคจ่าย',
    'business-spending': 'ธุรกิจจ่าย', 'freelance-economy': 'ตลาดฟรีแลนซ์', 'technology-adoption': 'การใช้เทคโนโลยี',
  },
  sources: [
    { id: 'sample-office', name: 'Sample figures', publisher: 'สำนักสถิติตัวอย่าง', home: 'https://example.com', licence: 'CC BY 4.0', licence_url: 'https://example.com/licence', resale: true, attribution: '', cadence: 'monthly', confidence: 0.9, state: 'ok', checked_at: now, series: all.length, last_period: '2026-12' },
    { id: 'sample-bank', name: 'Sample prices', publisher: 'ธนาคารตัวอย่าง', home: 'https://example.com', licence: 'Own terms', licence_url: 'https://example.com/terms', resale: false, attribution: '', cadence: 'monthly', confidence: 0.8, state: 'stale', checked_at: null, series: 0, last_period: null },
  ],
  refused: [{ name: 'แหล่งตัวอย่าง', why: 'ห้ามนำตัวเลขไปใช้ต่อ' }],
  series: all,
  flows: [
    flow('who-buys', 'ใครขายอะไร แล้วซื้ออะไรแทน (ตัวอย่าง)', [
      link('ขาย หุ้น', 'กองทุนรวม', 90), link('ขาย หุ้นกู้', 'ครัวเรือน', 60), link('ครัวเรือน', 'ซื้อ หุ้น', 110), link('ครัวเรือน', 'ซื้อ เงินฝาก', 40),
      link('กองทุนรวม', 'ซื้อ หุ้นกู้', 50), link('ต่างชาติ', 'ซื้อ พันธบัตร', 70), link('ต่างชาติ', 'ซื้อ หุ้น', 30),
    ]),
    flow('us-consumer-spending', 'ผู้บริโภคจ่ายเงินไปกับอะไร (ตัวอย่าง)', spend.map((s, i) => link('ผู้บริโภค', s.name.split(': ')[1], [400, 380, 160, 90, 45][i]))),
    flow('budget', 'เงินเข้าและออกของรัฐ (ตัวอย่าง)', [link('ภาษี', 'รัฐบาล', 80), link('ส่วนที่จ่ายเกินรายรับ (ขาดดุล)', 'รัฐบาล', 30), link('รัฐบาล', 'สุขภาพ', 60), link('รัฐบาล', 'บำนาญ', 50)]),
  ],
  assets: [
    { asset: 'stocks', name: 'หุ้น (ตัวอย่าง)', direction: 'mixed', flows: [{ who: 'ต่างชาติ', series: 'world-credit', direction: 'in-less' }, { who: 'ครัวเรือน', series: 'company-c', direction: 'turned-out' }] },
    { asset: 'gold', name: 'ทองคำ (ตัวอย่าง)', direction: 'in', flows: [{ who: 'กองทุนทอง', series: 'gold-fund', direction: 'in-more' }], price: 'world-credit' },
    { asset: 'oil', name: 'น้ำมัน (ตัวอย่าง)', direction: 'unknown', flows: [], price: 'company-c' },
  ],
  industries: industries.map((name, i) => ({ industry: `i${i}`, name, momentum: [0.6, 0.1, -0.2, null][i], measures: 1, cells: { jobs: `jobs-${i}`, ...(i < 2 && { ai: 'ai-use' }) } })),
  industry_measures: { jobs: 'จำนวนงาน', demand: 'ความต้องการซื้อ', ai: 'ใช้ AI' },
  cases: [
    {
      id: 'platform', title: 'เงินจ้างงานบนแพลตฟอร์มตัวอย่าง A หายไปไหน', subject: 'platform-a', state: 'down', small: false, parts: null, unidentified: 'ไม่มีแหล่งใดตามเงินรายก้อนได้',
      hypotheses: [
        cause('ai', 'ธุรกิจใช้ AI ทำแทน', 'supported', [signal('ai-use', 'supports')]),
        cause('rivals', 'ย้ายไปแพลตฟอร์มคู่แข่ง', 'undecided', [signal('platform-b', 'supports'), signal('jobs-0', 'contradicts'), signal('company-c', 'flat')], { ceiling: { receivers: ['platform-b'], share: 42, status: 'estimated' } }),
        cause('budget', 'ธุรกิจลดงบ', 'contradicted', [signal('company-c', 'contradicts')]),
        cause('direct', 'จ้างกันเองนอกเว็บ', 'untestable', [], { why: 'ไม่มีใครนับการจ้างนอกเว็บ' }),
      ],
    },
    { id: 'small', title: 'ร้านค้าตัวอย่างขายได้น้อยลงไหม', subject: 'spend-2', state: 'up', small: true, unidentified: 'ไม่มีแหล่งใดตามเงินรายก้อนได้', parts: { total: 1, rest: 0, rows: [{ series: 'spend-2', change: 1 }] }, hypotheses: [cause('x', 'คนย้ายไปซื้อออนไลน์', 'undecided', [signal('spend-3', 'contradicts')])] },
  ],
  changes: [
    { series: 'platform-a', period: '2026-Q4', direction: 'down', pace: 'below', unusual: -2.4, confidence: 0.9 },
    { series: 'jobs-3', period: '2026-12', direction: 'down', pace: 'below', unusual: -2.1, confidence: 0.9 },
  ],
  coverage: [
    { module: 'freelance-economy', name: 'ตลาดฟรีแลนซ์', state: 'partial', series: 2, fresh: 2, sources: ['sample-office'], levels: ['platform'], gaps: [{ what: 'จำนวนงานในไทย', why: 'ไม่มีแหล่งฟรี' }] },
    { module: 'global-liquidity', name: 'สภาพคล่องโลก', state: 'ready', series: 1, fresh: 1, sources: ['sample-office'], levels: ['world'], gaps: [] },
  ],
};

const measures = [['size', 'ขนาดตลาด', 4], ['growth', 'ตลาดโต', 3], ['inflow', 'เงินและผู้เล่นไหลเข้า', 2.5], ['spending', 'ลูกค้าใช้เงิน', 2], ['competition', 'การแข่งขันและต้นทุน', 1],
  ['margin', 'กำไร', 4], ['entry', 'เริ่มได้ง่าย', 5], ['automation', 'ให้ AI ทำแทนได้', 3], ['speed', 'ได้เงินเร็ว', 4], ['fit', 'เข้ากับเรา', null]];
const division = (id, name_th, rank, score, wind) => ({
  id, name: id, name_th, tier: 'earning', own: score + 5, outside: score - 8, wind, confidence: 0.5, score, rank,
  measures: measures.map(([key, name, value], i) => ({ id: key, name, status: i < 5 ? 'observed' : 'assessed', score: value, signals: i < 5 ? [{ series: 'ai-use', good: true, score: 4, confidence: 0.9, period: '2026-Q4' }] : [] })),
  helps: ['ai-use'], hurts: ['platform-a'], cases: ['platform'], next: { who: 'ตัวอย่าง', do: 'งานถัดไปตัวอย่าง', by: '2027-01-31' },
  channels: [{ code: 'INC-00', name: 'ช่องทางตัวอย่าง', level: 'M1', own_signals: true, outside: 50, wind, confidence: 0.4, signals: [{}] }],
});
export const opportunities = {
  schema: 'solo-empire.economy-opportunities.v1', snapshot_at: now, outside_share: 40, note: 'ตัวเลขตลาดเป็นของประเทศตัวอย่าง',
  divisions: [division('one', 'ธุรกิจตัวอย่างหนึ่ง', 1, 74, 'tail'), division('two', 'ธุรกิจตัวอย่างสอง', 2, 55, 'level'), division('three', 'ธุรกิจตัวอย่างสาม', 3, 38, 'head')],
  loop: {
    three: { question: { day: '2026-12-29', effect: 'go', choice: 'คำตอบตัวอย่าง' }, task: { number: 7, day: '2026-12-30', why: 'answer', doc: 'work/results/t7.md' } },
    two: { question: { day: '2026-12-30', effect: '', choice: '' }, waiting: true },
  },
};
