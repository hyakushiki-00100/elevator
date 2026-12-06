// 倉庫ゲーム(仮)の入口: 1日の進め方・タップ・編集画面・結果画面・保存。
// Rule the Lift の仕組み(カードを上から順に確かめる・カードだけの日は20日平均・端末内に保存・文字なし)を転用した試作。
import { SoundPlayer, type Sfx } from '../platform/audio.ts';
import {
  drawPointer, fillCircle, iconCalendar, iconCheck, iconClock, iconCross, iconFinger, iconPhase, iconPlay, iconRetry, iconSpeaker, iconStar, roundRect,
} from '../render/icons.ts';
import { drawCrown } from '../render/pop.ts';
import {
  canTake, createWh, PENALTY_PER_MISS, rateWh, RATING_DAYS, scoreOf, stepWh, travel, TPS, type CardId, type WhCommand, type WhState,
} from './sim.ts';
import { WH_STAGES, WH_UNLOCKS } from './stages.ts';
import { drawWhCover, type WhCoverKind } from './cover.ts';
import {
  ACCENT, boardOf, cellCenter, CARD_COLORS, drawBoard, drawDrone, drawPackages, drawRobot, drawUnits, drawWhCard, FONT, H, TEXT, UNIT_COLORS, unitPos, W,
  type Board,
} from './render.ts';

// ---- 画面の部品の位置(論理座標 960×540) ----
interface Rect { x: number; y: number; w: number; h: number }
const PANEL_X = 660, PANEL_W = 284;
const MUTE: Rect = { x: 900, y: 20, w: 36, h: 36 };
const DIALOG: Rect = { x: 16, y: 16, w: 928, h: 508 };
const PLAY: Rect = { x: 838, y: 428, w: 84, h: 84 };
const RESULT: Rect = { x: 250, y: 70, w: 460, h: 400 };
const RETRY: Rect = { x: 480 - 44, y: 358, w: 88, h: 88 };
const PREVIEW: Rect = { x: 600, y: 40, w: 320, h: 370 };
const inRect = (r: Rect, x: number, y: number, pad = 0): boolean => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
const SLOTS_MAX = 3;
const tabRect = (i: number): Rect => ({ x: 40 + i * 58, y: 452, w: 50, h: 56 });
const handRect = (i: number): Rect => ({ x: 120 + i * 84, y: 330, w: 68, h: 88 });

// ---- 保存(端末内。読み書きは必ず try/catch) ----
const SAVE_KEY = 'rule-the-warehouse:v1';
interface Save { unlocked: CardId[]; best: Record<number, number>; rules: Record<number, CardId[][]>; muted: boolean; taps: number }
function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<Save>;
    const ok = (c: unknown): c is CardId => typeof c === 'string' && c in CARD_COLORS;
    return {
      unlocked: Array.isArray(d.unlocked) ? d.unlocked.filter(ok) : [],
      best: typeof d.best === 'object' && d.best ? d.best : {},
      rules: typeof d.rules === 'object' && d.rules ? d.rules : {},
      muted: d.muted === true,
      taps: typeof d.taps === 'number' ? d.taps : 0,
    };
  } catch {
    return null;
  }
}
function writeSave(): void {
  try {
    const best: Record<number, number> = {};
    const rules: Record<number, CardId[][]> = {};
    WH_STAGES.forEach((s, i) => { best[s.id] = bestStars[i]!; rules[s.id] = rulesBy[i]!; });
    localStorage.setItem(SAVE_KEY, JSON.stringify({ unlocked, best, rules, muted: sound.muted, taps }));
  } catch {
    // 保存できない環境でも遊べる
  }
}

