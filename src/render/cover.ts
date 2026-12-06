// 投稿用の表紙の画像(CrazyGames: 横長 1920x1080 / 縦長 800x1200 / 正方形 800x800。文字はタイトルだけ。
// 画面写真そのままではなく、ゲームの要素で組み立てた絵にする。docs.crazygames.com/requirements/game-covers)。
// 撮影専用ビルドで ?cover=landscape|portrait|square を付けて開くと、この絵だけを描く(scripts/promo.ts が撮る)。
import { drawCard } from './cards.ts';
import { fillCircle, roundRect } from './icons.ts';
import { OUTLINE, drawCrown, drawDestBubble, drawFace, drawPlayerFace, drawPopBody, drawRiderFace, drawRivalFace, popBodyHeight } from './pop.ts';
import { floorColor } from './render.ts';
import { theme } from './theme.ts';

export type CoverKind = 'landscape' | 'portrait' | 'square' | 'itch' | 'itch-vs' | 'landscape-vs';

const ELEV = ['#4fc3f7', '#f06292'];
const ACCENT = '#ff7a2f';
const FONT = theme().font;

interface Box { x: number; y: number; w: number; h: number }

function layout(kind: CoverKind, W: number, H: number): { title: Box; building: Box; cards: Box } {
  // ルール対決版(案5の試作、itch.io の別ページ用)は、もとの形と同じ配置でカードの代わりに対決の絵を置く
  if (kind === 'itch-vs') kind = 'itch';
  if (kind === 'landscape-vs') kind = 'landscape';
  if (kind === 'landscape') {
    return {
      // 左上の約40%x20%は CrazyGames の札(label zone)が重なるので、建物を下げる
      building: { x: W * 0.06, y: H * 0.23, w: W * 0.42, h: H * 0.72 },
      title: { x: W * 0.52, y: H * 0.12, w: W * 0.44, h: H * 0.42 },
      cards: { x: W * 0.55, y: H * 0.56, w: W * 0.4, h: H * 0.36 },
    };
  }
  if (kind === 'portrait') {
    // 縦長: 上にタイトル、真ん中に建物、下にカードを横一列(建物のかごを隠さない)
    return {
      // 左上の約40%x10%は札が重なるので、タイトルをその下へ
      title: { x: W * 0.06, y: H * 0.115, w: W * 0.88, h: H * 0.1 },
      building: { x: W * 0.1, y: H * 0.235, w: W * 0.8, h: H * 0.5 },
      cards: { x: W * 0.06, y: H * 0.75, w: W * 0.88, h: H * 0.23 },
    };
  }
  if (kind === 'itch') {
    // itch.io のカバー(630x500、少し横長): 上にタイトル、下に建物とカード
    return {
      title: { x: W * 0.05, y: H * 0.04, w: W * 0.9, h: H * 0.2 },
      building: { x: W * 0.05, y: H * 0.28, w: W * 0.5, h: H * 0.68 },
      cards: { x: W * 0.53, y: H * 0.36, w: W * 0.44, h: H * 0.56 },
    };
  }
  // 正方形: 左上の約35%x30%は札が重なるので、建物を右上、カードを左(札の下)、タイトルを下に
  return {
    building: { x: W * 0.5, y: H * 0.05, w: W * 0.45, h: H * 0.66 },
    cards: { x: W * 0.03, y: H * 0.34, w: W * 0.46, h: H * 0.37 },
    title: { x: W * 0.05, y: H * 0.76, w: W * 0.9, h: H * 0.2 },
  };
}

