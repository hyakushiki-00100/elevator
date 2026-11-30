// 倉庫ゲーム(仮。Rule the Lift のエレベーターを無くして転用する試作、2026-11-30)のシミュレーション本体。
// 升目の倉庫で、ロボ(通路を走る・2個まで・重い荷物も可)とドローン(棚の上をまっすぐ飛ぶ・1個だけ・重い荷物は不可・電池)が、
// 棚の前に現れる荷物を、決まった出荷口へ運ぶ。運び手ごとに「ルールのカード」を上から順に確かめ、最初に当てはまったカードが次の荷物を決める。
// DOM や描画に依存しない。乱数は Rng だけを使い、位置はすべて整数で持つ(同じシード・同じルールなら必ず同じ結果)。
import { Rng } from '../sim/rng.ts';

export const TPS = 30;
/** 1マス = 1000 単位(位置は整数で持つ) */
export const U = 1000;

export type CellKind = 'floor' | 'shelf' | 'dock' | 'charger';
export type UnitKind = 'robot' | 'drone';
export type CardId = 'nearest' | 'sameDock' | 'heavyFirst' | 'oldest' | 'zoneLeft' | 'zoneRight';
/** カードの番号(共有文字列などで使うときのため。末尾に足すだけにし、並べ替えない) */
export const CARD_ORDER: readonly CardId[] = ['nearest', 'sameDock', 'heavyFirst', 'oldest', 'zoneLeft', 'zoneRight'];
/** 行き先を決めず、運び手が応える荷物を絞るだけのカード(どの枠に置いても効く) */
export const FILTER_CARDS: readonly CardId[] = ['zoneLeft', 'zoneRight'];

// ---- 数値(試作の値) ----
/** ロボの速さ(単位/tick)。1マス約0.4秒 */
export const ROBOT_SPEED = 80;
/** ドローンの速さ(単位/tick、縦横それぞれ)。1マス約0.28秒 */
export const DRONE_SPEED = 120;
export const ROBOT_CAP = 2;
export const DRONE_CAP = 1;
/** 荷物を取る・置くのにかかる時間 */
export const ACTION_TICKS = 12;
/** 電池の満タン(飛んでいる1tickで1減る = 50秒飛べる) */
export const BATTERY_MAX = 1500;
/** 電池がこれ未満で、荷物を持っていなければ、充電台へ戻る */
export const BATTERY_LOW = 450;
/** 充電台で1tickに増える電池(満タンまで約5秒) */
export const CHARGE_PER_TICK = 10;

export interface Grid {
  w: number;
  h: number;
  cells: CellKind[];
  /** 出荷口(番号順) */
  docks: { x: number; y: number }[];
  chargers: { x: number; y: number }[];
  robotStarts: { x: number; y: number }[];
  droneStarts: { x: number; y: number }[];
  /** 荷物が現れるマス(棚の隣の通路) */
  pickSpots: { x: number; y: number }[];
  /** ロボが通れるマスどうしの距離(マス数)。dist[a * n + b]、通れなければ -1 */
  dist: Int16Array;
}

/**
 * 地図の文字列から升目を作る。
 * '.' 通路 / '#' 棚 / '1'〜'9' 出荷口 / 'C' 充電台 / 'R' ロボの出発点(通路) / 'D' ドローンの出発点(通路)
 */
export function parseGrid(rows: readonly string[]): Grid {
  const h = rows.length;
  const w = rows[0]!.length;
  const cells: CellKind[] = [];
  const docks: { x: number; y: number; n: number }[] = [];
  const chargers: { x: number; y: number }[] = [];
  const robotStarts: { x: number; y: number }[] = [];
  const droneStarts: { x: number; y: number }[] = [];
  for (let y = 0; y < h; y++) {
    if (rows[y]!.length !== w) throw new Error('地図の行の長さがそろっていない');
    for (let x = 0; x < w; x++) {
      const c = rows[y]![x]!;
      if (c === '#') cells.push('shelf');
      else if (c >= '1' && c <= '9') { cells.push('dock'); docks.push({ x, y, n: Number(c) }); }
      else if (c === 'C') { cells.push('charger'); chargers.push({ x, y }); }
      else {
        cells.push('floor');
        if (c === 'R') robotStarts.push({ x, y });
        if (c === 'D') droneStarts.push({ x, y });
      }
    }
  }
  docks.sort((a, b) => a.n - b.n);
  const pickSpots: { x: number; y: number }[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (cells[y * w + x] !== 'floor') continue;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx!, ny = y + dy!;
        return nx >= 0 && ny >= 0 && nx < w && ny < h && cells[ny * w + nx] === 'shelf';
      });
      if (nb) pickSpots.push({ x, y });
    }
  }
  const n = w * h;
  const dist = new Int16Array(n * n).fill(-1);
  const walk = (i: number): boolean => cells[i] !== 'shelf';
  for (let s = 0; s < n; s++) {
    if (!walk(s)) continue;
    const q = [s];
    dist[s * n + s] = 0;
    for (let qi = 0; qi < q.length; qi++) {
      const c = q[qi]!;
      const cx = c % w, cy = Math.floor(c / w);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = ny * w + nx;
        if (!walk(ni) || dist[s * n + ni] !== -1) continue;
        dist[s * n + ni] = dist[s * n + c]! + 1;
        q.push(ni);
      }
    }
  }
  return { w, h, cells, docks: docks.map(({ x, y }) => ({ x, y })), chargers, robotStarts, droneStarts, pickSpots, dist };
}

