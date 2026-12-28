// Hệ thống Nghiệp Vụ & Cân Bằng Kinh Tế FARM EMPIRE (Khởi đầu từ Level 0 chuẩn GDD)

export const MARKET_FEE_RATE = 0.05; // Phí giao dịch chợ người chơi 5% (Phần IX GDD)
export const MIN_PVP_LEVEL = 2; // Tân thủ Lv.0 - Lv.1 được bảo hộ miễn nhiễm trộm đồ
export const RAID_PROTECTION_MS = 90 * 1000; // Thời gian bảo vệ 90s sau mỗi lần bị đột nhập
export const DAILY_MAX_RAIDS = 5; // Giới hạn số lần đột nhập mỗi ngày

// Bảng cấu hình XP, thưởng Lên Cấp & Mở khóa theo từng Level (Phần III.3 GDD - Không hardcode)
export const LEVEL_CONFIGS = [
  {
    level: 0,
    expToNext: 60,
    title: 'Nông Dân Tập Sự',
    rewardGold: 0,
    rewardDiamonds: 0,
    rewardRep: 0,
    rewardItem: null,
    unlocksText: '2 ô đất cơ bản • Ngô Vàng • Cà Rốt • Kho 35 món',
  },
  {
    level: 1,
    expToNext: 130,
    title: 'Chủ Vườn Khởi Nghiệp',
    rewardGold: 110,
    rewardDiamonds: 2,
    rewardRep: 8,
    rewardItem: { id: 'fertilizer', qty: 1 },
    unlocksText: 'Mở Ô Đất 3 • Chuồng Gà & Lò Mổ • Kho 60 món',
  },
  {
    level: 2,
    expToNext: 220,
    title: 'Điền Chủ Chăm Chỉ',
    rewardGold: 170,
    rewardDiamonds: 3,
    rewardRep: 15,
    rewardItem: { id: 'invis_cloak', qty: 1 },
    unlocksText: 'Mở Ô Đất 4 • Dâu Tây & Heo • Đột Nhập & Phòng Thủ',
  },
  {
    level: 3,
    expToNext: 340,
    title: 'Thương Nhân Nông Sản',
    rewardGold: 260,
    rewardDiamonds: 4,
    rewardRep: 25,
    rewardItem: { id: 'guard_dog', qty: 1 },
    unlocksText: 'Mở Chuồng 2 & Bò Sữa • Bánh Ngô & Nước Dâu • 🐕 Chó Giữ Nhà',
  },
  {
    level: 4,
    expToNext: 480,
    title: 'Ông Trùm Trang Trại',
    rewardGold: 380,
    rewardDiamonds: 6,
    rewardRep: 40,
    rewardItem: { id: 'meat_decoy', qty: 1 },
    unlocksText: 'Mở Ô Đất 5 • Đào Tiên • Bít Tết & Combo Đặc Biệt',
  },
  {
    level: 5,
    expToNext: 650,
    title: 'Đại Gia Nông Nghiệp',
    rewardGold: 550,
    rewardDiamonds: 8,
    rewardRep: 60,
    rewardItem: { id: 'invis_cloak', qty: 2 },
    unlocksText: 'Mở Ô Đất 6 & Ngỗng Vàng • Dưa Hoàng Kim • Kho tối đa',
  },
];

export function getLevelConfig(lv = 0) {
  const safeLv = Math.max(0, Math.floor(Number(lv || 0)));
  if (safeLv < LEVEL_CONFIGS.length) return LEVEL_CONFIGS[safeLv];
  return {
    level: safeLv,
    expToNext: 650 + (safeLv - 5) * 240,
    title: `Đế Chế Farm Cấp ${safeLv}`,
    rewardGold: 500 + (safeLv - 5) * 150,
    rewardDiamonds: 6 + Math.floor((safeLv - 5) / 2),
    rewardRep: 50 + (safeLv - 5) * 20,
    rewardItem: { id: 'fertilizer', qty: 2 },
    unlocksText: 'Tăng uy tín thương nhân & danh vọng đế chế!',
  };
}

export function formatDurationSec(totalSec = 0) {
  const s = Math.max(0, Math.ceil(Number(totalSec || 0)));
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return m > 0 ? `${h}g ${m}p` : `${h}g`;
  }
  if (s >= 60) {
    const m = Math.floor(s / 60);
    const remS = s % 60;
    return remS > 0 && m < 10 ? `${m}p ${remS}s` : `${m}p`;
  }
  return `${s}s`;
}

export const FARM_CROPS = {
  sticky_rice: {
    id: 'sticky_rice',
    name: 'Lúa Nếp Thơm',
    icon: '🌾',
    seedCost: 18,
    sellPrice: 48,
    harvestQty: 2,
    growSeconds: 3600,
    exp: 36,
    minLevel: 0,
    minGardenLv: 1,
    color: '#facc15',
    tall: 0.72,
  },
  scallion: {
    id: 'scallion',
    name: 'Hành Lá Mỡ Hành',
    icon: '🧅',
    seedCost: 14,
    sellPrice: 38,
    harvestQty: 2,
    growSeconds: 3600,
    exp: 30,
    minLevel: 0,
    minGardenLv: 1,
    color: '#22c55e',
    tall: 0.6,
  },
  mung_bean: {
    id: 'mung_bean',
    name: 'Đậu Xanh Bùi',
    icon: '🫘',
    seedCost: 26,
    sellPrice: 66,
    harvestQty: 2,
    growSeconds: 4800,
    exp: 48,
    minLevel: 0,
    minGardenLv: 1,
    color: '#84cc16',
    tall: 0.64,
  },
  wheat: {
    id: 'wheat',
    name: 'Ngô Vàng',
    icon: '🌽',
    seedCost: 22,
    sellPrice: 56,
    harvestQty: 2,
    growSeconds: 4200,
    exp: 42,
    minLevel: 0,
    minGardenLv: 1,
    color: '#eab308',
    tall: 0.72,
  },
  carrot: {
    id: 'carrot',
    name: 'Cà Rốt Giòn',
    icon: '🥕',
    seedCost: 42,
    sellPrice: 115,
    harvestQty: 2,
    growSeconds: 5400,
    exp: 60,
    minLevel: 0,
    minGardenLv: 1,
    color: '#f97316',
    tall: 0.56,
  },
  strawberry: {
    id: 'strawberry',
    name: 'Dâu Tây Mọng',
    icon: '🍓',
    seedCost: 95,
    sellPrice: 245,
    harvestQty: 2,
    growSeconds: 7200,
    exp: 95,
    minLevel: 2,
    minGardenLv: 1,
    color: '#e11d48',
    tall: 0.62,
  },
  golden_peach: {
    id: 'golden_peach',
    name: 'Đào Tiên Hồng',
    icon: '🍑',
    seedCost: 210,
    sellPrice: 480,
    harvestQty: 2,
    growSeconds: 10800,
    exp: 150,
    minLevel: 4,
    minGardenLv: 2,
    color: '#fb7185',
    tall: 1.05,
  },
  diamond_melon: {
    id: 'diamond_melon',
    name: 'Dưa Hoàng Kim',
    icon: '🍈',
    seedCost: 420,
    sellPrice: 920,
    harvestQty: 2,
    growSeconds: 14400,
    exp: 240,
    minLevel: 5,
    minGardenLv: 3,
    color: '#10b981',
    tall: 0.78,
  },
};

export const FARM_ANIMALS = {
  chicken: {
    id: 'chicken',
    name: 'Gà Ta Mái Mơ',
    icon: '🐔',
    buyCost: 45,
    feedCostGold: 28,
    growSeconds: 7200,
    minLevel: 1,
    minBarnLv: 1,
    meatOnly: false,
    byproductId: 'egg',
    byproductName: 'Trứng Gà Sạch',
    byproductIcon: '🥚',
    byproductPrice: 95,
    byproductCooldownSec: 5400,
    slaughterProductId: 'roast_chicken',
    exp: 75,
    color: '#fef08a',
  },
  pig: {
    id: 'pig',
    name: 'Heo Hồng Lấy Thịt',
    icon: '🐷',
    buyCost: 185,
    feedCostGold: 55,
    growSeconds: 10800,
    minLevel: 2,
    minBarnLv: 1,
    meatOnly: true,
    byproductId: 'raw_pork',
    byproductName: 'Thịt Heo Tươi',
    byproductIcon: '🥩',
    byproductPrice: 310,
    byproductCooldownSec: 0,
    slaughterProductId: 'smoked_pork',
    exp: 145,
    color: '#fda4af',
  },
  cow: {
    id: 'cow',
    name: 'Bò Sữa Hà Lan',
    icon: '🐄',
    buyCost: 450,
    feedCostGold: 82,
    growSeconds: 14400,
    minLevel: 3,
    minBarnLv: 2,
    meatOnly: false,
    byproductId: 'fresh_milk',
    byproductName: 'Sữa Bò Tươi',
    byproductIcon: '🥛',
    byproductPrice: 280,
    byproductCooldownSec: 9000,
    slaughterProductId: 'wagyu_steak',
    exp: 190,
    color: '#f8fafc',
  },
  golden_goose: {
    id: 'golden_goose',
    name: 'Ngỗng Hoàng Kim',
    icon: '🦢',
    buyCost: 1350,
    feedCostGold: 165,
    growSeconds: 21600,
    minLevel: 5,
    minBarnLv: 3,
    meatOnly: false,
    byproductId: 'golden_egg',
    byproductName: 'Trứng Ngỗng Vàng',
    byproductIcon: '🪙',
    byproductPrice: 520,
    byproductCooldownSec: 14400,
    slaughterProductId: 'royal_goose',
    exp: 320,
    color: '#fde047',
  },
  sheep: {
    id: 'sheep',
    name: 'Cừu Bông Đáng Yêu',
    icon: '🐑',
    buyCost: 290,
    feedCostGold: 64,
    growSeconds: 10800,
    minLevel: 2,
    minBarnLv: 1,
    meatOnly: false,
    byproductId: 'wool',
    byproductName: 'Len Cừu Mềm',
    byproductIcon: '🧶',
    byproductPrice: 210,
    byproductCooldownSec: 7200,
    slaughterProductId: 'lamb_roast',
    exp: 135,
    color: '#fef3c7',
  },
  goat: {
    id: 'goat',
    name: 'Dê Núi Sạch',
    icon: '🐐',
    buyCost: 380,
    feedCostGold: 74,
    growSeconds: 12600,
    minLevel: 3,
    minBarnLv: 2,
    meatOnly: false,
    byproductId: 'goat_milk',
    byproductName: 'Sữa Dê Tươi',
    byproductIcon: '🥛',
    byproductPrice: 250,
    byproductCooldownSec: 7200,
    slaughterProductId: 'lamb_roast',
    exp: 160,
    color: '#e2e8f0',
  },
  bee: {
    id: 'bee',
    name: 'Tổ Ong Mật Vàng',
    icon: '🐝',
    buyCost: 190,
    feedCostGold: 20,
    growSeconds: 7200, // 2 tiếng
    minLevel: 2,
    minBarnLv: 1,
    meatOnly: false,
    byproductId: 'honey',
    byproductName: 'Mật Ong Hoa Đào',
    byproductIcon: '🍯',
    byproductPrice: 240,
    byproductCooldownSec: 5400, // 1 tiếng 30 phút
    slaughterProductId: 'bottled_honey',
    exp: 130,
    color: '#fbbf24',
  },
};

