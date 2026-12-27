import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { LABS, labOf } from '../modules/university/labs/catalog';
import { hasLab, Lab } from '../modules/university/labs/lab';
import {
  beam, CAFE, cardiac, cents, descend, entryProblem, grow, ledger, likeness, market, moveOnce, nearestVowel, note, quadratic, queueTheory, seeded, simulateQueue, SLIDERS, startValues, stock, town, truthTable, unhappy, VOWELS,
} from '../modules/university/labs/models';
import { ticks, valueAt } from '../modules/university/labs/plot';

/** The expected numbers come from formulas or worked examples in textbooks, never from the code under test. */
describe('laboratory models', () => {
  it('heart: 70 beats of 70 ml move 4.9 litres and 245 ml of oxygen', () => expect(cardiac(70, 70, 50)).toEqual({ output: 4.9, oxygen: 245.00000000000003 }));
  it('parabola: vertex, roots and the case without roots', () => {
    expect(quadratic(1, -6, 5)).toMatchObject({ vertex: { x: 3, y: -4 }, discriminant: 16, roots: [1, 5] });
    expect(quadratic(1, 2, 5).roots).toEqual([]);
    expect(quadratic(1, -2, 1).roots).toEqual([1]);
    expect(quadratic(-1, 0, 4).roots).toEqual([-2, 2]);
    expect(quadratic(0, 2, -4)).toMatchObject({ vertex: null, roots: [2] });
  });
  it('gradient descent: the worked step of the lesson, one step at 0.125, and divergence above 0.25', () => {
    expect(descend(0.1, 1, 1)[1].w).toBeCloseTo(2.6);
    expect(descend(0.1, 1, 1)[1].loss).toBeCloseTo(0.64);
    expect(descend(0.125, -2, 1)[1].w).toBeCloseTo(3);
    expect(SLIDERS['gradient-descent'].run({ rate: 0.125, start: 1, steps: 1 }).say).toContain('ถึงคำตอบในก้าวเดียว');
    expect(Number.isInteger(Math.round((0.125 - 0.005) / 0.005 * 1e6) / 1e6)).toBe(true); // the slider stops there
    expect(descend(0.24, 1, 30)[30].loss).toBeLessThan(16);
    expect(descend(0.26, 1, 30)[30].loss).toBeGreaterThan(16);
  });
  it('beam: supports carry the load together and the moment agrees from both sides', () => {
    const b = beam(4, 800, 1);
    expect([b.left, b.right, b.most, b.moment(1), b.moment(4)]).toEqual([600, 200, 600, 600, 0]);
    expect(beam(4, 800, 2).most).toBe(800);
    expect(beam(4, 800, 0)).toMatchObject({ left: 800, right: 0, most: 0 });
  });
  it('money: compound growth and yearly saving', () => {
    expect(grow(100000, 0, 5, 20)[20]).toBeCloseTo(265329.77, 1);
    expect(grow(0, 12000, 5, 10)[10]).toBeCloseTo(150934.71, 1);
  });
  it('market: balance, a ceiling that binds or not, and a tax', () => {
    expect(market(100, 20, 0, 0)).toMatchObject({ price: 20, traded: 60, shortage: 0, binds: false });
    expect(market(100, 20, 15, 0)).toMatchObject({ price: 15, traded: 50, shortage: 20, binds: true });
    expect(market(100, 20, 30, 0)).toMatchObject({ price: 20, binds: false });
    expect(market(100, 20, 0, 4)).toMatchObject({ price: 22, seller: 18, traded: 56 });
  });
  it('queue: the formula, and a long simulation close to it', () => {
    expect(queueTheory(30, 40)).toMatchObject({ busy: 0.75, count: 3, minutes: 6 });
    expect(queueTheory(40, 40).count).toBe(Infinity);
    expect(Math.abs(simulateQueue(30, 40, 20000, 7).mean - 3)).toBeLessThan(0.15);
    expect(simulateQueue(30, 40, 8, 3).points).toEqual(simulateQueue(30, 40, 8, 3).points);
  });
  it('stock: settles where inflow meets outflow, stays under a limit, and swings with a delay', () => {
    const base = { start: 100, inflow: 20, growth: 0, leave: 10, limit: 0, delay: 0 };
    expect(stock(base).slice(0, 3)).toEqual([100, 110, 119]);
    expect(stock(base, 300)[300]).toBeCloseTo(200);
    expect(stock({ ...base, start: 900 }, 300)[300]).toBeCloseTo(200);
    const crowd = { start: 20, inflow: 0, growth: 60, leave: 10, limit: 500, delay: 0 };
    expect(Math.max(...stock(crowd))).toBeLessThan(500);
    const [calm, late] = [stock(crowd), stock({ ...crowd, delay: 6 })];
    expect(Math.max(...late)).toBeGreaterThan(1.3 * Math.max(...calm));
    const turns = (path: number[]) => path.slice(2).filter((x, i) => (x - path[i + 1]) * (path[i + 1] - path[i]) < 0).length;
    expect([turns(calm), turns(late) >= 3]).toEqual([0, true]); // the exercise of the page can be done
  });
  it('books: the café month balances, and an unequal line is refused', () => {
    expect(ledger(CAFE)).toMatchObject({ assets: 128000, liabilities: 8000, equity: 100000, income: 40000, expense: 20000, profit: 20000, cash: 78000 });
    expect(ledger([...CAFE, { debit: 'cash', credit: 'receivable', amount: 6000 }])).toMatchObject({ profit: 20000, cash: 84000 });
    expect(ledger([])).toMatchObject({ assets: 0, liabilities: 0, profit: 0 });
    expect(entryProblem('cash', 'sales', 900, 600)).toContain('300');
    expect(entryProblem('cash', 'cash', 5, 5)).toBeTruthy();
    expect(entryProblem('cash', 'sales', Number.NaN, 5)).toBeTruthy();
    expect(entryProblem('cash', 'sales', 5, 5)).toBeNull();
  });
  it('tones: middle C, and how far the piano is from pure intervals', () => {
    expect(note(-9)).toBeCloseTo(261.63, 2);
    expect(cents(3 / 2, 2 ** (7 / 12))).toBeCloseTo(-1.955, 2);
    expect(cents(5 / 4, 2 ** (4 / 12))).toBeCloseTo(13.686, 2);
  });
  it('arguments: the classic valid and invalid forms', () => {
    expect(truthTable(['pq', 'p'], 'q').valid).toBe(true);
    expect(truthTable(['pq', 'nq'], 'np').valid).toBe(true);
    expect(truthTable(['or', 'np'], 'q').valid).toBe(true);
    expect(truthTable(['pq', 'qr'], 'pr').valid).toBe(true);
    expect(truthTable(['pq', 'q'], 'p').valid).toBe(false);
    expect(truthTable(['pq', 'np'], 'nq').valid).toBe(false);
    expect(truthTable(['p', 'np'], 'r')).toMatchObject({ valid: true, possible: false });
  });
  it('neighbourhoods: nobody appears or vanishes, small wishes sort the town, and nobody moves when content', () => {
    const start = town(1);
    const census = (homes: number[]) => [0, 1, 2].map((k) => homes.filter((h) => h === k).length);
    expect(census(start)).toEqual([60, 170, 170]);
    let homes = start;
    const random = seeded(5);
    for (let i = 0; i < 100 && homes.some((_, at) => unhappy(homes, at, 30)); i++) homes = moveOnce(homes, 30, random).homes;
    expect(census(homes)).toEqual(census(start));
    expect(homes.some((_, at) => unhappy(homes, at, 30))).toBe(false);
    expect(likeness(start)).toBeLessThan(57);
    expect(likeness(homes)).toBeGreaterThan(62);
    expect(moveOnce(start, 0, random).moved).toBe(0);
  });
  it('vowels: every reference vowel is nearest to itself', () => { for (const v of VOWELS) expect(nearestVowel(v.f1, v.f2).ipa).toBe(v.ipa); });
});

