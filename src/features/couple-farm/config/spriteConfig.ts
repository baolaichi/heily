// Bảng ánh xạ chính xác toàn bộ 44 ảnh PNG tách nền trong /public/sprites/farm/
// Lưu ý: giữ đúng chữ hoa/thường theo filesystem để chạy chuẩn trên Vercel/Linux.

export type FarmSpriteId =
  // Nhà ở (3 cấp)
  | 'nha_nho'
  | 'nha_vua'
  | 'nha_lon'
  // Công trình sản xuất & Kinh tế
  | 'kho_chua'
  | 'lo_mo'
  | 'lo_banh'
  | 'xuong_phao'
  | 'nong_truong'
  | 'coi_xay'
  | 'cua_hang'
  | 'kho_nong'
  | 'may_phat'
  | 'gieng'
  // Cảnh quan & Hạ tầng
  | 'cay'
  | 'hoa_dao'
  | 'cau'
  | 'cong_tinh_yeu'
  | 'le_duong'
  | 'banh_cuoi'
  | 'dai_phun_nuoc'
  | 'ho_ca_koi'
  | 'cong'
  | 'duong_dat'
  | 'duong_da'
  | 'dien'
  | 'den_duong'
  | 'chi_duong'
  | 'rom'
  | 'tinh_iu'
  | 'giai_tri'
  | 'hom_thu'
  // Đất & Cây trồng
  | 'dat'
  | 'ca_rot'
  | 'ngo'
  | 'dau_tay'
  | 'dua_hoang_kim'
  | 'lua_nep'
  | 'dau_xanh'
  | 'hanh_la'
  // Nhân vật & Vật nuôi
  | 'nam'
  | 'nu'
  | 'chu_re'
  | 'co_dau'
  | 'bo'
  | 'lon'
  | 'cuu'
  | 'ga'
  | 'ngong_vang'
  | 'de'
  | 'to_ong'
  | 'cho'
  // Đột nhập & Phòng thủ
  | 'bun_tam'
  | 'chuong'
  | 'ao_phu_thuy'
  | 'thit'
  // Icon HUD, Kho & Cửa hàng
  | 'hu_vang'
  | 'ruong'
  | 'gio_thit'
  | 'gio_nong_san'
  | 'gio_cay_giong'
  | 'nong_cu'
  | 'mam_co_tet';

export interface SpriteSpec {
  id: FarmSpriteId;
  src: string;
  baseWidth: number;
  baseHeight?: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  footprint: [number, number];
  emitsLight?: boolean;
  lightOffsetY?: number;
}

const P = '/sprites/farm';

