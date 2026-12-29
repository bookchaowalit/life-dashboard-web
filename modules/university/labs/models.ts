/**
 * The arithmetic of the simulated laboratories, apart from any drawing so that it can be tested against known results.
 * Every lab is a simplified model for learning; `limits` says what it leaves out.
 */

export type Values = Record<string, number>;
export interface Control { key: string; label: string; min: number; max: number; step: number; start: number; unit: string }
export interface Series { name: string; points: Array<[number, number]>; dashed?: boolean }
export interface Plot { x: string; y: string; series: Series[]; mark?: { x: number; y: number; label: string }; yMin?: number; yMax?: number }
export interface Outcome { readouts: Array<{ label: string; value: string }>; say: string; plot: Plot }
export interface SliderLab { controls: Control[]; run: (v: Values) => Outcome }

const number = (value: number, digits = 1) => value.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
const range = (from: number, to: number, count: number) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
const control = (key: string, label: string, min: number, max: number, step: number, start: number, unit = ''): Control => ({ key, label, min, max, step, start, unit });

/** A small seeded generator, so that the same seed always gives the same run. */
export function seeded(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Science: heart output ───

export const cardiac = (rate: number, stroke: number, difference: number) => {
  const output = (rate * stroke) / 1000;
  return { output, oxygen: output * difference };
};

const heart: SliderLab = {
  controls: [control('rate', 'ชีพจร', 40, 200, 5, 70, 'ครั้ง/นาที'), control('stroke', 'เลือดต่อการบีบหนึ่งครั้ง', 50, 180, 5, 70, 'มล.'), control('difference', 'ออกซิเจนที่ดึงจากเลือด', 30, 170, 5, 50, 'มล./ลิตร')],
  run: ({ rate, stroke, difference }) => {
    const { output, oxygen } = cardiac(rate, stroke, difference);
    const line = (s: number, d: number) => range(40, 200, 32).map((r): [number, number] => [r, cardiac(r, s, d).oxygen]);
    const rest = cardiac(70, 70, 50);
    return {
      readouts: [{ label: 'เลือดที่สูบต่อนาที', value: `${number(output)} ลิตร` }, { label: 'ออกซิเจนที่ใช้ต่อนาที', value: `${number(oxygen, 0)} มล.` }],
      say: `ใช้ออกซิเจน ${number(oxygen / rest.oxygen)} เท่าของตอนพัก โดยหัวใจสูบเลือด ${number(output / rest.output)} เท่า ${difference === 50 ? 'ดึงออกซิเจนจากเลือดเท่าตอนพัก' : `และดึงออกซิเจนจากเลือดแต่ละลิตร ${number(difference / 50)} เท่า`}`,
      plot: {
        x: 'ชีพจร (ครั้งต่อนาที)', y: 'ออกซิเจนที่ใช้ (มล. ต่อนาที)', yMin: 0, mark: { x: rate, y: oxygen, label: 'ค่าที่เลือก' },
        series: [{ name: 'ค่าที่เลือก', points: line(stroke, difference) }, { name: 'แบบตอนพัก (70 มล., 50 มล./ลิตร)', points: line(70, 50), dashed: true }],
      },
    };
  },
};

// ─── Mathematics: a quadratic ───

export function quadratic(a: number, b: number, c: number) {
  const at = (x: number) => a * x * x + b * x + c;
  if (a === 0) return { at, vertex: null, discriminant: null, roots: b === 0 ? [] : [-c / b] };
  const discriminant = b * b - 4 * a * c;
  const x = -b / (2 * a);
  const roots = discriminant < 0 ? [] : discriminant === 0 ? [x] : [(-b - Math.sqrt(discriminant)) / (2 * a), (-b + Math.sqrt(discriminant)) / (2 * a)].sort((p, q) => p - q);
  return { at, vertex: { x, y: at(x) }, discriminant, roots };
}

const graph: SliderLab = {
  controls: [control('a', 'a', -3, 3, 0.5, 1), control('b', 'b', -10, 10, 1, -6), control('c', 'c', -10, 10, 1, 5)],
  run: ({ a, b, c }) => {
    const { at, vertex, discriminant, roots } = quadratic(a, b, c);
    const crossing = !a && !b && !c ? 'ทุกจุด' : roots.length ? roots.map((r) => number(r, 2)).join(' และ ') : 'ไม่ตัด';
    return {
      readouts: [
        { label: 'จุดยอด', value: vertex ? `(${number(vertex.x, 2)}, ${number(vertex.y, 2)})` : 'ไม่มี (เส้นตรง)' },
        { label: 'b² − 4ac', value: discriminant === null ? '-' : number(discriminant, 2) }, { label: 'ตัดแกน x ที่', value: crossing },
      ],
      say: !vertex ? (!b && !c ? 'ทุกค่าเป็นศูนย์ กราฟทับแกน x ทั้งเส้น' : 'a เป็นศูนย์ กราฟจึงเป็นเส้นตรง ความชันคือ b')
        : `${a > 0 ? 'กราฟหงาย จุดยอดเป็นค่าต่ำสุด' : 'กราฟคว่ำ จุดยอดเป็นค่าสูงสุด'} ${roots.length === 2 ? 'ตัดแกน x สองจุด' : roots.length === 1 ? 'แตะแกน x จุดเดียว' : 'ไม่ตัดแกน x เพราะ b² − 4ac เป็นลบ'}`,
      plot: { x: 'x', y: 'y', yMin: -30, yMax: 30, series: [{ name: 'y = ax² + bx + c', points: range(-10, 10, 120).map((x) => [x, at(x)]) }], ...(vertex ? { mark: { ...vertex, label: 'จุดยอด' } } : {}) },
    };
  },
};

// ─── Technology: gradient descent on one example (x = 2, y = 6), so the best weight is 3 ───

export function descend(rate: number, start: number, steps: number): Array<{ w: number; loss: number }> {
  let w = start;
  const out = [{ w, loss: (2 * w - 6) ** 2 }];
  for (let i = 0; i < steps; i++) {
    w -= rate * 2 * (2 * w - 6) * 2;
    out.push({ w, loss: (2 * w - 6) ** 2 });
  }
  return out;
}

const descent: SliderLab = {
  controls: [control('rate', 'อัตราเรียนรู้', 0.005, 0.3, 0.005, 0.1), control('start', 'น้ำหนักเริ่มต้น w', -2, 8, 0.5, 1), control('steps', 'จำนวนก้าว', 1, 30, 1, 12, 'ก้าว')],
  run: ({ rate, start, steps }) => {
    const path = descend(rate, start, steps);
    const last = path[path.length - 1];
    const factor = 1 - 8 * rate; // each step multiplies the distance to 3 by this
    const how = start === 3 ? 'เริ่มที่คำตอบพอดี จึงไม่ขยับ'
      : Math.abs(factor) < 1e-9 ? 'ถึงคำตอบในก้าวเดียว'
        : Math.abs(Math.abs(factor) - 1) < 1e-9 ? 'กระโดดไปมารอบคำตอบโดยไม่ใกล้ขึ้น'
          : Math.abs(factor) > 1 ? 'ก้าวใหญ่เกินไป ยิ่งเดินยิ่งไกลคำตอบ' : factor < 0 ? 'ข้ามคำตอบไปมา แต่ใกล้ขึ้นทุกก้าว' : 'เดินเข้าหาคำตอบทางเดียว';
    return {
      readouts: [{ label: 'w สุดท้าย (คำตอบคือ 3)', value: number(last.w, 3) }, { label: 'ความสูญเสียสุดท้าย', value: number(last.loss, 3) }],
      say: `${how} ทุกก้าวระยะห่างจากคำตอบคูณด้วย ${number(factor, 2)}`,
      plot: { x: 'ก้าวที่', y: 'ความสูญเสีย', yMin: 0, yMax: Math.max(4, path[0].loss * 1.5), series: [{ name: 'ความสูญเสีย', points: path.map((p, i) => [i, p.loss]) }] },
    };
  },
};

// ─── Engineering: a beam on two supports with one load ───

export function beam(length: number, load: number, from: number) {
  const right = (load * from) / length;
  const left = load - right;
  return { left, right, most: left * from, moment: (x: number) => (x <= from ? left * x : right * (length - x)) };
}

const balance: SliderLab = {
  controls: [control('length', 'ความยาวคาน', 2, 10, 0.5, 4, 'ม.'), control('load', 'แรงที่กด', 100, 2000, 50, 800, 'N'), control('place', 'ตำแหน่งแรงจากซ้าย', 0, 100, 5, 25, '% ของคาน')],
  run: ({ length, load, place }) => {
    const from = (length * place) / 100;
    const b = beam(length, load, from);
    return {
      readouts: [{ label: 'แรงรับข้างซ้าย', value: `${number(b.left)} N` }, { label: 'แรงรับข้างขวา', value: `${number(b.right)} N` }, { label: 'โมเมนต์ดัดสูงสุด', value: `${number(b.most)} N·m` }],
      say: b.left === b.right ? 'แรงอยู่กลางคาน สองข้างรับเท่ากัน และโมเมนต์ดัดสูงสุดมากที่สุดเท่าที่แรงนี้ทำได้'
        : `แรงใกล้ข้าง${b.left > b.right ? 'ซ้าย' : 'ขวา'} ข้างนั้นจึงรับมากกว่า รวมสองข้างเท่ากับ ${number(load)} N เสมอ`,
      plot: { x: 'ระยะจากปลายซ้าย (ม.)', y: 'โมเมนต์ดัด (N·m)', yMin: 0, yMax: (load * length) / 4 || 1, mark: { x: from, y: b.most, label: 'ใต้แรง' }, series: [{ name: 'โมเมนต์ดัด', points: [[0, 0], [from, b.most], [length, 0]] }] },
    };
  },
};

// ─── Finance: compound growth ───

export function grow(start: number, yearly: number, percent: number, years: number): number[] {
  const out = [start];
  for (let i = 0; i < years; i++) out.push(out[i] * (1 + percent / 100) + yearly);
  return out;
}

const money: SliderLab = {
  controls: [
    control('start', 'เงินเริ่มต้น', 0, 500000, 10000, 100000, 'บาท'), control('yearly', 'ออมเพิ่มทุกสิ้นปี', 0, 200000, 5000, 0, 'บาท'), control('rate', 'ผลตอบแทนต่อปี', 0, 12, 0.5, 5, '%'),
    control('fee', 'ค่าธรรมเนียมต่อปี', 0, 3, 0.25, 0, '%'), control('inflation', 'เงินเฟ้อต่อปี', 0, 8, 0.5, 2, '%'), control('years', 'ระยะเวลา', 1, 40, 1, 20, 'ปี'),
  ],
  run: ({ start, yearly, rate, fee, inflation, years }) => {
    const net = grow(start, yearly, rate - fee, years);
    const free = grow(start, yearly, rate, years)[years];
    const real = net.map((v, i) => v / (1 + inflation / 100) ** i);
    const lost = free - net[years];
    return {
      readouts: [{ label: `เงินในปีที่ ${years}`, value: `${number(net[years], 0)} บาท` }, { label: 'เทียบเป็นกำลังซื้อวันนี้', value: `${number(real[years], 0)} บาท` }, { label: 'ค่าธรรมเนียมทำให้หายไป', value: `${number(lost, 0)} บาท` }],
      say: fee > 0 && free > 0 ? `ค่าธรรมเนียม ${number(fee, 2)}% ต่อปีกินเงินปลายทางไป ${number((100 * lost) / free)}%` : 'ลองเพิ่มค่าธรรมเนียมเป็น 1% แล้วดูว่าเงินปลายทางหายไปเท่าไร',
      plot: {
        x: 'ปีที่', y: 'บาท', yMin: 0,
        series: [{ name: 'เงินหลังหักค่าธรรมเนียม', points: net.map((v, i) => [i, v]) }, { name: 'กำลังซื้อวันนี้', points: real.map((v, i) => [i, v]) }, { name: 'เงินที่ใส่เอง', points: net.map((_, i) => [i, start + yearly * i]), dashed: true }],
      },
    };
  },
};

// ─── Economics: supply and demand, Qd = A − 2P and Qs = C + 2(P − tax) ───

export function market(demand: number, supply: number, cap: number, tax: number) {
  const wanted = (price: number) => Math.max(0, demand - 2 * price);
  const offered = (price: number) => Math.max(0, supply + 2 * (price - tax));
  const free = (demand - supply + 2 * tax) / 4;
  const binds = cap > 0 && cap < free;
  const price = binds ? cap : free;
  return { price, seller: price - tax, binds, traded: Math.min(wanted(price), offered(price)), shortage: binds ? wanted(price) - offered(price) : 0, wanted, offered };
}

const prices: SliderLab = {
  controls: [control('demand', 'ความต้องการซื้อ (A)', 60, 160, 5, 100), control('supply', 'ความพร้อมขาย (C)', 0, 60, 5, 20), control('cap', 'เพดานราคา (0 = ไม่มี)', 0, 40, 1, 0, 'บาท'), control('tax', 'ภาษีต่อชิ้น', 0, 20, 1, 0, 'บาท')],
  run: ({ demand, supply, cap, tax }) => {
    const m = market(demand, supply, cap, tax);
    const untaxed = market(demand, supply, 0, 0);
    const line = (quantity: (p: number) => number) => range(0, 60, 60).map((p): [number, number] => [quantity(p), p]).filter(([q]) => q > 0);
    const say = m.binds ? `เพดานต่ำกว่าราคาดุลยภาพ คนอยากซื้อมากกว่าของที่มี ${number(m.shortage)} ชิ้น`
      : tax > 0 ? `ผู้ซื้อจ่ายเพิ่ม ${number(m.price - untaxed.price, 2)} บาท ผู้ขายได้ลดลง ${number(untaxed.price - m.seller, 2)} บาท รวมเท่ากับภาษี ที่นี่แบ่งเท่ากันเพราะสองเส้นชันเท่ากัน`
        : cap > 0 ? 'เพดานสูงกว่าราคาดุลยภาพ จึงไม่มีผล' : 'ตลาดอยู่ที่ดุลยภาพ ลองใส่เพดานราคาหรือภาษี';
    return {
      readouts: [{ label: 'ผู้ซื้อจ่าย', value: `${number(m.price, 2)} บาท` }, { label: 'ผู้ขายได้', value: `${number(m.seller, 2)} บาท` }, { label: 'ซื้อขายกัน', value: `${number(m.traded)} ชิ้น` }, { label: 'ขาดแคลน', value: `${number(m.shortage)} ชิ้น` }],
      say, plot: { x: 'จำนวน (ชิ้น)', y: 'ราคา (บาท)', yMin: 0, yMax: 60, mark: { x: m.traded, y: m.price, label: 'ซื้อขายที่นี่' }, series: [{ name: 'อุปสงค์', points: line(m.wanted) }, { name: tax > 0 ? 'อุปทานรวมภาษี' : 'อุปทาน', points: line(m.offered) }] },
    };
  },
};

// ─── Business: one server, random arrivals and random service times (M/M/1) ───

export const queueTheory = (arrive: number, serve: number) => {
  const busy = arrive / serve;
  return busy < 1 ? { busy, count: busy / (1 - busy), minutes: 60 / (serve - arrive) } : { busy, count: Infinity, minutes: Infinity };
};

/** Number in the system over time, by simulating each arrival and departure. */
export function simulateQueue(arrive: number, serve: number, hours: number, seed: number) {
  const random = seeded(seed);
  const wait = (perHour: number) => -Math.log(1 - random()) / perHour;
  let time = 0;
  let count = 0;
  let area = 0;
  let arrival = wait(arrive);
  let departure = Infinity;
  const points: Array<[number, number]> = [[0, 0]];
  while (Math.min(arrival, departure) < hours) {
    const next = Math.min(arrival, departure);
    area += count * (next - time);
    time = next;
    points.push([time, count]);
    if (arrival <= departure) {
      count += 1;
      arrival = time + wait(arrive);
      if (count === 1) departure = time + wait(serve);
    } else {
      count -= 1;
      departure = count ? time + wait(serve) : Infinity;
    }
    points.push([time, count]);
  }
  area += count * (hours - time);
  points.push([hours, count]);
  return { points, mean: area / hours };
}

const queue: SliderLab = {
  controls: [control('arrive', 'ลูกค้ามาถึง', 2, 60, 1, 30, 'คน/ชม.'), control('serve', 'บริการได้', 2, 60, 1, 40, 'คน/ชม.'), control('seed', 'สุ่มวันที่', 1, 30, 1, 1)],
  run: ({ arrive, serve, seed }) => {
    const theory = queueTheory(arrive, serve);
    const day = simulateQueue(arrive, serve, 8, seed);
    const steady = Number.isFinite(theory.count);
    return {
      readouts: [
        { label: 'ภาระงานเทียบกับกำลัง', value: `${number(100 * theory.busy, 0)}%` }, { label: 'คนในระบบเฉลี่ย (สูตร)', value: steady ? number(theory.count) : 'โตไม่หยุด' },
        { label: 'เวลาในระบบเฉลี่ย (สูตร)', value: steady ? `${number(theory.minutes)} นาที` : 'โตไม่หยุด' }, { label: 'คนเฉลี่ยของวันนี้ (จำลอง)', value: number(day.mean) },
      ],
      say: steady ? 'วันเดียวต่างจากสูตรได้มาก เพราะสูตรเป็นค่าเฉลี่ยระยะยาว ลองเปลี่ยนวันที่สุ่ม แล้วดูว่ายิ่งใช้งานใกล้เต็ม คิวยิ่งแกว่ง' : 'มาถึงเร็วกว่าหรือเท่ากับที่บริการได้ คิวจึงยาวขึ้นเรื่อย ๆ',
      plot: { x: 'ชั่วโมงที่', y: 'คนในระบบ', yMin: 0, series: [{ name: 'จำลองหนึ่งวัน', points: day.points }, ...(steady ? [{ name: 'ค่าเฉลี่ยตามสูตร', points: [[0, theory.count], [8, theory.count]] as Array<[number, number]>, dashed: true }] : [])] },
    };
  },
};

// ─── Interdisciplinary: a stock with inflow, outflow, a limit and a delay ───

export function stock(v: { start: number; inflow: number; growth: number; leave: number; limit: number; delay: number }, months = 72): number[] {
  const out = [v.start];
  for (let i = 0; i < months; i++) {
    const seen = out[Math.max(0, i - v.delay)]; // what the system notices is old news
    const room = v.limit > 0 ? Math.max(0, 1 - seen / v.limit) : 1;
    out.push(Math.max(0, out[i] + (v.inflow + (v.growth / 100) * out[i]) * room - (v.leave / 100) * out[i]));
  }
  return out;
}

const flows: SliderLab = {
  controls: [
    control('start', 'สมาชิกตอนเริ่ม', 0, 500, 10, 100, 'คน'), control('inflow', 'เข้าใหม่คงที่', 0, 100, 5, 20, 'คน/เดือน'), control('growth', 'สมาชิกชวนเพื่อน', 0, 60, 5, 0, '% ต่อเดือน'),
    control('leave', 'เลิกใช้', 0, 30, 1, 10, '% ต่อเดือน'), control('limit', 'ความจุ (0 = ไม่จำกัด)', 0, 1000, 50, 0, 'คน'), control('delay', 'รู้ตัวช้า', 0, 8, 1, 0, 'เดือน'),
  ],
  run: (v) => {
    const path = stock(v as Parameters<typeof stock>[0]);
    const end = path[path.length - 1];
    const peak = Math.max(...path);
    const swings = path.slice(2).filter((x, i) => (x - path[i + 1]) * (path[i + 1] - path[i]) < -1e-6).length;
    const plain = v.growth === 0 && v.limit === 0;
    const say = plain && v.leave > 0 ? `จำนวนจะเข้าหา ${number(v.inflow)} ÷ ${number(v.leave)}% = ${number(v.inflow / (v.leave / 100))} คน ไม่ว่าเริ่มที่เท่าไร`
      : swings >= 3 ? 'ความล่าช้าทำให้ระบบแก้เกิน จึงแกว่งขึ้นลง' : v.limit > 0 ? 'ความจุทำให้การโตช้าลงเมื่อใกล้เต็ม ลองเพิ่มความล่าช้า' : 'ไม่มีอะไรจำกัดการโต ในโลกจริงไม่มีระบบแบบนี้ตลอดไป';
    return {
      readouts: [{ label: 'หลัง 72 เดือน', value: `${number(end, 0)} คน` }, { label: 'สูงสุดระหว่างทาง', value: `${number(peak, 0)} คน` }],
      say, plot: { x: 'เดือนที่', y: 'สมาชิก (คน)', yMin: 0, series: [{ name: 'สมาชิก', points: path.map((x, i) => [i, x]) }, ...(v.limit > 0 ? [{ name: 'ความจุ', points: [[0, v.limit], [72, v.limit]] as Array<[number, number]>, dashed: true }] : [])] },
    };
  },
};

export const SLIDERS: Record<string, SliderLab> = {
  'heart-output': heart, 'function-graph': graph, 'gradient-descent': descent, 'beam-balance': balance,
  'compound-money': money, 'market-balance': prices, 'queue-line': queue, 'stock-flow': flows,
};
export const startValues = (lab: SliderLab): Values => Object.fromEntries(lab.controls.map((c) => [c.key, c.start]));

// ─── Accounting: double entry ───

export type Side = 'asset' | 'liability' | 'equity' | 'income' | 'expense';
export const ACCOUNTS: Array<{ id: string; name: string; side: Side }> = [
  { id: 'cash', name: 'เงินสด', side: 'asset' }, { id: 'receivable', name: 'ลูกหนี้', side: 'asset' }, { id: 'equipment', name: 'อุปกรณ์', side: 'asset' },
  { id: 'payable', name: 'เจ้าหนี้', side: 'liability' }, { id: 'advance', name: 'รายได้รับล่วงหน้า', side: 'liability' }, { id: 'capital', name: 'ทุน', side: 'equity' },
  { id: 'sales', name: 'รายได้', side: 'income' }, { id: 'rent', name: 'ค่าเช่า', side: 'expense' }, { id: 'supplies', name: 'ค่าวัตถุดิบ', side: 'expense' }, { id: 'depreciation', name: 'ค่าเสื่อมราคา', side: 'expense' },
];
export interface Entry { debit: string; credit: string; amount: number }
export const CAFE: Entry[] = [
  { debit: 'cash', credit: 'capital', amount: 100000 }, { debit: 'equipment', credit: 'cash', amount: 40000 }, { debit: 'cash', credit: 'sales', amount: 30000 },
  { debit: 'receivable', credit: 'sales', amount: 10000 }, { debit: 'rent', credit: 'cash', amount: 12000 }, { debit: 'supplies', credit: 'payable', amount: 8000 },
];

/** What is wrong with a line before it is written down; null when it may be. */
export function entryProblem(debit: string, credit: string, left: number, right: number): string | null {
  if (![left, right].every((n) => Number.isFinite(n) && n > 0 && n <= 1e9)) return 'ใส่จำนวนเงินที่มากกว่าศูนย์ทั้งสองข้าง';
  if (left !== right) return `สองข้างไม่เท่ากัน ต่างกัน ${number(Math.abs(left - right), 2)} บาท`;
  return debit === credit ? 'เลือกคนละบัญชีสำหรับเดบิตและเครดิต' : null;
}

export function ledger(entries: Entry[]) {
  const sums: Record<string, number> = Object.fromEntries(ACCOUNTS.map((a) => [a.id, 0])); // debit minus credit
  for (const e of entries) { sums[e.debit] += e.amount; sums[e.credit] -= e.amount; }
  const total = (side: Side) => ACCOUNTS.filter((a) => a.side === side).reduce((s, a) => s + sums[a.id], 0);
  const flip = (n: number) => (n === 0 ? 0 : -n);
  const income = flip(total('income'));
  const expense = total('expense');
  return { sums, assets: total('asset'), liabilities: flip(total('liability')), equity: flip(total('equity')), income, expense, profit: income - expense, cash: sums.cash };
}

// ─── Arts: intervals ───

export const INTERVALS = [
  { id: 'm3', name: 'ไมเนอร์สาม', half: 3, pure: 6 / 5 }, { id: 'M3', name: 'เมเจอร์สาม', half: 4, pure: 5 / 4 }, { id: 'P4', name: 'เพอร์เฟกต์สี่', half: 5, pure: 4 / 3 },
  { id: 'P5', name: 'เพอร์เฟกต์ห้า', half: 7, pure: 3 / 2 }, { id: 'P8', name: 'อ็อกเทฟ', half: 12, pure: 2 },
] as const;
export const note = (halfStepsFromA4: number) => 440 * 2 ** (halfStepsFromA4 / 12);
/** How far two frequencies are apart in hundredths of a half step. */
export const cents = (from: number, to: number) => 1200 * Math.log2(to / from);

// ─── Humanities: is the argument valid? ───

type Row = { P: boolean; Q: boolean; R: boolean };
export const CLAIMS: Array<{ id: string; text: string; holds: (r: Row) => boolean }> = [
  { id: 'p', text: 'P', holds: (r) => r.P }, { id: 'q', text: 'Q', holds: (r) => r.Q }, { id: 'r', text: 'R', holds: (r) => r.R },
  { id: 'np', text: 'ไม่ P', holds: (r) => !r.P }, { id: 'nq', text: 'ไม่ Q', holds: (r) => !r.Q }, { id: 'nr', text: 'ไม่ R', holds: (r) => !r.R },
  { id: 'pq', text: 'ถ้า P แล้ว Q', holds: (r) => !r.P || r.Q }, { id: 'qr', text: 'ถ้า Q แล้ว R', holds: (r) => !r.Q || r.R }, { id: 'pr', text: 'ถ้า P แล้ว R', holds: (r) => !r.P || r.R },
  { id: 'qp', text: 'ถ้า Q แล้ว P', holds: (r) => !r.Q || r.P }, { id: 'or', text: 'P หรือ Q', holds: (r) => r.P || r.Q }, { id: 'and', text: 'P และ Q', holds: (r) => r.P && r.Q },
];
export function truthTable(premises: string[], conclusion: string) {
  const claim = (id: string) => CLAIMS.find((c) => c.id === id)?.holds ?? (() => true);
  const used = premises.filter(Boolean);
  const rows = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
    const row: Row = { P: (n & 4) === 0, Q: (n & 2) === 0, R: (n & 1) === 0 };
    const all = used.every((id) => claim(id)(row));
    const end = claim(conclusion)(row);
    return { ...row, premises: all, conclusion: end, breaks: all && !end };
  });
  return { rows, valid: !rows.some((r) => r.breaks), possible: rows.some((r) => r.premises) };
}

