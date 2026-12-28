import { FarmSpriteId, SPRITE_CONFIG, SpriteSpec } from '../config/spriteConfig';

export interface TrimmedSprite {
  canvas: HTMLCanvasElement;
  shadowCanvas: HTMLCanvasElement;
  width: number;
  height: number;
}

const spriteBitmapCache = new Map<FarmSpriteId, TrimmedSprite>();
const failedSprites = new Set<FarmSpriteId>();
let preloadInitiated = false;

const MAX_CACHE_EDGE = 420;

/**
 * Thu nhỏ & cắt gọn vùng trong suốt dư thừa (auto-trim) để Bottom-Center Anchor đứng sát mặt cỏ 100%
 */
function buildTrimmedBitmap(img: HTMLImageElement): TrimmedSprite | null {
  try {
    const srcW = img.naturalWidth;
    const srcH = img.naturalHeight;
    if (!srcW || !srcH) return null;

    const scale = Math.min(1, MAX_CACHE_EDGE / Math.max(srcW, srcH));
    const dw = Math.max(16, Math.round(srcW * scale));
    const dh = Math.max(16, Math.round(srcH * scale));

    const temp = document.createElement('canvas');
    temp.width = dw;
    temp.height = dh;
    const tCtx = temp.getContext('2d', { willReadFrequently: true });
    if (!tCtx) return null;

    tCtx.clearRect(0, 0, dw, dh);
    tCtx.drawImage(img, 0, 0, dw, dh);

    const data = tCtx.getImageData(0, 0, dw, dh).data;
    let minX = dw;
    let minY = dh;
    let maxX = 0;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < dh; y++) {
      for (let x = 0; x < dw; x++) {
        const a = data[(y * dw + x) * 4 + 3];
        if (a > 14) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }

    if (!found) {
      const fallbackShadow = document.createElement('canvas');
      fallbackShadow.width = dw;
      fallbackShadow.height = dh;
      return { canvas: temp, shadowCanvas: fallbackShadow, width: dw, height: dh };
    }

    const trimW = Math.max(8, maxX - minX + 1);
    const trimH = Math.max(8, maxY - minY + 1);
    const out = document.createElement('canvas');
    out.width = trimW;
    out.height = trimH;
    const oCtx = out.getContext('2d');
    if (!oCtx) {
      const fallbackShadow = document.createElement('canvas');
      fallbackShadow.width = dw;
      fallbackShadow.height = dh;
      return { canvas: temp, shadowCanvas: fallbackShadow, width: dw, height: dh };
    }

    oCtx.drawImage(temp, minX, minY, trimW, trimH, 0, 0, trimW, trimH);

    // Tạo bóng silhouette đúng khít hình dáng thật của sprite để bóng đổ chuẩn theo từng mái/vách tường
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = trimW;
    shadowCanvas.height = trimH;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(out, 0, 0);
      sCtx.globalCompositeOperation = 'source-in';
      sCtx.fillStyle = '#122608';
      sCtx.fillRect(0, 0, trimW, trimH);
    }

    return { canvas: out, shadowCanvas, width: trimW, height: trimH };
  } catch {
    return null;
  }
}

export function preloadAllFarmSprites(onBatchReady?: () => void): void {
  if (preloadInitiated || typeof window === 'undefined') return;
  preloadInitiated = true;

  (Object.keys(SPRITE_CONFIG) as FarmSpriteId[]).forEach((id) => {
    const spec = SPRITE_CONFIG[id];
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const trimmed = buildTrimmedBitmap(img);
      if (trimmed) {
        spriteBitmapCache.set(id, trimmed);
        onBatchReady?.();
      } else {
        failedSprites.add(id);
      }
    };
    img.onerror = () => {
      failedSprites.add(id);
    };
    img.src = spec.src;
  });
}

export function getTrimmedSprite(id: FarmSpriteId): {
  bitmap: TrimmedSprite;
  spec: SpriteSpec;
} | null {
  if (failedSprites.has(id)) return null;
  const bitmap = spriteBitmapCache.get(id);
  const spec = SPRITE_CONFIG[id];
  if (!bitmap || !spec) return null;
  return { bitmap, spec };
}

