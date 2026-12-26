// Hệ thống dữ liệu & cân bằng kinh tế cho Nông Trại Tỷ Phú 3D (Couple Farm 3D)

export const FARM_CROPS = {
  wheat: {
    id: 'wheat',
    name: 'Lúa Mì Vàng',
    icon: '🌾',
    seedCost: 15,
    sellPrice: 44,
    growSeconds: 22,
    exp: 12,
    minGardenLv: 1,
    color: '#eab308',
    tall: 0.72,
  },
  carrot: {
    id: 'carrot',
    name: 'Cà Rốt Giòn',
    icon: '🥕',
    seedCost: 32,
    sellPrice: 92,
    growSeconds: 36,
    exp: 22,
    minGardenLv: 1,
    color: '#f97316',
    tall: 0.56,
  },
  strawberry: {
    id: 'strawberry',
    name: 'Dâu Tây Mọng',
    icon: '🍓',
    seedCost: 65,
    sellPrice: 185,
    growSeconds: 55,
    exp: 40,
    minGardenLv: 1,
    color: '#e11d48',
    tall: 0.62,
  },
  golden_peach: {
    id: 'golden_peach',
    name: 'Đào Tiên Hồng',
    icon: '🍑',
    seedCost: 125,
    sellPrice: 365,
    growSeconds: 82,
    exp: 72,
    minGardenLv: 2,
    color: '#fb7185',
    tall: 1.05,
  },
  diamond_melon: {
    id: 'diamond_melon',
    name: 'Dưa Hoàng Kim',
    icon: '🍈',
    seedCost: 240,
    sellPrice: 720,
    growSeconds: 115,
    exp: 130,
    minGardenLv: 3,
    color: '#10b981',
    tall: 0.78,
  },
};

export const FARM_ANIMALS = {
  chicken: {
    id: 'chicken',
    name: 'Gà Ta Mái Mơ',
    icon: '🐥',
    buyCost: 50,
    growSeconds: 38,
    minBarnLv: 1,
    byproductId: 'egg',
    byproductName: 'Trứng Gà Sạch',
    byproductIcon: '🥚',
    byproductPrice: 68,
    byproductCooldownSec: 32,
    slaughterProductId: 'roast_chicken',
    exp: 28,
    color: '#fef08a',
  },
  pig: {
    id: 'pig',
    name: 'Heo Hồng Ỉn',
    icon: '🐷',
    buyCost: 120,
    growSeconds: 62,
    minBarnLv: 1,
    byproductId: 'truffle',
    byproductName: 'Nấm Truffle Đất',
    byproductIcon: '🍄',
    byproductPrice: 135,
    byproductCooldownSec: 48,
    slaughterProductId: 'smoked_pork',
    exp: 55,
    color: '#fda4af',
  },
  cow: {
    id: 'cow',
    name: 'Bò Sữa Hà Lan',
    icon: '🐄',
    buyCost: 260,
    growSeconds: 92,
    minBarnLv: 2,
    byproductId: 'fresh_milk',
    byproductName: 'Sữa Bò Tươi',
    byproductIcon: '🥛',
    byproductPrice: 210,
    byproductCooldownSec: 55,
    slaughterProductId: 'wagyu_steak',
    exp: 105,
    color: '#f8fafc',
  },
  golden_goose: {
    id: 'golden_goose',
    name: 'Ngỗng Hoàng Kim',
    icon: '🦢',
    buyCost: 480,
    growSeconds: 125,
    minBarnLv: 3,
    byproductId: 'golden_egg',
    byproductName: 'Trứng Ngỗng Vàng',
    byproductIcon: '🪙',
    byproductPrice: 380,
    byproductCooldownSec: 70,
    slaughterProductId: 'royal_goose',
    exp: 185,
    color: '#fde047',
  },
};