export const FARM_PRODUCTS = {
  // Phẩm vật gia súc
  egg: { id: 'egg', name: 'Trứng Gà Sạch', icon: '🥚', sellPrice: 95, category: 'byproduct' },
  raw_pork: { id: 'raw_pork', name: 'Thịt Heo Tươi', icon: '🥩', sellPrice: 310, category: 'meat' },
  truffle: { id: 'truffle', name: 'Nấm Truffle', icon: '🍄', sellPrice: 138, category: 'byproduct' },
  wool: { id: 'wool', name: 'Len Cừu Mềm', icon: '🧶', sellPrice: 170, category: 'byproduct' },
  fresh_milk: { id: 'fresh_milk', name: 'Sữa Bò Tươi', icon: '🥛', sellPrice: 220, category: 'byproduct' },
  goat_milk: { id: 'goat_milk', name: 'Sữa Dê Núi', icon: '🥛', sellPrice: 195, category: 'byproduct' },
  honey: { id: 'honey', name: 'Mật Ong Rừng', icon: '🍯', sellPrice: 185, category: 'byproduct' },
  golden_egg: { id: 'golden_egg', name: 'Trứng Vàng', icon: '🪙', sellPrice: 410, category: 'byproduct' },
  // Thành phẩm chế biến từ Lò Mổ
  roast_chicken: {
    id: 'roast_chicken',
    name: 'Gà Quay Mật Ong',
    icon: '🍗',
    sellPrice: 195,
    processSec: 40,
    sourceAnimal: 'chicken',
    category: 'meat',
  },
  smoked_pork: {
    id: 'smoked_pork',
    name: 'Ba Chỉ Hun Khói',
    icon: '🥓',
    sellPrice: 420,
    processSec: 55,
    sourceAnimal: 'pig',
    category: 'meat',
  },
  lamb_roast: {
    id: 'lamb_roast',
    name: 'Sườn Cừu Nướng Thảo Mộc',
    icon: '🍖',
    sellPrice: 560,
    processSec: 65,
    sourceAnimal: 'sheep',
    category: 'meat',
  },
  wagyu_steak: {
    id: 'wagyu_steak',
    name: 'Bít Tết Wagyu',
    icon: '🥩',
    sellPrice: 860,
    processSec: 80,
    sourceAnimal: 'cow',
    category: 'meat',
  },
  royal_goose: {
    id: 'royal_goose',
    name: 'Ngỗng Quay Hoàng Gia',
    icon: '🍖',
    sellPrice: 1580,
    processSec: 110,
    sourceAnimal: 'golden_goose',
    category: 'meat',
  },
  // Chuỗi chế biến thực phẩm (Phần VII GDD: Gạo/Ngô/Cà rốt/Dâu/Sữa/Thịt -> Món ăn giá trị cao)
  sticky_rice_corn: {
    id: 'sticky_rice_corn',
    name: 'Xôi Bắp Lúa Nếp',
    icon: '🍙',
    sellPrice: 145,
    processSec: 25,
    minLevel: 0,
    category: 'combo',
    ingredients: { sticky_rice: 1, wheat: 1 },
  },
  corn_bread: {
    id: 'corn_bread',
    name: 'Bánh Ngô Trứng Nướng',
    icon: '🥐',
    sellPrice: 245,
    processSec: 45,
    minLevel: 1,
    category: 'combo',
    ingredients: { wheat: 2, egg: 1 },
  },
  strawberry_juice: {
    id: 'strawberry_juice',
    name: 'Nước Ép Dâu Tươi',
    icon: '🧃',
    sellPrice: 460,
    processSec: 55,
    minLevel: 3,
    category: 'combo',
    ingredients: { strawberry: 2, carrot: 1 },
  },
  banh_chung: {
    id: 'banh_chung',
    name: 'Bánh Chưng Nhân Đỗ Thịt',
    icon: '🟩',
    sellPrice: 1280,
    processSec: 75,
    minLevel: 1,
    category: 'combo',
    ingredients: { sticky_rice: 2, mung_bean: 2, scallion: 1, smoked_pork: 1 },
  },
  tet_feast: {
    id: 'tet_feast',
    name: 'Mâm Cỗ Thịnh Soạn',
    icon: '🍱',
    sellPrice: 1080,
    processSec: 70,
    minLevel: 4,
    category: 'combo',
    ingredients: { wheat: 2, strawberry: 1, roast_chicken: 1 },
  },
  luxury_steak_set: {
    id: 'luxury_steak_set',
    name: 'Tiệc Bò Dâu Thượng Hạng',
    icon: '🍽️',
    sellPrice: 1850,
    processSec: 95,
    minLevel: 4,
    category: 'combo',
    ingredients: { wagyu_steak: 1, golden_peach: 1, fresh_milk: 1 },
  },
  // Dây chuyền chế biến từ Chăn nuôi (GDD 2.6: Sữa -> Bơ/Phô mai, Len -> Vải, Mật ong -> Đóng chai)
  butter: {
    id: 'butter',
    name: 'Bơ Sữa Tươi',
    icon: '🧈',
    sellPrice: 540,
    processSec: 50,
    minLevel: 2,
    category: 'combo',
    ingredients: { fresh_milk: 2 },
  },
  cheese: {
    id: 'cheese',
    name: 'Phô Mai Hoàng Kim',
    icon: '🧀',
    sellPrice: 680,
    processSec: 65,
    minLevel: 3,
    category: 'combo',
    ingredients: { fresh_milk: 2, egg: 1 },
  },
  fabric: {
    id: 'fabric',
    name: 'Vải Len Dệt Mịn',
    icon: '🧵',
    sellPrice: 440,
    processSec: 45,
    minLevel: 2,
    category: 'combo',
    ingredients: { wool: 2 },
  },
  bottled_honey: {
    id: 'bottled_honey',
    name: 'Mật Ong Hoa Đào Chai',
    icon: '🏺',
    sellPrice: 520,
    processSec: 48,
    minLevel: 2,
    category: 'combo',
    ingredients: { honey: 2 },
  },
};

export const FARM_WEATHER = {
  sunny: { id: 'sunny', label: '☀️ Nắng Ấm', desc: 'Thời tiết thuận lợi tiêu chuẩn', growMult: 1.0, fineBonus: 0 },
  rainy: { id: 'rainy', label: '🌧️ Mưa Xuân', desc: 'Tự làm ẩm đất • Cây mọc nhanh hơn 20%!', growMult: 0.8, fineBonus: 0.1 },
  breeze: { id: 'breeze', label: '🍃 Gió Mát', desc: 'Nông sản dễ đạt Hảo Hạng (+20% Fine/Premium)!', growMult: 0.95, fineBonus: 0.2 },
  storm: { id: 'storm', label: '⛈️ Bão Giông', desc: 'Cây chậm 35% • dễ dập nát mất 1 sản lượng nếu không tưới tiêu!', growMult: 1.35, fineBonus: -0.25 },
  drought: { id: 'drought', label: '🔥 Hạn Hán', desc: 'Khô hạn +50% thời gian • cây chưa tưới dễ mất chất & rớt giá!', growMult: 1.5, fineBonus: -0.3 },
};

export const MARKET_CONDITIONS = {
  normal: { id: 'normal', label: '⚖️ Ổn Định', costMult: 1.0, sellMult: 1.0, desc: 'Thị trường cân bằng.' },
  inflation: { id: 'inflation', label: '🔥 Bão Vật Giá', costMult: 1.45, sellMult: 1.05, desc: 'Vật tư & xây dựng tăng +45%!' },
  crash: { id: 'crash', label: '📉 Khủng Hoảng', costMult: 1.25, sellMult: 0.62, desc: 'Nông sản thô rớt giá -38%! Bán ngay dễ LỖ VỐN!' },
  boom: { id: 'boom', label: '📈 Sốt Giá', costMult: 1.15, sellMult: 1.3, desc: 'Thương lái thu mua +30%!' },
};

export const PLAYER_SPECIALTIES = {
  none: { id: 'none', name: 'Chưa Chuyên Môn', icon: '🌱', desc: 'Phát triển cân bằng mọi lĩnh vực.' },
  farmer: {
    id: 'farmer',
    name: 'Chuyên Nông Dân',
    icon: '🌾',
    desc: 'Cây trồng mọc nhanh -15% thời gian & +20% tỷ lệ nông sản Hảo Hạng/Thượng Hạng!',
  },
  rancher: {
    id: 'rancher',
    name: 'Chủ Trang Trại Chăn Nuôi',
    icon: '🐄',
    desc: 'Vật nuôi lớn/đẻ nhanh -20% & +20% giá bán sản phẩm chăn nuôi, chế biến!',
  },
  merchant: {
    id: 'merchant',
    name: 'Thương Nhân Vận Tải',
    icon: '💼',
    desc: 'Miễn 5% phí sàn Chợ Đôi Ta + Thưởng Hợp Đồng Xe Tải thêm +15% Vàng!',
  },
};

export const FARM_ITEMS = {
  fertilizer: {
    id: 'fertilizer',
    name: 'Thuốc Tăng Tốc 50%',
    icon: '⚡',
    cost: 45,
    minLevel: 0,
    desc: 'Rút ngắn ngay 50% thời gian lớn của 1 ô cây hoặc vật nuôi.',
  },
  guard_dog: {
    id: 'guard_dog',
    name: 'Chó Béc-giê Canh Vườn',
    icon: '🐕',
    cost: 90,
    minLevel: 2,
    desc: 'Bảo vệ nông trại khỏi trộm tay không (chặn 1 lần + phạt ngược 35g).',
  },
  mud_trap: {
    id: 'mud_trap',
    name: 'Bẫy Bùn & Chuông Báo',
    icon: '🔔',
    cost: 75,
    minLevel: 2,
    desc: 'Giăng bẫy bùn giữ chân kẻ trộm và kích hoạt chuông báo động tự động.',
  },
  meat_decoy: {
    id: 'meat_decoy',
    name: 'Xương Thịt Đánh Lạc Hướng',
    icon: '🍖',
    cost: 60,
    minLevel: 2,
    desc: 'Ném cho Chó canh nhà đối phương ăn để qua mặt an toàn!',
  },
  invis_cloak: {
    id: 'invis_cloak',
    name: 'Áo Choàng Tàn Hình (60s)',
    icon: '🫥',
    cost: 160,
    minLevel: 2,
    desc: 'Tàng hình 60 giây lẻn sang nhà đối phương (Lv.2+) chôm đồ chín!',
  },
  firework_paper: {
    id: 'firework_paper',
    name: 'Giấy Đỏ Chế Pháo',
    icon: '🧧',
    cost: 12,
    minLevel: 0,
    desc: 'Nguyên liệu chế pháo Tết (cũng rớt miễn phí khi thu hoạch cây!).',
  },
  firework_powder: {
    id: 'firework_powder',
    name: 'Thuốc Pháo Sắc Màu',
    icon: '✨',
    cost: 18,
    minLevel: 0,
    desc: 'Tạo tia sáng rực rỡ khi chế Pháo Hoa Tết (rớt từ chăn nuôi & nhiệm vụ!).',
  },
  animal_feed_pack: {
    id: 'animal_feed_pack',
    name: 'Túi Cám Gia Súc Tổng Hợp',
    icon: '🥣',
    cost: 14,
    minLevel: 0,
    desc: 'Cho mọi vật nuôi ăn ngay (hoặc tự sản xuất từ Ngô + Lúa tại Xưởng Thức Ăn).',
  },
  tractor: {
    id: 'tractor',
    name: 'Máy Cày & Gieo Hạt Mini',
    icon: '🚜',
    cost: 320,
    minLevel: 2,
    desc: 'Máy móc nông nghiệp: Giảm vĩnh viễn 20% thời gian cây trồng & tăng chất lượng nông sản!',
  },
  auto_sprinkler: {
    id: 'auto_sprinkler',
    name: 'Hệ Thống Tưới Tự Động',
    icon: '🚿',
    cost: 240,
    minLevel: 1,
    desc: 'Tự động tưới ẩm mỗi khi gieo hạt, tăng cơ hội đạt nông sản Hảo Hạng!',
  },
};

export const FIREWORK_RECIPES = {
  fw_heart: {
    id: 'fw_heart',
    style: 'heart',
    name: 'Pháo Hoa Trái Tim',
    icon: '💖',
    desc: 'Bắn chùm pháo hoa hình trái tim hồng lên màn hình cả 2 máy!',
    materials: { firework_paper: 2, firework_powder: 1 },
    rewardGold: 15,
    rewardRep: 8,
  },
  fw_dragon: {
    id: 'fw_dragon',
    style: 'dragon',
    name: 'Pháo Rồng Vàng Hoàng Kim',
    icon: '🐉',
    desc: 'Xoắn ốc ánh vàng rực rỡ gửi lời chúc thịnh vượng sang máy người yêu!',
    materials: { firework_paper: 2, firework_powder: 2 },
    cropNeed: { id: 'wheat', qty: 1 },
    rewardGold: 28,
    rewardRep: 14,
  },
  fw_string: {
    id: 'fw_string',
    style: 'firecracker',
    name: 'Pháo Dây Xác Hồng Đón Xuân',
    icon: '🧨',
    desc: 'Nổ dây liên hoàn sắc đỏ + mưa hoa đào chúc Tết cả 2 người!',
    materials: { firework_paper: 3, firework_powder: 2 },
    rewardGold: 22,
    rewardRep: 12,
  },
};

