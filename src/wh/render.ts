// 倉庫ゲーム(仮)の描画。sim の状態を読むだけで、書き換えない。乱数も使わない。
// 見た目は Rule the Lift の A「ポップな昼の街」と同じ方向(明るい色・濃い縁・顔のある運び手)。
import { fillCircle, roundRect } from '../render/icons.ts';
import { drawFace, OUTLINE } from '../render/pop.ts';
import { ACTION_TICKS, BATTERY_MAX, TPS, U, type CardId, type Pkg, type Unit, type WhState } from './sim.ts';

export const W = 960;
export const H = 540;
export const FONT = 'ui-rounded, "Arial Rounded MT Bold", "Nunito", "Varela Round", "Trebuchet MS", sans-serif';
export const TEXT = '#2b2d42';
export const ACCENT = '#ff7a2f';

/** 運び手ごとの色(ロボ: 水色・桃色 / ドローン: 黄緑・黄色) */
export const UNIT_COLORS = ['#4fc3f7', '#f06292', '#9ccc65', '#ffb547'];
/** 出荷口の色(荷物のテープの色と同じ) */
export const DOCK_COLORS = ['#ef4b5f', '#4f7ff0', '#3fb36a', '#f2c744'];
export const CARD_COLORS: Record<CardId, string> = {
  nearest: '#249e91', sameDock: '#d9782f', heavyFirst: '#7b57b8', oldest: '#c4473a', zoneLeft: '#55607a', zoneRight: '#55607a',
};

export interface Board {
  x: number;
  y: number;
  cs: number;
}

/** 盤面の置き方(左の領域 x 12〜640、y 24〜528 に、マスの比を保って収める) */
export function boardOf(s: WhState): Board {
  const g = s.cfg.grid;
  const cs = Math.floor(Math.min(624 / g.w, 470 / g.h));
  return { x: 12 + (624 - cs * g.w) / 2, y: 40 + (470 - cs * g.h) / 2, cs };
}
/** マス(整数)の中心の画面座標 */
export function cellCenter(b: Board, x: number, y: number): { x: number; y: number } {
  return { x: b.x + (x + 0.5) * b.cs, y: b.y + (y + 0.5) * b.cs };
}
/** 運び手の画面座標(位置は単位) */
export function unitPos(b: Board, px: number, py: number): { x: number; y: number } {
  return { x: b.x + (px / U + 0.5) * b.cs, y: b.y + (py / U + 0.5) * b.cs };
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center'): void {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

/** 空(倉庫の外)と、盤面の床・棚・出荷口・充電台 */
export function drawBoard(ctx: CanvasRenderingContext2D, s: WhState, b: Board): void {
  const g = s.cfg.grid;
  // 倉庫の外枠(屋根の色)
  ctx.fillStyle = '#7a8aa6';
  roundRect(ctx, b.x - 10, b.y - 10, g.w * b.cs + 20, g.h * b.cs + 20, 14);
  ctx.fill();
  ctx.fillStyle = '#eef2f6';
  ctx.fillRect(b.x, b.y, g.w * b.cs, g.h * b.cs);
  // 床のタイル
  ctx.strokeStyle = 'rgba(122,138,166,0.18)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= g.w; x++) { ctx.beginPath(); ctx.moveTo(b.x + x * b.cs, b.y); ctx.lineTo(b.x + x * b.cs, b.y + g.h * b.cs); ctx.stroke(); }
  for (let y = 0; y <= g.h; y++) { ctx.beginPath(); ctx.moveTo(b.x, b.y + y * b.cs); ctx.lineTo(b.x + g.w * b.cs, b.y + y * b.cs); ctx.stroke(); }
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const k = g.cells[y * g.w + x];
      const x0 = b.x + x * b.cs, y0 = b.y + y * b.cs;
      if (k === 'shelf') {
        // 木の棚と、色とりどりの品物
        ctx.fillStyle = '#c98b5a';
        roundRect(ctx, x0 + 2, y0 + 2, b.cs - 4, b.cs - 4, 4);
        ctx.fill();
        ctx.strokeStyle = '#8a5a34';
        ctx.lineWidth = 2;
        ctx.stroke();
        const cols = ['#ffd34d', '#4fc3f7', '#f06292', '#9ccc65'];
        for (let k2 = 0; k2 < 3; k2++) {
          ctx.fillStyle = cols[(x * 3 + y * 5 + k2) % 4]!;
          roundRect(ctx, x0 + 6 + k2 * (b.cs - 12) / 3, y0 + b.cs * 0.28, (b.cs - 16) / 3, b.cs * 0.26, 2);
          ctx.fill();
        }
        ctx.fillStyle = '#8a5a34';
        ctx.fillRect(x0 + 4, y0 + b.cs * 0.6, b.cs - 8, 2);
      }
    }
  }
  g.chargers.forEach((c) => {
    const p = cellCenter(b, c.x, c.y);
    ctx.fillStyle = '#ffe680';
    roundRect(ctx, p.x - b.cs * 0.42, p.y - b.cs * 0.42, b.cs * 0.84, b.cs * 0.84, 6);
    ctx.fill();
    ctx.strokeStyle = '#d9a400';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 稲妻
    const k = b.cs * 0.3;
    ctx.fillStyle = '#d97a00';
    ctx.beginPath();
    ctx.moveTo(p.x + k * 0.2, p.y - k); ctx.lineTo(p.x - k * 0.55, p.y + k * 0.15); ctx.lineTo(p.x - k * 0.05, p.y + k * 0.15);
    ctx.lineTo(p.x - k * 0.25, p.y + k); ctx.lineTo(p.x + k * 0.55, p.y - k * 0.2); ctx.lineTo(p.x + k * 0.05, p.y - k * 0.2);
    ctx.closePath();
    ctx.fill();
  });
  g.docks.forEach((d, i) => drawDock(ctx, b, d.x, d.y, i));
}

