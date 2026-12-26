import {
  ActiveToolMode,
  BuildingKey,
  CoupleRole,
  FarmState,
  SceneInteractTarget,
} from '../../types/game';
import {
  DEFAULT_BUILDING_POSITIONS,
  FARM_CROPS,
  getAnimalProgress,
  getPlotProgress,
  getUnlockedBarnCount,
  getUnlockedPlotCount,
} from '../../data/farmData';
import { FARM_PALETTE } from './farmWorldConfig';
import { FarmSpriteKey, getReadySprite } from './spriteLoader';

export const ISO_TILE_W = 104;
export const ISO_TILE_H = 52;
export const ISO_COLS = 13;
export const ISO_ROWS = 13;

export function gridToIso(gx: number, gy: number): { x: number; y: number } {
  return {
    x: (gx - gy) * (ISO_TILE_W / 2),
    y: (gx + gy) * (ISO_TILE_H / 2),
  };
}

export function isoToGrid(wx: number, wy: number): { gx: number; gy: number } {
  const hw = ISO_TILE_W / 2;
  const hh = ISO_TILE_H / 2;
  return {
    gx: (wx / hw + wy / hh) / 2,
    gy: (wy / hh - wx / hw) / 2,
  };
}

export interface HitTargetBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  sortDepth: number;
  payload: SceneInteractTarget | { type: 'bridge' };
}

export interface FloatingEmote {
  id: number;
  text: string;
  gx: number;
  gy: number;
  createdAt: number;
}

export interface FootprintMark {
  gx: number;
  gy: number;
  createdAt: number;
}

export interface IsoRenderParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  camX: number;
  camY: number;
  zoom: number;
  timeSec: number;
  nowMs: number;
  farm: FarmState;
  farmerRole: CoupleRole;
  farmerName: string;
  farmerPos: { gx: number; gy: number };
  footprints: FootprintMark[];
  emotes: FloatingEmote[];
  hoverCell: { gx: number; gy: number } | null;
  toolMode: ActiveToolMode;
  isVisiting: boolean;
  isStealthActive: boolean;
}

export const ISO_PLOT_CELLS: Array<[number, number]> = [
  [6, 3],
  [7, 3],
  [8, 3],
  [6, 4],
  [7, 4],
  [8, 4],
];

export const ISO_BARN_CELLS: Array<[number, number]> = [
  [2, 7],
  [3, 7],
  [2, 8],
  [3, 8],
];

function isRoadCell(gx: number, gy: number): boolean {
  if (gx === 1 && gy >= 5 && gy <= 6) return true; // Lối từ cầu gỗ
  if (gy === 5 && gx >= 2 && gx <= 9) return true;
  if (gx === 5 && gy >= 2 && gy <= 9) return true;
  return false;
}

function drawIsoDiamondPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w = ISO_TILE_W,
  h = ISO_TILE_H
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

function drawMossShadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(42, 82, 24, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRoundedTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bg = 'rgba(255, 251, 235, 0.94)',
  border = '#92400e',
  fg = '#451a03'
): void {
  ctx.save();
  ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
  const tw = ctx.measureText(text).width;
  const pw = tw + 14;
  const ph = 20;
  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - pw / 2, y - ph / 2, pw, ph, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function tryDrawPngSprite(
  ctx: CanvasRenderingContext2D,
  key: FarmSpriteKey,
  cx: number,
  cy: number,
  w: number,
  h: number
): boolean {
  const img = getReadySprite(key);
  if (!img) return false;
  ctx.drawImage(img, cx - w / 2, cy - h, w, h);
  return true;
}

function drawVectorHouse(ctx: CanvasRenderingContext2D, x: number, y: number, level: number): void {
  drawMossShadow(ctx, x, y + 6, 54, 22);
  const spriteKey = (`house_lv${Math.min(4, Math.max(1, level))}`) as FarmSpriteKey;
  if (tryDrawPngSprite(ctx, spriteKey, x, y + 18, 128, 132)) return;

  // Nền kem
  drawIsoDiamondPath(ctx, x, y, 92, 46);
  ctx.fillStyle = FARM_PALETTE.trimCream;
  ctx.fill();
  ctx.strokeStyle = FARM_PALETTE.woodDark;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Tường trái (đỏ đô) & phải (đỏ cam ấm)
  ctx.fillStyle = FARM_PALETTE.wallRed;
  ctx.beginPath();
  ctx.moveTo(x - 40, y - 4);
  ctx.lineTo(x, y + 16);
  ctx.lineTo(x, y - 34);
  ctx.lineTo(x - 40, y - 54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#c84b36';
  ctx.beginPath();
  ctx.moveTo(x, y + 16);
  ctx.lineTo(x + 40, y - 4);
  ctx.lineTo(x + 40, y - 54);
  ctx.lineTo(x, y - 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Viền cột trắng kem
  ctx.strokeStyle = FARM_PALETTE.trimCream;
  ctx.lineWidth = 3;
  [x - 39, x, x + 39].forEach((cx, i) => {
    const by = i === 1 ? y + 16 : y - 4;
    ctx.beginPath();
    ctx.moveTo(cx, by);
    ctx.lineTo(cx, by - 50);
    ctx.stroke();
  });

  // Cửa gỗ & cửa sổ ấm
  ctx.fillStyle = FARM_PALETTE.woodWarm;
  ctx.strokeStyle = FARM_PALETTE.woodDark;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x - 24, y - 24, 14, 24, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.fillRect(x + 12, y - 28, 15, 14);
  ctx.strokeRect(x + 12, y - 28, 15, 14);

  // Mái ngói đỏ cam nhọn
  const roofGrad = ctx.createLinearGradient(x, y - 92 - level * 4, x, y - 28);
  roofGrad.addColorStop(0, level >= 4 ? '#f59e0b' : '#f06449');
  roofGrad.addColorStop(1, level >= 4 ? '#d97706' : FARM_PALETTE.roofRedOrange);
  ctx.fillStyle = roofGrad;
  ctx.strokeStyle = '#5c2d11';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 48, y - 50);
  ctx.lineTo(x, y - 92 - level * 4);
  ctx.lineTo(x + 48, y - 50);
  ctx.lineTo(x, y - 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Đường vân ngói
  ctx.strokeStyle = 'rgba(255,248,231,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 26, y - 62);
  ctx.lineTo(x, y - 50);
  ctx.lineTo(x + 26, y - 62);
  ctx.stroke();
}

function drawVectorWindmillAndSilo(ctx: CanvasRenderingContext2D, x: number, y: number, timeSec: number): void {
  // Silo bên cạnh
  const sx = x - 34;
  const sy = y - 16;
  drawMossShadow(ctx, sx, sy + 6, 20, 9);
  if (!tryDrawPngSprite(ctx, 'silo', sx, sy + 12, 48, 86)) {
    const sGrad = ctx.createLinearGradient(sx - 14, sy, sx + 14, sy);
    sGrad.addColorStop(0, '#cbd5e1');
    sGrad.addColorStop(0.5, '#f8fafc');
    sGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = sGrad;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.fillRect(sx - 14, sy - 58, 28, 60);
    ctx.strokeRect(sx - 14, sy - 58, 28, 60);
    ctx.fillStyle = FARM_PALETTE.roofRedOrange;
    ctx.beginPath();
    ctx.arc(sx, sy - 58, 14, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  }

  // Cối xay gió
  const wx = x + 16;
  const wy = y;
  drawMossShadow(ctx, wx, wy + 6, 24, 10);
  if (!tryDrawPngSprite(ctx, 'windmill', wx, wy + 12, 68, 108)) {
    ctx.fillStyle = FARM_PALETTE.trimCream;
    ctx.strokeStyle = FARM_PALETTE.woodDark;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(wx - 18, wy + 4);
    ctx.lineTo(wx - 10, wy - 64);
    ctx.lineTo(wx + 10, wy - 64);
    ctx.lineTo(wx + 18, wy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = FARM_PALETTE.roofRedOrange;
    ctx.beginPath();
    ctx.moveTo(wx - 13, wy - 62);
    ctx.lineTo(wx, wy - 84);
    ctx.lineTo(wx + 13, wy - 62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cánh quạt quay mượt 60fps
    const hubY = wy - 56;
    ctx.save();
    ctx.translate(wx, hubY);
    ctx.rotate(timeSec * 1.1);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = FARM_PALETTE.woodWarm;
      ctx.fillRect(-2, -32, 4, 32);
      ctx.fillStyle = FARM_PALETTE.trimCream;
      ctx.strokeStyle = FARM_PALETTE.woodDark;
      ctx.lineWidth = 1.4;
      ctx.fillRect(2, -30, 10, 22);
      ctx.strokeRect(2, -30, 10, 22);
    }
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawVectorRedBarn(ctx: CanvasRenderingContext2D, x: number, y: number, level: number): void {
  drawMossShadow(ctx, x, y + 8, 56, 22);
  if (tryDrawPngSprite(ctx, 'barn', x, y + 18, 128, 132)) return;

  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 2.4;
  ctx.fillStyle = level >= 4 ? '#d97706' : FARM_PALETTE.wallRed;
  ctx.beginPath();
  ctx.roundRect(x - 42, y - 54, 84, 58, 6);
  ctx.fill();
  ctx.stroke();

  // Mái vòm đỏ cam
  ctx.fillStyle = FARM_PALETTE.roofRedOrange;
  ctx.beginPath();
  ctx.moveTo(x - 48, y - 52);
  ctx.lineTo(x - 24, y - 80);
  ctx.lineTo(x, y - 90);
  ctx.lineTo(x + 24, y - 80);
  ctx.lineTo(x + 48, y - 52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cửa chữ X trắng kem đặc trưng
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(x - 20, y - 34, 40, 38);
  ctx.strokeStyle = FARM_PALETTE.trimCream;
  ctx.lineWidth = 3.2;
  ctx.strokeRect(x - 20, y - 34, 40, 38);
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 34);
  ctx.lineTo(x + 20, y + 4);
  ctx.moveTo(x + 20, y - 34);
  ctx.lineTo(x - 20, y + 4);
  ctx.stroke();
}

function drawVectorSlaughterhouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  isCooking: boolean,
  timeSec: number
): void {
  drawMossShadow(ctx, x, y + 6, 48, 20);
  if (!tryDrawPngSprite(ctx, 'slaughterhouse', x, y + 16, 120, 122)) {
    ctx.strokeStyle = FARM_PALETTE.woodDark;
    ctx.lineWidth = 2.2;
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.roundRect(x - 36, y - 46, 72, 48, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = FARM_PALETTE.roofRedOrange;
    ctx.beginPath();
    ctx.moveTo(x - 42, y - 44);
    ctx.lineTo(x, y - 78);
    ctx.lineTo(x + 42, y - 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ống khói & bếp nướng
    ctx.fillStyle = FARM_PALETTE.wallRed;
    ctx.fillRect(x + 16, y - 82, 12, 26);
    ctx.strokeRect(x + 16, y - 82, 12, 26);

    ctx.fillStyle = isCooking ? '#fb923c' : '#64748b';
    ctx.beginPath();
    ctx.arc(x, y - 16, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (isCooking) {
    for (let i = 0; i < 3; i++) {
      const cyc = (timeSec * 0.6 + i * 0.33) % 1;
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${0.75 * (1 - cyc)})`;
      ctx.beginPath();
      ctx.arc(x + 22 + Math.sin(cyc * 6) * 4, y - 88 - cyc * 32, 6 + cyc * 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawVectorGardenPavilion(ctx: CanvasRenderingContext2D, x: number, y: number, level: number): void {
  drawMossShadow(ctx, x, y + 6, 42, 16);
  if (tryDrawPngSprite(ctx, 'garden', x, y + 12, 108, 108)) return;
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 2.2;
  ctx.fillStyle = level >= 3 ? '#bbf7d0' : '#dcfce7';
  ctx.beginPath();
  ctx.roundRect(x - 28, y - 40, 56, 42, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.moveTo(x - 34, y - 36);
  ctx.lineTo(x, y - 66);
  ctx.lineTo(x + 34, y - 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawVectorTree(ctx: CanvasRenderingContext2D, x: number, y: number, blossom = false, scale = 1): void {
  drawMossShadow(ctx, x, y + 4, 24 * scale, 10 * scale);
  if (tryDrawPngSprite(ctx, blossom ? 'peach_tree' : 'tree', x, y + 8, 86 * scale, 106 * scale)) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Thân cây vân gỗ
  ctx.fillStyle = FARM_PALETTE.woodWarm;
  ctx.strokeStyle = FARM_PALETTE.woodDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-7, -38, 14, 42, 4);
  ctx.fill();
  ctx.stroke();

  // Tán lá nhiều tầng
  const puffs: Array<[number, number, number, string]> = blossom
    ? [
        [-14, -46, 20, '#f472b6'],
        [14, -48, 19, '#f9a8d4'],
        [0, -64, 23, '#fbcfe8'],
      ]
    : [
        [-14, -46, 20, FARM_PALETTE.treeDark],
        [14, -48, 19, FARM_PALETTE.treeMid],
        [0, -64, 23, FARM_PALETTE.treeLight],
      ];
  puffs.forEach(([px, py, pr, col]) => {
    ctx.fillStyle = col;
    ctx.strokeStyle = blossom ? '#9d174d' : '#2e6b27';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

function drawRaisedCropPlot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  unlocked: boolean,
  cropId: string | null,
  pct: number,
  ready: boolean,
  timeSec: number
): void {
  drawMossShadow(ctx, x, y + 5, 42, 18);
  // Khung gỗ nổi
  drawIsoDiamondPath(ctx, x, y + 4, 86, 43);
  ctx.fillStyle = unlocked ? FARM_PALETTE.woodWarm : '#64748b';
  ctx.fill();

  drawIsoDiamondPath(ctx, x, y - 2, 86, 43);
  ctx.fillStyle = unlocked ? '#8d5b3a' : '#94a3b8';
  ctx.fill();
  ctx.strokeStyle = FARM_PALETTE.woodDark;
  ctx.lineWidth = 2;
  ctx.stroke();

  if (!unlocked) {
    drawRoundedTag(ctx, x, y - 4, '🔒 Khóa', '#e2e8f0', '#475569', '#334155');
    return;
  }

  // Đất trồng có rãnh cày nổi màu nâu đậm #6D4C41
  drawIsoDiamondPath(ctx, x, y - 4, 70, 34);
  ctx.fillStyle = FARM_PALETTE.woodDark;
  ctx.fill();
  ctx.strokeStyle = '#4e342e';
  ctx.lineWidth = 1.6;
  [-8, 0, 8].forEach((off) => {
    ctx.beginPath();
    ctx.moveTo(x - 20 + off, y - 8 + off * 0.5);
    ctx.lineTo(x + 14 + off, y + 4 + off * 0.5);
    ctx.stroke();
  });

  if (!cropId) return;
  const cfg = FARM_CROPS[cropId as keyof typeof FARM_CROPS];
  // 3 giai đoạn lớn rõ rệt: Hạt mầm (<0.35), Cây non (<0.99), Chín rực rỡ (1.0)
  if (pct < 0.35) {
    // Giai đoạn 1: Hạt mầm nhú xanh
    [-10, 4, 14].forEach((ox, i) => {
      ctx.fillStyle = '#4ade80';
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x + ox, y - 8 + (i % 2) * 5, 5, 3, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (!ready) {
    // Giai đoạn 2: Tán lá đang lớn
    [-12, 0, 12].forEach((ox, i) => {
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x + ox, y - 14 - (i % 2) * 4, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else {
    // Giai đoạn 3: Chín rực rỡ + bong bóng nhún nhảy
    const fruitCol = cfg?.color || '#facc15';
    [-14, 0, 14].forEach((ox, i) => {
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(x + ox, y - 16 - (i % 2) * 3, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = fruitCol;
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x + ox, y - 22 - (i % 2) * 4, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    const bobY = y - 48 + Math.sin(timeSec * 4.5 + x) * 4;
    drawRoundedTag(ctx, x, bobY, `${cfg?.icon || '🌾'} Thu!`, '#fef08a', '#b45309', '#78350f');
  }
}

function drawAnimalInPen(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  animalId: string,
  mature: boolean,
  byproductReady: boolean,
  timeSec: number,
  seed: number
): void {
  const walkX = x + Math.sin(timeSec * 1.1 + seed) * 14;
  const walkY = y - 6 + Math.cos(timeSec * 0.9 + seed) * 6;
  const hop = Math.abs(Math.sin(timeSec * 3.4 + seed)) * 5;
  drawMossShadow(ctx, walkX, walkY + 6, 17, 7);

  const spriteKey = animalId as FarmSpriteKey;
  if (!tryDrawPngSprite(ctx, spriteKey, walkX, walkY - hop + 10, 52, 52)) {
    const col =
      animalId === 'chicken'
        ? '#fef08a'
        : animalId === 'pig'
        ? '#fbcfe8'
        : animalId === 'cow'
        ? '#ffffff'
        : '#fde047';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(walkX, walkY - 12 - hop, 17, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (animalId === 'cow') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(walkX - 5, walkY - 13 - hop, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(walkX + 12, walkY - 18 - hop, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(walkX + 15, walkY - 20 - hop, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (mature) {
    drawRoundedTag(
      ctx,
      walkX,
      walkY - 40 - hop,
      byproductReady ? '🥛 Thu!' : '🔪 Lớn',
      byproductReady ? '#e0f2fe' : '#ffe4e6',
      byproductReady ? '#0369a1' : '#be123c',
      '#0f172a'
    );
  }
}

function drawChibiFarmer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  role: CoupleRole,
  name: string,
  stealth: boolean,
  timeSec: number
): void {
  const bob = Math.abs(Math.sin(timeSec * 3.8)) * 3;
  ctx.save();
  if (stealth) {
    ctx.globalAlpha = 0.56;
  }
  drawMossShadow(ctx, x, y + 4, 15, 6);

  const spKey: FarmSpriteKey = role === 'boy' ? 'farmer_boy' : 'farmer_girl';
  if (!tryDrawPngSprite(ctx, spKey, x, y - bob + 8, 54, 66)) {
    // Thân chibi
    ctx.fillStyle = role === 'boy' ? '#3b82f6' : '#ec4899';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 24 - bob, 20, 22, 8);
    ctx.fill();
    ctx.stroke();

    // Đầu tròn + má hồng
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(x, y - 34 - bob, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.arc(x - 6, y - 32 - bob, 2.6, 0, Math.PI * 2);
    ctx.arc(x + 6, y - 32 - bob, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Mắt
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(x - 4, y - 35 - bob, 2, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 35 - bob, 2, 0, Math.PI * 2);
    ctx.fill();

    // Mũ rơm nông dân
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(x, y - 44 - bob, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  drawRoundedTag(
    ctx,
    x,
    y - 58 - bob,
    `${stealth ? '🫥 ' : role === 'boy' ? '👑 ' : '🎀 '}${name}`,
    stealth ? 'rgba(88, 28, 135, 0.92)' : 'rgba(255, 251, 235, 0.94)',
    stealth ? '#c084fc' : '#b45309',
    stealth ? '#ffffff' : '#451a03'
  );
}

/**
 * Vẽ toàn bộ thế giới Isometric 2D (nền, sông, đường, Painter's Algorithm entities) và trả về danh sách HitTargetBox
 */
export function renderIsometricFarmFrame(params: IsoRenderParams): HitTargetBox[] {
  const {
    ctx,
    width,
    height,
    camX,
    camY,
    zoom,
    timeSec,
    nowMs,
    farm,
    farmerRole,
    farmerName,
    farmerPos,
    footprints,
    emotes,
    hoverCell,
    toolMode,
    isVisiting,
    isStealthActive,
  } = params;

  const hitBoxes: HitTargetBox[] = [];

  // 1. NỀN TRỜI RỰC RỠ
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (isStealthActive) {
    bgGrad.addColorStop(0, '#3b0764');
    bgGrad.addColorStop(1, '#581c87');
  } else if (isVisiting) {
    bgGrad.addColorStop(0, '#bae6fd');
    bgGrad.addColorStop(1, '#fef3c7');
  } else {
    bgGrad.addColorStop(0, '#7dd3fc');
    bgGrad.addColorStop(1, '#bae6fd');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  // 2. VẼ ĐỊA HÌNH ISOMETRIC (CỎ, SÔNG CẠNH TRÁI, BỜ CÁT, ĐƯỜNG ĐẤT)
  for (let gy = 0; gy < ISO_ROWS; gy++) {
    for (let gx = 0; gx < ISO_COLS; gx++) {
      const { x, y } = gridToIso(gx, gy);
      const isRiver = gx === 0;
      const isShore = gx === 1;
      const isRoad = isRoadCell(gx, gy);

      // Viền đất dày ở rìa ngoài đảo
      if (gx === ISO_COLS - 1 || gy === ISO_ROWS - 1) {
        ctx.beginPath();
        ctx.moveTo(x - ISO_TILE_W / 2, y);
        ctx.lineTo(x, y + ISO_TILE_H / 2);
        ctx.lineTo(x + ISO_TILE_W / 2, y);
        ctx.lineTo(x + ISO_TILE_W / 2, y + 14);
        ctx.lineTo(x, y + ISO_TILE_H / 2 + 14);
        ctx.lineTo(x - ISO_TILE_W / 2, y + 14);
        ctx.closePath();
        ctx.fillStyle = FARM_PALETTE.earthRim;
        ctx.fill();
      }

      drawIsoDiamondPath(ctx, x, y);
      if (isRiver) {
        ctx.fillStyle = FARM_PALETTE.riverWater;
        ctx.fill();
        // Gợn sóng sông nhẹ
        ctx.strokeStyle = FARM_PALETTE.riverRipple;
        ctx.lineWidth = 1.6;
        const wy = y + ((Math.sin(timeSec * 2 + gy) * 6));
        ctx.beginPath();
        ctx.moveTo(x - 14, wy);
        ctx.lineTo(x + 12, wy + 5);
        ctx.stroke();
      } else if (isShore) {
        ctx.fillStyle = FARM_PALETTE.sandShore;
        ctx.fill();
      } else if (isRoad) {
        ctx.fillStyle = FARM_PALETTE.dirtPath;
        ctx.fill();
        ctx.strokeStyle = 'rgba(180, 120, 60, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        ctx.fillStyle = (gx + gy) % 2 === 0 ? FARM_PALETTE.grassLight : FARM_PALETTE.grassDark;
        ctx.fill();
        ctx.strokeStyle = 'rgba(70, 145, 38, 0.2)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  // Highlight ô đất đang trỏ chuột khi ở chế độ đặt
  if (
    hoverCell &&
    !isVisiting &&
    (toolMode.kind === 'move_building' || toolMode.kind === 'place_deco') &&
    hoverCell.gx >= 1 &&
    hoverCell.gx < ISO_COLS &&
    hoverCell.gy >= 0 &&
    hoverCell.gy < ISO_ROWS
  ) {
    const hp = gridToIso(hoverCell.gx, hoverCell.gy);
    drawIsoDiamondPath(ctx, hp.x, hp.y, ISO_TILE_W - 6, ISO_TILE_H - 3);
    ctx.fillStyle = 'rgba(34, 197, 94, 0.38)';
    ctx.fill();
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Bãi cỏ hàng rào cho khu chuồng trại
  const pastureCenter = gridToIso(2.5, 7.5);
  drawIsoDiamondPath(ctx, pastureCenter.x, pastureCenter.y, 240, 120);
  ctx.fillStyle = 'rgba(163, 230, 53, 0.45)';
  ctx.fill();
  ctx.strokeStyle = FARM_PALETTE.woodWarm;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Dấu chân tàng hình phát sáng
  footprints.forEach((fp) => {
    const age = (nowMs - fp.createdAt) / 2800;
    if (age >= 1) return;
    const p = gridToIso(fp.gx, fp.gy);
    ctx.save();
    ctx.fillStyle = `rgba(192, 132, 252, ${0.75 * (1 - age)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 3. THU THẬP TẤT CẢ ENTITY VÀO HÀNG ĐỢI PAINTER'S ALGORITHM (Z-SORTING THEO gx + gy)
  const queue: Array<{ depth: number; draw: () => void }> = [];

  // Cây cầu gỗ bắc ngang sông tại (0.5, 5.5)
  queue.push({
    depth: 0.5 + 5.5 + 0.2,
    draw: () => {
      const p = gridToIso(0.5, 5.5);
      if (!tryDrawPngSprite(ctx, 'bridge', p.x, p.y + 18, 126, 78)) {
        ctx.save();
        ctx.fillStyle = FARM_PALETTE.woodWarm;
        ctx.strokeStyle = FARM_PALETTE.woodDark;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(p.x - 42, p.y - 12, 84, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      drawRoundedTag(ctx, p.x, p.y - 26, '🌉 Qua cầu', '#fef3c7', '#92400e', '#78350f');
      hitBoxes.push({
        minX: p.x - 50,
        maxX: p.x + 50,
        minY: p.y - 36,
        maxY: p.y + 22,
        sortDepth: 6.2,
        payload: { type: 'bridge' },
      });
    },
  });

  // Cây rìa bản đồ
  const treeCoords: Array<[number, number, boolean, number]> = [
    [1, 1, false, 1],
    [4, 0, true, 0.95],
    [10, 0, false, 1.05],
    [11, 2, true, 1],
    [11, 6, false, 1.1],
    [11, 10, true, 1],
    [8, 11, false, 1.05],
    [3, 11, true, 0.95],
    [1, 10, false, 1],
  ];
  treeCoords.forEach(([tx, ty, bl, sc]) => {
    queue.push({
      depth: tx + ty + 0.15,
      draw: () => {
        const p = gridToIso(tx, ty);
        drawVectorTree(ctx, p.x, p.y, bl, sc);
      },
    });
  });

  // 4 Công trình chính
  const b = farm.buildings || { house: 1, garden: 1, barn: 1, slaughterhouse: 1 };
  const bPos = { ...DEFAULT_BUILDING_POSITIONS, ...(farm.buildingPositions || {}) };
  const buildingEntries: Array<{ key: BuildingKey; gx: number; gy: number }> = [
    { key: 'house', gx: bPos.house?.gx ?? 3, gy: bPos.house?.gy ?? 3 },
    { key: 'garden', gx: bPos.garden?.gx ?? 7, gy: bPos.garden?.gy ?? 2 },
    { key: 'barn', gx: bPos.barn?.gx ?? 2, gy: bPos.barn?.gy ?? 6 },
    { key: 'slaughterhouse', gx: bPos.slaughterhouse?.gx ?? 8, gy: bPos.slaughterhouse?.gy ?? 8 },
  ];

  const sq = Array.isArray(farm.slaughterQueue) ? farm.slaughterQueue : [];
  const cookingCount = sq.filter((q) => q.readyAt > nowMs).length;
  const readyCookCount = sq.filter((q) => q.readyAt <= nowMs).length;

  buildingEntries.forEach(({ key, gx, gy }) => {
    const lv = Math.min(4, Math.max(1, Number(b[key] || 1)));
    queue.push({
      depth: gx + gy + 0.3,
      draw: () => {
        const p = gridToIso(gx, gy);
        if (key === 'house') {
          drawVectorHouse(ctx, p.x, p.y, lv);
          drawVectorWindmillAndSilo(ctx, p.x + 68, p.y - 14, timeSec);
          drawRoundedTag(ctx, p.x, p.y - 98, `🏡 Nhà Lv.${lv}`);
        } else if (key === 'garden') {
          drawVectorGardenPavilion(ctx, p.x, p.y, lv);
          drawRoundedTag(ctx, p.x, p.y - 74, `🌱 Vườn Lv.${lv}`, '#dcfce7', '#15803d', '#14532d');
        } else if (key === 'barn') {
          drawVectorRedBarn(ctx, p.x, p.y, lv);
          drawRoundedTag(ctx, p.x, p.y - 96, `🐄 Chuồng Lv.${lv}`, '#fee2e2', '#991b1b', '#7f1d1d');
        } else {
          drawVectorSlaughterhouse(ctx, p.x, p.y, cookingCount > 0, timeSec);
          drawRoundedTag(
            ctx,
            p.x,
            p.y - 86,
            `🔪 Lò Mổ Lv.${lv}${readyCookCount > 0 ? ` (${readyCookCount}!)` : ''}`,
            '#ffedd5',
            '#9a3412',
            '#7c2d12'
          );
        }
        hitBoxes.push({
          minX: p.x - 52,
          maxX: p.x + 52,
          minY: p.y - 92,
          maxY: p.y + 18,
          sortDepth: gx + gy + 0.3,
          payload: { type: 'building', id: key, gx, gy },
        });
      },
    });
  });

  // Chó canh vườn
  if (farm.guardActive) {
    const hgx = (bPos.house?.gx ?? 3) - 1;
    const hgy = (bPos.house?.gy ?? 3) + 1;
    queue.push({
      depth: hgx + hgy + 0.25,
      draw: () => {
        const p = gridToIso(hgx, hgy);
        drawMossShadow(ctx, p.x, p.y + 4, 14, 6);
        if (!tryDrawPngSprite(ctx, 'guard_dog', p.x, p.y + 8, 46, 46)) {
          ctx.fillStyle = '#d97706';
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y - 8, 12, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(p.x + 9, p.y - 14, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        drawRoundedTag(ctx, p.x, p.y - 30, '🐕 Canh', '#fef3c7', '#92400e', '#78350f');
      },
    });
  }

  // 6 Luống đất trồng cây
  const unlockedPlots = getUnlockedPlotCount(b.house);
  ISO_PLOT_CELLS.forEach(([px, py], idx) => {
    const unlocked = idx < unlockedPlots;
    const plot = farm.plots?.[idx];
    const prog = getPlotProgress(plot, nowMs);
    queue.push({
      depth: px + py + 0.18,
      draw: () => {
        const p = gridToIso(px, py);
        drawRaisedCropPlot(
          ctx,
          p.x,
          p.y,
          unlocked,
          plot?.cropId || null,
          prog.pct,
          prog.ready,
          timeSec
        );
        hitBoxes.push({
          minX: p.x - 44,
          maxX: p.x + 44,
          minY: p.y - 36,
          maxY: p.y + 24,
          sortDepth: px + py + 0.18,
          payload: { type: 'plot', index: idx, gx: px, gy: py },
        });
      },
    });
  });

  // 4 Vật nuôi trong chuồng
  const unlockedBarns = getUnlockedBarnCount(b.barn);
  ISO_BARN_CELLS.forEach(([ax, ay], idx) => {
    if (idx >= unlockedBarns) return;
    const slot = farm.animals?.[idx];
    const prog = getAnimalProgress(slot, nowMs);
    queue.push({
      depth: ax + ay + 0.25,
      draw: () => {
        const p = gridToIso(ax, ay);
        if (slot?.animalId) {
          drawAnimalInPen(
            ctx,
            p.x,
            p.y,
            slot.animalId,
            prog.mature,
            prog.byproductReady,
            timeSec,
            idx * 2.1
          );
        } else {
          drawRoundedTag(ctx, p.x, p.y - 6, '+ Thú', '#fef9c3', '#a16207', '#713f12');
        }
        hitBoxes.push({
          minX: p.x - 36,
          maxX: p.x + 36,
          minY: p.y - 40,
          maxY: p.y + 20,
          sortDepth: ax + ay + 0.25,
          payload: { type: 'animal', index: idx, gx: ax, gy: ay },
        });
      },
    });
  });

  // Đồ trang trí
  (farm.decorations || []).forEach((deco) => {
    queue.push({
      depth: deco.gx + deco.gy + 0.2,
      draw: () => {
        const p = gridToIso(deco.gx, deco.gy);
        if (deco.decoId === 'peach_blossom_tree') {
          drawVectorTree(ctx, p.x, p.y, true, 0.85);
        } else {
          drawRoundedTag(
            ctx,
            p.x,
            p.y - 10,
            deco.decoId === 'lantern_post'
              ? '🏮'
              : deco.decoId === 'windmill'
              ? '🎐'
              : deco.decoId === 'love_bench'
              ? '🪑'
              : '🌹'
          );
        }
        hitBoxes.push({
          minX: p.x - 26,
          maxX: p.x + 26,
          minY: p.y - 44,
          maxY: p.y + 16,
          sortDepth: deco.gx + deco.gy + 0.2,
          payload: { type: 'decoration', uid: deco.uid, decoId: deco.decoId, gx: deco.gx, gy: deco.gy },
        });
      },
    });
  });

  // Nhân vật Chibi Nông Dân (Z-sorted chung với mọi vật thể!)
  queue.push({
    depth: farmerPos.gx + farmerPos.gy + 0.28,
    draw: () => {
      const fp = gridToIso(farmerPos.gx, farmerPos.gy);
      drawChibiFarmer(ctx, fp.x, fp.y, farmerRole, farmerName, isStealthActive, timeSec);
    },
  });

  // Thực thi Painter's Algorithm (từ xa tới gần)
  queue.sort((a, b) => a.depth - b.depth);
  queue.forEach((item) => item.draw());

  // 4. EMOTES BAY TRÊN ĐẦU NHÂN VẬT / Ô VỪA TƯƠNG TÁC
  emotes.forEach((em) => {
    const age = (nowMs - em.createdAt) / 1300;
    if (age >= 1) return;
    const p = gridToIso(em.gx, em.gy);
    ctx.save();
    ctx.globalAlpha = 1 - age;
    ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(em.text, p.x, p.y - 54 - age * 46);
    ctx.restore();
  });

  ctx.restore();
  return hitBoxes;
}