export const BUILDING_CONFIGS = {
  house: {
    id: 'house',
    name: 'Nhà Ở Chính',
    icon: '🏡',
    maxLevel: 7,
    levelNames: [
      'Nhà Gỗ Tân Thủ',
      'Nhà Gạch Mái Ngói',
      'Biệt Thự Hàng Rào Gỗ',
      'Biệt Thự Tường Đá',
      'Dinh Thự Pháo Đài',
      'Lâu Đài Thành Trì',
      'Cung Điện Hoàng Kim',
    ],
    upgradeCosts: [0, 320, 880, 2100, 4600, 8800, 15500],
    benefits: [
      'Nhà khởi đầu • Sức chứa kho chuẩn',
      '+55 Kho • Sân đá trước nhà',
      '+110 Kho • Hàng rào gỗ bảo vệ (+12% chặn trộm)',
      '+165 Kho • Tường rào đá bảo vệ (+22% chặn trộm)',
      '+220 Kho • Tường pháo đài + 2 tháp canh (+35% chặn trộm)',
      '+275 Kho • Lâu đài 4 tháp (+45% chặn trộm • -15% thời gian)',
      '+330 Kho • Cung điện Hoàng Kim (+60% chặn trộm • -25% thời gian!)',
    ],
  },
  garden: {
    id: 'garden',
    name: 'Khu Vườn Trồng',
    icon: '🌱',
    maxLevel: 7,
    levelNames: [
      'Vườn Đất Mộc',
      'Vườn Cà Rốt Xanh',
      'Vườn Cây Ăn Quả',
      'Vườn Hoàng Kim',
      'Vườn Nhà Kính',
      'Vườn Nhiệt Đới',
      'Vườn Thần Tiên',
    ],
    upgradeCosts: [0, 280, 760, 1800, 3900, 7400, 13200],
    benefits: [
      'Tốc độ chuẩn • Trồng Lúa, Ngô & Cà Rốt',
      'Tốc độ +15% • Mở khóa Đào Tiên 🍑',
      'Tốc độ +28% • Mở khóa Dưa Hoàng Kim 🍈',
      'Tốc độ +38% & 25% thu hoạch x2!',
      'Tốc độ +46% & 35% thu hoạch x2!',
      'Tốc độ +54% & +15% nông sản Thượng Hạng!',
      'Tốc độ +62% & 50% cơ hội thu hoạch x2!',
    ],
  },
  barn: {
    id: 'barn',
    name: 'Trang Trại Chăn Nuôi',
    icon: '🐄',
    maxLevel: 7,
    levelNames: [
      'Chuồng Nhỏ',
      'Chuồng Mái Đỏ',
      'Trang Trại Lớn',
      'Trang Trại Hoàng Kim',
      'Phân Khu Độc Quyền',
      'Hợp Tác Xã VIP',
      'Đế Chế Chăn Nuôi',
    ],
    upgradeCosts: [0, 340, 920, 2200, 4800, 9000, 16000],
    benefits: [
      'Chăn nuôi Gà & Heo cơ bản',
      'Mở Chuồng 3 • Tốc độ +15% • Mở Bò Sữa 🐄',
      'Mở Chuồng 4 • Tốc độ +25% • Mở Ngỗng Vàng 🦢',
      'Tốc độ +35% & giảm 30% phí thức ăn',
      'Tốc độ +45% & mở rộng đàn thú Chuồng VIP',
      'Tốc độ +52% & giảm 40% phí thức ăn',
      'Tốc độ +60% & tối đa sản lượng chăn nuôi!',
    ],
  },
  slaughterhouse: {
    id: 'slaughterhouse',
    name: 'Lò Mổ & Bếp Chế Biến',
    icon: '🔪',
    maxLevel: 7,
    levelNames: [
      'Bếp Sơ Chế',
      'Lò Mổ Gạch Đỏ',
      'Xưởng Thịt Sạch',
      'Bếp Thượng Hạng',
      'Nhà Máy Thực Phẩm',
      'Tổ Hợp 5 Sao',
      'Bếp Hoàng Gia',
    ],
    upgradeCosts: [0, 360, 980, 2350, 5100, 9600, 17000],
    benefits: [
      '1 khay chế biến • Mở Bánh Ngô, Gà Quay',
      '2 khay song song • Giá thịt +15%',
      '3 khay song song • Combo +30% giá',
      '4 khay song song • Tốc độ +38% & +45% giá bán!',
      '5 khay song song • Tốc độ +48% & +60% giá bán!',
      '5 khay song song • Tốc độ +56% & +75% giá bán!',
      '6 khay song song • Tốc độ +64% & +95% giá bán!',
    ],
  },
};

// Nhiệm Vụ Chính Dẫn Dắt Từ Level 0 (GDD Phần X.1 - nhận 1 lần theo tiến trình)
export const MAIN_STORY_QUESTS = [
  {
    id: 'mq_1_harvest',
    title: 'Bước Đầu Làm Nông: Thu hoạch 2 lần cây trồng',
    metric: 'harvestCount',
    target: 2,
    rewardGold: 85,
    rewardExp: 45,
    rewardDiamonds: 1,
    rewardRep: 5,
    rewardItem: { id: 'fertilizer', qty: 1 },
    rewardLabel: '+85💰 +45 XP +1💎 +1⚡',
  },
  {
    id: 'mq_2_sell',
    title: 'Khởi Nghiệp Thương Nhân: Bán hàng 2 lần (NPC hoặc Chợ)',
    metric: 'sellCount',
    target: 2,
    rewardGold: 110,
    rewardExp: 65,
    rewardDiamonds: 2,
    rewardRep: 10,
    rewardItem: null,
    rewardLabel: '+110💰 +65 XP +2💎 +10⭐',
  },
  {
    id: 'mq_3_cook',
    title: 'Xưởng Chế Biến: Nấu 1 món tại Lò Mổ / Bếp',
    metric: 'slaughterCount',
    target: 1,
    rewardGold: 150,
    rewardExp: 90,
    rewardDiamonds: 2,
    rewardRep: 15,
    rewardItem: { id: 'invis_cloak', qty: 1 },
    rewardLabel: '+150💰 +90 XP +2💎 +1🫥',
  },
  {
    id: 'mq_4_raid',
    title: 'Thử Thách Cạnh Tranh: Đột nhập chôm 1 món (từ Lv.2)',
    metric: 'raidCount',
    target: 1,
    rewardGold: 220,
    rewardExp: 120,
    rewardDiamonds: 4,
    rewardRep: 25,
    rewardItem: { id: 'guard_dog', qty: 1 },
    rewardLabel: '+220💰 +120 XP +4💎 +1🐕',
  },
];

// Nhiệm Vụ Hàng Ngày (Làm mới mỗi ngày theo GDD Phần X.2)
export const DAILY_FARM_QUESTS = [
  {
    id: 'dq_harvest_4',
    title: 'Chăm Vườn Hằng Ngày: Thu hoạch 4 cây trồng hôm nay',
    metric: 'harvestCount',
    target: 4,
    rewardGold: 100,
    rewardExp: 50,
    rewardDiamonds: 1,
    rewardRep: 8,
    rewardItem: { id: 'fertilizer', qty: 1 },
    rewardLabel: '+100💰 +50 XP +1💎 +1⚡',
  },
  {
    id: 'dq_feed_2',
    title: 'Chủ Trại Tận Tâm: Cho vật nuôi ăn 2 lần hôm nay',
    metric: 'feedCount',
    target: 2,
    rewardGold: 90,
    rewardExp: 45,
    rewardDiamonds: 1,
    rewardRep: 8,
    rewardItem: null,
    rewardLabel: '+90💰 +45 XP +1💎 +8⭐',
  },
  {
    id: 'dq_sell_3',
    title: 'Giao Thương Nhộn Nhịp: Bán 3 lượt hàng hôm nay',
    metric: 'sellCount',
    target: 3,
    rewardGold: 130,
    rewardExp: 65,
    rewardDiamonds: 2,
    rewardRep: 12,
    rewardItem: { id: 'invis_cloak', qty: 1 },
    rewardLabel: '+130💰 +65 XP +2💎 +1🫥',
  },
];

// Giữ export FARM_QUESTS tương thích ngược cho badge đếm nhiệm vụ
export const FARM_QUESTS = MAIN_STORY_QUESTS;

export const FARM_DECORATIONS = {
  flower_bed: { id: 'flower_bed', name: 'Bồn Hoa Hồng', icon: '🌹', costGold: 55, costDiamonds: 0 },
  wooden_fence: { id: 'wooden_fence', name: 'Hàng Rào Gỗ', icon: '🪵', costGold: 35, costDiamonds: 0 },
  peach_blossom_tree: { id: 'peach_blossom_tree', name: 'Cây Đào Tết', icon: '🌸', costGold: 95, costDiamonds: 0 },
  lantern_post: { id: 'lantern_post', name: 'Đèn Lồng Đỏ', icon: '🏮', costGold: 80, costDiamonds: 0 },
  windmill: { id: 'windmill', name: 'Cối Xay Gió Mini', icon: '🎐', costGold: 160, costDiamonds: 2 },
  love_bench: { id: 'love_bench', name: 'Ghế Hẹn Hò Đôi', icon: '🪑', costGold: 120, costDiamonds: 1 },
};

