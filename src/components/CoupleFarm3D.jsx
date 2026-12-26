import React, { useState, useEffect, useMemo, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  ShoppingBag,
  Hammer,
  ScrollText,
  Sparkles,
  Package,
  Shield,
  EyeOff,
  X,
  Zap,
  Coins,
  Utensils,
  Store,
  RefreshCw,
} from 'lucide-react';
import { useCouple } from '../context/CoupleContext';
import {
  FARM_CROPS,
  FARM_ANIMALS,
  FARM_PRODUCTS,
  FARM_ITEMS,
  BUILDING_CONFIGS,
  FARM_QUESTS,
  getFarmGoodInfo,
  getUnlockedPlotCount,
  getUnlockedBarnCount,
  getSlaughterSlotCount,
  getSpeedMultiplier,
  getMeatPriceBonusMultiplier,
  getPlotProgress,
  getAnimalProgress,
  createInitialFarmWorld,
  normalizeFarmWorld,
} from '../data/farmData';
import {
  syncPullGameState,
  syncPushGameSubnode,
  syncPatchGameState,
  subscribeToGame,
} from '../utils/cloudSync';
import Farm3DScene from './Farm3DScene';

const FARM_GAME_ID = 'couple_farm_v1';
const FARM_LOCAL_KEY = 'couple_farm_world_v1';