// ---- 状態 ----
const sound = new SoundPlayer();
let unlocked: CardId[] = [];
const bestStars: number[] = WH_STAGES.map(() => 0);
const rulesBy: CardId[][][] = WH_STAGES.map((s) => Array.from({ length: s.cfg.robots + s.cfg.drones }, () => []));
let stageIdx = 0;
let taps = 0;
{
  const sv = loadSave();
  if (sv) {
    unlocked = sv.unlocked;
    WH_STAGES.forEach((s, i) => {
      bestStars[i] = Math.max(0, Math.min(3, Number(sv.best[s.id] ?? 0) | 0));
      const r = sv.rules[s.id];
      const n = s.cfg.robots + s.cfg.drones;
      if (Array.isArray(r)) rulesBy[i] = Array.from({ length: n }, (_, k) => (Array.isArray(r[k]) ? r[k]!.filter((c) => unlocked.includes(c)).slice(0, SLOTS_MAX) : []));
    });
    taps = sv.taps;
    if (sv.muted) { sound.sfxLevel = 0; sound.musicLevel = 0; }
  }
}
const openCount = (): number => WH_STAGES.filter((s) => s.opensAt <= unlocked.length).length;
stageIdx = openCount() - 1;
const stage = () => WH_STAGES[stageIdx]!;
const slotCount = (): number => Math.min(SLOTS_MAX, unlocked.length);

type Mode = 'ready' | 'playing' | 'result';
let mode: Mode = 'ready';
let modeSince = performance.now();
let state: WhState;
let board: Board;
let prev: { px: number; py: number }[] = [];
let pending: WhCommand[] = [];
let selected: number | null = null;
let editRow = 0;
let previewCard: CardId | null = null;
interface Fx { kind: 'points' | 'miss' | 'tap'; x: number; y: number; t0: number; v?: number }
let fx: Fx[] = [];
interface Result { score: number; stars: number; rated: boolean; dayScore: number; newCards: CardId[] }
let result: Result | null = null;

function newDay(): void {
  const st = stage();
  state = createWh({ ...st.cfg, rules: rulesBy[stageIdx] }, st.seed);
  board = boardOf(state);
  prev = state.units.map((u) => ({ px: u.px, py: u.py }));
  pending = [];
  selected = state.units.length === 1 ? 0 : null;
  fx = [];
  editRow = Math.min(editRow, state.units.length - 1);
}
newDay();

function setMode(m: Mode): void {
  mode = m;
  modeSince = performance.now();
}

function starsFor(score: number): number {
  const th = stage().stars;
  return score >= th[2] ? 3 : score >= th[1] ? 2 : score >= th[0] ? 1 : 0;
}

function finishDay(): void {
  const rules = rulesBy[stageIdx]!;
  const day = scoreOf(state.stats);
  const rated = rules.some((r) => r.length > 0) && !state.manualUsed;
  const score = rated ? rateWh(stage().cfg, rules, stage().seed).score : day;
  const stars = starsFor(score);
  bestStars[stageIdx] = Math.max(bestStars[stageIdx]!, stars);
  const before = openCount();
  const next = WH_UNLOCKS.find((u) => !u.every((c) => unlocked.includes(c)));
  const newCards = next ? next.filter((c) => !unlocked.includes(c)) : [];
  unlocked = [...unlocked, ...newCards];
  result = { score, stars, rated, dayScore: day, newCards };
  if (openCount() > before) stageIdx = openCount() - 1;
  writeSave();
  setMode('result');
  for (let i = 0; i < stars; i++) setTimeout(() => sfx('star'), 250 + i * 300 + 120);
  if (newCards.length > 0) setTimeout(() => sfx('unlock'), 1400);
}

function sfx(s: Sfx): void {
  sound.play(s);
}

// ---- 画面の大きさ ----
const canvas = document.createElement('canvas');
document.getElementById('app')!.append(canvas);
const ctx = canvas.getContext('2d')!;
let cssW = 0, cssH = 0, dpr = 1, scale = 1, ox = 0, oy = 0;
function resize(): void {
  dpr = window.devicePixelRatio || 1;
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  scale = Math.min(cssW / W, cssH / H);
  ox = (cssW - W * scale) / 2;
  oy = (cssH - H * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

// ---- タップ ----
function logical(ev: PointerEvent): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left - ox) / scale, y: (ev.clientY - r.top - oy) / scale };
}

canvas.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  sound.unlock();
  const { x, y } = logical(ev);
  if (inRect(MUTE, x, y, 10)) {
    const m = !sound.muted;
    sound.sfxLevel = m ? 0 : 3;
    sound.musicLevel = m ? 0 : 2;
    writeSave();
    return;
  }
  if (mode === 'result') {
    if (performance.now() - modeSince > 700 && inRect(RETRY, x, y, 8)) {
      sfx('click');
      result = null;
      newDay();
      setMode(unlocked.length === 0 ? 'playing' : 'ready');
    }
    return;
  }
  if (mode === 'ready') { onEditorTap(x, y); return; }
  onPlayTap(x, y);
});