function drawGrassTuft(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1): void {
  ctx.save();
  ctx.strokeStyle = '#4e9625';
  ctx.lineWidth = 1.6 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 3 * scale, y);
  ctx.lineTo(x - 5 * scale, y - 5 * scale);
  ctx.moveTo(x, y + 0.5);
  ctx.lineTo(x + 0.5 * scale, y - 6 * scale);
  ctx.moveTo(x + 3 * scale, y);
  ctx.lineTo(x + 5.5 * scale, y - 4.5 * scale);
  ctx.stroke();
  ctx.restore();
}

export function drawSpriteBottomCenter(
  ctx: CanvasRenderingContext2D,
  id: FarmSpriteId,
  worldX: number,
  worldY: number,
  extraScale = 1,
  withShadow = true,
  groundLift = 0,
  flipX = false
): boolean {
  const entry = getTrimmedSprite(id);
  if (!entry) return false;

  const { bitmap, spec } = entry;
  const drawW = spec.baseWidth * spec.scale * extraScale;
  const aspect = bitmap.height / Math.max(1, bitmap.width);
  const drawH = (spec.baseHeight ?? drawW * aspect) * (spec.baseHeight ? spec.scale * extraScale : 1);

  const cx = worldX + spec.offsetX;
  const bottomY = worldY + spec.offsetY;
  const groundBottomY = bottomY + groundLift;
  const isTree = id === 'cay' || id === 'hoa_dao';
  const hasBuildingBase =
    (spec.footprint[0] >= 2 && id !== 'cau') ||
    id === 'cua_hang' ||
    id === 'nong_truong' ||
    id === 'coi_xay' ||
    id === 'kho_nong';

  if (withShadow) {
    ctx.save();
    if (hasBuildingBase) {
      // Bóng silhouette chuẩn hình dáng thật của công trình, đổ chếch sang phải-sau (+10px, -2px) — KHÔNG thò bóng đen dưới chân trước!
      ctx.globalAlpha = 0.25;
      if (flipX) {
        ctx.translate(cx + 10, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(bitmap.shadowCanvas, -drawW / 2, bottomY - drawH * 0.94 - 2, drawW, drawH * 0.94);
      } else {
        ctx.drawImage(bitmap.shadowCanvas, cx - drawW / 2 + 10, bottomY - drawH * 0.94 - 2, drawW, drawH * 0.94);
      }
      ctx.globalAlpha = 1;
    } else {
      // Bóng elip dẹt rgba(15, 40, 10, 0.32) đặt chính xác ngay dưới bàn chân / gốc cây
      const liftFactor = Math.max(0.65, 1 - groundLift / 22);
      const footY = groundBottomY - Math.min(3, drawH * 0.03);
      const rx = (isTree ? drawW * 0.28 : drawW * 0.29) * liftFactor;
      const ry = Math.max(4.5, (isTree ? drawW * 0.11 : drawW * 0.115)) * liftFactor;

      ctx.fillStyle = 'rgba(15, 40, 10, 0.32)';
      ctx.beginPath();
      ctx.ellipse(cx, footY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (flipX) {
    ctx.save();
    ctx.translate(cx, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(bitmap.canvas, -drawW / 2, bottomY - drawH, drawW, drawH);
    ctx.restore();
  } else {
    ctx.drawImage(bitmap.canvas, cx - drawW / 2, bottomY - drawH, drawW, drawH);
  }

  // Cụm cỏ rêu & đá nhỏ mọc ôm ĐÈ LÊN PHÍA TRƯỚC cạnh chân tường -> khóa chặt công trình xuống đất!
  if (withShadow && hasBuildingBase) {
    const baseTipY = bottomY - Math.min(5, drawH * 0.025);
    const sideY = bottomY - Math.min(28, drawH * 0.17);
    drawGrassTuft(ctx, cx - drawW * 0.3, sideY + 4, 0.95);
    drawGrassTuft(ctx, cx - drawW * 0.14, baseTipY - 5, 0.9);
    drawGrassTuft(ctx, cx + 6, baseTipY + 1, 0.9);
    drawGrassTuft(ctx, cx + drawW * 0.18, baseTipY - 7, 0.9);
    drawGrassTuft(ctx, cx + drawW * 0.31, sideY + 2, 0.95);
  } else if (withShadow && isTree) {
    drawGrassTuft(ctx, cx - 10, groundBottomY - 2, 0.85);
    drawGrassTuft(ctx, cx + 11, groundBottomY - 1, 0.85);
  }

  return true;
}

export function getSpriteUiSrc(id: FarmSpriteId): string {
  return SPRITE_CONFIG[id]?.src || `/sprites/farm/${id}.png`;
}