export const FARM_PRODUCTS = {
  // Thành phẩm phụ gia súc
  egg: { id: 'egg', name: 'Trứng Gà Sạch', icon: '🥚', sellPrice: 68, category: 'byproduct' },
  truffle: { id: 'truffle', name: 'Nấm Truffle', icon: '🍄', sellPrice: 135, category: 'byproduct' },
  fresh_milk: { id: 'fresh_milk', name: 'Sữa Bò Tươi', icon: '🥛', sellPrice: 210, category: 'byproduct' },
  golden_egg: { id: 'golden_egg', name: 'Trứng Vàng', icon: '🪙', sellPrice: 380, category: 'byproduct' },
  // Thành phẩm Lò Mổ & Bếp chế biến
  roast_chicken: {
    id: 'roast_chicken',
    name: 'Gà Quay Mật Ong',
    icon: '🍗',
    sellPrice: 175,
    processSec: 12,
    sourceAnimal: 'chicken',
    category: 'meat',
  },
  smoked_pork: {
    id: 'smoked_pork',
    name: 'Ba Chỉ Hun Khói',
    icon: '🥓',
    sellPrice: 375,
    processSec: 18,
    sourceAnimal: 'pig',
    category: 'meat',
  },
  wagyu_steak: {
    id: 'wagyu_steak',
    name: 'Bít Tết Wagyu',
    icon: '🥩',
    sellPrice: 780,
    processSec: 25,
    sourceAnimal: 'cow',
    category: 'meat',
  },
  royal_goose: {
    id: 'royal_goose',
    name: 'Ngỗng Quay Hoàng Gia',
    icon: '🍖',
    sellPrice: 1450,
    processSec: 32,
    sourceAnimal: 'golden_goose',
    category: 'meat',
  },
  // Combo đặc biệt nấu từ nông sản + thịt
  tet_feast: {
    id: 'tet_feast',
    name: 'Mâm Cỗ Thịnh Soạn',
    icon: '🍱',
    sellPrice: 980,
    processSec: 20,
    category: 'combo',
    ingredients: { wheat: 2, strawberry: 1, roast_chicken: 1 },
  },
  luxury_steak_set: {
    id: 'luxury_steak_set',
    name: 'Tiệc Bò Dâu Thượng Hạng',
    icon: '🍽️',
    sellPrice: 1680,
    processSec: 25,
    category: 'combo',
    ingredients: { wagyu_steak: 1, golden_peach: 1, fresh_milk: 1 },
  },
};

export const FARM_ITEMS = {
  fertilizer: {
    id: 'fertilizer',
    name: 'Thuốc Tăng Tốc 50%',
    icon: '⚡',
    cost: 45,
    desc: 'Rút ngắn ngay 50% thời gian lớn của 1 ô cây hoặc vật nuôi.',
  },
  guard_dog: {
    id: 'guard_dog',
    name: 'Chó Béc-giê Canh Vườn',
    icon: '🐕',
    cost: 90,
    desc: 'Bảo vệ nông trại khỏi trộm tay không (1 lần chặn phạt ngược 35g).',
  },
  invis_cloak: {
    id: 'invis_cloak',
    name: 'Áo Choàng Tàn Hình (60s)',
    icon: '🫥',
    cost: 160,
    desc: 'Tàng hình 60 giây lẻn sang nhà đối phương chôm cây chín hoặc thịt Lò Mổ!',
  },
};

