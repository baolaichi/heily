import { FarmSpriteId, SPRITE_CONFIG, SpriteSpec } from '../config/spriteConfig';

export interface TrimmedSprite {
  canvas: HTMLCanvasElement;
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
      return { canvas: temp, width: dw, height: dh };
    }

    const trimW = Math.max(8, maxX - minX + 1);
    const trimH = Math.max(8, maxY - minY + 1);
    const out = document.createElement('canvas');
    out.width = trimW;
    out.height = trimH;
    const oCtx = out.getContext('2d');
    if (!oCtx) return { canvas: temp, width: dw, height: dh };

    oCtx.drawImage(temp, minX, minY, trimW, trimH, 0, 0, trimW, trimH);
    return { canvas: out, width: trimW, height: trimH };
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

export function drawSpriteBottomCenter(
  ctx: CanvasRenderingContext2D,
  id: FarmSpriteId,
  worldX: number,
  worldY: number,
  extraScale = 1,
  withShadow = true
): boolean {
  const entry = getTrimmedSprite(id);
  if (!entry) return false;

  const { bitmap, spec } = entry;
  const drawW = spec.baseWidth * spec.scale * extraScale;
  const aspect = bitmap.height / Math.max(1, bitmap.width);
  const drawH = (spec.baseHeight ?? drawW * aspect) * (spec.baseHeight ? spec.scale * extraScale : 1);

  const cx = worldX + spec.offsetX;
  const bottomY = worldY + spec.offsetY;

  if (withShadow) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 40, 10, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY - 2, drawW * 0.34, Math.max(6, drawW * 0.13), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.drawImage(bitmap.canvas, cx - drawW / 2, bottomY - drawH, drawW, drawH);
  return true;
}

export function getSpriteUiSrc(id: FarmSpriteId): string {
  return SPRITE_CONFIG[id]?.src || `/sprites/farm/${id}.png`;
}