// Danh mục toàn bộ Công Trình & Cảnh Quan người chơi tự xây (có thời gian thi công thực tế)
export const FARM_STRUCTURES = {
  barn: { id: 'barn', spriteId: 'kho_chua', name: 'Chuồng Gia Súc', costGold: 95, buildTimeSec: 60, minLevel: 0, limit: 1, category: 'production', unlocksBuilding: 'barn', benefit: 'Mở khu nuôi Gà, Heo, Cừu, Bò, Ngỗng' },
  slaughterhouse: { id: 'slaughterhouse', spriteId: 'lo_mo', name: 'Lò Mổ & Bếp Chế Biến', costGold: 185, buildTimeSec: 90, minLevel: 1, limit: 1, category: 'production', unlocksBuilding: 'slaughterhouse', benefit: 'Mở dây chuyền làm thịt, bánh & combo' },
  bakery: { id: 'bakery', spriteId: 'lo_banh', name: 'Tiệm Bánh Ngọt Nông Trại', costGold: 320, buildTimeSec: 110, minLevel: 1, limit: 1, category: 'production', benefit: 'Chạm mở Bếp & giảm 10% thời gian nấu ăn' },
  banh_chung_pot: { id: 'banh_chung_pot', spriteId: 'mam_co_tet', name: 'Nồi Bánh Chưng Đôi Ta', costGold: 85, buildTimeSec: 30, minLevel: 0, limit: 1, category: 'couple', benefit: 'Co-op 2 máy cùng nấu Bánh Chưng Hoàng Kim & châm củi!' },
  firework_workshop: { id: 'firework_workshop', spriteId: 'xuong_phao', name: 'Xưởng Chế Pháo Tết', costGold: 110, buildTimeSec: 45, minLevel: 0, limit: 1, category: 'couple', benefit: 'Chế pháo Trái Tim / Rồng Vàng & đốt đồng bộ cả 2 máy!' },
  couple_swing: { id: 'couple_swing', spriteId: 'tinh_iu', name: 'Xích Đu Hẹn Hò Đôi', costGold: 165, buildTimeSec: 45, minLevel: 0, minIntimacy: 20, limit: 2, category: 'couple', benefit: 'Mở khóa ở 20💖 Ăn Ý • Xích đu hoa hồng chuyển động!' },
  couple_gazebo: { id: 'couple_gazebo', spriteId: 'giai_tri', name: 'Chòi Gỗ Hẹn Hò Bên Sông', costGold: 240, buildTimeSec: 90, minLevel: 0, minIntimacy: 40, limit: 1, category: 'couple', benefit: 'Mở khóa ở 40💖 Ăn Ý • Thắp sáng đèn lồng lãng mạn!' },
  fountain: { id: 'fountain', spriteId: 'dai_phun_nuoc', name: 'Đài Phun Nước Đôi Ta', costGold: 290, buildTimeSec: 80, minLevel: 1, limit: 2, category: 'couple', benefit: '+15⭐ Danh tiếng • Điểm check-in lãng mạn' },
  koi_pond: { id: 'koi_pond', spriteId: 'ho_ca_koi', name: 'Hồ Cá Koi Hoa Sen', costGold: 360, buildTimeSec: 95, minLevel: 2, limit: 2, category: 'deco', benefit: '+12⭐ Danh tiếng • Đèn tre tỏa sáng ban đêm' },
  shop_stall: { id: 'shop_stall', spriteId: 'cua_hang', name: 'Sạp Bán Hàng Đôi Ta', costGold: 95, buildTimeSec: 40, minLevel: 0, limit: 1, category: 'economy', benefit: 'Chạm mở Chợ • +5⭐ Danh tiếng khi xây' },
  tool_shed: { id: 'tool_shed', spriteId: 'kho_nong', name: 'Nhà Kho Nông Cụ', costGold: 220, buildTimeSec: 75, minLevel: 1, limit: 1, category: 'economy', bonusStorage: 45, benefit: 'Tăng thêm +45 sức chứa Kho hàng!' },
  silo: { id: 'silo', spriteId: 'coi_xay', name: 'Tháp Chứa Lúa Silo', costGold: 340, buildTimeSec: 110, minLevel: 2, limit: 1, category: 'economy', bonusStorage: 60, benefit: 'Tăng thêm +60 sức chứa Kho hàng!' },
  well: { id: 'well', spriteId: 'gieng', name: 'Giếng Nước Tưới Tiêu', costGold: 90, buildTimeSec: 35, minLevel: 0, limit: 1, category: 'utility', benefit: 'Giảm 10% thời gian cây mọc khi đặt trên sân' },
  windmill: { id: 'windmill', spriteId: 'nong_truong', name: 'Cối Xay Gió Nông Trường', costGold: 380, buildTimeSec: 120, minLevel: 2, limit: 1, category: 'production', benefit: 'Tăng tốc chế biến bếp thêm 15%' },
  feed_mill: { id: 'feed_mill', spriteId: 'coi_xay', name: 'Nhà Máy Thức Ăn Gia Súc', costGold: 240, buildTimeSec: 70, minLevel: 1, limit: 1, category: 'production', benefit: 'Ép 2 Ngô + 1 Lúa thành 3 Túi Cám cho thú ăn!' },
  truck_depot: { id: 'truck_depot', spriteId: 'cua_hang', name: 'Trạm Xe Tải Giao Hàng', costGold: 290, buildTimeSec: 80, minLevel: 1, limit: 1, category: 'economy', benefit: '+12% Vàng thưởng khi giao Hợp Đồng Xe Tải!' },
  generator: { id: 'generator', spriteId: 'may_phat', name: 'Trạm Phát Điện', costGold: 380, buildTimeSec: 120, minLevel: 2, limit: 1, category: 'utility', benefit: 'Cung cấp điện sáng rực cho đèn ban đêm' },
  villa_house: { id: 'villa_house', spriteId: 'nha_vua', name: 'Biệt Thự Sân Vườn', costGold: 620, buildTimeSec: 85, minLevel: 4, limit: 2, category: 'couple', bonusStorage: 45, benefit: 'Xây thêm nhà nghỉ dưỡng (+45 Kho • +12⭐ Danh tiếng)' },
  mansion_house: { id: 'mansion_house', spriteId: 'nha_lon', name: 'Dinh Thự Đế Chế', costGold: 1450, buildTimeSec: 120, minLevel: 8, limit: 1, category: 'couple', bonusStorage: 90, benefit: 'Dinh thự nguy nga cho cặp đôi đại gia (+90 Kho • +25⭐)' },
  warehouse_hub: { id: 'warehouse_hub', spriteId: 'kho_nong', name: 'Trung Tâm Kho Vận', costGold: 780, buildTimeSec: 90, minLevel: 6, limit: 1, category: 'economy', bonusStorage: 110, benefit: 'Kho tổng công suất lớn (+110 sức chứa Kho!)' },
  mgmt_office: { id: 'mgmt_office', spriteId: 'nha_vua', name: 'Văn Phòng Quản Lý', costGold: 920, buildTimeSec: 120, minLevel: 10, limit: 1, category: 'economy', benefit: 'Mở rộng quy mô tuyển dụng Nông dân & Quản gia (Lv.10+)' },
  mailbox: { id: 'mailbox', spriteId: 'hom_thu', name: 'Hộp Thư Nông Trại', costGold: 30, buildTimeSec: 25, minLevel: 0, limit: 1, category: 'couple', benefit: '+5⭐ Danh tiếng • Điểm nhận thư tình yêu' },
  love_gate: { id: 'love_gate', spriteId: 'le_duong', name: 'Lễ Đường Hoa Hồng', costGold: 130, buildTimeSec: 100, minLevel: 1, limit: 1, category: 'couple', benefit: 'Sân khấu thảm đỏ tổ chức Đám Cưới Thành Thân!' },
  welcome_arch: { id: 'welcome_arch', spriteId: 'cong_tinh_yeu', name: 'Cổng Chào Tình Yêu', costGold: 95, buildTimeSec: 65, minLevel: 0, limit: 1, category: 'couple', benefit: '+8⭐ Danh tiếng • Cổng gỗ đón khách đầu ngõ' },
  wedding_cake_table: { id: 'wedding_cake_table', spriteId: 'banh_cuoi', name: 'Bàn Tiệc Bánh Cưới', costGold: 120, buildTimeSec: 50, minLevel: 1, limit: 2, category: 'couple', benefit: '+10⭐ Danh tiếng • Bánh kem 3 tầng lãng mạn' },
  peach_tree_tet: { id: 'peach_tree_tet', spriteId: 'hoa_dao', name: 'Cây Đào Tết Lì Xì', costGold: 75, buildTimeSec: 30, minLevel: 0, limit: 8, category: 'deco', benefit: 'Cây đào nở hoa hồng rực đón Tết & Thành Thân' },
  campfire: { id: 'campfire', spriteId: 'giai_tri', name: 'Góc Hẹn Hò Lửa Trại', costGold: 115, buildTimeSec: 55, minLevel: 1, limit: 2, category: 'couple', benefit: 'Tỏa sáng ban đêm & +8⭐ Danh tiếng' },
  flower_cart: { id: 'flower_cart', spriteId: 'tinh_iu', name: 'Xe Hoa Trang Trí', costGold: 150, buildTimeSec: 60, minLevel: 2, limit: 2, category: 'couple', benefit: '+12⭐ Danh tiếng • Tuyệt đẹp ngày cưới' },
  street_lamp: { id: 'street_lamp', spriteId: 'den_duong', name: 'Đèn Đường Cổ Điển', costGold: 35, buildTimeSec: 20, minLevel: 0, limit: 8, category: 'deco', benefit: 'Phát ánh sáng vàng ấm vào ban đêm' },
  power_pole: { id: 'power_pole', spriteId: 'dien', name: 'Cột Đèn Điện Lớn', costGold: 45, buildTimeSec: 25, minLevel: 1, limit: 4, category: 'deco', benefit: 'Vầng sáng rộng thắp sáng đường làng' },
  signpost: { id: 'signpost', spriteId: 'chi_duong', name: 'Biển Chỉ Đường', costGold: 25, buildTimeSec: 15, minLevel: 0, limit: 4, category: 'deco', benefit: 'Trang trí ngã tư nông trại' },
  fence: { id: 'fence', spriteId: 'cong', name: 'Hàng Rào Gỗ', costGold: 20, buildTimeSec: 15, minLevel: 0, limit: 12, category: 'deco', benefit: 'Quây vườn hoa hoặc bãi chăn nuôi' },
  hay_bale: { id: 'hay_bale', spriteId: 'rom', name: 'Đống Rơm Vàng', costGold: 20, buildTimeSec: 15, minLevel: 0, limit: 8, category: 'deco', benefit: 'Phụ kiện trang trại ấm cúng' },
  tree: { id: 'tree', spriteId: 'cay', name: 'Cây Xanh Bóng Mát', costGold: 30, buildTimeSec: 20, minLevel: 0, limit: 14, category: 'deco', benefit: 'Tạo bóng râm tự nhiên cho đảo nông trại' },
};

// Hệ thống Thuê Nông Dân Làm Thuê (Mở khóa từ Level 3+: Chủ trại lên kế hoạch kinh doanh!)
export const FARM_WORKERS = {
  farmer: {
    tier: 'farmer',
    name: 'Bác Hai Cần Cù',
    icon: '👨‍🌾',
    minLevel: 3,
    costGold: 180,
    durationSec: 420, // 7 phút làm việc liên tục
    desc: 'Tự động thu hoạch cây chín vào kho & tự động gieo lại giống cây theo kế hoạch kinh doanh bạn chọn.',
  },
  manager: {
    tier: 'manager',
    name: 'Cô Tư Quản Gia',
    icon: '👩‍🌾',
    minLevel: 4,
    costGold: 280,
    durationSec: 600, // 10 phút quản lý toàn diện
    desc: 'Tự động trồng/thu mọi ô đất + tự cho vật nuôi ăn & thu trứng, sữa, len vào kho để bạn tập trung buôn bán!',
  },
};

export const FARM_MANAGEMENT_UNLOCK_LEVEL = 10;

export const LAND_EXPANSION_TIERS = [
  {
    tier: 0,
    name: 'Khu Đất Khởi Nghiệp (14×14)',
    gridSize: 14,
    minLevel: 0,
    costGold: 0,
    costDiamonds: 0,
    bonusStorage: 0,
    extraPlots: 0,
    extraBarns: 0,
    desc: 'Bản đồ tiêu chuẩn ban đầu dành cho cặp đôi.',
  },
  {
    tier: 1,
    name: 'Vùng Đất Mới Phía Đông (18×18)',
    gridSize: 18,
    minLevel: 3,
    costGold: 220,
    costDiamonds: 0,
    bonusStorage: 40,
    extraPlots: 2,
    extraBarns: 1,
    desc: 'Bản đồ 18×18 • +2 Ô Đất (7, 8) • +1 Ô Chuồng • Xây thêm nhiều nhà',
  },
  {
    tier: 2,
    name: 'Cánh Đồng Trù Phú (22×22)',
    gridSize: 22,
    minLevel: 6,
    costGold: 480,
    costDiamonds: 2,
    bonusStorage: 75,
    extraPlots: 4,
    extraBarns: 1,
    desc: 'Bản đồ 22×22 • +4 Ô Đất (9, 10) • +75 Kho • Xây cụm nhiều nhà',
  },
  {
    tier: 3,
    name: 'Đế Chế Nông Nghiệp Rộng Lớn (26×26)',
    gridSize: 26,
    minLevel: 10,
    costGold: 950,
    costDiamonds: 5,
    bonusStorage: 140,
    extraPlots: 6,
    extraBarns: 2,
    desc: 'Bản đồ khổng lồ 26×26 • Đủ 12 Ô Đất & 6 Ô Chuồng • Tự do xây nhiều biệt thự & nhà máy!',
  },
];

export function getMapGridSize(landTier = 0) {
  const t = Math.max(0, Math.min(LAND_EXPANSION_TIERS.length - 1, Math.floor(Number(landTier || 0))));
  return LAND_EXPANSION_TIERS[t].gridSize;
}

export function getEffectiveStructureLimit(structureId, playerLevel = 0, landTier = 0) {
  const cfg = FARM_STRUCTURES[structureId];
  if (!cfg) return 10;
  // Mọi công trình/nhà đều được xây nhiều lần từ Level 0; mở rộng map & lên cấp tăng thêm giới hạn!
  const baseLimit = Math.max(10, Number(cfg.limit || 10));
  const lv = Math.max(0, Number(playerLevel || 0));
  const tier = Math.max(0, Number(landTier || 0));
  const lvBonus = lv >= 12 ? 6 : lv >= 8 ? 4 : lv >= 4 ? 2 : 0;
  return baseLimit + tier * 4 + lvBonus;
}

export const MANAGEMENT_LEVEL_TIERS = [
  { minLevel: 10, farmers: 2, managers: 1, label: 'Mở khóa Văn phòng, thuê tối đa 2 Nông dân & 1 Quản gia' },
  { minLevel: 15, farmers: 4, managers: 1, label: 'Tăng giới hạn lên 4 Nông dân' },
  { minLevel: 20, farmers: 6, managers: 1, label: 'Tăng lên 6 Nông dân & tối ưu chuỗi sản xuất' },
  { minLevel: 25, farmers: 7, managers: 2, label: 'Mở khóa nhân sự chuyên môn cao (2 Quản gia)' },
  { minLevel: 30, farmers: 8, managers: 2, label: 'Quy mô Đế Chế: tối đa 8 Nông dân & 2 Quản gia' },
];

