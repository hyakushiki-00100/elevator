// A「ポップな昼の街」(2026-11-28 ユーザー決定)の描き方。テーマの pop が true のときだけ使う。
// 描画は sim の状態を読むだけで、書き換えない。乱数も使わない。
import { BUILDING_RIGHT, LOGICAL_H, LOGICAL_W, type Layout } from './layout.ts';
import { fillCircle, roundRect } from './icons.ts';
import { theme } from './theme.ts';

export type Look = 'plain' | 'office' | 'department' | 'hotel';

/** 線の色(人・吹き出しの縁) */
export const OUTLINE = '#2b2d42';
const SKIN = '#ffe0c4';

/** 建物の種類ごとの外枠・屋根の色 */
const FRAME: Record<Look, string> = {
  plain: '#e86a4a', // れんが色
  office: '#3a7bd5', // 青いガラスのビル
  department: '#ff8a3d', // 橙色のお店
  hotel: '#8a5ad6', // 紫のホテル
};

export function frameColor(look: Look): string {
  return FRAME[look];
}

/** 空(上から下へ明るく)と雲。建物・パネルの後ろ */
export function drawSky(ctx: CanvasRenderingContext2D): void {
  const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
  g.addColorStop(0, '#7fd3ff');
  g.addColorStop(1, '#d4f2ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [x, y, r] of [[60, 8, 14], [82, 4, 18], [104, 10, 12], [380, 6, 12], [398, 2, 16], [416, 8, 10]] as const) {
    fillCircle(ctx, x, y, r, 'rgba(255,255,255,0.9)');
  }
}

/** 地面(建物の下の芝生と植え込み) */
export function drawGround(ctx: CanvasRenderingContext2D, l: Layout): void {
  const y = l.top + l.floors * l.floorH;
  ctx.fillStyle = '#6bcf6b';
  ctx.fillRect(0, y, BUILDING_RIGHT + 20, LOGICAL_H - y);
  ctx.fillStyle = '#58b858';
  ctx.fillRect(0, y, BUILDING_RIGHT + 20, 3);
}

/** 外枠と屋根(各階の壁より先に描く)。屋根の上に白い看板(エレベーターの色の点) */
export function drawFrameAndRoof(ctx: CanvasRenderingContext2D, l: Layout, look: Look): void {
  const bottom = l.top + l.floors * l.floorH;
  const c = FRAME[look];
  ctx.fillStyle = c;
  roundRect(ctx, -12, l.top - 22, BUILDING_RIGHT + 20, bottom - l.top + 24, 12);
  ctx.fill();
  // 屋根の縁の明るい線
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, -4, l.top - 18, BUILDING_RIGHT + 4, 4, 2);
  ctx.fill();
  // 看板
  const sw = 96;
  const sx = BUILDING_RIGHT / 2 - sw / 2;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, sx, l.top - 20, sw, 16, 8);
  ctx.fill();
  for (let i = 0; i < 3; i++) fillCircle(ctx, sx + sw / 2 + (i - 1) * 22, l.top - 12, 4.5, ['#ef4b5f', '#f2c744', '#4f7ff0'][i]!);
}

