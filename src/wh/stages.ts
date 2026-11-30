// 倉庫ゲーム(仮)のステージ。数値は試作の値(tools/tmp/whcal.ts で測って決める)
import { parseGrid, TPS, type CardId, type Phase, type WhConfig } from './sim.ts';

export interface WhStage {
  id: number;
  seed: number;
  cfg: WhConfig;
  /**
   * 星1・2・3に必要な点(カードだけの日は20日平均。2026-11-30 tools/tmp/whcal2.ts で測った):
   * 1=全員[近い] 2290 / 2=全員[近い] 2747・[まとめる,近い]×2 3285 / 3=全員[近い] 6220・重い優先なしの最良 6479・最良 6794 /
   * 4=全員[近い] 7634・まとめるなし 7874・重い優先なし 7891・最良 8054
   */
  stars: [number, number, number];
  /** 持っているカードがこの枚数以上で開く */
  opensAt: number;
}

const MIN = 60 * TPS;
const day = (a: number, b: number, c: number, d: number): Phase[] => [
  { ticks: MIN, rate: a, rateEnd: b },
  { ticks: MIN, rate: b, rateEnd: c },
  { ticks: MIN, rate: c, rateEnd: d },
];

export const WH_STAGES: readonly WhStage[] = [
  {
    // 1: 小さな倉庫。ロボ1台、出荷口2つ。手で動かして覚える
    id: 1,
    seed: 2001,
    cfg: {
      grid: parseGrid([
        '..........',
        '.##.##.##1',
        '..........',
        '.##.##.##.',
        '..........',
        '.##.##.##2',
        'R.........',
      ]),
      robots: 1, drones: 0, phases: day(0.008, 0.011, 0.014, 0.018), heavyShare: 0, patience: 25 * TPS, overtime: 20 * TPS,
    },
    stars: [800, 1600, 2250],
    opensAt: 0,
  },
  {
    // 2: 出荷口が左の端に集まっていて遠い。ロボは2個まで積めるので、同じ出荷口へ行く荷物をまとめると速い(鍵: まとめる)
    id: 2,
    seed: 2002,
    cfg: {
      grid: parseGrid([
        '1.............',
        '..............',
        '2....##.##.##.',
        '.....##.##.##.',
        '3....##.##.##.',
        '..............',
        'R.R...........',
      ]),
      robots: 2, drones: 0, phases: day(0.02, 0.025, 0.03, 0.035), heavyShare: 0, patience: 30 * TPS, overtime: 20 * TPS,
    },
    stars: [1300, 2600, 3150],
    opensAt: 2,
  },
  {
    // 3: ドローン2台とロボ1台。重い荷物が多く、ドローンは運べない。ロボは重い荷物を優先すべき(鍵: 重い優先)
    id: 3,
    seed: 2003,
    cfg: {
      grid: parseGrid([
        'C............',
        '.##.##.##.##1',
        '.............',
        '.##.##.##.##2',
        '.............',
        '.##.##.##.##3',
        'R.....D.....D',
      ]),
      robots: 1, drones: 2, phases: day(0.035, 0.042, 0.049, 0.056), heavyShare: 0.45, patience: 25 * TPS, overtime: 20 * TPS,
    },
    stars: [3000, 6000, 6650],
    opensAt: 3,
  },
  {
    // 4: 出荷口が遠く、重い荷物もある。ロボ2台+ドローン2台(鍵: まとめる+重い優先)
    id: 4,
    seed: 2004,
    cfg: {
      grid: parseGrid([
        '1.....C........',
        '...............',
        '2....##.##.##..',
        '.....##.##.##..',
        '3....##.##.##..',
        '...............',
        'R.R....D.....D.',
      ]),
      robots: 2, drones: 2, phases: day(0.03, 0.037, 0.044, 0.05), heavyShare: 0.35, patience: 30 * TPS, overtime: 20 * TPS,
    },
    stars: [3800, 7500, 7950],
    opensAt: 3,
  },
];

/** 1日を終えるごとに手に入るカード(試作。担当の半分・一番待っている荷物は、効くステージが作れていないので出さない) */
export const WH_UNLOCKS: readonly (readonly CardId[])[] = [['nearest'], ['sameDock'], ['heavyFirst']];