// ─── Social science: Schelling's neighbourhoods ───

export const SIZE = 20;
/** 0 is an empty house; 1 and 2 are the two groups. */
export function town(seed: number): number[] {
  const random = seeded(seed);
  const homes: number[] = Array.from({ length: SIZE * SIZE }, (_, i) => (i < 60 ? 0 : i % 2 ? 1 : 2));
  for (let i = homes.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [homes[i], homes[j]] = [homes[j], homes[i]];
  }
  return homes;
}
function neighbours(homes: number[], at: number): { same: number; all: number } {
  const [x, y] = [at % SIZE, Math.floor(at / SIZE)];
  let same = 0;
  let all = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const [nx, ny] = [x + dx, y + dy];
    if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
    const other = homes[ny * SIZE + nx];
    if (other) { all++; if (other === homes[at]) same++; }
  }
  return { same, all };
}
export const unhappy = (homes: number[], at: number, wantPercent: number) => {
  const near = neighbours(homes, at);
  return homes[at] !== 0 && near.all > 0 && (100 * near.same) / near.all < wantPercent;
};
/** Average share of like neighbours, over the people who have any neighbour. */
export function likeness(homes: number[]): number {
  const shares = homes.flatMap((h, i) => { const n = h ? neighbours(homes, i) : { same: 0, all: 0 }; return n.all ? [n.same / n.all] : []; });
  return (100 * shares.reduce((s, x) => s + x, 0)) / shares.length;
}
/** One round: everyone who is unhappy moves to a random empty house. */
export function moveOnce(homes: number[], wantPercent: number, random: () => number): { homes: number[]; moved: number } {
  const next = [...homes];
  const movers = homes.flatMap((_, i) => (unhappy(homes, i, wantPercent) ? [i] : []));
  const empty = homes.flatMap((h, i) => (h ? [] : [i]));
  for (const from of movers) {
    const pick = Math.floor(random() * empty.length);
    next[empty[pick]] = next[from];
    next[from] = 0;
    empty[pick] = from;
  }
  return { homes: next, moved: movers.length };
}

// ─── Languages: vowels by their first two resonances (average of the men in Peterson and Barney, 1952) ───

export const VOWELS = [
  { ipa: 'i', word: 'heed', f1: 270, f2: 2290 }, { ipa: 'ɪ', word: 'hid', f1: 390, f2: 1990 }, { ipa: 'ɛ', word: 'head', f1: 530, f2: 1840 }, { ipa: 'æ', word: 'had', f1: 660, f2: 1720 },
  { ipa: 'ɑ', word: 'hod', f1: 730, f2: 1090 }, { ipa: 'ɔ', word: 'hawed', f1: 570, f2: 840 }, { ipa: 'ʊ', word: 'hood', f1: 440, f2: 1020 }, { ipa: 'u', word: "who'd", f1: 300, f2: 870 },
] as const;
export function nearestVowel(f1: number, f2: number) {
  const far = (v: { f1: number; f2: number }) => Math.log(f1 / v.f1) ** 2 + Math.log(f2 / v.f2) ** 2;
  return VOWELS.reduce((best, v) => (far(v) < far(best) ? v : best));
}
