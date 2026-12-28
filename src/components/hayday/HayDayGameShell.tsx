import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useCouple } from '../../context/CoupleContext';
import {
  ActiveToolMode,
  BuildingKey,
  CoupleRole,
  FarmState,
  FarmWorldState,
  FloatingPanelId,
  MarketListing,
  SceneInteractTarget,
} from '../../types/game';
import {
  BUILDING_CONFIGS,
  DEFAULT_BUILDING_POSITIONS,
  FARM_ACHIEVEMENTS,
  FARM_ANIMALS,
  FARM_CROPS,
  FARM_DECORATIONS,
  FARM_ITEMS,
  FARM_PRODUCTS,
  FARM_QUESTS,
  createInitialFarmWorld,
  getAnimalProgress,
  getFarmGoodInfo,
  getPlotProgress,
  getSlaughterSlotCount,
  getSpeedMultiplier,
  getUnlockedBarnCount,
  getUnlockedPlotCount,
  normalizeFarmWorld,
} from '../../data/farmData';
import { BARN_COORDS, PLOT_COORDS } from '../../game/scenes/FarmWorldScene';
import {
  subscribeToGame,
  syncPatchGameState,
  syncPullGameState,
  syncPushGameSubnode,
} from '../../utils/cloudSync';
import FarmCanvasHost, { FarmCanvasHandle } from './FarmCanvasHost';
import HayDayTopBar from './HayDayTopBar';
import HayDaySidebars from './HayDaySidebars';
import HayDayBottomToolbar from './HayDayBottomToolbar';
import HayDayFloatingPanels from './HayDayFloatingPanels';

const FARM_GAME_ID = 'couple_farm_v1';
const FARM_LOCAL_KEY = 'couple_farm_world_v1';

const getNow = () => Date.now();
const makeUid = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const rollChance = (prob: number) => Math.random() < prob;

function isCellOccupied(farm: FarmState, gx: number, gy: number): boolean {
  if (gy === 0) return true;
  if (gx === 5 && gy >= 2 && gy <= 11) return true;
  if (gy === 6 && gx >= 2 && gx <= 11) return true;
  if (gx === 11 && gy >= 1 && gy <= 11) return true;
  if (gy === 11 && gx >= 1 && gx <= 11) return true;
  if (PLOT_COORDS.some((p) => p.gx === gx && p.gy === gy)) return true;
  if (BARN_COORDS.some((b) => b.gx === gx && b.gy === gy)) return true;
  const bPos = { ...DEFAULT_BUILDING_POSITIONS, ...(farm.buildingPositions || {}) };
  if (Object.values(bPos).some((p) => p && p.gx === gx && p.gy === gy)) return true;
  if ((farm.decorations || []).some((d) => d.gx === gx && d.gy === gy)) return true;
  return false;
}

interface TypedCoupleContext {
  coupleData: {
    boy?: { nickname?: string; name?: string; avatar?: string };
    girl?: { nickname?: string; name?: string; avatar?: string };
  };
  myRole: CoupleRole;
}