export function getStaffCapacity(playerLevel = 0, officeLv = 1, placedStructures = [], nowMs = Date.now()) {
  const lv = Number(playerLevel || 0);
  if (lv < FARM_MANAGEMENT_UNLOCK_LEVEL) {
    return { unlocked: false, farmers: 0, managers: 0, hasOffice: false };
  }
  const hasOffice = (placedStructures || []).some(
    (s) => s.structureId === 'mgmt_office' && (!s.buildReadyAt || s.buildReadyAt <= nowMs)
  );
  let farmers = 2;
  let managers = 1;
  if (lv >= 30) {
    farmers = 8;
    managers = 2;
  } else if (lv >= 25) {
    farmers = 7;
    managers = 2;
  } else if (lv >= 20) {
    farmers = 6;
  } else if (lv >= 15) {
    farmers = 4;
  }
  const officeBonus = hasOffice ? Math.max(1, Number(officeLv || 1)) : 0;
  return {
    unlocked: true,
    hasOffice,
    farmers: farmers + officeBonus,
    managers,
  };
}

export const BUSINESS_MODELS = {
  agriculture: {
    id: 'agriculture',
    name: 'Mô hình A – Nông Nghiệp',
    icon: '🌾',
    switchCost: 0,
    focusLabel: 'Ngô, Lúa nếp, Cà rốt, Dâu tây',
    pros: 'Dễ bắt đầu • Không cần nhiều chuồng • Sản lượng lớn',
  },
  livestock: {
    id: 'livestock',
    name: 'Mô hình B – Chăn Nuôi',
    icon: '🐄',
    switchCost: 45,
    focusLabel: 'Trứng, Sữa bò/dê, Len, Mật ong & Thịt',
    pros: 'Nguồn thu đều đặn theo chu kỳ • Phù hợp chế biến cao cấp',
  },
  integrated: {
    id: 'integrated',
    name: 'Mô hình C – Trang Trại Tổng Hợp',
    icon: '🏭',
    switchCost: 80,
    focusLabel: 'Tự trồng cám -> Chăn nuôi -> Nhà máy chế biến',
    pros: 'Tự chủ nguyên liệu • Đa dạng nguồn thu & nhiều nhà thu mua',
  },
};

export const AUTOMATION_MODES = {
  manual: {
    id: 'manual',
    name: 'Chế độ 1 – Thủ Công',
    icon: '🖐️',
    desc: 'Người chơi tự gieo trồng, cho ăn & bán hàng. Nhân viên chỉ đứng chờ lệnh trực tiếp.',
  },
  managed: {
    id: 'managed',
    name: 'Chế độ 2 – Có Quản Lý',
    icon: '📋',
    desc: 'Quản gia phân công Nông dân gieo trồng theo % đất & thu hoạch vào kho. Bạn tự quyết bán hàng.',
  },
  policy: {
    id: 'policy',
    name: 'Chế độ 3 – Tự Động Theo Chính Sách',
    icon: '⚙️',
    desc: 'Quản gia điều hành từ gieo trồng, dự trữ thức ăn tới bán cho nhà thu mua ưu tiên trong ngân sách!',
  },
};

export const STAFF_PROFILES_POOL = [
  { key: 'an', name: 'An', role: 'farmer', skill: 'farming', efficiency: 80, dailyWage: 45, hireFee: 90, avatarSprite: 'nam', minLevel: 10 },
  { key: 'binh', name: 'Bình', role: 'farmer', skill: 'ranching', efficiency: 75, dailyWage: 42, hireFee: 85, avatarSprite: 'nam', minLevel: 10 },
  { key: 'chi', name: 'Chi', role: 'farmer', skill: 'farming', efficiency: 65, dailyWage: 35, hireFee: 70, avatarSprite: 'nu', minLevel: 10 },
  { key: 'linh', name: 'Linh', role: 'farmer', skill: 'ranching', efficiency: 88, dailyWage: 55, hireFee: 115, avatarSprite: 'nu', minLevel: 15 },
  { key: 'khoa', name: 'Khoa', role: 'farmer', skill: 'farming', efficiency: 94, dailyWage: 68, hireFee: 150, avatarSprite: 'nam', minLevel: 25 },
  { key: 'minh', name: 'Minh', role: 'manager', skill: 'management', efficiency: 85, dailyWage: 85, hireFee: 180, avatarSprite: 'chu_re', minLevel: 10 },
  { key: 'ngoc', name: 'Ngọc', role: 'manager', skill: 'management', efficiency: 95, dailyWage: 110, hireFee: 240, avatarSprite: 'co_dau', minLevel: 25 },
];

export function generateRecruitCandidates(seedStr = '', playerLevel = 10) {
  const s = seedStr || new Date().toISOString().slice(0, 10);
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) % 997;
  return STAFF_PROFILES_POOL.map((p, idx) => ({
    uid: `cand_${p.key}_${hash + idx}`,
    name: p.name,
    avatarSprite: p.avatarSprite,
    role: p.role,
    skill: p.skill,
    efficiency: p.efficiency,
    dailyWage: p.dailyWage,
    hireFee: p.hireFee,
    minLevel: playerLevel >= 0 ? p.minLevel : p.minLevel,
  }));
}

export const NPC_BUYERS = {
  mai: {
    id: 'mai',
    name: 'Bà Mai',
    roleTitle: 'Thương Lái Nông Sản',
    avatar: '👩‍🌾',
    businessType: 'Thu mua nông sản phổ thông',
    wants: ['wheat', 'sticky_rice', 'mung_bean', 'scallion', 'carrot', 'strawberry'],
    demandMult: 1.06,
    minQuality: 'normal',
    acceptsBulk: false,
    desc: 'Mua thường xuyên mọi cấp chất lượng với giá ổn định, rất hợp cho người trồng trọt.',
  },
  thanh: {
    id: 'thanh',
    name: 'Ông Thành',
    roleTitle: 'Nhà Cung Cấp Nguyên Liệu Cám',
    avatar: '🧔',
    businessType: 'Thu mua ngũ cốc số lượng lớn',
    wants: ['wheat', 'sticky_rice', 'mung_bean'],
    demandMult: 0.96,
    minQuality: 'normal',
    acceptsBulk: true,
    desc: 'Chuyên nhập số lượng lớn và hợp đồng dài hạn để chế biến thức ăn gia súc.',
  },
  anh_minh: {
    id: 'anh_minh',
    name: 'Anh Minh',
    roleTitle: 'Chủ Nhà Hàng Phố Cổ',
    avatar: '👨‍🍳',
    businessType: 'Thu mua thực phẩm tươi & thịt ngon',
    wants: ['egg', 'fresh_milk', 'goat_milk', 'roast_chicken', 'smoked_pork', 'wagyu_steak', 'carrot', 'strawberry'],
    demandMult: 1.18,
    minQuality: 'fine',
    acceptsBulk: false,
    desc: 'Ưu tiên nông sản Hảo Hạng / Thượng Hạng và thực phẩm chăn nuôi với giá cực tốt!',
  },
  hanh: {
    id: 'hanh',
    name: 'Cô Hạnh',
    roleTitle: 'Chủ Tiệm Bánh Hoa Mai',
    avatar: '🧁',
    businessType: 'Thu mua nguyên liệu làm bánh',
    wants: ['wheat', 'egg', 'fresh_milk', 'butter', 'corn_bread'],
    demandMult: 1.14,
    minQuality: 'normal',
    acceptsBulk: true,
    desc: 'Đặt hàng theo chu kỳ ổn định và thưởng thêm Gold nếu giao đúng hạn.',
  },
  phuc: {
    id: 'phuc',
    name: 'Ông Phúc',
    roleTitle: 'Chủ Xưởng Dệt Lụa',
    avatar: '🧵',
    businessType: 'Thu mua len & vải dệt',
    wants: ['wool', 'fabric'],
    demandMult: 1.2,
    minQuality: 'normal',
    acceptsBulk: true,
    desc: 'Nhận đơn hàng lớn về len cừu & vải dệt mịn cho xưởng may mặc.',
  },
  lan: {
    id: 'lan',
    name: 'Cô Lan',
    roleTitle: 'Quản Lý Siêu Thị GreenMart',
    avatar: '🛒',
    businessType: 'Siêu thị phân phối đa ngành',
    wants: ['strawberry', 'diamond_melon', 'egg', 'fresh_milk', 'cheese', 'bottled_honey', 'tet_feast'],
    demandMult: 1.22,
    minQuality: 'fine',
    acceptsBulk: true,
    desc: 'Đơn hàng lớn, đa dạng hàng hóa và thưởng hậu hĩnh cho đối tác có uy tín cao!',
  },
  hai: {
    id: 'hai',
    name: 'Ông Hải',
    roleTitle: 'Thương Nhân Tự Do',
    avatar: '🎩',
    businessType: 'Thu mua hàng tồn kho nhanh',
    wants: ['all'],
    demandMult: 0.92,
    minQuality: 'normal',
    acceptsBulk: true,
    desc: 'Mua mọi loại nông sản và hàng tồn kho số lượng lớn để giải phóng kho nhanh chóng!',
  },
};

export function calculateNpcBuyerPrice(goodId, buyerId, quality = 'normal', trustPoints = 0) {
  const info = getFarmGoodInfo(goodId);
  const buyer = NPC_BUYERS[buyerId] || NPC_BUYERS.mai;
  const basePrice = Math.max(5, Number(info.sellPrice || 20));
  const wantsMatch = buyer.wants.includes('all') || buyer.wants.includes(goodId);
  const demandFactor = wantsMatch ? buyer.demandMult : 0.78;
  const qualityFactor = quality === 'premium' ? 1.55 : quality === 'fine' ? 1.22 : 1.0;
  const trustFactor = Math.min(1.25, 1 + Math.floor(Math.max(0, trustPoints) / 25) * 0.05);
  const raw = Math.round(basePrice * demandFactor * qualityFactor * trustFactor);
  // Chống lạm phát: kẹp giá trong [0.75x .. 2.25x] giá cơ bản
  return Math.max(Math.round(basePrice * 0.75), Math.min(Math.round(basePrice * 2.25), raw));
}

export function generateSupplyContracts(seedStr = '', nowMs = Date.now()) {
  const s = seedStr || new Date().toISOString().slice(0, 10);
  const oneDayMs = 30 * 60 * 1000;
  return [
    {
      uid: `sc_hanh_${s}`,
      buyerId: 'hanh',
      buyerName: 'Cô Hạnh (Tiệm Bánh)',
      goodId: 'wheat',
      qty: 12,
      deliveredQty: 0,
      priceEach: calculateNpcBuyerPrice('wheat', 'hanh', 'normal', 0),
      bonusGold: 120,
      minQuality: 'normal',
      expiresAt: nowMs + oneDayMs * 3,
      status: 'open',
      acceptedBy: null,
    },
    {
      uid: `sc_thanh_${s}`,
      buyerId: 'thanh',
      buyerName: 'Ông Thành (Cám Gia Súc)',
      goodId: 'sticky_rice',
      qty: 16,
      deliveredQty: 0,
      priceEach: calculateNpcBuyerPrice('sticky_rice', 'thanh', 'normal', 0),
      bonusGold: 150,
      minQuality: 'normal',
      expiresAt: nowMs + oneDayMs * 3,
      status: 'open',
      acceptedBy: null,
    },
    {
      uid: `sc_minh_${s}`,
      buyerId: 'anh_minh',
      buyerName: 'Anh Minh (Nhà Hàng)',
      goodId: 'egg',
      qty: 6,
      deliveredQty: 0,
      priceEach: calculateNpcBuyerPrice('egg', 'anh_minh', 'fine', 0),
      bonusGold: 180,
      minQuality: 'normal',
      expiresAt: nowMs + oneDayMs * 2,
      status: 'open',
      acceptedBy: null,
    },
    {
      uid: `sc_phuc_${s}`,
      buyerId: 'phuc',
      buyerName: 'Ông Phúc (Xưởng Dệt)',
      goodId: 'wool',
      qty: 5,
      deliveredQty: 0,
      priceEach: calculateNpcBuyerPrice('wool', 'phuc', 'normal', 0),
      bonusGold: 220,
      minQuality: 'normal',
      expiresAt: nowMs + oneDayMs * 3,
      status: 'open',
      acceptedBy: null,
    },
    {
      uid: `sc_lan_${s}`,
      buyerId: 'lan',
      buyerName: 'Cô Lan (GreenMart)',
      goodId: 'strawberry',
      qty: 6,
      deliveredQty: 0,
      priceEach: calculateNpcBuyerPrice('strawberry', 'lan', 'fine', 0),
      bonusGold: 300,
      minQuality: 'normal',
      expiresAt: nowMs + oneDayMs * 3,
      status: 'open',
      acceptedBy: null,
    },
  ];
}

