import { describe, expect, it } from 'vitest';
import { STAGES } from '../src/sim/stages.ts';
import { rateRules } from '../src/sim/evaluate.ts';

// ルール対決(案5): ライバルは2★以上・3★未満。3★の鍵の組み合わせ(tests/stages.test.ts で確かめている)なら必ず勝てる
describe('ルール対決のライバル', () => {
  for (const st of STAGES) {
    it(`ステージ${st.id}: ライバルの点は2★以上・3★未満で、かごの数とルールの行の数が同じ`, () => {
      expect(st.rival).toHaveLength(st.building.elevators);
      const r = rateRules(st, st.rival);
      expect(r.score).toBeGreaterThanOrEqual(st.stars[1]);
      expect(r.score).toBeLessThan(st.stars[2]);
      expect(r.score).toBe(st.rivalScore);
    });
  }
});
