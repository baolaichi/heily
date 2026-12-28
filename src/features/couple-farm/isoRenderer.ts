import {
  ActiveToolMode,
  CoopBanhChungState,
  CoupleRole,
  FarmState,
  SceneInteractTarget,
  WeatherKind,
  WeddingState,
} from '../../types/game';
import {
  BUILDING_CONFIGS,
  DEFAULT_BUILDING_POSITIONS,
  FARM_ANIMALS,
  FARM_CROPS,
  FARM_STRUCTURES,
  WEDDING_THEMES,
  getAnimalProgress,
  getMapGridSize,
  getPlotProgress,
  getUnlockedBarnCount,
  getUnlockedPlotCount,
} from '../../data/farmData';
import { FARM_PALETTE } from './farmWorldConfig';
import {
  FarmSpriteId,
  SPRITE_CONFIG,
  getAnimalSpriteById,
  getCropSpriteById,
  getHouseSpriteByLevel,
} from './config/spriteConfig';
import { drawSpriteBottomCenter } from './services/spriteManager';

export const ISO_TILE_W = 104;
export const ISO_TILE_H = 52;
export const ISO_COLS = 14;
export const ISO_ROWS = 14;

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
  diamond?: { cx: number; cy: number; w: number; h: number };
  sortDepth: number;
  payload:
    | SceneInteractTarget
    | { type: 'bridge' }
    | { type: 'open_panel'; panel: 'shop' | 'warehouse' | 'raids' | 'wedding' | 'coop_tet' | 'workers' };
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

export interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface TetPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  kind: 'petal' | 'lixi';
}

export interface WeddingCeremonyRenderState {
  active: boolean;
  phase: 'walking' | 'vows' | 'celebrate';
  progress: number;
  altarGx: number;
  altarGy: number;
  groomPos: { gx: number; gy: number };
  bridePos: { gx: number; gy: number };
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
  partnerName: string;
  farmerPos: { gx: number; gy: number };
  footprints: FootprintMark[];
  emotes: FloatingEmote[];
  fireworks: FireworkParticle[];
  petals: TetPetal[];
  hoverCell: { gx: number; gy: number } | null;
  toolMode: ActiveToolMode;
  isVisiting: boolean;
  isStealthActive: boolean;
  isNight: boolean;
  tetMode: boolean;
  isMarried: boolean;
  wedding?: WeddingState;
  weather?: WeatherKind;
  coopBanhChung?: CoopBanhChungState;
  weddingCeremony?: WeddingCeremonyRenderState;
}

export const ISO_PLOT_CELLS: Array<[number, number]> = [
  [6, 3],
  [7, 3],
  [8, 3],
  [6, 4],
  [7, 4],
  [8, 4],
  [9, 3],
  [9, 4],
  [10, 3],
  [10, 4],
  [11, 3],
  [11, 4],
];

export const ISO_BARN_CELLS: Array<[number, number]> = [
  [2, 7],
  [3, 7],
  [2, 8],
  [3, 8],
  [2, 9],
  [3, 9],
];

function getRoadKindAt(gx: number, gy: number): 'stone' | 'dirt' | null {
  if (gx === 5 && gy >= 1 && gy <= 6) return 'stone';
  if (gy === 2 && gx >= 3 && gx <= 6) return 'stone';
  if (gy === 3 && gx >= 4 && gx <= 5) return 'stone';
  if (gy === 6 && gx >= 1 && gx <= 8) return 'dirt';
  if (gx === 5 && gy >= 7 && gy <= 8) return 'dirt';
  if (gx === 8 && gy >= 5 && gy <= 8) return 'dirt';
  return null;
}

function drawContinuousRoadNetwork(ctx: CanvasRenderingContext2D, gridSize: number): void {
  // Lớp 1: Đế nền đường đất (#C99E67) & đường đá (#8FA858) lấp kín khe hở cỏ xanh bên dưới các ô nối nhau
  const tileList: Array<{ gx: number; gy: number; kind: 'stone' | 'dirt'; x: number; y: number }> = [];
  for (let gy = 0; gy < gridSize; gy++) {
    for (let gx = 1; gx < gridSize; gx++) {
      const kind = getRoadKindAt(gx, gy);
      if (!kind) continue;
      const { x, y } = gridToIso(gx, gy);
      tileList.push({ gx, gy, kind, x, y });
    }
  }

  ctx.save();
  tileList.forEach(({ gx, gy, kind, x, y }) => {
    const fillCol = kind === 'dirt' ? '#C99E67' : '#8FA858';
    drawIsoDiamondPath(ctx, x, y, ISO_TILE_W + 8, ISO_TILE_H + 4);
    ctx.fillStyle = fillCol;
    ctx.fill();

    // Lấp cầu nối tại cạnh tiếp giáp với ô đường kề cận
    if (getRoadKindAt(gx + 1, gy)) {
      const pR = gridToIso(gx + 0.5, gy);
      drawIsoDiamondPath(ctx, pR.x, pR.y, ISO_TILE_W * 0.72, ISO_TILE_H * 0.72);
      ctx.fill();
    }
    if (getRoadKindAt(gx, gy + 1)) {
      const pD = gridToIso(gx, gy + 0.5);
      drawIsoDiamondPath(ctx, pD.x, pD.y, ISO_TILE_W * 0.72, ISO_TILE_H * 0.72);
      ctx.fill();
    }
  });
  ctx.restore();

  // Lớp 2: Vẽ sprite duong_dat.png / duong_da.png phóng nhẹ 1.12x theo đúng chiều hướng đường
  tileList.forEach(({ gx, gy, kind, x, y }) => {
    const spId: FarmSpriteId = kind === 'stone' ? 'duong_da' : 'duong_dat';
    const isVerticalBranch = (gx === 5 && gy !== 2 && gy !== 6) || (gx === 8 && gy !== 6);
    if (!drawSpriteBottomCenter(ctx, spId, x, y, 1, false, 0, isVerticalBranch)) {
      drawIsoDiamondPath(ctx, x, y, ISO_TILE_W - 2, ISO_TILE_H - 1);
      ctx.fillStyle = kind === 'dirt' ? '#C99E67' : '#94a3b8';
      ctx.fill();
    }
  });
}

