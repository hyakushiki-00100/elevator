// 倉庫ゲーム(仮)の表紙(itch.io 用)。開発サーバーで warehouse.html?cover=itch|landscape を開くと、この絵だけを描く。
// 本物の sim をステージ4で少し進めた盤面を縮めて置き、タイトルとカードを重ねる(文字はタイトルだけ)。
import { fillCircle } from '../render/icons.ts';
import { OUTLINE } from '../render/pop.ts';
import { createWh, stepWh, type CardId, type WhState } from './sim.ts';
import { WH_STAGES } from './stages.ts';
import { ACCENT, boardOf, drawBoard, drawPackages, drawUnits, drawWhCard } from './render.ts';

export type WhCoverKind = 'itch' | 'landscape';

function coverState(): WhState {
  const st = WH_STAGES[3]!;
  const rules: CardId[][] = [['heavyFirst', 'nearest'], ['sameDock', 'nearest'], ['nearest'], ['nearest']];
  const s = createWh({ ...st.cfg, rules }, st.seed);
  for (let i = 0; i < 1500 && !s.finished; i++) stepWh(s);
  return s;
}

export function drawWhCover(ctx: CanvasRenderingContext2D, W: number, H: number, kind: WhCoverKind): void {
  // 空と雲
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#5cc4ff');
  g.addColorStop(1, '#d4f2ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const u = Math.min(W, H);
  const cloud = (cx: number, cy: number, s: number): void => {
    for (const [dx, dy, r] of [[-1, 0.1, 0.55], [-0.35, -0.2, 0.75], [0.35, -0.05, 0.62], [0.95, 0.15, 0.45]] as const) {
      fillCircle(ctx, cx + dx * s, cy + dy * s, r * s, 'rgba(255,255,255,0.92)');
    }
  };
  cloud(W * 0.8, H * 0.1, u * 0.05);
  cloud(W * 0.15, H * 0.92, u * 0.05);

  const s = coverState();
  const b = boardOf(s);
  const g2 = s.cfg.grid;
  const bw = g2.w * b.cs + 20, bh = g2.h * b.cs + 20;
  // 盤面を置く枠
  const box = kind === 'itch'
    ? { x: W * 0.04, y: H * 0.3, w: W * 0.6, h: H * 0.64 }
    : { x: W * 0.04, y: H * 0.2, w: W * 0.52, h: H * 0.74 };
  const k = Math.min(box.w / bw, box.h / bh);
  ctx.save();
  ctx.translate(box.x + (box.w - bw * k) / 2 - (b.x - 10) * k, box.y + (box.h - bh * k) / 2 - (b.y - 10) * k);
  ctx.scale(k, k);
  drawBoard(ctx, s, b);
  drawPackages(ctx, s, b, 0, null);
  drawUnits(ctx, s, b, s.units.map((x) => ({ px: x.px, py: x.py })), 1, 0, null);
  ctx.restore();

  // カード(3枚を扇形に)
  const cbox = kind === 'itch'
    ? { x: W * 0.66, y: H * 0.36, w: W * 0.32, h: H * 0.56 }
    : { x: W * 0.6, y: H * 0.52, w: W * 0.36, h: H * 0.42 };
  const cards: CardId[] = ['nearest', 'sameDock', 'heavyFirst'];
  const ch = Math.min(cbox.h * 0.8, (cbox.w / 2.2) * (88 / 68));
  const cw = ch * (68 / 88);
  cards.forEach((c, i) => {
    ctx.save();
    ctx.translate(cbox.x + cbox.w / 2 + (i - 1) * cw * 0.62, cbox.y + cbox.h / 2 + Math.abs(i - 1) * ch * 0.05);
    ctx.rotate((i - 1) * 0.16);
    drawWhCard(ctx, c, -cw / 2, -ch / 2, cw, ch, { t: 0.5 });
    ctx.restore();
  });

  // タイトル
  const lines = kind === 'itch' ? ['RULE THE WAREHOUSE'] : ['RULE THE', 'WAREHOUSE'];
  const tb = kind === 'itch' ? { x: W * 0.04, y: H * 0.05, w: W * 0.92, h: H * 0.2 } : { x: W * 0.58, y: H * 0.08, w: W * 0.4, h: H * 0.38 };
  const family = '"Arial Black", Impact, "DejaVu Sans", sans-serif';
  let size = tb.h / lines.length;
  ctx.font = `900 ${size}px ${family}`;
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  if (widest > tb.w * 0.96) size *= (tb.w * 0.96) / widest;
  size = Math.min(size, (tb.h / lines.length) * 0.92);
  ctx.font = `900 ${size}px ${family}`;
  ctx.textAlign = kind === 'itch' ? 'center' : 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  const x = kind === 'itch' ? tb.x + tb.w / 2 : tb.x;
  lines.forEach((l, i) => {
    const y = tb.y + size * (i + 0.9);
    ctx.fillStyle = 'rgba(30,50,90,0.25)';
    ctx.fillText(l, x, y + size * 0.07);
    ctx.lineWidth = size * 0.14;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(l, x, y);
    ctx.fillStyle = i === lines.length - 1 && kind === 'landscape' ? ACCENT : '#ffffff';
    ctx.fillText(l, x, y);
  });
}