function drawDock(ctx: CanvasRenderingContext2D, b: Board, x: number, y: number, i: number): void {
  const p = cellCenter(b, x, y);
  const c = DOCK_COLORS[i % DOCK_COLORS.length]!;
  const r = b.cs * 0.46;
  ctx.fillStyle = c;
  roundRect(ctx, p.x - r, p.y - r, r * 2, r * 2, 7);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.stroke();
  // 巻き上げの扉の筋
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(p.x - r + 3, p.y - r + (k * r * 2) / 4); ctx.lineTo(p.x + r - 3, p.y - r + (k * r * 2) / 4); ctx.stroke(); }
  text(ctx, String(i + 1), p.x, p.y + 1, Math.round(b.cs * 0.5), '#ffffff');
}

/** 荷物(段ボール。出荷口の色のテープ。重い荷物は大きく濃い色に金具)。x, y は中心 */
export function drawBox(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, dockColor: string, heavy: boolean): void {
  const w = heavy ? size * 1.2 : size;
  const h = heavy ? size * 1.05 : size * 0.85;
  ctx.fillStyle = heavy ? '#a8754a' : '#e0b07a';
  roundRect(ctx, x - w / 2, y - h / 2, w, h, Math.max(2, size * 0.12));
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.2, size * 0.07);
  ctx.stroke();
  ctx.fillStyle = dockColor;
  ctx.fillRect(x - size * 0.12, y - h / 2 + 1, size * 0.24, h - 2);
  if (heavy) {
    ctx.fillStyle = '#5a6b85';
    ctx.fillRect(x - w / 2 + 1, y - h * 0.25, w - 2, size * 0.09);
    ctx.fillRect(x - w / 2 + 1, y + h * 0.18, w - 2, size * 0.09);
  }
}

/** 待っている荷物(足元に、待てる残りの棒。運び手が向かっていればその色の点) */
export function drawPackages(ctx: CanvasRenderingContext2D, s: WhState, b: Board, now: number, selectedUnit: number | null): void {
  for (const p of s.pkgs) {
    if (p.state !== 'waiting') continue;
    const c = cellCenter(b, p.x, p.y);
    const remain = Math.max(0, 1 - (s.tick - p.spawnTick) / s.cfg.patience);
    const shake = remain < 0.25 ? Math.sin(now / 40) * 1.5 : 0;
    const appear = Math.min(1, (s.tick - p.spawnTick) / 8);
    const size = b.cs * 0.5 * (0.6 + 0.4 * appear);
    // 選んでいる運び手が取れる荷物は、下に白い丸(押せることを見せる)
    if (selectedUnit !== null) {
      fillCircle(ctx, c.x, c.y, b.cs * 0.42, 'rgba(255,255,255,0.85)');
    }
    drawBox(ctx, c.x + shake, c.y - 2, size, DOCK_COLORS[p.dock % DOCK_COLORS.length]!, p.heavy);
    const bw = b.cs * 0.7;
    ctx.fillStyle = 'rgba(43,45,66,0.18)';
    roundRect(ctx, c.x - bw / 2, c.y + b.cs * 0.32, bw, 4, 2);
    ctx.fill();
    ctx.fillStyle = `hsl(${(120 * remain).toFixed(0)} 80% 45%)`;
    roundRect(ctx, c.x - bw / 2, c.y + b.cs * 0.32, Math.max(3, bw * remain), 4, 2);
    ctx.fill();
    if (p.unit !== null) {
      fillCircle(ctx, c.x - b.cs * 0.34, c.y - b.cs * 0.3, b.cs * 0.1, UNIT_COLORS[p.unit % UNIT_COLORS.length]!);
    }
  }
}

