// Toán học chuyển đổi hệ tọa độ 2D Isometric (chuẩn góc nghiêng 2:1 giống Hay Day)

export const ISO_TILE_W = 104;
export const ISO_TILE_H = 52;
export const GRID_COLS = 14;
export const GRID_ROWS = 14;

/**
 * Chuyển đổi tọa độ lưới (gx, gy) sang tọa độ màn hình world (sx, sy)
 */
export function gridToIso(gx: number, gy: number): { x: number; y: number } {
  const x = (gx - gy) * (ISO_TILE_W / 2);
  const y = (gx + gy) * (ISO_TILE_H / 2);
  return { x, y };
}

/**
 * Chuyển đổi tọa độ world (sx, sy) ngược lại thành ô lưới (gx, gy) làm tròn
 */
export function isoToGrid(sx: number, sy: number): { gx: number; gy: number } {
  const halfW = ISO_TILE_W / 2;
  const halfH = ISO_TILE_H / 2;
  const gx = Math.round((sx / halfW + sy / halfH) / 2);
  const gy = Math.round((sy / halfH - sx / halfW) / 2);
  return { gx, gy };
}

export function isInsideGrid(gx: number, gy: number): boolean {
  return gx >= 0 && gx < GRID_COLS && gy >= 0 && gy < GRID_ROWS;
}

/**
 * Tính depth để các đối tượng phía trước che đối tượng phía sau tự nhiên
 */
export function isoDepth(gx: number, gy: number, layerBias = 0): number {
  return (gx + gy) * 100 + gx * 0.1 + layerBias;
}