export interface Phase {
  ticks: number;
  /** 1tickあたりの荷物の現れやすさ(始め→終わりへ直線で変える) */
  rate: number;
  rateEnd: number;
}

export interface WhConfig {
  grid: Grid;
  robots: number;
  drones: number;
  phases: readonly Phase[];
  /** 重い荷物の割合(ドローンは運べない。ロボは1個で荷台がいっぱいになる) */
  heavyShare: number;
  /** 荷物が待てる時間(tick)。過ぎると消える(取りこぼし) */
  patience: number;
  /** 1日の終わりの延長(新しい荷物は来ない。運び終えるか、これを過ぎたら終わり) */
  overtime: number;
  /** 運び手ごとのルール(ロボが先、ドローンが後) */
  rules?: readonly (readonly CardId[])[];
}

export interface Pkg {
  id: number;
  x: number;
  y: number;
  dock: number;
  heavy: boolean;
  spawnTick: number;
  state: 'waiting' | 'carried' | 'done' | 'missed';
  /** 取りに向かっている・運んでいる運び手(いなければ null) */
  unit: number | null;
  pickTick: number;
}

export type Target =
  | { kind: 'pick'; pkg: number }
  | { kind: 'drop'; dock: number }
  | { kind: 'charge'; charger: number };

export interface Unit {
  id: number;
  kind: UnitKind;
  /** 位置(単位)。マスの中心は (x + 0.5) * U ではなく x * U とする */
  px: number;
  py: number;
  /** ロボ: 今いる(最後に通った)マスと、向かっている隣のマス */
  cell: number;
  next: number | null;
  load: number[];
  target: Target | null;
  /** 取る・置く・充電の残り時間 */
  busy: number;
  battery: number;
  charging: boolean;
  rules: readonly CardId[];
  /** 今の行き先を決めたカードの枠(カード以外で決めたら -1) */
  ruleIndex: number;
  /** 手動の指示で動いている */
  manual: boolean;
  /** 向き(描画用。-1 左 / 1 右) */
  face: -1 | 1;
}

export interface WhStats {
  spawned: number;
  picked: number;
  delivered: number;
  missed: number;
  totalWait: number;
  points: number;
}

export type WhEvent =
  | { type: 'spawn'; pkg: number }
  | { type: 'pick'; unit: number; pkg: number }
  | { type: 'deliver'; unit: number; pkg: number; dock: number; points: number }
  | { type: 'miss'; pkg: number; x: number; y: number }
  | { type: 'charged'; unit: number };

export interface WhState {
  cfg: WhConfig;
  rng: Rng;
  tick: number;
  dayTicks: number;
  units: Unit[];
  pkgs: Pkg[];
  stats: WhStats;
  events: WhEvent[];
  finished: boolean;
  manualUsed: boolean;
  nextId: number;
  phaseIndex: number;
}

export type WhCommand =
  | { type: 'pick'; unit: number; pkg: number }
  | { type: 'drop'; unit: number; dock: number };