export const WEDDING_GOAL_DIAMONDS = 25;

export const WEDDING_THEMES = {
  royal_red: { id: 'royal_red', name: 'Đỏ Son Truyền Thống', icon: '🧧', carpetTop: '#fb7185', carpetMid: '#e11d48', carpetBot: '#9f1239' },
  sakura_pink: { id: 'sakura_pink', name: 'Vườn Đào Mộng Mơ', icon: '🌸', carpetTop: '#fbcfe8', carpetMid: '#ec4899', carpetBot: '#be185d' },
  golden_empire: { id: 'golden_empire', name: 'Hoàng Gia Kim Cương', icon: '👑', carpetTop: '#fef08a', carpetMid: '#eab308', carpetBot: '#a16207' },
};

export const WEDDING_RING_TIERS = [
  { level: 1, name: 'Nhẫn Bạc Giao Duyên', icon: '💍', costDiamonds: 0, sellBonusPct: 10, upkeepDiscount: 0, growSpeedBonus: 0, fineBonus: 0, desc: '+10% giá bán mọi nông sản & mở Tiệc Mừng Hỷ' },
  { level: 2, name: 'Nhẫn Vàng Phu Thê', icon: '💛', costDiamonds: 6, sellBonusPct: 15, upkeepDiscount: 0.15, growSpeedBonus: 0, fineBonus: 0, desc: '+15% giá bán • Giảm 15% thuế bảo trì trang trại' },
  { level: 3, name: 'Nhẫn Ngọc Bích Uyên Ương', icon: '💚', costDiamonds: 12, sellBonusPct: 20, upkeepDiscount: 0.2, growSpeedBonus: 0.08, fineBonus: 0.15, desc: '+20% giá bán • +15% tỷ lệ Hảo Hạng & +8% tốc độ' },
  { level: 4, name: 'Nhẫn Hồng Ngọc Bất Diệt', icon: '💖', costDiamonds: 20, sellBonusPct: 28, upkeepDiscount: 0.25, growSpeedBonus: 0.15, fineBonus: 0.2, desc: '+28% giá bán • Giảm 15% thời gian trồng & nuôi!' },
  { level: 5, name: 'Nhẫn Kim Cương Trăm Năm', icon: '💎', costDiamonds: 35, sellBonusPct: 38, upkeepDiscount: 0.35, growSpeedBonus: 0.22, fineBonus: 0.28, desc: '+38% giá bán toàn diện • Hào quang Đế Chế vĩnh cửu!' },
];

export function getWeddingBuffs(wedding) {
  if (!wedding || !wedding.married) {
    return { level: 0, name: 'Chưa kết hôn', icon: '💍', sellMult: 1, upkeepMult: 1, growMult: 1, fineBonus: 0 };
  }
  const rLv = Math.max(1, Math.min(5, Number(wedding.ringLevel || 1)));
  const tier = WEDDING_RING_TIERS[rLv - 1] || WEDDING_RING_TIERS[0];
  return {
    level: rLv,
    name: tier.name,
    icon: tier.icon,
    sellMult: 1 + tier.sellBonusPct / 100,
    upkeepMult: Math.max(0.5, 1 - tier.upkeepDiscount),
    growMult: Math.max(0.65, 1 - tier.growSpeedBonus),
    fineBonus: tier.fineBonus,
  };
}

export const COUPLE_LANDMARKS = [
  { pageId: 'home', title: 'Đài Đếm Ngày Yêu', short: 'Đếm Ngày', icon: '💖', gx: 1, gy: 1, color: '#f43f5e' },
  { pageId: 'locket', title: 'Tiệm Ảnh Locket', short: 'Locket', icon: '📸', gx: 12, gy: 1, color: '#ec4899' },
  { pageId: 'wishes', title: 'Đồi Pháo Hoa Tết', short: 'Pháo Hoa', icon: '🎆', gx: 12, gy: 4, color: '#f59e0b' },
  { pageId: 'plant', title: 'Vườn Đào & Mini-Game', short: 'Cây Đào', icon: '🌸', gx: 12, gy: 7, color: '#fb7185' },
  { pageId: 'bucketlist', title: 'Bảng Ước Mơ Đôi', short: 'Ước Mơ', icon: '📝', gx: 12, gy: 10, color: '#10b981' },
  { pageId: 'heartbeat', title: 'Trạm Nhịp Tim', short: 'Chạm Tay', icon: '💓', gx: 1, gy: 12, color: '#ef4444' },
  { pageId: 'timeline', title: 'Phòng Trưng Kỷ Niệm', short: 'Kỷ Niệm', icon: '🖼️', gx: 4, gy: 12, color: '#8b5cf6' },
  { pageId: 'capsule', title: 'Bưu Điện Hộp Thư', short: 'Hộp Thư', icon: '💌', gx: 8, gy: 12, color: '#0ea5e9' },
];

export const FARM_ACHIEVEMENTS = [
  { id: 'ach_harvest_15', title: 'Nông Dân Chăm Chỉ', desc: 'Thu hoạch 15 lượt cây trồng', metric: 'harvestCount', target: 15, rewardDiamonds: 5, rewardGold: 180, rewardRep: 30 },
  { id: 'ach_chef_8', title: 'Bếp Trưởng Lò Mổ', desc: 'Chế biến 8 món thịt / bánh / combo', metric: 'slaughterCount', target: 8, rewardDiamonds: 6, rewardGold: 240, rewardRep: 40 },
  { id: 'ach_merchant_10', title: 'Thương Buôn Khét Tiếng', desc: 'Bán 10 lượt nông sản', metric: 'sellCount', target: 10, rewardDiamonds: 5, rewardGold: 200, rewardRep: 35 },
  { id: 'ach_ninja_3', title: 'Bóng Ma Đêm Trăng', desc: 'Đột nhập thành công 3 lần', metric: 'raidCount', target: 3, rewardDiamonds: 8, rewardGold: 300, rewardRep: 50 },
];

export const DEFAULT_BUILDING_POSITIONS = {
  house: { gx: 3, gy: 3 },
  garden: { gx: 7, gy: 2 },
  barn: { gx: 2, gy: 6 },
  slaughterhouse: { gx: 8, gy: 8 },
};

export function getWarehouseCapacity(level = 0, houseLv = 1, placedStructures = [], nowMs = Date.now(), landTier = 0) {
  const base = 35 + Math.max(0, Number(level)) * 25 + Math.max(0, Number(houseLv) - 1) * 55;
  const tierCfg = LAND_EXPANSION_TIERS[Math.max(0, Math.min(LAND_EXPANSION_TIERS.length - 1, Math.floor(Number(landTier || 0))))];
  const tierBonus = tierCfg?.bonusStorage || 0;
  const structBonus = (placedStructures || []).reduce((acc, st) => {
    if (st.buildReadyAt && st.buildReadyAt > nowMs) return acc;
    const cfg = FARM_STRUCTURES[st.structureId];
    return acc + (cfg?.bonusStorage || 0);
  }, 0);
  return base + tierBonus + structBonus;
}

export function getHouseDefenseBonus(houseLv = 1) {
  const lv = Math.max(1, Number(houseLv || 1));
  if (lv >= 7) return { chance: 0.6, label: '🛡️ Cung Điện (60%)' };
  if (lv === 6) return { chance: 0.45, label: '🛡️ Thành Trì (45%)' };
  if (lv === 5) return { chance: 0.35, label: '🛡️ Pháo Đài (35%)' };
  if (lv === 4) return { chance: 0.22, label: '🛡️ Tường Đá (22%)' };
  if (lv === 3) return { chance: 0.12, label: '🪵 Hàng Rào (12%)' };
  return { chance: 0, label: '' };
}

export function getMarketCondition(nowMs = Date.now()) {
  const slot = Math.floor(nowMs / (5 * 60 * 1000)) % 4;
  if (slot === 1) return MARKET_CONDITIONS.inflation;
  if (slot === 2) return MARKET_CONDITIONS.crash;
  if (slot === 3) return MARKET_CONDITIONS.boom;
  return MARKET_CONDITIONS.normal;
}

export function getInflationMultiplier(farm, nowMs = Date.now()) {
  if (!farm || typeof farm !== 'object') return 1;
  const lv = Math.max(0, Number(farm.level || 0));
  const extraStructs = Math.max(0, (farm.placedStructures || []).length - 2);
  // Tân thủ Lv.0-1 giữ x1.0 chuẩn; từ Lv.2 hoặc mở rộng nhiều công trình bắt đầu leo thang vật giá + thị trường!
  if (lv <= 1 && extraStructs <= 1) return 1.0;
  const b = farm.buildings || {};
  const bSum =
    Number(b.house || 1) + Number(b.garden || 1) + Number(b.barn || 1) + Number(b.slaughterhouse || 1) - 4;
  const tier = Math.max(0, Number(farm.landTier || 0));
  const market = getMarketCondition(nowMs);
  const rawMult = 1 + lv * 0.08 + bSum * 0.05 + tier * 0.15 + extraStructs * 0.03 + (market.costMult - 1);
  return Math.round(Math.min(3.5, Math.max(1.0, rawMult)) * 100) / 100;
}

export function getScaledCost(baseCost = 0, inflationMult = 1) {
  return Math.max(1, Math.round(Number(baseCost || 0) * Math.max(1, Number(inflationMult || 1))));
}

export function getFarmUpkeepCost(farm) {
  if (!farm || typeof farm !== 'object') return 0;
  const lv = Math.max(0, Number(farm.level || 0));
  const extraStructs = Math.max(0, (farm.placedStructures || []).length - 2);
  const b = farm.buildings || {};
  const bExtra = Math.max(
    0,
    Number(b.house || 1) + Number(b.garden || 1) + Number(b.barn || 1) + Number(b.slaughterhouse || 1) - 4
  );
  if (lv === 0 && extraStructs === 0 && bExtra === 0) return 0;
  return Math.round(lv * 18 + extraStructs * 22 + bExtra * 28);
}

export function getInventoryTotalUnits(inventory = {}) {
  return Object.values(inventory || {}).reduce((acc, q) => acc + Math.max(0, Number(q || 0)), 0);
}

export function getMaxPlotsByLand(landTier = 0, houseLevel = 1, playerLevel = 0) {
  const lv = Number(playerLevel || 0);
  const hl = Number(houseLevel || 1);
  let baseMax = 6;
  if (lv >= 4 || hl >= 3 || landTier >= 1) baseMax = 8;
  if (lv >= 6 || hl >= 4 || landTier >= 2) baseMax = 10;
  if (landTier >= 3 || lv >= 10) baseMax = 12;
  const tierCfg = LAND_EXPANSION_TIERS[Math.max(0, Math.min(LAND_EXPANSION_TIERS.length - 1, Math.floor(Number(landTier || 0))))];
  return Math.min(12, Math.max(baseMax, 6 + (tierCfg?.extraPlots || 0)));
}

export function getNextPlotCost(currentOwnedCount = 2) {
  const extraIdx = Math.max(0, Number(currentOwnedCount || 2) - 2);
  return 45 + extraIdx * 95;
}

export function getUnlockedPlotCount(houseLevel = 1, playerLevel = 0, landTier = 0, extraPlotsBought = 0) {
  const maxPlots = getMaxPlotsByLand(landTier, houseLevel, playerLevel);
  return Math.min(maxPlots, 2 + Math.max(0, Number(extraPlotsBought || 0)));
}

export function getUnlockedBarnCount(barnLevel = 1, playerLevel = 0, landTier = 0) {
  const lv = Number(playerLevel || 0);
  const bl = Number(barnLevel || 1);
  let baseBarns = 1;
  if (lv >= 5 || bl >= 3) baseBarns = 4;
  else if (lv >= 3 || bl >= 2) baseBarns = 3;
  else if (lv >= 2) baseBarns = 2;
  const tierCfg = LAND_EXPANSION_TIERS[Math.max(0, Math.min(LAND_EXPANSION_TIERS.length - 1, Math.floor(Number(landTier || 0))))];
  return Math.min(6, baseBarns + (tierCfg?.extraBarns || 0));
}