/** 運び手(ロボ: 丸い箱に顔と車輪 / ドローン: 4つのプロペラと影)。選んでいれば白い輪 */
export function drawUnits(ctx: CanvasRenderingContext2D, s: WhState, b: Board, prev: readonly { px: number; py: number }[], alpha: number, now: number, selected: number | null): void {
  const order = [...s.units].sort((a, c) => (a.kind === c.kind ? a.id - c.id : a.kind === 'robot' ? -1 : 1));
  for (const u of order) {
    const pv = prev[u.id] ?? u;
    const pos = unitPos(b, pv.px + (u.px - pv.px) * alpha, pv.py + (u.py - pv.py) * alpha);
    const color = UNIT_COLORS[u.id % UNIT_COLORS.length]!;
    const r = b.cs * 0.38;
    // 行き先の点線
    if (u.target) {
      const t = u.target.kind === 'pick' ? s.pkgs.find((p) => p.id === (u.target as { pkg: number }).pkg) : null;
      const tc = u.target.kind === 'pick' && t ? cellCenter(b, t.x, t.y)
        : u.target.kind === 'drop' ? cellCenter(b, s.cfg.grid.docks[u.target.dock]!.x, s.cfg.grid.docks[u.target.dock]!.y)
        : u.target.kind === 'charge' ? cellCenter(b, s.cfg.grid.chargers[u.target.charger]!.x, s.cfg.grid.chargers[u.target.charger]!.y) : null;
      if (tc) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
        if (u.kind === 'robot') ctx.lineTo(tc.x, pos.y);
        ctx.lineTo(tc.x, tc.y);
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tc.x, tc.y, b.cs * 0.46, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (selected === u.id) {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 14 + 5 * Math.sin(now / 200);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y - (u.kind === 'drone' ? b.cs * 0.25 : 0), r + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (u.kind === 'robot') drawRobot(ctx, u, s, pos.x, pos.y, r, color, now);
    else drawDrone(ctx, u, s, pos.x, pos.y, r, color, now);
  }
}

function carriedBoxes(s: WhState, u: Unit): Pkg[] {
  return u.load.map((id) => s.pkgs.find((p) => p.id === id)!);
}

/** ロボ: 角の丸い体(運び手の色)、白い顔の窓、車輪。積んだ荷物は上に重ねる */
export function drawRobot(ctx: CanvasRenderingContext2D, u: Unit | null, s: WhState | null, x: number, y: number, r: number, color: string, now: number): void {
  const bob = u && u.target ? Math.abs(Math.sin(now / 90)) * 1.2 : 0;
  // 影
  ctx.fillStyle = 'rgba(43,45,66,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.85, r * 0.9, r * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  // 車輪
  fillCircle(ctx, x - r * 0.55, y + r * 0.7, r * 0.22, OUTLINE);
  fillCircle(ctx, x + r * 0.55, y + r * 0.7, r * 0.22, OUTLINE);
  // 体
  ctx.fillStyle = color;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  roundRect(ctx, x - r, y - r * 0.8 - bob, r * 2, r * 1.5, r * 0.4);
  ctx.fill();
  ctx.stroke();
  // 顔の窓
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, x - r * 0.62, y - r * 0.55 - bob, r * 1.24, r * 0.8, r * 0.25);
  ctx.fill();
  const face = u?.face ?? 1;
  const mood: 0 | 1 | 2 = 0;
  drawFace(ctx, x + face * r * 0.08, y - r * 0.18 - bob, r * 0.42, mood);
  // 積んだ荷物(上に重ねる)
  if (u && s) {
    const boxes = carriedBoxes(s, u);
    boxes.forEach((p, k) => drawBox(ctx, x + (k - (boxes.length - 1) / 2) * r * 0.9, y - r * 1.15 - bob - (p.heavy ? r * 0.15 : 0), r * 0.75, DOCK_COLORS[p.dock % DOCK_COLORS.length]!, p.heavy));
    // 取る・置く間は小さな丸い動き
    if (u.busy > 0 && !u.charging) {
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y - r * 0.1, r * 1.25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - u.busy / ACTION_TICKS));
      ctx.stroke();
    }
  }
}

