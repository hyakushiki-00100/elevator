// 運行パズル(案1の試作、2026-12-08): 乗客の流れを乱数ではなく「台本」にした短い問題。
// どの問題も「狙いのカードの並べ方でだけ、全員を運べる(取りこぼし0)」ように、台本を乱数で作って総当たりで確かめて選んだ
// (tools/tmp/puzgen.ts。確かめは tests/puzzles.test.ts)。星: 3★=一番良い並べ方の点 / 2★=取りこぼしのある並べ方のどれよりも高い点(3★の6割より低ければ6割)/ 1★=2★の半分。
import { makeBuilding } from './building.ts';
import type { ScriptedPassenger } from './sim.ts';
import type { Stage } from './stages.ts';
import { makePhase } from './traffic.ts';
import type { CardId } from './rules.ts';

/** [現れる tick, 出発階, 行き先, 荷物持ちなら1, 我慢の限界 tick](階は0が1階) */
type Row = [number, number, number, number, number];

interface PuzzleDef {
  id: number;
  floors: number;
  elevators: number;
  capacity: number;
  look: Stage['look'];
  hand: CardId[];
  start: number[];
  rows: Row[];
  stars: [number, number, number];
  /** 狙いの考え方(説明。画面には出さない) */
  note: string;
}

const DEFS: PuzzleDef[] = [
  {
    id: 101, floors: 5, elevators: 1, capacity: 6, look: 'plain', hand: ['nearest'], start: [0],
    rows: [[0, 3, 0, 0, 450], [90, 1, 4, 0, 450], [200, 4, 2, 0, 450], [320, 2, 0, 0, 450], [420, 0, 3, 0, 450]],
    stars: [122, 244, 407], note: '練習: 「近い」を置けば全員を運べる',
  },
  {
    id: 102, floors: 5, elevators: 1, capacity: 6, look: 'plain', hand: ['nearest', 'sameDir'], start: [4],
    rows: [[81, 2, 0, 0, 399], [106, 4, 1, 0, 399], [116, 4, 1, 0, 399], [182, 4, 0, 0, 399], [230, 4, 3, 0, 399], [281, 2, 1, 0, 399], [450, 0, 1, 0, 399], [463, 1, 2, 0, 399]],
    stars: [181, 363, 606], note: '「同じ方向」を「近い」の上に(下りの途中で拾う)。5通り中この1通りだけ',
  },
  {
    id: 103, floors: 6, elevators: 1, capacity: 6, look: 'plain', hand: ['nearest', 'sameDir'], start: [2],
    rows: [[0, 1, 5, 0, 310], [38, 3, 0, 0, 310], [177, 1, 0, 0, 310], [178, 2, 3, 0, 310], [280, 2, 5, 0, 310], [288, 3, 1, 0, 310], [441, 2, 3, 0, 310], [474, 2, 1, 0, 310], [680, 0, 2, 0, 310]],
    stars: [268, 536, 789], note: '今度は「近い」を上に(「同じ方向」が上だと遠回りで間に合わない)',
  },
  {
    id: 104, floors: 7, elevators: 1, capacity: 8, look: 'department', hand: ['nearest', 'express'], start: [1],
    rows: [[46, 0, 6, 0, 449], [176, 0, 6, 0, 449], [331, 0, 4, 0, 449], [473, 3, 6, 0, 449], [720, 0, 6, 0, 449], [808, 0, 4, 0, 449], [895, 4, 6, 0, 449], [897, 0, 5, 0, 449]],
    stars: [186, 372, 592], note: '「急行」を「近い」の上に(空になったら1階へ戻る)',
  },
  {
    id: 105, floors: 7, elevators: 2, capacity: 6, look: 'hotel', hand: ['nearest', 'zoneLow', 'zoneHigh'], start: [5, 3],
    rows: [[105, 6, 4, 0, 323], [110, 4, 5, 0, 323], [193, 0, 1, 0, 323], [250, 1, 0, 0, 323], [281, 5, 6, 0, 323], [492, 3, 1, 0, 323], [495, 5, 4, 0, 323], [612, 0, 2, 0, 323], [735, 3, 0, 0, 323], [758, 6, 4, 0, 323], [783, 6, 4, 0, 323], [805, 6, 5, 0, 323]],
    stars: [462, 924, 1019], note: '下層と上層に分ける',
  },
  {
    id: 106, floors: 7, elevators: 2, capacity: 6, look: 'department', hand: ['nearest', 'noBulky'], start: [5, 1],
    rows: [[141, 2, 5, 0, 309], [223, 0, 3, 1, 309], [297, 0, 4, 1, 309], [487, 4, 3, 1, 309], [627, 6, 2, 0, 309], [646, 0, 5, 0, 309], [653, 0, 2, 0, 309], [740, 0, 3, 0, 309], [799, 4, 2, 1, 309], [897, 3, 4, 0, 309]],
    stars: [386, 772, 856], note: '片方のかごだけ「大荷物お断り」',
  },
];

function toStage(d: PuzzleDef, i: number): Stage {
  const script: ScriptedPassenger[] = d.rows.map(([tick, origin, dest, bulky, patience]) => ({ tick, origin, dest, kind: bulky ? 'luggage' : 'normal', patience }));
  const end = Math.max(...d.rows.map((r) => r[0])) + 60;
  return {
    id: d.id,
    seed: 1,
    building: makeBuilding({ floors: d.floors, elevators: d.elevators, capacity: d.capacity, speed: 30 }),
    traffic: { phases: [makePhase({ ticks: end, rate: 0 })], overtimeTicks: 900 },
    stars: d.stars,
    opensAt: i,
    look: d.look,
    rival: Array.from({ length: d.elevators }, () => ['nearest'] as CardId[]),
    rivalScore: 0,
    script,
    startFloors: d.start,
    hand: d.hand,
  };
}

export const PUZZLE_DEFS: readonly PuzzleDef[] = DEFS;
export const PUZZLES: readonly Stage[] = DEFS.map(toStage);