export function getSlaughterSlotCount(slaughterLv = 1) {
  const lv = Math.max(1, Number(slaughterLv || 1));
  if (lv >= 7) return 6;
  if (lv >= 5) return 5;
  return Math.min(4, lv);
}

export function getSpeedMultiplier(buildings, type) {
  const hLv = Number(buildings?.house || 1);
  const houseBonus = hLv >= 7 ? 0.25 : hLv >= 6 ? 0.15 : hLv >= 4 ? 0.1 : 0;
  const lv = Number(buildings?.[type] || 1);
  if (type === 'garden') {
    const gMap = [0, 0, 0.15, 0.28, 0.38, 0.46, 0.54, 0.62];
    return Math.max(0.28, 1 - (gMap[Math.min(7, lv)] || 0) - houseBonus);
  }
  if (type === 'barn') {
    const bMap = [0, 0, 0.15, 0.25, 0.35, 0.45, 0.52, 0.6];
    return Math.max(0.28, 1 - (bMap[Math.min(7, lv)] || 0) - houseBonus);
  }
  if (type === 'slaughterhouse') {
    const sMap = [1, 1, 0.85, 0.72, 0.62, 0.52, 0.44, 0.36];
    return sMap[Math.min(7, lv)] || 0.36;
  }
  return 1;
}

export function getMeatPriceBonusMultiplier(slaughterLv = 1) {
  const lv = Math.max(1, Number(slaughterLv || 1));
  const map = [1, 1, 1.15, 1.3, 1.45, 1.6, 1.75, 1.95];
  return map[Math.min(7, lv)] || 1.95;
}

function createDefaultFarmBase(role = 'boy') {
  const now = Date.now();
  const todayStr = new Date().toISOString().slice(0, 10);
  return {
    role,
    gold: 150, // Tân thủ Lv.0 khởi đầu 150 Gold
    diamonds: 5, // Tân thủ Lv.0 khởi đầu 5 Gem
    reputation: 0, // Danh tiếng khởi điểm = 0
    intimacy: 0, // Điểm Ăn Ý (Chăm hộ đối phương để tăng!)
    specialty: 'none', // Hướng phát triển chuyên môn hóa
    landTier: 0, // Cấp độ mở rộng bản đồ (0 -> 3: 14x14 -> 26x26)
    extraPlotsBought: 0, // Số ô đất trồng cây đã mua thêm (khởi đầu 2 ô, mua thêm tối đa 12 ô & dời tự do!)
    officeLv: 1,
    staff: [],
    lastPayrollAt: now,
    lastUpkeepAt: now,
    businessModel: 'agriculture',
    automationMode: 'manual',
    businessPlan: {
      primaryCropId: 'sticky_rice',
      primaryRatioPct: 60,
      secondaryCropId: 'wheat',
      minFeedReserve: 6,
      preferredBuyerId: 'mai',
      maxBudgetPerCycle: 120,
      minSellPrice: 25,
      autoSellLimit: 5,
    },
    buyerTrust: {},
    managerReport: 'Chưa tuyển Quản gia • Trang trại đang vận hành thủ công.',
    exp: 0,
    level: 0, // BẮT ĐẦU TỪ LEVEL 0 CHUẨN GDD!
    buildings: {
      house: 1,
      garden: 1,
      barn: 1,
      slaughterhouse: 1,
    },
    buildingPositions: {
      house: { ...DEFAULT_BUILDING_POSITIONS.house },
      garden: { ...DEFAULT_BUILDING_POSITIONS.garden },
      barn: { ...DEFAULT_BUILDING_POSITIONS.barn },
      slaughterhouse: { ...DEFAULT_BUILDING_POSITIONS.slaughterhouse },
    },
    // Khởi đầu Level 0 sạch đẹp: CHỈ có Nhà chính + 2 cây ven rìa; mọi công trình khác tự xây tới đâu hiện lên bản đồ tới đó!
    placedStructures: [
      { uid: 'st_tree_1', structureId: 'tree', gx: 1.6, gy: 1.2 },
      { uid: 'st_tree_2', structureId: 'tree', gx: 10.6, gy: 1.4 },
    ],
    decorations: [],
    upgradingBuilding: null,
    worker: null,
    plots: [
      // Sẵn 1 ô Lúa Nếp sắp chín sau ~15s để tân thủ làm quen + 1 ô trống; mọi vụ gieo mới từ 1 tiếng trở lên!
      { id: 0, cropId: 'sticky_rice', plantedAt: now - 3585000, durationMs: 3600000 },
      { id: 1, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 2, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 3, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 4, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 5, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 6, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 7, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 8, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 9, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 10, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 11, cropId: null, plantedAt: 0, durationMs: 0 },
    ],
    animals: [
      { id: 0, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0, fed: true },
      { id: 1, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0, fed: true },
      { id: 2, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0, fed: true },
      { id: 3, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0, fed: true },
      { id: 4, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0, fed: true },
      { id: 5, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0, fed: true },
    ],
    slaughterQueue: [],
    inventory: {
      sticky_rice: 2, // Đủ 2 gạo nếp gói Bánh Chưng khởi đầu
      wheat: 1,
    },
    qualityStock: {},
    items: {
      fertilizer: 1,
      seed_scallion: 2,
      seed_sticky_rice: 1,
      guard_dog: 0,
      mud_trap: 0,
      meat_decoy: 0,
      invis_cloak: 0, // Mở khóa từ Lv.2 hoặc qua nhiệm vụ!
      firework_paper: 2,
      firework_powder: 1,
      fw_heart: 0,
      fw_dragon: 0,
      fw_string: 0,
      animal_feed_pack: 1,
      tractor: 0,
      auto_sprinkler: 0,
    },
    invisUntil: 0,
    protectedUntil: 0,
    guardActive: false, // Tự mua hoặc nhận qua nhiệm vụ
    dailyRaidCount: 0,
    dailyRaidDate: todayStr,
    questStats: {
      harvestCount: 0,
      slaughterCount: 0,
      sellCount: 0,
      raidCount: 0,
      feedCount: 0,
    },
    dailyQuestStats: {
      date: todayStr,
      harvestCount: 0,
      slaughterCount: 0,
      sellCount: 0,
      feedCount: 0,
    },
    claimedQuests: {},
    claimedDailyQuests: {},
    ordersDate: todayStr,
    specialOrders: generateDailySpecialOrders(0, todayStr, now),
    mailbox: [
      {
        uid: `mail_welcome_${now}`,
        kind: 'order_new',
        title: '📬 Đợt Đơn Hàng VIP Hôm Nay Đã Tới!',
        body: 'Có 5 đơn đặt hàng lợi nhuận cực cao vừa gửi về nông trại. Hãy chọn Chấp nhận hoặc Từ chối (lưu ý: đơn đã nhận nếu không hoàn thành đúng hạn sẽ bị phạt Gold & Kim cương!).',
        timestamp: now,
        read: false,
      },
    ],
    txHistory: [
      {
        uid: `tx_init_${now}`,
        text: '🎁 Quà tân thủ Level 0: +150💰, +5💎 & 1⚡ Tăng Tốc',
        deltaGold: 150,
        deltaGems: 5,
        timestamp: now,
      },
    ],
    stolenCount: 0,
    repelledCount: 0,
  };
}

export function createDefaultFarm(role = 'boy') {
  return createDefaultFarmBase(role);
}

export function getFarmGoodInfo(goodId) {
  if (typeof goodId === 'string' && goodId.startsWith('seed_')) {
    const cid = goodId.slice(5);
    if (FARM_CROPS[cid]) {
      return {
        id: goodId,
        name: `Hạt ${FARM_CROPS[cid].name}`,
        icon: FARM_CROPS[cid].icon,
        sellPrice: FARM_CROPS[cid].seedCost,
        kind: 'seed',
      };
    }
  }
  if (typeof goodId === 'string' && goodId.startsWith('baby_')) {
    const aid = goodId.slice(5);
    if (FARM_ANIMALS[aid]) {
      return {
        id: goodId,
        name: `${FARM_ANIMALS[aid].name} giống`,
        icon: FARM_ANIMALS[aid].icon,
        sellPrice: FARM_ANIMALS[aid].buyCost,
        kind: 'baby_animal',
      };
    }
  }
  if (FARM_CROPS[goodId]) {
    return {
      id: goodId,
      name: FARM_CROPS[goodId].name,
      icon: FARM_CROPS[goodId].icon,
      sellPrice: FARM_CROPS[goodId].sellPrice,
      kind: 'crop',
    };
  }
  if (FARM_PRODUCTS[goodId]) {
    return {
      ...FARM_PRODUCTS[goodId],
      kind: FARM_PRODUCTS[goodId].category || 'product',
    };
  }
  return { id: goodId, name: goodId, icon: '📦', sellPrice: 20, kind: 'unknown' };
}

export function pickHotDemandIds(seedDateStr) {
  const pool = ['sticky_rice', 'mung_bean', 'scallion', 'wheat', 'carrot', 'strawberry', 'wool', 'goat_milk', 'honey', 'butter', 'cheese', 'fabric', 'bottled_honey', 'banh_chung', 'corn_bread', 'roast_chicken', 'smoked_pork', 'wagyu_steak', 'tet_feast'];
  let hash = 0;
  for (let i = 0; i < seedDateStr.length; i++) {
    hash = (hash * 31 + seedDateStr.charCodeAt(i)) % 997;
  }
  const first = pool[hash % pool.length];
  const second = pool[(hash + 3) % pool.length];
  return first === second ? [first] : [first, second];
}

export function generateTradeContracts(seedStr = '') {
  const s = seedStr || new Date().toISOString().slice(0, 10);
  return [
    {
      uid: `ctr_truck_${s}`,
      title: '🚚 Chuyến Xe Tải Sáng: Giao Nông Sản Tươi',
      isWholesale: false,
      reqs: { sticky_rice: 4, wheat: 3, scallion: 2 },
      delivered: {},
      rewardGold: 290,
      rewardDiamonds: 2,
      rewardRep: 22,
      status: 'open',
      acceptedBy: null,
    },
    {
      uid: `ctr_cafe_${s}`,
      title: '🥐 Đơn Hàng Tiệm Bánh & Cà Phê Phố',
      isWholesale: false,
      reqs: { carrot: 3, egg: 2, corn_bread: 1 },
      delivered: {},
      rewardGold: 560,
      rewardDiamonds: 3,
      rewardRep: 35,
      status: 'open',
      acceptedBy: null,
    },
    {
      uid: `ctr_wholesale_${s}`,
      title: '🏭 Hợp Đồng Bán Buôn Siêu Thị Tết',
      isWholesale: true,
      reqs: { sticky_rice: 6, mung_bean: 4, banh_chung: 1 },
      delivered: {},
      rewardGold: 1650,
      rewardDiamonds: 5,
      rewardRep: 75,
      status: 'open',
      acceptedBy: null,
    },
  ];
}