function drawSeededMeadowDetails(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  x: number,
  y: number,
  denseNearTarget: boolean
): void {
  const seed = Math.abs((gx * 73856093) ^ (gy * 19349663));
  const threshold = denseNearTarget ? 45 : 72;
  if (seed % 100 >= threshold) return;

  const ox = ((seed % 37) - 18) * 1.1;
  const oy = (((seed >> 4) % 19) - 9) * 0.9;
  const px = x + ox;
  const py = y + oy;

  ctx.save();
  ctx.strokeStyle = '#579E32';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px - 2.5, py + 1);
  ctx.lineTo(px - 4.5, py - 4);
  ctx.moveTo(px, py + 1.5);
  ctx.lineTo(px + 0.5, py - 5);
  if (seed % 2 === 0) {
    ctx.moveTo(px + 2.5, py + 1);
    ctx.lineTo(px + 4.5, py - 3.5);
  }
  ctx.stroke();

  if (seed % 5 === 0) {
    ctx.fillStyle = seed % 10 === 0 ? '#fef9c3' : '#fbcfe8';
    ctx.beginPath();
    ctx.arc(px + 5, py - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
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

function drawContactShadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 40, 10, 0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWeddingCarpetAndStage(
  ctx: CanvasRenderingContext2D,
  altarGx: number,
  altarGy: number,
  timeSec: number,
  themeId: 'royal_red' | 'sakura_pink' | 'golden_empire' = 'royal_red'
): void {
  const th = WEDDING_THEMES[themeId] || WEDDING_THEMES.royal_red;
  const tl = gridToIso(altarGx - 0.42, altarGy + 0.35);
  const tr = gridToIso(altarGx + 0.42, altarGy + 0.35);
  const br = gridToIso(altarGx + 0.42, altarGy + 3.25);
  const bl = gridToIso(altarGx - 0.42, altarGy + 3.25);

  ctx.save();
  // Thảm lễ đường viền vàng theo đúng phối cảnh Isometric
  ctx.beginPath();
  ctx.moveTo(tl.x, tl.y);
  ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(br.x, br.y);
  ctx.lineTo(bl.x, bl.y);
  ctx.closePath();

  const carpetGrad = ctx.createLinearGradient(tl.x, tl.y, br.x, br.y);
  carpetGrad.addColorStop(0, th.carpetTop);
  carpetGrad.addColorStop(0.5, th.carpetMid);
  carpetGrad.addColorStop(1, th.carpetBot);
  ctx.fillStyle = carpetGrad;
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Cánh hoa hồng rải dọc 2 bên thảm đỏ
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const ry = altarGy + 0.4 + t * 2.55;
    const leftP = gridToIso(altarGx - 0.52, ry);
    const rightP = gridToIso(altarGx + 0.52, ry);
    [leftP, rightP].forEach((pt, side) => {
      ctx.fillStyle = (i + side) % 2 === 0 ? '#f43f5e' : '#fbcfe8';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(pt.x + (side === 0 ? -4 : 4), pt.y - 3, 2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Sân khấu hoa hình thoi phát sáng dưới Cổng Lễ Đường
  const stg = gridToIso(altarGx, altarGy);
  drawIsoDiamondPath(ctx, stg.x, stg.y + 4, ISO_TILE_W * 1.95, ISO_TILE_H * 1.95);
  const stgGrad = ctx.createRadialGradient(stg.x, stg.y, 8, stg.x, stg.y, 95);
  stgGrad.addColorStop(0, '#fff1f2');
  stgGrad.addColorStop(0.7, '#fecdd3');
  stgGrad.addColorStop(1, '#fda4af');
  ctx.fillStyle = stgGrad;
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Vòng hào quang tim lung linh nhẹ quanh sân lễ đường
  const pulse = 0.25 + 0.15 * Math.sin(timeSec * 3.2);
  ctx.strokeStyle = `rgba(251, 113, 133, ${pulse})`;
  ctx.lineWidth = 5;
  drawIsoDiamondPath(ctx, stg.x, stg.y + 4, ISO_TILE_W * 2.15, ISO_TILE_H * 2.15);
  ctx.stroke();
  ctx.restore();
}

function drawWeddingCakeTable(ctx: CanvasRenderingContext2D, x: number, y: number, timeSec: number): void {
  drawContactShadow(ctx, x, y + 4, 22, 9);
  ctx.save();
  // Bàn tròn khăn trắng viền ren hồng
  ctx.fillStyle = '#fff1f2';
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y - 10, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Thân bàn
  ctx.fillStyle = '#ffe4e6';
  ctx.fillRect(x - 14, y - 10, 28, 12);
  // Bánh cưới 3 tầng
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#fda4af';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x - 12, y - 22, 24, 11, 4);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x - 9, y - 31, 18, 9, 3);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x - 6, y - 38, 12, 7, 3);
  ctx.fill();
  ctx.stroke();
  // Trái tim vàng đỉnh bánh
  const bob = Math.sin(timeSec * 4) * 1.5;
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('💍', x, y - 42 + bob);
  ctx.restore();
}

function drawBanhChungPotScene(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec: number,
  coop: CoopBanhChungState | undefined,
  lights: Array<{ x: number; y: number; radius: number }>
): void {
  drawContactShadow(ctx, x, y + 6, 36, 15);
  const cooking = coop?.status === 'cooking';
  const ready = coop?.status === 'ready';

  ctx.save();
  // Thanh củi & bếp gạch đỏ
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 24, y - 4, 48, 12, 6);
  ctx.fill();
  ctx.stroke();

  // Bếp lò hình trụ tròn
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.roundRect(x - 21, y - 24, 42, 22, 8);
  ctx.fill();
  ctx.stroke();

  // Cửa lửa bếp hồng rực
  const glow = cooking || ready ? 0.8 + 0.2 * Math.sin(timeSec * 9) : 0.45;
  ctx.fillStyle = `rgba(249, 115, 22, ${glow})`;
  ctx.beginPath();
  ctx.ellipse(x, y - 8, 10, 7, 0, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();

  if (cooking || ready) {
    lights.push({ x, y: y - 16, radius: 110 });
  }

  // Nồi đồng to bên trên
  ctx.fillStyle = '#94a3b8';
  ctx.strokeStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(x - 19, y - 44, 38, 22, 7);
  ctx.fill();
  ctx.stroke();

  // Nắp nồi & núm đồng vàng
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.ellipse(x, y - 44, 19, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(x, y - 48, 4, 0, Math.PI * 2);
  ctx.fill();

  // Bánh Chưng xanh buộc lạt bên cạnh bếp
  ctx.fillStyle = '#16a34a';
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x + 22, y - 10, 14, 11, 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(x + 29, y - 10);
  ctx.lineTo(x + 29, y + 1);
  ctx.moveTo(x + 22, y - 4);
  ctx.lineTo(x + 36, y - 4);
  ctx.stroke();

  // Hơi nước bốc nghi ngút khi đang nấu / chín
  if (cooking || ready) {
    for (let i = 0; i < 3; i++) {
      const phase = (timeSec * 0.9 + i * 0.33) % 1;
      const sx = x + Math.sin(timeSec * 3 + i * 2) * 8;
      const sy = y - 54 - phase * 28;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.7 * (1 - phase)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 5 + phase * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCoupleSwing(ctx: CanvasRenderingContext2D, x: number, y: number, timeSec: number): void {
  drawContactShadow(ctx, x, y + 6, 30, 12);
  ctx.save();
  // Khung gỗ chữ A đôi + vòm hoa hồng
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 2);
  ctx.lineTo(x - 18, y - 62);
  ctx.lineTo(x + 18, y - 62);
  ctx.lineTo(x + 26, y + 2);
  ctx.stroke();

  // Hoa hồng leo trên thanh xà
  ['#fb7185', '#f43f5e', '#fbcfe8', '#4ade80'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x - 14 + i * 9, y - 63 + (i % 2) * 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Ghế xích đu đung đưa nhẹ
  const swingOffset = Math.sin(timeSec * 2.1) * 4;
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 60);
  ctx.lineTo(x - 12 + swingOffset, y - 22);
  ctx.moveTo(x + 12, y - 60);
  ctx.lineTo(x + 12 + swingOffset, y - 22);
  ctx.stroke();

  ctx.fillStyle = '#fecdd3';
  ctx.strokeStyle = '#be123c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 16 + swingOffset, y - 24, 32, 9, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawConstructionSiteOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec: number,
  label: string,
  pct: number
): void {
  ctx.save();
  // Khung đất công trường & thanh gỗ giàn giáo
  drawIsoDiamondPath(ctx, x, y + 2, 84, 42);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
  ctx.fill();
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4 cột giàn giáo gỗ + thanh giằng ngang
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(x - 32, y + 6);
  ctx.lineTo(x - 32, y - 62);
  ctx.moveTo(x + 32, y + 6);
  ctx.lineTo(x + 32, y - 62);
  ctx.moveTo(x - 34, y - 48);
  ctx.lineTo(x + 34, y - 48);
  ctx.moveTo(x - 32, y - 16);
  ctx.lineTo(x + 32, y - 46);
  ctx.stroke();

  // Cây búa đang gõ nhịp nhàng
  const bob = Math.sin(timeSec * 8) * 5;
  ctx.font = '18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🔨', x + 28, y - 64 + bob);

  // Thanh tiến trình xây dựng
  const barW = 74;
  const barX = x - barW / 2;
  const barY = y - 76;
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.roundRect(barX + 1.5, barY + 1.5, Math.max(4, (barW - 3) * Math.min(1, Math.max(0.05, pct))), 5, 3);
  ctx.fill();

  drawRoundedTag(ctx, x, y - 94, label, '#fef3c7', '#d97706', '#78350f');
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

function drawSpriteOrFallback(
  ctx: CanvasRenderingContext2D,
  id: FarmSpriteId,
  x: number,
  y: number,
  fallbackColor: string,
  extraScale = 1,
  withShadow = true,
  groundLift = 0
): void {
  const ok = drawSpriteBottomCenter(ctx, id, x, y, extraScale, withShadow, groundLift);
  if (!ok) {
    if (withShadow) drawContactShadow(ctx, x, y + groundLift + 4, 26 * extraScale, 11 * extraScale);
    ctx.save();
    ctx.fillStyle = fallbackColor;
    ctx.strokeStyle = FARM_PALETTE.woodDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 24 * extraScale, y - 48 * extraScale, 48 * extraScale, 48 * extraScale, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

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
    partnerName,
    farmerPos,
    footprints,
    emotes,
    fireworks,
    petals,
    hoverCell,
    toolMode,
    isVisiting,
    isStealthActive,
    isNight,
    tetMode,
    isMarried,
    wedding,
    weather = 'sunny',
    coopBanhChung,
    weddingCeremony,
  } = params;

  const hitBoxes: HitTargetBox[] = [];
  const lightSources: Array<{ x: number; y: number; radius: number }> = [];
  const gridSize = getMapGridSize(farm.landTier || 0);

  // 1. NỀN ĐỒNG CỎ LIỀN MẠCH (Không viền cắt lơ lửng, không bàn cờ!)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (tetMode && isNight) {
    bgGrad.addColorStop(0, '#1e1022');
    bgGrad.addColorStop(1, '#2b121c');
  } else if (tetMode) {
    bgGrad.addColorStop(0, '#72bd42');
    bgGrad.addColorStop(1, '#68b439');
  } else if (isNight) {
    bgGrad.addColorStop(0, '#142419');
    bgGrad.addColorStop(1, '#0d1a12');
  } else if (isStealthActive) {
    bgGrad.addColorStop(0, '#2c163d');
    bgGrad.addColorStop(1, '#1e102b');
  } else if (isVisiting) {
    bgGrad.addColorStop(0, '#72bc42');
    bgGrad.addColorStop(1, '#66ae38');
  } else {
    bgGrad.addColorStop(0, '#73be43');
    bgGrad.addColorStop(1, '#6ab43b');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  // Vẽ sông & bờ cát liền mạch vượt khỏi mép màn hình (cỏ đồng quê hoà tan tự nhiên 100%)
  for (let ogy = -5; ogy < gridSize + 5; ogy++) {
    for (let ogx = -4; ogx < gridSize + 5; ogx++) {
      const inMain = ogx >= 0 && ogx < gridSize && ogy >= 0 && ogy < gridSize;
      if (inMain) continue;
      if (ogx === 0 || ogx === 1) {
        const { x, y } = gridToIso(ogx, ogy);
        drawIsoDiamondPath(ctx, x, y, ISO_TILE_W + 2, ISO_TILE_H + 1);
        ctx.fillStyle = ogx === 0 ? FARM_PALETTE.riverWater : FARM_PALETTE.sandShore;
        ctx.fill();
      } else {
        const { x, y } = gridToIso(ogx, ogy);
        drawIsoDiamondPath(ctx, x, y, ISO_TILE_W + 1, ISO_TILE_H + 0.5);
        ctx.fillStyle = (ogx + ogy) % 2 === 0 ? '#74C348' : '#6EBC43';
        ctx.fill();
        drawSeededMeadowDetails(ctx, ogx, ogy, x, y, false);
      }
    }
  }

  const bPosPre = { ...DEFAULT_BUILDING_POSITIONS, ...(farm.buildingPositions || {}) };
  const hPosPre = bPosPre.house || { gx: 3, gy: 3 };
  const placedPre = Array.isArray(farm.placedStructures) ? farm.placedStructures : [];

  // 2. ĐỊA HÌNH ĐỒNG CỎ TỰ NHIÊN (#74C348 / #6EBC43 DỊU MẮT) + SÔNG + ĐƯỜNG LÀNG LIỀN MẠCH
  const isPlacing =
    !isVisiting &&
    (toolMode.kind === 'move_building' ||
      toolMode.kind === 'move_plot' ||
      toolMode.kind === 'place_structure' ||
      toolMode.kind === 'move_structure' ||
      toolMode.kind === 'place_deco');
  const showEditGrid = isPlacing || (!isVisiting && toolMode.kind === 'plant');

  for (let gy = 0; gy < gridSize; gy++) {
    for (let gx = 0; gx < gridSize; gx++) {
      const { x, y } = gridToIso(gx, gy);
      const isRiver = gx === 0;
      const isShore = gx === 1;

      if (isRiver || isShore) {
        drawIsoDiamondPath(ctx, x, y, ISO_TILE_W + 1.5, ISO_TILE_H + 1);
        if (isRiver) {
          ctx.fillStyle = FARM_PALETTE.riverWater;
          ctx.fill();
          ctx.strokeStyle = FARM_PALETTE.riverRipple;
          ctx.lineWidth = 1.6;
          const wy = y + Math.sin(timeSec * 2 + gy) * 6;
          ctx.beginPath();
          ctx.moveTo(x - 14, wy);
          ctx.lineTo(x + 12, wy + 5);
          ctx.stroke();
        } else {
          ctx.fillStyle = FARM_PALETTE.sandShore;
          ctx.fill();
        }
      } else {
        drawIsoDiamondPath(ctx, x, y, ISO_TILE_W + 0.8, ISO_TILE_H + 0.4);
        ctx.fillStyle = (gx + gy) % 2 === 0 ? '#74C348' : '#6EBC43';
        ctx.fill();

        if (!getRoadKindAt(gx, gy)) {
          const nearRoad =
            Boolean(getRoadKindAt(gx - 1, gy)) ||
            Boolean(getRoadKindAt(gx + 1, gy)) ||
            Boolean(getRoadKindAt(gx, gy - 1)) ||
            Boolean(getRoadKindAt(gx, gy + 1));
          const nearHouse = Math.hypot(gx - hPosPre.gx, gy - hPosPre.gy) <= 2.3;
          const nearStruct = placedPre.some((s) => Math.hypot(gx - s.gx, gy - s.gy) <= 2.2);
          drawSeededMeadowDetails(ctx, gx, gy, x, y, nearRoad || nearHouse || nearStruct);
        }
      }

      if (showEditGrid && !isRiver) {
        drawIsoDiamondPath(ctx, x, y, ISO_TILE_W - 2, ISO_TILE_H - 1);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  // Vẽ toàn bộ mạng lưới đường đất & đường đá liền mạch (nền #C99E67 / #8FA858 + sprite scale 1.12)
  drawContinuousRoadNetwork(ctx, gridSize);

  const unlockedPlotsPre = getUnlockedPlotCount(
    farm.buildings?.house,
    farm.level ?? 0,
    farm.landTier ?? 0,
    farm.extraPlotsBought ?? 0
  );

  if (
    hoverCell &&
    isPlacing &&
    hoverCell.gx >= 1 &&
    hoverCell.gx < gridSize &&
    hoverCell.gy >= 0 &&
    hoverCell.gy < gridSize
  ) {
    const hp = gridToIso(hoverCell.gx, hoverCell.gy);
    const hitsHouse =
      Math.abs(hoverCell.gx - hPosPre.gx) <= 0.6 && Math.abs(hoverCell.gy - hPosPre.gy) <= 0.6;
    const hitsStruct = (farm.placedStructures || []).some(
      (s) => Math.round(s.gx) === hoverCell.gx && Math.round(s.gy) === hoverCell.gy
    );
    const occupiedPlotIdx =
      toolMode.kind === 'move_plot'
        ? ISO_PLOT_CELLS.findIndex(([defGx, defGy], idx) => {
            if (idx >= unlockedPlotsPre || idx === toolMode.plotIndex) return false;
            const pl = farm.plots?.[idx];
            const px = Math.round(pl?.gx !== undefined ? pl.gx : defGx);
            const py = Math.round(pl?.gy !== undefined ? pl.gy : defGy);
            return px === hoverCell.gx && py === hoverCell.gy;
          })
        : -1;
    const blocked = hitsHouse || hitsStruct || occupiedPlotIdx >= 0;

    drawIsoDiamondPath(ctx, hp.x, hp.y, ISO_TILE_W - 6, ISO_TILE_H - 3);
    if (blocked) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.42)';
      ctx.strokeStyle = '#dc2626';
    } else {
      ctx.fillStyle = 'rgba(34, 197, 94, 0.42)';
      ctx.strokeStyle = '#16a34a';
    }
    ctx.fill();
    ctx.lineWidth = 2.8;
    ctx.stroke();

    if (toolMode.kind === 'move_plot') {
      if (!blocked) {
        ctx.save();
        ctx.globalAlpha = 0.65;
        drawSpriteBottomCenter(ctx, 'dat', hp.x, hp.y, 1, false);
        ctx.restore();
      }
      const lbl = blocked
        ? '🚫 Kín chỗ'
        : `📍 Đặt ô vào (${hoverCell.gx},${hoverCell.gy})`;
      drawRoundedTag(
        ctx,
        hp.x,
        hp.y - 34,
        lbl,
        blocked ? '#fee2e2' : '#dcfce7',
        blocked ? '#dc2626' : '#16a34a',
        '#0f172a'
      );
    }
  }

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

  // LỄ ĐƯỜNG THÀNH THÂN (Vẽ thảm đỏ & sân hoa ngay trên nền đất khi Đã kết hôn hoặc đang diễn Lễ Cưới)
  const placed = Array.isArray(farm.placedStructures) ? farm.placedStructures : [];
  const gateStruct = placed.find((st) => st.structureId === 'love_gate');
  const ceremonyActive = Boolean(weddingCeremony?.active);
  const showWeddingVenue = isMarried || ceremonyActive;
  const altarGx = weddingCeremony?.active ? weddingCeremony.altarGx : gateStruct ? gateStruct.gx : 10;
  const altarGy = weddingCeremony?.active ? weddingCeremony.altarGy : gateStruct ? gateStruct.gy : 5;

  if (showWeddingVenue) {
    drawWeddingCarpetAndStage(ctx, altarGx, altarGy, timeSec, wedding?.theme || 'royal_red');
  }

  // 3. HÀNG ĐỢI PAINTER'S ALGORITHM (Z-SORTING THEO gx + gy)
  const queue: Array<{ depth: number; draw: () => void }> = [];

  // Cây cầu gỗ bắc qua nhà đối phương (luôn có sẵn bên bờ sông!)
  queue.push({
    depth: 0.8 + 6 + 0.35,
    draw: () => {
      const p = gridToIso(0.8, 6);
      drawSpriteOrFallback(ctx, 'cau', p.x, p.y, FARM_PALETTE.woodWarm, 1, false);
      drawRoundedTag(ctx, p.x, p.y - 52, '🌉 Qua cầu', '#fef3c7', '#92400e', '#78350f');
      hitBoxes.push({
        minX: p.x - 62,
        maxX: p.x + 62,
        minY: p.y - 58,
        maxY: p.y + 24,
        sortDepth: 7.2,
        payload: { type: 'bridge' },
      });
    },
  });

  // Helper vẽ Sân Đá & Tường Rào Bảo Vệ / Thành Trì theo cấp Nhà (Lv.1 -> Lv.7)
  const drawHouseBackCompound = (px: number, py: number, lv: number) => {
    if (lv >= 2) {
      // Sân lát đá / cẩm thạch dưới chân nhà
      ctx.save();
      drawIsoDiamondPath(ctx, px, py + 4, lv >= 6 ? 186 : lv >= 4 ? 168 : 148, lv >= 6 ? 93 : lv >= 4 ? 84 : 74);
      ctx.fillStyle =
        lv >= 7
          ? 'rgba(253, 230, 138, 0.52)'
          : lv >= 5
          ? 'rgba(226, 232, 240, 0.65)'
          : 'rgba(214, 211, 209, 0.58)';
      ctx.fill();
      ctx.strokeStyle = lv >= 7 ? '#eab308' : lv >= 4 ? '#64748b' : '#9ca3af';
      ctx.lineWidth = lv >= 5 ? 2 : 1.3;
      ctx.stroke();
      ctx.restore();
    }
    if (lv >= 7) {
      // Hào quang Hoàng Kim dưới nền Cung Điện Lv.7
      ctx.save();
      const pulse = 0.72 + Math.sin(timeSec * 2.8) * 0.28;
      const gAura = ctx.createRadialGradient(px, py - 24, 16, px, py - 24, 118);
      gAura.addColorStop(0, `rgba(250, 204, 21, ${0.38 * pulse})`);
      gAura.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = gAura;
      ctx.beginPath();
      ctx.ellipse(px, py - 20, 116, 62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (lv >= 3) {
      // 2 Cạnh Tường / Hàng Rào phía SAU (Top-Left -> Top, Top -> Top-Right)
      const hw = lv >= 6 ? 92 : lv >= 4 ? 84 : 74;
      const hh = hw / 2;
      const wallH = lv >= 7 ? 24 : lv >= 6 ? 21 : lv >= 5 ? 18 : lv >= 4 ? 14 : 11;
      const topX = px;
      const topY = py - hh + 4;
      const leftX = px - hw;
      const leftY = py + 4;
      const rightX = px + hw;
      const rightY = py + 4;

      const drawWallFace = (x1: number, y1: number, x2: number, y2: number) => {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x2, y2 - wallH);
        ctx.lineTo(x1, y1 - wallH);
        ctx.closePath();
        ctx.fillStyle =
          lv >= 7
            ? '#fef08a'
            : lv >= 5
            ? '#cbd5e1'
            : lv >= 4
            ? '#94a3b8'
            : '#b45309';
        ctx.fill();
        ctx.strokeStyle = lv >= 7 ? '#b45309' : lv >= 4 ? '#334155' : '#78350f';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // Mái gạch / vàng trên đầu tường
        ctx.strokeStyle = lv >= 7 ? '#eab308' : lv >= 5 ? '#b91c1c' : lv >= 4 ? '#cbd5e1' : '#f59e0b';
        ctx.lineWidth = lv >= 5 ? 2.6 : 1.8;
        ctx.beginPath();
        ctx.moveTo(x1, y1 - wallH);
        ctx.lineTo(x2, y2 - wallH);
        ctx.stroke();
        ctx.restore();
      };
      drawWallFace(leftX, leftY, topX, topY);
      drawWallFace(topX, topY, rightX, rightY);

      // Tháp canh phía sau ở Lv.6-7
      if (lv >= 6) {
        const drawBackTower = (tx: number, ty: number) => {
          ctx.save();
          ctx.fillStyle = lv >= 7 ? '#fde047' : '#cbd5e1';
          ctx.strokeStyle = lv >= 7 ? '#b45309' : '#334155';
          ctx.lineWidth = 1.6;
          ctx.fillRect(tx - 8, ty - 42, 16, 42);
          ctx.strokeRect(tx - 8, ty - 42, 16, 42);
          ctx.fillStyle = lv >= 7 ? '#f59e0b' : '#b91c1c';
          ctx.beginPath();
          ctx.moveTo(tx - 11, ty - 42);
          ctx.lineTo(tx, ty - 58);
          ctx.lineTo(tx + 11, ty - 42);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        };
        drawBackTower(topX, topY);
      }
    }
  };

  const drawHouseFrontCompound = (px: number, py: number, lv: number) => {
    if (lv < 3) return;
    const hw = lv >= 6 ? 92 : lv >= 4 ? 84 : 74;
    const hh = hw / 2;
    const wallH = lv >= 7 ? 22 : lv >= 6 ? 19 : lv >= 5 ? 16 : lv >= 4 ? 13 : 10;
    const leftX = px - hw;
    const leftY = py + 4;
    const rightX = px + hw;
    const rightY = py + 4;
    const botX = px;
    const botY = py + hh + 4;

    const drawFrontSeg = (x1: number, y1: number, x2: number, y2: number, openGapAtEnd: boolean) => {
      const gx2 = openGapAtEnd ? x1 + (x2 - x1) * 0.72 : x2;
      const gy2 = openGapAtEnd ? y1 + (y2 - y1) * 0.72 : y2;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(gx2, gy2);
      ctx.lineTo(gx2, gy2 - wallH);
      ctx.lineTo(x1, y1 - wallH);
      ctx.closePath();
      ctx.fillStyle =
        lv >= 7 ? '#fde68a' : lv >= 5 ? '#94a3b8' : lv >= 4 ? '#64748b' : '#92400e';
      ctx.fill();
      ctx.strokeStyle = lv >= 7 ? '#92400e' : lv >= 4 ? '#1e293b' : '#451a03';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Răng cưa / viền thành
      if (lv >= 5) {
        for (let k = 0; k < 3; k++) {
          const t = (k + 0.3) / 3.2;
          const mx = x1 + (gx2 - x1) * t;
          const my = y1 + (gy2 - y1) * t;
          ctx.fillStyle = lv >= 7 ? '#eab308' : '#e2e8f0';
          ctx.fillRect(mx - 3, my - wallH - 4, 6, 4);
        }
      }
      ctx.restore();
    };
    // Để chừa khoảng cổng chính phía trước dưới
    drawFrontSeg(leftX, leftY, botX, botY, true);
    drawFrontSeg(rightX, rightY, botX, botY, true);

    // Hai trụ cổng bảo vệ + đèn lồng / tháp canh mặt tiền
    const drawGatePillar = (tx: number, ty: number) => {
      ctx.save();
      const tall = lv >= 5 ? 36 : 22;
      ctx.fillStyle = lv >= 7 ? '#fde047' : lv >= 4 ? '#cbd5e1' : '#92400e';
      ctx.strokeStyle = lv >= 7 ? '#92400e' : lv >= 4 ? '#1e293b' : '#451a03';
      ctx.lineWidth = 1.6;
      ctx.fillRect(tx - 6, ty - tall, 12, tall);
      ctx.strokeRect(tx - 6, ty - tall, 12, tall);
      if (lv >= 5) {
        // Chóp tháp canh nhọn
        ctx.fillStyle = lv >= 7 ? '#f59e0b' : '#dc2626';
        ctx.beginPath();
        ctx.moveTo(tx - 9, ty - tall);
        ctx.lineTo(tx, ty - tall - 14);
        ctx.lineTo(tx + 9, ty - tall);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Đèn trụ cổng
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(tx, ty - tall - 3, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const pLeftX = leftX + (botX - leftX) * 0.72;
    const pLeftY = leftY + (botY - leftY) * 0.72;
    const pRightX = rightX + (botX - rightX) * 0.72;
    const pRightY = rightY + (botY - rightY) * 0.72;
    drawGatePillar(pLeftX, pLeftY);
    drawGatePillar(pRightX, pRightY);
    if (lv >= 5) {
      drawGatePillar(leftX, leftY);
      drawGatePillar(rightX, rightY);
    }
    if (lv >= 6) {
      // Cổng vòm & thảm đỏ hoàng gia
      ctx.save();
      ctx.strokeStyle = lv >= 7 ? '#eab308' : '#b91c1c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pLeftX, pLeftY - 34);
      ctx.quadraticCurveTo(botX, botY - 56, pRightX, pRightY - 34);
      ctx.stroke();
      ctx.restore();
    }
    lightSources.push({ x: botX, y: botY - 26, radius: 75 });
  };

  // NHÀ CHÍNH (Luôn có từ Level 0, nâng cấp Lv.1 -> Lv.7, có Tường rào & Tháp canh bảo vệ!)
  const b = farm.buildings || { house: 1, garden: 1, barn: 1, slaughterhouse: 1 };
  const bPos = { ...DEFAULT_BUILDING_POSITIONS, ...(farm.buildingPositions || {}) };
  const hgx = bPos.house?.gx ?? 3;
  const hgy = bPos.house?.gy ?? 3;
  const hLv = Math.min(7, Math.max(1, Number(b.house || 1)));
  const upg = farm.upgradingBuilding;
  const houseUpgrading = Boolean(upg && upg.buildingId === 'house' && upg.readyAt > nowMs);

  queue.push({
    depth: hgx + hgy + 0.45,
    draw: () => {
      const p = gridToIso(hgx, hgy);
      const hSprite = getHouseSpriteByLevel(hLv);
      const hScale = hLv >= 7 ? 1.24 : hLv === 6 ? 1.18 : hLv === 5 ? 1.12 : hLv === 4 ? 1.06 : 1;
      if (houseUpgrading && upg) {
        drawHouseBackCompound(p.x, p.y, hLv);
        ctx.save();
        ctx.globalAlpha = 0.55;
        drawSpriteOrFallback(ctx, hSprite, p.x, p.y, FARM_PALETTE.wallRed, hScale, true);
        ctx.restore();
        drawHouseFrontCompound(p.x, p.y, hLv);
        const rem = Math.max(1, Math.ceil((upg.readyAt - nowMs) / 1000));
        const pct = Math.max(0.05, (nowMs - upg.startedAt) / Math.max(1, upg.readyAt - upg.startedAt));
        drawConstructionSiteOverlay(ctx, p.x, p.y, timeSec, `🚧 Nâng Lv.${upg.targetLevel}: ${rem}s`, pct);
        hitBoxes.push({
          minX: p.x - 66,
          maxX: p.x + 66,
          minY: p.y - 124,
          maxY: p.y + 24,
          sortDepth: hgx + hgy + 0.45,
          payload: {
            type: 'construction',
            targetKind: 'building',
            buildingId: 'house',
            name: `${BUILDING_CONFIGS.house.name} (Lv.${upg.targetLevel})`,
            startedAt: upg.startedAt,
            readyAt: upg.readyAt,
            gx: hgx,
            gy: hgy,
          },
        });
        return;
      }

      drawHouseBackCompound(p.x, p.y, hLv);
      drawSpriteOrFallback(ctx, hSprite, p.x, p.y, FARM_PALETTE.wallRed, hScale, true);
      drawHouseFrontCompound(p.x, p.y, hLv);
      lightSources.push({
        x: p.x,
        y: p.y + (SPRITE_CONFIG[hSprite].lightOffsetY ?? -50),
        radius: 105 + hLv * 10,
      });
      const houseTag =
        hLv >= 7
          ? `👑 Cung Điện Lv.${hLv}`
          : hLv >= 5
          ? `🏰 Pháo Đài Lv.${hLv}`
          : hLv >= 3
          ? `🛡️ Nhà Rào Lv.${hLv}`
          : isMarried
          ? `💍 Nhà Lv.${hLv}`
          : `🏡 Nhà Lv.${hLv}`;
      drawRoundedTag(
        ctx,
        p.x,
        p.y - 120 - (hScale - 1) * 90,
        houseTag,
        hLv >= 7 ? '#fef08a' : hLv >= 5 ? '#e0e7ff' : '#fffbeb',
        hLv >= 7 ? '#ca8a04' : hLv >= 5 ? '#4338ca' : '#b45309',
        '#451a03'
      );
      hitBoxes.push({
        minX: p.x - 70,
        maxX: p.x + 70,
        minY: p.y - 130,
        maxY: p.y + 26,
        sortDepth: hgx + hgy + 0.45,
        payload: { type: 'building', id: 'house', gx: hgx, gy: hgy },
      });
    },
  });

  // CÁC CÔNG TRÌNH NGƯỜI CHƠI TỰ XÂY & SẮP XẾP (Có trạng thái đang thi công giàn giáo!)
  const hasBarnBuilt = placed.some((st) => st.structureId === 'barn' && (!st.buildReadyAt || st.buildReadyAt <= nowMs));
  const sq = Array.isArray(farm.slaughterQueue) ? farm.slaughterQueue : [];
  const readyCookCount = sq.filter((q) => q.readyAt <= nowMs).length;

  placed.forEach((st) => {
    const cfg = FARM_STRUCTURES[st.structureId as keyof typeof FARM_STRUCTURES];
    if (!cfg) return;
    const spId = cfg.spriteId as FarmSpriteId;
    const spec = SPRITE_CONFIG[spId];

    queue.push({
      depth: st.gx + st.gy + 0.35,
      draw: () => {
        const p = gridToIso(st.gx, st.gy);
        const structBuilding = Boolean(st.buildReadyAt && st.buildReadyAt > nowMs);
        const bldUpgrading = Boolean(
          (st.structureId === 'barn' || st.structureId === 'slaughterhouse') &&
            upg &&
            upg.buildingId === st.structureId &&
            upg.readyAt > nowMs
        );

        if (structBuilding && st.buildReadyAt) {
          const startedAt = st.buildStartedAt || st.buildReadyAt - (cfg.buildTimeSec || 30) * 1000;
          const rem = Math.max(1, Math.ceil((st.buildReadyAt - nowMs) / 1000));
          const pct = Math.max(0.05, (nowMs - startedAt) / Math.max(1, st.buildReadyAt - startedAt));
          ctx.save();
          ctx.globalAlpha = 0.45;
          drawSpriteOrFallback(ctx, spId, p.x, p.y, FARM_PALETTE.woodWarm, 0.92, true);
          ctx.restore();
          drawConstructionSiteOverlay(ctx, p.x, p.y, timeSec, `🚧 Đang xây: ${rem}s`, pct);
          hitBoxes.push({
            minX: p.x - 52,
            maxX: p.x + 52,
            minY: p.y - 102,
            maxY: p.y + 20,
            sortDepth: st.gx + st.gy + 0.35,
            payload: {
              type: 'construction',
              targetKind: 'structure',
              uid: st.uid,
              name: cfg.name,
              startedAt,
              readyAt: st.buildReadyAt,
              gx: st.gx,
              gy: st.gy,
            },
          });
          return;
        }

        if (bldUpgrading && upg) {
          const rem = Math.max(1, Math.ceil((upg.readyAt - nowMs) / 1000));
          const pct = Math.max(0.05, (nowMs - upg.startedAt) / Math.max(1, upg.readyAt - upg.startedAt));
          ctx.save();
          ctx.globalAlpha = 0.55;
          drawSpriteOrFallback(ctx, spId, p.x, p.y, FARM_PALETTE.wallRed, 1, true);
          ctx.restore();
          drawConstructionSiteOverlay(ctx, p.x, p.y, timeSec, `🚧 Nâng Lv.${upg.targetLevel}: ${rem}s`, pct);
          hitBoxes.push({
            minX: p.x - 56,
            maxX: p.x + 56,
            minY: p.y - 108,
            maxY: p.y + 20,
            sortDepth: st.gx + st.gy + 0.35,
            payload: {
              type: 'construction',
              targetKind: 'building',
              buildingId: st.structureId as 'barn' | 'slaughterhouse',
              name: `${cfg.name} (Lv.${upg.targetLevel})`,
              startedAt: upg.startedAt,
              readyAt: upg.readyAt,
              gx: st.gx,
              gy: st.gy,
            },
          });
          return;
        }
        if (st.structureId === 'banh_chung_pot') {
          drawBanhChungPotScene(ctx, p.x, p.y, timeSec, coopBanhChung, lightSources);
          const lbl =
            coopBanhChung?.status === 'ready'
              ? '✨ Bánh Chín Rồi!'
              : coopBanhChung?.status === 'cooking'
              ? '🔥 Đang Luộc Chung!'
              : '🍲 Nồi Bánh Chưng';
          drawRoundedTag(
            ctx,
            p.x,
            p.y - 84,
            lbl,
            coopBanhChung?.status === 'ready' ? '#fef08a' : '#fff7ed',
            '#c2410c',
            '#7c2d12'
          );
          hitBoxes.push({
            minX: p.x - 48,
            maxX: p.x + 48,
            minY: p.y - 90,
            maxY: p.y + 20,
            sortDepth: st.gx + st.gy + 0.35,
            payload: { type: 'structure', uid: st.uid, structureId: st.structureId, gx: st.gx, gy: st.gy },
          });
          return;
        }
        if (st.structureId === 'couple_swing') {
          drawCoupleSwing(ctx, p.x, p.y, timeSec);
          drawRoundedTag(ctx, p.x, p.y - 82, '💕 Xích Đu Đôi', '#ffe4e6', '#be123c', '#881337');
          hitBoxes.push({
            minX: p.x - 40,
            maxX: p.x + 40,
            minY: p.y - 86,
            maxY: p.y + 18,
            sortDepth: st.gx + st.gy + 0.35,
            payload: { type: 'structure', uid: st.uid, structureId: st.structureId, gx: st.gx, gy: st.gy },
          });
          return;
        }

        const renderSpId: FarmSpriteId = st.structureId === 'love_gate' ? 'le_duong' : spId;
        drawSpriteOrFallback(
          ctx,
          renderSpId,
          p.x,
          p.y,
          FARM_PALETTE.wallRed,
          st.structureId === 'love_gate' && showWeddingVenue ? 1.12 : 1,
          true
        );
        if (spec?.emitsLight) {
          lightSources.push({
            x: p.x + spec.offsetX,
            y: p.y + (spec.lightOffsetY ?? -52),
            radius: spId === 'giai_tri' || renderSpId === 'le_duong' ? 130 : 92,
          });
        }
        if (st.structureId === 'barn') {
          drawRoundedTag(ctx, p.x, p.y - 126, `🐄 Chuồng Lv.${b.barn || 1}`, '#fee2e2', '#991b1b', '#7f1d1d');
        } else if (st.structureId === 'slaughterhouse') {
          drawRoundedTag(
            ctx,
            p.x,
            p.y - 116,
            `🔪 Lò Mổ Lv.${b.slaughterhouse || 1}${readyCookCount > 0 ? ` (${readyCookCount}!)` : ''}`,
            '#ffedd5',
            '#9a3412',
            '#7c2d12'
          );
        } else if (st.structureId === 'shop_stall') {
          drawRoundedTag(ctx, p.x, p.y - 78, '🏪 Sạp Chợ');
        } else if (st.structureId === 'bakery') {
          drawRoundedTag(ctx, p.x, p.y - 106, '🥐 Tiệm Bánh', '#fef3c7', '#b45309', '#78350f');
        } else if (st.structureId === 'firework_workshop') {
          drawRoundedTag(ctx, p.x, p.y - 106, '🧨 Xưởng Pháo Tết', '#fee2e2', '#dc2626', '#7f1d1d');
        } else if (st.structureId === 'feed_mill') {
          drawRoundedTag(ctx, p.x, p.y - 106, '🏭 Xưởng Cám', '#ecfccb', '#3f6212', '#365314');
        } else if (st.structureId === 'truck_depot') {
          drawRoundedTag(ctx, p.x, p.y - 106, '🚚 Trạm Xe Tải', '#dbeafe', '#1d4ed8', '#1e3a8a');
        } else if (st.structureId === 'mgmt_office') {
          drawRoundedTag(ctx, p.x, p.y - 116, '🏛️ Văn Phòng Q.Lý', '#e0e7ff', '#3730a3', '#1e1b4b');
        } else if (st.structureId === 'love_gate') {
          drawRoundedTag(
            ctx,
            p.x,
            p.y - (showWeddingVenue ? 114 : 98),
            showWeddingVenue ? '💒 Lễ Đường Thành Thân' : '💘 Cổng Tình Yêu',
            '#ffe4e6',
            '#be123c',
            '#881337'
          );
        }

        const isMainBld = st.structureId === 'barn' || st.structureId === 'slaughterhouse';
        hitBoxes.push({
          minX: p.x - 56,
          maxX: p.x + 56,
          minY: p.y - 108,
          maxY: p.y + 20,
          sortDepth: st.gx + st.gy + 0.35,
          payload: isMainBld
            ? { type: 'building', id: st.structureId as 'barn' | 'slaughterhouse', gx: st.gx, gy: st.gy }
            : { type: 'structure', uid: st.uid, structureId: st.structureId, gx: st.gx, gy: st.gy },
        });
      },
    });
  });

  // Nếu 2 người đang nấu Nồi Bánh Chưng chung mà chưa đặt nồi riêng trên sân -> hiện luôn nồi Co-op bên cạnh lối đi!
  const hasPlacedPot = placed.some((st) => st.structureId === 'banh_chung_pot');
  if (!hasPlacedPot && (coopBanhChung?.status === 'cooking' || coopBanhChung?.status === 'ready')) {
    const potGx = 4.4;
    const potGy = 6.2;
    queue.push({
      depth: potGx + potGy + 0.34,
      draw: () => {
        const p = gridToIso(potGx, potGy);
        drawBanhChungPotScene(ctx, p.x, p.y, timeSec, coopBanhChung, lightSources);
        drawRoundedTag(
          ctx,
          p.x,
          p.y - 84,
          coopBanhChung?.status === 'ready' ? '✨ Bánh Chưng Chín!' : '🔥 Đang Luộc Chung!',
          coopBanhChung?.status === 'ready' ? '#fef08a' : '#fff7ed',
          '#c2410c',
          '#7c2d12'
        );
        hitBoxes.push({
          minX: p.x - 46,
          maxX: p.x + 46,
          minY: p.y - 88,
          maxY: p.y + 20,
          sortDepth: potGx + potGy + 0.34,
          payload: { type: 'open_panel', panel: 'coop_tet' },
        });
      },
    });
  }

  // PHỤ KIỆN LỄ ĐƯỜNG HOÀNH TRÁNG (Bàn bánh cưới 3 tầng, xe hoa & trụ đèn chầu hai bên thảm đỏ)
  if (showWeddingVenue) {
    if (!gateStruct) {
      queue.push({
        depth: altarGx + altarGy + 0.35,
        draw: () => {
          const p = gridToIso(altarGx, altarGy);
          drawSpriteOrFallback(ctx, 'le_duong', p.x, p.y, '#be123c', 1.12, true);
          lightSources.push({ x: p.x, y: p.y - 68, radius: 145 });
          const ringLv = Math.max(1, Number(wedding?.ringLevel || 1));
          drawRoundedTag(
            ctx,
            p.x,
            p.y - 126,
            isMarried ? `💒 Lễ Đường • 💍 Lv.${ringLv}` : '💒 Lễ Đường Thành Thân',
            '#ffe4e6',
            '#be123c',
            '#881337'
          );
          hitBoxes.push({
            minX: p.x - 66,
            maxX: p.x + 66,
            minY: p.y - 126,
            maxY: p.y + 24,
            sortDepth: altarGx + altarGy + 0.35,
            payload: { type: 'open_panel', panel: 'wedding' },
          });
        },
      });
    }

    // Dàn khách mời thú cưng đứng hai bên thảm đỏ chúc mừng khi diễn Nghi Thức!
    if (ceremonyActive) {
      const guests: Array<{ gx: number; gy: number; sp: FarmSpriteId; cheers: string }> = [
        { gx: altarGx - 0.85, gy: altarGy + 1.05, sp: 'cuu', cheers: '💖' },
        { gx: altarGx + 0.85, gy: altarGy + 1.05, sp: 'ngong_vang', cheers: '🥂' },
        { gx: altarGx - 0.88, gy: altarGy + 2.35, sp: 'cho', cheers: '👏' },
        { gx: altarGx + 0.88, gy: altarGy + 2.35, sp: 'ga', cheers: '🎊' },
      ];
      guests.forEach((g, gIdx) => {
        queue.push({
          depth: g.gx + g.gy + 0.29,
          draw: () => {
            const gp = gridToIso(g.gx, g.gy);
            const jump = Math.abs(Math.sin(timeSec * 5.2 + gIdx)) * 6;
            drawSpriteOrFallback(ctx, g.sp, gp.x, gp.y - jump, '#fbbf24', 0.78, true, jump);
            ctx.save();
            ctx.font = '13px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(g.cheers, gp.x, gp.y - 40 - jump);
            ctx.restore();
          },
        });
      });
    }

    // Bàn bánh cưới 3 tầng bên sân lễ đường (dùng sprite banh_cuoi.png sắc nét!)
    const cakeGx = altarGx - 1.15;
    const cakeGy = altarGy + 0.55;
    queue.push({
      depth: cakeGx + cakeGy + 0.33,
      draw: () => {
        const cp = gridToIso(cakeGx, cakeGy);
        if (!drawSpriteBottomCenter(ctx, 'banh_cuoi', cp.x, cp.y, 1, true)) {
          drawWeddingCakeTable(ctx, cp.x, cp.y, timeSec);
        }
      },
    });

    // Hai cụm cây đào Tết, xe hoa & đèn cưới hai bên lối thảm đỏ
    const sideProps: Array<{ gx: number; gy: number; sp: FarmSpriteId; sc: number }> = [
      { gx: altarGx - 1.25, gy: altarGy + 1.85, sp: 'tinh_iu', sc: 0.9 },
      { gx: altarGx + 1.25, gy: altarGy + 1.85, sp: 'hoa_dao', sc: 0.92 },
      { gx: altarGx - 1.15, gy: altarGy + 2.95, sp: 'den_duong', sc: 0.95 },
      { gx: altarGx + 1.15, gy: altarGy + 2.95, sp: 'den_duong', sc: 0.95 },
    ];
    sideProps.forEach((spItem) => {
      queue.push({
        depth: spItem.gx + spItem.gy + 0.3,
        draw: () => {
          const p = gridToIso(spItem.gx, spItem.gy);
          drawSpriteOrFallback(ctx, spItem.sp, p.x, p.y, '#fb7185', spItem.sc, true);
          if (spItem.sp === 'den_duong') {
            lightSources.push({ x: p.x, y: p.y - 54, radius: 95 });
          }
        },
      });
    });
  }

  // Phòng thủ (Chó giữ nhà & Bẫy bùn/Chuông chỉ hiện khi người chơi đã trang bị)
  if (farm.guardActive) {
    const cgx = hgx - 0.8;
    const cgy = hgy + 1.2;
    queue.push({
      depth: cgx + cgy + 0.3,
      draw: () => {
        const p = gridToIso(cgx, cgy);
        drawSpriteOrFallback(ctx, 'cho', p.x, p.y, '#d97706', 1, true);
        drawRoundedTag(ctx, p.x, p.y - 44, '🐕 Giữ nhà', '#fef3c7', '#92400e', '#78350f');
      },
    });
  }

  if ((farm.items?.mud_trap || 0) > 0) {
    queue.push({
      depth: 2.2 + 5.2 + 0.25,
      draw: () => {
        const pMud = gridToIso(2.2, 5.2);
        const pBell = gridToIso(4.8, 1.2);
        drawSpriteOrFallback(ctx, 'bun_tam', pMud.x, pMud.y, '#78350f', 0.9, false);
        drawSpriteOrFallback(ctx, 'chuong', pBell.x, pBell.y, '#fbbf24', 0.95, true);
      },
    });
  }

  // Ô đất trồng cây: Chỉ hiển thị các ô ĐÃ MUA / MỞ KHOÁ (khởi đầu 2 ô, mua thêm & dời tự do tối đa 12 ô!)
  const unlockedPlots = getUnlockedPlotCount(
    b.house,
    farm.level ?? 0,
    farm.landTier ?? 0,
    farm.extraPlotsBought ?? 0
  );

  // Vẽ lớp nền đất canh tác liền khối dưới các luống đất để luống cắm sâu vào lòng đất (không nổi cục rời trên cỏ!)
  const activePlotCoords: Array<{ px: number; py: number }> = [];
  ISO_PLOT_CELLS.forEach(([defGx, defGy], idx) => {
    if (idx >= unlockedPlots) return;
    const plot = farm.plots?.[idx];
    const px = plot?.gx !== undefined ? plot.gx : defGx;
    const py = plot?.gy !== undefined ? plot.gy : defGy;
    activePlotCoords.push({ px, py });
  });
  if (activePlotCoords.length > 0) {
    ctx.save();
    activePlotCoords.forEach(({ px, py }) => {
      const p = gridToIso(px, py);
      drawIsoDiamondPath(ctx, p.x, p.y + 2, 114, 57);
      ctx.fillStyle = 'rgba(68, 40, 16, 0.36)';
      ctx.fill();
      drawIsoDiamondPath(ctx, p.x, p.y + 1, 108, 54);
      ctx.fillStyle = 'rgba(88, 54, 24, 0.65)';
      ctx.fill();
    });
    for (let i = 0; i < activePlotCoords.length; i++) {
      for (let j = i + 1; j < activePlotCoords.length; j++) {
        const a = activePlotCoords[i];
        const bPlot = activePlotCoords[j];
        if (Math.abs(a.px - bPlot.px) + Math.abs(a.py - bPlot.py) <= 1.25) {
          const midP = gridToIso((a.px + bPlot.px) / 2, (a.py + bPlot.py) / 2);
          drawIsoDiamondPath(ctx, midP.x, midP.y + 1, 58, 29);
          ctx.fillStyle = 'rgba(88, 54, 24, 0.55)';
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  ISO_PLOT_CELLS.forEach(([defGx, defGy], idx) => {
    if (idx >= unlockedPlots) return;
    const plot = farm.plots?.[idx];
    const px = plot?.gx !== undefined ? plot.gx : defGx;
    const py = plot?.gy !== undefined ? plot.gy : defGy;
    const prog = getPlotProgress(plot, nowMs);
    queue.push({
      depth: px + py + 0.22,
      draw: () => {
        const p = gridToIso(px, py);
        // Làm dày 2 cạnh dưới của hình thoi đất trồng cây (dịch 3px xuống dưới tạo độ dày bám cỏ)
        const hw = 54;
        const hh = 27;
        ctx.save();
        ctx.fillStyle = 'rgba(45, 25, 10, 0.35)';
        ctx.beginPath();
        ctx.moveTo(p.x - hw, p.y);
        ctx.lineTo(p.x, p.y + hh);
        ctx.lineTo(p.x + hw, p.y);
        ctx.lineTo(p.x + hw, p.y + 3);
        ctx.lineTo(p.x, p.y + hh + 3.5);
        ctx.lineTo(p.x - hw, p.y + 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (!drawSpriteBottomCenter(ctx, 'dat', p.x, p.y, 1, false)) {
          drawIsoDiamondPath(ctx, p.x, p.y, 88, 44);
          ctx.fillStyle = FARM_PALETTE.woodDark;
          ctx.fill();
        }
        // Cụm cỏ rêu #579E32 ôm nhẹ mép đất phía trước để luống cắm chắc vào đồng cỏ
        ctx.save();
        ctx.strokeStyle = '#579E32';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(p.x - 16, p.y + 24);
        ctx.lineTo(p.x - 18, p.y + 19);
        ctx.moveTo(p.x + 15, p.y + 23);
        ctx.lineTo(p.x + 17, p.y + 18);
        ctx.stroke();
        ctx.restore();
        if ((plot?.soilLv || 1) >= 2) {
          ctx.save();
          drawIsoDiamondPath(ctx, p.x, p.y, 92, 46);
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
        if (plot?.watered) {
          ctx.save();
          drawIsoDiamondPath(ctx, p.x, p.y, 76, 38);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
          ctx.fill();
          ctx.restore();
        }
        if (!isVisiting && toolMode.kind === 'plant' && !plot?.cropId) {
          const isHov = hoverCell?.gx === Math.round(px) && hoverCell?.gy === Math.round(py);
          ctx.save();
          drawIsoDiamondPath(ctx, p.x, p.y, ISO_TILE_W - 8, ISO_TILE_H - 4);
          ctx.fillStyle = isHov ? 'rgba(34, 197, 94, 0.36)' : 'rgba(16, 185, 129, 0.14)';
          ctx.strokeStyle = isHov ? '#15803d' : '#10b981';
          ctx.lineWidth = isHov ? 3 : 1.6;
          ctx.setLineDash(isHov ? [] : [5, 4]);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          drawRoundedTag(
            ctx,
            p.x,
            p.y - 22,
            isHov ? '🌱 Gieo ngay!' : '🌱',
            isHov ? '#dcfce7' : '#ffffff',
            '#16a34a',
            '#14532d'
          );
        } else if (!isVisiting && toolMode.kind === 'move_plot') {
          const isSelectedMove = toolMode.plotIndex === idx;
          ctx.save();
          drawIsoDiamondPath(ctx, p.x, p.y, ISO_TILE_W - 6, ISO_TILE_H - 3);
          ctx.fillStyle = isSelectedMove ? 'rgba(245, 158, 11, 0.36)' : 'rgba(56, 189, 248, 0.14)';
          ctx.strokeStyle = isSelectedMove ? '#d97706' : '#0284c7';
          ctx.lineWidth = isSelectedMove ? 3.2 : 1.8;
          ctx.setLineDash(isSelectedMove ? [] : [4, 4]);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          if (isSelectedMove) {
            drawRoundedTag(ctx, p.x, p.y - 42, `✋ Dời Ô ${idx + 1}`, '#fef3c7', '#d97706', '#78350f');
          }
        }
        if (plot?.cropId) {
          const cSprite = getCropSpriteById(plot.cropId);
          const stageScale = prog.ready ? 1.0 : prog.pct >= 0.35 ? 0.72 : 0.44;
          if (prog.pct < 0.28) {
            drawContactShadow(ctx, p.x, p.y - 2, 10, 4);
            ctx.save();
            ctx.fillStyle = '#4ade80';
            ctx.strokeStyle = '#14532d';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(p.x - 5, p.y - 8, 6, 3.5, -0.4, 0, Math.PI * 2);
            ctx.ellipse(p.x + 5, p.y - 8, 6, 3.5, 0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          } else {
            drawSpriteOrFallback(ctx, cSprite, p.x, p.y - 4, '#22c55e', stageScale, true);
          }

          if (prog.ready) {
            const cfg = FARM_CROPS[plot.cropId as keyof typeof FARM_CROPS];
            const bobY = p.y - 58 + Math.sin(timeSec * 4.5 + idx) * 4;
            drawRoundedTag(ctx, p.x, bobY, `${cfg?.icon || '🌽'} Thu!`, '#fef08a', '#b45309', '#78350f');
          } else if (plot.watered) {
            ctx.save();
            ctx.font = '13px sans-serif';
            ctx.fillText('💧', p.x + 24, p.y - 22);
            ctx.restore();
          }
        }

        hitBoxes.push({
          minX: plot?.cropId ? p.x - 22 : 0,
          maxX: plot?.cropId ? p.x + 22 : -1,
          minY: plot?.cropId ? p.y - 48 : 0,
          maxY: plot?.cropId ? p.y + 4 : -1,
          diamond: { cx: p.x, cy: p.y, w: ISO_TILE_W, h: ISO_TILE_H },
          sortDepth: px + py + 0.22,
          payload: { type: 'plot', index: idx, gx: px, gy: py },
        });
      },
    });
  });

  // Khu Chuồng Gia Súc: CHỈ hiển thị bãi thú sau khi người chơi ĐÃ XÂY Chuồng (`barn`)!
  const unlockedBarns = hasBarnBuilt ? getUnlockedBarnCount(b.barn, farm.level ?? 0, farm.landTier ?? 0) : 0;
  const barnStruct = placed.find((s) => s.structureId === 'barn');
  const barnBaseGx = barnStruct ? barnStruct.gx : 2;
  const barnBaseGy = barnStruct ? barnStruct.gy : 6;

  if (hasBarnBuilt) {
    // Bãi cỏ đất chăn thả thú chuyển mờ mềm tự nhiên (không đóng khung thoi sắc cạnh)
    const penCenter = gridToIso(barnBaseGx + 0.25, barnBaseGy + 1.65);
    ctx.save();
    const penGrad = ctx.createRadialGradient(penCenter.x, penCenter.y, 18, penCenter.x, penCenter.y, 118);
    penGrad.addColorStop(0, 'rgba(176, 138, 78, 0.42)');
    penGrad.addColorStop(0.65, 'rgba(166, 126, 74, 0.22)');
    penGrad.addColorStop(1, 'rgba(150, 120, 68, 0)');
    ctx.fillStyle = penGrad;
    ctx.beginPath();
    ctx.ellipse(penCenter.x, penCenter.y, 118, 59, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  Array.from({ length: unlockedBarns }, (_, idx) => idx).forEach((idx) => {
    const slot = farm.animals?.[idx];
    const prog = getAnimalProgress(slot, nowMs);
    const ax = Math.min(gridSize - 1, Math.max(1.5, barnBaseGx + (idx % 2) * 1.15 - 0.3));
    const ay = Math.min(gridSize - 1, Math.max(1.5, barnBaseGy + 1.1 + Math.floor(idx / 2) * 1.05));

    queue.push({
      depth: ax + ay + 0.32,
      draw: () => {
        const p = gridToIso(ax, ay);
        if (slot?.animalId) {
          const walkX = p.x + Math.sin(timeSec * 1.1 + idx * 2) * 12;
          const walkY = p.y + Math.cos(timeSec * 0.9 + idx * 2) * 5;
          const hop = Math.abs(Math.sin(timeSec * 3.4 + idx)) * 4;
          const aSprite = getAnimalSpriteById(slot.animalId);
          drawSpriteOrFallback(
            ctx,
            aSprite,
            walkX,
            walkY - hop,
            '#fde047',
            0.78 + 0.22 * prog.pct,
            true,
            hop
          );
          if (prog.hungry) {
            drawRoundedTag(ctx, walkX, walkY - 48 - hop, '🌽 Đói!', '#fef3c7', '#b45309', '#78350f');
          } else if (prog.mature) {
            const aCfg = FARM_ANIMALS[slot.animalId as keyof typeof FARM_ANIMALS];
            const isMeatOnly = Boolean(aCfg && 'meatOnly' in aCfg && aCfg.meatOnly);
            drawRoundedTag(
              ctx,
              walkX,
              walkY - 48 - hop,
              isMeatOnly ? '🥩 Thu Thịt!' : prog.byproductReady ? '🥛 Thu!' : '🔪 Lớn',
              isMeatOnly ? '#fee2e2' : prog.byproductReady ? '#e0f2fe' : '#ffe4e6',
              isMeatOnly ? '#dc2626' : prog.byproductReady ? '#0369a1' : '#be123c',
              '#0f172a'
            );
          }
        } else {
          const isAnimalTool = !isVisiting && toolMode.kind === 'animal';
          if (isAnimalTool) {
            ctx.save();
            drawIsoDiamondPath(ctx, p.x, p.y, 76, 38);
            ctx.fillStyle = 'rgba(34, 197, 94, 0.28)';
            ctx.strokeStyle = '#16a34a';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([5, 4]);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
            drawRoundedTag(ctx, p.x, p.y - 8, '🐾 Thả vào đây!', '#dcfce7', '#15803d', '#14532d');
          } else {
            drawRoundedTag(ctx, p.x, p.y - 6, '+ Thú', '#fef9c3', '#a16207', '#713f12');
          }
        }
        hitBoxes.push({
          minX: p.x - 40,
          maxX: p.x + 40,
          minY: p.y - 46,
          maxY: p.y + 22,
          diamond: !slot?.animalId ? { cx: p.x, cy: p.y, w: 76, h: 38 } : undefined,
          sortDepth: ax + ay + 0.32,
          payload: { type: 'animal', index: idx, gx: ax, gy: ay },
        });
      },
    });
  });

  // Đồ trang trí
  (farm.decorations || []).forEach((deco) => {
    const spriteMap: Record<string, FarmSpriteId> = {
      peach_blossom_tree: 'hoa_dao',
      lantern_post: 'den_duong',
      windmill: 'nong_truong',
      love_bench: 'giai_tri',
      wooden_fence: 'cong',
      flower_bed: 'tinh_iu',
    };
    const spId = spriteMap[deco.decoId] || 'tinh_iu';
    queue.push({
      depth: deco.gx + deco.gy + 0.24,
      draw: () => {
        const p = gridToIso(deco.gx, deco.gy);
        drawSpriteOrFallback(ctx, spId, p.x, p.y, '#f43f5e', 0.85, true);
        if (SPRITE_CONFIG[spId]?.emitsLight) {
          lightSources.push({ x: p.x, y: p.y - 54, radius: 85 });
        }
        hitBoxes.push({
          minX: p.x - 32,
          maxX: p.x + 32,
          minY: p.y - 56,
          maxY: p.y + 16,
          sortDepth: deco.gx + deco.gy + 0.24,
          payload: { type: 'decoration', uid: deco.uid, decoId: deco.decoId, gx: deco.gx, gy: deco.gy },
        });
      },
    });
  });

  // Nhân sự chính thức (Nông dân & Quản gia tuyển tại Văn phòng Lv.10+)
  if (!isVisiting && Array.isArray(farm.staff) && farm.staff.length > 0) {
    farm.staff.slice(0, 4).forEach((stf, sIdx) => {
      const p0 = farm.plots?.[sIdx % Math.max(1, farm.plots?.length || 1)];
      const baseGx = p0?.gx ?? ISO_PLOT_CELLS[0][0];
      const baseGy = p0?.gy ?? ISO_PLOT_CELLS[0][1];
      const isPaused = stf.status === 'paused_unpaid' || stf.status === 'no_materials';
      const sgx = baseGx + (sIdx % 2 === 0 ? -0.4 : 1.1) + (isPaused ? 0 : Math.sin(timeSec * 0.55 + sIdx * 1.7) * 0.9);
      const sgy = baseGy + (sIdx < 2 ? 0.8 : 1.9) + (isPaused ? 0 : Math.cos(timeSec * 0.45 + sIdx * 1.3) * 0.7);
      const spId = (stf.avatarSprite || 'nam') as FarmSpriteId;
      queue.push({
        depth: sgx + sgy + 0.365,
        draw: () => {
          const sp = gridToIso(sgx, sgy);
          const hop = isPaused ? 0 : Math.abs(Math.sin(timeSec * 4.8 + sIdx)) * 3.5;
          drawSpriteOrFallback(ctx, spId, sp.x, sp.y - hop, stf.role === 'manager' ? '#4f46e5' : '#059669', 0.9, true, hop);
          drawRoundedTag(
            ctx,
            sp.x,
            sp.y - 64 - hop,
            `${stf.role === 'manager' ? '👔' : '👨‍🌾'} ${stf.name}${isPaused ? ' (⏸️)' : ''}`,
            stf.role === 'manager' ? '#e0e7ff' : '#d1fae5',
            stf.role === 'manager' ? '#4338ca' : '#047857',
            '#1e293b'
          );
          hitBoxes.push({
            minX: sp.x - 28,
            maxX: sp.x + 28,
            minY: sp.y - 64,
            maxY: sp.y + 14,
            sortDepth: sgx + sgy + 0.365,
            payload: { type: 'open_panel', panel: 'workers' },
          });
        },
      });
    });
  }

  // Nông dân làm thuê (tự động đi lại chăm vườn & thu hoạch giúp chủ trại)
  if (farm.worker && farm.worker.expiresAt > nowMs && !isVisiting) {
    const p0 = farm.plots?.[0];
    const baseGx = p0?.gx ?? ISO_PLOT_CELLS[0][0];
    const baseGy = p0?.gy ?? ISO_PLOT_CELLS[0][1];
    const wgx = baseGx + 0.9 + Math.sin(timeSec * 0.65) * 1.35;
    const wgy = baseGy + 0.5 + Math.cos(timeSec * 0.55) * 0.95;
    const workerSprite: FarmSpriteId = farm.worker.tier === 'manager' ? 'nu' : 'nam';
    const remMin = Math.max(1, Math.ceil((farm.worker.expiresAt - nowMs) / 60000));

    queue.push({
      depth: wgx + wgy + 0.37,
      draw: () => {
        const wp = gridToIso(wgx, wgy);
        const hop = Math.abs(Math.sin(timeSec * 5.2)) * 4;
        drawSpriteOrFallback(ctx, workerSprite, wp.x, wp.y - hop, '#16a34a', 0.94, true, hop);
        drawRoundedTag(
          ctx,
          wp.x,
          wp.y - 66 - hop,
          `👨‍🌾 ${farm.worker?.name || 'Nông dân'} (${remMin}p)`,
          '#dcfce7',
          '#15803d',
          '#14532d'
        );
        hitBoxes.push({
          minX: wp.x - 32,
          maxX: wp.x + 32,
          minY: wp.y - 66,
          maxY: wp.y + 16,
          sortDepth: wgx + wgy + 0.37,
          payload: { type: 'open_panel', panel: 'workers' },
        });
      },
    });
  }

  // Nhân vật chibi + Bạn đời tự động làm lễ Thành Thân hoặc sánh đôi dạo chơi
  if (weddingCeremony?.active) {
    const { groomPos, bridePos, phase } = weddingCeremony;
    const boyLabel = farmerRole === 'boy' ? farmerName : partnerName;
    const girlLabel = farmerRole === 'boy' ? partnerName : farmerName;

    queue.push({
      depth: groomPos.gx + groomPos.gy + 0.38,
      draw: () => {
        const gp = gridToIso(groomPos.gx, groomPos.gy);
        const stepBob = phase === 'walking' ? Math.abs(Math.sin(timeSec * 8)) * 5 : Math.abs(Math.sin(timeSec * 3.5)) * 2.5;
        drawSpriteOrFallback(ctx, 'chu_re', gp.x, gp.y - stepBob, '#0284c7', 1.06, true, stepBob);
        const boyVowMsg = (wedding?.boyVow || 'Nguyện bên em trọn đời!').slice(0, 28);
        const msg =
          phase === 'walking'
            ? `🤵 ${boyLabel}`
            : phase === 'vows'
            ? `💍 "${boyVowMsg}"`
            : '🥂 Chúc mừng Thành Thân!';
        drawRoundedTag(ctx, gp.x - 8, gp.y - 74 - stepBob, msg, '#eff6ff', '#1d4ed8', '#1e3a8a');
      },
    });

    queue.push({
      depth: bridePos.gx + bridePos.gy + 0.39,
      draw: () => {
        const bp = gridToIso(bridePos.gx, bridePos.gy);
        const stepBob = phase === 'walking' ? Math.abs(Math.sin(timeSec * 8 + 0.8)) * 5 : Math.abs(Math.sin(timeSec * 3.5 + 0.6)) * 2.5;
        drawSpriteOrFallback(ctx, 'co_dau', bp.x, bp.y - stepBob, '#ec4899', 1.06, true, stepBob);
        const girlVowMsg = (wedding?.girlVow || 'Nguyện bên anh sớm hôm!').slice(0, 28);
        const msg =
          phase === 'walking'
            ? `👰 ${girlLabel}`
            : phase === 'vows'
            ? `💖 "${girlVowMsg}"`
            : '💍 Mãi hạnh phúc!';
        drawRoundedTag(ctx, bp.x + 10, bp.y - 74 - stepBob, msg, '#fff1f2', '#be123c', '#881337');

        if (phase === 'vows' || phase === 'celebrate') {
          const midX = (gridToIso(groomPos.gx, groomPos.gy).x + bp.x) / 2;
          const midY = bp.y - 96 - Math.abs(Math.sin(timeSec * 4)) * 6;
          drawRoundedTag(
            ctx,
            midX,
            midY,
            phase === 'vows' ? '💍 Đang trao nhẫn cưới...' : '🎊 THÀNH THÂN TRĂM NĂM 🎊',
            '#fef08a',
            '#b45309',
            '#9a3412'
          );
        }
      },
    });
  } else {
    queue.push({
      depth: farmerPos.gx + farmerPos.gy + 0.38,
      draw: () => {
        const fp = gridToIso(farmerPos.gx, farmerPos.gy);
        const bob = Math.abs(Math.sin(timeSec * 3.8)) * 3;
        ctx.save();
        if (isStealthActive) ctx.globalAlpha = 0.56;
        const charId: FarmSpriteId = farmerRole === 'boy' ? 'nam' : 'nu';
        drawSpriteOrFallback(ctx, charId, fp.x, fp.y - bob, '#ec4899', 1, true, bob);
        if (isStealthActive) {
          drawSpriteBottomCenter(ctx, 'ao_phu_thuy', fp.x, fp.y - 16 - bob, 0.72, false);
        }
        if (!isVisiting && toolMode.kind === 'plant') {
          const heldSprite = getCropSpriteById(toolMode.cropId);
          drawSpriteBottomCenter(ctx, heldSprite, fp.x + 22, fp.y - 18 - bob, 0.42, false);
        } else if (!isVisiting && toolMode.kind === 'animal') {
          const heldSprite = getAnimalSpriteById(toolMode.animalId);
          drawSpriteBottomCenter(ctx, heldSprite, fp.x + 24, fp.y - 16 - bob, 0.48, false);
        }

        if (isMarried && !isVisiting) {
          const partnerId: FarmSpriteId = farmerRole === 'boy' ? 'nu' : 'nam';
          const pBob = Math.abs(Math.sin(timeSec * 3.8 + 0.9)) * 3;
          drawSpriteOrFallback(ctx, partnerId, fp.x + 38, fp.y + 10 - pBob, '#f43f5e', 0.96, true, pBob);
          drawRoundedTag(
            ctx,
            fp.x + 19,
            fp.y - 78 - bob,
            `💍 ${farmerName} & ${partnerName}`,
            '#ffe4e6',
            '#be123c',
            '#881337'
          );
        } else {
          drawRoundedTag(
            ctx,
            fp.x,
            fp.y - 68 - bob,
            `${isStealthActive ? '🫥 ' : farmerRole === 'boy' ? '👑 ' : '🎀 '}${farmerName}`,
            isStealthActive ? 'rgba(88, 28, 135, 0.92)' : 'rgba(255, 251, 235, 0.94)',
            isStealthActive ? '#c084fc' : '#b45309',
            isStealthActive ? '#ffffff' : '#451a03'
          );
        }
        ctx.restore();
      },
    });
  }

  queue.sort((a, b) => a.depth - b.depth);
  queue.forEach((item) => item.draw());

  // 4. EMOTE BAY
  emotes.forEach((em) => {
    const age = (nowMs - em.createdAt) / 1300;
    if (age >= 1) return;
    const p = gridToIso(em.gx, em.gy);
    ctx.save();
    ctx.globalAlpha = 1 - age;
    ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(em.text, p.x, p.y - 72 - age * 44);
    ctx.restore();
  });

  ctx.restore();

  // 5. HIỆU ỨNG NGÀY TẾT & THỜI TIẾT (MƯA XUÂN / BÃO GIÔNG / HẠN HÁN)
  if (weather === 'rainy' || weather === 'storm') {
    const isStorm = weather === 'storm';
    ctx.save();
    if (isStorm) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.strokeStyle = isStorm ? 'rgba(224, 242, 254, 0.6)' : 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = isStorm ? 1.8 : 1.4;
    ctx.beginPath();
    const drops = isStorm ? 72 : 42;
    for (let i = 0; i < drops; i++) {
      const rx = ((i * 97 + timeSec * (isStorm ? 260 : 180)) % (width + 80)) - 40;
      const ry = ((i * 173 + timeSec * (isStorm ? 690 : 520)) % (height + 80)) - 40;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - (isStorm ? 13 : 8), ry + (isStorm ? 26 : 20));
    }
    ctx.stroke();
    ctx.restore();
  } else if (weather === 'drought') {
    ctx.save();
    ctx.fillStyle = 'rgba(249, 115, 22, 0.1)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  if (tetMode) {
    petals.forEach((pt) => {
      ctx.save();
      ctx.font = `${pt.size}px sans-serif`;
      ctx.fillText(pt.kind === 'lixi' ? '🧧' : '🌸', pt.x, pt.y);
      ctx.restore();
    });
  }

  if (fireworks.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    fireworks.forEach((fw) => {
      const alpha = Math.max(0, fw.life / fw.maxLife);
      ctx.fillStyle = fw.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(fw.x, fw.y, 3.2 * alpha + 1.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  // 6. HIỆU ỨNG BAN ĐÊM + VẦNG SÁNG VÀNG ẤM
  if (isNight) {
    ctx.save();
    ctx.fillStyle = 'rgba(12, 18, 48, 0.42)';
    ctx.fillRect(0, 0, width, height);

    ctx.translate(width / 2, height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-camX, -camY);

    ctx.globalCompositeOperation = 'lighter';
    lightSources.forEach(({ x, y, radius }) => {
      const grad = ctx.createRadialGradient(x, y, 4, x, y, radius);
      grad.addColorStop(0, 'rgba(255, 230, 140, 0.85)');
      grad.addColorStop(0.45, 'rgba(255, 195, 70, 0.36)');
      grad.addColorStop(1, 'rgba(255, 160, 20, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  return hitBoxes;
}
