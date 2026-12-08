import { describe, expect, it } from 'vitest';
import { PUZZLES } from '../src/sim/puzzles.ts';
import { createSim, step } from '../src/sim/sim.ts';
import { computeScore } from '../src/sim/score.ts';
import type { CardId } from '../src/sim/rules.ts';

function orderedSubsets(hand: readonly CardId[], max: number): CardId[][] {
  const out: CardId[][] = [[]];
  const rec = (cur: CardId[]): void => { if (cur.length >= max) return; for (const c of hand) if (!cur.includes(c)) { const n = [...cur, c]; out.push(n); rec(n); } };
  rec([]);
  return out;
}
function combos(rows: CardId[][], n: number): CardId[][][] {
  if (n === 0) return [[]];
  const o: CardId[][][] = [];
  for (const r of rows) for (const rest of combos(rows, n - 1)) o.push([r, ...rest]);
  return o;
}

describe('運行パズル', () => {
  for (const p of PUZZLES) {
    it(`${p.id}: 取りこぼし0の並べ方があり、3★はその中の一番良い点、取りこぼしのある並べ方は2★に届かない`, () => {
      const all = combos(orderedSubsets(p.hand!, Math.min(5, p.hand!.length)), p.building.elevators);
      const res = all.map((r) => {
        const s = createSim({ building: p.building, traffic: p.traffic, rules: r, script: p.script, startFloors: p.startFloors }, p.seed);
        while (!s.finished) step(s);
        return { missed: s.stats.missed, score: computeScore(s.stats, p.stars).score, spawned: s.stats.spawned };
      });
      const sols = res.filter((x) => x.missed === 0);
      expect(sols.length).toBeGreaterThan(0);
      expect(Math.max(...sols.map((x) => x.score))).toBe(p.stars[2]);
      for (const f of res.filter((x) => x.missed > 0)) expect(f.score).toBeLessThan(p.stars[1]);
      expect(res[0]!.spawned).toBe(p.script!.length);
      expect(p.stars[0]).toBeLessThanOrEqual(p.stars[1]);
      expect(p.stars[1]).toBeLessThanOrEqual(p.stars[2]);
    });
  }
  it('台本のない日は今までどおり(台本は乱数の消費を変えない)', () => {
    const st = PUZZLES[0]!;
    const a = createSim({ building: st.building, traffic: st.traffic }, 5);
    const b = createSim({ building: st.building, traffic: st.traffic, script: [] }, 5);
    for (let i = 0; i < 200; i++) { step(a); step(b); }
    expect(a.rng.getState()).toBe(b.rng.getState());
  });
});