function onPlayTap(x: number, y: number): void {
  const b = board;
  // 運び手に触れた: 選ぶ
  for (const u of state.units) {
    const p = unitPos(b, u.px, u.py);
    const oy2 = u.kind === 'drone' ? b.cs * 0.3 : 0;
    if (Math.hypot(x - p.x, y - (p.y - oy2)) < b.cs * 0.55) {
      selected = selected === u.id && state.units.length > 1 ? null : u.id;
      sfx('tap');
      fx.push({ kind: 'tap', x, y, t0: performance.now() });
      return;
    }
  }
  const cx = Math.floor((x - b.x) / b.cs), cy = Math.floor((y - b.y) / b.cs);
  const g = state.cfg.grid;
  if (cx < 0 || cy < 0 || cx >= g.w || cy >= g.h) { if (state.units.length > 1) selected = null; return; }
  const pkg = state.pkgs.find((p) => p.state === 'waiting' && p.x === cx && p.y === cy && p.spawnTick <= state.tick);
  if (pkg) {
    // 選んでいなければ、取れる運び手のうち一番近いものに任せる
    let uid = selected;
    if (uid === null || !canTakeManual(uid, pkg.id)) {
      let best = Infinity;
      uid = null;
      for (const u of state.units) {
        if (!canTakeManual(u.id, pkg.id)) continue;
        const d = travel(state, u, pkg.x, pkg.y);
        if (d < best) { best = d; uid = u.id; }
      }
    }
    if (uid === null) { sfx('error'); return; }
    pending.push({ type: 'pick', unit: uid, pkg: pkg.id });
    if (unlocked.length === 0) taps++;
    sfx('tap');
    fx.push({ kind: 'tap', x, y, t0: performance.now() });
    return;
  }
  const dock = g.docks.findIndex((d) => d.x === cx && d.y === cy);
  if (dock >= 0 && selected !== null) {
    pending.push({ type: 'drop', unit: selected, dock });
    sfx('tap');
    fx.push({ kind: 'tap', x, y, t0: performance.now() });
  }
}
function canTakeManual(uid: number, pkgId: number): boolean {
  const u = state.units[uid]!;
  const p = state.pkgs.find((q) => q.id === pkgId)!;
  // 手動は担当の半分を無視する(ルールより優先の指示)
  return canTake(state, { ...u, rules: [] }, { ...p, unit: null });
}

function rowGeom(): { y0: number; rowH: number; cw: number; ch: number } {
  const n = state.units.length;
  const rowH = Math.min(100, 270 / n);
  const ch = rowH - 14;
  return { y0: 40, rowH, cw: ch * 0.77, ch };
}
function slotRect(row: number, k: number): Rect {
  const g = rowGeom();
  return { x: 120 + k * (g.cw + 14), y: g.y0 + row * g.rowH + 7, w: g.cw, h: g.ch };
}

function onEditorTap(x: number, y: number): void {
  if (inRect(PLAY, x, y, 8)) {
    sfx('click');
    newDay();
    setMode('playing');
    return;
  }
  for (let i = 0; i < openCount(); i++) {
    if (inRect(tabRect(i), x, y, 3)) {
      sfx('click');
      stageIdx = i;
      newDay();
      writeSave();
      return;
    }
  }
  const rows = rulesBy[stageIdx]!;
  const g = rowGeom();
  for (let r = 0; r < rows.length; r++) {
    if (y >= g.y0 + r * g.rowH && y < g.y0 + (r + 1) * g.rowH && x >= 30 && x < 110) { editRow = r; sfx('click'); return; }
    for (let k = 0; k < slotCount(); k++) {
      if (inRect(slotRect(r, k), x, y, 4)) {
        editRow = r;
        const c = rows[r]![k];
        if (c) {
          // 置いてあるカードに触れた: 外す(右の窓で説明を見せる)
          rows[r]!.splice(k, 1);
          previewCard = c;
          sfx('click');
          writeSave();
        }
        return;
      }
    }
  }
  unlocked.forEach((c, i) => {
    if (!inRect(handRect(i), x, y, 4)) return;
    previewCard = c;
    const row = rows[editRow]!;
    if (!row.includes(c) && row.length < slotCount()) {
      row.push(c);
      sfx('board');
      writeSave();
    } else sfx('click');
  });
}