export default function HayDayGameShell() {
  const { coupleData, myRole } = useCouple() as unknown as TypedCoupleContext;
  const partnerRole: CoupleRole = myRole === 'boy' ? 'girl' : 'boy';

  const boyName = (coupleData.boy?.nickname || coupleData.boy?.name || 'Bug').trim().split(' ').pop() || 'Bug';
  const girlName = (coupleData.girl?.nickname || coupleData.girl?.name || 'Heily').trim().split(' ').pop() || 'Heily';
  const boyAvatar = coupleData.boy?.avatar || '/images/avatar-boy.svg';
  const girlAvatar = coupleData.girl?.avatar || '/images/avatar-girl.svg';
  const myName = myRole === 'boy' ? boyName : girlName;
  const partnerName = myRole === 'boy' ? girlName : boyName;

  const canvasRef = useRef<FarmCanvasHandle | null>(null);

  const [world, setWorld] = useState<FarmWorldState>(() => {
    try {
      const saved = localStorage.getItem(FARM_LOCAL_KEY);
      if (saved) return normalizeFarmWorld(JSON.parse(saved)) as FarmWorldState;
    } catch {}
    return createInitialFarmWorld() as FarmWorldState;
  });
  const worldRef = useRef<FarmWorldState>(world);
  useEffect(() => {
    worldRef.current = world;
    try {
      localStorage.setItem(FARM_LOCAL_KEY, JSON.stringify(world));
    } catch {}
  }, [world]);

  const [isVisiting, setIsVisiting] = useState(false);
  const [toolMode, setToolMode] = useState<ActiveToolMode>({ kind: 'inspect' });
  const [activePanel, setActivePanel] = useState<FloatingPanelId>(null);
  const [contextTarget, setContextTarget] = useState<SceneInteractTarget | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => getNow());
  const [toastMsg, setToastMsg] = useState('');

  useEffect(() => {
    const id = setInterval(() => setNowMs(getNow()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toastMsg) return undefined;
    const t = setTimeout(() => setToastMsg(''), 3400);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    let alive = true;
    syncPullGameState(FARM_GAME_ID).then((remote: unknown) => {
      if (alive && remote && typeof remote === 'object' && 'farms' in remote) {
        setWorld(normalizeFarmWorld(remote) as FarmWorldState);
      }
    });
    const unsub = subscribeToGame(FARM_GAME_ID, (remote: unknown) => {
      if (alive && remote && typeof remote === 'object' && 'farms' in remote) {
        setWorld(normalizeFarmWorld(remote) as FarmWorldState);
      }
    });
    return () => {
      alive = false;
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const myFarm = world.farms[myRole];
  const viewingRole: CoupleRole = isVisiting ? partnerRole : myRole;
  const activeFarm = world.farms[viewingRole] || myFarm;
  const stealthRemainSec = Math.max(0, Math.ceil(((myFarm.invisUntil || 0) - nowMs) / 1000));
  const isStealthActive = stealthRemainSec > 0;

  const updateMyFarm = useCallback(
    async (updater: FarmState | ((prev: FarmState) => FarmState)) => {
      const prevFarm = worldRef.current.farms[myRole];
      const nextFarm = typeof updater === 'function' ? updater(prevFarm) : updater;
      let lv = nextFarm.level || 1;
      let xp = nextFarm.exp || 0;
      let rewardGems = 0;
      while (xp >= lv * 140) {
        xp -= lv * 140;
        lv += 1;
        rewardGems += 3;
      }
      const leveled: FarmState = {
        ...nextFarm,
        level: lv,
        exp: xp,
        diamonds: (nextFarm.diamonds ?? 12) + rewardGems,
      };
      setWorld((prev) => ({
        ...prev,
        farms: { ...prev.farms, [myRole]: leveled },
        lastUpdated: getNow(),
      }));
      await syncPushGameSubnode(FARM_GAME_ID, `farms/${myRole}`, leveled);
    },
    [myRole]
  );

  const patchWorld = useCallback(
    async (nextFarmsPartial: Partial<Record<CoupleRole, FarmState>>, extraFields: Record<string, unknown> = {}) => {
      setWorld((prev) => ({
        ...prev,
        ...extraFields,
        farms: { ...prev.farms, ...nextFarmsPartial },
        lastUpdated: getNow(),
      }));
      await Promise.all([
        ...Object.entries(nextFarmsPartial).map(([r, f]) =>
          syncPushGameSubnode(FARM_GAME_ID, `farms/${r}`, f)
        ),
        Object.keys(extraFields).length > 0 ? syncPatchGameState(FARM_GAME_ID, extraFields) : Promise.resolve(true),
      ]);
    },
    []
  );

  const readySummary = useMemo(() => {
    const unlockedP = getUnlockedPlotCount(myFarm.buildings?.house);
    const unlockedB = getUnlockedBarnCount(myFarm.buildings?.barn);
    const readyPlots = (myFarm.plots || []).slice(0, unlockedP).filter((p) => p.cropId && getPlotProgress(p, nowMs).ready).length;
    const readyAnimals = (myFarm.animals || []).slice(0, unlockedB).filter((a) => a.animalId && getAnimalProgress(a, nowMs).byproductReady).length;
    const readyMeats = (myFarm.slaughterQueue || []).filter((q) => q.readyAt <= nowMs).length;
    return readyPlots + readyAnimals + readyMeats;
  }, [myFarm, nowMs]);

  const readyQuestCount = useMemo(
    () =>
      FARM_QUESTS.filter((q) => {
        const cur = myFarm.questStats?.[q.metric as keyof typeof myFarm.questStats] || 0;
        const claimed = myFarm.claimedQuests?.[q.id] || 0;
        return cur >= (claimed + 1) * q.target;
      }).length,
    [myFarm.questStats, myFarm.claimedQuests]
  );

  const readyAchCount = useMemo(
    () =>
      FARM_ACHIEVEMENTS.filter((a) => {
        const cur = myFarm.questStats?.[a.metric as keyof typeof myFarm.questStats] || 0;
        return !myFarm.claimedQuests?.[a.id] && cur >= a.target;
      }).length,
    [myFarm.questStats, myFarm.claimedQuests]
  );

  const handlePlantCrop = async (plotIdx: number, cropId: string) => {
    const cfg = FARM_CROPS[cropId as keyof typeof FARM_CROPS];
    if (!cfg) return;
    if ((myFarm.buildings?.garden || 1) < cfg.minGardenLv) {
      setToastMsg(`Cần Vườn Lv.${cfg.minGardenLv} để trồng ${cfg.name}!`);
      return;
    }
    if (myFarm.gold < cfg.seedCost) {
      setToastMsg(`Thiếu ${cfg.seedCost}💰 mua hạt ${cfg.name}!`);
      return;
    }
    const mult = getSpeedMultiplier(myFarm.buildings, 'garden');
    const durationMs = Math.max(8000, Math.round(cfg.growSeconds * 1000 * mult));
    const ts = getNow();
    await updateMyFarm((prev) => {
      const plots = [...prev.plots];
      plots[plotIdx] = { id: plotIdx, cropId, plantedAt: ts, durationMs };
      return { ...prev, gold: prev.gold - cfg.seedCost, plots };
    });
    const pt = PLOT_COORDS[plotIdx];
    if (pt) canvasRef.current?.spawnFx(pt.gx, pt.gy, `${cfg.icon} -${cfg.seedCost}💰`);
    setContextTarget(null);
  };

  const handleHarvestPlot = async (plotIdx: number) => {
    const plot = myFarm.plots?.[plotIdx];
    if (!plot?.cropId || !getPlotProgress(plot, nowMs).ready) return;
    const cfg = FARM_CROPS[plot.cropId as keyof typeof FARM_CROPS];
    const qty = (myFarm.buildings?.garden || 1) >= 4 && rollChance(0.25) ? 2 : 1;
    await updateMyFarm((prev) => {
      const plots = [...prev.plots];
      plots[plotIdx] = { id: plotIdx, cropId: null, plantedAt: 0, durationMs: 0 };
      const inv = { ...(prev.inventory || {}) };
      inv[plot.cropId!] = (inv[plot.cropId!] || 0) + qty;
      return {
        ...prev,
        plots,
        inventory: inv,
        exp: prev.exp + (cfg?.exp || 12) * qty,
        questStats: { ...prev.questStats, harvestCount: (prev.questStats?.harvestCount || 0) + 1 },
      };
    });
    const pt = PLOT_COORDS[plotIdx];
    if (pt) canvasRef.current?.spawnFx(pt.gx, pt.gy, `+${qty} ${cfg?.icon}`);
    setContextTarget(null);
    setToastMsg(`Thu hoạch +${qty} ${cfg?.icon} ${cfg?.name}!`);
  };

  const handleHarvestAll = async () => {
    if (isVisiting) return;
    const now = getNow();
    let count = 0;
    await updateMyFarm((prev) => {
      const inv = { ...(prev.inventory || {}) };
      const unlockedP = getUnlockedPlotCount(prev.buildings?.house);
      const unlockedB = getUnlockedBarnCount(prev.buildings?.barn);
      let gainExp = 0;
      let cropH = 0;

      const plots = prev.plots.map((p, idx) => {
        if (idx < unlockedP && p.cropId && getPlotProgress(p, now).ready) {
          const bonus = (prev.buildings?.garden || 1) >= 4 && rollChance(0.25) ? 2 : 1;
          inv[p.cropId] = (inv[p.cropId] || 0) + bonus;
          gainExp += (FARM_CROPS[p.cropId as keyof typeof FARM_CROPS]?.exp || 10) * bonus;
          cropH += 1;
          count += 1;
          return { id: idx, cropId: null, plantedAt: 0, durationMs: 0 };
        }
        return p;
      });

      const animals = prev.animals.map((a, idx) => {
        if (idx < unlockedB && a.animalId && getAnimalProgress(a, now).byproductReady) {
          const ac = FARM_ANIMALS[a.animalId as keyof typeof FARM_ANIMALS];
          if (ac) {
            inv[ac.byproductId] = (inv[ac.byproductId] || 0) + 1;
            gainExp += 16;
            count += 1;
            return { ...a, lastByproductAt: now };
          }
        }
        return a;
      });

      const queue: typeof prev.slaughterQueue = [];
      (prev.slaughterQueue || []).forEach((q) => {
        if (q.readyAt <= now) {
          inv[q.productId] = (inv[q.productId] || 0) + 1;
          gainExp += 35;
          count += 1;
        } else {
          queue.push(q);
        }
      });

      return {
        ...prev,
        plots,
        animals,
        slaughterQueue: queue,
        inventory: inv,
        exp: prev.exp + gainExp,
        questStats: { ...prev.questStats, harvestCount: (prev.questStats?.harvestCount || 0) + cropH },
      };
    });
    if (count > 0) {
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
      setToastMsg(`✨ Đã thu hoạch gọn ${count} thành phẩm!`);
    }
  };

  const handleRaiseAnimal = async (barnIdx: number, animalId: string) => {
    const cfg = FARM_ANIMALS[animalId as keyof typeof FARM_ANIMALS];
    if (!cfg || myFarm.gold < cfg.buyCost) {
      setToastMsg(`Không đủ ${cfg?.buyCost || 0}💰!`);
      return;
    }
    const mult = getSpeedMultiplier(myFarm.buildings, 'barn');
    const durationMs = Math.max(10000, Math.round(cfg.growSeconds * 1000 * mult));
    const ts = getNow();
    await updateMyFarm((prev) => {
      const animals = [...prev.animals];
      animals[barnIdx] = { id: barnIdx, animalId, raisedAt: ts, durationMs, lastByproductAt: 0 };
      return { ...prev, gold: prev.gold - cfg.buyCost, animals };
    });
    setContextTarget(null);
    setToastMsg(`${cfg.icon} Thả nuôi ${cfg.name}!`);
  };

  const handleCollectByproduct = async (barnIdx: number) => {
    const slot = myFarm.animals?.[barnIdx];
    if (!slot?.animalId || !getAnimalProgress(slot, nowMs).byproductReady) return;
    const cfg = FARM_ANIMALS[slot.animalId as keyof typeof FARM_ANIMALS];
    const ts = getNow();
    await updateMyFarm((prev) => {
      const animals = [...prev.animals];
      animals[barnIdx] = { ...slot, lastByproductAt: ts };
      const inv = { ...(prev.inventory || {}) };
      inv[cfg.byproductId] = (inv[cfg.byproductId] || 0) + 1;
      return { ...prev, animals, inventory: inv, exp: prev.exp + 18 };
    });
    setContextTarget(null);
    setToastMsg(`${cfg.byproductIcon} +1 ${cfg.byproductName}!`);
  };

  const handleSendToSlaughterhouse = async (barnIdx: number) => {
    const slot = myFarm.animals?.[barnIdx];
    if (!slot?.animalId || !getAnimalProgress(slot, nowMs).mature) return;
    const maxSlots = getSlaughterSlotCount(myFarm.buildings?.slaughterhouse);
    if ((myFarm.slaughterQueue || []).length >= maxSlots) {
      setToastMsg(`Lò Mổ đang kín ${maxSlots} khay!`);
      return;
    }
    const cfg = FARM_ANIMALS[slot.animalId as keyof typeof FARM_ANIMALS];
    const prod = FARM_PRODUCTS[cfg.slaughterProductId as keyof typeof FARM_PRODUCTS];
    const procSec = 'processSec' in prod && prod.processSec ? prod.processSec : 15;
    const sMult = getSpeedMultiplier(myFarm.buildings, 'slaughterhouse');
    const procMs = Math.max(4000, Math.round(procSec * 1000 * sMult));
    const ts = getNow();
    await updateMyFarm((prev) => {
      const animals = [...prev.animals];
      animals[barnIdx] = { id: barnIdx, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0 };
      return {
        ...prev,
        animals,
        slaughterQueue: [
          ...(prev.slaughterQueue || []),
          { uid: makeUid('sq'), productId: prod.id, startedAt: ts, readyAt: ts + procMs },
        ],
        exp: prev.exp + (cfg.exp || 30),
        questStats: { ...prev.questStats, slaughterCount: (prev.questStats?.slaughterCount || 0) + 1 },
      };
    });
    setContextTarget(null);
    setToastMsg(`🔪 Đang chế biến ${prod.icon} ${prod.name}!`);
  };

  const handleCookCombo = async (comboId: string) => {
    const combo = FARM_PRODUCTS[comboId as keyof typeof FARM_PRODUCTS];
    if (!combo || !('ingredients' in combo) || !combo.ingredients) return;
    const maxSlots = getSlaughterSlotCount(myFarm.buildings?.slaughterhouse);
    if ((myFarm.slaughterQueue || []).length >= maxSlots) {
      setToastMsg(`Lò Mổ đang kín ${maxSlots} khay!`);
      return;
    }
    for (const [ingId, need] of Object.entries(combo.ingredients)) {
      if ((myFarm.inventory?.[ingId] || 0) < need) {
        setToastMsg(`Thiếu ${need} ${getFarmGoodInfo(ingId).name}!`);
        return;
      }
    }
    const sMult = getSpeedMultiplier(myFarm.buildings, 'slaughterhouse');
    const procMs = Math.max(5000, Math.round((combo.processSec || 20) * 1000 * sMult));
    const ts = getNow();
    await updateMyFarm((prev) => {
      const inv = { ...(prev.inventory || {}) };
      Object.entries(combo.ingredients!).forEach(([iid, q]) => {
        inv[iid] = Math.max(0, (inv[iid] || 0) - q);
      });
      return {
        ...prev,
        inventory: inv,
        slaughterQueue: [
          ...(prev.slaughterQueue || []),
          { uid: makeUid('sq'), productId: combo.id, startedAt: ts, readyAt: ts + procMs },
        ],
        questStats: { ...prev.questStats, slaughterCount: (prev.questStats?.slaughterCount || 0) + 1 },
      };
    });
    setToastMsg(`🍳 Bắt đầu nấu ${combo.icon} ${combo.name}!`);
  };

  const handleUseFertilizer = async (targetType: 'plot' | 'animal', idx: number) => {
    if ((myFarm.items?.fertilizer || 0) <= 0) {
      setToastMsg('Hết Thuốc Tăng Tốc!');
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
    setToastMsg('⚡ Tăng tốc +50% thành công!');
  };

  const handleInstantDiamondFinish = async (kind: 'plot' | 'animal' | 'slaughter', idxOrUid: number | string) => {
    if ((myFarm.diamonds ?? 0) < 1) {
      setToastMsg('Không đủ 1 💎 Kim Cương!');
      return;
    }
    const ts = getNow();
    await updateMyFarm((prev) => {
      const next: FarmState = { ...prev, diamonds: Math.max(0, (prev.diamonds ?? 1) - 1) };
      if (kind === 'plot' && typeof idxOrUid === 'number') {
        const plots = [...prev.plots];
        const p = plots[idxOrUid];
        if (p?.cropId) plots[idxOrUid] = { ...p, plantedAt: ts - p.durationMs };
        next.plots = plots;
      } else if (kind === 'animal' && typeof idxOrUid === 'number') {
        const animals = [...prev.animals];
        const a = animals[idxOrUid];
        if (a?.animalId) animals[idxOrUid] = { ...a, raisedAt: ts - a.durationMs };
        next.animals = animals;
      } else if (kind === 'slaughter' && typeof idxOrUid === 'string') {
        next.slaughterQueue = (prev.slaughterQueue || []).map((q) =>
          q.uid === idxOrUid ? { ...q, readyAt: ts - 1000 } : q
        );
      }
      return next;
    });
    setToastMsg('💎 Đã hoàn thành tức thì!');
  };

  const handleUpgradeBuilding = async (bKey: BuildingKey) => {
    const cfg = BUILDING_CONFIGS[bKey];
    const curLv = myFarm.buildings?.[bKey] || 1;
    if (curLv >= cfg.maxLevel) return;
    const cost = cfg.upgradeCosts[curLv];
    if (myFarm.gold < cost) {
      setToastMsg(`Cần ${cost}💰 để nâng cấp!`);
      return;
    }
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      exp: prev.exp + 90 * curLv,
      buildings: { ...prev.buildings, [bKey]: curLv + 1 },
    }));
    confetti({ particleCount: 65, spread: 80, origin: { y: 0.6 } });
    setToastMsg(`🏗️ Nâng ${cfg.name} lên Lv.${curLv + 1}!`);
  };

  const handleBuyItem = async (itemId: string) => {
    const item = FARM_ITEMS[itemId as keyof typeof FARM_ITEMS];
    if (!item || myFarm.gold < item.cost) {
      setToastMsg('Không đủ tiền mua!');
      return;
    }
    await updateMyFarm((prev) =>
      itemId === 'guard_dog'
        ? { ...prev, gold: prev.gold - item.cost, guardActive: true }
        : {
            ...prev,
            gold: prev.gold - item.cost,
            items: { ...(prev.items || {}), [itemId]: (prev.items?.[itemId] || 0) + 1 },
          }
    );
    setToastMsg(`Đã mua ${item.icon} ${item.name}!`);
  };

  const handleSellToNpc = async (goodId: string, qty: number) => {
    const have = myFarm.inventory?.[goodId] || 0;
    const sellQty = Math.min(have, qty);
    if (sellQty <= 0) return;
    const info = getFarmGoodInfo(goodId);
    const isHot = (world.hotDemands || []).includes(goodId);
    const totalGold = Math.round(info.sellPrice * (isHot ? 1.4 : 1)) * sellQty;
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold + totalGold,
      inventory: { ...(prev.inventory || {}), [goodId]: Math.max(0, have - sellQty) },
      exp: prev.exp + 8 * sellQty,
      questStats: { ...prev.questStats, sellCount: (prev.questStats?.sellCount || 0) + 1 },
    }));
    setToastMsg(`Bán +${totalGold}💰!`);
  };

  const handleListCoupleMarket = async (goodId: string, qty: number, priceEach: number) => {
    const have = myFarm.inventory?.[goodId] || 0;
    const q = Math.max(1, Math.min(have, qty || 1));
    if (!goodId || have < q) {
      setToastMsg('Không đủ hàng trong Kho!');
      return;
    }
    const nextMy = { ...myFarm, inventory: { ...(myFarm.inventory || {}), [goodId]: have - q } };
    const nextListings: MarketListing[] = [
      {
        uid: makeUid('mk'),
        sellerRole: myRole,
        goodId,
        qty: q,
        priceEach: Math.max(1, priceEach || 10),
        createdAt: getNow(),
      },
      ...(worldRef.current.marketListings || []),
    ].slice(0, 20);
    await patchWorld({ [myRole]: nextMy }, { marketListings: nextListings });
    setToastMsg('📤 Đã bày hàng lên Chợ Đôi Ta!');
  };

  const handleBuyCoupleMarket = async (listing: MarketListing) => {
    const cost = listing.qty * listing.priceEach;
    const nextListings = (worldRef.current.marketListings || []).filter((l) => l.uid !== listing.uid);
    if (listing.sellerRole === myRole) {
      const nextMy = {
        ...myFarm,
        inventory: { ...(myFarm.inventory || {}), [listing.goodId]: (myFarm.inventory?.[listing.goodId] || 0) + listing.qty },
      };
      await patchWorld({ [myRole]: nextMy }, { marketListings: nextListings });
      return;
    }
    if (myFarm.gold < cost) {
      setToastMsg(`Thiếu ${cost}💰!`);
      return;
    }
    const seller = worldRef.current.farms[listing.sellerRole];
    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: myFarm.gold - cost,
          inventory: { ...(myFarm.inventory || {}), [listing.goodId]: (myFarm.inventory?.[listing.goodId] || 0) + listing.qty },
        },
        [listing.sellerRole]: {
          ...seller,
          gold: seller.gold + cost,
          questStats: { ...seller.questStats, sellCount: (seller.questStats?.sellCount || 0) + 1 },
        },
      },
      { marketListings: nextListings }
    );
    setToastMsg(`🤝 Đã mua từ ${partnerName} (-${cost}💰)!`);
  };

  const handleClaimQuest = async (questId: string) => {
    const q = FARM_QUESTS.find((x) => x.id === questId);
    if (!q) return;
    const cur = myFarm.questStats?.[q.metric as keyof typeof myFarm.questStats] || 0;
    const claimed = myFarm.claimedQuests?.[q.id] || 0;
    if (cur < (claimed + 1) * q.target) return;
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold + q.rewardGold,
      exp: prev.exp + 50,
      items: q.rewardItem
        ? { ...(prev.items || {}), [q.rewardItem.id]: (prev.items?.[q.rewardItem.id] || 0) + q.rewardItem.qty }
        : prev.items,
      claimedQuests: { ...(prev.claimedQuests || {}), [q.id]: claimed + 1 },
    }));
    confetti({ particleCount: 50, spread: 70 });
    setToastMsg(`🎁 Nhận ${q.rewardLabel}!`);
  };

  const handleClaimAchievement = async (achId: string) => {
    const ach = FARM_ACHIEVEMENTS.find((x) => x.id === achId);
    if (!ach || myFarm.claimedQuests?.[achId]) return;
    const cur = myFarm.questStats?.[ach.metric as keyof typeof myFarm.questStats] || 0;
    if (cur < ach.target) return;
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold + ach.rewardGold,
      diamonds: (prev.diamonds ?? 0) + ach.rewardDiamonds,
      claimedQuests: { ...(prev.claimedQuests || {}), [achId]: 1 },
    }));
    confetti({ particleCount: 60, spread: 80 });
    setToastMsg(`🏆 Nhận +${ach.rewardDiamonds}💎 & +${ach.rewardGold}💰!`);
  };

  const handleActivateInvisibility = async () => {
    if (isStealthActive) {
      setIsVisiting(true);
      return;
    }
    if ((myFarm.items?.invis_cloak || 0) <= 0) {
      setToastMsg('Chưa có Áo Choàng Tàn Hình! Làm Nhiệm Vụ hoặc mua tại Cửa Hàng.');
      return;
    }
    await updateMyFarm((prev) => ({
      ...prev,
      items: { ...(prev.items || {}), invis_cloak: Math.max(0, (prev.items?.invis_cloak || 0) - 1) },
      invisUntil: getNow() + 60000,
    }));
    setIsVisiting(true);
    setToastMsg(`🫥 Đã tàng hình 60s! Chạm đồ chín nhà ${partnerName} để chôm!`);
  };

  const handleStealFromPartner = async (targetType: 'plot' | 'animal' | 'slaughterhouse', idx: number) => {
    const targetFarm = worldRef.current.farms[partnerRole];
    const now = getNow();
    const hasCloak = (myFarm.invisUntil || 0) > now;
    if (!hasCloak && targetFarm.guardActive) {
      const pen = Math.min(myFarm.gold, 35);
      await patchWorld(
        {
          [myRole]: { ...myFarm, gold: myFarm.gold - pen },
          [partnerRole]: { ...targetFarm, gold: targetFarm.gold + pen, guardActive: false, repelledCount: (targetFarm.repelledCount || 0) + 1 },
        },
        {
          raidLogs: [
            { uid: makeUid('rd'), actorRole: myRole, targetRole: partnerRole, message: `🐕 Chó canh nhà ${partnerName} bắt được ${myName} trộm tay không (+${pen}💰)!`, timestamp: now },
            ...(worldRef.current.raidLogs || []),
          ].slice(0, 20),
        }
      );
      setContextTarget(null);
      setToastMsg(`🐕 Bị Chó canh phát hiện, phạt ${pen}💰!`);
      return;
    }

    let stolenId: string | null = null;
    const nextTarget: FarmState = { ...targetFarm };
    if (targetType === 'plot') {
      const p = targetFarm.plots?.[idx];
      if (!p?.cropId || !getPlotProgress(p, now).ready) return;
      stolenId = p.cropId;
      const plots = [...targetFarm.plots];
      plots[idx] = { id: idx, cropId: null, plantedAt: 0, durationMs: 0 };
      nextTarget.plots = plots;
    } else if (targetType === 'animal') {
      const a = targetFarm.animals?.[idx];
      if (!a?.animalId) return;
      const prog = getAnimalProgress(a, now);
      if (!prog.mature) return;
      const cfg = FARM_ANIMALS[a.animalId as keyof typeof FARM_ANIMALS];
      if (prog.byproductReady) {
        stolenId = cfg.byproductId;
        const animals = [...targetFarm.animals];
        animals[idx] = { ...a, lastByproductAt: now };
        nextTarget.animals = animals;
      } else {
        stolenId = cfg.slaughterProductId;
        const animals = [...targetFarm.animals];
        animals[idx] = { id: idx, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0 };
        nextTarget.animals = animals;
      }
    } else if (targetType === 'slaughterhouse') {
      const rIdx = (targetFarm.slaughterQueue || []).findIndex((q) => q.readyAt <= now);
      if (rIdx === -1) return;
      stolenId = targetFarm.slaughterQueue[rIdx].productId;
      nextTarget.slaughterQueue = targetFarm.slaughterQueue.filter((_, i) => i !== rIdx);
    }
    if (!stolenId) return;
    const info = getFarmGoodInfo(stolenId);
    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: myFarm.gold + 20,
          exp: myFarm.exp + 45,
          inventory: { ...(myFarm.inventory || {}), [stolenId]: (myFarm.inventory?.[stolenId] || 0) + 1 },
          questStats: { ...myFarm.questStats, raidCount: (myFarm.questStats?.raidCount || 0) + 1 },
        },
        [partnerRole]: nextTarget,
      },
      {
        raidLogs: [
          { uid: makeUid('rd'), actorRole: myRole, targetRole: partnerRole, message: `${hasCloak ? '🫥' : '🥷'} ${myName} vừa chôm 1 ${info.icon} ${info.name} của ${partnerName}!`, timestamp: now },
          ...(worldRef.current.raidLogs || []),
        ].slice(0, 20),
      }
    );
    setContextTarget(null);
    confetti({ particleCount: 55, spread: 70 });
    setToastMsg(`🥷 Chôm thành công 1 ${info.icon} ${info.name} (+20💰)!`);
  };

  const handleRemoveDecoration = async (uid: string) => {
    const target = (myFarm.decorations || []).find((d) => d.uid === uid);
    const dec = target ? FARM_DECORATIONS[target.decoId as keyof typeof FARM_DECORATIONS] : null;
    const refund = Math.round((dec?.costGold || 40) * 0.5);
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold + refund,
      decorations: (prev.decorations || []).filter((d) => d.uid !== uid),
    }));
    setContextTarget(null);
    setToastMsg(`Đã dỡ đồ trang trí (+${refund}💰)!`);
  };

  const handleSceneInteract = async (target: SceneInteractTarget) => {
    if (!isVisiting && target.type === 'ground') {
      if (toolMode.kind === 'move_building') {
        if (isCellOccupied(myFarm, target.gx, target.gy)) {
          setToastMsg('Ô này đang có đường, nước hoặc công trình khác!');
          return;
        }
        const bId = toolMode.buildingId;
        await updateMyFarm((prev) => ({
          ...prev,
          buildingPositions: { ...(prev.buildingPositions || {}), [bId]: { gx: target.gx, gy: target.gy } },
        }));
        setToolMode({ kind: 'inspect' });
        canvasRef.current?.spawnFx(target.gx, target.gy, `✅ Đã dời ${BUILDING_CONFIGS[bId].icon}`);
        return;
      }

      if (toolMode.kind === 'place_deco') {
        if (isCellOccupied(myFarm, target.gx, target.gy)) {
          setToastMsg('Hãy chọn ô cỏ trống để đặt đồ trang trí!');
          return;
        }
        const dec = FARM_DECORATIONS[toolMode.decoId as keyof typeof FARM_DECORATIONS];
        if (!dec || myFarm.gold < dec.costGold) {
          setToastMsg(`Không đủ ${dec?.costGold || 0}💰!`);
          return;
        }
        await updateMyFarm((prev) => ({
          ...prev,
          gold: prev.gold - dec.costGold,
          decorations: [
            ...(prev.decorations || []),
            { uid: makeUid('dec'), decoId: dec.id, gx: target.gx, gy: target.gy },
          ],
        }));
        canvasRef.current?.spawnFx(target.gx, target.gy, `${dec.icon} Đặt xong!`);
        return;
      }
    }

    if (!isVisiting && target.type === 'plot') {
      const unlocked = getUnlockedPlotCount(myFarm.buildings?.house);
      const plot = myFarm.plots?.[target.index];
      if (target.index < unlocked && toolMode.kind === 'plant' && !plot?.cropId) {
        await handlePlantCrop(target.index, toolMode.cropId);
        return;
      }
      if (toolMode.kind === 'fertilize' && plot?.cropId && !getPlotProgress(plot, nowMs).ready) {
        await handleUseFertilizer('plot', target.index);
        return;
      }
      if (toolMode.kind === 'inspect' && plot?.cropId && getPlotProgress(plot, nowMs).ready) {
        await handleHarvestPlot(target.index);
        return;
      }
    }

    if (!isVisiting && target.type === 'animal' && toolMode.kind === 'fertilize') {
      const slot = myFarm.animals?.[target.index];
      if (slot?.animalId && !getAnimalProgress(slot, nowMs).mature) {
        await handleUseFertilizer('animal', target.index);
        return;
      }
    }

    setContextTarget(target);
  };

  return (
    <div className="relative flex-1 min-h-0 h-full overflow-hidden flex flex-col justify-between rounded-2xl border-2 border-[#b45309]/50 shadow-lg bg-[#58c7f3]">
      <div className="absolute inset-0 z-0">
        <FarmCanvasHost
          ref={canvasRef}
          farm={activeFarm}
          toolMode={toolMode}
          isVisiting={isVisiting}
          isStealthActive={isStealthActive && isVisiting}
          onInteract={handleSceneInteract}
        />
      </div>

      <HayDayTopBar
        myRole={myRole}
        boyName={boyName}
        girlName={girlName}
        boyAvatar={boyAvatar}
        girlAvatar={girlAvatar}
        myFarm={myFarm}
        isVisiting={isVisiting}
        stealthRemainSec={stealthRemainSec}
        onToggleVisiting={(v) => {
          setIsVisiting(v);
          setToolMode({ kind: 'inspect' });
          setContextTarget(null);
        }}
        onActivateStealth={handleActivateInvisibility}
      />

      {(toastMsg || toolMode.kind !== 'inspect') && (
        <div className="pointer-events-none relative z-20 mx-auto mt-1 px-3 py-1 rounded-full bg-amber-950/85 text-amber-50 text-[11px] font-bold shadow-lg border border-amber-400/50">
          {toastMsg
            ? toastMsg
            : toolMode.kind === 'move_building'
            ? `🏗️ Chạm vào ô cỏ trống để đặt lại ${BUILDING_CONFIGS[toolMode.buildingId].name}`
            : toolMode.kind === 'place_deco'
            ? `🎀 Chạm ô cỏ trống để đặt ${FARM_DECORATIONS[toolMode.decoId as keyof typeof FARM_DECORATIONS]?.name}`
            : toolMode.kind === 'plant'
            ? `🌱 Chạm luống đất trống để gieo ${FARM_CROPS[toolMode.cropId as keyof typeof FARM_CROPS]?.name}`
            : '⚡ Chạm vào cây hoặc thú đang lớn để tăng tốc'}
        </div>
      )}

      <HayDaySidebars
        readyQuestCount={readyQuestCount}
        readyAchCount={readyAchCount}
        raidLogCount={(world.raidLogs || []).length}
        onOpenPanel={(p) => setActivePanel(p)}
      />

      <HayDayBottomToolbar
        toolMode={toolMode}
        isVisiting={isVisiting}
        readyCount={readySummary}
        fertilizerCount={myFarm.items?.fertilizer || 0}
        farmGold={myFarm.gold}
        gardenLv={myFarm.buildings?.garden || 1}
        onChangeTool={setToolMode}
        onHarvestAll={handleHarvestAll}
        onZoomIn={() => canvasRef.current?.zoomIn()}
        onZoomOut={() => canvasRef.current?.zoomOut()}
        onResetCam={() => canvasRef.current?.resetView()}
      />

      <HayDayFloatingPanels
        activePanel={activePanel}
        contextTarget={contextTarget}
        world={world}
        myFarm={myFarm}
        activeFarm={activeFarm}
        myRole={myRole}
        boyName={boyName}
        girlName={girlName}
        partnerName={partnerName}
        isVisiting={isVisiting}
        isStealthActive={isStealthActive}
        stealthRemainSec={stealthRemainSec}
        nowMs={nowMs}
        onClosePanel={() => setActivePanel(null)}
        onCloseContext={() => setContextTarget(null)}
        onOpenPanel={(p) => setActivePanel(p)}
        onSetTool={setToolMode}
        onPlantCrop={handlePlantCrop}
        onHarvestPlot={handleHarvestPlot}
        onRaiseAnimal={handleRaiseAnimal}
        onCollectByproduct={handleCollectByproduct}
        onSendToSlaughterhouse={handleSendToSlaughterhouse}
        onCookCombo={handleCookCombo}
        onCollectAll={handleHarvestAll}
        onUseFertilizer={handleUseFertilizer}
        onInstantDiamondFinish={handleInstantDiamondFinish}
        onUpgradeBuilding={handleUpgradeBuilding}
        onBuyItem={handleBuyItem}
        onSellToNpc={handleSellToNpc}
        onListCoupleMarket={handleListCoupleMarket}
        onBuyCoupleMarket={handleBuyCoupleMarket}
        onClaimQuest={handleClaimQuest}
        onClaimAchievement={handleClaimAchievement}
        onActivateInvis={handleActivateInvisibility}
        onEnterRaidMode={() => setIsVisiting(true)}
        onSteal={handleStealFromPartner}
        onRemoveDecoration={handleRemoveDecoration}
        onRefreshCloud={() =>
          syncPullGameState(FARM_GAME_ID).then((r: unknown) => {
            if (r && typeof r === 'object' && 'farms' in r) {
              setWorld(normalizeFarmWorld(r) as FarmWorldState);
            }
          })
        }
      />
    </div>
  );
}
