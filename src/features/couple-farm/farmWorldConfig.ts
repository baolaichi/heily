// Bảng màu & Tọa độ chuẩn cho Stylized 3D Isometric Farm
export const FARM_PALETTE = {
  grassLight: '#7EC850',
  grassDark: '#6BBF3B',
  grassPatch: '#8ED65E',
  earthRim: '#8B5A2B',
  dirtPath: '#E6B87D',
  sandShore: '#F4D59A',
  riverWater: '#4FC3F7',
  riverRipple: '#B3E5FC',
  roofRedOrange: '#D94E3B',
  wallRed: '#B83B2A',
  trimCream: '#FFF8E7',
  woodWarm: '#9C6644',
  woodDark: '#6D4C41',
  soilDark: '#5D4037',
  hayGold: '#FBC02D',
  treeDark: '#4CAF50',
  treeMid: '#66BB6A',
  treeLight: '#81C784',
  treeBlossom: '#F48FB1',
  stoneGrey: '#94A3B8',
};

export const WORLD_SLOTS = {
  // Vị trí mặc định 4 công trình chính (x, z trên sân 28x24)
  buildings: {
    house: { x: -4.2, z: -5.4 },
    garden: { x: 4.5, z: -5.5 },
    barn: { x: -4.2, z: 4.5 },
    slaughterhouse: { x: 5.8, z: 4.8 },
  },
  // 6 Luống đất trồng cây (khu Đông-Bắc vườn)
  plots: [
    { x: 2.2, z: -2.2 },
    { x: 5.0, z: -2.2 },
    { x: 7.8, z: -2.2 },
    { x: 2.2, z: 0.7 },
    { x: 5.0, z: 0.7 },
    { x: 7.8, z: 0.7 },
  ],
  // 4 Vị trí chuồng nuôi gia súc trong bãi cỏ có hàng rào (khu Tây-Nam)
  animals: [
    { x: -6.2, z: 3.4 },
    { x: -3.2, z: 3.4 },
    { x: -6.2, z: 6.2 },
    { x: -3.2, z: 6.2 },
  ],
  bridge: { x: -10.8, z: 0 },
};

export function gridSlotToWorld(gx: number, gy: number): [number, number] {
  // Chuyển tọa độ đặt/dời (0..13) thành tọa độ 3D mượt trên bãi cỏ
  const wx = (gx - 6.5) * 1.45;
  const wz = (gy - 6.5) * 1.3;
  return [wx, wz];
}

export function worldToGridSlot(wx: number, wz: number): { gx: number; gy: number } {
  const gx = Math.max(2, Math.min(12, Math.round(wx / 1.45 + 6.5)));
  const gy = Math.max(1, Math.min(12, Math.round(wz / 1.3 + 6.5)));
  return { gx, gy };
}

// Đường đất uốn lượn nối từ Cầu Gỗ -> Nhà Chính -> Vườn Cây -> Chuồng Trại -> Lò Mổ
export const DIRT_PATH_NODES: Array<[number, number, number, number, number]> = [
  // [x, z, width, length, rotY]
  [-8.0, 0.0, 2.2, 4.0, Math.PI / 2],
  [-5.2, -1.6, 2.0, 4.2, -0.55],
  [-3.8, -3.5, 2.0, 3.2, 0.12],
  [-1.0, -0.6, 1.9, 6.4, Math.PI / 2 - 0.18],
  [2.5, 2.3, 1.85, 4.8, 0.35],
  [4.4, 3.6, 1.85, 3.4, -0.5],
  [-4.4, 0.9, 1.85, 3.4, 0.18],
];

// Cây tán tròn nhiều tầng bao quanh rìa bản đồ
export const PERIMETER_TREES: Array<{ x: number; z: number; scale: number; blossom?: boolean }> = [
  { x: -7.8, z: -9.2, scale: 1.15 },
  { x: -4.2, z: -9.8, scale: 1.0, blossom: true },
  { x: 0.2, z: -9.5, scale: 1.25 },
  { x: 4.4, z: -9.6, scale: 1.05 },
  { x: 8.8, z: -9.2, scale: 1.2, blossom: true },
  { x: 11.4, z: -5.8, scale: 1.1 },
  { x: 11.8, z: -1.4, scale: 1.25 },
  { x: 11.5, z: 3.4, scale: 1.05, blossom: true },
  { x: 11.0, z: 8.0, scale: 1.18 },
  { x: 7.4, z: 9.6, scale: 1.08 },
  { x: 2.2, z: 9.8, scale: 1.2 },
  { x: -3.0, z: 9.6, scale: 1.05, blossom: true },
  { x: -7.8, z: 9.2, scale: 1.15 },
  { x: -13.4, z: -6.8, scale: 1.1 },
  { x: -13.5, z: 6.4, scale: 1.15 },
];

export const ENV_PROPS = {
  rocks: [
    { x: -9.0, z: -5.2, s: 0.55 },
    { x: -9.2, z: 6.8, s: 0.62 },
    { x: 9.8, z: -6.4, s: 0.52 },
    { x: 9.6, z: 8.2, s: 0.68 },
  ],
  hayBales: [
    { x: -7.8, z: 2.2, rot: 0.3 },
    { x: -7.6, z: 7.8, rot: -0.4 },
    { x: 0.2, z: 6.5, rot: 0.2 },
  ],
  flowers: [
    { x: -1.8, z: -7.5, c: '#F43F5E' },
    { x: 1.5, z: -7.8, c: '#FACC15' },
    { x: 9.4, z: -1.0, c: '#EC4899' },
    { x: 0.5, z: 3.8, c: '#FB923C' },
    { x: -8.6, z: -2.4, c: '#F43F5E' },
    { x: 9.0, z: 5.8, c: '#FACC15' },
  ],
};