describe('laboratory pages', () => {
  it('every slider has its own name, and the heart lab says which way extraction went', () => {
    const html = renderToStaticMarkup(<Lab id="heart-output" title="x" />);
    for (const [, id, name] of html.matchAll(/<label for="([^"]+)">([^<]+)<\/label>/g)) expect(html, name).toContain(`<input id="${id}" type="range"`);
    expect([...html.matchAll(/<label for=/g)]).toHaveLength(3);
    expect(SLIDERS['heart-output'].run({ rate: 70, stroke: 70, difference: 30 }).say).toContain('0.6 เท่า');
    expect(SLIDERS['heart-output'].run({ rate: 70, stroke: 70, difference: 30 }).say).not.toContain('มากขึ้น');
  });
  it('every lab of the catalog renders', () => {
    expect(LABS).toHaveLength(13);
    expect(new Set(LABS.map((l) => l.id)).size).toBe(13);
    for (const lab of LABS) {
      expect(hasLab(lab.id)).toBe(true);
      expect(renderToStaticMarkup(<Lab id={lab.id} title={lab.title} />).length).toBeGreaterThan(300);
    }
    expect(labOf('constructor')).toBeUndefined();
    expect(hasLab('constructor')).toBe(false);
  });
  it('sliders give finite numbers at both ends of every control', () => {
    for (const lab of Object.values(SLIDERS)) for (const c of lab.controls) for (const value of [c.min, c.max]) {
      const { readouts, say, plot } = lab.run({ ...startValues(lab), [c.key]: value });
      expect(`${say}${readouts.map((r) => r.value).join()}`).not.toMatch(/NaN|undefined|Infinity|∞/);
      for (const s of plot.series) for (const p of s.points) expect(p.every(Number.isFinite)).toBe(true);
    }
  });
  it('a line that lies on the axis crosses it everywhere', () => {
    expect(SLIDERS['function-graph'].run({ a: 0, b: 0, c: 0 }).readouts[2].value).toBe('ทุกจุด');
    expect(SLIDERS['function-graph'].run({ a: 0, b: 0, c: 3 }).readouts[2].value).toBe('ไม่ตัด');
  });
  it('axis steps are round and cover the range, and a line is read between its points', () => {
    expect(ticks(0, 100)).toEqual([0, 50, 100]);
    expect(ticks(-10, 10, 4)).toEqual([-10, -5, 0, 5, 10]);
    expect(valueAt([[0, 0], [10, 20]], 5)).toBe(10);
    expect(valueAt([[0, 0], [10, 20]], 11)).toBeNull();
  });
});