export function createWh(cfg: WhConfig, seed: number): WhState {
  const g = cfg.grid;
  const units: Unit[] = [];
  const total = cfg.robots + cfg.drones;
  for (let i = 0; i < total; i++) {
    const kind: UnitKind = i < cfg.robots ? 'robot' : 'drone';
    const starts = kind === 'robot' ? g.robotStarts : g.droneStarts;
    const st = starts[(kind === 'robot' ? i : i - cfg.robots) % Math.max(1, starts.length)] ?? g.chargers[0] ?? { x: 0, y: 0 };
    units.push({
      id: i, kind, px: st.x * U, py: st.y * U, cell: st.y * g.w + st.x, next: null, load: [], target: null, busy: 0,
      battery: BATTERY_MAX, charging: false, rules: cfg.rules?.[i] ?? [], ruleIndex: -1, manual: false, face: 1,
    });
  }
  return {
    cfg, rng: new Rng(seed), tick: 0, dayTicks: cfg.phases.reduce((a, p) => a + p.ticks, 0), units, pkgs: [],
    stats: { spawned: 0, picked: 0, delivered: 0, missed: 0, totalWait: 0, points: 0 }, events: [], finished: false,
    manualUsed: false, nextId: 1, phaseIndex: 0,
  };
}

/** 1個運んだときの点(Rule the Lift と同じ式: 待たせた秒数が短いほど高い) */
export function deliveryPoints(waitTicks: number): number {
  return Math.max(20, 100 - Math.floor((Math.max(0, waitTicks) * 3) / TPS));
}
export const PENALTY_PER_MISS = 50;

export function scoreOf(s: WhStats): number {
  return Math.max(0, s.points - s.missed * PENALTY_PER_MISS);
}

const cellOf = (g: Grid, x: number, y: number): number => y * g.w + x;

/** 運び手から、あるマスまでの距離(ロボ: 通路のマス数×U / ドローン: 縦横の大きいほう) */
export function travel(s: WhState, u: Unit, x: number, y: number): number {
  const g = s.cfg.grid;
  if (u.kind === 'drone') return Math.max(Math.abs(u.px - x * U), Math.abs(u.py - y * U));
  const from = u.next ?? u.cell;
  const d = g.dist[from * g.w * g.h + cellOf(g, x, y)]!;
  if (d < 0) return 1e9;
  // 次のマスへ向かう途中なら、そこまでの残りを足す
  const fx = (from % g.w) * U, fy = Math.floor(from / g.w) * U;
  return d * U + Math.abs(u.px - fx) + Math.abs(u.py - fy);
}

function sizeOf(p: Pkg): number {
  return p.heavy ? 2 : 1;
}
function loadSize(s: WhState, u: Unit): number {
  let n = 0;
  for (const id of u.load) n += sizeOf(s.pkgs.find((p) => p.id === id)!);
  return n;
}
function capOf(u: Unit): number {
  return u.kind === 'robot' ? ROBOT_CAP : DRONE_CAP;
}

/** この運び手が今取りに行ける荷物か(ドローンは重い荷物を運べない・積める量・担当の半分) */
export function canTake(s: WhState, u: Unit, p: Pkg): boolean {
  if (p.state !== 'waiting') return false;
  if (p.unit !== null && p.unit !== u.id) return false;
  if (u.kind === 'drone' && p.heavy) return false;
  if (loadSize(s, u) + sizeOf(p) > capOf(u)) return false;
  return inZone(u.rules, p.x, s.cfg.grid.w);
}

/** 担当の半分のカード: 左だけ/右だけ。両方置けば全体。なければ全体 */
export function inZone(rules: readonly CardId[], x: number, w: number): boolean {
  const l = rules.includes('zoneLeft'), r = rules.includes('zoneRight');
  if (l === r) return true;
  const left = x < w / 2;
  return l ? left : !left;
}

type CardFn = (s: WhState, u: Unit, cand: Pkg[]) => Pkg | null;
function nearestOf(s: WhState, u: Unit, list: Pkg[]): Pkg | null {
  let best: Pkg | null = null;
  let bd = Infinity;
  for (const p of list) {
    const d = travel(s, u, p.x, p.y);
    if (d < bd || (d === bd && best !== null && p.id < best.id)) { bd = d; best = p; }
  }
  return best;
}
export const CARDS: Record<CardId, CardFn> = {
  nearest: (s, u, c) => nearestOf(s, u, c),
  // 同じ出荷口へまとめる: 荷物を持っているとき、同じ出荷口へ行く荷物のうち一番近いもの
  sameDock: (s, u, c) => {
    if (u.load.length === 0) return null;
    const docks = new Set(u.load.map((id) => s.pkgs.find((p) => p.id === id)!.dock));
    return nearestOf(s, u, c.filter((p) => docks.has(p.dock)));
  },
  // 重い荷物を優先: 重い荷物のうち一番近いもの(なければ当てはまらない)
  heavyFirst: (s, u, c) => nearestOf(s, u, c.filter((p) => p.heavy)),
  // 一番長く待っている荷物
  oldest: (_s, _u, c) => {
    let best: Pkg | null = null;
    for (const p of c) if (best === null || p.spawnTick < best.spawnTick || (p.spawnTick === best.spawnTick && p.id < best.id)) best = p;
    return best;
  },
  zoneLeft: () => null,
  zoneRight: () => null,
};