export function generateDailySpecialOrders(playerLevel = 0, dateStr = '', nowMs = Date.now()) {
  const s = dateStr || new Date(nowMs).toISOString().slice(0, 10);
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) % 997;

  const lvBonus = Math.max(0, Number(playerLevel || 0));
  const pool = [
    {
      clientName: 'Bà Mai Thương Lái',
      clientAvatar: '👩‍🌾',
      title: 'Đơn Thu Mua Xôi Bắp & Lúa Nếp Tươi',
      reqs: { sticky_rice: 2, sticky_rice_corn: 1 },
      rewardGold: 360 + lvBonus * 20,
      rewardDiamonds: 2,
      rewardRep: 20,
      penaltyGold: 90,
      penaltyDiamonds: 1,
      durationSec: 2700, // 45 phút
    },
    {
      clientName: 'Ông Thành Nhà Cám',
      clientAvatar: '🧔',
      title: 'Đơn Nhập Khẩn Ngô Vàng & Đậu Xanh',
      reqs: { wheat: 3, mung_bean: 2 },
      rewardGold: 480 + lvBonus * 25,
      rewardDiamonds: 2,
      rewardRep: 24,
      penaltyGold: 120,
      penaltyDiamonds: 1,
      durationSec: 3600, // 1 tiếng
    },
    {
      clientName: 'Cô Hạnh Tiệm Bánh',
      clientAvatar: '🧁',
      title: 'Đơn Đặc Biệt Cho Tiệm Bánh Phố Cổ',
      reqs: { carrot: 2, corn_bread: 1, egg: 1 },
      rewardGold: 860 + lvBonus * 35,
      rewardDiamonds: 3,
      rewardRep: 35,
      penaltyGold: 220,
      penaltyDiamonds: 2,
      durationSec: 4500, // 1g 15p
    },
    {
      clientName: 'Anh Minh Nhà Hàng',
      clientAvatar: '👨‍🍳',
      title: 'Đơn Thực Phẩm Tươi Cao Cấp VIP',
      reqs: { raw_pork: 1, butter: 1, strawberry: 2 },
      rewardGold: 1680 + lvBonus * 45,
      rewardDiamonds: 4,
      rewardRep: 50,
      penaltyGold: 420,
      penaltyDiamonds: 2,
      durationSec: 5400, // 1g 30p
    },
    {
      clientName: 'Cô Lan Siêu Thị GreenMart',
      clientAvatar: '🛒',
      title: 'Đơn Siêu Thị Tiệc Hoàng Kim Siêu Lợi Nhuận',
      reqs: { banh_chung: 1, honey: 1, fabric: 1 },
      rewardGold: 3250 + lvBonus * 60,
      rewardDiamonds: 6,
      rewardRep: 85,
      penaltyGold: 680,
      penaltyDiamonds: 3,
      durationSec: 7200, // 2 tiếng
    },
  ];

  return pool.map((o, idx) => ({
    uid: `ord_${s}_${(hash + idx) % 99}_${idx}`,
    ...o,
    createdAt: nowMs,
    status: 'pending',
  }));
}

export function getWeatherByClock(nowMs = Date.now()) {
  const slot = Math.floor(nowMs / (6 * 60 * 1000)) % 5;
  if (slot === 1) return 'rainy';
  if (slot === 2) return 'breeze';
  if (slot === 3) return 'storm';
  if (slot === 4) return 'drought';
  return 'sunny';
}

export function createInitialFarmWorld() {
  const todayStr = new Date().toISOString().slice(0, 10);
  return {
    farms: {
      boy: createDefaultFarm('boy'),
      girl: createDefaultFarm('girl'),
    },
    wedding: {
      fundDiamonds: 0,
      goalDiamonds: WEDDING_GOAL_DIAMONDS,
      boyContributed: 0,
      girlContributed: 0,
      married: false,
      marriedAt: 0,
      theme: 'royal_red',
      boyVow: 'Nguyện cùng em xây nông trại trọn đời!',
      girlVow: 'Nguyện bên anh sớm hôm hạnh phúc!',
      ringLevel: 1,
      partyCount: 0,
      lastPartyAt: 0,
    },
    coopBanhChung: {
      status: 'idle',
      riceUnits: 0,
      beanUnits: 0,
      scallionUnits: 0,
      meatUnits: 0,
      startedAt: 0,
      readyAt: 0,
      stokes: 0,
      lastStokedBy: null,
      lastStokedAt: 0,
      claimedBoy: false,
      claimedGirl: false,
    },
    sharedFirework: null,
    weather: getWeatherByClock(),
    contracts: generateTradeContracts(todayStr),
    supplyContracts: generateSupplyContracts(todayStr),
    recruitPool: generateRecruitCandidates(todayStr, 10),
    auctions: [],
    marketListings: [],
    raidLogs: [],
    hotDemandsDate: todayStr,
    hotDemands: pickHotDemandIds(todayStr),
    lastUpdated: Date.now(),
  };
}

export function normalizeFarm(raw, role = 'boy') {
  const def = createDefaultFarm(role);
  if (!raw || typeof raw !== 'object') return def;
  const todayStr = new Date().toISOString().slice(0, 10);

  const plots = Array.from({ length: 12 }, (_, i) => {
    const p = Array.isArray(raw.plots) ? raw.plots[i] : null;
    return {
      id: i,
      cropId: p?.cropId || null,
      plantedAt: Number(p?.plantedAt || 0),
      durationMs: Number(p?.durationMs || 0),
      helpedAt: p?.helpedAt ? Number(p.helpedAt) : undefined,
      watered: Boolean(p?.watered),
      soilLv: Math.max(1, Number(p?.soilLv || 1)),
      gx: p?.gx !== undefined && p?.gx !== null ? Number(p.gx) : undefined,
      gy: p?.gy !== undefined && p?.gy !== null ? Number(p.gy) : undefined,
    };
  });
  const animals = Array.from({ length: 6 }, (_, i) => {
    const a = Array.isArray(raw.animals) ? raw.animals[i] : null;
    return {
      id: i,
      animalId: a?.animalId || null,
      raisedAt: Number(a?.raisedAt || 0),
      durationMs: Number(a?.durationMs || 0),
      lastByproductAt: Number(a?.lastByproductAt || 0),
      fed: a?.fed !== false,
    };
  });

  const dailyQ =
    raw.dailyQuestStats && raw.dailyQuestStats.date === todayStr
      ? raw.dailyQuestStats
      : { date: todayStr, harvestCount: 0, slaughterCount: 0, sellCount: 0, feedCount: 0 };

  const claimedDaily =
    raw.dailyQuestStats?.date === todayStr && raw.claimedDailyQuests
      ? raw.claimedDailyQuests
      : {};

  const ordersNeedRefresh = raw.ordersDate !== todayStr || !Array.isArray(raw.specialOrders);
  const nextOrders = ordersNeedRefresh
    ? generateDailySpecialOrders(Number(raw.level ?? 0), todayStr, Date.now())
    : raw.specialOrders;

  return {
    ...def,
    ...raw,
    role,
    gold: Math.max(0, Number(raw.gold ?? def.gold)),
    diamonds: Math.max(0, Number(raw.diamonds ?? def.diamonds)),
    reputation: Math.max(0, Number(raw.reputation ?? 0)),
    intimacy: Math.max(0, Number(raw.intimacy ?? 0)),
    specialty: raw.specialty || 'none',
    landTier: Math.max(0, Math.min(3, Math.floor(Number(raw.landTier || 0)))),
    extraPlotsBought: Math.max(0, Math.min(10, Math.floor(Number(raw.extraPlotsBought || 0)))),
    officeLv: Math.max(1, Number(raw.officeLv || 1)),
    staff: Array.isArray(raw.staff) ? raw.staff : [],
    lastPayrollAt: Number(raw.lastPayrollAt || Date.now()),
    businessModel: raw.businessModel || 'agriculture',
    automationMode: raw.automationMode || 'manual',
    businessPlan: { ...def.businessPlan, ...(raw.businessPlan || {}) },
    buyerTrust: raw.buyerTrust && typeof raw.buyerTrust === 'object' ? raw.buyerTrust : {},
    managerReport: raw.managerReport || def.managerReport,
    exp: Math.max(0, Number(raw.exp ?? 0)),
    level: Math.max(0, Number(raw.level ?? 0)),
    buildings: { ...def.buildings, ...(raw.buildings || {}) },
    buildingPositions: {
      ...DEFAULT_BUILDING_POSITIONS,
      ...(raw.buildingPositions || {}),
    },
    placedStructures: Array.isArray(raw.placedStructures) ? raw.placedStructures : def.placedStructures,
    decorations: Array.isArray(raw.decorations) ? raw.decorations : def.decorations,
    upgradingBuilding: raw.upgradingBuilding || null,
    worker: raw.worker || null,
    plots,
    animals,
    slaughterQueue: Array.isArray(raw.slaughterQueue) ? raw.slaughterQueue : [],
    inventory: raw.inventory && typeof raw.inventory === 'object' ? raw.inventory : {},
    qualityStock: raw.qualityStock && typeof raw.qualityStock === 'object' ? raw.qualityStock : {},
    items: { ...def.items, ...(raw.items || {}) },
    invisUntil: Number(raw.invisUntil || 0),
    protectedUntil: Number(raw.protectedUntil || 0),
    guardActive: Boolean(raw.guardActive),
    dailyRaidCount: raw.dailyRaidDate === todayStr ? Number(raw.dailyRaidCount || 0) : 0,
    dailyRaidDate: todayStr,
    questStats: { ...def.questStats, ...(raw.questStats || {}) },
    dailyQuestStats: dailyQ,
    claimedQuests: raw.claimedQuests && typeof raw.claimedQuests === 'object' ? raw.claimedQuests : {},
    claimedDailyQuests: claimedDaily,
    ordersDate: todayStr,
    specialOrders: nextOrders,
    mailbox: Array.isArray(raw.mailbox) ? raw.mailbox.slice(0, 30) : def.mailbox,
    txHistory: Array.isArray(raw.txHistory) ? raw.txHistory.slice(0, 20) : def.txHistory,
    lastUpkeepAt: Number(raw.lastUpkeepAt || Date.now()),
  };
}

export function normalizeFarmWorld(raw) {
  const def = createInitialFarmWorld();
  if (!raw || typeof raw !== 'object') return def;
  const todayStr = new Date().toISOString().slice(0, 10);
  const hotDemands =
    raw.hotDemandsDate === todayStr && Array.isArray(raw.hotDemands) && raw.hotDemands.length > 0
      ? raw.hotDemands
      : pickHotDemandIds(todayStr);

  return {
    farms: {
      boy: normalizeFarm(raw.farms?.boy, 'boy'),
      girl: normalizeFarm(raw.farms?.girl, 'girl'),
    },
    wedding: {
      ...def.wedding,
      ...(raw.wedding || {}),
    },
    coopBanhChung: {
      ...def.coopBanhChung,
      ...(raw.coopBanhChung || {}),
    },
    sharedFirework: raw.sharedFirework || null,
    weather: raw.weather || getWeatherByClock(),
    contracts: Array.isArray(raw.contracts) && raw.contracts.length > 0 ? raw.contracts : generateTradeContracts(todayStr),
    supplyContracts: Array.isArray(raw.supplyContracts) && raw.supplyContracts.length > 0 ? raw.supplyContracts : generateSupplyContracts(todayStr),
    recruitPool: Array.isArray(raw.recruitPool) && raw.recruitPool.length > 0 ? raw.recruitPool : generateRecruitCandidates(todayStr, 10),
    auctions: Array.isArray(raw.auctions) ? raw.auctions : [],
    marketListings: Array.isArray(raw.marketListings) ? raw.marketListings : [],
    raidLogs: Array.isArray(raw.raidLogs) ? raw.raidLogs.slice(0, 25) : [],
    hotDemandsDate: todayStr,
    hotDemands,
    lastUpdated: Number(raw.lastUpdated || Date.now()),
  };
}

export function getPlotProgress(plot, nowMs = Date.now()) {
  if (!plot || !plot.cropId || !plot.durationMs) return { pct: 0, ready: false, remainingSec: 0 };
  const elapsed = Math.max(0, nowMs - plot.plantedAt);
  const pct = Math.min(1, elapsed / plot.durationMs);
  return {
    pct,
    ready: pct >= 1,
    remainingSec: Math.max(0, Math.ceil((plot.durationMs - elapsed) / 1000)),
  };
}

export function getAnimalProgress(animalSlot, nowMs = Date.now()) {
  if (!animalSlot || !animalSlot.animalId || !animalSlot.durationMs) {
    return { pct: 0, mature: false, remainingSec: 0, byproductReady: false, byproductWaitSec: 0, hungry: false };
  }
  const cfg = FARM_ANIMALS[animalSlot.animalId];
  const elapsed = Math.max(0, nowMs - animalSlot.raisedAt);
  const pct = Math.min(1, elapsed / animalSlot.durationMs);
  const mature = pct >= 1;
  const hungry = mature && animalSlot.fed === false;
  let byproductReady = false;
  let byproductWaitSec = 0;
  if (mature && cfg && !hungry) {
    const cdMs = (cfg.byproductCooldownSec || 40) * 1000;
    const readyAt = animalSlot.lastByproductAt > 0
      ? animalSlot.lastByproductAt + cdMs
      : animalSlot.raisedAt + animalSlot.durationMs;
    const waitMs = Math.max(0, readyAt - nowMs);
    byproductReady = waitMs === 0;
    byproductWaitSec = Math.ceil(waitMs / 1000);
  }
  return {
    pct,
    mature,
    hungry,
    remainingSec: Math.max(0, Math.ceil((animalSlot.durationMs - elapsed) / 1000)),
    byproductReady,
    byproductWaitSec,
  };
}