export default function CoupleFarm3D() {
  const { coupleData, myRole } = useCouple();
  const partnerRole = myRole === 'boy' ? 'girl' : 'boy';

  const boyName = (coupleData.boy?.nickname || coupleData.boy?.name || 'Bug').trim().split(' ').pop();
  const girlName = (coupleData.girl?.nickname || coupleData.girl?.name || 'Heily').trim().split(' ').pop();
  const myName = myRole === 'boy' ? boyName : girlName;
  const partnerName = myRole === 'boy' ? girlName : boyName;

  const [world, setWorld] = useState(() => {
    try {
      const saved = localStorage.getItem(FARM_LOCAL_KEY);
      if (saved) return normalizeFarmWorld(JSON.parse(saved));
    } catch {}
    return createInitialFarmWorld();
  });
  const worldRef = useRef(world);
  useEffect(() => {
    worldRef.current = world;
    try {
      localStorage.setItem(FARM_LOCAL_KEY, JSON.stringify(world));
    } catch {}
  }, [world]);

  const [isVisitingState, setIsVisitingState] = useState(false);
  const viewingRole = isVisitingState ? partnerRole : myRole;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeModal, setActiveModal] = useState(null); // 'warehouse' | 'shop' | 'build' | 'quests' | 'raids' | null
  const [shopTab, setShopTab] = useState('buy'); // 'buy' | 'npc' | 'couple'
  const [contextTarget, setContextTarget] = useState(null); // { type: 'plot'|'animal'|'building', index, id }
  const [toastMsg, setToastMsg] = useState('');
  const [listingDraft, setListingDraft] = useState({ goodId: '', qty: 1, priceEach: 50 });

  // Đồng hồ đếm lùi 1 giây/lần cho cây, gia súc, lò mổ và phép tàn hình
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Đồng bộ Cloud + Realtime SSE cho nông trại
  useEffect(() => {
    let alive = true;
    syncPullGameState(FARM_GAME_ID).then((remote) => {
      if (alive && remote && remote.farms) {
        setWorld(normalizeFarmWorld(remote));
      }
    });

    const unsub = subscribeToGame(FARM_GAME_ID, (remote) => {
      if (alive && remote && remote.farms) {
        setWorld(normalizeFarmWorld(remote));
      }
    });

    return () => {
      alive = false;
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const showToast = (msg) => {
    setToastMsg(msg);
  };
  useEffect(() => {
    if (!toastMsg) return undefined;
    const t = setTimeout(() => setToastMsg(''), 3400);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const myFarm = world.farms[myRole];
  const activeFarm = world.farms[viewingRole] || myFarm;
  const isVisiting = isVisitingState;
  const stealthRemainSec = Math.max(0, Math.ceil(((myFarm.invisUntil || 0) - nowMs) / 1000));
  const isStealthActive = stealthRemainSec > 0;

  // Cập nhật riêng nông trại của mình (tránh ghi đè nhà đối phương khi chơi song song)
  const updateMyFarm = async (updater) => {
    const prevFarm = worldRef.current.farms[myRole];
    const nextFarm = typeof updater === 'function' ? updater(prevFarm) : updater;
    // Tự tính lên cấp mỗi 150 * level EXP
    let lv = nextFarm.level || 1;
    let xp = nextFarm.exp || 0;
    while (xp >= lv * 140) {
      xp -= lv * 140;
      lv += 1;
    }
    const leveledFarm = { ...nextFarm, level: lv, exp: xp };
    setWorld((prev) => ({
      ...prev,
      farms: { ...prev.farms, [myRole]: leveledFarm },
      lastUpdated: Date.now(),
    }));
    await syncPushGameSubnode(FARM_GAME_ID, `farms/${myRole}`, leveledFarm);
  };

  // Vá đồng bộ cả 2 nhà / chợ / nhật ký (khi trộm đồ hoặc mua đồ của nhau)
  const patchWorld = async (nextFarmsPartial, extraFields = {}) => {
    setWorld((prev) => {
      const mergedFarms = { ...prev.farms, ...nextFarmsPartial };
      return {
        ...prev,
        ...extraFields,
        farms: mergedFarms,
        lastUpdated: Date.now(),
      };
    });
    const patchBody = { ...extraFields };
    Object.entries(nextFarmsPartial).forEach(([r, f]) => {
      patchBody[`farms/${r}`] = f;
    });
    // Firebase PATCH không chấp nhận key có dấu / lẫn nested, nên đẩy từng subnode + patch root gọn
    const rootPatch = { ...extraFields };
    await Promise.all([
      ...Object.entries(nextFarmsPartial).map(([r, f]) =>
        syncPushGameSubnode(FARM_GAME_ID, `farms/${r}`, f)
      ),
      Object.keys(rootPatch).length > 0 ? syncPatchGameState(FARM_GAME_ID, rootPatch) : Promise.resolve(true),
    ]);
  };

  // Tổng hợp đồ chín trên nông trại đang xem
  const readySummary = useMemo(() => {
    const unlockedP = getUnlockedPlotCount(activeFarm.buildings?.house);
    const unlockedB = getUnlockedBarnCount(activeFarm.buildings?.barn);
    const readyPlots = (activeFarm.plots || [])
      .slice(0, unlockedP)
      .filter((p) => p.cropId && getPlotProgress(p, nowMs).ready).length;
    const readyByproducts = (activeFarm.animals || [])
      .slice(0, unlockedB)
      .filter((a) => a.animalId && getAnimalProgress(a, nowMs).byproductReady).length;
    const readyMeats = (activeFarm.slaughterQueue || []).filter((q) => q.readyAt <= nowMs).length;
    return { readyPlots, readyByproducts, readyMeats, total: readyPlots + readyByproducts + readyMeats };
  }, [activeFarm, nowMs]);

  const inventoryEntries = useMemo(
    () => Object.entries(myFarm.inventory || {}).filter(([, qty]) => Number(qty) > 0),
    [myFarm.inventory]
  );

  // ========= HÀNH ĐỘNG TRỒNG CÂY =========
  const handlePlantCrop = async (plotIdx, cropId) => {
    const cfg = FARM_CROPS[cropId];
    if (!cfg) return;
    if ((myFarm.buildings?.garden || 1) < cfg.minGardenLv) {
      showToast(`Cần nâng Vườn lên Lv.${cfg.minGardenLv} để trồng ${cfg.name}!`);
      return;
    }
    if (myFarm.gold < cfg.seedCost) {
      showToast(`Không đủ ${cfg.seedCost}💰 mua hạt ${cfg.name}!`);
      return;
    }
    const mult = getSpeedMultiplier(myFarm.buildings, 'garden');
    const durationMs = Math.max(8000, Math.round(cfg.growSeconds * 1000 * mult));
    await updateMyFarm((prev) => {
      const plots = [...prev.plots];
      plots[plotIdx] = { id: plotIdx, cropId, plantedAt: Date.now(), durationMs };
      return { ...prev, gold: prev.gold - cfg.seedCost, plots };
    });
    setContextTarget(null);
    showToast(`🌱 Đã gieo ${cfg.icon} ${cfg.name}!`);
  };

  const handleHarvestPlot = async (plotIdx) => {
    const plot = myFarm.plots?.[plotIdx];
    if (!plot?.cropId) return;
    const prog = getPlotProgress(plot, nowMs);
    if (!prog.ready) return;
    const cfg = FARM_CROPS[plot.cropId];
    const bonusChance = (myFarm.buildings?.garden || 1) >= 4 ? 0.25 : 0;
    const qty = Math.random() < bonusChance ? 2 : 1;

    await updateMyFarm((prev) => {
      const plots = [...prev.plots];
      plots[plotIdx] = { id: plotIdx, cropId: null, plantedAt: 0, durationMs: 0 };
      const inv = { ...(prev.inventory || {}) };
      inv[plot.cropId] = (inv[plot.cropId] || 0) + qty;
      return {
        ...prev,
        plots,
        inventory: inv,
        exp: prev.exp + (cfg?.exp || 10) * qty,
        questStats: {
          ...prev.questStats,
          harvestCount: (prev.questStats?.harvestCount || 0) + 1,
        },
      };
    });
    setContextTarget(null);
    showToast(`🌾 Thu hoạch +${qty} ${cfg?.icon} ${cfg?.name}!`);
  };

  const handleHarvestAllMine = async () => {
    if (isVisiting) return;
    const now = Date.now();
    let harvestedCrops = 0;
    let gatheredByproducts = 0;
    let collectedMeats = 0;
    let gainExp = 0;

    await updateMyFarm((prev) => {
      const inv = { ...(prev.inventory || {}) };
      const unlockedP = getUnlockedPlotCount(prev.buildings?.house);
      const unlockedB = getUnlockedBarnCount(prev.buildings?.barn);

      const plots = prev.plots.map((p, idx) => {
        if (idx < unlockedP && p.cropId && getPlotProgress(p, now).ready) {
          const bonus = (prev.buildings?.garden || 1) >= 4 && Math.random() < 0.25 ? 2 : 1;
          inv[p.cropId] = (inv[p.cropId] || 0) + bonus;
          gainExp += (FARM_CROPS[p.cropId]?.exp || 10) * bonus;
          harvestedCrops += 1;
          return { id: idx, cropId: null, plantedAt: 0, durationMs: 0 };
        }
        return p;
      });

      const animals = prev.animals.map((a, idx) => {
        if (idx < unlockedB && a.animalId) {
          const prog = getAnimalProgress(a, now);
          if (prog.byproductReady) {
            const ac = FARM_ANIMALS[a.animalId];
            if (ac) {
              inv[ac.byproductId] = (inv[ac.byproductId] || 0) + 1;
              gainExp += 15;
              gatheredByproducts += 1;
              return { ...a, lastByproductAt: now };
            }
          }
        }
        return a;
      });

      const remainingQueue = [];
      (prev.slaughterQueue || []).forEach((q) => {
        if (q.readyAt <= now) {
          inv[q.productId] = (inv[q.productId] || 0) + 1;
          gainExp += 35;
          collectedMeats += 1;
        } else {
          remainingQueue.push(q);
        }
      });

      return {
        ...prev,
        plots,
        animals,
        slaughterQueue: remainingQueue,
        inventory: inv,
        exp: prev.exp + gainExp,
        questStats: {
          ...prev.questStats,
          harvestCount: (prev.questStats?.harvestCount || 0) + harvestedCrops,
        },
      };
    });

    const sum = harvestedCrops + gatheredByproducts + collectedMeats;
    if (sum > 0) {
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
      showToast(`✨ Thu gọn ${harvestedCrops} cây, ${gatheredByproducts} trứng/sữa, ${collectedMeats} món Lò Mổ!`);
    }
  };

  // ========= HÀNH ĐỘNG CHĂN NUÔI & LÒ MỔ =========
  const handleRaiseAnimal = async (barnIdx, animalId) => {
    const cfg = FARM_ANIMALS[animalId];
    if (!cfg) return;
    if ((myFarm.buildings?.barn || 1) < cfg.minBarnLv) {
      showToast(`Cần nâng Chuồng lên Lv.${cfg.minBarnLv} để nuôi ${cfg.name}!`);
      return;
    }
    if (myFarm.gold < cfg.buyCost) {
      showToast(`Không đủ ${cfg.buyCost}💰 mua ${cfg.name}!`);
      return;
    }
    const mult = getSpeedMultiplier(myFarm.buildings, 'barn');
    const durationMs = Math.max(10000, Math.round(cfg.growSeconds * 1000 * mult));
    await updateMyFarm((prev) => {
      const animals = [...prev.animals];
      animals[barnIdx] = { id: barnIdx, animalId, raisedAt: Date.now(), durationMs, lastByproductAt: 0 };
      return { ...prev, gold: prev.gold - cfg.buyCost, animals };
    });
    setContextTarget(null);
    showToast(`${cfg.icon} Đã thả ${cfg.name} vào chuồng!`);
  };

  const handleCollectByproduct = async (barnIdx) => {
    const slot = myFarm.animals?.[barnIdx];
    if (!slot?.animalId) return;
    const prog = getAnimalProgress(slot, nowMs);
    if (!prog.byproductReady) return;
    const cfg = FARM_ANIMALS[slot.animalId];
    await updateMyFarm((prev) => {
      const animals = [...prev.animals];
      animals[barnIdx] = { ...slot, lastByproductAt: Date.now() };
      const inv = { ...(prev.inventory || {}) };
      inv[cfg.byproductId] = (inv[cfg.byproductId] || 0) + 1;
      return { ...prev, animals, inventory: inv, exp: prev.exp + 18 };
    });
    setContextTarget(null);
    showToast(`${cfg.byproductIcon} Thu được 1 ${cfg.byproductName}!`);
  };

  const handleSendToSlaughterhouse = async (barnIdx) => {
    const slot = myFarm.animals?.[barnIdx];
    if (!slot?.animalId) return;
    const prog = getAnimalProgress(slot, nowMs);
    if (!prog.mature) {
      showToast('Vật nuôi chưa lớn hẳn để đưa vào Lò Mổ!');
      return;
    }
    const maxSlots = getSlaughterSlotCount(myFarm.buildings?.slaughterhouse);
    if ((myFarm.slaughterQueue || []).length >= maxSlots) {
      showToast(`Lò Mổ Lv.${myFarm.buildings?.slaughterhouse} đang kín ${maxSlots} khay!`);
      return;
    }
    const cfg = FARM_ANIMALS[slot.animalId];
    const prod = FARM_PRODUCTS[cfg.slaughterProductId];
    const sMult = getSpeedMultiplier(myFarm.buildings, 'slaughterhouse');
    const procMs = Math.max(4000, Math.round((prod?.processSec || 15) * 1000 * sMult));

    await updateMyFarm((prev) => {
      const animals = [...prev.animals];
      animals[barnIdx] = { id: barnIdx, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0 };
      const queue = [
        ...(prev.slaughterQueue || []),
        {
          uid: `sq_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          productId: prod.id,
          startedAt: Date.now(),
          readyAt: Date.now() + procMs,
        },
      ];
      return {
        ...prev,
        animals,
        slaughterQueue: queue,
        exp: prev.exp + (cfg.exp || 30),
        questStats: {
          ...prev.questStats,
          slaughterCount: (prev.questStats?.slaughterCount || 0) + 1,
        },
      };
    });
    setContextTarget(null);
    showToast(`🔪 Đang chế biến ${prod.icon} ${prod.name} (${Math.ceil(procMs / 1000)}s)!`);
  };

  const handleCookCombo = async (comboId) => {
    const combo = FARM_PRODUCTS[comboId];
    if (!combo?.ingredients) return;
    const maxSlots = getSlaughterSlotCount(myFarm.buildings?.slaughterhouse);
    if ((myFarm.slaughterQueue || []).length >= maxSlots) {
      showToast(`Lò Mổ đang kín ${maxSlots} khay!`);
      return;
    }
    for (const [ingId, needQty] of Object.entries(combo.ingredients)) {
      if ((myFarm.inventory?.[ingId] || 0) < needQty) {
        const info = getFarmGoodInfo(ingId);
        showToast(`Thiếu ${needQty} ${info.icon} ${info.name}!`);
        return;
      }
    }
    const sMult = getSpeedMultiplier(myFarm.buildings, 'slaughterhouse');
    const procMs = Math.max(5000, Math.round((combo.processSec || 20) * 1000 * sMult));

    await updateMyFarm((prev) => {
      const inv = { ...(prev.inventory || {}) };
      Object.entries(combo.ingredients).forEach(([ingId, needQty]) => {
        inv[ingId] = Math.max(0, (inv[ingId] || 0) - needQty);
      });
      return {
        ...prev,
        inventory: inv,
        slaughterQueue: [
          ...(prev.slaughterQueue || []),
          {
            uid: `sq_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            productId: combo.id,
            startedAt: Date.now(),
            readyAt: Date.now() + procMs,
          },
        ],
        questStats: {
          ...prev.questStats,
          slaughterCount: (prev.questStats?.slaughterCount || 0) + 1,
        },
      };
    });
    showToast(`🍳 Đang chế biến ${combo.icon} ${combo.name}!`);
  };

  const handleUseFertilizer = async (targetType, idx) => {
    if ((myFarm.items?.fertilizer || 0) <= 0) {
      showToast('Hết Thuốc Tăng Tốc! Hãy mua ở Cửa Hàng hoặc làm Nhiệm Vụ.');
      return;
    }
    await updateMyFarm((prev) => {
      const items = { ...(prev.items || {}), fertilizer: Math.max(0, (prev.items?.fertilizer || 0) - 1) };
      if (targetType === 'plot') {
        const plots = [...prev.plots];
        const p = plots[idx];
        if (!p?.cropId) return prev;
        plots[idx] = { ...p, plantedAt: p.plantedAt - Math.round(p.durationMs * 0.5) };
        return { ...prev, items, plots };
      }
      const animals = [...prev.animals];
      const a = animals[idx];
      if (!a?.animalId) return prev;
      animals[idx] = { ...a, raisedAt: a.raisedAt - Math.round(a.durationMs * 0.5) };
      return { ...prev, items, animals };
    });
    showToast('⚡ Đã tưới Thuốc Tăng Tốc 50%!');
  };

  // ========= XÂY DỰNG & NÂNG CẤP =========
  const handleUpgradeBuilding = async (bKey) => {
    const cfg = BUILDING_CONFIGS[bKey];
    if (!cfg) return;
    const curLv = myFarm.buildings?.[bKey] || 1;
    if (curLv >= cfg.maxLevel) {
      showToast(`${cfg.name} đã đạt cấp tối đa Lv.${cfg.maxLevel}!`);
      return;
    }
    const cost = cfg.upgradeCosts[curLv];
    if (myFarm.gold < cost) {
      showToast(`Cần ${cost}💰 để nâng cấp ${cfg.name}!`);
      return;
    }
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      exp: prev.exp + 90 * curLv,
      buildings: { ...prev.buildings, [bKey]: curLv + 1 },
    }));
    confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
    showToast(`🏗️ Nâng cấp ${cfg.name} lên Lv.${curLv + 1}: ${cfg.levelNames[curLv]}!`);
  };

  // ========= CỬA HÀNG, NPC MUA & CHỢ ĐÔI TA =========
  const handleBuyItem = async (itemId) => {
    const item = FARM_ITEMS[itemId];
    if (!item) return;
    if (myFarm.gold < item.cost) {
      showToast(`Thiếu ${item.cost}💰 để mua ${item.name}!`);
      return;
    }
    await updateMyFarm((prev) => {
      if (itemId === 'guard_dog') {
        return { ...prev, gold: prev.gold - item.cost, guardActive: true };
      }
      return {
        ...prev,
        gold: prev.gold - item.cost,
        items: { ...(prev.items || {}), [itemId]: (prev.items?.[itemId] || 0) + 1 },
      };
    });
    showToast(`🛍️ Đã mua ${item.icon} ${item.name}!`);
  };

  const getNpcSellPrice = (goodId) => {
    const info = getFarmGoodInfo(goodId);
    const isHot = (world.hotDemands || []).includes(goodId);
    const meatBonus =
      info.kind === 'meat' || info.kind === 'combo'
        ? getMeatPriceBonusMultiplier(myFarm.buildings?.slaughterhouse)
        : 1;
    return Math.round(info.sellPrice * (isHot ? 1.4 : 1) * meatBonus);
  };

  const handleSellToNpc = async (goodId, qty) => {
    const have = myFarm.inventory?.[goodId] || 0;
    const sellQty = Math.min(have, qty);
    if (sellQty <= 0) return;
    const unitPrice = getNpcSellPrice(goodId);
    const totalGold = unitPrice * sellQty;
    const info = getFarmGoodInfo(goodId);

    await updateMyFarm((prev) => {
      const inv = { ...(prev.inventory || {}) };
      inv[goodId] = Math.max(0, (inv[goodId] || 0) - sellQty);
      return {
        ...prev,
        gold: prev.gold + totalGold,
        inventory: inv,
        exp: prev.exp + 8 * sellQty,
        questStats: {
          ...prev.questStats,
          sellCount: (prev.questStats?.sellCount || 0) + 1,
        },
      };
    });
    showToast(`💰 Bán ${sellQty} ${info.icon} ${info.name} cho NPC thu về +${totalGold}💰!`);
  };

  const handleListOnCoupleMarket = async () => {
    const { goodId, qty, priceEach } = listingDraft;
    const have = myFarm.inventory?.[goodId] || 0;
    const sendQty = Math.max(1, Math.min(have, Number(qty) || 1));
    const unitPrice = Math.max(1, Number(priceEach) || 10);
    if (!goodId || have < sendQty) {
      showToast('Không đủ số lượng trong Kho để bày bán!');
      return;
    }
    const nextMyFarm = {
      ...myFarm,
      inventory: {
        ...(myFarm.inventory || {}),
        [goodId]: Math.max(0, have - sendQty),
      },
    };
    const nextListings = [
      {
        uid: `mk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        sellerRole: myRole,
        goodId,
        qty: sendQty,
        priceEach: unitPrice,
        createdAt: Date.now(),
      },
      ...(worldRef.current.marketListings || []),
    ].slice(0, 20);

    await patchWorld({ [myRole]: nextMyFarm }, { marketListings: nextListings });
    const info = getFarmGoodInfo(goodId);
    showToast(`🏪 Đã bày ${sendQty} ${info.icon} ${info.name} (${unitPrice}💰/món) lên Chợ Đôi Ta!`);
  };

  const handleBuyFromCoupleMarket = async (listing) => {
    const totalCost = listing.qty * listing.priceEach;
    const isSelfCancel = listing.sellerRole === myRole;
    if (!isSelfCancel && myFarm.gold < totalCost) {
      showToast(`Cần ${totalCost}💰 để mua đơn hàng này!`);
      return;
    }
    const nextListings = (worldRef.current.marketListings || []).filter((l) => l.uid !== listing.uid);
    const info = getFarmGoodInfo(listing.goodId);

    if (isSelfCancel) {
      const nextMy = {
        ...myFarm,
        inventory: {
          ...(myFarm.inventory || {}),
          [listing.goodId]: (myFarm.inventory?.[listing.goodId] || 0) + listing.qty,
        },
      };
      await patchWorld({ [myRole]: nextMy }, { marketListings: nextListings });
      showToast(`↩️ Đã thu hồi ${listing.qty} ${info.icon} về Kho.`);
      return;
    }

    const seller = worldRef.current.farms[listing.sellerRole];
    const nextBuyer = {
      ...myFarm,
      gold: myFarm.gold - totalCost,
      inventory: {
        ...(myFarm.inventory || {}),
        [listing.goodId]: (myFarm.inventory?.[listing.goodId] || 0) + listing.qty,
      },
    };
    const nextSeller = {
      ...seller,
      gold: seller.gold + totalCost,
      questStats: {
        ...seller.questStats,
        sellCount: (seller.questStats?.sellCount || 0) + 1,
      },
    };
    await patchWorld(
      { [myRole]: nextBuyer, [listing.sellerRole]: nextSeller },
      { marketListings: nextListings }
    );
    showToast(`🤝 Đã mua ${listing.qty} ${info.icon} từ ${partnerName} (-${totalCost}💰)!`);
  };

  // ========= NHIỆM VỤ & PHÉP TÀNG HÌNH + TRỘM ĐỒ =========
  const handleClaimQuest = async (q) => {
    const curVal = myFarm.questStats?.[q.metric] || 0;
    const claimedRounds = myFarm.claimedQuests?.[q.id] || 0;
    const nextTarget = (claimedRounds + 1) * q.target;
    if (curVal < nextTarget) {
      showToast(`Chưa hoàn thành mốc ${curVal}/${nextTarget}!`);
      return;
    }
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold + q.rewardGold,
      exp: prev.exp + 50,
      items: {
        ...(prev.items || {}),
        [q.rewardItem.id]: (prev.items?.[q.rewardItem.id] || 0) + q.rewardItem.qty,
      },
      claimedQuests: { ...(prev.claimedQuests || {}), [q.id]: claimedRounds + 1 },
    }));
    confetti({ particleCount: 50, spread: 70, origin: { y: 0.65 } });
    showToast(`🎁 Nhận thưởng nhiệm vụ: ${q.rewardLabel}!`);
  };

  const handleActivateInvisibility = async () => {
    if (isStealthActive) {
      setIsVisitingState(true);
      showToast(`🫥 Đang tàng hình (${stealthRemainSec}s)! Chạm vào cây chín hoặc chuồng nhà ${partnerName} để chôm!`);
      return;
    }
    if ((myFarm.items?.invis_cloak || 0) <= 0) {
      showToast('Bạn chưa có Áo Choàng Tàn Hình! Làm Nhiệm Vụ hoặc mua tại Cửa Hàng.');
      return;
    }
    const until = Date.now() + 60000;
    await updateMyFarm((prev) => ({
      ...prev,
      items: { ...(prev.items || {}), invis_cloak: Math.max(0, (prev.items?.invis_cloak || 0) - 1) },
      invisUntil: until,
    }));
    setIsVisitingState(true);
    showToast(`🫥 Kích hoạt Tàn Hình 60s & đột nhập nhà ${partnerName}!`);
  };

  const handleStealFromPartner = async (targetType, idx) => {
    const targetFarm = worldRef.current.farms[partnerRole];
    const now = Date.now();
    const hasCloak = (myFarm.invisUntil || 0) > now;

    // Kiểm tra Chó Canh Vườn của đối phương khi KHÔNG có Áo Choàng Tàn Hình
    if (!hasCloak && targetFarm.guardActive) {
      const penalty = Math.min(myFarm.gold, 35);
      const nextMy = { ...myFarm, gold: myFarm.gold - penalty };
      const nextTarget = {
        ...targetFarm,
        gold: targetFarm.gold + penalty,
        guardActive: false,
        repelledCount: (targetFarm.repelledCount || 0) + 1,
      };
      const logEntry = {
        uid: `rd_${now}`,
        actorRole: myRole,
        targetRole: partnerRole,
        message: `🐕 Chó canh nhà ${partnerName} cắn hụt ${myName} khi trộm tay không! Phạt +${penalty}💰.`,
        timestamp: now,
      };
      await patchWorld(
        { [myRole]: nextMy, [partnerRole]: nextTarget },
        { raidLogs: [logEntry, ...(worldRef.current.raidLogs || [])].slice(0, 20) }
      );
      setContextTarget(null);
      showToast(`🐕 GÂU GÂU! Bị Chó canh nhà ${partnerName} phát hiện, nộp phạt ${penalty}💰! (Lần sau nhớ bật 🫥 Tàn Hình!)`);
      return;
    }

    // Thực hiện cuỗm đồ
    let stolenGoodId = null;
    let nextTarget = { ...targetFarm };

    if (targetType === 'plot') {
      const plot = targetFarm.plots?.[idx];
      if (!plot?.cropId || !getPlotProgress(plot, now).ready) {
        showToast('Cây này chưa chín, không chôm được!');
        return;
      }
      stolenGoodId = plot.cropId;
      const plots = [...targetFarm.plots];
      plots[idx] = { id: idx, cropId: null, plantedAt: 0, durationMs: 0 };
      nextTarget.plots = plots;
    } else if (targetType === 'animal') {
      const slot = targetFarm.animals?.[idx];
      if (!slot?.animalId) {
        showToast('Chuồng trống!');
        return;
      }
      const prog = getAnimalProgress(slot, now);
      if (!prog.mature) {
        showToast('Vật nuôi còn nhỏ, chưa mang đi được!');
        return;
      }
      const cfg = FARM_ANIMALS[slot.animalId];
      if (prog.byproductReady) {
        stolenGoodId = cfg.byproductId;
        const animals = [...targetFarm.animals];
        animals[idx] = { ...slot, lastByproductAt: now };
        nextTarget.animals = animals;
      } else {
        // Bắt luôn thịt chế biến nếu đang trưởng thành mà chưa có phụ phẩm!
        stolenGoodId = cfg.slaughterProductId;
        const animals = [...targetFarm.animals];
        animals[idx] = { id: idx, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0 };
        nextTarget.animals = animals;
      }
    } else if (targetType === 'slaughterhouse') {
      const readyIdx = (targetFarm.slaughterQueue || []).findIndex((q) => q.readyAt <= now);
      if (readyIdx === -1) {
        showToast(`Lò Mổ nhà ${partnerName} chưa có món nào nấu xong!`);
        return;
      }
      stolenGoodId = targetFarm.slaughterQueue[readyIdx].productId;
      nextTarget.slaughterQueue = targetFarm.slaughterQueue.filter((_, i) => i !== readyIdx);
    }

    if (!stolenGoodId) return;

    const info = getFarmGoodInfo(stolenGoodId);
    const bonusGold = hasCloak ? 25 : 10;
    const nextMy = {
      ...myFarm,
      gold: myFarm.gold + bonusGold,
      exp: myFarm.exp + 45,
      stolenCount: (myFarm.stolenCount || 0) + 1,
      inventory: {
        ...(myFarm.inventory || {}),
        [stolenGoodId]: (myFarm.inventory?.[stolenGoodId] || 0) + 1,
      },
      questStats: {
        ...myFarm.questStats,
        raidCount: (myFarm.questStats?.raidCount || 0) + 1,
      },
    };
    const logEntry = {
      uid: `rd_${now}`,
      actorRole: myRole,
      targetRole: partnerRole,
      message: `${hasCloak ? '🫥' : '🥷'} ${myName} vừa lẻn vào nhà ${partnerName} chôm gọn 1 ${info.icon} ${info.name}!`,
      timestamp: now,
    };

    await patchWorld(
      { [myRole]: nextMy, [partnerRole]: nextTarget },
      { raidLogs: [logEntry, ...(worldRef.current.raidLogs || [])].slice(0, 20) }
    );
    setContextTarget(null);
    confetti({ particleCount: 55, spread: 75, origin: { y: 0.65 } });
    showToast(`🥷 Thành công! Chôm 1 ${info.icon} ${info.name} (+${bonusGold}💰) về Kho!`);
  };

  // Khi bấm trực tiếp vào bất kỳ object 3D nào trên sân
  const handleSceneInteract = (payload) => {
    setContextTarget(payload);
  };

  const renderContextPopup = () => {
    if (!contextTarget) return null;

    // Đang thăm nhà đối phương -> Context CƯỚP / TRỘM ĐỒ
    if (isVisiting) {
      if (contextTarget.type === 'plot') {
        const plot = activeFarm.plots?.[contextTarget.index];
        const prog = getPlotProgress(plot, nowMs);
        const cfg = plot?.cropId ? FARM_CROPS[plot.cropId] : null;
        return (
          <div className="space-y-3 text-center">
            <div className="text-3xl">{cfg ? cfg.icon : '🟫'}</div>
            <h4 className="font-serif font-bold text-slate-800">
              {cfg ? `${cfg.name} nhà ${partnerName}` : `Luống đất trống #${contextTarget.index + 1}`}
            </h4>
            {cfg ? (
              prog.ready ? (
                <>
                  <p className="text-xs text-emerald-700 font-semibold">
                    Đã chín! {isStealthActive ? 'Bạn đang 🫥 Tàng Hình — chôm an toàn 100%!' : activeFarm.guardActive ? '⚠️ Nhà này đang có 🐕 Chó Canh Vườn!' : 'Có thể hái trộm ngay!'}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleStealFromPartner('plot', contextTarget.index)}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-rose-600 text-white text-xs font-bold shadow cursor-pointer"
                  >
                    🥷 Chôm Ngay {cfg.icon} {cfg.name}!
                  </button>
                </>
              ) : (
                <p className="text-xs text-amber-700">Còn {prog.remainingSec}s mới chín để trộm!</p>
              )
            ) : (
              <p className="text-xs text-slate-500">Chưa trồng cây gì để chôm.</p>
            )}
          </div>
        );
      }

      if (contextTarget.type === 'animal') {
        const slot = activeFarm.animals?.[contextTarget.index];
        const cfg = slot?.animalId ? FARM_ANIMALS[slot.animalId] : null;
        const prog = getAnimalProgress(slot, nowMs);
        return (
          <div className="space-y-3 text-center">
            <div className="text-3xl">{cfg ? cfg.icon : '🛖'}</div>
            <h4 className="font-serif font-bold text-slate-800">
              {cfg ? `${cfg.name} nhà ${partnerName}` : 'Chuồng trống'}
            </h4>
            {cfg && prog.mature ? (
              <>
                <p className="text-xs text-slate-600">
                  {prog.byproductReady
                    ? `Có ${cfg.byproductIcon} ${cfg.byproductName} sẵn sàng chôm!`
                    : `Có thể bắt nguyên ${cfg.icon} chuyển thành thịt mang về!`}
                </p>
                <button
                  type="button"
                  onClick={() => handleStealFromPartner('animal', contextTarget.index)}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-rose-600 text-white text-xs font-bold shadow cursor-pointer"
                >
                  🥷 Cuỗm Ngay!
                </button>
              </>
            ) : (
              <p className="text-xs text-slate-500">Chuồng này chưa có thành phẩm trưởng thành.</p>
            )}
          </div>
        );
      }

      if (contextTarget.type === 'building' && contextTarget.id === 'slaughterhouse') {
        const readyMeats = (activeFarm.slaughterQueue || []).filter((q) => q.readyAt <= nowMs);
        return (
          <div className="space-y-3 text-center">
            <div className="text-3xl">🔪</div>
            <h4 className="font-serif font-bold text-slate-800">Lò Mổ Nhà {partnerName}</h4>
            {readyMeats.length > 0 ? (
              <button
                type="button"
                onClick={() => handleStealFromPartner('slaughterhouse', 0)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-red-600 text-white text-xs font-bold shadow cursor-pointer"
              >
                🫥 Chôm 1 Món Thịt Đã Nấu Xong ({readyMeats.length} có sẵn)!
              </button>
            ) : (
              <p className="text-xs text-slate-500">Chưa có thịt nấu xong trên bếp nhà {partnerName}.</p>
            )}
          </div>
        );
      }

      return (
        <div className="space-y-2 text-center">
          <div className="text-3xl">🏡</div>
          <p className="text-xs text-slate-600">
            Bạn đang thăm nông trại của <strong>{partnerName}</strong>. Chạm vào luống cây chín, chuồng thú hoặc Lò Mổ để chôm đồ!
          </p>
        </div>
      );
    }

    // Đang ở NHÀ MÌNH -> Thao tác trực tiếp
    if (contextTarget.type === 'plot') {
      const idx = contextTarget.index;
      const unlocked = getUnlockedPlotCount(myFarm.buildings?.house);
      if (idx >= unlocked) {
        return (
          <div className="space-y-3 text-center">
            <div className="text-3xl">🔒</div>
            <h4 className="font-serif font-bold text-slate-800">Ô Đất #{idx + 1} Đang Khóa</h4>
            <p className="text-xs text-slate-500">
              Nâng cấp <strong>Nhà Ở Chính</strong> lên Lv.{idx === 4 ? 2 : 3} để mở khóa ô đất này!
            </p>
            <button
              type="button"
              onClick={() => {
                setContextTarget(null);
                setActiveModal('build');
              }}
              className="w-full py-2 rounded-xl bg-rose-500 text-white text-xs font-bold cursor-pointer"
            >
              🏗️ Mở Bảng Xây Dựng
            </button>
          </div>
        );
      }

      const plot = myFarm.plots?.[idx];
      if (!plot?.cropId) {
        return (
          <div className="space-y-2.5">
            <h4 className="font-serif font-bold text-slate-800 text-sm text-center">
              🌱 Gieo Hạt Vào Ô Đất #{idx + 1}
            </h4>
            <div className="grid grid-cols-1 gap-1.5 max-h-[46vh] overflow-y-auto pr-0.5">
              {Object.values(FARM_CROPS).map((c) => {
                const locked = (myFarm.buildings?.garden || 1) < c.minGardenLv;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={locked}
                    onClick={() => handlePlantCrop(idx, c.id)}
                    className={`flex items-center justify-between p-2 rounded-xl border text-left transition ${
                      locked
                        ? 'bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed'
                        : 'bg-emerald-50/70 hover:bg-emerald-100 border-emerald-200 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{c.icon}</span>
                      <div>
                        <div className="text-xs font-bold text-slate-800">{c.name}</div>
                        <div className="text-[10px] text-slate-500">
                          {locked ? `Cần Vườn Lv.${c.minGardenLv}` : `Chín ${c.growSeconds}s • Bán ${c.sellPrice}💰`}
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-amber-100 text-amber-800 text-[11px] font-bold">
                      {c.seedCost}💰
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      const cfg = FARM_CROPS[plot.cropId];
      const prog = getPlotProgress(plot, nowMs);
      return (
        <div className="space-y-3 text-center">
          <div className="text-4xl">{cfg?.icon}</div>
          <h4 className="font-serif font-bold text-slate-800">{cfg?.name}</h4>
          <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${prog.ready ? 'bg-amber-500' : 'bg-emerald-500'}`}
              style={{ width: `${Math.round(prog.pct * 100)}%` }}
            />
          </div>
          {prog.ready ? (
            <button
              type="button"
              onClick={() => handleHarvestPlot(idx)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-bold shadow cursor-pointer"
            >
              🌾 Thu Hoạch Ngay!
            </button>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-slate-600">Còn {prog.remainingSec}s sẽ thu hoạch được</p>
              <button
                type="button"
                onClick={() => handleUseFertilizer('plot', idx)}
                className="w-full py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold cursor-pointer"
              >
                ⚡ Tưới Tăng Tốc 50% (Có: {myFarm.items?.fertilizer || 0})
              </button>
            </div>
          )}
        </div>
      );
    }

    if (contextTarget.type === 'animal') {
      const idx = contextTarget.index;
      const unlocked = getUnlockedBarnCount(myFarm.buildings?.barn);
      if (idx >= unlocked) {
        return (
          <div className="space-y-3 text-center">
            <div className="text-3xl">🔒</div>
            <h4 className="font-serif font-bold text-slate-800">Chuồng #{idx + 1} Đang Khóa</h4>
            <p className="text-xs text-slate-500">
              Nâng cấp <strong>Trang Trại Chăn Nuôi</strong> lên Lv.{idx === 2 ? 2 : 3} để mở chuồng mới!
            </p>
            <button
              type="button"
              onClick={() => {
                setContextTarget(null);
                setActiveModal('build');
              }}
              className="w-full py-2 rounded-xl bg-amber-500 text-white text-xs font-bold cursor-pointer"
            >
              🏗️ Nâng Cấp Chuồng
            </button>
          </div>
        );
      }

      const slot = myFarm.animals?.[idx];
      if (!slot?.animalId) {
        return (
          <div className="space-y-2.5">
            <h4 className="font-serif font-bold text-slate-800 text-sm text-center">
              🐄 Chọn Con Giống Thả Chuồng #{idx + 1}
            </h4>
            <div className="grid grid-cols-1 gap-1.5 max-h-[46vh] overflow-y-auto">
              {Object.values(FARM_ANIMALS).map((a) => {
                const locked = (myFarm.buildings?.barn || 1) < a.minBarnLv;
                const meat = FARM_PRODUCTS[a.slaughterProductId];
                return (
                  <button
                    key={a.id}
                    type="button"
                    disabled={locked}
                    onClick={() => handleRaiseAnimal(idx, a.id)}
                    className={`flex items-center justify-between p-2 rounded-xl border text-left transition ${
                      locked
                        ? 'bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed'
                        : 'bg-amber-50/70 hover:bg-amber-100 border-amber-200 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{a.icon}</span>
                      <div>
                        <div className="text-xs font-bold text-slate-800">{a.name}</div>
                        <div className="text-[10px] text-slate-500">
                          {locked
                            ? `Cần Chuồng Lv.${a.minBarnLv}`
                            : `${a.byproductIcon} + Lò Mổ ra ${meat?.icon} ${meat?.sellPrice}💰`}
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-amber-100 text-amber-800 text-[11px] font-bold">
                      {a.buyCost}💰
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      const cfg = FARM_ANIMALS[slot.animalId];
      const meat = FARM_PRODUCTS[cfg.slaughterProductId];
      const prog = getAnimalProgress(slot, nowMs);
      return (
        <div className="space-y-3 text-center">
          <div className="text-4xl">{cfg.icon}</div>
          <h4 className="font-serif font-bold text-slate-800">{cfg.name}</h4>
          <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${prog.mature ? 'bg-rose-500' : 'bg-amber-500'}`}
              style={{ width: `${Math.round(prog.pct * 100)}%` }}
            />
          </div>
          {prog.mature ? (
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                disabled={!prog.byproductReady}
                onClick={() => handleCollectByproduct(idx)}
                className={`w-full py-2 rounded-xl text-xs font-bold ${
                  prog.byproductReady
                    ? 'bg-sky-500 hover:bg-sky-600 text-white cursor-pointer'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                {prog.byproductReady
                  ? `${cfg.byproductIcon} Thu ${cfg.byproductName} (${cfg.byproductPrice}💰)`
                  : `⏳ ${cfg.byproductName} hồi sau ${prog.byproductWaitSec}s`}
              </button>
              <button
                type="button"
                onClick={() => handleSendToSlaughterhouse(idx)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 text-white text-xs font-bold shadow cursor-pointer"
              >
                🔪 Đưa Vào Lò Mổ → {meat?.icon} {meat?.name} (~{meat?.sellPrice}💰)
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-slate-600">Đang lớn ({prog.remainingSec}s)</p>
              <button
                type="button"
                onClick={() => handleUseFertilizer('animal', idx)}
                className="w-full py-2 rounded-xl bg-sky-500 text-white text-xs font-bold cursor-pointer"
              >
                ⚡ Dùng Thuốc Tăng Tốc 50%
              </button>
            </div>
          )}
        </div>
      );
    }

    if (contextTarget.type === 'building') {
      const cfg = BUILDING_CONFIGS[contextTarget.id];
      const curLv = myFarm.buildings?.[contextTarget.id] || 1;
      const nextCost = cfg.upgradeCosts[curLv];
      return (
        <div className="space-y-3 text-center">
          <div className="text-4xl">{cfg.icon}</div>
          <h4 className="font-serif font-bold text-slate-800">
            {cfg.name} (Lv.{curLv}/{cfg.maxLevel})
          </h4>
          <p className="text-xs font-semibold text-rose-600">{cfg.levelNames[curLv - 1]}</p>
          <p className="text-xs text-slate-600">{cfg.benefits[curLv - 1]}</p>
          {curLv < cfg.maxLevel ? (
            <button
              type="button"
              onClick={() => handleUpgradeBuilding(cfg.id)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-white text-xs font-bold shadow cursor-pointer"
            >
              ⬆️ Nâng Lên Lv.{curLv + 1} ({nextCost}💰): {cfg.levelNames[curLv]}
            </button>
          ) : (
            <div className="text-xs font-bold text-emerald-600">👑 Đã đạt cấp tối đa!</div>
          )}
          {cfg.id === 'slaughterhouse' && (
            <button
              type="button"
              onClick={() => {
                setContextTarget(null);
                setActiveModal('warehouse');
              }}
              className="w-full py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
            >
              🔪 Mở Lò Mổ & Bếp Chế Biến
            </button>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-1.5 overflow-hidden select-none">
      {/* TOP BAR HUD SIÊU GỌN */}
      <div className="shrink-0 glass-card rounded-2xl px-2.5 py-1.5 border border-emerald-200/90 shadow-xs flex flex-wrap items-center justify-between gap-1.5">
        {/* Chuyển Nông Trại Của Mình <-> Nông Trại Đối Phương */}
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-full border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setIsVisitingState(false);
              setContextTarget(null);
            }}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
              !isVisiting
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-2xs'
                : 'text-slate-600 hover:text-emerald-700'
            }`}
          >
            🏡 Vườn {myName}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsVisitingState(true);
              setContextTarget(null);
            }}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
              isVisiting
                ? 'bg-gradient-to-r from-purple-600 to-rose-500 text-white shadow-2xs'
                : 'text-slate-600 hover:text-purple-700'
            }`}
          >
            🕵️ Nhà {partnerName}
          </button>
        </div>

        {/* Chỉ số Tài Sản & Bảo Vệ / Tàn Hình */}
        <div className="flex items-center gap-1.5 text-[11px] font-bold">
          <span className="px-2 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1">
            <Coins className="w-3.5 h-3.5 text-amber-600" />
            {myFarm.gold.toLocaleString()}g
          </span>
          <span className="px-2 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
            Lv.{myFarm.level}
          </span>
          {myFarm.guardActive && (
            <span className="hidden xs:inline-flex items-center gap-0.5 px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200" title="Chó canh vườn đang trực">
              🐕 Bảo vệ
            </span>
          )}
          <button
            type="button"
            onClick={handleActivateInvisibility}
            className={`px-2.5 py-1 rounded-full border flex items-center gap-1 transition cursor-pointer ${
              isStealthActive
                ? 'bg-purple-600 text-white border-purple-400 animate-pulse shadow'
                : (myFarm.items?.invis_cloak || 0) > 0
                ? 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
                : 'bg-slate-50 text-slate-400 border-slate-200'
            }`}
            title="Kích hoạt Áo Choàng Tàn Hình sang nhà đối phương trộm đồ"
          >
            <EyeOff className="w-3 h-3" />
            <span>{isStealthActive ? `Tàn hình ${stealthRemainSec}s` : `Tàn hình (${myFarm.items?.invis_cloak || 0})`}</span>
          </button>
        </div>
      </div>

      {/* TOAST / CAMERA AN NINH MINI */}
      {(toastMsg || world.raidLogs?.[0]) && (
        <div className="shrink-0 px-3 py-1 rounded-xl bg-white/90 border border-amber-200 text-[11px] font-medium text-slate-700 flex items-center justify-between gap-2 truncate shadow-2xs">
          <span className="truncate">
            {toastMsg ? `✨ ${toastMsg}` : world.raidLogs[0].message}
          </span>
          {isVisiting && (
            <span className="shrink-0 text-[10px] font-bold text-purple-700">
              {isStealthActive ? '🫥 Đang ẩn thân' : '👀 Chế độ thăm/trộm'}
            </span>
          )}
        </div>
      )}

      {/* KHUNG SÂN CHƠI 3D TRỰC TIẾP (CHIẾM TOÀN BỘ PHẦN GIỮA) */}
      <div className="relative flex-1 min-h-0 rounded-2xl border-2 border-emerald-200/90 shadow-lg overflow-hidden">
        <Farm3DScene
          farm={activeFarm}
          isVisiting={isVisiting}
          isStealthActive={isStealthActive && isVisiting}
          onInteract={handleSceneInteract}
        />

        {/* Chip hướng dẫn nổi góc trên trái */}
        <div className="absolute top-2.5 left-2.5 pointer-events-none px-2.5 py-1 rounded-full bg-slate-900/65 text-white text-[10px] font-semibold backdrop-blur-xs">
          {isVisiting
            ? `🕵️ Chạm cây/chuồng nhà ${partnerName} để chôm đồ!`
            : '👆 Xoay 360° • Chạm trực tiếp vào đất, chuồng, nhà hoặc Lò Mổ'}
        </div>

        {/* Nút thu hoạch tất cả nổi khi có đồ chín tại nhà mình */}
        {!isVisiting && readySummary.total > 0 && (
          <button
            type="button"
            onClick={handleHarvestAllMine}
            className="absolute left-2.5 bottom-2.5 z-10 px-3.5 py-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-extrabold shadow-lg flex items-center gap-1.5 animate-bounce cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Thu Hoạch Nhanh ({readySummary.total})</span>
          </button>
        )}

        {/* Khi đang sang nhà đối phương và Lò Mổ nhà kia có thịt chín */}
        {isVisiting && readySummary.readyMeats > 0 && (
          <button
            type="button"
            onClick={() => handleStealFromPartner('slaughterhouse', 0)}
            className="absolute left-2.5 bottom-2.5 z-10 px-3.5 py-2 rounded-full bg-gradient-to-r from-purple-600 to-red-600 text-white text-xs font-extrabold shadow-lg flex items-center gap-1.5 cursor-pointer"
          >
            <span>🫥 Chôm Thịt Lò Mổ ({readySummary.readyMeats})</span>
          </button>
        )}
      </div>

      {/* THANH MENU HÀNH ĐỘNG ĐÁY (5 NÚT CHỨC NĂNG LỚN) */}
      <div className="shrink-0 grid grid-cols-5 gap-1 sm:gap-2">
        <button
          type="button"
          onClick={() => setActiveModal('warehouse')}
          className="py-2 px-1 rounded-2xl bg-white hover:bg-rose-50 border border-rose-200 shadow-xs flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-xs font-bold text-slate-700 cursor-pointer"
        >
          <Package className="w-4 h-4 text-rose-500" />
          <span className="truncate max-w-full">Kho &amp; Lò Mổ</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('shop')}
          className="py-2 px-1 rounded-2xl bg-white hover:bg-amber-50 border border-amber-200 shadow-xs flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-xs font-bold text-slate-700 cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4 text-amber-500" />
          <span className="truncate max-w-full">Cửa Hàng</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('build')}
          className="py-2 px-1 rounded-2xl bg-white hover:bg-emerald-50 border border-emerald-200 shadow-xs flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-xs font-bold text-slate-700 cursor-pointer"
        >
          <Hammer className="w-4 h-4 text-emerald-600" />
          <span className="truncate max-w-full">Xây Dựng</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('quests')}
          className="py-2 px-1 rounded-2xl bg-white hover:bg-sky-50 border border-sky-200 shadow-xs flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-xs font-bold text-slate-700 cursor-pointer"
        >
          <ScrollText className="w-4 h-4 text-sky-600" />
          <span className="truncate max-w-full">Nhiệm Vụ</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('raids')}
          className="py-2 px-1 rounded-2xl bg-white hover:bg-purple-50 border border-purple-200 shadow-xs flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-xs font-bold text-slate-700 cursor-pointer"
        >
          <Shield className="w-4 h-4 text-purple-600" />
          <span className="truncate max-w-full">Đột Nhập</span>
        </button>
      </div>

      {/* CONTEXT POPUP KHI CHẠM TRỰC TIẾP LÊN ĐỒ VẬT 3D */}
      {contextTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setContextTarget(null)}
        >
          <div
            className="bg-white w-full max-w-xs rounded-3xl p-4 shadow-2xl border border-rose-200 relative animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setContextTarget(null)}
              className="absolute top-3 right-3 w-7 h-7 rounded-full bg-slate-100 hover:bg-rose-100 text-slate-500 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {renderContextPopup()}
          </div>
        </div>
      )}

      {/* CÁC MODAL CHỨC NĂNG LỚN (KHÔNG SCROLL NỀN APP) */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-sm"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="bg-white w-full max-w-lg max-h-[85dvh] rounded-3xl shadow-2xl border border-rose-200 flex flex-col overflow-hidden animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="shrink-0 px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-rose-50 to-amber-50">
              <div className="font-serif font-bold text-slate-800 text-sm sm:text-base">
                {activeModal === 'warehouse' && '📦 Kho Nông Sản & 🔪 Lò Mổ Chế Biến'}
                {activeModal === 'shop' && '🏪 Cửa Hàng & Chợ Giao Thương'}
                {activeModal === 'build' && '🏗️ Nâng Cấp Công Trình 3D'}
                {activeModal === 'quests' && '📜 Nhiệm Vụ Kiếm Phép & Vàng'}
                {activeModal === 'raids' && '🕵️ Trung Tâm Đột Nhập & Camera'}
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                  {myFarm.gold.toLocaleString()}💰
                </span>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="w-7 h-7 rounded-full bg-white hover:bg-rose-100 text-slate-600 flex items-center justify-center border border-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body Modal */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              {/* 1. KHO & LÒ MỔ */}
              {activeModal === 'warehouse' && (
                <>
                  {/* Khay Lò Mổ đang chạy */}
                  <div className="p-3 rounded-2xl bg-red-50/70 border border-red-200 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-red-800">
                      <span>🔪 Khay Lò Mổ ({(myFarm.slaughterQueue || []).length}/{getSlaughterSlotCount(myFarm.buildings?.slaughterhouse)})</span>
                      <span className="text-[11px] text-amber-700">
                        Giá thịt +{Math.round((getMeatPriceBonusMultiplier(myFarm.buildings?.slaughterhouse) - 1) * 100)}%
                      </span>
                    </div>
                    {(myFarm.slaughterQueue || []).length === 0 ? (
                      <p className="text-xs text-slate-500">Chạm vào vật nuôi trưởng thành trong chuồng để đưa vào Lò Mổ, hoặc nấu Combo bên dưới!</p>
                    ) : (
                      <div className="space-y-1.5">
                        {myFarm.slaughterQueue.map((q) => {
                          const pInfo = getFarmGoodInfo(q.productId);
                          const rem = Math.max(0, Math.ceil((q.readyAt - nowMs) / 1000));
                          return (
                            <div key={q.uid} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-xl border border-red-100 text-xs">
                              <span className="font-bold text-slate-700">
                                {pInfo.icon} {pInfo.name}
                              </span>
                              {rem === 0 ? (
                                <button
                                  type="button"
                                  onClick={handleHarvestAllMine}
                                  className="px-2.5 py-1 rounded-lg bg-amber-500 text-white font-bold text-[11px] cursor-pointer"
                                >
                                  Nhận Ngay!
                                </button>
                              ) : (
                                <span className="text-red-600 font-bold">{rem}s</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Công thức Combo */}
                    <div className="pt-2 border-t border-red-200/70 space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                        <Utensils className="w-3.5 h-3.5 text-red-600" />
                        Chế Biến Món Đặc Biệt (Tăng Vượt Bậc Tiền Vàng):
                      </div>
                      {['tet_feast', 'luxury_steak_set'].map((cid) => {
                        const c = FARM_PRODUCTS[cid];
                        const ingsText = Object.entries(c.ingredients)
                          .map(([iid, q]) => `${getFarmGoodInfo(iid).icon}x${q}`)
                          .join(' + ');
                        return (
                          <div key={cid} className="flex items-center justify-between bg-white p-2 rounded-xl border border-amber-200 text-xs">
                            <div>
                              <div className="font-bold text-slate-800">{c.icon} {c.name}</div>
                              <div className="text-[10px] text-slate-500">Cần: {ingsText} → Bán ~{c.sellPrice}💰</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCookCombo(cid)}
                              className="px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-[11px] cursor-pointer"
                            >
                              Chế Biến
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Kho nông sản & thành phẩm */}
                  <div className="space-y-2">
                    <h5 className="text-xs font-bold text-slate-700">🧺 Kho Hàng Của Bạn</h5>
                    {inventoryEntries.length === 0 ? (
                      <p className="text-xs text-slate-400">Kho đang trống. Hãy thu hoạch cây trồng hoặc chăn nuôi!</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {inventoryEntries.map(([gid, qty]) => {
                          const info = getFarmGoodInfo(gid);
                          return (
                            <div key={gid} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xl">{info.icon}</span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-800 truncate">{info.name}</div>
                                  <div className="text-[10px] text-slate-500">SL: {qty} • ~{info.sellPrice}💰</div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* 2. CỬA HÀNG & CHỢ */}
              {activeModal === 'shop' && (
                <>
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setShopTab('buy')}
                      className={`py-1.5 rounded-xl cursor-pointer ${shopTab === 'buy' ? 'bg-white text-rose-600 shadow-2xs' : 'text-slate-600'}`}
                    >
                      🛒 Mua Phép &amp; Giống
                    </button>
                    <button
                      type="button"
                      onClick={() => setShopTab('npc')}
                      className={`py-1.5 rounded-xl cursor-pointer ${shopTab === 'npc' ? 'bg-white text-amber-700 shadow-2xs' : 'text-slate-600'}`}
                    >
                      🏦 Máy Thu Mua
                    </button>
                    <button
                      type="button"
                      onClick={() => setShopTab('couple')}
                      className={`py-1.5 rounded-xl cursor-pointer ${shopTab === 'couple' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600'}`}
                    >
                      🤝 Chợ Đôi Ta
                    </button>
                  </div>

                  {shopTab === 'buy' && (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-purple-700">✨ Phép Thuật &amp; Bảo Vệ</div>
                        {Object.values(FARM_ITEMS).map((it) => (
                          <div key={it.id} className="p-2.5 rounded-2xl bg-purple-50/60 border border-purple-200 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-2xl">{it.icon}</span>
                              <div>
                                <div className="text-xs font-bold text-slate-800">{it.name}</div>
                                <div className="text-[10px] text-slate-500">{it.desc}</div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleBuyItem(it.id)}
                              className="shrink-0 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer"
                            >
                              {it.cost}💰
                            </button>
                          </div>
                        ))}
                      </div>
                      <p className="text-[11px] text-slate-500 text-center">
                        💡 Mẹo: Để gieo hạt giống hoặc mua gia súc, bạn chạm trực tiếp vào ô đất hoặc ô chuồng trống trên sân 3D!
                      </p>
                    </div>
                  )}

                  {shopTab === 'npc' && (
                    <div className="space-y-2.5">
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
                        <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                          <strong>Nhu Cầu HOT Hôm Nay (x1.4 giá):</strong>{' '}
                          {(world.hotDemands || []).map((id) => `${getFarmGoodInfo(id).icon} ${getFarmGoodInfo(id).name}`).join(' & ')}
                        </span>
                      </div>
                      {inventoryEntries.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-4">Kho trống! Hãy thu hoạch nông sản để bán cho NPC.</p>
                      ) : (
                        inventoryEntries.map(([gid, qty]) => {
                          const info = getFarmGoodInfo(gid);
                          const price = getNpcSellPrice(gid);
                          const isHot = (world.hotDemands || []).includes(gid);
                          return (
                            <div key={gid} className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-2xl">{info.icon}</span>
                                <div>
                                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1">
                                    <span>{info.name} (x{qty})</span>
                                    {isHot && <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px]">HOT x1.4</span>}
                                  </div>
                                  <div className="text-[10px] text-emerald-700 font-semibold">Giá NPC: {price}💰 / món</div>
                                </div>
                              </div>
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleSellToNpc(gid, 1)}
                                  className="px-2.5 py-1.5 rounded-xl bg-amber-500 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Bán 1
                                </button>
                                {qty > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleSellToNpc(gid, qty)}
                                    className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                                  >
                                    Hết
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {shopTab === 'couple' && (
                    <div className="space-y-3">
                      {/* Form đăng bán cho đối phương */}
                      <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                        <div className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                          <Store className="w-3.5 h-3.5" /> Đăng Bán Trên Sạp Chợ Chung ({partnerName} có thể mua!)
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-xs">
                          <select
                            value={listingDraft.goodId}
                            onChange={(e) => {
                              const gid = e.target.value;
                              const baseP = gid ? getFarmGoodInfo(gid).sellPrice : 50;
                              setListingDraft((d) => ({ ...d, goodId: gid, priceEach: baseP }));
                            }}
                            className="col-span-3 sm:col-span-1 px-2 py-1.5 rounded-xl border border-emerald-200 bg-white text-xs"
                          >
                            <option value="">-- Chọn món --</option>
                            {inventoryEntries.map(([gid, q]) => (
                              <option key={gid} value={gid}>
                                {getFarmGoodInfo(gid).icon} {getFarmGoodInfo(gid).name} ({q})
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={1}
                            max={99}
                            value={listingDraft.qty}
                            onChange={(e) => setListingDraft((d) => ({ ...d, qty: Number(e.target.value) }))}
                            className="px-2 py-1.5 rounded-xl border border-emerald-200 bg-white text-xs"
                            placeholder="SL"
                          />
                          <input
                            type="number"
                            min={1}
                            value={listingDraft.priceEach}
                            onChange={(e) => setListingDraft((d) => ({ ...d, priceEach: Number(e.target.value) }))}
                            className="px-2 py-1.5 rounded-xl border border-emerald-200 bg-white text-xs"
                            placeholder="Giá/món"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleListOnCoupleMarket}
                          className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          📤 Bày Lên Sạp Chợ Đôi Ta
                        </button>
                      </div>

                      {/* Danh sách sạp đang bán */}
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-slate-700">🛒 Sạp Đang Bày Bán</div>
                        {(world.marketListings || []).length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-3">Chưa có ai bày bán món gì.</p>
                        ) : (
                          world.marketListings.map((mk) => {
                            const info = getFarmGoodInfo(mk.goodId);
                            const isMine = mk.sellerRole === myRole;
                            return (
                              <div key={mk.uid} className="p-2.5 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="text-2xl">{info.icon}</span>
                                  <div>
                                    <div className="font-bold text-slate-800">{info.name} x{mk.qty}</div>
                                    <div className="text-[10px] text-slate-500">
                                      Người bán: <strong>{mk.sellerRole === 'boy' ? boyName : girlName}</strong> • {mk.priceEach}💰/món
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleBuyFromCoupleMarket(mk)}
                                  className={`px-3 py-1.5 rounded-xl font-bold text-[11px] cursor-pointer ${
                                    isMine
                                      ? 'bg-slate-100 text-slate-600 hover:bg-rose-100'
                                      : 'bg-rose-500 hover:bg-rose-600 text-white'
                                  }`}
                                >
                                  {isMine ? 'Thu hồi' : `Mua (${mk.qty * mk.priceEach}💰)`}
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* 3. XÂY DỰNG & NÂNG CẤP */}
              {activeModal === 'build' && (
                <div className="space-y-2.5">
                  {Object.values(BUILDING_CONFIGS).map((cfg) => {
                    const lv = myFarm.buildings?.[cfg.id] || 1;
                    const isMax = lv >= cfg.maxLevel;
                    const cost = cfg.upgradeCosts[lv];
                    return (
                      <div key={cfg.id} className="p-3 rounded-2xl bg-emerald-50/50 border border-emerald-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-2xl">{cfg.icon}</span>
                            <div>
                              <div className="text-xs font-bold text-slate-800">
                                {cfg.name} — <span className="text-rose-600">Lv.{lv}/{cfg.maxLevel}</span>
                              </div>
                              <div className="text-[11px] font-semibold text-emerald-700">{cfg.levelNames[lv - 1]}</div>
                            </div>
                          </div>
                          {!isMax ? (
                            <button
                              type="button"
                              onClick={() => handleUpgradeBuilding(cfg.id)}
                              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-white text-xs font-bold shadow cursor-pointer"
                            >
                              ⬆️ {cost}💰
                            </button>
                          ) : (
                            <span className="px-2 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                              MAX
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 bg-white/80 px-2.5 py-1.5 rounded-xl border border-slate-100">
                          {isMax ? cfg.benefits[lv - 1] : `Cấp tiếp theo: ${cfg.benefits[lv]}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 4. NHIỆM VỤ */}
              {activeModal === 'quests' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-sky-700 bg-sky-50 border border-sky-200 p-2.5 rounded-xl">
                    💡 Hoàn thành nhiệm vụ để nhận miễn phí <strong>🫥 Áo Choàng Tàn Hình</strong> đi trộm nhà đối phương!
                  </p>
                  {FARM_QUESTS.map((q) => {
                    const cur = myFarm.questStats?.[q.metric] || 0;
                    const claimed = myFarm.claimedQuests?.[q.id] || 0;
                    const target = (claimed + 1) * q.target;
                    const ready = cur >= target;
                    return (
                      <div key={q.id} className="p-3 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-800">{q.title}</div>
                          <div className="text-[11px] text-emerald-700 font-semibold">{q.rewardLabel}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            Tiến độ: {Math.min(cur, target)}/{target} (Đã nhận {claimed} lần)
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!ready}
                          onClick={() => handleClaimQuest(q)}
                          className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold ${
                            ready
                              ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow cursor-pointer'
                              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {ready ? 'Nhận Thưởng' : 'Đang làm'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 5. TRUNG TÂM ĐỘT NHẬP & CAMERA AN NINH */}
              {activeModal === 'raids' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-2xl bg-gradient-to-r from-purple-900 to-rose-900 text-white space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>🫥 Áo Choàng Tàn Hình đang có: {myFarm.items?.invis_cloak || 0}</span>
                      <span>🐕 Chó Canh nhà bạn: {myFarm.guardActive ? 'Đang trực' : 'Chưa đặt'}</span>
                    </div>
                    <p className="text-[11px] text-purple-100 leading-relaxed">
                      Bật Tàn Hình để lẻn qua Chó Canh nhà {partnerName} trong 60s và chạm vào cây chín, chuồng thú hoặc Lò Mổ để chôm!
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveModal(null);
                          handleActivateInvisibility();
                        }}
                        className="flex-1 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                      >
                        {isStealthActive ? `🫥 Vào Nhà ${partnerName} (${stealthRemainSec}s)` : '🫥 Bật Tàn Hình & Đột Nhập'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveModal(null);
                          setIsVisitingState(true);
                        }}
                        className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
                      >
                        👀 Trộm Tay Không
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-700 flex items-center justify-between">
                      <span>📹 Nhật Ký Camera An Ninh</span>
                      <button
                        type="button"
                        onClick={() =>
                          syncPullGameState(FARM_GAME_ID).then((r) => r?.farms && setWorld(normalizeFarmWorld(r)))
                        }
                        className="text-[11px] text-sky-600 flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" /> Làm mới
                      </button>
                    </div>
                    {(world.raidLogs || []).length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-4">Vườn bình yên, chưa có vụ trộm nào!</p>
                    ) : (
                      world.raidLogs.map((log) => (
                        <div key={log.uid} className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                          {log.message}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