/** カードを上から順に確かめる。最初に荷物を選んだカードの枠と荷物 */
export function evaluate(s: WhState, u: Unit): { pkg: Pkg; index: number } | null {
  const cand = s.pkgs.filter((p) => p.state === 'waiting' && p.spawnTick <= s.tick && canTake(s, u, p));
  if (cand.length === 0) return null;
  for (let i = 0; i < u.rules.length; i++) {
    const p = CARDS[u.rules[i]!](s, u, cand);
    if (p) return { pkg: p, index: i };
  }
  return null;
}

/** 持っている荷物の出荷口のうち一番近いもの */
function nearestDropDock(s: WhState, u: Unit): number {
  const g = s.cfg.grid;
  let best = -1, bd = Infinity;
  for (const id of u.load) {
    const p = s.pkgs.find((q) => q.id === id)!;
    const d = g.docks[p.dock]!;
    const t = travel(s, u, d.x, d.y);
    if (t < bd || (t === bd && p.dock < best)) { bd = t; best = p.dock; }
  }
  return best;
}

function nearestCharger(s: WhState, u: Unit): number {
  const g = s.cfg.grid;
  let best = 0, bd = Infinity;
  g.chargers.forEach((c, i) => {
    const t = travel(s, u, c.x, c.y);
    if (t < bd) { bd = t; best = i; }
  });
  return best;
}

/**
 * 手が空いたときの判断(優先順):
 * ドローンの電池が少なく、荷物を持っていない → 充電 / カード(上の枠から)/ 荷物を持っている → 一番近い出荷口へ / 何もしない
 */
function decide(s: WhState, u: Unit): void {
  u.manual = false;
  u.ruleIndex = -1;
  if (u.kind === 'drone' && u.load.length === 0 && u.battery < BATTERY_LOW && s.cfg.grid.chargers.length > 0) {
    u.target = { kind: 'charge', charger: nearestCharger(s, u) };
    return;
  }
  const r = evaluate(s, u);
  if (r) {
    u.target = { kind: 'pick', pkg: r.pkg.id };
    r.pkg.unit = u.id;
    u.ruleIndex = r.index;
    return;
  }
  if (u.load.length > 0) {
    u.target = { kind: 'drop', dock: nearestDropDock(s, u) };
    return;
  }
  u.target = null;
}

function targetCell(s: WhState, t: Target): { x: number; y: number } {
  const g = s.cfg.grid;
  if (t.kind === 'pick') {
    const p = s.pkgs.find((q) => q.id === t.pkg)!;
    return { x: p.x, y: p.y };
  }
  if (t.kind === 'drop') return g.docks[t.dock]!;
  return g.chargers[t.charger]!;
}

/** ロボ: 今のマスから目的のマスへ、1マス近づく隣のマス(同じ距離なら右・左・下・上の順) */
function stepToward(g: Grid, from: number, to: number): number | null {
  const n = g.w * g.h;
  const d = g.dist[from * n + to]!;
  if (d <= 0) return null;
  const fx = from % g.w, fy = Math.floor(from / g.w);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const nx = fx + dx, ny = fy + dy;
    if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue;
    const ni = ny * g.w + nx;
    if (g.cells[ni] === 'shelf') continue;
    if (g.dist[ni * n + to] === d - 1) return ni;
  }
  return null;
}