// ---- 描画 ----
function drawPanel(now: number): void {
  ctx.save();
  ctx.shadowColor = 'rgba(30,60,100,0.22)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, PANEL_X, 16, PANEL_W, H - 32, 18);
  ctx.fill();
  ctx.restore();
  // 1日の進み具合
  const bx = PANEL_X + 20, bw = PANEL_W - 40, by = 74;
  const cols = ['#ffb547', '#58c4ff', '#a98bff'];
  let acc = 0;
  state.cfg.phases.forEach((ph, i) => {
    const x0 = bx + (acc / state.dayTicks) * bw, x1 = bx + ((acc + ph.ticks) / state.dayTicks) * bw;
    ctx.fillStyle = cols[i % 3]!;
    roundRect(ctx, x0, by, x1 - x0 - 3, 12, 6);
    ctx.fill();
    iconPhase(ctx, i, (x0 + x1) / 2, by - 24, 14);
    acc += ph.ticks;
  });
  ctx.fillStyle = TEXT;
  roundRect(ctx, bx + Math.min(1, state.tick / state.dayTicks) * bw - 2.5, by - 5, 5, 22, 2.5);
  ctx.fill();
  // 数字: 届けた / 消えた / 平均の待ち時間
  const st = state.stats;
  const vals = [String(st.delivered), String(st.missed), (st.picked > 0 ? st.totalWait / st.picked / TPS : 0).toFixed(1)];
  vals.forEach((v, i) => {
    const cx = PANEL_X + (PANEL_W / 3) * (i + 0.5);
    if (i === 0) iconCheck(ctx, cx, 110, 12); else if (i === 1) iconCross(ctx, cx, 110, 12); else iconClock(ctx, cx, 110, 13);
    txt(v, cx, 146, 24, TEXT);
  });
  ctx.fillStyle = '#f0c99a';
  ctx.fillRect(PANEL_X + 20, 168, PANEL_W - 40, 2);
  const score = scoreOf(st);
  txt(String(score), PANEL_X + PANEL_W / 2, 204, 36, ACCENT);
  const th = stage().stars;
  const gx = PANEL_X + 26, gw = PANEL_W - 52, gy = 246, max = th[2] * 1.08;
  const xOf = (v: number): number => gx + Math.min(1, v / max) * gw;
  ctx.fillStyle = '#eee7f5';
  roundRect(ctx, gx, gy - 4, gw, 8, 4);
  ctx.fill();
  ctx.fillStyle = ACCENT;
  roundRect(ctx, gx, gy - 4, Math.max(8, xOf(score) - gx), 8, 4);
  ctx.fill();
  for (let i = 0; i < 3; i++) iconStar(ctx, xOf(th[i]!), gy, 13, score >= th[i]!);
  // 運び手ごとのカード
  const n = state.units.length;
  const top = 276, bottom = H - 26;
  const rowH = (bottom - top) / n;
  const ch = Math.min(rowH - 8, 92), cw = ch * 0.77;
  state.units.forEach((u, i) => {
    const y = top + i * rowH;
    const cy = y + rowH / 2;
    if (u.kind === 'robot') drawRobot(ctx, null, null, PANEL_X + 28, cy + 4, Math.min(14, rowH * 0.25), UNIT_COLORS[i % 4]!, now);
    else drawDrone(ctx, null, null, PANEL_X + 28, cy + 8, Math.min(14, rowH * 0.25), UNIT_COLORS[i % 4]!, now);
    u.rules.forEach((c, k) => drawWhCard(ctx, c, PANEL_X + 56 + k * (cw + 8), cy - ch / 2, cw, ch, { active: u.ruleIndex === k }));
  });
}

