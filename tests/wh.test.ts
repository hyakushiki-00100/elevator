import { describe, expect, it } from 'vitest';
import { conserved, createWh, rateWh, scoreOf, stepWh, BATTERY_MAX, type CardId, type WhState } from '../src/wh/sim.ts';
import { WH_STAGES } from '../src/wh/stages.ts';

const all = (n: number, r: CardId[]): CardId[][] => Array.from({ length: n }, () => r);
function run(stageIdx: number, rules: CardId[][], seed = 1): { s: WhState; checks: boolean } {
  const st = WH_STAGES[stageIdx]!;
  const s = createWh({ ...st.cfg, rules }, seed);
  let checks = true;
  let guard = 0;
  while (!s.finished) {
    stepWh(s);
    if (!conserved(s)) checks = false;
    for (const u of s.units) {
      const load = u.load.map((id) => s.pkgs.find((p) => p.id === id)!);
      const size = load.reduce((a, p) => a + (p.heavy ? 2 : 1), 0);
      if (size > (u.kind === 'robot' ? 2 : 1)) checks = false;
      if (u.kind === 'drone' && load.some((p) => p.heavy)) checks = false;
      if (u.battery < 0 || u.battery > BATTERY_MAX) checks = false;
    }
    if (++guard > 20000) throw new Error('終わらない');
  }
  return { s, checks };
}

describe('倉庫ゲームの sim', () => {
  WH_STAGES.forEach((st, i) => {
    const n = st.cfg.robots + st.cfg.drones;
    it(`ステージ${st.id}: 荷物の数が合い、積める量・重い荷物・電池の決まりを守り、1日が終わる`, () => {
      for (const seed of [1, 2, 3]) {
        expect(run(i, all(n, ['nearest']), seed).checks).toBe(true);
        expect(run(i, all(n, ['sameDock', 'heavyFirst', 'nearest']), seed).checks).toBe(true);
      }
    });
    it(`ステージ${st.id}: 決定的(同じシード・同じルールなら同じ点)`, () => {
      const a = run(i, all(n, ['nearest']), 7).s, b = run(i, all(n, ['nearest']), 7).s;
      expect(scoreOf(a.stats)).toBe(scoreOf(b.stats));
      expect(a.stats).toEqual(b.stats);
    });
  });

  it('カードがないと、運び手は荷物を取りに行かない(手で指示する日)', () => {
    const { s } = run(0, [[]]);
    expect(s.stats.picked).toBe(0);
  });

  it('ステージ2の鍵: 「まとめる」を置くと、全員[近い]より1割以上高い', () => {
    const st = WH_STAGES[1]!;
    const base = rateWh(st.cfg, all(2, ['nearest']), st.seed).score;
    const key = rateWh(st.cfg, all(2, ['sameDock', 'nearest']), st.seed).score;
    expect(key).toBeGreaterThan(base * 1.1);
    expect(key).toBeGreaterThanOrEqual(st.stars[2]);
    expect(base).toBeLessThan(st.stars[2]);
  });

  it('ステージ3の鍵: ロボに「重い優先」を置くと3★、置かないと届かない', () => {
    const st = WH_STAGES[2]!;
    const key = rateWh(st.cfg, [['sameDock', 'heavyFirst', 'nearest'], ['nearest'], ['nearest']], st.seed).score;
    const noHeavy = rateWh(st.cfg, [['sameDock', 'nearest'], ['nearest'], ['nearest']], st.seed).score;
    expect(key).toBeGreaterThanOrEqual(st.stars[2]);
    expect(noHeavy).toBeLessThan(st.stars[2]);
  });
});