export const BUILDING_CONFIGS = {
  house: {
    id: 'house',
    name: 'Nhà Ở Chính',
    icon: '🏡',
    maxLevel: 4,
    levelNames: ['Chòi Gỗ Ấm', 'Nhà Ngói Đỏ', 'Biệt Thự Vườn', 'Lâu Đài Tỷ Phú'],
    upgradeCosts: [0, 180, 460, 1050],
    benefits: [
      '4 ô vườn + 2 chuồng cơ bản',
      'Mở khóa Ô Đất số 5 + Kho rộng hơn',
      'Mở khóa Ô Đất số 6 + Tăng uy lực Tàng Hình',
      'Giảm 20% thời gian mọi cây & thú!',
    ],
  },
  garden: {
    id: 'garden',
    name: 'Khu Vườn Trồng',
    icon: '🌱',
    maxLevel: 4,
    levelNames: ['Vườn Đất Mộc', 'Vườn Hoa Hồng', 'Vườn Tre Xanh', 'Vườn Đèn Lồng'],
    upgradeCosts: [0, 160, 420, 920],
    benefits: [
      'Tốc độ chuẩn • Trồng Lúa, Cà Rốt, Dâu',
      'Tốc độ +15% • Mở khóa Đào Tiên 🍑',
      'Tốc độ +30% • Mở khóa Dưa Hoàng Kim 🍈',
      'Tốc độ +45% & 25% cơ hội thu hoạch x2!',
    ],
  },
  barn: {
    id: 'barn',
    name: 'Trang Trại Chăn Nuôi',
    icon: '🐄',
    maxLevel: 4,
    levelNames: ['Chuồng Gỗ Nhỏ', 'Chuồng Mái Đỏ', 'Trang Trại Lớn', 'Trang Trại Hoàng Kim'],
    upgradeCosts: [0, 200, 500, 1100],
    benefits: [
      '2 chuồng • Nuôi Gà & Heo',
      'Mở Chuồng 3 • Tốc độ +15% • Mở Bò Sữa 🐄',
      'Mở Chuồng 4 • Tốc độ +25% • Mở Ngỗng Vàng 🦢',
      'Tốc độ nuôi +40% & giảm hao mòn',
    ],
  },
  slaughterhouse: {
    id: 'slaughterhouse',
    name: 'Lò Mổ & Bếp Chế Biến',
    icon: '🔪',
    maxLevel: 4,
    levelNames: ['Bếp Sơ Chế', 'Lò Mổ Gạch Đỏ', 'Xưởng Thịt Sạch', 'Bếp Thượng Hạng'],
    upgradeCosts: [0, 220, 540, 1150],
    benefits: [
      '1 khay chế biến • Mở món Gà Quay, Ba Chỉ',
      '2 khay song song • Giá thịt +15%',
      '3 khay song song • Nấu Combo Tiệc +30% giá',
      '4 khay song song • Tốc độ x2 & +45% giá bán!',
    ],
  },
};

export const FARM_QUESTS = [
  {
    id: 'q_harvest_3',
    title: 'Thu hoạch 3 cây trồng bất kỳ',
    metric: 'harvestCount',
    target: 3,
    rewardGold: 95,
    rewardItem: { id: 'invis_cloak', qty: 1 },
    rewardLabel: '+95💰 & 1 🫥 Áo Choàng Tàn Hình',
  },
  {
    id: 'q_slaughter_1',
    title: 'Đưa 1 vật nuôi vào Lò Mổ / nấu 1 món',
    metric: 'slaughterCount',
    target: 1,
    rewardGold: 130,
    rewardItem: { id: 'fertilizer', qty: 2 },
    rewardLabel: '+130💰 & 2 ⚡ Tăng Tốc',
  },
  {
    id: 'q_sell_2',
    title: 'Bán hàng cho NPC hoặc đối phương (2 lần)',
    metric: 'sellCount',
    target: 2,
    rewardGold: 110,
    rewardItem: { id: 'guard_dog', qty: 1 },
    rewardLabel: '+110💰 & 1 🐕 Chó Canh Vườn',
  },
  {
    id: 'q_raid_1',
    title: 'Đột nhập & chôm 1 món từ nhà đối phương',
    metric: 'raidCount',
    target: 1,
    rewardGold: 180,
    rewardItem: { id: 'invis_cloak', qty: 1 },
    rewardLabel: '+180💰 & 1 🫥 Áo Choàng Tàn Hình',
  },
];