/** 階の札(階の色の角丸に白い数字) */
export function drawFloorBadge(ctx: CanvasRenderingContext2D, l: Layout, f: number, y: number, color: string): void {
  const h = Math.min(28, l.floorH - 10);
  const w = 30;
  const x = 3;
  const by = y + (l.floorH - h) / 2 - 1;
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  roundRect(ctx, x, by + 2, w, h, 8);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, by, w, h, 8);
  ctx.fill();
  ctx.font = `bold ${Math.round(h * 0.68)}px ${theme().font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(f + 1), x + w / 2, by + h / 2 + 1);
}

/** 建物の種類ごとの各階の飾り(窓・日よけ・客室のドア)。人より先に描く */
export function drawFloorDecorPop(ctx: CanvasRenderingContext2D, l: Layout, f: number, y: number, look: Look): void {
  const x0 = 72;
  const x1 = l.queueRight - 6;
  const h = l.floorH;
  ctx.save();
  if (look === 'plain') {
    // 水色の窓と白い光
    const ww = 40;
    const wh = h * 0.36;
    for (let x = x0; x + ww <= x1; x += ww + 30) {
      ctx.fillStyle = '#bfe9ff';
      roundRect(ctx, x, y + 8, ww, wh, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(x + 6, y + 11, 6, wh - 6);
    }
  } else if (look === 'office') {
    // 横長のガラスの帯(区切りの縦線)
    ctx.fillStyle = '#a9d4ff';
    roundRect(ctx, x0, y + 8, x1 - x0, h * 0.34, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let x = x0 + 44; x < x1; x += 50) ctx.fillRect(x, y + 8, 3, h * 0.34);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(x0 + 8, y + 11, 18, 3);
  } else if (look === 'department') {
    // しまの日よけ(階ごとに赤・緑・青)と、ショーウィンドウ
    const col = ['#ef4b5f', '#3fb36a', '#4f7ff0'][f % 3]!;
    const ah = Math.max(8, h * 0.16);
    const sw = 18;
    for (let x = x0, k = 0; x < x1; x += sw, k++) {
      ctx.fillStyle = k % 2 === 0 ? col : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x, y + 3);
      ctx.lineTo(Math.min(x + sw, x1), y + 3);
      ctx.lineTo(Math.min(x + sw, x1), y + 3 + ah);
      ctx.arc(x + sw / 2, y + 3 + ah, sw / 2, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
    }
    if (f === 0) {
      ctx.fillStyle = 'rgba(255,214,120,0.35)';
      roundRect(ctx, x0, y + ah + 10, x1 - x0, h - ah - 16, 6);
      ctx.fill();
    }
  } else {
    // ホテル: 客室のドア(1階はロビーでドアなし)と赤いじゅうたん
    if (f > 0) {
      const dw = 22;
      const dh = Math.min(h * 0.62, 44);
      for (let x = x0 + 6; x + dw <= x1; x += dw + 46) {
        ctx.fillStyle = '#c9a0e8';
        roundRect(ctx, x, y + h - 4 - dh, dw, dh, 4);
        ctx.fill();
        fillCircle(ctx, x + dw - 6, y + h - 4 - dh * 0.5, 2, '#f2c744');
      }
    }
    ctx.fillStyle = '#e05a6a';
    ctx.fillRect(x0 - 10, y + h - 8, x1 - x0 + 20, 5);
  }
  ctx.restore();
}

/** 各階のドア(木の扉。open 0〜1 で開く) */
export function drawFloorDoor(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, open: number): void {
  ctx.fillStyle = '#5a6b85';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = '#d99a64';
  roundRect(ctx, x, y, w * (1 - open * 0.85), h, 4);
  ctx.fill();
  ctx.strokeStyle = '#a86a3c';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 4);
  ctx.stroke();
  if (open < 0.3) fillCircle(ctx, x + w * (1 - open * 0.85) - 5, y + h * 0.55, 2, '#7a4a24');
}

/** 顔(目と口)。mood 0=にこにこ 1=ふつう 2=いらいら */
export function drawFace(ctx: CanvasRenderingContext2D, x: number, y: number, hr: number, mood: 0 | 1 | 2): void {
  const e = hr * 0.38;
  const er = Math.max(0.9, hr * 0.16);
  fillCircle(ctx, x - e, y - hr * 0.1, er, OUTLINE);
  fillCircle(ctx, x + e, y - hr * 0.1, er, OUTLINE);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1, hr * 0.17);
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 0) ctx.arc(x, y + hr * 0.15, hr * 0.36, 0.25, Math.PI - 0.25);
  else if (mood === 1) { ctx.moveTo(x - hr * 0.3, y + hr * 0.42); ctx.lineTo(x + hr * 0.3, y + hr * 0.42); }
  else ctx.arc(x, y + hr * 0.75, hr * 0.34, Math.PI + 0.35, -0.35);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

/** 我慢の残り(1→0)から表情 */
export function moodOf(remain: number): 0 | 1 | 2 {
  return remain > 0.55 ? 0 : remain > 0.25 ? 1 : 2;
}

/** 1人分の人(胴=行き先の色、肌色の頭に顔、濃い縁)。lean はかがむ角度 */
export function drawPopBody(
  ctx: CanvasRenderingContext2D, x: number, footY: number, r: number, color: string, mood: 0 | 1 | 2, lean = 0,
): void {
  const bw = r * 1.6;
  const bh = r * 1.7;
  const hr = r * 0.78;
  const lw = Math.max(1.2, r * 0.18);
  ctx.save();
  ctx.translate(x, footY);
  ctx.rotate(lean);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = lw;
  ctx.fillStyle = color;
  roundRect(ctx, -bw / 2, -bh, bw, bh, bw * 0.38);
  ctx.fill();
  ctx.stroke();
  const hy = -bh - hr + r * 0.12;
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(0, hy, hr, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawFace(ctx, 0, hy, hr, mood);
  if (mood === 2) {
    // いらいらの印(赤い×)
    ctx.strokeStyle = '#ff4d4d';
    ctx.lineWidth = Math.max(1.5, r * 0.2);
    const mx = hr * 0.9;
    const my = hy - hr * 1.1;
    const k = r * 0.28;
    ctx.beginPath();
    ctx.moveTo(mx - k, my - k); ctx.lineTo(mx + k, my + k);
    ctx.moveTo(mx + k, my - k); ctx.lineTo(mx - k, my + k);
    ctx.stroke();
  }
  ctx.restore();
}

/** 体の高さ(足元から頭のてっぺんまで) */
export function popBodyHeight(r: number): number {
  return r * 1.7 + r * 0.78 * 2 - r * 0.12;
}

/** 行き先の吹き出し(白い角丸に、行き先の階の色の数字)。cx, bottom は吹き出しの下の中央 */
export function drawDestBubble(ctx: CanvasRenderingContext2D, cx: number, bottom: number, size: number, dest: number, color: string): void {
  const txt = String(dest + 1);
  ctx.font = `bold ${size}px ${theme().font}`;
  const tw = ctx.measureText(txt).width;
  const w = Math.max(size * 1.25, tw + size * 0.7);
  const h = size * 1.3;
  const y = bottom - h;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1, size * 0.1);
  roundRect(ctx, cx - w / 2, y, w, h, h * 0.45);
  ctx.fill();
  ctx.stroke();
  // しっぽ
  ctx.beginPath();
  ctx.moveTo(cx - 3, bottom - 0.5);
  ctx.lineTo(cx, bottom + 3.5);
  ctx.lineTo(cx + 3, bottom - 0.5);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(txt, cx, y + h / 2 + 1);
}

/** かごの中の人(行き先の色の丸に目) */
export function drawRiderFace(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1, r * 0.16);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/** ルール対決: プレイヤーの顔(橙の帽子、にこにこ)。win で口を大きく笑わせる */
export function drawPlayerFace(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, mood: 0 | 1 | 2 = 0): void {
  ctx.fillStyle = SKIN;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // 帽子(橙)
  ctx.fillStyle = '#ff7a2f';
  ctx.beginPath();
  ctx.arc(x, y - r * 0.15, r * 1.0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(x - r * 0.2, y - r * 0.62, r * 1.25, r * 0.22);
  drawFace(ctx, x, y + r * 0.15, r * 0.8, mood);
}

/** ルール対決: ライバルの顔(紫の髪、つり上がった眉、サングラス) */
export function drawRivalFace(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, mood: 0 | 1 | 2 = 0): void {
  ctx.fillStyle = '#ffd2b8';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // とがった髪(紫)
  ctx.fillStyle = '#7b57b8';
  ctx.beginPath();
  ctx.moveTo(x - r * 1.0, y - r * 0.15);
  for (let k = 0; k <= 4; k++) {
    const t = k / 4;
    const px = x - r + t * 2 * r;
    ctx.lineTo(px - r * 0.18, y - r * (0.75 + 0.35 * Math.sin(Math.PI * t)));
    ctx.lineTo(px + r * 0.1, y - r * (1.25 + 0.25 * Math.sin(Math.PI * t)));
  }
  ctx.lineTo(x + r * 1.0, y - r * 0.15);
  ctx.arc(x, y, r, -0.15, Math.PI + 0.15, true);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // サングラス
  ctx.fillStyle = OUTLINE;
  roundRect(ctx, x - r * 0.78, y - r * 0.05, r * 0.68, r * 0.34, r * 0.12);
  ctx.fill();
  roundRect(ctx, x + r * 0.1, y - r * 0.05, r * 0.68, r * 0.34, r * 0.12);
  ctx.fill();
  ctx.fillRect(x - r * 0.15, y + r * 0.02, r * 0.3, r * 0.08);
  // 口
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.2, r * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 0) ctx.arc(x + r * 0.1, y + r * 0.42, r * 0.28, 0.2, Math.PI - 0.6); // にやり
  else if (mood === 1) { ctx.moveTo(x - r * 0.22, y + r * 0.6); ctx.lineTo(x + r * 0.26, y + r * 0.6); }
  else ctx.arc(x, y + r * 0.85, r * 0.3, Math.PI + 0.4, -0.4); // くやしい
  ctx.stroke();
  ctx.lineCap = 'butt';
}

/** 王冠(勝った側の頭の上) */
export function drawCrown(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.fillStyle = '#ffc93c';
  ctx.strokeStyle = '#b9831a';
  ctx.lineWidth = Math.max(1.2, s * 0.08);
  ctx.beginPath();
  ctx.moveTo(x - s, y + s * 0.5); ctx.lineTo(x - s, y - s * 0.5); ctx.lineTo(x - s * 0.5, y); ctx.lineTo(x, y - s * 0.75);
  ctx.lineTo(x + s * 0.5, y); ctx.lineTo(x + s, y - s * 0.5); ctx.lineTo(x + s, y + s * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