/** ドローン: 丸い体と4本の腕、回るプロペラ。床に影。荷物は下にぶら下げる。上に電池の棒 */
export function drawDrone(ctx: CanvasRenderingContext2D, u: Unit | null, s: WhState | null, x: number, y: number, r: number, color: string, now: number): void {
  const lift = r * 0.75 + Math.sin(now / 260 + (u?.id ?? 0)) * 1.5;
  // 影
  ctx.fillStyle = 'rgba(43,45,66,0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.5, r * 0.8, r * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  const cy = y - lift;
  // ぶら下げた荷物
  if (u && s) {
    const boxes = carriedBoxes(s, u);
    if (boxes.length > 0) {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x, cy + r * 0.75); ctx.stroke();
      const p = boxes[0]!;
      drawBox(ctx, x, cy + r * 0.95, r * 0.7, DOCK_COLORS[p.dock % DOCK_COLORS.length]!, p.heavy);
    }
  }
  // 腕とプロペラ
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(2, r * 0.14);
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const ax = x + dx * r * 0.85, ay = cy + dy * r * 0.6;
    ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(ax, ay); ctx.stroke();
    const spin = Math.abs(Math.sin(now / 30 + dx * 2 + dy));
    ctx.fillStyle = 'rgba(43,45,66,0.35)';
    ctx.beginPath();
    ctx.ellipse(ax, ay, r * 0.5, r * 0.5 * (0.25 + 0.2 * spin), 0, 0, Math.PI * 2);
    ctx.fill();
    fillCircle(ctx, ax, ay, r * 0.1, OUTLINE);
  }
  // 体
  ctx.fillStyle = color;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.beginPath();
  ctx.arc(x, cy, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  fillCircle(ctx, x + (u?.face ?? 1) * r * 0.18, cy - r * 0.05, r * 0.16, '#ffffff');
  fillCircle(ctx, x + (u?.face ?? 1) * r * 0.22, cy - r * 0.05, r * 0.08, OUTLINE);
  // 電池の棒
  if (u) {
    const f = u.battery / BATTERY_MAX;
    const bw = r * 1.4;
    ctx.fillStyle = 'rgba(43,45,66,0.25)';
    roundRect(ctx, x - bw / 2, cy - r * 1.05, bw, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = f > 0.5 ? '#3fb36a' : f > 0.3 ? '#f2c744' : '#ef4b5f';
    roundRect(ctx, x - bw / 2, cy - r * 1.05, Math.max(3, bw * f), 5, 2.5);
    ctx.fill();
    if (u.charging && Math.floor(now / 300) % 2 === 0) {
      ctx.fillStyle = '#d97a00';
      text(ctx, '+', x + bw / 2 + 7, cy - r * 1.05 + 2, 14, '#d97a00');
    }
  }
}

/** カード(色の札に白い窓、その中にカードの判断を表す絵)。active: 今このカードが行き先を決めている */
export function drawWhCard(ctx: CanvasRenderingContext2D, card: CardId, x: number, y: number, w: number, h: number, o: { active?: boolean; dim?: boolean; t?: number } = {}): void {
  ctx.save();
  ctx.globalAlpha = o.dim ? 0.35 : 1;
  ctx.save();
  ctx.shadowColor = 'rgba(30,50,90,0.25)';
  ctx.shadowBlur = Math.max(3, w * 0.08);
  ctx.shadowOffsetY = Math.max(1.5, w * 0.03);
  ctx.fillStyle = CARD_COLORS[card];
  roundRect(ctx, x, y, w, h, Math.min(12, w * 0.16));
  ctx.fill();
  ctx.restore();
  const ix = x + w * 0.1, iy = y + w * 0.1, iw = w * 0.8, ih = h - w * 0.2;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  roundRect(ctx, ix, iy, iw, ih, Math.min(9, w * 0.1));
  ctx.fill();
  const s = iw / 52;
  const t = o.t ?? 0.5;
  const cx = ix + iw / 2;
  const robotY = iy + ih * 0.78;
  const col = CARD_COLORS[card];
  const arrow = (x0: number, y0: number, x1: number, y1: number): void => {
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1.5, 2.6 * s);
    ctx.setLineDash([4 * s, 3 * s]);
    ctx.lineDashOffset = -t * 14 * s;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.restore();
    const a = Math.atan2(y1 - y0, x1 - x0);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - Math.cos(a - 0.5) * 7 * s, y1 - Math.sin(a - 0.5) * 7 * s);
    ctx.lineTo(x1 - Math.cos(a + 0.5) * 7 * s, y1 - Math.sin(a + 0.5) * 7 * s);
    ctx.closePath();
    ctx.fill();
  };
  const slash = (x0: number, y0: number, r: number): void => {
    ctx.strokeStyle = '#e5484d';
    ctx.lineWidth = Math.max(1.5, 2.4 * s);
    ctx.beginPath(); ctx.moveTo(x0 - r, y0 + r); ctx.lineTo(x0 + r, y0 - r); ctx.stroke();
  };
  if (card === 'nearest') {
    // ロボの近くの荷物へ。遠くの荷物は斜線
    drawRobot(ctx, null, null, cx - 12 * s, robotY, 8 * s, '#4fc3f7', 0);
    drawBox(ctx, cx + 12 * s, robotY - 4 * s, 11 * s, DOCK_COLORS[0]!, false);
    arrow(cx - 2 * s, robotY - 4 * s, cx + 4 * s, robotY - 4 * s);
    drawBox(ctx, cx + 10 * s, iy + ih * 0.22, 11 * s, DOCK_COLORS[1]!, false);
    slash(cx + 10 * s, iy + ih * 0.22, 8 * s);
  } else if (card === 'sameDock') {
    // 赤い荷物を持ったロボが、同じ赤の荷物へ。青は斜線
    drawRobot(ctx, null, null, cx - 12 * s, robotY, 8 * s, '#4fc3f7', 0);
    drawBox(ctx, cx - 12 * s, robotY - 13 * s, 9 * s, DOCK_COLORS[0]!, false);
    drawBox(ctx, cx + 13 * s, iy + ih * 0.25, 11 * s, DOCK_COLORS[0]!, false);
    arrow(cx - 4 * s, robotY - 14 * s, cx + 6 * s, iy + ih * 0.33);
    drawBox(ctx, cx + 13 * s, robotY - 2 * s, 11 * s, DOCK_COLORS[1]!, false);
    slash(cx + 13 * s, robotY - 2 * s, 8 * s);
  } else if (card === 'heavyFirst') {
    // 重い荷物へ。近くの軽い荷物は斜線
    drawRobot(ctx, null, null, cx - 12 * s, robotY, 8 * s, '#4fc3f7', 0);
    drawBox(ctx, cx + 12 * s, iy + ih * 0.24, 12 * s, DOCK_COLORS[2]!, true);
    arrow(cx - 6 * s, robotY - 11 * s, cx + 6 * s, iy + ih * 0.36);
    drawBox(ctx, cx + 12 * s, robotY - 2 * s, 10 * s, DOCK_COLORS[1]!, false);
    slash(cx + 12 * s, robotY - 2 * s, 7 * s);
  } else if (card === 'oldest') {
    drawBox(ctx, cx, iy + ih * 0.45, 14 * s, DOCK_COLORS[0]!, false);
  } else {
    // 担当の半分: 左(右)半分だけ明るい
    const left = card === 'zoneLeft';
    ctx.fillStyle = 'rgba(85,96,122,0.25)';
    ctx.fillRect(left ? cx : ix, iy, iw / 2, ih);
  }
  ctx.restore();
  if (o.active) {
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 3;
    roundRect(ctx, x - 3, y - 3, w + 6, h + 6, Math.min(14, w * 0.18));
    ctx.stroke();
  }
}

export { TPS };