// Tìm thông tin hiển thị cho bất kỳ ID nông sản / thành phẩm nào
export function getFarmGoodInfo(goodId) {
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

export function getUnlockedPlotCount(houseLevel = 1) {
  if (houseLevel >= 3) return 6;
  if (houseLevel >= 2) return 5;
  return 4;
}

export function getUnlockedBarnCount(barnLevel = 1) {
  if (barnLevel >= 3) return 4;
  if (barnLevel >= 2) return 3;
  return 2;
}

export function getSlaughterSlotCount(slaughterLv = 1) {
  return Math.min(4, Math.max(1, Number(slaughterLv || 1)));
}

export function getSpeedMultiplier(buildings, type) {
  const houseBonus = (buildings?.house || 1) >= 4 ? 0.2 : 0;
  const lv = buildings?.[type] || 1;
  if (type === 'garden') {
    const gMap = [0, 0, 0.15, 0.3, 0.45];
    return Math.max(0.4, 1 - (gMap[Math.min(4, lv)] || 0) - houseBonus);
  }
  if (type === 'barn') {
    const bMap = [0, 0, 0.15, 0.25, 0.4];
    return Math.max(0.4, 1 - (bMap[Math.min(4, lv)] || 0) - houseBonus);
  }
  if (type === 'slaughterhouse') {
    const sMap = [1, 1, 0.85, 0.7, 0.5];
    return sMap[Math.min(4, lv)] || 1;
  }
  return 1;
}

export function getMeatPriceBonusMultiplier(slaughterLv = 1) {
  const map = [1, 1, 1.15, 1.3, 1.45];
  return map[Math.min(4, Math.max(1, slaughterLv))] || 1;
}

export function createDefaultFarm(role = 'boy') {
  return createDefaultFarmBase(role);
}

export const FARM_DECORATIONS = {
  flower_bed: { id: 'flower_bed', name: 'Bồn Hoa Hồng', icon: '🌹', costGold: 55, costDiamonds: 0 },
  wooden_fence: { id: 'wooden_fence', name: 'Hàng Rào Gỗ', icon: '🪵', costGold: 35, costDiamonds: 0 },
  peach_blossom_tree: { id: 'peach_blossom_tree', name: 'Cây Đào Tết', icon: '🌸', costGold: 95, costDiamonds: 0 },
  lantern_post: { id: 'lantern_post', name: 'Đèn Lồng Đỏ', icon: '🏮', costGold: 80, costDiamonds: 0 },
  windmill: { id: 'windmill', name: 'Cối Xay Gió Mini', icon: '🎐', costGold: 160, costDiamonds: 2 },
  love_bench: { id: 'love_bench', name: 'Ghế Hẹn Hò Đôi', icon: '🪑', costGold: 120, costDiamonds: 1 },
};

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
  { id: 'ach_harvest_15', title: 'Nông Dân Chăm Chỉ', desc: 'Thu hoạch 15 lượt cây trồng', metric: 'harvestCount', target: 15, rewardDiamonds: 5, rewardGold: 150 },
  { id: 'ach_chef_8', title: 'Bếp Trưởng Lò Mổ', desc: 'Chế biến 8 món thịt / combo', metric: 'slaughterCount', target: 8, rewardDiamonds: 6, rewardGold: 220 },
  { id: 'ach_merchant_10', title: 'Thương Buôn Khét Tiếng', desc: 'Bán 10 lượt nông sản', metric: 'sellCount', target: 10, rewardDiamonds: 5, rewardGold: 180 },
  { id: 'ach_ninja_3', title: 'Bóng Ma Đêm Trăng', desc: 'Chôm đồ thành công 3 lần', metric: 'raidCount', target: 3, rewardDiamonds: 8, rewardGold: 260 },
];

export const DEFAULT_BUILDING_POSITIONS = {
  house: { gx: 3, gy: 3 },
  garden: { gx: 7, gy: 2 },
  barn: { gx: 2, gy: 6 },
  slaughterhouse: { gx: 8, gy: 8 },
};

function createDefaultFarmBase(role = 'boy') {
  const now = Date.now();
  return {
    role,
    gold: 280,
    diamonds: 12,
    exp: 0,
    level: 1,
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
    decorations: [
      { uid: 'dec_init_1', decoId: 'peach_blossom_tree', gx: 5, gy: 2 },
      { uid: 'dec_init_2', decoId: 'flower_bed', gx: 2, gy: 5 },
      { uid: 'dec_init_3', decoId: 'lantern_post', gx: 5, gy: 5 },
    ],
    plots: [
      { id: 0, cropId: 'wheat', plantedAt: now - 16000, durationMs: 22000 },
      { id: 1, cropId: 'carrot', plantedAt: now - 12000, durationMs: 36000 },
      { id: 2, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 3, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 4, cropId: null, plantedAt: 0, durationMs: 0 },
      { id: 5, cropId: null, plantedAt: 0, durationMs: 0 },
    ],
    animals: [
      { id: 0, animalId: 'chicken', raisedAt: now - 25000, durationMs: 38000, lastByproductAt: 0 },
      { id: 1, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0 },
      { id: 2, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0 },
      { id: 3, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0 },
    ],
    slaughterQueue: [], // [{ uid, productId, startedAt, readyAt }]
    inventory: {
      wheat: 2,
      egg: 1,
    },
    items: {
      fertilizer: 2,
      guard_dog: 1,
      invis_cloak: 1,
    },
    invisUntil: 0,
    guardActive: true,
    questStats: {
      harvestCount: 0,
      slaughterCount: 0,
      sellCount: 0,
      raidCount: 0,
    },
    claimedQuests: {}, // { [questId]: roundCount }
    stolenCount: 0,
    repelledCount: 0,
  };
}