/** 目的のマスの中心に着いているか(ロボは途中のマスへ向かっていないことも) */
function moveUnit(s: WhState, u: Unit, tx: number, ty: number): boolean {
  const g = s.cfg.grid;
  if (u.kind === 'drone') {
    const gx = tx * U, gy = ty * U;
    if (u.px === gx && u.py === gy) return true;
    const sp = u.battery > 0 ? DRONE_SPEED : DRONE_SPEED / 2;
    const dx = gx - u.px, dy = gy - u.py;
    if (dx !== 0) u.face = dx > 0 ? 1 : -1;
    u.px += Math.sign(dx) * Math.min(sp, Math.abs(dx));
    u.py += Math.sign(dy) * Math.min(sp, Math.abs(dy));
    u.battery = Math.max(0, u.battery - 1);
    return u.px === gx && u.py === gy;
  }
  const goal = cellOf(g, tx, ty);
  if (u.next === null) {
    if (u.cell === goal) return true;
    u.next = stepToward(g, u.cell, goal);
    if (u.next === null) return true; // 行けない(地図の作りでは起きない)
  }
  const nx = (u.next % g.w) * U, ny = Math.floor(u.next / g.w) * U;
  const dx = nx - u.px, dy = ny - u.py;
  if (dx !== 0) u.face = dx > 0 ? 1 : -1;
  u.px += Math.sign(dx) * Math.min(ROBOT_SPEED, Math.abs(dx));
  u.py += Math.sign(dy) * Math.min(ROBOT_SPEED, Math.abs(dy));
  if (u.px === nx && u.py === ny) {
    u.cell = u.next;
    u.next = null;
    return u.cell === goal;
  }
  return false;
}

function applyCommand(s: WhState, c: WhCommand): void {
  const u = s.units[c.unit];
  if (!u) return;
  if (c.type === 'pick') {
    const p = s.pkgs.find((q) => q.id === c.pkg);
    if (!p || p.state !== 'waiting' || p.spawnTick > s.tick) return;
    if (u.kind === 'drone' && p.heavy) return;
    if (loadSize(s, u) + sizeOf(p) > capOf(u)) return;
    // 別の運び手が取りに向かっていれば、横取りする(その運び手は考え直す)
    if (p.unit !== null && p.unit !== u.id) {
      const o = s.units[p.unit];
      if (o && o.target?.kind === 'pick' && o.target.pkg === p.id) o.target = null;
    }
    releasePick(s, u);
    p.unit = u.id;
    u.target = { kind: 'pick', pkg: p.id };
  } else {
    if (!u.load.some((id) => s.pkgs.find((p) => p.id === id)!.dock === c.dock)) return;
    releasePick(s, u);
    u.target = { kind: 'drop', dock: c.dock };
  }
  u.charging = false;
  u.manual = true;
  u.ruleIndex = -1;
  s.manualUsed = true;
}

/** 取りに向かっていた荷物の予約を外す */
function releasePick(s: WhState, u: Unit): void {
  if (u.target?.kind === 'pick') {
    const pid = u.target.pkg;
    const p = s.pkgs.find((q) => q.id === pid);
    if (p && p.state === 'waiting' && p.unit === u.id) p.unit = null;
  }
}

function spawn(s: WhState): void {
  if (s.tick >= s.dayTicks) return;
  let acc = 0;
  let ph = s.cfg.phases[0]!;
  let into = 0;
  for (let i = 0; i < s.cfg.phases.length; i++) {
    const p = s.cfg.phases[i]!;
    if (s.tick < acc + p.ticks) { ph = p; into = s.tick - acc; s.phaseIndex = i; break; }
    acc += p.ticks;
  }
  const rate = ph.rate + ((ph.rateEnd - ph.rate) * into) / ph.ticks;
  // 乱数の消費順を固定する(出るかどうか → 場所 → 出荷口 → 重さ。出なくても同じ数を使う)
  const appear = s.rng.chance(rate);
  const spot = s.cfg.grid.pickSpots[s.rng.int(s.cfg.grid.pickSpots.length)]!;
  const dock = s.rng.int(s.cfg.grid.docks.length);
  const heavy = s.rng.chance(s.cfg.heavyShare);
  if (!appear) return;
  // 同じ場所に待っている荷物があれば置かない(重ならないように)
  if (s.pkgs.some((p) => p.state === 'waiting' && p.x === spot.x && p.y === spot.y)) return;
  const p: Pkg = { id: s.nextId++, x: spot.x, y: spot.y, dock, heavy, spawnTick: s.tick, state: 'waiting', unit: null, pickTick: -1 };
  s.pkgs.push(p);
  s.stats.spawned++;
  s.events.push({ type: 'spawn', pkg: p.id });
}