export const SPRITE_CONFIG: Record<FarmSpriteId, SpriteSpec> = {
  // Nhà ở (2x2 footprint — đặt nền sát mặt đất)
  nha_nho: { id: 'nha_nho', src: `${P}/nha_nho.png`, baseWidth: 186, scale: 1, offsetX: 0, offsetY: 40, footprint: [2, 2], emitsLight: true, lightOffsetY: -36 },
  nha_vua: { id: 'nha_vua', src: `${P}/nha_vua.png`, baseWidth: 204, scale: 1, offsetX: 0, offsetY: 42, footprint: [2, 2], emitsLight: true, lightOffsetY: -44 },
  nha_lon: { id: 'nha_lon', src: `${P}/nha_lon.png`, baseWidth: 224, scale: 1, offsetX: 0, offsetY: 45, footprint: [2, 2], emitsLight: true, lightOffsetY: -50 },

  // Công trình sản xuất & Kinh tế
  kho_chua: { id: 'kho_chua', src: `${P}/kho_chua.png`, baseWidth: 208, scale: 1, offsetX: 0, offsetY: 42, footprint: [2, 2] },
  lo_mo: { id: 'lo_mo', src: `${P}/lo_mo.png`, baseWidth: 188, scale: 1, offsetX: 0, offsetY: 38, footprint: [2, 2] },
  lo_banh: { id: 'lo_banh', src: `${P}/lo_banh.png`, baseWidth: 192, scale: 1, offsetX: 0, offsetY: 40, footprint: [2, 2], emitsLight: true, lightOffsetY: -40 },
  xuong_phao: { id: 'xuong_phao', src: `${P}/xuong_phao.png`, baseWidth: 178, scale: 1, offsetX: 0, offsetY: 38, footprint: [2, 2], emitsLight: true, lightOffsetY: -46 },
  nong_truong: { id: 'nong_truong', src: `${P}/nong_truong.png`, baseWidth: 158, scale: 1, offsetX: 0, offsetY: 32, footprint: [2, 2] },
  coi_xay: { id: 'coi_xay', src: `${P}/coi_xay.png`, baseWidth: 112, scale: 1, offsetX: 0, offsetY: 24, footprint: [1, 1] },
  cua_hang: { id: 'cua_hang', src: `${P}/cua_hang.png`, baseWidth: 154, scale: 1, offsetX: 0, offsetY: 34, footprint: [2, 2] },
  kho_nong: { id: 'kho_nong', src: `${P}/kho_nong.png`, baseWidth: 138, scale: 1, offsetX: 0, offsetY: 26, footprint: [1, 1] },
  may_phat: { id: 'may_phat', src: `${P}/may_phat.png`, baseWidth: 126, scale: 1, offsetX: 0, offsetY: 24, footprint: [1, 1] },
  gieng: { id: 'gieng', src: `${P}/gieng.png`, baseWidth: 96, scale: 1, offsetX: 0, offsetY: 22, footprint: [1, 1] },

  // Cảnh quan & Hạ tầng
  cay: { id: 'cay', src: `${P}/cay.png`, baseWidth: 112, scale: 1, offsetX: 0, offsetY: 22, footprint: [1, 1] },
  hoa_dao: { id: 'hoa_dao', src: `${P}/hoa_dao.png`, baseWidth: 122, scale: 1, offsetX: 0, offsetY: 24, footprint: [1, 1] },
  cau: { id: 'cau', src: `${P}/cau.png`, baseWidth: 158, scale: 1, offsetX: 0, offsetY: 26, footprint: [2, 1] },
  cong_tinh_yeu: { id: 'cong_tinh_yeu', src: `${P}/cong_tinh_yeu.png`, baseWidth: 154, scale: 1, offsetX: 0, offsetY: 24, footprint: [2, 1], emitsLight: true, lightOffsetY: -62 },
  le_duong: { id: 'le_duong', src: `${P}/le_duong.png`, baseWidth: 204, scale: 1, offsetX: 0, offsetY: 36, footprint: [2, 2], emitsLight: true, lightOffsetY: -80 },
  banh_cuoi: { id: 'banh_cuoi', src: `${P}/banh_cuoi.png`, baseWidth: 102, scale: 1, offsetX: 0, offsetY: 20, footprint: [1, 1] },
  dai_phun_nuoc: { id: 'dai_phun_nuoc', src: `${P}/dai_phun_nuoc.png`, baseWidth: 162, scale: 1, offsetX: 0, offsetY: 32, footprint: [2, 2] },
  ho_ca_koi: { id: 'ho_ca_koi', src: `${P}/ho_ca_koi.png`, baseWidth: 174, scale: 1, offsetX: 0, offsetY: 32, footprint: [2, 2], emitsLight: true, lightOffsetY: -56 },
  cong: { id: 'cong', src: `${P}/cong.png`, baseWidth: 96, scale: 1, offsetX: 0, offsetY: 20, footprint: [1, 1] },
  duong_dat: { id: 'duong_dat', src: `${P}/duong_dat.png`, baseWidth: 116, scale: 1.12, offsetX: 0, offsetY: 29, footprint: [1, 1] },
  duong_da: { id: 'duong_da', src: `${P}/duong_da.png`, baseWidth: 116, scale: 1.12, offsetX: 0, offsetY: 29, footprint: [1, 1] },
  dien: { id: 'dien', src: `${P}/dien.png`, baseWidth: 82, scale: 1, offsetX: 0, offsetY: 18, footprint: [1, 1], emitsLight: true, lightOffsetY: -80 },
  den_duong: { id: 'den_duong', src: `${P}/den_duong.png`, baseWidth: 66, scale: 1, offsetX: 0, offsetY: 18, footprint: [1, 1], emitsLight: true, lightOffsetY: -68 },
  chi_duong: { id: 'chi_duong', src: `${P}/chi_duong.png`, baseWidth: 64, scale: 1, offsetX: 0, offsetY: 16, footprint: [1, 1] },
  rom: { id: 'rom', src: `${P}/rom.png`, baseWidth: 96, scale: 1, offsetX: 0, offsetY: 20, footprint: [1, 1] },
  tinh_iu: { id: 'tinh_iu', src: `${P}/tinh_iu.png`, baseWidth: 132, scale: 1, offsetX: 0, offsetY: 24, footprint: [1, 1] },
  giai_tri: { id: 'giai_tri', src: `${P}/giai_tri.png`, baseWidth: 146, scale: 1, offsetX: 0, offsetY: 28, footprint: [2, 2], emitsLight: true, lightOffsetY: -26 },
  hom_thu: { id: 'hom_thu', src: `${P}/hom_thu.png`, baseWidth: 68, scale: 1, offsetX: 0, offsetY: 18, footprint: [1, 1] },

  // Đất & Cây trồng (nằm sát rãnh đất trên mặt cỏ)
  dat: { id: 'dat', src: `${P}/dat.png`, baseWidth: 112, baseHeight: 58, scale: 1, offsetX: 0, offsetY: 30, footprint: [1, 1] },
  ca_rot: { id: 'ca_rot', src: `${P}/ca_rot.png`, baseWidth: 74, scale: 1, offsetX: 0, offsetY: 16, footprint: [1, 1] },
  ngo: { id: 'ngo', src: `${P}/ngo.png`, baseWidth: 76, scale: 1, offsetX: 0, offsetY: 16, footprint: [1, 1] },
  dau_tay: { id: 'dau_tay', src: `${P}/dau_tay.png`, baseWidth: 78, scale: 1, offsetX: 0, offsetY: 16, footprint: [1, 1] },
  dua_hoang_kim: { id: 'dua_hoang_kim', src: `${P}/dua_hoang_kim.png`, baseWidth: 104, scale: 1, offsetX: 0, offsetY: 24, footprint: [1, 1] },
  lua_nep: { id: 'lua_nep', src: `${P}/lua_nep.svg`, baseWidth: 80, scale: 1, offsetX: 0, offsetY: 16, footprint: [1, 1] },
  dau_xanh: { id: 'dau_xanh', src: `${P}/dau_xanh.svg`, baseWidth: 78, scale: 1, offsetX: 0, offsetY: 16, footprint: [1, 1] },
  hanh_la: { id: 'hanh_la', src: `${P}/hanh_la.svg`, baseWidth: 74, scale: 1, offsetX: 0, offsetY: 16, footprint: [1, 1] },

  // Nhân vật & Vật nuôi
  nam: { id: 'nam', src: `${P}/nam.png`, baseWidth: 56, scale: 1, offsetX: 0, offsetY: 16, footprint: [1, 1] },
  nu: { id: 'nu', src: `${P}/nu.png`, baseWidth: 56, scale: 1, offsetX: 0, offsetY: 16, footprint: [1, 1] },
  chu_re: { id: 'chu_re', src: `${P}/chu_re.png`, baseWidth: 58, scale: 1, offsetX: 0, offsetY: 16, footprint: [1, 1] },
  co_dau: { id: 'co_dau', src: `${P}/co_dau.png`, baseWidth: 58, scale: 1, offsetX: 0, offsetY: 16, footprint: [1, 1] },
  bo: { id: 'bo', src: `${P}/bo.png`, baseWidth: 74, scale: 1, offsetX: 0, offsetY: 18, footprint: [1, 1] },
  lon: { id: 'lon', src: `${P}/lon.png`, baseWidth: 60, scale: 1, offsetX: 0, offsetY: 17, footprint: [1, 1] },
  cuu: { id: 'cuu', src: `${P}/cuu.png`, baseWidth: 62, scale: 1, offsetX: 0, offsetY: 17, footprint: [1, 1] },
  ga: { id: 'ga', src: `${P}/ga.png`, baseWidth: 46, scale: 1, offsetX: 0, offsetY: 16, footprint: [1, 1] },
  ngong_vang: { id: 'ngong_vang', src: `${P}/ngong_vang.png`, baseWidth: 56, scale: 1, offsetX: 0, offsetY: 17, footprint: [1, 1] },
  de: { id: 'de', src: `${P}/de.svg`, baseWidth: 62, scale: 1, offsetX: 0, offsetY: 17, footprint: [1, 1] },
  to_ong: { id: 'to_ong', src: `${P}/to_ong.svg`, baseWidth: 68, scale: 1, offsetX: 0, offsetY: 18, footprint: [1, 1] },
  cho: { id: 'cho', src: `${P}/cho.png`, baseWidth: 54, scale: 1, offsetX: 0, offsetY: 17, footprint: [1, 1] },

  // Đột nhập & Phòng thủ
  bun_tam: { id: 'bun_tam', src: `${P}/bun_tam.png`, baseWidth: 96, scale: 1, offsetX: 0, offsetY: 14, footprint: [1, 1] },
  chuong: { id: 'chuong', src: `${P}/chuong.png`, baseWidth: 68, scale: 1, offsetX: 0, offsetY: 8, footprint: [1, 1] },
  ao_phu_thuy: { id: 'ao_phu_thuy', src: `${P}/ao_phu_thuy.png`, baseWidth: 64, scale: 1, offsetX: 0, offsetY: 6, footprint: [1, 1] },
  thit: { id: 'thit', src: `${P}/thit.png`, baseWidth: 54, scale: 1, offsetX: 0, offsetY: 6, footprint: [1, 1] },

  // Icon HUD, Kho & Cửa hàng
  hu_vang: { id: 'hu_vang', src: `${P}/hu_vang.png`, baseWidth: 64, scale: 1, offsetX: 0, offsetY: 6, footprint: [1, 1] },
  ruong: { id: 'ruong', src: `${P}/ruong.png`, baseWidth: 72, scale: 1, offsetX: 0, offsetY: 6, footprint: [1, 1] },
  gio_thit: { id: 'gio_thit', src: `${P}/gio_thit.png`, baseWidth: 64, scale: 1, offsetX: 0, offsetY: 6, footprint: [1, 1] },
  gio_nong_san: { id: 'gio_nong_san', src: `${P}/gio_nong_san.png`, baseWidth: 64, scale: 1, offsetX: 0, offsetY: 6, footprint: [1, 1] },
  gio_cay_giong: { id: 'gio_cay_giong.png'.replace('.png', '') as FarmSpriteId, src: `${P}/gio_cay_giong.png`, baseWidth: 64, scale: 1, offsetX: 0, offsetY: 6, footprint: [1, 1] },
  nong_cu: { id: 'nong_cu', src: `${P}/nong_cu.png`, baseWidth: 64, scale: 1, offsetX: 0, offsetY: 6, footprint: [1, 1] },
  mam_co_tet: { id: 'mam_co_tet', src: `${P}/mam_co_tet.png`, baseWidth: 72, scale: 1, offsetX: 0, offsetY: 8, footprint: [1, 1] },
};

export function getHouseSpriteByLevel(lv: number): FarmSpriteId {
  if (lv >= 3) return 'nha_lon';
  if (lv === 2) return 'nha_vua';
  return 'nha_nho';
}

export function getCropSpriteById(cropId: string): FarmSpriteId {
  if (cropId === 'carrot') return 'ca_rot';
  if (cropId === 'strawberry') return 'dau_tay';
  if (cropId === 'golden_peach') return 'hoa_dao';
  if (cropId === 'diamond_melon') return 'dua_hoang_kim';
  if (cropId === 'sticky_rice') return 'lua_nep';
  if (cropId === 'mung_bean') return 'dau_xanh';
  if (cropId === 'scallion') return 'hanh_la';
  return 'ngo';
}

export function getAnimalSpriteById(animalId: string): FarmSpriteId {
  if (animalId === 'cow') return 'bo';
  if (animalId === 'pig') return 'lon';
  if (animalId === 'sheep') return 'cuu';
  if (animalId === 'goat') return 'de';
  if (animalId === 'bee') return 'to_ong';
  if (animalId === 'golden_goose') return 'ngong_vang';
  return 'ga';
}
