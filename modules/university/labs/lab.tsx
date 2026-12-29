'use client';

import { type FormEvent, type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ACCOUNTS, CAFE, cents, CLAIMS, type Control, type Entry, entryProblem, INTERVALS, ledger, likeness, moveOnce, nearestVowel, note, seeded, SIZE, SLIDERS, startValues, town, truthTable, unhappy, type Values, VOWELS,
} from './models';
import { Plot, PlotTable, short } from './plot';
import { playNotes, playVowel } from './sound';

function Slider({ control: c, value, onChange }: { control: Control; value: number; onChange: (value: number) => void }) {
  const id = useId();
  return (
    <div className="uni-slider">
      <label htmlFor={id}>{c.label}</label>
      <output htmlFor={id}>{`${short(value)}${c.unit ? ` ${c.unit}` : ''}`}</output>
      <input id={id} type="range" min={c.min} max={c.max} step={c.step} value={value} aria-valuetext={`${short(value)} ${c.unit}`} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function Readouts({ items }: { items: Array<{ label: string; value: string }> }) {
  return <dl className="uni-readouts">{items.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}</dl>;
}

function SliderLab({ id, title }: { id: string; title: string }) {
  const lab = SLIDERS[id];
  const [values, setValues] = useState<Values>(() => startValues(lab));
  const result = useMemo(() => lab.run(values), [lab, values]);
  return (
    <>
      <div className="uni-controls">
        {lab.controls.map((c) => <Slider key={c.key} control={c} value={values[c.key]} onChange={(v) => setValues((now) => ({ ...now, [c.key]: v }))} />)}
      </div>
      <button type="button" className="uni-quiet" onClick={() => setValues(startValues(lab))}>กลับไปค่าเริ่มต้น</button>
      <Readouts items={result.readouts} />
      <p className="uni-say" role="status">{result.say}</p>
      <Plot plot={result.plot} title={title} />
      <PlotTable plot={result.plot} />
    </>
  );
}

// ─── Accounting ───

const nameOf = (id: string) => ACCOUNTS.find((a) => a.id === id)?.name ?? id;
const baht = (n: number) => `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} บาท`;

function DoubleEntry() {
  const [entries, setEntries] = useState<Array<Entry & { id: number }>>(() => CAFE.map((e, id) => ({ ...e, id })));
  const [draft, setDraft] = useState({ debit: 'cash', credit: 'receivable', left: '6000', right: '6000' });
  const [problem, setProblem] = useState<string | null>(null);
  const next = useRef(CAFE.length);
  const books = ledger(entries);
  const set = (key: keyof typeof draft) => (value: string) => { setDraft((d) => ({ ...d, [key]: value })); setProblem(null); };
  function add(event: FormEvent) {
    event.preventDefault();
    const wrong = entryProblem(draft.debit, draft.credit, Number(draft.left), Number(draft.right));
    setProblem(wrong);
    if (!wrong) setEntries((all) => [...all, { debit: draft.debit, credit: draft.credit, amount: Number(draft.left), id: next.current++ }]);
  }
  const account = (key: 'debit' | 'credit', label: string) => (
    <label><span>{label}</span><select value={draft[key]} onChange={(e) => set(key)(e.target.value)}>{ACCOUNTS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
  );
  const amount = (key: 'left' | 'right', label: string) => (
    <label><span>{label}</span><input inputMode="decimal" value={draft[key]} aria-invalid={Boolean(problem)} onChange={(e) => set(key)(e.target.value.replace(/[^\d.]/g, ''))} /></label>
  );
  return (
    <>
      <form className="uni-entry" onSubmit={add}>
        {account('debit', 'เดบิตบัญชี')}{amount('left', 'จำนวนเดบิต (บาท)')}{account('credit', 'เครดิตบัญชี')}{amount('right', 'จำนวนเครดิต (บาท)')}
        <button type="submit" className="exp-button">บันทึกรายการ</button>
      </form>
      {problem && <p className="exp-error" role="alert">{problem}</p>}
      <Readouts items={[{ label: 'กำไร', value: baht(books.profit) }, { label: 'เงินสด', value: baht(books.cash) }, { label: 'สินทรัพย์', value: baht(books.assets) }, { label: 'หนี้สิน + ทุน + กำไร', value: baht(books.liabilities + books.equity + books.profit) }]} />
      <p className="uni-say" role="status">{`สมดุลเสมอ: รายได้ ${baht(books.income)} หักค่าใช้จ่าย ${baht(books.expense)}`}</p>
      <div className="exp-table">
        <table>
          <thead><tr><th scope="col">เดบิต</th><th scope="col">เครดิต</th><th scope="col">บาท</th><th scope="col">แก้ไข</th></tr></thead>
          <tbody>{entries.map((e) => (
            <tr key={e.id}><td>{nameOf(e.debit)}</td><td>{nameOf(e.credit)}</td><td>{e.amount.toLocaleString('en-US')}</td>
              <td><button type="button" className="uni-quiet" aria-label={`ลบรายการ ${nameOf(e.debit)} กับ ${nameOf(e.credit)} ${e.amount}`} onClick={() => setEntries((all) => all.filter((x) => x.id !== e.id))}>ลบ</button></td></tr>
          ))}</tbody>
        </table>
      </div>
      <button type="button" className="uni-quiet" onClick={() => setEntries(CAFE.map((e) => ({ ...e, id: next.current++ })))}>เริ่มจากตัวอย่างร้านกาแฟใหม่</button>
    </>
  );
}

// ─── Arts ───

const ROUNDS = 20;

function Tones() {
  const [silent, setSilent] = useState(false);
  const [test, setTest] = useState<{ asked: number; right: number; now: number; base: number; told: string | null } | null>(null);
  const hear = (ok: boolean) => setSilent(!ok);
  const ask = (asked: number, right: number) => {
    const now = Math.floor(Math.random() * INTERVALS.length);
    const base = Math.floor(Math.random() * 8) - 12;
    setTest({ asked, right, now, base, told: null });
    hear(playNotes([[note(base)], [note(base + INTERVALS[now].half)]]));
  };
  const answer = (pick: number) => {
    if (!test || test.told) return;
    const good = pick === test.now;
    setTest({ ...test, asked: test.asked + 1, right: test.right + Number(good), told: good ? 'ถูก' : `ผิด คำตอบคือ${INTERVALS[test.now].name}` });
  };
  const root = note(-9);
  return (
    <>
      <div className="exp-table">
        <table>
          <thead><tr><th scope="col">ขั้นคู่จาก C กลาง</th><th scope="col">แบ่งเท่า (Hz)</th><th scope="col">บริสุทธิ์ (Hz)</th><th scope="col">ต่างกัน (เซนต์)</th></tr></thead>
          <tbody>{INTERVALS.map((i) => {
            const equal = note(-9 + i.half);
            const off = cents(root * i.pure, equal);
            return (
              <tr key={i.id}><th scope="row">{i.name}</th>
                <td><button type="button" className="uni-quiet" aria-label={`ฟัง${i.name}แบบแบ่งเท่า ${equal.toFixed(1)} เฮิรตซ์`} onClick={() => hear(playNotes([[root], [equal], [root, equal]]))}>{equal.toFixed(1)}</button></td>
                <td><button type="button" className="uni-quiet" aria-label={`ฟัง${i.name}แบบบริสุทธิ์ ${(root * i.pure).toFixed(1)} เฮิรตซ์`} onClick={() => hear(playNotes([[root], [root * i.pure], [root, root * i.pure]]))}>{(root * i.pure).toFixed(1)}</button></td>
                <td>{Math.abs(off) < 0.05 ? 'ตรงกัน' : `${off > 0 ? '+' : '−'}${Math.abs(off).toFixed(1)}`}</td></tr>
            );
          })}</tbody>
        </table>
      </div>
      <p className="exp-muted">กดตัวเลขเพื่อฟังทีละโน้ตแล้วฟังพร้อมกัน หนึ่งครึ่งเสียงเท่ากับ 100 เซนต์</p>
      <h3>ทดสอบหู {ROUNDS} ข้อ</h3>
      {!test ? <button type="button" className="exp-button" onClick={() => ask(0, 0)}>เริ่มทดสอบ</button> : (
        <div className="uni-ear">
          <p role="status">{test.told ?? 'เสียงที่สองห่างจากเสียงแรกเท่าไร'}{` · ถูก ${test.right} จาก ${test.asked} ข้อ`}</p>
          <div className="uni-row">{INTERVALS.map((i, n) => <button key={i.id} type="button" className="uni-pick" disabled={Boolean(test.told)} onClick={() => answer(n)}>{i.name}</button>)}</div>
          <div className="uni-row">
            <button type="button" className="uni-quiet" onClick={() => hear(playNotes([[note(test.base)], [note(test.base + INTERVALS[test.now].half)]]))}>ฟังอีกครั้ง</button>
            {test.told && (test.asked < ROUNDS ? <button type="button" className="exp-button" onClick={() => ask(test.asked, test.right)}>ข้อต่อไป</button>
              : <button type="button" className="exp-button" onClick={() => ask(0, 0)}>{`จบแล้ว ได้ ${test.right}/${ROUNDS} เริ่มใหม่`}</button>)}
          </div>
        </div>
      )}
      {silent && <p className="exp-error" role="alert">อุปกรณ์นี้เล่นเสียงไม่ได้</p>}
    </>
  );
}

// ─── Humanities ───

function Argument() {
  const [picked, setPicked] = useState({ first: 'pq', second: 'q', end: 'p' });
  const { rows, valid, possible } = truthTable([picked.first, picked.second], picked.end);
  const broken = rows.find((r) => r.breaks);
  const say = (on: boolean) => (on ? 'จริง' : 'เท็จ');
  const choose = (key: keyof typeof picked, label: string, none = false) => (
    <label><span>{label}</span><select value={picked[key]} onChange={(e) => setPicked((p) => ({ ...p, [key]: e.target.value }))}>{none && <option value="">ไม่ใช้</option>}{CLAIMS.map((c) => <option key={c.id} value={c.id}>{c.text}</option>)}</select></label>
  );
  return (
    <>
      <div className="uni-entry">{choose('first', 'ข้ออ้างที่ 1')}{choose('second', 'ข้ออ้างที่ 2', true)}{choose('end', 'ข้อสรุป')}</div>
      <p className={valid ? 'uni-verdict is-good' : 'uni-verdict'} role="status">
        <strong>{valid ? 'สมเหตุสมผล' : 'ไม่สมเหตุสมผล'}</strong>
        {broken ? ` กรณีที่ P ${say(broken.P)} Q ${say(broken.Q)} R ${say(broken.R)} ข้ออ้างจริงหมดแต่ข้อสรุปเท็จ`
          : possible ? ' ไม่มีกรณีใดที่ข้ออ้างจริงหมดแล้วข้อสรุปเท็จ' : ' แต่ข้ออ้างขัดกันเอง ไม่มีทางจริงพร้อมกัน จึงสรุปอะไรก็ได้และไม่มีประโยชน์'}
      </p>
      <div className="exp-table">
        <table>
          <thead><tr>{['P', 'Q', 'R', 'ข้ออ้างจริงทุกข้อ', 'ข้อสรุป', 'ผล'].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={`${r.P}${r.Q}${r.R}`} className={r.breaks ? 'is-broken' : undefined}>
              <td>{say(r.P)}</td><td>{say(r.Q)}</td><td>{say(r.R)}</td><td>{r.premises ? 'ใช่' : 'ไม่'}</td><td>{say(r.conclusion)}</td><td>{r.breaks ? 'ตัวอย่างค้าน' : r.premises ? 'ผ่าน' : 'ไม่เกี่ยว'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}

// ─── Social science ───

const WANT: Control = { key: 'want', label: 'ต้องการเพื่อนบ้านแบบเดียวกันอย่างน้อย', min: 0, max: 80, step: 5, start: 30, unit: '%' };

function Neighbourhood() {
  const [want, setWant] = useState(WANT.start);
  const [seed, setSeed] = useState(1);
  const [homes, setHomes] = useState(() => town(1));
  const [round, setRound] = useState(0);
  const [running, setRunning] = useState(false);
  const random = useRef(seeded(1001));
  const sad = homes.filter((_, i) => unhappy(homes, i, want)).length;
  const start = town(seed);
  const reset = (n: number) => { random.current = seeded(1000 + n); setSeed(n); setHomes(town(n)); setRound(0); setRunning(false); };
  const step = () => { setHomes((h) => moveOnce(h, want, random.current).homes); setRound((r) => r + 1); };

  useEffect(() => {
    if (!running) return;
    if (sad === 0 || round >= 100) { setRunning(false); return; }
    const timer = setTimeout(() => { setHomes(moveOnce(homes, want, random.current).homes); setRound(round + 1); }, 120);
    return () => clearTimeout(timer);
  }, [running, homes, round, sad, want]);

  const like = likeness(homes);
  return (
    <>
      <div className="uni-controls"><Slider control={WANT} value={want} onChange={setWant} /></div>
      <div className="uni-row">
        <button type="button" className="exp-button" onClick={() => setRunning((r) => !r)} disabled={!running && (sad === 0 || round >= 100)}>{running ? 'หยุด' : 'รันจนหยุด'}</button>
        <button type="button" className="uni-quiet" onClick={step} disabled={running || sad === 0}>ย้ายหนึ่งรอบ</button>
        <button type="button" className="uni-quiet" onClick={() => reset(seed + 1)}>สุ่มเมืองใหม่</button>
        <button type="button" className="uni-quiet" onClick={() => reset(seed)}>เริ่มเมืองเดิม</button>
      </div>
      <Readouts items={[{ label: 'เพื่อนบ้านแบบเดียวกัน (เฉลี่ย)', value: `${like.toFixed(0)}%` }, { label: 'ตอนเริ่ม', value: `${likeness(start).toFixed(0)}%` }, { label: 'คนที่ยังไม่พอใจ', value: `${sad} คน` }, { label: 'รอบที่ย้าย', value: `${round}` }]} />
      <p className="uni-say" role="status">
        {running ? 'กำลังย้าย' : sad === 0 ? `ทุกคนพอใจแล้ว แต่ละคนขอแค่ ${want}% แต่ทั้งเมืองเหมือนกันเฉลี่ย ${like.toFixed(0)}%` : round >= 100 ? 'ครบ 100 รอบแล้วยังไม่หยุด ความต้องการสูงเกินกว่าที่เมืองนี้จัดได้' : 'กดรันเพื่อดูว่าเมืองเปลี่ยนไปอย่างไร'}
      </p>
      <svg className="uni-town" viewBox={`0 0 ${SIZE * 10} ${SIZE * 10}`} role="img" aria-label={`แผนที่เมือง วงกลมและสี่เหลี่ยมคือคนสองกลุ่ม เหมือนกันเฉลี่ย ${like.toFixed(0)}%`}>
        {homes.map((h, i) => {
          const [x, y] = [(i % SIZE) * 10, Math.floor(i / SIZE) * 10];
          // biome-ignore lint/suspicious/noArrayIndexKey: a house is its place on the map
          return h === 1 ? <circle key={i} cx={x + 5} cy={y + 5} r="4" fill="#2b52c4" /> : h === 2 ? <rect key={i} x={x + 1.3} y={y + 1.3} width="7.4" height="7.4" rx="1" fill="#c2570c" /> : null;
        })}
      </svg>
      <ul className="uni-legend"><li><i className="uni-dot" />กลุ่มวงกลม</li><li><i className="uni-square" />กลุ่มสี่เหลี่ยม</li><li>ช่องว่างคือบ้านว่าง</li></ul>
    </>
  );
}

// ─── Languages ───

const F1: Control = { key: 'f1', label: 'F1 (ปากกว้างขึ้น ค่ายิ่งสูง)', min: 200, max: 900, step: 10, start: 270, unit: 'Hz' };
const F2: Control = { key: 'f2', label: 'F2 (ลิ้นอยู่หน้าขึ้น ค่ายิ่งสูง)', min: 600, max: 2600, step: 10, start: 2290, unit: 'Hz' };

function Vowels() {
  const [f, setF] = useState({ f1: F1.start, f2: F2.start });
  const [silent, setSilent] = useState(false);
  const near = nearestVowel(f.f1, f.f2);
  const play = (f1: number, f2: number) => setSilent(!playVowel(f1, f2));
  const x = (f2: number) => 40 + ((2600 - f2) / 2000) * 340; // the front of the mouth is on the left, as phoneticians draw it
  const y = (f1: number) => 20 + ((f1 - 200) / 700) * 220;
  return (
    <>
      <div className="uni-controls">
        <Slider control={F1} value={f.f1} onChange={(f1) => setF((v) => ({ ...v, f1 }))} />
        <Slider control={F2} value={f.f2} onChange={(f2) => setF((v) => ({ ...v, f2 }))} />
      </div>
      <div className="uni-row"><button type="button" className="exp-button" onClick={() => play(f.f1, f.f2)}>ฟังเสียงนี้</button>
        {VOWELS.map((v) => <button key={v.ipa} type="button" className="uni-quiet" aria-label={`ฟังสระในคำว่า ${v.word}`} onClick={() => { setF({ f1: v.f1, f2: v.f2 }); play(v.f1, v.f2); }}>{`/${v.ipa}/ ${v.word}`}</button>)}</div>
      <p className="uni-say" role="status">{`ใกล้สระ /${near.ipa}/ ในคำว่า ${near.word} มากที่สุด`}</p>
      {silent && <p className="exp-error" role="alert">อุปกรณ์นี้เล่นเสียงไม่ได้</p>}
      <svg className="uni-vowels" viewBox="0 0 400 276" role="img" aria-label="แผนที่สระ แกนนอนคือ F2 จากสูงไปต่ำ แกนตั้งคือ F1 จากต่ำไปสูง">
        <rect x="40" y="20" width="340" height="220" fill="none" className="uni-grid" />
        <text x="40" y="258">F2 สูง (ลิ้นหน้า)</text><text x="380" y="258" textAnchor="end">F2 ต่ำ (ลิ้นหลัง)</text><text x="40" y="13">F1 ต่ำ (ปากแคบ)</text><text x="40" y="273">ขอบล่าง: F1 สูง (ปากกว้าง)</text>
        {VOWELS.map((v) => <text key={v.ipa} className={v === near ? 'uni-ipa is-near' : 'uni-ipa'} x={x(v.f2)} y={y(v.f1) + 5} textAnchor="middle">{v.ipa}</text>)}
        <circle cx={x(f.f2)} cy={y(f.f1)} r="12" fill="none" stroke="#2b52c4" strokeWidth="2" />
      </svg>
    </>
  );
}

const SPECIAL: Record<string, () => ReactNode> = { 'double-entry': DoubleEntry, 'tone-intervals': Tones, 'argument-check': Argument, neighbourhood: Neighbourhood, 'vowel-sounds': Vowels };
export const hasLab = (id: string) => Object.hasOwn(SLIDERS, id) || Object.hasOwn(SPECIAL, id);

export function Lab({ id, title }: { id: string; title: string }) {
  if (Object.hasOwn(SLIDERS, id)) return <SliderLab id={id} title={title} />;
  const Own = SPECIAL[id];
  return Own ? <Own /> : null;
}