export function pickHotDemandIds(seedDateStr) {
  const pool = ['wheat', 'carrot', 'strawberry', 'roast_chicken', 'smoked_pork', 'wagyu_steak', 'fresh_milk', 'tet_feast'];
  let hash = 0;
  for (let i = 0; i < seedDateStr.length; i++) {
    hash = (hash * 31 + seedDateStr.charCodeAt(i)) % 997;
  }
  const first = pool[hash % pool.length];
  const second = pool[(hash + 3) % pool.length];
  return first === second ? [first] : [first, second];
}

export function createInitialFarmWorld() {
  const todayStr = new Date().toISOString().slice(0, 10);
  return {
    farms: {
      boy: createDefaultFarm('boy'),
      girl: createDefaultFarm('girl'),
    },
    marketListings: [], // [{ uid, sellerRole, goodId, qty, priceEach, createdAt }]
    raidLogs: [], // [{ uid, actorRole, targetRole, message, timestamp }]
    hotDemandsDate: todayStr,
    hotDemands: pickHotDemandIds(todayStr),
    lastUpdated: Date.now(),
  };
}

export function normalizeFarm(raw, role = 'boy') {
  const def = createDefaultFarm(role);
  if (!raw || typeof raw !== 'object') return def;
  const plots = Array.from({ length: 6 }, (_, i) => {
    const p = Array.isArray(raw.plots) ? raw.plots[i] : null;
    return {
      id: i,
      cropId: p?.cropId || null,
      plantedAt: Number(p?.plantedAt || 0),
      durationMs: Number(p?.durationMs || 0),
    };
  });
  const animals = Array.from({ length: 4 }, (_, i) => {
    const a = Array.isArray(raw.animals) ? raw.animals[i] : null;
    return {
      id: i,
      animalId: a?.animalId || null,
      raisedAt: Number(a?.raisedAt || 0),
      durationMs: Number(a?.durationMs || 0),
      lastByproductAt: Number(a?.lastByproductAt || 0),
    };
  });
  return {
    ...def,
    ...raw,
    role,
    gold: Math.max(0, Number(raw.gold ?? def.gold)),
    diamonds: Math.max(0, Number(raw.diamonds ?? def.diamonds ?? 10)),
    exp: Math.max(0, Number(raw.exp ?? 0)),
    level: Math.max(1, Number(raw.level ?? 1)),
    buildings: { ...def.buildings, ...(raw.buildings || {}) },
    buildingPositions: {
      ...DEFAULT_BUILDING_POSITIONS,
      ...(raw.buildingPositions || {}),
    },
    decorations: Array.isArray(raw.decorations) ? raw.decorations : def.decorations,
    plots,
    animals,
    slaughterQueue: Array.isArray(raw.slaughterQueue) ? raw.slaughterQueue : [],
    inventory: raw.inventory && typeof raw.inventory === 'object' ? raw.inventory : {},
    items: { ...def.items, ...(raw.items || {}) },
    invisUntil: Number(raw.invisUntil || 0),
    guardActive: Boolean(raw.guardActive),
    questStats: { ...def.questStats, ...(raw.questStats || {}) },
    claimedQuests: raw.claimedQuests && typeof raw.claimedQuests === 'object' ? raw.claimedQuests : {},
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
    return { pct: 0, mature: false, remainingSec: 0, byproductReady: false, byproductWaitSec: 0 };
  }
  const cfg = FARM_ANIMALS[animalSlot.animalId];
  const elapsed = Math.max(0, nowMs - animalSlot.raisedAt);
  const pct = Math.min(1, elapsed / animalSlot.durationMs);
  const mature = pct >= 1;
  let byproductReady = false;
  let byproductWaitSec = 0;
  if (mature && cfg) {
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
    remainingSec: Math.max(0, Math.ceil((animalSlot.durationMs - elapsed) / 1000)),
    byproductReady,
    byproductWaitSec,
  };
}