export function stepWh(s: WhState, commands: readonly WhCommand[] = []): void {
  if (s.finished) return;
  s.events = [];
  for (const c of commands) applyCommand(s, c);
  spawn(s);
  // 待ちすぎた荷物は消える
  for (const p of s.pkgs) {
    if (p.state === 'waiting' && s.tick - p.spawnTick > s.cfg.patience) {
      p.state = 'missed';
      s.stats.missed++;
      s.events.push({ type: 'miss', pkg: p.id, x: p.x, y: p.y });
      if (p.unit !== null) {
        const u = s.units[p.unit]!;
        if (u.target?.kind === 'pick' && u.target.pkg === p.id) u.target = null;
        p.unit = null;
      }
    }
  }
  for (const u of s.units) {
    if (u.busy > 0) {
      u.busy--;
      if (u.charging) {
        u.battery = Math.min(BATTERY_MAX, u.battery + CHARGE_PER_TICK);
        if (u.battery >= BATTERY_MAX) { u.busy = 0; u.charging = false; s.events.push({ type: 'charged', unit: u.id }); }
        else u.busy = 1;
      }
      continue;
    }
    if (!u.target) decide(s, u);
    if (!u.target) continue;
    const t = targetCell(s, u.target);
    if (!moveUnit(s, u, t.x, t.y)) continue;
    // 着いた
    const tg = u.target;
    u.target = null;
    if (tg.kind === 'pick') {
      const p = s.pkgs.find((q) => q.id === tg.pkg)!;
      if (p.state === 'waiting' && (p.unit === u.id || p.unit === null) && loadSize(s, u) + sizeOf(p) <= capOf(u)) {
        p.state = 'carried';
        p.unit = u.id;
        p.pickTick = s.tick;
        u.load.push(p.id);
        s.stats.picked++;
        s.stats.totalWait += s.tick - p.spawnTick;
        u.busy = ACTION_TICKS;
        s.events.push({ type: 'pick', unit: u.id, pkg: p.id });
      }
    } else if (tg.kind === 'drop') {
      const keep: number[] = [];
      for (const id of u.load) {
        const p = s.pkgs.find((q) => q.id === id)!;
        if (p.dock === tg.dock) {
          p.state = 'done';
          const pts = deliveryPoints(p.pickTick - p.spawnTick);
          s.stats.delivered++;
          s.stats.points += pts;
          s.events.push({ type: 'deliver', unit: u.id, pkg: p.id, dock: p.dock, points: pts });
        } else keep.push(id);
      }
      if (keep.length !== u.load.length) u.busy = ACTION_TICKS;
      u.load = keep;
    } else {
      u.charging = true;
      u.busy = 1;
    }
  }
  s.tick++;
  // 終わり: 1日の時間を過ぎ、待っている・運んでいる荷物がなくなったら(延長の上限を過ぎても終わり)
  if (s.tick >= s.dayTicks) {
    const open = s.pkgs.some((p) => p.state === 'waiting' || p.state === 'carried');
    if (!open || s.tick >= s.dayTicks + s.cfg.overtime) s.finished = true;
  }
}

/** 検査用: 荷物の数が合っているか(現れた = 待っている + 運んでいる + 届けた + 消えた) */
export function conserved(s: WhState): boolean {
  let w = 0, c = 0, d = 0, m = 0;
  for (const p of s.pkgs) {
    if (p.state === 'waiting') w++;
    else if (p.state === 'carried') c++;
    else if (p.state === 'done') d++;
    else m++;
  }
  const carriedByUnits = s.units.reduce((a, u) => a + u.load.length, 0);
  return w + c + d + m === s.stats.spawned && d === s.stats.delivered && m === s.stats.missed && c === carriedByUnits;
}

// ---- 正式な点(Rule the Lift と同じ考え方: カードだけの日は20日平均) ----
export const RATING_DAYS = 20;
export function daySeed(seed: number, k: number): number {
  return (seed + k * 7919) >>> 0;
}
export function playWhDay(cfg: WhConfig, rules: readonly (readonly CardId[])[], seed: number): number {
  const s = createWh({ ...cfg, rules }, seed);
  while (!s.finished) stepWh(s);
  return scoreOf(s.stats);
}
export function rateWh(cfg: WhConfig, rules: readonly (readonly CardId[])[], seed: number, days = RATING_DAYS): { score: number; perDay: number[] } {
  const perDay: number[] = [];
  for (let k = 0; k < days; k++) perDay.push(playWhDay(cfg, rules, daySeed(seed, k)));
  return { score: Math.floor(perDay.reduce((a, b) => a + b, 0) / days), perDay };
}