/** 建物(A「ポップな昼の街」: 外枠と屋根・クリーム色の壁・窓・階の札・顔のある人・白いかご) */
function drawBuilding(ctx: CanvasRenderingContext2D, b: Box): void {
  const floors = 7;
  const roof = b.h * 0.06;
  const fh = (b.h - roof) / floors;
  const top = b.y + roof;
  const frame = '#e86a4a';
  const pad = b.w * 0.02;
  // 地面
  ctx.fillStyle = '#6bcf6b';
  roundRect(ctx, b.x - b.w * 0.06, b.y + b.h - 2, b.w * 1.12, b.h * 0.05, b.h * 0.02);
  ctx.fill();
  // 外枠と屋根
  ctx.save();
  ctx.shadowColor = 'rgba(30,60,100,0.3)';
  ctx.shadowBlur = b.w * 0.04;
  ctx.shadowOffsetY = b.w * 0.012;
  ctx.fillStyle = frame;
  roundRect(ctx, b.x, b.y, b.w, b.h, b.w * 0.03);
  ctx.fill();
  ctx.restore();
  const sw = b.w * 0.2;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, b.x + b.w / 2 - sw / 2, b.y + roof * 0.18, sw, roof * 0.64, roof * 0.32);
  ctx.fill();
  ['#ef4b5f', '#f2c744', '#4f7ff0'].forEach((c, i) => fillCircle(ctx, b.x + b.w / 2 + (i - 1) * sw * 0.26, b.y + roof * 0.5, roof * 0.18, c));
  const inX = b.x + pad;
  const inW = b.w - pad * 2;
  const shaftW = inW * 0.17;
  const shaftX = [inX + inW - shaftW * 2 - inW * 0.04, inX + inW - shaftW - inW * 0.015];
  const badgeW = inW * 0.07;
  for (let f = 0; f < floors; f++) {
    const y = top + (floors - 1 - f) * fh;
    ctx.fillStyle = f % 2 === 0 ? '#fff4e0' : '#ffe9c7';
    ctx.fillRect(inX, y, inW, fh);
    // 窓
    const ww = inW * 0.085;
    for (let x = inX + badgeW + inW * 0.05; x + ww < shaftX[0]! - inW * 0.02; x += ww * 1.75) {
      ctx.fillStyle = '#bfe9ff';
      roundRect(ctx, x, y + fh * 0.1, ww, fh * 0.34, ww * 0.12);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(x + ww * 0.14, y + fh * 0.14, ww * 0.14, fh * 0.26);
    }
    ctx.fillStyle = '#f0c99a';
    ctx.fillRect(inX, y + fh - fh * 0.04, inW, fh * 0.04);
    // 階の札
    const bh = fh * 0.42;
    ctx.fillStyle = floorColor(f);
    roundRect(ctx, inX + inW * 0.01, y + (fh - bh) / 2, badgeW, bh, bh * 0.28);
    ctx.fill();
    ctx.font = `bold ${bh * 0.7}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(f + 1), inX + inW * 0.01 + badgeW / 2, y + fh / 2 + 1);
  }
  for (const sx of shaftX) {
    ctx.fillStyle = '#5a6b85';
    ctx.fillRect(sx, top, shaftW, fh * floors);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(sx + shaftW * 0.08, top, shaftW * 0.04, fh * floors);
    ctx.fillRect(sx + shaftW * 0.88, top, shaftW * 0.04, fh * floors);
  }
  // 待っている人(行き先の色、表情、吹き出し)
  const r = fh * 0.165;
  const waits: [number, number[], number[]][] = [[0, [3, 5, 6, 2, 4], [0, 0, 1, 0, 0]], [3, [0, 6], [2, 1]], [5, [0, 1, 0], [0, 0, 1]], [2, [6], [0]]];
  for (const [f, dests, moods] of waits) {
    const foot = top + (floors - f) * fh - fh * 0.07;
    dests.forEach((d, i) => {
      const cx = shaftX[0]! - inW * 0.05 - i * r * 2.6;
      drawPopBody(ctx, cx, foot, r, floorColor(d), moods[i] as 0 | 1 | 2);
      drawDestBubble(ctx, cx, foot - popBodyHeight(r) - r * 0.4, Math.max(12, r * 1.3), d, floorColor(d));
    });
  }
  // かご(白い角丸、エレベーターの色の太い縁、上に階数表示)
  const cars: [number, number][] = [[0, 3.3], [1, 1]];
  for (const [i, pos] of cars) {
    const sx = shaftX[i]!;
    const cy = top + (floors - 1 - pos) * fh + fh * 0.07;
    const ch = fh * 0.86;
    ctx.fillStyle = 'rgba(20,28,44,0.55)';
    ctx.fillRect(sx + shaftW / 2 - 1.5, top, 3, cy - top);
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, sx + shaftW * 0.05, cy, shaftW * 0.9, ch, shaftW * 0.12);
    ctx.fill();
    ctx.strokeStyle = ELEV[i]!;
    ctx.lineWidth = Math.max(4, shaftW * 0.06);
    roundRect(ctx, sx + shaftW * 0.08, cy + shaftW * 0.03, shaftW * 0.84, ch - shaftW * 0.06, shaftW * 0.1);
    ctx.stroke();
    ctx.fillStyle = '#eef3fa';
    roundRect(ctx, sx + shaftW * 0.16, cy + shaftW * 0.1, shaftW * 0.68, ch - shaftW * 0.18, shaftW * 0.06);
    ctx.fill();
    // 乗っている人(顔の丸)
    for (let k = 0; k < 3; k++) {
      const px = sx + shaftW * (0.3 + k * 0.2);
      const py = cy + ch - r * 1.5;
      drawRiderFace(ctx, px, py, r * 0.7, floorColor((k * 3 + i * 2) % 7));
      drawFace(ctx, px, py, r * 0.55, 0);
    }
    // 階数表示
    const iw = shaftW * 0.62, ih = fh * 0.26;
    ctx.fillStyle = OUTLINE;
    roundRect(ctx, sx + shaftW / 2 - iw / 2, cy - ih - 6, iw, ih, ih * 0.35);
    ctx.fill();
    ctx.font = `bold ${ih * 0.72}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd34d';
    ctx.fillText(String(Math.round(pos) + 1), sx + shaftW / 2 + iw * 0.18, cy - ih / 2 - 5);
    const tx = sx + shaftW / 2 - iw * 0.2, ty = cy - ih / 2 - 6;
    ctx.beginPath();
    ctx.moveTo(tx, ty - ih * 0.26); ctx.lineTo(tx + ih * 0.26, ty + ih * 0.18); ctx.lineTo(tx - ih * 0.26, ty + ih * 0.18);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTitle(ctx: CanvasRenderingContext2D, b: Box, kind: CoverKind): void {
  const two = kind === 'landscape' || kind === 'landscape-vs';
  const lines = two ? ['RULE THE', 'LIFT'] : ['RULE THE LIFT'];
  const family = '"Arial Black", Impact, "DejaVu Sans", sans-serif';
  // 枠に収まる一番大きな字の大きさ
  let size = b.h / lines.length;
  ctx.font = `900 ${size}px ${family}`;
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  if (widest > b.w * 0.96) size *= (b.w * 0.96) / widest;
  size = Math.min(size, (b.h / lines.length) * 0.92);
  ctx.font = `900 ${size}px ${family}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = two ? 'left' : 'center';
  ctx.lineJoin = 'round';
  const x = two ? b.x + size * 0.06 : b.x + b.w / 2;
  lines.forEach((l, i) => {
    const y = b.y + size * (i + 0.9);
    // 濃い縁と下の影で、明るい空の上でも読めるように
    ctx.save();
    ctx.fillStyle = 'rgba(30,50,90,0.25)';
    ctx.fillText(l, x, y + size * 0.07);
    ctx.lineWidth = size * 0.14;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(l, x, y);
    ctx.fillStyle = i === lines.length - 1 && two ? ACCENT : '#ffffff';
    ctx.fillText(l, x, y);
    ctx.restore();
  });
}

function drawCards(ctx: CanvasRenderingContext2D, b: Box): void {
  const cards = ['sameDir', 'express', 'noBulky'] as const;
  const ch = Math.min(b.h * 0.95, (b.w / 3) * (84 / 64) * 1.15);
  const cw = ch * (64 / 84);
  cards.forEach((c, i) => {
    const angle = (i - 1) * 0.16;
    const cx = b.x + b.w / 2 + (i - 1) * cw * 0.78;
    const cy = b.y + b.h / 2 + Math.abs(i - 1) * ch * 0.05;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(30,50,90,0.4)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    drawCard(ctx, c, -cw / 2, -ch / 2, cw, ch, { t: 0.4 });
    ctx.restore();
  });
}

/** ルール対決: 自分(橙の帽子・王冠)とライバル(紫の髪・サングラス)が向き合い、間に「VS」 */
function drawDuel(ctx: CanvasRenderingContext2D, b: Box): void {
  const r = Math.min(b.h * 0.3, b.w * 0.18);
  const cy = b.y + b.h * 0.55;
  const lx = b.x + b.w * 0.2, rx = b.x + b.w * 0.8;
  for (const [x, c] of [[lx, '#ff7a2f'], [rx, '#7b57b8']] as const) {
    ctx.save();
    ctx.shadowColor = 'rgba(30,50,90,0.35)';
    ctx.shadowBlur = r * 0.3;
    ctx.shadowOffsetY = r * 0.08;
    fillCircle(ctx, x, cy, r * 1.25, '#ffffff');
    ctx.restore();
    ctx.strokeStyle = c;
    ctx.lineWidth = r * 0.12;
    ctx.beginPath();
    ctx.arc(x, cy, r * 1.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawPlayerFace(ctx, lx, cy, r, 0);
  drawRivalFace(ctx, rx, cy, r, 1);
  drawCrown(ctx, lx, cy - r * 1.55, r * 0.42);
  // 稲妻の「VS」
  const size = r * 1.05;
  ctx.font = `900 ${size}px "Arial Black", Impact, "DejaVu Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeText('VS', b.x + b.w / 2, cy);
  ctx.fillStyle = '#ffd34d';
  ctx.fillText('VS', b.x + b.w / 2, cy);
}

export function drawCover(ctx: CanvasRenderingContext2D, W: number, H: number, kind: CoverKind): void {
  // 昼の空(上から下へ明るく)と、太陽・雲
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#5cc4ff');
  g.addColorStop(1, '#d4f2ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const u = Math.min(W, H);
  const sun = ctx.createRadialGradient(W * 0.9, H * 0.1, 0, W * 0.9, H * 0.1, u * 0.2);
  sun.addColorStop(0, 'rgba(255,240,170,0.95)');
  sun.addColorStop(0.35, 'rgba(255,225,120,0.55)');
  sun.addColorStop(1, 'rgba(255,225,120,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);
  const cloud = (cx: number, cy: number, s: number): void => {
    for (const [dx, dy, r] of [[-1, 0.1, 0.55], [-0.35, -0.2, 0.75], [0.35, -0.05, 0.62], [0.95, 0.15, 0.45]] as const) {
      fillCircle(ctx, cx + dx * s, cy + dy * s, r * s, 'rgba(255,255,255,0.92)');
    }
  };
  cloud(W * 0.62, H * 0.08, u * 0.05);
  cloud(W * 0.2, H * 0.9, u * 0.06);
  cloud(W * 0.85, H * 0.55, u * 0.04);
  const l = layout(kind, W, H);
  drawBuilding(ctx, l.building);
  if (kind === 'itch-vs' || kind === 'landscape-vs') drawDuel(ctx, l.cards);
  else drawCards(ctx, l.cards);
  drawTitle(ctx, l.title, kind);
}