function txt(s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center'): void {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function drawFx(now: number): void {
  fx = fx.filter((f) => now - f.t0 < 900);
  for (const f of fx) {
    const t = (now - f.t0) / 900;
    if (f.kind === 'tap') {
      if (t > 0.4) continue;
      ctx.strokeStyle = `rgba(255,122,47,${(0.7 * (1 - t / 0.4)).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 8 + 60 * t, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffffff';
    const s = f.kind === 'points' ? `+${f.v}` : `-${PENALTY_PER_MISS}`;
    ctx.strokeText(s, f.x, f.y - t * 26);
    ctx.fillStyle = f.kind === 'points' ? (f.v! >= 70 ? '#25a047' : f.v! >= 40 ? '#c99a00' : '#e8772a') : '#e5484d';
    ctx.fillText(s, f.x, f.y - t * 26);
    ctx.restore();
  }
}

function drawEditor(now: number): void {
  ctx.fillStyle = 'rgba(40,60,90,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, DIALOG.x, DIALOG.y, DIALOG.w, DIALOG.h, 18);
  ctx.fill();
  const rows = rulesBy[stageIdx]!;
  const g = rowGeom();
  rows.forEach((row, r) => {
    const y = g.y0 + r * g.rowH;
    const u = state.units[r]!;
    const col = UNIT_COLORS[r % 4]!;
    if (r === editRow) {
      ctx.fillStyle = `${col}33`;
      roundRect(ctx, 30, y + 2, 540, g.rowH - 4, 12);
      ctx.fill();
    }
    const head = Math.min(22, g.rowH * 0.3);
    if (u.kind === 'robot') drawRobot(ctx, null, null, 70, y + g.rowH / 2 + 4, head, col, now);
    else drawDrone(ctx, null, null, 70, y + g.rowH / 2 + 10, head, col, now);
    for (let k = 0; k < slotCount(); k++) {
      const sr = slotRect(r, k);
      const c = row[k];
      if (c) drawWhCard(ctx, c, sr.x, sr.y, sr.w, sr.h, { t: (now / 1500) % 1 });
      else {
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = 'rgba(43,45,66,0.35)';
        ctx.lineWidth = 2;
        roundRect(ctx, sr.x, sr.y, sr.w, sr.h, 10);
        ctx.stroke();
        ctx.restore();
      }
    }
    // 左から順に確かめることを、光の粒の流れで見せる
    const k = Math.floor((now / 450) % Math.max(1, row.length + 1));
    if (row.length > 0 && k < row.length) {
      const sr = slotRect(r, k);
      fillCircle(ctx, sr.x + sr.w / 2, sr.y + sr.h + 4, 3.5, col);
    }
  });
  // 手持ちのカード
  unlocked.forEach((c, i) => {
    const hr = handRect(i);
    const used = rows[editRow]!.includes(c);
    drawWhCard(ctx, c, hr.x, hr.y, hr.w, hr.h, { dim: used, t: (now / 1500) % 1 });
  });
  // 手本: 枠が全部空なら、指が手持ちのカードを押す
  if (unlocked.length > 0 && rows.every((r) => r.length === 0)) {
    const hr = handRect(0);
    const ph = (now % 1200) / 1200;
    drawPointer(ctx, hr.x + hr.w * 0.6, hr.y + hr.h * 0.55, 46, ph > 0.5 && ph < 0.75);
  }
  // 右: 選んだカードを大きく
  ctx.fillStyle = '#dff2fc';
  roundRect(ctx, PREVIEW.x, PREVIEW.y, PREVIEW.w, PREVIEW.h, 14);
  ctx.fill();
  const pc = previewCard ?? unlocked[unlocked.length - 1] ?? null;
  if (pc) drawWhCard(ctx, pc, PREVIEW.x + 60, PREVIEW.y + 25, 200, 260, { t: (now / 1500) % 1 });
  // ステージの選択
  for (let i = 0; i < WH_STAGES.length; i++) {
    const r = tabRect(i);
    const open = i < openCount();
    ctx.fillStyle = i === stageIdx ? ACCENT : open ? '#eef0f6' : '#f6f6f9';
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    if (!open) continue;
    const s = WH_STAGES[i]!;
    // 運び手の数を小さな印で(ロボ=四角、ドローン=丸)
    for (let k = 0; k < s.cfg.robots; k++) { ctx.fillStyle = UNIT_COLORS[k]!; roundRect(ctx, r.x + 8 + k * 12, r.y + 8, 10, 10, 3); ctx.fill(); }
    for (let k = 0; k < s.cfg.drones; k++) fillCircle(ctx, r.x + 13 + k * 12, r.y + 27, 5, UNIT_COLORS[s.cfg.robots + k]!);
    for (let k = 0; k < 3; k++) iconStar(ctx, r.x + r.w / 2 + (k - 1) * 12, r.y + r.h - 9, 5, bestStars[i]! > k);
  }
  // 開始
  fillCircle(ctx, PLAY.x + PLAY.w / 2, PLAY.y + PLAY.h / 2, PLAY.w / 2, '#3fbf6a');
  iconPlay(ctx, PLAY.x + PLAY.w / 2 + 4, PLAY.y + PLAY.h / 2, PLAY.w / 2);
}

function drawResult(now: number): void {
  const r = result!;
  const since = now - modeSince;
  ctx.fillStyle = 'rgba(40,60,90,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, RESULT.x, RESULT.y, RESULT.w, RESULT.h, 16);
  ctx.fill();
  const cx = RESULT.x + RESULT.w / 2;
  for (let i = 0; i < 3; i++) {
    const appear = Math.max(0, Math.min(1, (since - 250 - i * 300) / 250));
    const filled = r.stars > i && appear > 0;
    iconStar(ctx, cx + (i - 1) * 84, RESULT.y + 70 - (i === 1 ? 10 : 0) - (filled ? (1 - appear) * 40 : 0), 32, filled);
  }
  const count = Math.max(0, Math.min(1, (since - 150) / 900));
  txt(String(Math.round(r.score * (1 - (1 - count) ** 3))), cx, RESULT.y + 160, 52, ACCENT);
  if (r.rated) {
    iconCalendar(ctx, cx - 135, RESULT.y + 152, 20, RATING_DAYS);
    iconCalendar(ctx, cx + 120, RESULT.y + 152, 13, 1, 'rgba(43,45,66,0.45)');
    txt(String(r.dayScore), cx + 140, RESULT.y + 156, 18, 'rgba(43,45,66,0.45)', 'left');
  } else iconFinger(ctx, cx - 135, RESULT.y + 152, 22);
  const st = state.stats;
  const y = RESULT.y + 230;
  iconCheck(ctx, cx - 170, y, 14); txt(String(st.delivered), cx - 150, y, 26, TEXT, 'left');
  iconCross(ctx, cx - 30, y, 14); txt(String(st.missed), cx - 10, y, 26, TEXT, 'left');
  iconClock(ctx, cx + 110, y, 15); txt((st.picked > 0 ? st.totalWait / st.picked / TPS : 0).toFixed(1), cx + 130, y, 26, TEXT, 'left');
  fillCircle(ctx, RETRY.x + RETRY.w / 2, RETRY.y + RETRY.h / 2, RETRY.w / 2, ACCENT);
  iconRetry(ctx, RETRY.x + RETRY.w / 2, RETRY.y + RETRY.h / 2, RETRY.w / 2);
  r.newCards.forEach((c, k) => {
    const t = Math.max(0, Math.min(1, (since - 1400 - k * 200) / 400));
    if (t <= 0) return;
    ctx.save();
    ctx.globalAlpha = t;
    drawWhCard(ctx, c, RESULT.x + 40 + k * 76, RETRY.y + 4, 64, 84, { t: (now / 1500) % 1 });
    ctx.restore();
    fillCircle(ctx, RESULT.x + 104 + k * 76, RETRY.y + 4, 12, '#3fbf6a');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(RESULT.x + 98 + k * 76, RETRY.y + 2.5, 12, 3);
    ctx.fillRect(RESULT.x + 102.5 + k * 76, RETRY.y - 2, 3, 12);
  });
  if (r.stars === 3) drawCrown(ctx, cx, RESULT.y + 22, 12);
}

function drawSky(): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#7fd3ff');
  g.addColorStop(1, '#d4f2ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#6bcf6b';
  ctx.fillRect(0, H - 14, 650, 14);
}

// ---- 1日の進め方(固定の時間刻み) ----
const DT = 1000 / TPS;
let acc = 0;
let last = performance.now();

/** 開発サーバーだけ: ?cover=itch|landscape なら itch.io 用の表紙の絵だけを描く */
const COVER: WhCoverKind | null = import.meta.env.DEV
  ? ((v) => (v === 'itch' || v === 'landscape' ? v : null))(new URLSearchParams(location.search).get('cover'))
  : null;

function frame(now: number): void {
  if (COVER) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWhCover(ctx, cssW, cssH, COVER);
    requestAnimationFrame(frame);
    return;
  }
  sound.setMusic(mode === 'playing', 'office');
  sound.tickMusic();
  acc += Math.min(now - last, 250);
  last = now;
  if (mode !== 'playing') acc = 0;
  // 最初の日、最初の荷物が現れたら、最初のタップまで時間を止める(指の絵で示す)
  const hold = unlocked.length === 0 && taps === 0 && state.pkgs.some((p) => p.state === 'waiting');
  if (hold) acc = 0;
  let steps = 0;
  while (acc >= DT) {
    prev = state.units.map((u) => ({ px: u.px, py: u.py }));
    stepWh(state, pending);
    pending = [];
    for (const e of state.events) {
      if (e.type === 'pick') sfx('board');
      else if (e.type === 'deliver') {
        const d = state.cfg.grid.docks[e.dock]!;
        const c = cellCenter(board, d.x, d.y);
        fx.push({ kind: 'points', x: c.x, y: c.y - 16, t0: now, v: e.points });
        sfx('deliver');
      } else if (e.type === 'miss') {
        const c = cellCenter(board, e.x, e.y);
        fx.push({ kind: 'miss', x: c.x, y: c.y - 10, t0: now });
        sfx('miss');
      }
    }
    acc -= DT;
    if (state.finished) { finishDay(); acc = 0; break; }
    if (++steps >= 5) { acc = 0; break; }
  }
  const alpha = mode === 'playing' ? acc / DT : 1;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#a8e2ff';
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  drawSky();
  drawBoard(ctx, state, board);
  drawPackages(ctx, state, board, now, mode === 'playing' ? selected : null);
  drawUnits(ctx, state, board, prev, alpha, now, mode === 'playing' && state.units.length > 1 ? selected : null);
  drawFx(now);
  // 案内: 最初の日は、一番長く待っている荷物を指で示す
  if (mode === 'playing' && unlocked.length === 0 && taps < 3) {
    let best = null as null | { x: number; y: number; t: number };
    for (const p of state.pkgs) if (p.state === 'waiting' && p.unit === null && (best === null || p.spawnTick < best.t)) best = { x: p.x, y: p.y, t: p.spawnTick };
    if (best) {
      const c = cellCenter(board, best.x, best.y);
      const ph = (now % 1200) / 1200;
      drawPointer(ctx, c.x + 6, c.y + 6, 46, ph > 0.5 && ph < 0.75);
    }
  }
  drawPanel(now);
  if (mode === 'ready') drawEditor(now);
  if (mode === 'result' && result) drawResult(now);
  ctx.fillStyle = '#eef0f6';
  roundRect(ctx, MUTE.x, MUTE.y, MUTE.w, MUTE.h, 6);
  ctx.fill();
  iconSpeaker(ctx, MUTE.x + MUTE.w / 2, MUTE.y + MUTE.h / 2, MUTE.w * 0.36, sound.muted);
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// 最初の人(カードなし)は、開いてすぐ1日目
if (unlocked.length === 0) setMode('playing');

for (const type of ['pointerup', 'touchend', 'click'] as const) window.addEventListener(type, () => sound.unlock(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => sound.setHidden(document.hidden));

// 開発サーバーだけ: 確かめ用の仕組み
if (import.meta.env.DEV) {
  const q = new URLSearchParams(location.search);
  if (q.get('cards') === 'all') { unlocked = ['nearest', 'sameDock', 'heavyFirst']; stageIdx = Number(q.get('stage') ?? 1) - 1; newDay(); setMode('ready'); }
  (window as unknown as Record<string, unknown>).__wh = {
    get state() { return state; },
    get mode() { return mode; },
    setRules(r: CardId[][]) { rulesBy[stageIdx] = r; newDay(); },
    start() { newDay(); setMode('playing'); },
    ff(n: number) { for (let i = 0; i < n && !state.finished; i++) stepWh(state); },
  };
}
