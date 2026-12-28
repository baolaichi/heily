import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import { useCouple } from '../../context/CoupleContext';
import {
  ActiveToolMode,
  AuctionListing,
  AutomationMode,
  BuildingKey,
  BusinessModelId,
  BusinessPlan,
  CoupleRole,
  CropQuality,
  FarmMailItem,
  FarmState,
  FarmWorldState,
  FloatingPanelId,
  MarketListing,
  PlayerSpecialty,
  SceneInteractTarget,
  SpecialOrder,
  StaffCandidate,
  SupplyContract,
  TradeContract,
  TxHistoryEntry,
  WeatherKind,
  WeddingThemeId,
} from '../../types/game';
import {
  AUTOMATION_MODES,
  BUILDING_CONFIGS,
  BUSINESS_MODELS,
  DAILY_FARM_QUESTS,
  DAILY_MAX_RAIDS,
  FARM_ACHIEVEMENTS,
  FARM_ANIMALS,
  FARM_CROPS,
  FARM_DECORATIONS,
  FARM_ITEMS,
  FARM_MANAGEMENT_UNLOCK_LEVEL,
  FARM_PRODUCTS,
  FARM_STRUCTURES,
  FARM_WEATHER,
  FARM_WORKERS,
  FIREWORK_RECIPES,
  LAND_EXPANSION_TIERS,
  MAIN_STORY_QUESTS,
  MARKET_FEE_RATE,
  MIN_PVP_LEVEL,
  NPC_BUYERS,
  PLAYER_SPECIALTIES,
  RAID_PROTECTION_MS,
  WEDDING_GOAL_DIAMONDS,
  WEDDING_RING_TIERS,
  calculateNpcBuyerPrice,
  createDefaultFarm,
  createInitialFarmWorld,
  generateDailySpecialOrders,
  generateRecruitCandidates,
  generateSupplyContracts,
  generateTradeContracts,
  getAnimalProgress,
  getEffectiveStructureLimit,
  getFarmGoodInfo,
  getFarmUpkeepCost,
  getHouseDefenseBonus,
  getInflationMultiplier,
  getInventoryTotalUnits,
  getLevelConfig,
  getMarketCondition,
  getMaxPlotsByLand,
  getMeatPriceBonusMultiplier,
  getNextPlotCost,
  getPlotProgress,
  getScaledCost,
  getSlaughterSlotCount,
  getSpeedMultiplier,
  getStaffCapacity,
  getUnlockedBarnCount,
  getUnlockedPlotCount,
  getWarehouseCapacity,
  getWeatherByClock,
  getWeddingBuffs,
  normalizeFarmWorld,
} from '../../data/farmData';
import {
  subscribeToGame,
  syncPatchGameState,
  syncPullGameState,
  syncPushGameSubnode,
} from '../../utils/cloudSync';
import HayDayFloatingPanels from '../../components/hayday/HayDayFloatingPanels';
import IsometricFarmCanvas, { IsoCanvasHandle } from './components/IsometricFarmCanvas';
import CoupleFarmHud from './components/CoupleFarmHud';
import { ISO_PLOT_CELLS } from './isoRenderer';

const FARM_GAME_ID = 'couple_farm_v2';
const FARM_LOCAL_KEY = 'couple_farm_world_v2';

const getNow = () => Date.now();
const getTodayStr = () => new Date().toISOString().slice(0, 10);
const makeUid = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const rollChance = (prob: number) => Math.random() < prob;

function rollCropQuality(
  farm: FarmState,
  watered: boolean,
  soilLv: number,
  weather: WeatherKind
): CropQuality {
  const bonus =
    (FARM_WEATHER[weather]?.fineBonus || 0) +
    (watered ? 0.12 : 0) +
    (soilLv >= 2 ? 0.15 : 0) +
    ((farm.items?.tractor || 0) > 0 ? 0.1 : 0) +
    ((farm.items?.auto_sprinkler || 0) > 0 ? 0.08 : 0) +
    (farm.specialty === 'farmer' ? 0.2 : 0);
  const r = Math.random();
  if (r < Math.min(0.35, bonus * 0.45)) return 'premium';
  if (r < Math.min(0.75, bonus * 1.15)) return 'fine';
  return 'normal';
}

function addQualityToStock(
  prevStock: FarmState['qualityStock'] | undefined,
  goodId: string,
  qty: number,
  qual: CropQuality
): Record<string, { fine?: number; premium?: number }> {
  const next = { ...(prevStock || {}) };
  if (qual === 'fine' || qual === 'premium') {
    const cur = { ...(next[goodId] || {}) };
    cur[qual] = (cur[qual] || 0) + qty;
    next[goodId] = cur;
  }
  return next;
}

function playTetFireworkSound() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const bursts = [0, 0.22, 0.45];
    bursts.forEach((delay) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = ctx.currentTime + delay;
      osc.frequency.setValueAtTime(220, t0);
      osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.24);
      gain.gain.setValueAtTime(0.14, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {}
}

interface LevelUpRewardNotice {
  newLevel: number;
  title: string;
  gold: number;
  diamonds: number;
  rep: number;
  unlocksText: string;
}

interface TypedCoupleContext {
  coupleData: {
    boy?: { nickname?: string; name?: string; avatar?: string };
    girl?: { nickname?: string; name?: string; avatar?: string };
  };
  myRole: CoupleRole;
}

function appendTx(
  prev: FarmState,
  text: string,
  deltas?: { gold?: number; gems?: number; rep?: number }
): TxHistoryEntry[] {
  const entry: TxHistoryEntry = {
    uid: makeUid('tx'),
    text,
    deltaGold: deltas?.gold,
    deltaGems: deltas?.gems,
    deltaRep: deltas?.rep,
    timestamp: getNow(),
  };
  return [entry, ...(prev.txHistory || [])].slice(0, 20);
}

export default function CoupleFarmShell() {
  const { coupleData, myRole } = useCouple() as unknown as TypedCoupleContext;
  const partnerRole: CoupleRole = myRole === 'boy' ? 'girl' : 'boy';

  const boyName = (coupleData.boy?.nickname || coupleData.boy?.name || 'Bug').trim().split(' ').pop() || 'Bug';
  const girlName = (coupleData.girl?.nickname || coupleData.girl?.name || 'Heily').trim().split(' ').pop() || 'Heily';
  const boyAvatar = coupleData.boy?.avatar || '/images/avatar-boy.svg';
  const girlAvatar = coupleData.girl?.avatar || '/images/avatar-girl.svg';
  const myName = myRole === 'boy' ? boyName : girlName;
  const partnerName = myRole === 'boy' ? girlName : boyName;
  const myAvatar = myRole === 'boy' ? boyAvatar : girlAvatar;

  const canvasRef = useRef<IsoCanvasHandle | null>(null);
  const seenSharedFwRef = useRef<string | null>(null);
  const lastLocalWriteAtRef = useRef<number>(0);

  const [world, setWorld] = useState<FarmWorldState>(() => {
    try {
      localStorage.removeItem('couple_farm_world_v1');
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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isNight, setIsNight] = useState(() => {
    const h = new Date().getHours();
    return h >= 18 || h < 6;
  });
  const [tetMode, setTetMode] = useState(false);
  const [toolMode, setToolMode] = useState<ActiveToolMode>({ kind: 'inspect' });
  const [activePanel, setActivePanel] = useState<FloatingPanelId>(null);
  const [warehouseTab, setWarehouseTab] = useState<'inventory' | 'plots' | 'barn' | 'kitchen'>('inventory');
  const [contextTarget, setContextTarget] = useState<SceneInteractTarget | null>(null);
  const [levelUpNotice, setLevelUpNotice] = useState<LevelUpRewardNotice | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => getNow());
  const [toastMsg, setToastMsg] = useState('');

  useEffect(() => {
    const fw = world.sharedFirework;
    if (!fw || !fw.uid || seenSharedFwRef.current === fw.uid) return;
    seenSharedFwRef.current = fw.uid;
    if (getNow() - (fw.launchedAt || 0) < 20000) {
      canvasRef.current?.launchFireworks(8, fw.style || 'classic');
      playTetFireworkSound();
      confetti({ particleCount: 75, spread: 95, origin: { y: 0.45 } });
      if (fw.senderRole !== myRole) {
        setToastMsg(`🎆 ${fw.senderName} vừa đốt ${fw.label} gửi tặng bạn!`);
      }
    }
  }, [world.sharedFirework, myRole]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(getNow()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toastMsg) return undefined;
    const t = setTimeout(() => setToastMsg(''), 3600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  useEffect(() => {
    let alive = true;
    const applyRemoteSafely = (remote: unknown) => {
      if (!alive || !remote || typeof remote !== 'object' || !('farms' in remote)) return;
      const norm = normalizeFarmWorld(remote) as FarmWorldState;
      const recentLocalWrite = getNow() - lastLocalWriteAtRef.current < 5000;
      if (recentLocalWrite) {
        setWorld((prev) => ({
          ...norm,
          farms: {
            ...norm.farms,
            [myRole]: prev.farms[myRole],
          },
        }));
      } else {
        setWorld(norm);
      }
    };
    syncPullGameState(FARM_GAME_ID).then(applyRemoteSafely);
    const unsub = subscribeToGame(FARM_GAME_ID, applyRemoteSafely);
    return () => {
      alive = false;
      if (typeof unsub === 'function') unsub();
    };
  }, [myRole]);

  const myFarm = world.farms[myRole];
  const viewingRole: CoupleRole = isVisiting ? partnerRole : myRole;
  const activeFarm = world.farms[viewingRole] || myFarm;
  const isMarried = Boolean(world.wedding?.married);
  const hasWell = (myFarm.placedStructures || []).some(
    (s) => s.structureId === 'well' && (!s.buildReadyAt || s.buildReadyAt <= nowMs)
  );
  const hasWindmill = (myFarm.placedStructures || []).some(
    (s) => s.structureId === 'windmill' && (!s.buildReadyAt || s.buildReadyAt <= nowMs)
  );
  const hasBakery = (myFarm.placedStructures || []).some(
    (s) => s.structureId === 'bakery' && (!s.buildReadyAt || s.buildReadyAt <= nowMs)
  );
  const hasFeedMill = (myFarm.placedStructures || []).some(
    (s) => s.structureId === 'feed_mill' && (!s.buildReadyAt || s.buildReadyAt <= nowMs)
  );
  const hasTruckDepot = (myFarm.placedStructures || []).some(
    (s) => s.structureId === 'truck_depot' && (!s.buildReadyAt || s.buildReadyAt <= nowMs)
  );
  const hasTractor = (myFarm.items?.tractor || 0) > 0;
  const hasAutoSprinkler = (myFarm.items?.auto_sprinkler || 0) > 0;
  const weather: WeatherKind = getWeatherByClock(nowMs);
  const workerRemainSec = myFarm.worker ? Math.max(0, Math.ceil((myFarm.worker.expiresAt - nowMs) / 1000)) : 0;
  const stealthRemainSec = Math.max(0, Math.ceil(((myFarm.invisUntil || 0) - nowMs) / 1000));
  const isStealthActive = stealthRemainSec > 0;

  // Áp dụng công thức lên cấp theo LEVEL_CONFIGS (không hardcode!)
  const updateMyFarm = useCallback(
    async (updater: FarmState | ((prev: FarmState) => FarmState)) => {
      const prevFarm = worldRef.current.farms[myRole];
      const nextFarm = typeof updater === 'function' ? updater(prevFarm) : updater;

      let lv = Math.max(0, Number(nextFarm.level || 0));
      let xp = Math.max(0, Number(nextFarm.exp || 0));
      let rewardGold = 0;
      let rewardDiamonds = 0;
      let rewardRep = 0;
      const items = { ...(nextFarm.items || {}) };
      let latestUnlocked = '';
      let latestTitle = '';

      while (xp >= getLevelConfig(lv).expToNext) {
        xp -= getLevelConfig(lv).expToNext;
        lv += 1;
        const lvInfo = getLevelConfig(lv);
        rewardGold += lvInfo.rewardGold;
        rewardDiamonds += lvInfo.rewardDiamonds;
        rewardRep += lvInfo.rewardRep;
        latestUnlocked = lvInfo.unlocksText;
        latestTitle = lvInfo.title;
        if (lvInfo.rewardItem) {
          if (lvInfo.rewardItem.id === 'guard_dog') {
            nextFarm.guardActive = true;
          } else {
            items[lvInfo.rewardItem.id] = (items[lvInfo.rewardItem.id] || 0) + lvInfo.rewardItem.qty;
          }
        }
      }

      const txList =
        lv > (prevFarm.level || 0)
          ? appendTx(nextFarm, `🆙 Lên Cấp ${lv} (${latestTitle}): +${rewardGold}💰 +${rewardDiamonds}💎`, {
              gold: rewardGold,
              gems: rewardDiamonds,
              rep: rewardRep,
            })
          : nextFarm.txHistory;

      const leveled: FarmState = {
        ...nextFarm,
        level: lv,
        exp: xp,
        gold: nextFarm.gold + rewardGold,
        diamonds: (nextFarm.diamonds ?? 5) + rewardDiamonds,
        reputation: (nextFarm.reputation ?? 0) + rewardRep,
        items,
        txHistory: txList,
      };

      lastLocalWriteAtRef.current = getNow();
      setWorld((prev) => {
        const next = {
          ...prev,
          farms: { ...prev.farms, [myRole]: leveled },
          lastUpdated: getNow(),
        };
        worldRef.current = next;
        return next;
      });

      if (lv > (prevFarm.level || 0)) {
        confetti({ particleCount: 75, spread: 85, origin: { y: 0.55 } });
        setLevelUpNotice({
          newLevel: lv,
          title: latestTitle,
          gold: rewardGold,
          diamonds: rewardDiamonds,
          rep: rewardRep,
          unlocksText: latestUnlocked,
        });
      }

      await syncPushGameSubnode(FARM_GAME_ID, `farms/${myRole}`, leveled);
    },
    [myRole]
  );

  const patchWorld = useCallback(
    async (nextFarmsPartial: Partial<Record<CoupleRole, FarmState>>, extraFields: Record<string, unknown> = {}) => {
      lastLocalWriteAtRef.current = getNow();
      setWorld((prev) => {
        const next = {
          ...prev,
          ...extraFields,
          farms: { ...prev.farms, ...nextFarmsPartial },
          lastUpdated: getNow(),
        };
        worldRef.current = next;
        return next;
      });
      await Promise.all([
        ...Object.entries(nextFarmsPartial).map(([r, f]) =>
          syncPushGameSubnode(FARM_GAME_ID, `farms/${r}`, f)
        ),
        Object.keys(extraFields).length > 0 ? syncPatchGameState(FARM_GAME_ID, extraFields) : Promise.resolve(true),
      ]);
    },
    []
  );

  const maxStorage = getWarehouseCapacity(myFarm.level, myFarm.buildings?.house, myFarm.placedStructures, nowMs, myFarm.landTier || 0);
  const usedStorage = getInventoryTotalUnits(myFarm.inventory);

  const readySummary = useMemo(() => {
    const unlockedP = getUnlockedPlotCount(myFarm.buildings?.house, myFarm.level, myFarm.landTier || 0, myFarm.extraPlotsBought || 0);
    const unlockedB = getUnlockedBarnCount(myFarm.buildings?.barn, myFarm.level, myFarm.landTier || 0);
    const hasBarnBuilt = (myFarm.placedStructures || []).some(
      (s) => s.structureId === 'barn' && (!s.buildReadyAt || s.buildReadyAt <= nowMs)
    );
    const readyPlots = (myFarm.plots || []).slice(0, unlockedP).filter((p) => p.cropId && getPlotProgress(p, nowMs).ready).length;
    const readyAnimals = hasBarnBuilt
      ? (myFarm.animals || []).slice(0, unlockedB).filter((a) => a.animalId && getAnimalProgress(a, nowMs).byproductReady).length
      : 0;
    const readyMeats = (myFarm.slaughterQueue || []).filter((q) => q.readyAt <= nowMs).length;
    return readyPlots + readyAnimals + readyMeats;
  }, [myFarm, nowMs]);

  const { hungryAnimalCount, emptyPlotCount } = useMemo(() => {
    const unlockedP = getUnlockedPlotCount(myFarm.buildings?.house, myFarm.level, myFarm.landTier || 0, myFarm.extraPlotsBought || 0);
    const unlockedB = getUnlockedBarnCount(myFarm.buildings?.barn, myFarm.level, myFarm.landTier || 0);
    const hasBarnBuilt = (myFarm.placedStructures || []).some(
      (s) => s.structureId === 'barn' && (!s.buildReadyAt || s.buildReadyAt <= nowMs)
    );
    const emptyP = (myFarm.plots || []).slice(0, unlockedP).filter((p) => !p?.cropId).length;
    const hungryA = hasBarnBuilt
      ? (myFarm.animals || []).slice(0, unlockedB).filter((a) => a.animalId && getAnimalProgress(a, nowMs).hungry).length
      : 0;
    return { hungryAnimalCount: hungryA, emptyPlotCount: emptyP };
  }, [myFarm, nowMs]);

  // Vòng lặp 2 giây: hoàn tất xây dựng/nâng cấp + Nông Dân làm thuê tự trồng & thu hoạch!
  useEffect(() => {
    const id = setInterval(() => {
      const f = worldRef.current.farms[myRole];
      if (!f) return;
      const now = getNow();
      let changed = false;
      let toast = '';

      const upg = f.upgradingBuilding;
      const upgFinished = Boolean(upg && upg.readyAt <= now);
      if (upgFinished) changed = true;

      const workerActive = Boolean(f.worker && f.worker.expiresAt > now);
      const unlockedP = getUnlockedPlotCount(f.buildings?.house, f.level, f.landTier || 0, f.extraPlotsBought || 0);
      const cap = getWarehouseCapacity(f.level, f.buildings?.house, f.placedStructures, now, f.landTier || 0);
      let curUnits = getInventoryTotalUnits(f.inventory);
      let workerHarv = 0;
      let workerPlant = 0;

      if (workerActive && f.worker) {
        for (let i = 0; i < unlockedP; i++) {
          const p = f.plots?.[i];
          if (p?.cropId && getPlotProgress(p, now).ready) {
            const cfg = FARM_CROPS[p.cropId as keyof typeof FARM_CROPS];
            const qty = cfg?.harvestQty || 1;
            if (curUnits + qty <= cap) {
              workerHarv += 1;
              curUnits += qty;
              changed = true;
            }
          } else if (p && !p.cropId && f.worker.autoReplant !== false && f.worker.autoCropId) {
            const cCfg = FARM_CROPS[f.worker.autoCropId as keyof typeof FARM_CROPS];
            if (
              cCfg &&
              (f.level || 0) >= (cCfg.minLevel || 0) &&
              (f.buildings?.garden || 1) >= cCfg.minGardenLv &&
              f.gold >= cCfg.seedCost
            ) {
              workerPlant += 1;
              changed = true;
              break; // Gieo tối đa 1-2 ô mỗi nhịp cho tự nhiên!
            }
          }
        }
        if (f.worker.tier === 'manager') {
          const hasBarn = (f.placedStructures || []).some(
            (s) => s.structureId === 'barn' && (!s.buildReadyAt || s.buildReadyAt <= now)
          );
          if (hasBarn) {
            const unlockedB = getUnlockedBarnCount(f.buildings?.barn, f.level, f.landTier || 0);
            for (let j = 0; j < unlockedB; j++) {
              const a = f.animals?.[j];
              if (!a?.animalId) continue;
              const prog = getAnimalProgress(a, now);
              if (prog.byproductReady && curUnits + 1 <= cap) {
                changed = true;
                break;
              }
              if (prog.hungry && f.gold >= 10) {
                changed = true;
                break;
              }
            }
          }
        }
      }

      const staffList = Array.isArray(f.staff) ? f.staff : [];
      const payrollDue = staffList.length > 0 && now - (f.lastPayrollAt || 0) >= 120000;
      const autoMode = f.automationMode || 'manual';
      const staffAutomationOn =
        (f.level || 0) >= FARM_MANAGEMENT_UNLOCK_LEVEL &&
        staffList.some((s) => s.status !== 'paused_unpaid') &&
        autoMode !== 'manual';

      const todayStrCheck = getTodayStr();
      const ordersExpired = (f.specialOrders || []).some(
        (o) => o.status === 'accepted' && o.deadlineAt && now > o.deadlineAt
      );
      const ordersDailyReset = f.ordersDate !== todayStrCheck;
      const upkeepAmount = getFarmUpkeepCost(f);
      const upkeepDue = upkeepAmount > 0 && now - (f.lastUpkeepAt || now) >= 240000;

      if (payrollDue || staffAutomationOn || ordersExpired || ordersDailyReset || upkeepDue) {
        changed = true;
      }

      if (!changed) return;

      void updateMyFarm((prev) => {
        let nextGold = prev.gold;
        let nextDiamonds = prev.diamonds ?? 5;
        let nextExp = prev.exp;
        let nextRep = prev.reputation || 0;
        const nextBuildings = { ...prev.buildings };
        let nextUpgrading = prev.upgradingBuilding || null;
        const nextInv = { ...(prev.inventory || {}) };
        const nextItems = { ...(prev.items || {}) };
        const nextTx = [...(prev.txHistory || [])];
        let units = getInventoryTotalUnits(nextInv);
        const maxCap = getWarehouseCapacity(prev.level, prev.buildings?.house, prev.placedStructures, now, prev.landTier || 0);
        let nextStaff = [...(prev.staff || [])];
        let nextPayrollAt = prev.lastPayrollAt || now;
        let nextUpkeepAt = prev.lastUpkeepAt || now;
        let nextReport = prev.managerReport || '';
        let nextMailbox: FarmMailItem[] = [...(prev.mailbox || [])];
        let nextOrdersDate = prev.ordersDate || todayStrCheck;
        let nextSpecialOrders: SpecialOrder[] = [...(prev.specialOrders || [])];

        const wedBuff = getWeddingBuffs(worldRef.current.wedding);
        const curUpkeep = Math.round(getFarmUpkeepCost(prev) * wedBuff.upkeepMult);
        if (curUpkeep > 0 && now - (prev.lastUpkeepAt || now) >= 240000) {
          nextUpkeepAt = now;
          if (nextGold >= curUpkeep) {
            nextGold -= curUpkeep;
            nextTx.unshift({
              uid: makeUid('upkeep'),
              text: `🧾 Thuế & bảo trì trang trại (-${curUpkeep}💰)`,
              deltaGold: -curUpkeep,
              timestamp: now,
            });
            if (!toast) toast = `🧾 Đã trừ phí bảo trì & thuế định kỳ -${curUpkeep}💰`;
          } else {
            const paid = nextGold;
            nextGold = 0;
            nextRep = Math.max(0, nextRep - 3);
            nextMailbox.unshift({
              uid: makeUid('mail_upkeep'),
              kind: 'order_penalty',
              title: '📉 Nợ Phí Bảo Trì Trang Trại',
              body: `Không đủ ${curUpkeep}💰 đóng thuế bảo trì chu kỳ! Đã khấu trừ toàn bộ ${paid}💰 còn lại và giảm -3⭐ Danh tiếng.`,
              timestamp: now,
              read: false,
            });
            nextTx.unshift({
              uid: makeUid('upkeep_fail'),
              text: `📉 Vỡ nợ phí bảo trì (-${paid}💰, -3⭐)`,
              deltaGold: -paid,
              deltaRep: -3,
              timestamp: now,
            });
            if (!toast) toast = `📉 Không đủ ${curUpkeep}💰 đóng bảo trì! Mất hết tiền mặt & -3⭐ uy tín!`;
          }
        }

        if (nextSpecialOrders.some((o) => o.status === 'accepted' && o.deadlineAt && now > o.deadlineAt)) {
          nextSpecialOrders = nextSpecialOrders.map((o) => {
            if (o.status !== 'accepted' || !o.deadlineAt || now <= o.deadlineAt) return o;
            const penGold = Math.max(0, o.penaltyGold || 100);
            const penGems = Math.max(0, o.penaltyDiamonds || 1);
            nextGold = Math.max(0, nextGold - penGold);
            nextDiamonds = Math.max(0, nextDiamonds - penGems);
            nextMailbox.unshift({
              uid: makeUid('mail_pen'),
              kind: 'order_penalty',
              title: `⚠️ Phạt Đền Bù Hợp Đồng: ${o.title}`,
              body: `Đơn hàng của ${o.clientName} đã quá hạn cam kết! Bị khấu trừ -${penGold}💰 và -${penGems}💎 tiền bồi thường.`,
              timestamp: now,
              read: false,
            });
            nextTx.unshift({
              uid: makeUid('tx_pen'),
              text: `⚠️ Phạt quá hạn đơn ${o.clientName}`,
              deltaGold: -penGold,
              deltaGems: -penGems,
              timestamp: now,
            });
            toast = `⚠️ Quá hạn đơn ${o.clientName}! Bị phạt -${penGold}💰 & -${penGems}💎 (xem Hòm Thư)!`;
            return { ...o, status: 'failed_penalized' };
          });
        }

        if (nextOrdersDate !== todayStrCheck) {
          nextOrdersDate = todayStrCheck;
          const freshDaily = generateDailySpecialOrders(prev.level || 0, todayStrCheck, now) as SpecialOrder[];
          nextSpecialOrders = freshDaily;
          nextMailbox.unshift({
            uid: makeUid('mail_day'),
            kind: 'order_new',
            title: `📬 Ngày Mới ${todayStrCheck}: 5 Đơn Hàng VIP Đã Về!`,
            body: 'Các đối tác mới vừa gửi 5 đơn đặt hàng lợi nhuận cực cao tới nông trại. Vào Hòm Thư hoặc Cửa Hàng để Chấp nhận / Từ chối!',
            timestamp: now,
            read: false,
          });
          if (!toast) toast = '📬 Có 5 Đơn Hàng Yêu Cầu mới hôm nay trong Hòm Thư!';
        }

        // 1. Trả lương định kỳ (FM-03, FM-11)
        if (nextStaff.length > 0 && now - nextPayrollAt >= 120000) {
          const totalWage = nextStaff.reduce((sum, s) => sum + (s.dailyWage || 40), 0);
          nextPayrollAt = now;
          if (nextGold >= totalWage) {
            nextGold -= totalWage;
            nextStaff = nextStaff.map((s) => ({ ...s, status: 'working' }));
            nextTx.unshift({
              uid: makeUid('pay'),
              text: `💵 Trả lương nhân sự chu kỳ (-${totalWage}💰)`,
              deltaGold: -totalWage,
              timestamp: now,
            });
          } else {
            // FM-11: Thiếu tiền -> tạm ngừng làm việc, KHÔNG xóa nhân viên
            nextStaff = nextStaff.map((s) => ({ ...s, status: 'paused_unpaid' }));
            nextReport = `⚠️ Không đủ ${totalWage}💰 trả lương! Nhân viên đang tạm nghỉ chờ chủ trại nạp thêm Gold.`;
          }
        }

        if (prev.upgradingBuilding && prev.upgradingBuilding.readyAt <= now) {
          const bk = prev.upgradingBuilding.buildingId;
          const tLv = prev.upgradingBuilding.targetLevel;
          nextBuildings[bk] = tLv;
          nextRep += 10;
          nextExp += 75 * Math.max(1, tLv - 1);
          nextUpgrading = null;
          const bName = BUILDING_CONFIGS[bk]?.name || bk;
          nextTx.unshift({
            uid: makeUid('tx'),
            text: `🏗️ Hoàn tất nâng ${bName} lên Lv.${tLv}!`,
            deltaRep: 10,
            timestamp: now,
          });
          toast = `🎉 Hoàn tất nâng cấp ${bName} lên Lv.${tLv}!`;
        }

        let nextPlots = [...(prev.plots || [])];
        let nextAnimals = [...(prev.animals || [])];
        let nextWorker = prev.worker ? { ...prev.worker } : null;

        // 2. Vận hành tự động qua Văn phòng Quản lý (Chế độ 2: Có quản lý & Chế độ 3: Chính sách)
        const pLimit = getUnlockedPlotCount(nextBuildings.house, prev.level, prev.landTier || 0, prev.extraPlotsBought || 0);
        const curMode = prev.automationMode || 'manual';
        const activeFarmers = nextStaff.filter((s) => s.role === 'farmer' && s.status !== 'paused_unpaid');
        const activeMgr = nextStaff.find((s) => s.role === 'manager' && s.status !== 'paused_unpaid');
        if ((prev.level || 0) >= FARM_MANAGEMENT_UNLOCK_LEVEL && activeFarmers.length > 0 && curMode !== 'manual') {
          const plan = prev.businessPlan || {
            primaryCropId: 'sticky_rice',
            primaryRatioPct: 60,
            secondaryCropId: 'wheat',
            minFeedReserve: 6,
            preferredBuyerId: 'mai',
            maxBudgetPerCycle: 120,
            minSellPrice: 25,
            autoSellLimit: 5,
          };
          const primaryTargetPlots = Math.max(1, Math.round((pLimit * (plan.primaryRatioPct || 60)) / 100));
          let budgetUsed = 0;
          const maxBudget = Math.max(0, plan.maxBudgetPerCycle || 120);
          const avgEff =
            activeFarmers.reduce((acc, fItem) => acc + (fItem.efficiency || 70), 0) / activeFarmers.length;
          const speedBonus = Math.max(0.75, 1 - (avgEff - 60) * 0.004);
          let tasksDone = 0;
          let lackFunds = false;

          nextPlots = nextPlots.map((p, idx) => {
            if (idx >= pLimit) return p;
            if (p.cropId && getPlotProgress(p, now).ready) {
              const c = FARM_CROPS[p.cropId as keyof typeof FARM_CROPS];
              const q = c?.harvestQty || 1;
              if (units + q <= maxCap) {
                nextInv[p.cropId] = (nextInv[p.cropId] || 0) + q;
                units += q;
                nextExp += (c?.exp || 12) + 2;
                tasksDone += 1;
                return { ...p, cropId: null, plantedAt: 0, durationMs: 0, watered: false };
              }
            } else if (!p.cropId) {
              const wantCropId = idx < primaryTargetPlots ? plan.primaryCropId : plan.secondaryCropId;
              const c = FARM_CROPS[wantCropId as keyof typeof FARM_CROPS];
              if (
                c &&
                (prev.level || 0) >= (c.minLevel || 0) &&
                (nextBuildings.garden || 1) >= c.minGardenLv
              ) {
                if (nextGold >= c.seedCost && budgetUsed + c.seedCost <= maxBudget) {
                  const mult = getSpeedMultiplier(nextBuildings, 'garden') * speedBonus;
                  const dur = Math.max(8000, Math.round(c.growSeconds * 1000 * mult));
                  nextGold -= c.seedCost;
                  budgetUsed += c.seedCost;
                  tasksDone += 1;
                  return { ...p, cropId: c.id, plantedAt: now, durationMs: dur, watered: true };
                } else {
                  lackFunds = true;
                }
              }
            }
            return p;
          });

          const hasBarn = (prev.placedStructures || []).some(
            (s) => s.structureId === 'barn' && (!s.buildReadyAt || s.buildReadyAt <= now)
          );
          if (hasBarn) {
            const bLimit = getUnlockedBarnCount(nextBuildings.barn, prev.level, prev.landTier || 0);
            nextAnimals = nextAnimals.map((a, idx) => {
              if (idx >= bLimit || !a.animalId) return a;
              const ac = FARM_ANIMALS[a.animalId as keyof typeof FARM_ANIMALS];
              const prog = getAnimalProgress(a, now);
              if (prog.byproductReady && units + 1 <= maxCap && ac) {
                nextInv[ac.byproductId] = (nextInv[ac.byproductId] || 0) + 1;
                units += 1;
                nextExp += 16;
                tasksDone += 1;
                if ('meatOnly' in ac && ac.meatOnly) {
                  return { id: idx, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0, fed: true };
                }
                return { ...a, lastByproductAt: now, fed: false };
              }
              if (prog.hungry && ac) {
                const feedPacks = nextItems.animal_feed_pack || 0;
                if (feedPacks > 0) {
                  nextItems.animal_feed_pack = feedPacks - 1;
                  tasksDone += 1;
                  return { ...a, fed: true, lastByproductAt: now };
                }
                const fCost = ac.feedCostGold || 12;
                if (nextGold >= fCost && budgetUsed + fCost <= maxBudget) {
                  nextGold -= fCost;
                  budgetUsed += fCost;
                  tasksDone += 1;
                  return { ...a, fed: true, lastByproductAt: now };
                }
              }
              return a;
            });
          }

          // Chế độ 3: Quản gia tự động bán lượng dư vượt mức tối thiểu nếu giá đạt yêu cầu (FM-05, FM-12)
          if (curMode === 'policy' && activeMgr && (nextItems.wheat || nextInv.wheat || 0) >= 0) {
            const buyer = NPC_BUYERS[plan.preferredBuyerId as keyof typeof NPC_BUYERS] || NPC_BUYERS.mai;
            const trust = prev.buyerTrust?.[buyer.id] || 0;
            const candidateGood = Object.keys(nextInv).find((gid) => {
              const qty = nextInv[gid] || 0;
              if (qty <= (plan.minFeedReserve || 6)) return false;
              const unitP = calculateNpcBuyerPrice(gid, buyer.id, 'normal', trust);
              return (buyer.wants.includes('all') || buyer.wants.includes(gid)) && unitP >= (plan.minSellPrice || 20);
            });
            if (candidateGood) {
              const sellQty = Math.min(plan.autoSellLimit || 5, (nextInv[candidateGood] || 0) - (plan.minFeedReserve || 6));
              if (sellQty > 0) {
                const unitP = calculateNpcBuyerPrice(candidateGood, buyer.id, 'normal', trust);
                const rev = unitP * sellQty;
                nextInv[candidateGood] = (nextInv[candidateGood] || 0) - sellQty;
                nextGold += rev;
                nextRep += Math.max(1, sellQty);
                nextReport = `⚙️ Quản gia ${activeMgr.name} vừa xuất ${sellQty} ${getFarmGoodInfo(candidateGood).name} cho ${buyer.name} (+${rev}💰).`;
              }
            }
          }

          if (lackFunds) {
            nextReport = '⚠️ Hết ngân sách chu kỳ hoặc thiếu Gold gieo hạt! Quản gia đã tạm dừng mua giống (FM-04/FM-12).';
          } else if ((nextInv.wheat || 0) + (nextItems.animal_feed_pack || 0) < (plan.minFeedReserve || 6)) {
            nextReport = `📢 Báo cáo Quản gia: Tồn kho ngô/cám (${(nextInv.wheat || 0) + (nextItems.animal_feed_pack || 0)}) đang dưới mức tối thiểu ${plan.minFeedReserve}!`;
          } else if (!nextReport || tasksDone > 0) {
            nextReport = `✅ Quản lý vận hành ổn định (${activeFarmers.length} nông dân • ${AUTOMATION_MODES[curMode]?.name}).`;
          }
          if (tasksDone > 0) {
            nextStaff = nextStaff.map((s) =>
              s.status === 'working' ? { ...s, tasksCompleted: (s.tasksCompleted || 0) + 1, exp: (s.exp || 0) + 4 } : s
            );
          }
        }

        if (nextWorker && nextWorker.expiresAt > now) {
          const wHasWell = (prev.placedStructures || []).some(
            (s) => s.structureId === 'well' && (!s.buildReadyAt || s.buildReadyAt <= now)
          );
          nextPlots = nextPlots.map((p, idx) => {
            if (idx >= pLimit) return p;
            if (p.cropId && getPlotProgress(p, now).ready) {
              const c = FARM_CROPS[p.cropId as keyof typeof FARM_CROPS];
              const q = c?.harvestQty || 1;
              if (units + q <= maxCap) {
                nextInv[p.cropId] = (nextInv[p.cropId] || 0) + q;
                units += q;
                nextExp += c?.exp || 12;
                if (rollChance(0.5)) nextItems.firework_paper = (nextItems.firework_paper || 0) + 1;
                nextWorker!.harvestedCount = (nextWorker!.harvestedCount || 0) + 1;
                return { ...p, cropId: null, plantedAt: 0, durationMs: 0 };
              }
            } else if (!p.cropId && nextWorker!.autoReplant !== false && nextWorker!.autoCropId) {
              const c = FARM_CROPS[nextWorker!.autoCropId as keyof typeof FARM_CROPS];
              if (
                c &&
                (prev.level || 0) >= (c.minLevel || 0) &&
                (nextBuildings.garden || 1) >= c.minGardenLv &&
                nextGold >= c.seedCost
              ) {
                const mult = getSpeedMultiplier(nextBuildings, 'garden') * (wHasWell ? 0.9 : 1);
                const dur = Math.max(8000, Math.round(c.growSeconds * 1000 * mult));
                nextGold -= c.seedCost;
                nextWorker!.plantedCount = (nextWorker!.plantedCount || 0) + 1;
                return { ...p, cropId: c.id, plantedAt: now, durationMs: dur };
              }
            }
            return p;
          });

          if (nextWorker.tier === 'manager') {
            const hasBarn = (prev.placedStructures || []).some(
              (s) => s.structureId === 'barn' && (!s.buildReadyAt || s.buildReadyAt <= now)
            );
            if (hasBarn) {
              const bLimit = getUnlockedBarnCount(nextBuildings.barn, prev.level, prev.landTier || 0);
              nextAnimals = nextAnimals.map((a, idx) => {
                if (idx >= bLimit || !a.animalId) return a;
                const ac = FARM_ANIMALS[a.animalId as keyof typeof FARM_ANIMALS];
                const prog = getAnimalProgress(a, now);
                if (prog.byproductReady && units + 1 <= maxCap && ac) {
                  nextInv[ac.byproductId] = (nextInv[ac.byproductId] || 0) + 1;
                  units += 1;
                  nextExp += 16;
                  if ('meatOnly' in ac && ac.meatOnly) {
                    return { id: idx, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0, fed: true };
                  }
                  return { ...a, lastByproductAt: now, fed: false };
                }
                if (prog.hungry && ac) {
                  const feedCost = Math.round((ac.feedCostGold || 12) * ((nextBuildings.barn || 1) >= 4 ? 0.7 : 1));
                  if (nextGold >= feedCost) {
                    nextGold -= feedCost;
                    nextExp += 8;
                    return { ...a, fed: true, lastByproductAt: now };
                  }
                }
                return a;
              });
            }
          }
        }

        return {
          ...prev,
          gold: nextGold,
          diamonds: nextDiamonds,
          exp: nextExp,
          reputation: nextRep,
          buildings: nextBuildings,
          upgradingBuilding: nextUpgrading,
          plots: nextPlots,
          animals: nextAnimals,
          worker: nextWorker,
          staff: nextStaff,
          lastPayrollAt: nextPayrollAt,
          lastUpkeepAt: nextUpkeepAt,
          managerReport: nextReport || prev.managerReport,
          specialOrders: nextSpecialOrders,
          ordersDate: nextOrdersDate,
          mailbox: nextMailbox.slice(0, 30),
          inventory: nextInv,
          items: nextItems,
          txHistory: nextTx.slice(0, 20),
        };
      });

      if (toast) {
        confetti({ particleCount: 65, spread: 80, origin: { y: 0.6 } });
        setToastMsg(toast);
      } else if (workerHarv > 0 || workerPlant > 0) {
        canvasRef.current?.spawnEmote(workerHarv > 0 ? '🌾' : '🌱');
      }

      // Tự động kết toán các phiên đấu giá đã hết hạn
      const curAuctions = worldRef.current.auctions || [];
      const expired = curAuctions.filter((a) => !a.settled && a.endsAt <= now);
      if (expired.length > 0 && myRole === 'boy') {
        const nextFarms = { ...worldRef.current.farms };
        const nextAuctions = curAuctions
          .map((auc) => {
            if (auc.settled || auc.endsAt > now) return auc;
            const seller = { ...nextFarms[auc.sellerRole] };
            const sInv = { ...(seller.inventory || {}) };
            if (auc.highestBidder) {
              const buyer = { ...nextFarms[auc.highestBidder] };
              const bInv = { ...(buyer.inventory || {}) };
              bInv[auc.itemId] = (bInv[auc.itemId] || 0) + auc.qty;
              buyer.inventory = bInv;
              const fee = seller.specialty === 'merchant' ? 0 : Math.round(auc.currentBid * MARKET_FEE_RATE);
              seller.gold = seller.gold + Math.max(1, auc.currentBid - fee);
              seller.reputation = (seller.reputation || 0) + 8;
              nextFarms[auc.highestBidder] = buyer;
            } else {
              sInv[auc.itemId] = (sInv[auc.itemId] || 0) + auc.qty;
              seller.inventory = sInv;
            }
            nextFarms[auc.sellerRole] = seller;
            return { ...auc, settled: true };
          })
          .filter((a) => !a.settled || now - a.endsAt < 10000);

        void patchWorld(
          { boy: nextFarms.boy, girl: nextFarms.girl },
          { auctions: nextAuctions }
        );
      }
    }, 2000);
    return () => clearInterval(id);
  }, [myRole, patchWorld, updateMyFarm]);

  const readyQuestCount = useMemo(() => {
    const mainReady = MAIN_STORY_QUESTS.filter((q) => {
      const cur = myFarm.questStats?.[q.metric as keyof typeof myFarm.questStats] || 0;
      const done = Boolean(myFarm.claimedQuests?.[q.id]);
      return !done && cur >= q.target;
    }).length;
    const today = getTodayStr();
    const dStats = myFarm.dailyQuestStats?.date === today ? myFarm.dailyQuestStats : null;
    const dailyReady = DAILY_FARM_QUESTS.filter((q) => {
      const cur = dStats ? Number((dStats as Record<string, unknown>)[q.metric] || 0) : 0;
      const done = Boolean(myFarm.claimedDailyQuests?.[q.id]);
      return !done && cur >= q.target;
    }).length;
    return mainReady + dailyReady;
  }, [myFarm.questStats, myFarm.claimedQuests, myFarm.dailyQuestStats, myFarm.claimedDailyQuests]);

  const readyAchCount = useMemo(
    () =>
      FARM_ACHIEVEMENTS.filter((a) => {
        const cur = myFarm.questStats?.[a.metric as keyof typeof myFarm.questStats] || 0;
        return !myFarm.claimedQuests?.[a.id] && cur >= a.target;
      }).length,
    [myFarm.questStats, myFarm.claimedQuests]
  );

  // ========= TRỒNG TRỌT (LẤY HẠT GIỐNG TỪ KHO) =========
  const handlePlantCrop = async (plotIdx: number, cropId: string) => {
    const cfg = FARM_CROPS[cropId as keyof typeof FARM_CROPS];
    if (!cfg) return;
    if ((myFarm.level || 0) < (cfg.minLevel || 0)) {
      setToastMsg(`Cần đạt Level ${cfg.minLevel} để mở khóa ${cfg.name}!`);
      return;
    }
    if ((myFarm.buildings?.garden || 1) < cfg.minGardenLv) {
      setToastMsg(`Cần Vườn Lv.${cfg.minGardenLv} để trồng ${cfg.name}!`);
      return;
    }
    const seedKey = `seed_${cropId}`;
    const ownedSeeds = myFarm.items?.[seedKey] || 0;
    if (ownedSeeds < 1) {
      setToastMsg(`🌱 Trong Kho hết hạt ${cfg.name}! Hãy vào Cửa Hàng mua về Kho trước nhé.`);
      if (toolMode.kind === 'plant' && toolMode.cropId === cropId) {
        setToolMode({ kind: 'inspect' });
      }
      return;
    }
    const mult =
      getSpeedMultiplier(myFarm.buildings, 'garden') *
      (hasWell ? 0.9 : 1) *
      (FARM_WEATHER[weather]?.growMult || 1) *
      (hasTractor ? 0.8 : 1) *
      (myFarm.specialty === 'farmer' ? 0.85 : 1) *
      (hasAutoSprinkler ? 0.9 : 1);
    const durationMs = Math.max(8000, Math.round(cfg.growSeconds * 1000 * mult));
    const ts = getNow();
    const autoWatered = hasAutoSprinkler || weather === 'rainy';
    await updateMyFarm((prev) => {
      const curHave = prev.items?.[seedKey] || 0;
      if (curHave < 1) return prev;
      const plots = [...prev.plots];
      plots[plotIdx] = {
        ...plots[plotIdx],
        id: plotIdx,
        cropId,
        plantedAt: ts,
        durationMs,
        watered: autoWatered,
      };
      return {
        ...prev,
        items: { ...(prev.items || {}), [seedKey]: Math.max(0, curHave - 1) },
        plots,
        txHistory: appendTx(prev, `🌱 Gieo ${cfg.name} từ Kho (còn ${Math.max(0, curHave - 1)})`),
      };
    });
    if (ownedSeeds - 1 <= 0 && toolMode.kind === 'plant' && toolMode.cropId === cropId) {
      setToolMode({ kind: 'inspect' });
    }
    canvasRef.current?.spawnEmote(cfg.icon);
    setContextTarget(null);
    setToastMsg(
      `🌱 Đã gieo ${cfg.icon} ${cfg.name} (còn ${Math.max(0, ownedSeeds - 1)} hạt)${autoWatered ? ' • 💧 Tự tưới!' : ''}!`
    );
  };

  const handlePlantAllEmpty = async (cropId: string) => {
    const cfg = FARM_CROPS[cropId as keyof typeof FARM_CROPS];
    if (!cfg) return;
    if ((myFarm.level || 0) < (cfg.minLevel || 0)) {
      setToastMsg(`Cần đạt Level ${cfg.minLevel} để mở khóa ${cfg.name}!`);
      return;
    }
    if ((myFarm.buildings?.garden || 1) < cfg.minGardenLv) {
      setToastMsg(`Cần Vườn Lv.${cfg.minGardenLv} để trồng ${cfg.name}!`);
      return;
    }
    const seedKey = `seed_${cropId}`;
    const unlockedP = getUnlockedPlotCount(
      myFarm.buildings?.house,
      myFarm.level,
      myFarm.landTier || 0,
      myFarm.extraPlotsBought || 0
    );
    let planted = 0;
    let remainingAfter = myFarm.items?.[seedKey] || 0;
    const mult =
      getSpeedMultiplier(myFarm.buildings, 'garden') *
      (hasWell ? 0.9 : 1) *
      (FARM_WEATHER[weather]?.growMult || 1) *
      (hasTractor ? 0.8 : 1) *
      (myFarm.specialty === 'farmer' ? 0.85 : 1) *
      (hasAutoSprinkler ? 0.9 : 1);
    const durationMs = Math.max(8000, Math.round(cfg.growSeconds * 1000 * mult));
    const ts = getNow();
    const autoWatered = hasAutoSprinkler || weather === 'rainy';

    await updateMyFarm((prev) => {
      let curSeeds = prev.items?.[seedKey] || 0;
      const plots = [...prev.plots];
      for (let i = 0; i < unlockedP; i++) {
        if (!plots[i]?.cropId && curSeeds >= 1) {
          curSeeds -= 1;
          planted += 1;
          plots[i] = {
            ...plots[i],
            id: i,
            cropId,
            plantedAt: ts,
            durationMs,
            watered: autoWatered,
          };
        }
      }
      if (planted === 0) return prev;
      remainingAfter = curSeeds;
      return {
        ...prev,
        items: { ...(prev.items || {}), [seedKey]: curSeeds },
        plots,
        txHistory: appendTx(prev, `🌾 Gieo nhanh ${planted} ô ${cfg.name} từ Kho (còn ${curSeeds})`),
      };
    });

    if (planted === 0) {
      const haveSeeds = myFarm.items?.[seedKey] || 0;
      setToastMsg(
        haveSeeds < 1
          ? `🌱 Kho hết hạt ${cfg.name}! Hãy vào Cửa Hàng mua về Kho trước nhé.`
          : 'Không có ô đất trống để gieo!'
      );
      return;
    }
    if (remainingAfter <= 0 && toolMode.kind === 'plant' && toolMode.cropId === cropId) {
      setToolMode({ kind: 'inspect' });
    }
    canvasRef.current?.spawnEmote(cfg.icon);
    setContextTarget(null);
    setToastMsg(`🌾 Đã gieo nhanh ${planted} ô ${cfg.icon} ${cfg.name} (còn ${remainingAfter} hạt)!`);
  };

  const handleWaterAllGrowing = async () => {
    const unlockedP = getUnlockedPlotCount(
      myFarm.buildings?.house,
      myFarm.level,
      myFarm.landTier || 0,
      myFarm.extraPlotsBought || 0
    );
    const ts = getNow();
    let wateredCount = 0;
    await updateMyFarm((prev) => {
      const plots = prev.plots.map((p, idx) => {
        if (idx < unlockedP && p?.cropId && !p.watered && !getPlotProgress(p, ts).ready) {
          wateredCount += 1;
          const boostMs = Math.max(3000, Math.round((p.durationMs || 20000) * 0.15));
          return {
            ...p,
            plantedAt: Math.max(0, (p.plantedAt || ts) - boostMs),
            watered: true,
          };
        }
        return p;
      });
      if (wateredCount === 0) return prev;
      return {
        ...prev,
        plots,
        exp: prev.exp + wateredCount * 5,
      };
    });
    if (wateredCount > 0) {
      canvasRef.current?.spawnEmote('💧');
      setToastMsg(`💧 Đã tưới toàn bộ ${wateredCount} ô đang lớn (+${wateredCount * 5} XP)!`);
    } else {
      setToastMsg('Tất cả ô trồng đang ẩm hoặc chưa có cây!');
    }
  };

  const handleWaterPlot = async (plotIdx: number) => {
    const plot = myFarm.plots?.[plotIdx];
    if (!plot?.cropId || plot.watered || getPlotProgress(plot, nowMs).ready) return;
    const boostMs = Math.max(3000, Math.round((plot.durationMs || 20000) * 0.15));
    await updateMyFarm((prev) => {
      const plots = [...prev.plots];
      plots[plotIdx] = {
        ...plots[plotIdx],
        plantedAt: Math.max(0, (plots[plotIdx]?.plantedAt || getNow()) - boostMs),
        watered: true,
      };
      return {
        ...prev,
        plots,
        exp: prev.exp + 5,
      };
    });
    canvasRef.current?.spawnEmote('💧');
    setToastMsg('💧 Đã tưới nước giữ ẩm (-15% thời gian & tăng chất lượng)!');
  };

  const handleUpgradePlotSoil = async (plotIdx: number) => {
    const plot = myFarm.plots?.[plotIdx];
    if (!plot || (plot.soilLv || 1) >= 2) return;
    if (myFarm.gold < 50) {
      setToastMsg('Cần 50💰 để cải tạo đất màu mỡ Lv.2!');
      return;
    }
    await updateMyFarm((prev) => {
      const plots = [...prev.plots];
      plots[plotIdx] = { ...plots[plotIdx], soilLv: 2 };
      return {
        ...prev,
        gold: prev.gold - 50,
        plots,
        exp: prev.exp + 20,
        txHistory: appendTx(prev, `🪨 Cải tạo Ô Đất ${plotIdx + 1} lên Lv.2`, { gold: -50 }),
      };
    });
    canvasRef.current?.spawnEmote('✨');
    setToastMsg(`🪨 Đã cải tạo Ô Đất ${plotIdx + 1} lên Lv.2 (+Hảo Hạng)!`);
  };

  const handleHarvestPlot = async (plotIdx: number) => {
    const plot = myFarm.plots?.[plotIdx];
    if (!plot?.cropId || !getPlotProgress(plot, nowMs).ready) return;
    const cfg = FARM_CROPS[plot.cropId as keyof typeof FARM_CROPS];
    const baseQty = cfg?.harvestQty || 1;
    let qty = (myFarm.buildings?.garden || 1) >= 4 && rollChance(0.25) ? baseQty * 2 : baseQty;
    let stormLost = false;
    if (weather === 'storm' && !plot.watered && !hasWell && qty > 1 && rollChance(0.45)) {
      qty -= 1;
      stormLost = true;
    }

    if (usedStorage + qty > maxStorage) {
      setToastMsg(`📦 Kho đã đầy (${usedStorage}/${maxStorage})! Hãy bán bớt hàng hoặc nâng cấp Nhà!`);
      return;
    }

    const qual = rollCropQuality(myFarm, Boolean(plot.watered), plot.soilLv || 1, weather);
    const qualLabel = qual === 'premium' ? ' 👑Thượng Hạng' : qual === 'fine' ? ' ✨Hảo Hạng' : '';
    const today = getTodayStr();
    await updateMyFarm((prev) => {
      const plots = [...prev.plots];
      plots[plotIdx] = {
        ...plots[plotIdx],
        id: plotIdx,
        cropId: null,
        plantedAt: 0,
        durationMs: 0,
        watered: false,
      };
      const inv = { ...(prev.inventory || {}) };
      inv[plot.cropId!] = (inv[plot.cropId!] || 0) + qty;
      const qStock = addQualityToStock(prev.qualityStock, plot.cropId!, qty, qual);
      const items = { ...(prev.items || {}) };
      if (rollChance(0.6)) {
        items.firework_paper = (items.firework_paper || 0) + 1;
      }
      const dStats =
        prev.dailyQuestStats?.date === today
          ? prev.dailyQuestStats
          : { date: today, harvestCount: 0, slaughterCount: 0, sellCount: 0, feedCount: 0 };

      return {
        ...prev,
        plots,
        inventory: inv,
        qualityStock: qStock,
        items,
        exp: prev.exp + (cfg?.exp || 12) + (qual === 'premium' ? 10 : qual === 'fine' ? 5 : 0),
        questStats: { ...prev.questStats, harvestCount: (prev.questStats?.harvestCount || 0) + 1 },
        dailyQuestStats: { ...dStats, harvestCount: dStats.harvestCount + 1 },
        txHistory: appendTx(
          prev,
          `🌾 Thu +${qty} ${cfg?.name || plot.cropId}${qualLabel}${stormLost ? ' (⛈️ bão hao hụt!)' : ''}`
        ),
      };
    });
    canvasRef.current?.spawnEmote(`+${qty}${cfg?.icon || '🌽'}`);
    setContextTarget(null);
    setToastMsg(
      stormLost
        ? `⛈️ Bão làm dập mất 1 phần vụ mùa! Chỉ thu được +${qty} ${cfg?.icon} ${cfg?.name}.`
        : `🌾 Thu hoạch +${qty} ${cfg?.icon} ${cfg?.name}${qualLabel}!`
    );
  };

  const handleHarvestAll = async () => {
    if (isVisiting) return;
    const now = getNow();
    const today = getTodayStr();
    let count = 0;

    await updateMyFarm((prev) => {
      const cap = getWarehouseCapacity(prev.level, prev.buildings?.house, prev.placedStructures, now, prev.landTier || 0);
      let curUnits = getInventoryTotalUnits(prev.inventory);
      const inv = { ...(prev.inventory || {}) };
      let qStock = { ...(prev.qualityStock || {}) };
      const unlockedP = getUnlockedPlotCount(prev.buildings?.house, prev.level, prev.landTier || 0, prev.extraPlotsBought || 0);
      const unlockedB = getUnlockedBarnCount(prev.buildings?.barn, prev.level, prev.landTier || 0);
      let gainExp = 0;
      let cropH = 0;

      const plots = prev.plots.map((p, idx) => {
        if (idx < unlockedP && p.cropId && getPlotProgress(p, now).ready) {
          const cfg = FARM_CROPS[p.cropId as keyof typeof FARM_CROPS];
          const qty = (prev.buildings?.garden || 1) >= 4 && rollChance(0.25) ? (cfg?.harvestQty || 1) * 2 : (cfg?.harvestQty || 1);
          if (curUnits + qty <= cap) {
            inv[p.cropId] = (inv[p.cropId] || 0) + qty;
            const qual = rollCropQuality(prev, Boolean(p.watered), p.soilLv || 1, weather);
            qStock = addQualityToStock(qStock, p.cropId, qty, qual);
            curUnits += qty;
            gainExp += (cfg?.exp || 12) + (qual === 'premium' ? 8 : qual === 'fine' ? 4 : 0);
            cropH += 1;
            count += 1;
            return { ...p, id: idx, cropId: null, plantedAt: 0, durationMs: 0, watered: false };
          }
        }
        return p;
      });

      const animals = prev.animals.map((a, idx) => {
        if (idx < unlockedB && a.animalId && getAnimalProgress(a, now).byproductReady) {
          const ac = FARM_ANIMALS[a.animalId as keyof typeof FARM_ANIMALS];
          if (ac && curUnits + 1 <= cap) {
            inv[ac.byproductId] = (inv[ac.byproductId] || 0) + 1;
            curUnits += 1;
            gainExp += 16;
            count += 1;
            if ('meatOnly' in ac && ac.meatOnly) {
              return { id: idx, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0, fed: true };
            }
            return { ...a, lastByproductAt: now, fed: false }; // Thu xong chờ cho ăn lần sau
          }
        }
        return a;
      });

      const queue: typeof prev.slaughterQueue = [];
      (prev.slaughterQueue || []).forEach((q) => {
        if (q.readyAt <= now && curUnits + 1 <= cap) {
          inv[q.productId] = (inv[q.productId] || 0) + 1;
          curUnits += 1;
          gainExp += 35;
          count += 1;
        } else {
          queue.push(q);
        }
      });

      const items = { ...(prev.items || {}) };
      if (cropH > 0 && rollChance(0.65)) {
        items.firework_paper = (items.firework_paper || 0) + 1;
      }
      if (count > cropH && rollChance(0.55)) {
        items.firework_powder = (items.firework_powder || 0) + 1;
      }

      const dStats =
        prev.dailyQuestStats?.date === today
          ? prev.dailyQuestStats
          : { date: today, harvestCount: 0, slaughterCount: 0, sellCount: 0, feedCount: 0 };

      return {
        ...prev,
        plots,
        animals,
        slaughterQueue: queue,
        inventory: inv,
        qualityStock: qStock,
        items,
        exp: prev.exp + gainExp,
        questStats: { ...prev.questStats, harvestCount: (prev.questStats?.harvestCount || 0) + cropH },
        dailyQuestStats: { ...dStats, harvestCount: dStats.harvestCount + cropH },
      };
    });

    if (count > 0) {
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
      canvasRef.current?.spawnEmote('🎉');
      setToastMsg(`✨ Đã thu hoạch gọn ${count} sản phẩm vào kho!`);
    } else {
      setToastMsg(`📦 Kho đã đầy (${usedStorage}/${maxStorage})!`);
    }
  };

  // ========= CHĂN NUÔI, CHO ĂN & LÒ MỔ (CHỈ THẢ TỪ CON GIỐNG TRONG KHO) =========
  const handleRaiseAnimal = async (barnIdx: number, animalId: string) => {
    const cfg = FARM_ANIMALS[animalId as keyof typeof FARM_ANIMALS];
    if (!cfg) return;
    if ((myFarm.level || 0) < (cfg.minLevel || 1)) {
      setToastMsg(`Cần đạt Level ${cfg.minLevel} để mở khóa nuôi ${cfg.name}!`);
      return;
    }
    if ((myFarm.buildings?.barn || 1) < cfg.minBarnLv) {
      setToastMsg(`Cần Chuồng Lv.${cfg.minBarnLv} để nuôi ${cfg.name}!`);
      return;
    }
    const babyKey = `baby_${animalId}`;
    const ownedBabies = myFarm.items?.[babyKey] || 0;
    if (ownedBabies < 1) {
      setToastMsg(`🐣 Trong Kho hết ${cfg.name} giống! Hãy vào Cửa Hàng mua về Kho trước nhé.`);
      if (toolMode.kind === 'animal' && toolMode.animalId === animalId) {
        setToolMode({ kind: 'inspect' });
      }
      return;
    }
    const mult =
      getSpeedMultiplier(myFarm.buildings, 'barn') * (myFarm.specialty === 'rancher' ? 0.8 : 1);
    const durationMs = Math.max(10000, Math.round(cfg.growSeconds * 1000 * mult));
    const ts = getNow();
    await updateMyFarm((prev) => {
      const curHave = prev.items?.[babyKey] || 0;
      if (curHave < 1) return prev;
      const animals = [...prev.animals];
      animals[barnIdx] = { id: barnIdx, animalId, raisedAt: ts, durationMs, lastByproductAt: 0, fed: true };
      return {
        ...prev,
        items: { ...(prev.items || {}), [babyKey]: Math.max(0, curHave - 1) },
        animals,
        txHistory: appendTx(prev, `🐣 Thả 1 ${cfg.name} từ Kho (còn ${Math.max(0, curHave - 1)})`),
      };
    });
    if (ownedBabies - 1 <= 0 && toolMode.kind === 'animal' && toolMode.animalId === animalId) {
      setToolMode({ kind: 'inspect' });
    }
    canvasRef.current?.spawnEmote(cfg.icon);
    setContextTarget(null);
    setToastMsg(`${cfg.icon} Đã thả nuôi ${cfg.name} (còn ${Math.max(0, ownedBabies - 1)} con giống trong Kho)!`);
  };

  const handleFeedAnimal = async (barnIdx: number, mode: boolean | 'corn' | 'pack' | 'gold' = false) => {
    const slot = myFarm.animals?.[barnIdx];
    if (!slot?.animalId) return;
    const cfg = FARM_ANIMALS[slot.animalId as keyof typeof FARM_ANIMALS];
    const discount = (myFarm.buildings?.barn || 1) >= 4 ? 0.7 : 1;
    const infMult = getInflationMultiplier(myFarm, nowMs);
    const goldCost = getScaledCost(Math.round((cfg.feedCostGold || 12) * discount), infMult);
    const resolvedMode = mode === true ? 'corn' : mode === false ? 'gold' : mode;

    if (resolvedMode === 'corn' && (myFarm.inventory?.wheat || 0) < 1) {
      setToastMsg('Trong kho không có 🌽 Ngô Vàng để cho ăn!');
      return;
    }
    if (resolvedMode === 'pack' && (myFarm.items?.animal_feed_pack || 0) < 1) {
      setToastMsg('Hết 🥣 Túi Cám Gia Súc! Hãy ép thêm trong Kho hoặc mua tại Sạp.');
      return;
    }
    if (resolvedMode === 'gold' && myFarm.gold < goldCost) {
      setToastMsg(`Cần ${goldCost}💰 hoặc 1 🌽 Ngô / 🥣 Túi Cám để cho ăn!`);
      return;
    }

    const ts = getNow();
    const today = getTodayStr();
    await updateMyFarm((prev) => {
      const animals = [...prev.animals];
      animals[barnIdx] = { ...slot, fed: true, lastByproductAt: ts };
      const inv = { ...(prev.inventory || {}) };
      const items = { ...(prev.items || {}) };
      if (resolvedMode === 'corn') inv.wheat = Math.max(0, (inv.wheat || 0) - 1);
      if (resolvedMode === 'pack') items.animal_feed_pack = Math.max(0, (items.animal_feed_pack || 0) - 1);
      const dStats =
        prev.dailyQuestStats?.date === today
          ? prev.dailyQuestStats
          : { date: today, harvestCount: 0, slaughterCount: 0, sellCount: 0, feedCount: 0 };

      return {
        ...prev,
        gold: resolvedMode === 'gold' ? prev.gold - goldCost : prev.gold,
        inventory: inv,
        items,
        animals,
        exp: prev.exp + (resolvedMode === 'pack' ? 14 : 10),
        questStats: { ...prev.questStats, feedCount: (prev.questStats?.feedCount || 0) + 1 },
        dailyQuestStats: { ...dStats, feedCount: dStats.feedCount + 1 },
      };
    });
    canvasRef.current?.spawnEmote(resolvedMode === 'pack' ? '🥣' : '🌽');
    setToastMsg(`🌽 Đã cho ${cfg.name} ăn no (+${resolvedMode === 'pack' ? 14 : 10} XP)!`);
  };

  const handleFeedAllAnimals = async () => {
    const unlockedB = getUnlockedBarnCount(myFarm.buildings?.barn, myFarm.level, myFarm.landTier || 0);
    const ts = getNow();
    const today = getTodayStr();
    let fedCount = 0;
    let packsUsed = 0;
    let cornUsed = 0;
    let goldSpent = 0;

    await updateMyFarm((prev) => {
      let curPacks = prev.items?.animal_feed_pack || 0;
      let curCorn = prev.inventory?.wheat || 0;
      let curGold = prev.gold;
      const discount = (prev.buildings?.barn || 1) >= 4 ? 0.7 : 1;

      const animals = prev.animals.map((slot, idx) => {
        if (idx >= unlockedB || !slot?.animalId) return slot;
        if (!getAnimalProgress(slot, ts).hungry) return slot;
        const cfg = FARM_ANIMALS[slot.animalId as keyof typeof FARM_ANIMALS];
        const goldCost = Math.round((cfg?.feedCostGold || 12) * discount);

        if (curPacks > 0) {
          curPacks -= 1;
          packsUsed += 1;
        } else if (curCorn > 0) {
          curCorn -= 1;
          cornUsed += 1;
        } else if (curGold >= goldCost) {
          curGold -= goldCost;
          goldSpent += goldCost;
        } else {
          return slot;
        }
        fedCount += 1;
        return { ...slot, fed: true, lastByproductAt: ts };
      });

      if (fedCount === 0) return prev;
      const dStats =
        prev.dailyQuestStats?.date === today
          ? prev.dailyQuestStats
          : { date: today, harvestCount: 0, slaughterCount: 0, sellCount: 0, feedCount: 0 };

      return {
        ...prev,
        gold: curGold,
        inventory: { ...(prev.inventory || {}), wheat: curCorn },
        items: { ...(prev.items || {}), animal_feed_pack: curPacks },
        animals,
        exp: prev.exp + fedCount * 12,
        questStats: { ...prev.questStats, feedCount: (prev.questStats?.feedCount || 0) + fedCount },
        dailyQuestStats: { ...dStats, feedCount: dStats.feedCount + fedCount },
      };
    });

    if (fedCount === 0) {
      setToastMsg('Không có thú đói hoặc không đủ Cám/Ngô/Xu để cho ăn!');
      return;
    }
    const parts = [
      packsUsed > 0 ? `${packsUsed}🥣` : '',
      cornUsed > 0 ? `${cornUsed}🌽` : '',
      goldSpent > 0 ? `${goldSpent}💰` : '',
    ]
      .filter(Boolean)
      .join(' + ');
    canvasRef.current?.spawnEmote('🌽');
    setContextTarget(null);
    setToastMsg(`🌽 Đã cho ${fedCount} thú ăn no (${parts || 'xong'})!`);
  };

  const handleCraftAnimalFeed = async () => {
    const wheatHave = myFarm.inventory?.wheat || 0;
    const riceHave = myFarm.inventory?.sticky_rice || 0;
    if (wheatHave < 2 || riceHave < 1) {
      setToastMsg('Cần 2 🌽 Ngô Vàng + 1 🌾 Lúa Nếp để ép Túi Cám!');
      return;
    }
    const yieldPacks = hasFeedMill ? 4 : 3;
    await updateMyFarm((prev) => ({
      ...prev,
      inventory: {
        ...(prev.inventory || {}),
        wheat: Math.max(0, (prev.inventory?.wheat || 0) - 2),
        sticky_rice: Math.max(0, (prev.inventory?.sticky_rice || 0) - 1),
      },
      items: {
        ...(prev.items || {}),
        animal_feed_pack: (prev.items?.animal_feed_pack || 0) + yieldPacks,
      },
      exp: prev.exp + 18,
      txHistory: appendTx(prev, `🥣 Ép thành công +${yieldPacks} Túi Cám Gia Súc`),
    }));
    canvasRef.current?.spawnEmote('🥣');
    setToastMsg(`🥣 Đã ép +${yieldPacks} Túi Cám Gia Súc${hasFeedMill ? ' (Ưu đãi Xưởng Cám +1)' : ''}!`);
  };

  const handleCollectByproduct = async (barnIdx: number) => {
    const slot = myFarm.animals?.[barnIdx];
    if (!slot?.animalId || !getAnimalProgress(slot, nowMs).byproductReady) return;
    if (usedStorage + 1 > maxStorage) {
      setToastMsg(`📦 Kho đầy (${usedStorage}/${maxStorage})!`);
      return;
    }
    const cfg = FARM_ANIMALS[slot.animalId as keyof typeof FARM_ANIMALS];
    const isMeatOnly = Boolean('meatOnly' in cfg && cfg.meatOnly);
    const ts = getNow();
    await updateMyFarm((prev) => {
      const animals = [...prev.animals];
      animals[barnIdx] = isMeatOnly
        ? { id: barnIdx, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0, fed: true }
        : { ...slot, lastByproductAt: ts, fed: false };
      const inv = { ...(prev.inventory || {}) };
      inv[cfg.byproductId] = (inv[cfg.byproductId] || 0) + 1;
      const items = { ...(prev.items || {}) };
      if (rollChance(0.55)) {
        items.firework_powder = (items.firework_powder || 0) + 1;
      }
      return {
        ...prev,
        animals,
        inventory: inv,
        items,
        exp: prev.exp + (isMeatOnly ? cfg.exp || 80 : 18),
        txHistory: appendTx(
          prev,
          `${cfg.byproductIcon} Thu hoạch 1 ${cfg.byproductName}${isMeatOnly ? ' (xuất chuồng)' : ''}`
        ),
      };
    });
    canvasRef.current?.spawnEmote(cfg.byproductIcon);
    setContextTarget(null);
    setToastMsg(
      isMeatOnly
        ? `🥩 Thu ${cfg.byproductName} — ${cfg.name} đã xuất chuồng & trống ô nuôi mới!`
        : `${cfg.byproductIcon} +1 ${cfg.byproductName}!`
    );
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
    const sMult = getSpeedMultiplier(myFarm.buildings, 'slaughterhouse') * (hasWindmill ? 0.85 : 1) * (hasBakery ? 0.9 : 1);
    const procMs = Math.max(4000, Math.round(procSec * 1000 * sMult));
    const ts = getNow();
    const today = getTodayStr();
    await updateMyFarm((prev) => {
      const animals = [...prev.animals];
      animals[barnIdx] = { id: barnIdx, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0, fed: true };
      const dStats =
        prev.dailyQuestStats?.date === today
          ? prev.dailyQuestStats
          : { date: today, harvestCount: 0, slaughterCount: 0, sellCount: 0, feedCount: 0 };
      return {
        ...prev,
        animals,
        slaughterQueue: [
          ...(prev.slaughterQueue || []),
          { uid: makeUid('sq'), productId: prod.id, startedAt: ts, readyAt: ts + procMs },
        ],
        exp: prev.exp + (cfg.exp || 30),
        questStats: { ...prev.questStats, slaughterCount: (prev.questStats?.slaughterCount || 0) + 1 },
        dailyQuestStats: { ...dStats, slaughterCount: dStats.slaughterCount + 1 },
      };
    });
    canvasRef.current?.spawnEmote('🔪');
    setContextTarget(null);
    setToastMsg(`🔪 Đang chế biến ${prod.icon} ${prod.name}!`);
  };

  const handleCookCombo = async (comboId: string) => {
    const combo = FARM_PRODUCTS[comboId as keyof typeof FARM_PRODUCTS];
    if (!combo || !('ingredients' in combo) || !combo.ingredients) return;
    if ('minLevel' in combo && combo.minLevel && (myFarm.level || 0) < combo.minLevel) {
      setToastMsg(`Cần Level ${combo.minLevel} để nấu ${combo.name}!`);
      return;
    }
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
    const sMult = getSpeedMultiplier(myFarm.buildings, 'slaughterhouse') * (hasWindmill ? 0.85 : 1) * (hasBakery ? 0.9 : 1);
    const procMs = Math.max(5000, Math.round((combo.processSec || 20) * 1000 * sMult));
    const ts = getNow();
    const today = getTodayStr();
    await updateMyFarm((prev) => {
      const inv = { ...(prev.inventory || {}) };
      Object.entries(combo.ingredients!).forEach(([iid, q]) => {
        inv[iid] = Math.max(0, (inv[iid] || 0) - q);
      });
      const dStats =
        prev.dailyQuestStats?.date === today
          ? prev.dailyQuestStats
          : { date: today, harvestCount: 0, slaughterCount: 0, sellCount: 0, feedCount: 0 };
      return {
        ...prev,
        inventory: inv,
        slaughterQueue: [
          ...(prev.slaughterQueue || []),
          { uid: makeUid('sq'), productId: combo.id, startedAt: ts, readyAt: ts + procMs },
        ],
        exp: prev.exp + 42,
        questStats: { ...prev.questStats, slaughterCount: (prev.questStats?.slaughterCount || 0) + 1 },
        dailyQuestStats: { ...dStats, slaughterCount: dStats.slaughterCount + 1 },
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
    canvasRef.current?.spawnEmote('⚡');
    setToastMsg('⚡ Tăng tốc +50% thành công!');
  };

  const handleInstantDiamondFinish = async (kind: 'plot' | 'animal' | 'slaughter', idxOrUid: number | string) => {
    if ((myFarm.diamonds ?? 0) < 1) {
      setToastMsg('Không đủ 1 💎 Kim Cương!');
      return;
    }
    const ts = getNow();
    await updateMyFarm((prev) => {
      const next: FarmState = {
        ...prev,
        diamonds: Math.max(0, (prev.diamonds ?? 1) - 1),
        txHistory: appendTx(prev, '💎 Dùng Kim Cương hoàn tất nhanh', { gems: -1 }),
      };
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
    canvasRef.current?.spawnEmote('💎');
    setToastMsg('💎 Đã hoàn thành tức thì!');
  };

  const handleUpgradeBuilding = async (bKey: BuildingKey) => {
    const cfg = BUILDING_CONFIGS[bKey];
    const curLv = myFarm.buildings?.[bKey] || 1;
    if (curLv >= cfg.maxLevel) return;
    const now = getNow();
    if (myFarm.upgradingBuilding && myFarm.upgradingBuilding.readyAt > now) {
      setToastMsg('🚧 Đang có công trình nâng cấp dở! Hãy chờ xong hoặc dùng 1💎 hoàn tất nhanh.');
      return;
    }
    const cost = cfg.upgradeCosts[curLv];
    if (myFarm.gold < cost) {
      setToastMsg(`Cần ${cost}💰 để nâng cấp!`);
      return;
    }
    const durMs = Math.max(45000, curLv * 60000);
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      upgradingBuilding: {
        buildingId: bKey,
        targetLevel: curLv + 1,
        startedAt: now,
        readyAt: now + durMs,
      },
      txHistory: appendTx(prev, `🚧 Khởi công nâng ${cfg.name} lên Lv.${curLv + 1}`, { gold: -cost }),
    }));
    setContextTarget(null);
    setActivePanel(null);
    canvasRef.current?.spawnEmote('🔨');
    setToastMsg(`🚧 Bắt đầu nâng ${cfg.name} lên Lv.${curLv + 1} (⏱️ ${Math.round(durMs / 1000)}s)!`);
  };

  const handleBoostConstruction = async (
    target: SceneInteractTarget & { type: 'construction' },
    payWith: 'gold' | 'diamond'
  ) => {
    const now = getNow();
    if (payWith === 'gold' && myFarm.gold < 15) {
      setToastMsg('Cần 15💰 để đẩy nhanh tiến độ thi công!');
      return;
    }
    if (payWith === 'diamond' && (myFarm.diamonds ?? 0) < 1) {
      setToastMsg('Không đủ 1 💎 Kim Cương!');
      return;
    }
    await updateMyFarm((prev) => {
      const nextGold = payWith === 'gold' ? prev.gold - 15 : prev.gold;
      const nextDiamonds = payWith === 'diamond' ? Math.max(0, (prev.diamonds ?? 1) - 1) : prev.diamonds;
      let nextUpg = prev.upgradingBuilding || null;
      let nextStructs = [...(prev.placedStructures || [])];

      if (target.targetKind === 'building' && nextUpg) {
        nextUpg = {
          ...nextUpg,
          readyAt: payWith === 'diamond' ? now - 500 : Math.max(now - 500, nextUpg.readyAt - 20000),
        };
      } else if (target.targetKind === 'structure' && target.uid) {
        nextStructs = nextStructs.map((s) =>
          s.uid === target.uid && s.buildReadyAt
            ? {
                ...s,
                buildReadyAt: payWith === 'diamond' ? now - 500 : Math.max(now - 500, s.buildReadyAt - 20000),
              }
            : s
        );
      }
      return {
        ...prev,
        gold: nextGold,
        diamonds: nextDiamonds,
        upgradingBuilding: nextUpg,
        placedStructures: nextStructs,
      };
    });
    if (payWith === 'diamond') setContextTarget(null);
    canvasRef.current?.spawnEmote(payWith === 'diamond' ? '💎' : '🔨');
    setToastMsg(payWith === 'diamond' ? '💎 Công trình đã xây xong ngay lập tức!' : '🔨 Đã đẩy nhanh tiến độ thêm 20 giây!');
  };

  const handleHireWorker = async (tier: 'farmer' | 'manager', autoCropId: string) => {
    const wk = FARM_WORKERS[tier];
    if (!wk) return;
    if ((myFarm.level || 0) < wk.minLevel) {
      setToastMsg(`Cần đạt Level ${wk.minLevel} để thuê ${wk.name}!`);
      return;
    }
    if (myFarm.gold < wk.costGold) {
      setToastMsg(`Cần ${wk.costGold}💰 để thuê ${wk.name}!`);
      return;
    }
    const now = getNow();
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold - wk.costGold,
      reputation: (prev.reputation || 0) + 12,
      worker: {
        tier,
        name: wk.name,
        autoCropId: autoCropId || 'sticky_rice',
        autoReplant: true,
        startedAt: now,
        expiresAt: now + wk.durationSec * 1000,
        harvestedCount: 0,
        plantedCount: 0,
      },
      txHistory: appendTx(prev, `${wk.icon} Thuê ${wk.name} (${Math.round(wk.durationSec / 60)}p)`, {
        gold: -wk.costGold,
        rep: 12,
      }),
    }));
    setActivePanel(null);
    canvasRef.current?.spawnEmote(wk.icon);
    setToastMsg(`${wk.icon} Đã thuê ${wk.name} tự động chăm vườn & thu hoạch!`);
  };

  const handleUpdateWorkerPlan = async (autoCropId: string, autoReplant: boolean) => {
    if (!myFarm.worker) return;
    await updateMyFarm((prev) => ({
      ...prev,
      worker: prev.worker ? { ...prev.worker, autoCropId, autoReplant } : null,
    }));
    setToastMsg(`📈 Đã cập nhật kế hoạch trồng: ${FARM_CROPS[autoCropId as keyof typeof FARM_CROPS]?.name || autoCropId}!`);
  };

  const handleBuySeed = async (cropId: string, qty = 1) => {
    const cfg = FARM_CROPS[cropId as keyof typeof FARM_CROPS];
    if (!cfg) return;
    const buyQty = Math.max(1, Math.round(qty));
    if ((myFarm.level || 0) < (cfg.minLevel || 0)) {
      setToastMsg(`Cần đạt Level ${cfg.minLevel} để mở khóa hạt giống ${cfg.name}!`);
      return;
    }
    if ((myFarm.buildings?.garden || 1) < (cfg.minGardenLv || 1)) {
      setToastMsg(`Cần Vườn Lv.${cfg.minGardenLv} để mua hạt giống ${cfg.name}!`);
      return;
    }
    const infMult = getInflationMultiplier(myFarm, nowMs);
    const totalCost = getScaledCost(cfg.seedCost, infMult) * buyQty;
    if (myFarm.gold < totalCost) {
      setToastMsg(`Không đủ ${totalCost}💰 mua ${buyQty} hạt ${cfg.name}!`);
      return;
    }
    const seedKey = `seed_${cropId}`;
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold - totalCost,
      items: { ...(prev.items || {}), [seedKey]: (prev.items?.[seedKey] || 0) + buyQty },
      txHistory: appendTx(prev, `🌱 Mua ${buyQty} hạt ${cfg.name} về Kho`, { gold: -totalCost }),
    }));
    canvasRef.current?.spawnEmote(cfg.icon);
    setToastMsg(`🌱 Đã mua ${buyQty} hạt ${cfg.name} cất vào Kho! Vào Kho để ✋ Cầm Gieo nhé.`);
  };

  const handleBuyBabyAnimal = async (animalId: string, qty = 1) => {
    const cfg = FARM_ANIMALS[animalId as keyof typeof FARM_ANIMALS];
    if (!cfg) return;
    const buyQty = Math.max(1, Math.round(qty));
    if ((myFarm.level || 0) < (cfg.minLevel || 1)) {
      setToastMsg(`Cần đạt Level ${cfg.minLevel} để mở khóa nuôi ${cfg.name}!`);
      return;
    }
    if ((myFarm.buildings?.barn || 1) < (cfg.minBarnLv || 1)) {
      setToastMsg(`Cần Chuồng Lv.${cfg.minBarnLv} để mua ${cfg.name} giống!`);
      return;
    }
    const infMult = getInflationMultiplier(myFarm, nowMs);
    const totalCost = getScaledCost(cfg.buyCost, infMult) * buyQty;
    if (myFarm.gold < totalCost) {
      setToastMsg(`Không đủ ${totalCost}💰 mua ${buyQty} ${cfg.name} giống!`);
      return;
    }
    const babyKey = `baby_${animalId}`;
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold - totalCost,
      items: { ...(prev.items || {}), [babyKey]: (prev.items?.[babyKey] || 0) + buyQty },
      txHistory: appendTx(prev, `🐣 Mua ${buyQty} ${cfg.name} giống về Kho`, { gold: -totalCost }),
    }));
    canvasRef.current?.spawnEmote(cfg.icon);
    setToastMsg(`🐣 Đã mua ${buyQty} ${cfg.name} giống cất vào Kho! Vào Kho để ✋ Cầm Thả nhé.`);
  };

  const handleBuyItem = async (itemId: string) => {
    const item = FARM_ITEMS[itemId as keyof typeof FARM_ITEMS];
    if (!item) return;
    if ((myFarm.level || 0) < (item.minLevel || 0)) {
      setToastMsg(`Cần đạt Level ${item.minLevel} để mở khóa ${item.name}!`);
      return;
    }
    const infMult = getInflationMultiplier(myFarm, nowMs);
    const itemCost = getScaledCost(item.cost, infMult);
    if (myFarm.gold < itemCost) {
      setToastMsg(`Cần ${itemCost}💰 để mua ${item.name}!`);
      return;
    }
    await updateMyFarm((prev) =>
      itemId === 'guard_dog'
        ? {
            ...prev,
            gold: prev.gold - itemCost,
            guardActive: true,
            txHistory: appendTx(prev, `🐕 Thuê ${item.name}`, { gold: -itemCost }),
          }
        : {
            ...prev,
            gold: prev.gold - itemCost,
            items: { ...(prev.items || {}), [itemId]: (prev.items?.[itemId] || 0) + 1 },
            txHistory: appendTx(prev, `🛒 Mua 1 ${item.name}`, { gold: -itemCost }),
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
    const isAnimalProd = info.kind === 'byproduct' || info.kind === 'meat' || info.kind === 'combo';
    const rancherBonus = isAnimalProd && myFarm.specialty === 'rancher' ? 1.2 : 1;
    const meatBonus =
      info.kind === 'meat' || info.kind === 'combo'
        ? getMeatPriceBonusMultiplier(myFarm.buildings?.slaughterhouse)
        : 1;
    const marketCond = getMarketCondition(nowMs);
    const wedBuff = getWeddingBuffs(world.wedding);
    const unitBase = Math.max(
      1,
      Math.round(info.sellPrice * (isHot ? 1.4 : 1) * rancherBonus * meatBonus * marketCond.sellMult * wedBuff.sellMult)
    );
    const prevQ = myFarm.qualityStock?.[goodId] || {};
    const prevPrem = prevQ.premium || 0;
    const prevFine = prevQ.fine || 0;
    const premUsed = Math.min(sellQty, prevPrem);
    const fineUsed = Math.min(sellQty - premUsed, prevFine);
    const normUsed = Math.max(0, sellQty - premUsed - fineUsed);
    const totalGold =
      premUsed * Math.round(unitBase * 1.6) +
      fineUsed * Math.round(unitBase * 1.25) +
      normUsed * unitBase;

    const gainRep = Math.max(1, sellQty);
    const today = getTodayStr();
    await updateMyFarm((prev) => {
      const dStats =
        prev.dailyQuestStats?.date === today
          ? prev.dailyQuestStats
          : { date: today, harvestCount: 0, slaughterCount: 0, sellCount: 0, feedCount: 0 };
      const nextQStock = { ...(prev.qualityStock || {}) };
      if (premUsed > 0 || fineUsed > 0) {
        nextQStock[goodId] = {
          premium: Math.max(0, prevPrem - premUsed),
          fine: Math.max(0, prevFine - fineUsed),
        };
      }
      return {
        ...prev,
        gold: prev.gold + totalGold,
        reputation: (prev.reputation || 0) + gainRep,
        inventory: { ...(prev.inventory || {}), [goodId]: Math.max(0, have - sellQty) },
        qualityStock: nextQStock,
        exp: prev.exp + 10 * sellQty,
        questStats: { ...prev.questStats, sellCount: (prev.questStats?.sellCount || 0) + 1 },
        dailyQuestStats: { ...dStats, sellCount: dStats.sellCount + 1 },
        txHistory: appendTx(prev, `🏦 Bán ${sellQty} ${info.name} cho NPC`, { gold: totalGold, rep: gainRep }),
      };
    });
    canvasRef.current?.spawnEmote(`+${totalGold}💰`);
    setToastMsg(
      `Bán +${totalGold}💰 & +${gainRep}⭐${premUsed > 0 ? ' (Có hàng Thượng Hạng +60%!)' : fineUsed > 0 ? ' (Có hàng Hảo Hạng +25%!)' : ''}!`
    );
  };

  const handleSelectSpecialty = async (spec: PlayerSpecialty) => {
    const spCfg = PLAYER_SPECIALTIES[spec];
    await updateMyFarm((prev) => ({
      ...prev,
      specialty: spec,
      txHistory: appendTx(prev, `🧭 Chọn chuyên môn: ${spCfg?.name || spec}`),
    }));
    canvasRef.current?.spawnEmote(spCfg?.icon || '🧭');
    setToastMsg(`🧭 Đã chuyển hướng: ${spCfg?.name || spec}!`);
  };

  const handleDeliverContract = async (uid: string) => {
    const curContracts = worldRef.current.contracts || [];
    const ct = curContracts.find((c) => c.uid === uid);
    if (!ct || ct.status === 'completed') return;
    for (const [gid, need] of Object.entries(ct.reqs || {})) {
      if ((myFarm.inventory?.[gid] || 0) < Number(need || 0)) {
        setToastMsg(`Thiếu ${getFarmGoodInfo(gid).name} để giao hợp đồng này!`);
        return;
      }
    }
    const mult =
      (myFarm.specialty === 'merchant' ? 1.15 : 1) * (hasTruckDepot ? 1.12 : 1);
    const rewardGold = Math.round(ct.rewardGold * mult);
    const nextInv = { ...(myFarm.inventory || {}) };
    Object.entries(ct.reqs || {}).forEach(([gid, need]) => {
      nextInv[gid] = Math.max(0, (nextInv[gid] || 0) - Number(need || 0));
    });
    let nextContracts: TradeContract[] = curContracts.map((c) =>
      c.uid === uid ? { ...c, status: 'completed', acceptedBy: myRole } : c
    );
    if (nextContracts.every((c) => c.status === 'completed')) {
      nextContracts = generateTradeContracts(`${getTodayStr()}_${getNow()}`) as TradeContract[];
    }
    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: myFarm.gold + rewardGold,
          diamonds: (myFarm.diamonds ?? 0) + (ct.rewardDiamonds || 0),
          reputation: (myFarm.reputation || 0) + (ct.rewardRep || 0),
          exp: myFarm.exp + 40,
          inventory: nextInv,
          txHistory: appendTx(myFarm, `🚚 Giao hợp đồng: ${ct.title}`, {
            gold: rewardGold,
            gems: ct.rewardDiamonds,
            rep: ct.rewardRep,
          }),
        },
      },
      { contracts: nextContracts }
    );
    confetti({ particleCount: 55, spread: 75 });
    canvasRef.current?.spawnEmote('🚚💰');
    setToastMsg(`🚚 Giao hàng thành công! +${rewardGold}💰 • +${ct.rewardRep}⭐!`);
  };

  const handleCreateAuction = async (goodId: string, qty: number, startPrice: number) => {
    const have = myFarm.inventory?.[goodId] || 0;
    const q = Math.max(1, Math.min(have, qty || 1));
    if (!goodId || have < q) {
      setToastMsg('Không đủ vật phẩm trong Kho để đấu giá!');
      return;
    }
    const baseBid = Math.max(10, startPrice || 50);
    const now = getNow();
    const info = getFarmGoodInfo(goodId);
    const nextListing: AuctionListing = {
      uid: makeUid('auc'),
      sellerRole: myRole,
      itemKind: 'good',
      itemId: goodId,
      qty: q,
      startPrice: baseBid,
      currentBid: baseBid,
      highestBidder: null,
      endsAt: now + 120000,
    };
    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          inventory: { ...(myFarm.inventory || {}), [goodId]: have - q },
          txHistory: appendTx(myFarm, `🔨 Mở đấu giá ${q} ${info.name} (khởi điểm ${baseBid}💰)`),
        },
      },
      { auctions: [nextListing, ...(worldRef.current.auctions || [])].slice(0, 12) }
    );
    setToastMsg(`🔨 Đã mở đấu giá ${q} ${info.icon} ${info.name} (2 phút)!`);
  };

  const handleBidAuction = async (uid: string, bidGold: number) => {
    const auctions = worldRef.current.auctions || [];
    const auc = auctions.find((a) => a.uid === uid);
    if (!auc || auc.settled || auc.endsAt <= getNow()) {
      setToastMsg('Phiên đấu giá đã kết thúc!');
      return;
    }
    if (auc.sellerRole === myRole) return;
    if (myFarm.gold < bidGold) {
      setToastMsg(`Cần ${bidGold}💰 để đặt giá!`);
      return;
    }
    const nextFarms: Partial<Record<CoupleRole, FarmState>> = {
      [myRole]: {
        ...myFarm,
        gold: myFarm.gold - bidGold,
        txHistory: appendTx(myFarm, `🔨 Đặt giá ${bidGold}💰 đấu giá`, { gold: -bidGold }),
      },
    };
    if (auc.highestBidder && auc.highestBidder !== myRole) {
      const prevBidder = worldRef.current.farms[auc.highestBidder];
      nextFarms[auc.highestBidder] = {
        ...prevBidder,
        gold: prevBidder.gold + auc.currentBid,
      };
    }
    const nextAuctions = auctions.map((a) =>
      a.uid === uid ? { ...a, currentBid: bidGold, highestBidder: myRole } : a
    );
    await patchWorld(nextFarms, { auctions: nextAuctions });
    setToastMsg(`🔨 Bạn đang dẫn đầu với mức giá ${bidGold}💰!`);
  };

  // ========= QUẢN LÝ TRANG TRẠI (LV.10+), CHIẾN LƯỢC & 7 NHÀ THU MUA NPC =========
  const handleHireStaff = async (cand: StaffCandidate) => {
    if ((myFarm.level || 0) < FARM_MANAGEMENT_UNLOCK_LEVEL) {
      setToastMsg(`FM-01: Cần đạt Level ${FARM_MANAGEMENT_UNLOCK_LEVEL} để mở khóa quản lý nhân sự!`);
      return;
    }
    const cap = getStaffCapacity(myFarm.level, myFarm.officeLv || 1, myFarm.placedStructures, nowMs);
    const curList = myFarm.staff || [];
    const curFarmers = curList.filter((s) => s.role === 'farmer').length;
    const curMgrs = curList.filter((s) => s.role === 'manager').length;
    if (cand.role === 'farmer' && curFarmers >= cap.farmers) {
      setToastMsg(`FM-02: Đã đủ ${cap.farmers} Nông dân tối đa! Hãy nâng cấp Văn Phòng hoặc lên cấp.`);
      return;
    }
    if (cand.role === 'manager' && curMgrs >= cap.managers) {
      setToastMsg(`FM-02: Tối đa ${cap.managers} Quản gia ở cấp hiện tại!`);
      return;
    }
    if (myFarm.gold < cand.hireFee) {
      setToastMsg(`Cần ${cand.hireFee}💰 phí tuyển dụng ${cand.name}!`);
      return;
    }
    const newStaff = {
      uid: makeUid('stf'),
      name: cand.name,
      avatarSprite: cand.avatarSprite,
      role: cand.role,
      skill: cand.skill,
      level: 1,
      exp: 0,
      efficiency: cand.efficiency,
      dailyWage: cand.dailyWage,
      hiredAt: getNow(),
      status: 'working' as const,
      tasksCompleted: 0,
    };
    const nextPool = (worldRef.current.recruitPool || []).filter((c) => c.uid !== cand.uid);
    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: myFarm.gold - cand.hireFee,
          staff: [...curList, newStaff],
          txHistory: appendTx(myFarm, `👔 Tuyển dụng ${cand.role === 'manager' ? 'Quản gia' : 'Nông dân'} ${cand.name}`, {
            gold: -cand.hireFee,
          }),
        },
      },
      {
        recruitPool:
          nextPool.length > 0
            ? nextPool
            : (generateRecruitCandidates(makeUid('rec'), myFarm.level || 10) as StaffCandidate[]),
      }
    );
    canvasRef.current?.spawnEmote('👔');
    setToastMsg(`🎉 Đã tuyển ${cand.name} (${cand.role === 'manager' ? 'Quản gia' : 'Nông dân'}) vào Văn phòng!`);
  };

  const handleFireStaff = async (uid: string) => {
    const target = (myFarm.staff || []).find((s) => s.uid === uid);
    if (!target) return;
    await updateMyFarm((prev) => ({
      ...prev,
      staff: (prev.staff || []).filter((s) => s.uid !== uid),
      txHistory: appendTx(prev, `👋 Cho nhân viên ${target.name} nghỉ việc`),
    }));
    setToastMsg(`Đã kết thúc hợp đồng với ${target.name}.`);
  };

  const handleRefreshCandidates = async () => {
    const fresh = generateRecruitCandidates(makeUid('rec'), myFarm.level || 10) as StaffCandidate[];
    await patchWorld({}, { recruitPool: fresh });
    setToastMsg('🔄 Đã làm mới danh sách ứng viên tuyển dụng!');
  };

  const handleUpgradeOffice = async () => {
    if ((myFarm.level || 0) < FARM_MANAGEMENT_UNLOCK_LEVEL) {
      setToastMsg(`Mở khóa tại Level ${FARM_MANAGEMENT_UNLOCK_LEVEL}!`);
      return;
    }
    const curLv = myFarm.officeLv || 1;
    if (curLv >= 5) {
      setToastMsg('Văn phòng Quản lý đã đạt cấp tối đa (Lv.5)!');
      return;
    }
    const cost = 180 * curLv;
    if (myFarm.gold < cost) {
      setToastMsg(`Cần ${cost}💰 để nâng cấp Văn Phòng Quản Lý!`);
      return;
    }
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      officeLv: curLv + 1,
      reputation: (prev.reputation || 0) + 15,
      txHistory: appendTx(prev, `🏛️ Nâng Văn Phòng Quản Lý lên Lv.${curLv + 1}`, { gold: -cost, rep: 15 }),
    }));
    setToastMsg(`🏛️ Đã nâng Văn Phòng Quản Lý lên Lv.${curLv + 1} (+1 Nông dân tối đa)!`);
  };

  const handleExpandMap = async () => {
    const curTier = Math.max(0, Math.min(3, Math.floor(Number(myFarm.landTier || 0))));
    const nextTier = LAND_EXPANSION_TIERS[curTier + 1];
    if (!nextTier) {
      setToastMsg('🗺️ Bản đồ đã mở rộng tới kích thước Đế Chế tối đa (26×26)!');
      return;
    }
    if ((myFarm.level || 0) < nextTier.minLevel) {
      setToastMsg(`Cần đạt Level ${nextTier.minLevel} để mở rộng ${nextTier.name}!`);
      return;
    }
    if (myFarm.gold < nextTier.costGold) {
      setToastMsg(`Cần ${nextTier.costGold}💰 để mở rộng ${nextTier.name}!`);
      return;
    }
    if ((myFarm.diamonds ?? 0) < nextTier.costDiamonds) {
      setToastMsg(`Cần ${nextTier.costDiamonds}💎 Kim Cương để mở rộng ${nextTier.name}!`);
      return;
    }
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold - nextTier.costGold,
      diamonds: Math.max(0, (prev.diamonds ?? 0) - nextTier.costDiamonds),
      landTier: nextTier.tier,
      exp: prev.exp + 120,
      reputation: (prev.reputation || 0) + 25,
      txHistory: appendTx(prev, `🗺️ Mở rộng bản đồ: ${nextTier.name}`, {
        gold: -nextTier.costGold,
        gems: -nextTier.costDiamonds,
        rep: 25,
      }),
    }));
    confetti({ particleCount: 70, spread: 85 });
    canvasRef.current?.spawnEmote('🗺️✨');
    setToastMsg(`🎉 Mở rộng thành công ${nextTier.name}! (${nextTier.gridSize}×${nextTier.gridSize} & tăng giới hạn xây nhiều nhà!)`);
  };

  const handleBuyPlot = async () => {
    const curOwned = getUnlockedPlotCount(
      myFarm.buildings?.house,
      myFarm.level,
      myFarm.landTier || 0,
      myFarm.extraPlotsBought || 0
    );
    const maxAllowed = getMaxPlotsByLand(myFarm.landTier || 0, myFarm.buildings?.house, myFarm.level);
    if (curOwned >= maxAllowed) {
      setToastMsg(`Đã mua đủ ${maxAllowed} ô đất của vùng hiện tại! Hãy Mở rộng Bản đồ để mua thêm.`);
      return;
    }
    const infMult = getInflationMultiplier(myFarm, nowMs);
    const cost = getScaledCost(getNextPlotCost(curOwned), infMult);
    if (myFarm.gold < cost) {
      setToastMsg(`Cần ${cost}💰 để mua Ô Đất ${curOwned + 1}!`);
      return;
    }
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      extraPlotsBought: (prev.extraPlotsBought || 0) + 1,
      exp: prev.exp + 20,
      txHistory: appendTx(prev, `🟫 Mua thêm Ô Đất ${curOwned + 1}`, { gold: -cost }),
    }));
    setActivePanel(null);
    setContextTarget(null);
    setToolMode({ kind: 'move_plot', plotIndex: curOwned });
    canvasRef.current?.spawnEmote('🟫✨');
    setToastMsg(`🟫 Đã mua Ô Đất ${curOwned + 1}! Chạm bãi cỏ trống để đặt.`);
  };

  const handleSelectBusinessModel = async (modelId: BusinessModelId) => {
    if (myFarm.businessModel === modelId) return;
    const cfg = BUSINESS_MODELS[modelId];
    if (!cfg) return;
    if (myFarm.gold < cfg.switchCost) {
      setToastMsg(`Cần ${cfg.switchCost}💰 chi phí chuyển đổi sang ${cfg.name}!`);
      return;
    }
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold - cfg.switchCost,
      businessModel: modelId,
      txHistory: appendTx(prev, `📊 Chuyển sang ${cfg.name}`, { gold: -cfg.switchCost }),
    }));
    setToastMsg(`📊 Đã chọn ${cfg.name}!`);
  };

  const handleUpdateBusinessPlan = async (plan: BusinessPlan, mode: AutomationMode) => {
    await updateMyFarm((prev) => ({
      ...prev,
      automationMode: mode,
      businessPlan: plan,
      managerReport: `📋 Đã cập nhật kế hoạch (${AUTOMATION_MODES[mode]?.name}).`,
    }));
    setToastMsg(`✅ Đã lưu Kế Hoạch & Chế Độ (${AUTOMATION_MODES[mode]?.name})!`);
  };

  const handleSellToBuyer = async (buyerId: string, goodId: string, qty: number) => {
    const have = myFarm.inventory?.[goodId] || 0;
    const sellQty = Math.min(have, Math.max(1, qty));
    if (sellQty <= 0) return;
    const buyer = NPC_BUYERS[buyerId as keyof typeof NPC_BUYERS] || NPC_BUYERS.mai;
    const trust = myFarm.buyerTrust?.[buyer.id] || 0;
    const prevQ = myFarm.qualityStock?.[goodId] || {};
    const prevPrem = prevQ.premium || 0;
    const prevFine = prevQ.fine || 0;
    const premUsed = Math.min(sellQty, prevPrem);
    const fineUsed = Math.min(sellQty - premUsed, prevFine);
    const normUsed = Math.max(0, sellQty - premUsed - fineUsed);

    const totalGold =
      premUsed * calculateNpcBuyerPrice(goodId, buyer.id, 'premium', trust) +
      fineUsed * calculateNpcBuyerPrice(goodId, buyer.id, 'fine', trust) +
      normUsed * calculateNpcBuyerPrice(goodId, buyer.id, 'normal', trust);

    const info = getFarmGoodInfo(goodId);
    const gainTrust = sellQty * 2;
    const today = getTodayStr();
    await updateMyFarm((prev) => {
      const nextQStock = { ...(prev.qualityStock || {}) };
      if (premUsed > 0 || fineUsed > 0) {
        nextQStock[goodId] = {
          premium: Math.max(0, prevPrem - premUsed),
          fine: Math.max(0, prevFine - fineUsed),
        };
      }
      const dStats =
        prev.dailyQuestStats?.date === today
          ? prev.dailyQuestStats
          : { date: today, harvestCount: 0, slaughterCount: 0, sellCount: 0, feedCount: 0 };
      return {
        ...prev,
        gold: prev.gold + totalGold,
        reputation: (prev.reputation || 0) + sellQty,
        inventory: { ...(prev.inventory || {}), [goodId]: Math.max(0, have - sellQty) },
        qualityStock: nextQStock,
        buyerTrust: { ...(prev.buyerTrust || {}), [buyer.id]: trust + gainTrust },
        exp: prev.exp + 12 * sellQty,
        questStats: { ...prev.questStats, sellCount: (prev.questStats?.sellCount || 0) + 1 },
        dailyQuestStats: { ...dStats, sellCount: dStats.sellCount + 1 },
        txHistory: appendTx(prev, `${buyer.avatar} Giao ${sellQty} ${info.name} cho ${buyer.name}`, {
          gold: totalGold,
          rep: sellQty,
        }),
      };
    });
    canvasRef.current?.spawnEmote(`+${totalGold}💰`);
    setToastMsg(`${buyer.avatar} Đã bán ${sellQty} ${info.name} cho ${buyer.name} (+${totalGold}💰 • +${gainTrust} Uy tín)!`);
  };

  const handleAcceptSupplyContract = async (uid: string) => {
    const list = worldRef.current.supplyContracts || [];
    const sc = list.find((x) => x.uid === uid);
    if (!sc || sc.status !== 'open') return;
    const nextList: SupplyContract[] = list.map((x) =>
      x.uid === uid ? { ...x, status: 'accepted', acceptedBy: myRole } : x
    );
    await patchWorld({}, { supplyContracts: nextList });
    setToastMsg(`📜 Đã ký hợp đồng cung cấp cho ${sc.buyerName}!`);
  };

  const handleDeliverSupplyContract = async (uid: string) => {
    const list = worldRef.current.supplyContracts || [];
    const sc = list.find((x) => x.uid === uid);
    if (!sc || sc.status === 'completed' || sc.status === 'cancelled' || sc.status === 'expired') return;
    const now = getNow();
    if (now > sc.expiresAt) {
      const expiredList: SupplyContract[] = list.map((x) => (x.uid === uid ? { ...x, status: 'expired' } : x));
      await patchWorld({}, { supplyContracts: expiredList });
      setToastMsg('⌛ Hợp đồng đã quá hạn giao hàng!');
      return;
    }
    const have = myFarm.inventory?.[sc.goodId] || 0;
    const remainingNeed = Math.max(0, sc.qty - sc.deliveredQty);
    const giveQty = Math.min(have, remainingNeed);
    if (giveQty <= 0) {
      setToastMsg(`Trong kho chưa có ${getFarmGoodInfo(sc.goodId).name} để đóng góp vào hợp đồng!`);
      return;
    }
    const nextDelivered = sc.deliveredQty + giveQty;
    const isCompleted = nextDelivered >= sc.qty;
    const payGold = giveQty * sc.priceEach + (isCompleted ? sc.bonusGold : 0);
    const repGain = giveQty + (isCompleted ? 15 : 0);
    let nextList: SupplyContract[] = list.map((x) =>
      x.uid === uid
        ? {
            ...x,
            deliveredQty: nextDelivered,
            status: isCompleted ? 'completed' : 'in_progress',
            acceptedBy: myRole,
          }
        : x
    );
    if (nextList.every((x) => x.status === 'completed' || x.status === 'expired' || x.status === 'cancelled')) {
      nextList = generateSupplyContracts(`${getTodayStr()}_${now}`, now) as SupplyContract[];
    }

    const curTrust = myFarm.buyerTrust?.[sc.buyerId] || 0;
    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: myFarm.gold + payGold,
          reputation: (myFarm.reputation || 0) + repGain,
          exp: myFarm.exp + giveQty * 14 + (isCompleted ? 50 : 0),
          inventory: { ...(myFarm.inventory || {}), [sc.goodId]: Math.max(0, have - giveQty) },
          buyerTrust: { ...(myFarm.buyerTrust || {}), [sc.buyerId]: curTrust + giveQty * 3 + (isCompleted ? 10 : 0) },
          txHistory: appendTx(
            myFarm,
            `${isCompleted ? '✅ Hoàn tất' : '📦 Góp'} HĐ ${sc.buyerName} (${giveQty} ${getFarmGoodInfo(sc.goodId).name})`,
            { gold: payGold, rep: repGain }
          ),
        },
      },
      { supplyContracts: nextList }
    );
    if (isCompleted) confetti({ particleCount: 55, spread: 75 });
    setToastMsg(
      isCompleted
        ? `🎉 Hoàn tất hợp đồng ${sc.buyerName}! +${payGold}💰 (gồm +${sc.bonusGold}💰 thưởng đúng hạn)!`
        : `📦 Đã khóa & giao ${giveQty}/${remainingNeed} vào hợp đồng (${nextDelivered}/${sc.qty}) +${payGold}💰!`
    );
  };

  const handleCancelSupplyContract = async (uid: string) => {
    const list = worldRef.current.supplyContracts || [];
    const nextList: SupplyContract[] = list.map((x) =>
      x.uid === uid ? { ...x, status: 'cancelled' } : x
    );
    await patchWorld({}, { supplyContracts: nextList });
    setToastMsg('Đã hủy hợp đồng cung cấp.');
  };

  // ========= ĐƠN HÀNG YÊU CẦU LỢI NHUẬN CAO & HÒM THƯ THÔNG BÁO =========
  const handleAcceptSpecialOrder = async (uid: string) => {
    const ord = (myFarm.specialOrders || []).find((o) => o.uid === uid);
    if (!ord || ord.status !== 'pending') return;
    const now = getNow();
    await updateMyFarm((prev) => ({
      ...prev,
      specialOrders: (prev.specialOrders || []).map((o) =>
        o.uid === uid
          ? { ...o, status: 'accepted', acceptedAt: now, deadlineAt: now + (o.durationSec || 3600) * 1000 }
          : o
      ),
      mailbox: [
        {
          uid: makeUid('mail_acc'),
          kind: 'system' as const,
          title: `📜 Đã Ký Đơn Hàng: ${ord.title}`,
          body: `Nhận giao cho ${ord.clientName} trong ${Math.round((ord.durationSec || 3600) / 60)} phút. Thưởng +${ord.rewardGold}💰 +${ord.rewardDiamonds}💎 (Trễ hạn phạt -${ord.penaltyGold}💰 -${ord.penaltyDiamonds}💎).`,
          timestamp: now,
          read: true,
        },
        ...(prev.mailbox || []),
      ].slice(0, 30),
    }));
    setToastMsg(`📜 Đã nhận đơn ${ord.clientName}! Hãy giao đúng hạn để nhận +${ord.rewardGold}💰 +${ord.rewardDiamonds}💎!`);
  };

  const handleDeclineSpecialOrder = async (uid: string) => {
    const ord = (myFarm.specialOrders || []).find((o) => o.uid === uid);
    if (!ord || ord.status !== 'pending') return;
    await updateMyFarm((prev) => ({
      ...prev,
      specialOrders: (prev.specialOrders || []).map((o) =>
        o.uid === uid ? { ...o, status: 'declined' } : o
      ),
    }));
    setToastMsg(`❌ Đã từ chối đơn hàng của ${ord.clientName} (không mất phí phạt).`);
  };

  const handleCompleteSpecialOrder = async (uid: string) => {
    const ord = (myFarm.specialOrders || []).find((o) => o.uid === uid);
    if (!ord || ord.status !== 'accepted') return;
    const now = getNow();
    if (ord.deadlineAt && now > ord.deadlineAt) {
      setToastMsg('⌛ Đơn hàng này đã quá hạn, hệ thống đang xử lý tất toán!');
      return;
    }
    for (const [gid, need] of Object.entries(ord.reqs || {})) {
      if ((myFarm.inventory?.[gid] || 0) < Number(need || 0)) {
        setToastMsg(`Thiếu ${need} ${getFarmGoodInfo(gid).name} để hoàn thành đơn!`);
        return;
      }
    }
    await updateMyFarm((prev) => {
      const inv = { ...(prev.inventory || {}) };
      Object.entries(ord.reqs || {}).forEach(([gid, need]) => {
        inv[gid] = Math.max(0, (inv[gid] || 0) - Number(need || 0));
      });
      return {
        ...prev,
        gold: prev.gold + ord.rewardGold,
        diamonds: (prev.diamonds ?? 0) + ord.rewardDiamonds,
        reputation: (prev.reputation || 0) + ord.rewardRep,
        exp: prev.exp + 55,
        inventory: inv,
        specialOrders: (prev.specialOrders || []).map((o) =>
          o.uid === uid ? { ...o, status: 'completed' } : o
        ),
        mailbox: [
          {
            uid: makeUid('mail_ok'),
            kind: 'order_done' as const,
            title: `🎉 Giao Thành Công Đơn: ${ord.title}`,
            body: `${ord.clientName} rất hài lòng! Đã nhận siêu lợi nhuận +${ord.rewardGold}💰, +${ord.rewardDiamonds}💎 và +${ord.rewardRep}⭐.`,
            timestamp: now,
            read: false,
          },
          ...(prev.mailbox || []),
        ].slice(0, 30),
        txHistory: appendTx(prev, `📦 Hoàn thành Đơn VIP: ${ord.clientName}`, {
          gold: ord.rewardGold,
          gems: ord.rewardDiamonds,
          rep: ord.rewardRep,
        }),
      };
    });
    confetti({ particleCount: 70, spread: 80 });
    canvasRef.current?.spawnEmote('💎💰');
    setToastMsg(`🎉 Giao đơn thành công! +${ord.rewardGold}💰 & +${ord.rewardDiamonds}💎!`);
  };

  const handleRefreshDailyOrders = async () => {
    const now = getNow();
    const today = getTodayStr();
    const fresh = generateDailySpecialOrders(myFarm.level || 0, `${today}_${now}`, now) as SpecialOrder[];
    await updateMyFarm((prev) => ({
      ...prev,
      ordersDate: today,
      specialOrders: [
        ...(prev.specialOrders || []).filter((o) => o.status === 'accepted'),
        ...fresh.slice(0, 4),
      ],
      mailbox: [
        {
          uid: makeUid('mail_ref'),
          kind: 'order_new' as const,
          title: '📬 Lô Đơn Đặt Hàng Mới Vừa Đổ Về!',
          body: '4 đơn hàng lợi nhuận cao vừa gửi tới Hòm Thư & Bảng Đơn Hàng của bạn.',
          timestamp: now,
          read: false,
        },
        ...(prev.mailbox || []),
      ].slice(0, 30),
    }));
    setToastMsg('📬 Đã nhận thêm lô Đơn Hàng Yêu Cầu mới!');
  };

  const handleMarkMailsRead = async () => {
    await updateMyFarm((prev) => ({
      ...prev,
      mailbox: (prev.mailbox || []).map((m) => ({ ...m, read: true })),
    }));
  };

  const handleListCoupleMarket = async (goodId: string, qty: number, priceEach: number) => {
    const have = myFarm.inventory?.[goodId] || 0;
    const q = Math.max(1, Math.min(have, qty || 1));
    if (!goodId || have < q) {
      setToastMsg('Không đủ hàng trong Kho!');
      return;
    }
    const info = getFarmGoodInfo(goodId);
    const nextMy = {
      ...myFarm,
      inventory: { ...(myFarm.inventory || {}), [goodId]: have - q },
      txHistory: appendTx(myFarm, `📤 Đăng bán ${q} ${info.name} lên Chợ`),
    };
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
    setToastMsg(`📤 Đã bày ${q} ${info.icon} lên Chợ (phí giao dịch ${Math.round(MARKET_FEE_RATE * 100)}%)!`);
  };

  const handleBuyCoupleMarket = async (listing: MarketListing) => {
    const grossCost = listing.qty * listing.priceEach;
    const nextListings = (worldRef.current.marketListings || []).filter((l) => l.uid !== listing.uid);
    const info = getFarmGoodInfo(listing.goodId);

    if (listing.sellerRole === myRole) {
      if (usedStorage + listing.qty > maxStorage) {
        setToastMsg(`📦 Kho đầy (${usedStorage}/${maxStorage}), chưa thu hồi được!`);
        return;
      }
      const nextMy = {
        ...myFarm,
        inventory: { ...(myFarm.inventory || {}), [listing.goodId]: (myFarm.inventory?.[listing.goodId] || 0) + listing.qty },
        txHistory: appendTx(myFarm, `↩️ Thu hồi ${listing.qty} ${info.name}`),
      };
      await patchWorld({ [myRole]: nextMy }, { marketListings: nextListings });
      return;
    }

    if (myFarm.gold < grossCost) {
      setToastMsg(`Thiếu ${grossCost}💰!`);
      return;
    }
    if (usedStorage + listing.qty > maxStorage) {
      setToastMsg(`📦 Kho của bạn đầy (${usedStorage}/${maxStorage}), hãy bán bớt hàng trước!`);
      return;
    }

    // Áp dụng Phí Giao Dịch (Thương nhân miễn 0%, bình thường 5%) theo GDD Phần IX.4 & Phần 7
    const seller = worldRef.current.farms[listing.sellerRole];
    const fee =
      seller.specialty === 'merchant' ? 0 : Math.max(1, Math.round(grossCost * MARKET_FEE_RATE));
    const sellerNetGold = Math.max(1, grossCost - fee);
    const today = getTodayStr();
    const sDaily =
      seller.dailyQuestStats?.date === today
        ? seller.dailyQuestStats
        : { date: today, harvestCount: 0, slaughterCount: 0, sellCount: 0, feedCount: 0 };

    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: myFarm.gold - grossCost,
          reputation: (myFarm.reputation || 0) + 4,
          inventory: { ...(myFarm.inventory || {}), [listing.goodId]: (myFarm.inventory?.[listing.goodId] || 0) + listing.qty },
          txHistory: appendTx(myFarm, `🤝 Mua ${listing.qty} ${info.name} từ ${partnerName}`, { gold: -grossCost, rep: 4 }),
        },
        [listing.sellerRole]: {
          ...seller,
          gold: seller.gold + sellerNetGold,
          reputation: (seller.reputation || 0) + 6,
          questStats: { ...seller.questStats, sellCount: (seller.questStats?.sellCount || 0) + 1 },
          dailyQuestStats: { ...sDaily, sellCount: sDaily.sellCount + 1 },
          txHistory: appendTx(seller, `💰 ${myName} mua ${listing.qty} ${info.name} (-${fee}💰 phí 5%)`, {
            gold: sellerNetGold,
            rep: 6,
          }),
        },
      },
      { marketListings: nextListings }
    );
    setToastMsg(`🤝 Đã mua từ ${partnerName} (-${grossCost}💰 • Phí sàn ${fee}💰 • +4⭐)!`);
  };

  // ========= NHIỆM VỤ CHÍNH & HẰNG NGÀY =========
  const handleClaimQuest = async (questId: string, isDaily = false) => {
    const q = (isDaily ? DAILY_FARM_QUESTS : MAIN_STORY_QUESTS).find((x) => x.id === questId);
    if (!q) return;
    if (isDaily) {
      if (myFarm.claimedDailyQuests?.[q.id]) return;
      const cur = Number((myFarm.dailyQuestStats as Record<string, unknown> | undefined)?.[q.metric] || 0);
      if (cur < q.target) return;
    } else {
      if (myFarm.claimedQuests?.[q.id]) return;
      const cur = myFarm.questStats?.[q.metric as keyof typeof myFarm.questStats] || 0;
      if (cur < q.target) return;
    }

    await updateMyFarm((prev) => {
      const items = { ...(prev.items || {}) };
      let guardActive = prev.guardActive;
      if (q.rewardItem) {
        if (q.rewardItem.id === 'guard_dog') guardActive = true;
        else items[q.rewardItem.id] = (items[q.rewardItem.id] || 0) + q.rewardItem.qty;
      }
      items.firework_paper = (items.firework_paper || 0) + 1;
      items.firework_powder = (items.firework_powder || 0) + 1;
      return {
        ...prev,
        gold: prev.gold + q.rewardGold,
        exp: prev.exp + (q.rewardExp || 50),
        diamonds: (prev.diamonds ?? 0) + (q.rewardDiamonds || 0),
        reputation: (prev.reputation || 0) + (q.rewardRep || 0),
        guardActive,
        items,
        claimedQuests: isDaily ? prev.claimedQuests : { ...(prev.claimedQuests || {}), [q.id]: 1 },
        claimedDailyQuests: isDaily ? { ...(prev.claimedDailyQuests || {}), [q.id]: true } : prev.claimedDailyQuests,
        txHistory: appendTx(prev, `📜 Hoàn thành: ${q.title}`, {
          gold: q.rewardGold,
          gems: q.rewardDiamonds,
          rep: q.rewardRep,
        }),
      };
    });
    confetti({ particleCount: 55, spread: 75 });
    setToastMsg(`🎁 Nhận thưởng: ${q.rewardLabel}!`);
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
      reputation: (prev.reputation || 0) + (ach.rewardRep || 0),
      claimedQuests: { ...(prev.claimedQuests || {}), [achId]: 1 },
      txHistory: appendTx(prev, `🏆 Thành tựu: ${ach.title}`, {
        gold: ach.rewardGold,
        gems: ach.rewardDiamonds,
        rep: ach.rewardRep,
      }),
    }));
    confetti({ particleCount: 60, spread: 80 });
    setToastMsg(`🏆 Nhận +${ach.rewardDiamonds}💎 +${ach.rewardGold}💰 +${ach.rewardRep}⭐!`);
  };

  // ========= ĐỘT NHẬP & PHÒNG THỦ CÓ KIỂM SOÁT (GDD PHẦN XI) =========
  const handleActivateInvisibility = async () => {
    if ((myFarm.level || 0) < MIN_PVP_LEVEL) {
      setToastMsg(`🛡️ Tân thủ dưới Level ${MIN_PVP_LEVEL} chưa mở PvP Đột Nhập! Hãy lên Lv.${MIN_PVP_LEVEL} trước nhé.`);
      return;
    }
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
    canvasRef.current?.spawnEmote('🫥');
    setToastMsg(`🫥 Đã tàng hình 60s! Qua cầu sang nhà ${partnerName} để chôm!`);
  };

  const handleStealFromPartner = async (targetType: 'plot' | 'animal' | 'slaughterhouse', idx: number) => {
    const targetFarm = worldRef.current.farms[partnerRole];
    const now = getNow();
    const today = getTodayStr();

    // Luật bảo hộ tân thủ & giới hạn PvP (GDD Phần XI.2 & XI.5)
    if ((myFarm.level || 0) < MIN_PVP_LEVEL) {
      setToastMsg(`🛡️ Bạn cần đạt tối thiểu Level ${MIN_PVP_LEVEL} mới được phép đột nhập!`);
      return;
    }
    if ((targetFarm.level || 0) < MIN_PVP_LEVEL) {
      setToastMsg(`🛡️ Nhà ${partnerName} đang ở Cấp ${targetFarm.level || 0} (Bùa Bảo Hộ Tân Thủ), chưa thể bị trộm!`);
      return;
    }
    if ((targetFarm.protectedUntil || 0) > now) {
      const rem = Math.ceil(((targetFarm.protectedUntil || 0) - now) / 1000);
      setToastMsg(`🛡️ Nhà ${partnerName} đang có Khiên Bảo Vệ sau đột nhập (${rem}s nữa mới đột nhập lại được)!`);
      return;
    }
    const raidsToday = myFarm.dailyRaidDate === today ? (myFarm.dailyRaidCount || 0) : 0;
    if (raidsToday >= DAILY_MAX_RAIDS) {
      setToastMsg(`⚖️ Bạn đã hết lượt đột nhập hôm nay (${DAILY_MAX_RAIDS}/${DAILY_MAX_RAIDS} lần)!`);
      return;
    }

    const hasCloak = (myFarm.invisUntil || 0) > now;
    const hasMeatDecoy = (myFarm.items?.meat_decoy || 0) > 0;
    let usedMeatDecoy = false;

    if (!hasCloak && targetFarm.guardActive) {
      if (hasMeatDecoy) {
        usedMeatDecoy = true;
      } else {
        const pen = Math.min(myFarm.gold, 35);
        await patchWorld(
          {
            [myRole]: { ...myFarm, gold: myFarm.gold - pen, dailyRaidCount: raidsToday + 1, dailyRaidDate: today },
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
    }

    if (!hasCloak && (targetFarm.items?.mud_trap || 0) > 0) {
      const pen = Math.min(myFarm.gold, 25);
      await patchWorld(
        {
          [myRole]: { ...myFarm, gold: myFarm.gold - pen, dailyRaidCount: raidsToday + 1, dailyRaidDate: today },
          [partnerRole]: {
            ...targetFarm,
            gold: targetFarm.gold + pen,
            items: { ...(targetFarm.items || {}), mud_trap: Math.max(0, (targetFarm.items?.mud_trap || 0) - 1) },
            repelledCount: (targetFarm.repelledCount || 0) + 1,
          },
        },
        {
          raidLogs: [
            { uid: makeUid('rd'), actorRole: myRole, targetRole: partnerRole, message: `🔔 ${myName} giẫm Bẫy bùn + Chuông báo nhà ${partnerName} (-${pen}💰)!`, timestamp: now },
            ...(worldRef.current.raidLogs || []),
          ].slice(0, 20),
        }
      );
      setContextTarget(null);
      setToastMsg(`🔔 Dính Bẫy bùn & Chuông báo động! Phạt ${pen}💰!`);
      return;
    }

    const targetHouseLv = Number(targetFarm.buildings?.house || 1);
    const wallDef = getHouseDefenseBonus(targetHouseLv);
    if (!hasCloak && wallDef.chance > 0 && rollChance(wallDef.chance)) {
      const wallFine = Math.min(myFarm.gold, 25 + targetHouseLv * 5);
      await patchWorld(
        {
          [myRole]: { ...myFarm, gold: myFarm.gold - wallFine, dailyRaidCount: raidsToday + 1, dailyRaidDate: today },
          [partnerRole]: { ...targetFarm, gold: targetFarm.gold + wallFine, repelledCount: (targetFarm.repelledCount || 0) + 1 },
        },
        {
          raidLogs: [
            {
              uid: makeUid('rd'),
              actorRole: myRole,
              targetRole: partnerRole,
              message: `${wallDef.label} nhà ${partnerName} chặn đứng ${myName} (+${wallFine}💰)!`,
              timestamp: now,
            },
            ...(worldRef.current.raidLogs || []),
          ].slice(0, 20),
        }
      );
      setContextTarget(null);
      setToastMsg(`🛡️ Tường thành Nhà Lv.${targetHouseLv} chặn bước đột nhập! Phạt ${wallFine}💰!`);
      return;
    }

    if (usedStorage + 1 > maxStorage) {
      setToastMsg(`📦 Kho của bạn đã đầy (${usedStorage}/${maxStorage})!`);
      return;
    }

    let stolenId: string | null = null;
    const nextTarget: FarmState = {
      ...targetFarm,
      protectedUntil: now + RAID_PROTECTION_MS, // Kích hoạt khiên bảo vệ 90s cho nạn nhân!
    };
    if (targetType === 'plot') {
      const p = targetFarm.plots?.[idx];
      if (!p?.cropId || !getPlotProgress(p, now).ready) return;
      stolenId = p.cropId;
      const plots = [...targetFarm.plots];
      plots[idx] = { ...plots[idx], id: idx, cropId: null, plantedAt: 0, durationMs: 0 };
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
        animals[idx] = { ...a, lastByproductAt: now, fed: false };
        nextTarget.animals = animals;
      } else {
        stolenId = cfg.slaughterProductId;
        const animals = [...targetFarm.animals];
        animals[idx] = { id: idx, animalId: null, raisedAt: 0, durationMs: 0, lastByproductAt: 0, fed: true };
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
          gold: myFarm.gold + 25,
          exp: myFarm.exp + 45,
          dailyRaidCount: raidsToday + 1,
          dailyRaidDate: today,
          items: usedMeatDecoy
            ? { ...(myFarm.items || {}), meat_decoy: Math.max(0, (myFarm.items?.meat_decoy || 0) - 1) }
            : myFarm.items,
          inventory: { ...(myFarm.inventory || {}), [stolenId]: (myFarm.inventory?.[stolenId] || 0) + 1 },
          questStats: { ...myFarm.questStats, raidCount: (myFarm.questStats?.raidCount || 0) + 1 },
          txHistory: appendTx(myFarm, `🥷 Chôm 1 ${info.name} từ ${partnerName}`, { gold: 25 }),
        },
        [partnerRole]: nextTarget,
      },
      {
        raidLogs: [
          {
            uid: makeUid('rd'),
            actorRole: myRole,
            targetRole: partnerRole,
            message: `${hasCloak ? '🫥' : usedMeatDecoy ? '🍖' : '🥷'} ${myName} vừa chôm 1 ${info.icon} ${info.name} của ${partnerName} (Bật bảo vệ 90s)!`,
            timestamp: now,
          },
          ...(worldRef.current.raidLogs || []),
        ].slice(0, 20),
      }
    );
    setContextTarget(null);
    confetti({ particleCount: 55, spread: 70 });
    canvasRef.current?.spawnEmote('🥷');
    setToastMsg(`🥷 Chôm thành công 1 ${info.icon} ${info.name} (+25💰)!`);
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

  const handleResetToLevel0 = async () => {
    const fresh = createDefaultFarm(myRole) as FarmState;
    setWorld((prev) => ({
      ...prev,
      farms: { ...prev.farms, [myRole]: fresh },
      lastUpdated: getNow(),
    }));
    await syncPushGameSubnode(FARM_GAME_ID, `farms/${myRole}`, fresh);
    setActivePanel(null);
    setContextTarget(null);
    setToastMsg('🆕 Đã khởi tạo lại Nông Trại từ Level 0 (150💰, 5💎, 0⭐)!');
  };

  // ========= XÂY DỰNG / DỠ CÔNG TRÌNH & ĐÁM CƯỚI & TẾT PHÁO HOA =========
  const handleRemoveStructure = async (uid: string) => {
    const target = (myFarm.placedStructures || []).find((s) => s.uid === uid);
    if (!target) return;
    const cfg = FARM_STRUCTURES[target.structureId as keyof typeof FARM_STRUCTURES];
    const refund = Math.round((cfg?.costGold || 30) * 0.5);
    await updateMyFarm((prev) => ({
      ...prev,
      gold: prev.gold + refund,
      placedStructures: (prev.placedStructures || []).filter((s) => s.uid !== uid),
      txHistory: appendTx(prev, `🗑️ Dỡ ${cfg?.name || target.structureId} (+${refund}💰)`, { gold: refund }),
    }));
    setContextTarget(null);
    setToastMsg(`🗑️ Đã dỡ ${cfg?.name || 'công trình'} (+${refund}💰)!`);
  };

  const handleContributeWedding = async (gems: number) => {
    if (gems <= 0) return;
    const w = worldRef.current.wedding || {
      fundDiamonds: 0,
      goalDiamonds: WEDDING_GOAL_DIAMONDS,
      boyContributed: 0,
      girlContributed: 0,
      married: false,
      marriedAt: 0,
    };
    if (w.married) {
      setToastMsg('💍 Hai bạn đã Thành Thân rồi!');
      return;
    }
    const goal = w.goalDiamonds || WEDDING_GOAL_DIAMONDS;
    const curFund = w.fundDiamonds || 0;
    const remain = Math.max(0, goal - curFund);
    if (remain <= 0) {
      setToastMsg('💍 Quỹ Nhẫn Cưới đã đủ! Hãy bấm Tổ Chức Đám Cưới ngay!');
      return;
    }
    const add = Math.min(gems, remain);
    if ((myFarm.diamonds ?? 0) < add) {
      setToastMsg(`Bạn không đủ ${add}💎 để góp Quỹ Nhẫn Cưới!`);
      return;
    }
    const nextFund = curFund + add;
    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          diamonds: Math.max(0, (myFarm.diamonds ?? 0) - add),
          reputation: (myFarm.reputation || 0) + add * 6,
          txHistory: appendTx(myFarm, `💍 Góp ${add}💎 vào Quỹ Nhẫn Cưới`, { gems: -add, rep: add * 6 }),
        },
      },
      {
        wedding: {
          ...w,
          fundDiamonds: nextFund,
          goalDiamonds: goal,
          boyContributed: (w.boyContributed || 0) + (myRole === 'boy' ? add : 0),
          girlContributed: (w.girlContributed || 0) + (myRole === 'girl' ? add : 0),
        },
      }
    );
    canvasRef.current?.spawnEmote('💍');
    setToastMsg(`💍 Đã góp ${add}💎 (${nextFund}/${goal}💎)! +${add * 6}⭐ Danh tiếng`);
  };

  const handleHoldWedding = async () => {
    const w = worldRef.current.wedding || {
      fundDiamonds: 0,
      goalDiamonds: WEDDING_GOAL_DIAMONDS,
      boyContributed: 0,
      girlContributed: 0,
      married: false,
      marriedAt: 0,
    };
    const goal = w.goalDiamonds || WEDDING_GOAL_DIAMONDS;
    if (w.married) return;
    if ((w.fundDiamonds || 0) < goal) {
      setToastMsg(`Cần đủ ${goal}💎 trong Quỹ Nhẫn Cưới để Thành Thân!`);
      return;
    }
    const partnerFarm = worldRef.current.farms[partnerRole];
    const myGate = (myFarm.placedStructures || []).find((s) => s.structureId === 'love_gate');
    const partnerGate = (partnerFarm.placedStructures || []).find((s) => s.structureId === 'love_gate');
    const altarGx = myGate?.gx ?? 10;
    const altarGy = myGate?.gy ?? 5;

    const nextMyStructures = myGate
      ? myFarm.placedStructures || []
      : [...(myFarm.placedStructures || []), { uid: makeUid('st_gate'), structureId: 'love_gate', gx: 10, gy: 5 }];
    const nextPartnerStructures = partnerGate
      ? partnerFarm.placedStructures || []
      : [...(partnerFarm.placedStructures || []), { uid: makeUid('st_gate'), structureId: 'love_gate', gx: 10, gy: 5 }];

    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: myFarm.gold + 500,
          reputation: (myFarm.reputation || 0) + 100,
          placedStructures: nextMyStructures,
          txHistory: appendTx(myFarm, `💒 Thành Thân cùng ${partnerName}!`, { gold: 500, rep: 100 }),
        },
        [partnerRole]: {
          ...partnerFarm,
          gold: partnerFarm.gold + 500,
          reputation: (partnerFarm.reputation || 0) + 100,
          placedStructures: nextPartnerStructures,
          txHistory: appendTx(partnerFarm, `💒 Thành Thân cùng ${myName}!`, { gold: 500, rep: 100 }),
        },
      },
      {
        wedding: {
          ...w,
          married: true,
          marriedAt: getNow(),
        },
      }
    );
    setActivePanel(null);
    setContextTarget(null);
    setIsVisiting(false);
    setTetMode(true);
    confetti({ particleCount: 110, spread: 105, origin: { y: 0.5 } });
    playTetFireworkSound();
    canvasRef.current?.startWeddingCeremony(altarGx, altarGy);
    setToastMsg(`💒 Chúc Mừng Thành Thân! ${myName} & ${partnerName} đang lên Lễ Đường (+500💰 & +100⭐)!`);
  };

  const handleReplayWedding = () => {
    setActivePanel(null);
    setContextTarget(null);
    setIsVisiting(false);
    confetti({ particleCount: 75, spread: 90, origin: { y: 0.5 } });
    playTetFireworkSound();
    canvasRef.current?.startWeddingCeremony();
    setToastMsg(`💒 ${myName} & ${partnerName} đang tiến bước trên Thảm Đỏ Lễ Đường!`);
  };

  const handleSaveWeddingSettings = async (theme: WeddingThemeId, vowText: string) => {
    const cleanVow = vowText.trim().slice(0, 60);
    const w = worldRef.current.wedding || {
      fundDiamonds: 0,
      goalDiamonds: WEDDING_GOAL_DIAMONDS,
      boyContributed: 0,
      girlContributed: 0,
      married: false,
      marriedAt: 0,
    };
    await syncPatchGameState(FARM_GAME_ID, {
      wedding: {
        ...w,
        theme,
        boyVow: myRole === 'boy' ? cleanVow || 'Nguyện cùng em xây nông trại trọn đời!' : w.boyVow || 'Nguyện cùng em xây nông trại trọn đời!',
        girlVow: myRole === 'girl' ? cleanVow || 'Nguyện bên anh sớm hôm hạnh phúc!' : w.girlVow || 'Nguyện bên anh sớm hôm hạnh phúc!',
      },
    });
    setToastMsg('💌 Đã lưu Lời Hứa & Chủ Đề Lễ Đường đôi ta!');
  };

  const handleUpgradeWeddingRing = async () => {
    const w = worldRef.current.wedding;
    if (!w?.married) return;
    const curLv = Math.max(1, Number(w.ringLevel || 1));
    if (curLv >= WEDDING_RING_TIERS.length) {
      setToastMsg('💎 Nhẫn Cưới Đôi Ta đã đạt cấp tối đa Kim Cương Trăm Năm!');
      return;
    }
    const nextTier = WEDDING_RING_TIERS[curLv];
    if ((myFarm.diamonds ?? 0) < nextTier.costDiamonds) {
      setToastMsg(`Cần ${nextTier.costDiamonds}💎 để bồi đắp lên ${nextTier.name}!`);
      return;
    }
    const pFarm = worldRef.current.farms[partnerRole];
    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          diamonds: (myFarm.diamonds ?? 0) - nextTier.costDiamonds,
          reputation: (myFarm.reputation || 0) + 30,
          txHistory: appendTx(myFarm, `💍 Nâng cấp ${nextTier.name}`, { gems: -nextTier.costDiamonds, rep: 30 }),
        },
        [partnerRole]: {
          ...pFarm,
          reputation: (pFarm.reputation || 0) + 20,
        },
      },
      {
        wedding: {
          ...w,
          ringLevel: nextTier.level,
        },
      }
    );
    confetti({ particleCount: 90, spread: 95, origin: { y: 0.55 } });
    canvasRef.current?.spawnEmote(nextTier.icon);
    setToastMsg(`💍 Đã nâng cấp lên ${nextTier.name} (${nextTier.desc})!`);
  };

  const handleHostWeddingParty = async () => {
    const w = worldRef.current.wedding;
    if (!w?.married) return;
    const now = getNow();
    const cooldownMs = 180000;
    const rem = Math.ceil(((w.lastPartyAt || 0) + cooldownMs - now) / 1000);
    if ((w.lastPartyAt || 0) + cooldownMs > now) {
      setToastMsg(`🥂 Chờ ${rem}s nữa để tổ chức tiệc mừng hỷ tiếp theo nhé!`);
      return;
    }
    const pFarm = worldRef.current.farms[partnerRole];
    const nextCount = (w.partyCount || 0) + 1;
    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: myFarm.gold + 180,
          diamonds: (myFarm.diamonds ?? 0) + 1,
          reputation: (myFarm.reputation || 0) + 25,
          txHistory: appendTx(myFarm, `🥂 Khai Tiệc Cưới lần ${nextCount}`, { gold: 180, gems: 1, rep: 25 }),
        },
        [partnerRole]: {
          ...pFarm,
          gold: pFarm.gold + 180,
          diamonds: (pFarm.diamonds ?? 0) + 1,
          reputation: (pFarm.reputation || 0) + 25,
          mailbox: [
            {
              uid: makeUid('mail_party'),
              kind: 'couple_gift',
              title: `🥂 ${myName} vừa Khai Tiệc Mừng Hỷ!`,
              body: `Cả hai cùng nhận +180💰, +1💎 & +25⭐ Lì Xì Mừng Cưới lần ${nextCount}!`,
              timestamp: now,
              read: false,
            },
            ...(pFarm.mailbox || []),
          ].slice(0, 30),
        },
      },
      {
        wedding: {
          ...w,
          lastPartyAt: now,
          partyCount: nextCount,
        },
      }
    );
    setActivePanel(null);
    setIsVisiting(false);
    confetti({ particleCount: 110, spread: 100, origin: { y: 0.5 } });
    playTetFireworkSound();
    canvasRef.current?.startWeddingCeremony();
    canvasRef.current?.launchFireworks(5, 'heart');
    setToastMsg(`🥂 Khai Tiệc Cưới Đôi Ta! Cả 2 cùng nhận +180💰, +1💎 & +25⭐!`);
  };

  const handleToggleTet = () => {
    setTetMode((prev) => {
      const next = !prev;
      if (next) {
        canvasRef.current?.launchFireworks(4);
        playTetFireworkSound();
        setToastMsg('🧧 Đã bật Chế Độ Ngày Tết! Bấm 🎆 Bắn Pháo để khai xuân nhé!');
      } else {
        setToastMsg('🌿 Đã tắt chế độ Ngày Tết.');
      }
      return next;
    });
  };

  const handleFireTetFireworks = async () => {
    canvasRef.current?.launchFireworks(6);
    playTetFireworkSound();
    confetti({ particleCount: 50, spread: 85, origin: { y: 0.45 } });
    const today = getTodayStr();
    try {
      const lastGift = localStorage.getItem('couple_farm_tet_gift_date');
      if (lastGift !== today) {
        localStorage.setItem('couple_farm_tet_gift_date', today);
        await updateMyFarm((prev) => ({
          ...prev,
          gold: prev.gold + 35,
          diamonds: (prev.diamonds ?? 0) + 1,
          txHistory: appendTx(prev, '🧧 Lì Xì Khai Xuân Ngày Tết', { gold: 35, gems: 1 }),
        }));
        setToastMsg('🎆 Pháo hoa rực rỡ! Nhận Lì Xì Tết đầu ngày +35💰 & +1💎!');
        return;
      }
    } catch {}
    setToastMsg('🎆 Bắn pháo hoa Ngày Tết rộn ràng quá!');
  };

  // ========= CO-OP NỒI BÁNH CHƯNG, XƯỞNG PHÁO & CHĂM HỘ =========
  const handleContributeBanhChung = async (slot: 'rice' | 'bean' | 'scallion' | 'meat' | 'meat_gold') => {
    const pot = worldRef.current.coopBanhChung || {
      status: 'idle' as const,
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
    };
    if (pot.status !== 'idle') return;

    const inv = { ...(myFarm.inventory || {}) };
    let nextGold = myFarm.gold;
    const nextPot = { ...pot };
    let label = '';

    if (slot === 'rice') {
      if ((pot.riceUnits || 0) >= 2) return;
      if ((inv.sticky_rice || 0) < 2) {
        setToastMsg('Cần 2 🌾 Lúa Nếp Thơm trong kho (hãy gieo Lúa Nếp ở Vườn)!');
        return;
      }
      inv.sticky_rice -= 2;
      label = '2 🌾 Lúa Nếp Thơm';
      nextPot.riceUnits = 2;
      nextPot.riceBy = myName;
    } else if (slot === 'bean') {
      if ((pot.beanUnits || 0) >= 2) return;
      if ((inv.mung_bean || 0) < 2) {
        setToastMsg('Cần 2 🫘 Đậu Xanh Bùi trong kho (hãy gieo Đậu Xanh ở Vườn)!');
        return;
      }
      inv.mung_bean -= 2;
      label = '2 🫘 Đậu Xanh Bùi';
      nextPot.beanUnits = 2;
      nextPot.beanBy = myName;
    } else if (slot === 'scallion') {
      if ((pot.scallionUnits || 0) >= 1) return;
      if ((inv.scallion || 0) < 1) {
        setToastMsg('Cần 1 🧅 Hành Lá Mỡ Hành (hãy gieo Hành Lá chỉ 12s chín)!');
        return;
      }
      inv.scallion -= 1;
      label = '1 🧅 Hành Lá Mỡ Hành';
      nextPot.scallionUnits = 1;
      nextPot.scallionBy = myName;
    } else if (slot === 'meat') {
      if ((pot.meatUnits || 0) >= 1) return;
      const candidate = ['smoked_pork', 'lamb_roast', 'roast_chicken', 'egg', 'truffle'].find(
        (id) => (inv[id] || 0) >= 1
      );
      if (!candidate) {
        setToastMsg('Chưa có Thịt Ba Chỉ / Trứng trong kho! Bạn có thể bấm nút Chợ 40💰 bên cạnh!');
        return;
      }
      inv[candidate] -= 1;
      label = getFarmGoodInfo(candidate).name;
      nextPot.meatUnits = 1;
      nextPot.meatBy = myName;
    } else {
      if ((pot.meatUnits || 0) >= 1) return;
      if (myFarm.gold < 40) {
        setToastMsg('Cần 40💰 để mua Thịt Ba Chỉ & Củi Lạt!');
        return;
      }
      nextGold -= 40;
      label = 'Thịt Heo & Củi Lạt (40💰)';
      nextPot.meatUnits = 1;
      nextPot.meatBy = myName;
    }

    const now = getNow();
    const readyToCook =
      (nextPot.riceUnits || 0) >= 2 &&
      (nextPot.beanUnits || 0) >= 2 &&
      (nextPot.scallionUnits || 0) >= 1 &&
      (nextPot.meatUnits || 0) >= 1;
    if (readyToCook) {
      nextPot.status = 'cooking';
      nextPot.startedAt = now;
      nextPot.readyAt = now + 180000;
      nextPot.stokes = 0;
      nextPot.claimedBoy = false;
      nextPot.claimedGirl = false;
    }

    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: nextGold,
          inventory: inv,
          reputation: (myFarm.reputation || 0) + 5,
          intimacy: (myFarm.intimacy || 0) + 6,
          txHistory: appendTx(myFarm, `🍲 Góp ${label} vào Nồi Bánh Chưng`, { rep: 5 }),
        },
      },
      { coopBanhChung: nextPot }
    );
    canvasRef.current?.spawnEmote('🍲');
    setToastMsg(readyToCook ? '🔥 Đủ 4 vị Nếp-Đỗ-Hành-Thịt! Nồi Bánh Chưng đã nổi lửa!' : `🍲 Đã góp ${label} (+6💖 Ăn Ý)!`);
  };

  const handleStokeBanhChung = async () => {
    const pot = worldRef.current.coopBanhChung;
    if (!pot || pot.status !== 'cooking') return;
    const now = getNow();
    if (pot.readyAt <= now) return;
    const newReady = Math.max(now, pot.readyAt - 30000);
    const nextPot = {
      ...pot,
      readyAt: newReady,
      status: newReady <= now ? ('ready' as const) : ('cooking' as const),
      stokes: Math.min(5, (pot.stokes || 0) + 1),
      lastStokedBy: myRole,
      lastStokedAt: now,
    };
    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          exp: myFarm.exp + 12,
          reputation: (myFarm.reputation || 0) + 5,
          intimacy: (myFarm.intimacy || 0) + 4,
        },
      },
      { coopBanhChung: nextPot }
    );
    canvasRef.current?.spawnEmote('🔥');
    setToastMsg(newReady <= now ? '✨ Bánh Chưng đã chín thơm lừng! Mau nhận thưởng!' : '🔥 Châm củi thành công (-15s & +10% Độ Ngon)!');
  };

  const handleClaimBanhChung = async () => {
    const pot = worldRef.current.coopBanhChung;
    const now = getNow();
    if (!pot || (pot.status !== 'ready' && !(pot.status === 'cooking' && pot.readyAt <= now))) return;
    const iClaimed = myRole === 'boy' ? pot.claimedBoy : pot.claimedGirl;
    if (iClaimed) return;

    const flavorMult = Math.min(1.5, 1 + (pot.stokes || 0) * 0.1);
    const goldGain = Math.round(135 * flavorMult);
    const nextBoy = myRole === 'boy' ? true : Boolean(pot.claimedBoy);
    const nextGirl = myRole === 'girl' ? true : Boolean(pot.claimedGirl);
    const bothDone = nextBoy && nextGirl;

    const nextPot = bothDone
      ? {
          status: 'idle' as const,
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
        }
      : {
          ...pot,
          status: 'ready' as const,
          claimedBoy: nextBoy,
          claimedGirl: nextGirl,
        };

    const inv = { ...(myFarm.inventory || {}) };
    const canStoreFeast = usedStorage + 1 <= maxStorage;
    if (canStoreFeast) inv.banh_chung = (inv.banh_chung || 0) + 1;

    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: myFarm.gold + goldGain + (canStoreFeast ? 0 : 40),
          diamonds: (myFarm.diamonds ?? 0) + 1,
          reputation: (myFarm.reputation || 0) + 20,
          intimacy: (myFarm.intimacy || 0) + 10,
          exp: myFarm.exp + 45,
          inventory: inv,
          txHistory: appendTx(myFarm, '🍲 Nhận thưởng Bánh Chưng Hoàng Kim', {
            gold: goldGain,
            gems: 1,
            rep: 20,
          }),
        },
      },
      { coopBanhChung: nextPot }
    );
    confetti({ particleCount: 70, spread: 80 });
    canvasRef.current?.spawnEmote('🍲');
    setToastMsg(`🎁 Nhận +${goldGain}💰, +1💎, +20⭐, +10💖 & ${canStoreFeast ? '1 Mâm Bánh Chưng!' : '+40💰!'}`);
  };

  const handleCraftFirework = async (fwId: string) => {
    const fw = FIREWORK_RECIPES[fwId as keyof typeof FIREWORK_RECIPES];
    if (!fw) return;
    const needPaper = fw.materials.firework_paper || 0;
    const needPowder = fw.materials.firework_powder || 0;
    if ((myFarm.items?.firework_paper || 0) < needPaper || (myFarm.items?.firework_powder || 0) < needPowder) {
      setToastMsg(`Thiếu nguyên liệu (${needPaper}🧧 Giấy Đỏ + ${needPowder}✨ Thuốc Pháo)!`);
      return;
    }
    const cropNeed = 'cropNeed' in fw && fw.cropNeed ? fw.cropNeed : null;
    if (cropNeed && (myFarm.inventory?.[cropNeed.id] || 0) < cropNeed.qty) {
      setToastMsg(`Cần thêm ${cropNeed.qty} 🌽 Ngô Vàng!`);
      return;
    }

    await updateMyFarm((prev) => {
      const items = {
        ...(prev.items || {}),
        firework_paper: (prev.items?.firework_paper || 0) - needPaper,
        firework_powder: (prev.items?.firework_powder || 0) - needPowder,
        [fw.id]: (prev.items?.[fw.id] || 0) + 1,
      };
      const inv = { ...(prev.inventory || {}) };
      if (cropNeed) inv[cropNeed.id] = Math.max(0, (inv[cropNeed.id] || 0) - cropNeed.qty);
      return {
        ...prev,
        items,
        inventory: inv,
        exp: prev.exp + 20,
        txHistory: appendTx(prev, `🧨 Chế tạo 1 ${fw.name}`),
      };
    });
    canvasRef.current?.spawnEmote('🧨');
    setToastMsg(`🛠️ Chế tạo thành công 1 ${fw.icon} ${fw.name}!`);
  };

  const handleLaunchCraftedFirework = async (fwId: string) => {
    const fw = FIREWORK_RECIPES[fwId as keyof typeof FIREWORK_RECIPES];
    if (!fw || (myFarm.items?.[fw.id] || 0) <= 0) return;

    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: myFarm.gold + fw.rewardGold,
          reputation: (myFarm.reputation || 0) + fw.rewardRep,
          intimacy: (myFarm.intimacy || 0) + 8,
          items: { ...(myFarm.items || {}), [fw.id]: Math.max(0, (myFarm.items?.[fw.id] || 0) - 1) },
          txHistory: appendTx(myFarm, `🎆 Đốt ${fw.name} gửi sang ${partnerName}`, {
            gold: fw.rewardGold,
            rep: fw.rewardRep,
          }),
        },
      },
      {
        sharedFirework: {
          uid: makeUid('sfw'),
          style: fw.style,
          label: fw.name,
          senderRole: myRole,
          senderName: myName,
          launchedAt: getNow(),
        },
      }
    );
    setActivePanel(null);
    setToastMsg(`🎆 Đã đốt ${fw.icon} ${fw.name} đồng bộ sang màn hình ${partnerName} (+${fw.rewardGold}💰)!`);
  };

  const handleHelpPartnerPlot = async (plotIdx: number) => {
    if (!isVisiting) return;
    const partnerFarm = worldRef.current.farms[partnerRole];
    const plot = partnerFarm.plots?.[plotIdx];
    const now = getNow();
    if (!plot?.cropId || getPlotProgress(plot, now).ready) return;
    if ((plot.helpedAt || 0) >= plot.plantedAt && plot.helpedAt) {
      setToastMsg(`Ô cây này bạn vừa tưới hộ ${partnerName} rồi!`);
      return;
    }

    const boostMs = Math.max(12000, Math.round((plot.durationMs || 20000) * 0.35));
    const nextPlots = [...partnerFarm.plots];
    nextPlots[plotIdx] = { ...plot, plantedAt: plot.plantedAt - boostMs, helpedAt: now };

    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: myFarm.gold + 15,
          exp: myFarm.exp + 18,
          reputation: (myFarm.reputation || 0) + 8,
          intimacy: (myFarm.intimacy || 0) + 10,
          txHistory: appendTx(myFarm, `💧 Tưới cây hộ ${partnerName}`, { gold: 15, rep: 8 }),
        },
        [partnerRole]: {
          ...partnerFarm,
          intimacy: (partnerFarm.intimacy || 0) + 5,
          plots: nextPlots,
        },
      },
      {
        raidLogs: [
          {
            uid: makeUid('care'),
            actorRole: myRole,
            targetRole: partnerRole,
            message: `💧 ${myName} đã tưới cây giúp ${partnerName} (+10💖 Ăn Ý)!`,
            timestamp: now,
          },
          ...(worldRef.current.raidLogs || []),
        ].slice(0, 20),
      }
    );
    setContextTarget(null);
    canvasRef.current?.spawnEmote('💧💖');
    setToastMsg(`💧 Tưới cây hộ ${partnerName} thành công (+15💰, +10💖 Ăn Ý)!`);
  };

  const handleHelpPartnerAnimal = async (barnIdx: number) => {
    if (!isVisiting) return;
    if (myFarm.gold < 10) {
      setToastMsg('Cần 10💰 mua cám cho thú của người yêu ăn giúp!');
      return;
    }
    const partnerFarm = worldRef.current.farms[partnerRole];
    const slot = partnerFarm.animals?.[barnIdx];
    const now = getNow();
    if (!slot?.animalId) return;

    const nextAnimals = [...partnerFarm.animals];
    nextAnimals[barnIdx] = {
      ...slot,
      fed: true,
      lastByproductAt: now,
      raisedAt: slot.raisedAt - Math.round((slot.durationMs || 40000) * 0.25),
    };

    await patchWorld(
      {
        [myRole]: {
          ...myFarm,
          gold: myFarm.gold + 15, // -10 mua cám + 25 thưởng chăm hộ = +15 net
          exp: myFarm.exp + 20,
          reputation: (myFarm.reputation || 0) + 10,
          intimacy: (myFarm.intimacy || 0) + 12,
          txHistory: appendTx(myFarm, `🌽 Cho thú nhà ${partnerName} ăn hộ`, { gold: 15, rep: 10 }),
        },
        [partnerRole]: {
          ...partnerFarm,
          intimacy: (partnerFarm.intimacy || 0) + 6,
          animals: nextAnimals,
        },
      },
      {
        raidLogs: [
          {
            uid: makeUid('care'),
            actorRole: myRole,
            targetRole: partnerRole,
            message: `🌽 ${myName} vừa cho vật nuôi nhà ${partnerName} ăn no (+12💖 Ăn Ý)!`,
            timestamp: now,
          },
          ...(worldRef.current.raidLogs || []),
        ].slice(0, 20),
      }
    );
    setContextTarget(null);
    canvasRef.current?.spawnEmote('🌽💖');
    setToastMsg(`🌽 Cho thú nhà ${partnerName} ăn giúp thành công (+15💰, +12💖 Ăn Ý)!`);
  };

  const handleSceneInteract = async (target: SceneInteractTarget) => {
    if (!isVisiting && target.type === 'ground') {
      if (toolMode.kind === 'place_structure') {
        const cfg = FARM_STRUCTURES[toolMode.structureId as keyof typeof FARM_STRUCTURES];
        if (!cfg) {
          setToolMode({ kind: 'inspect' });
          return;
        }
        if ((myFarm.level || 0) < (cfg.minLevel || 0)) {
          setToastMsg(`Cần đạt Level ${cfg.minLevel} để xây ${cfg.name}!`);
          return;
        }
        const curList = myFarm.placedStructures || [];
        const curCount = curList.filter((s) => s.structureId === cfg.id).length;
        const effectiveLimit = getEffectiveStructureLimit(cfg.id, myFarm.level, myFarm.landTier || 0);
        if (curCount >= effectiveLimit) {
          setToastMsg(`Đã đạt giới hạn ${effectiveLimit} ${cfg.name} (mở rộng bản đồ hoặc lên cấp để xây thêm)!`);
          setToolMode({ kind: 'inspect' });
          return;
        }
        const infMult = getInflationMultiplier(myFarm, nowMs);
        const structCost = getScaledCost(cfg.costGold, infMult);
        if (myFarm.gold < structCost) {
          setToastMsg(`Thiếu ${structCost}💰 để xây ${cfg.name}!`);
          return;
        }
        const repMap: Record<string, number> = {
          mansion_house: 25,
          mgmt_office: 15,
          fountain: 15,
          villa_house: 12,
          koi_pond: 12,
          flower_cart: 12,
          warehouse_hub: 10,
          love_gate: 10,
          wedding_cake_table: 10,
          bakery: 10,
          campfire: 8,
          welcome_arch: 8,
          peach_tree_tet: 5,
          shop_stall: 5,
          mailbox: 5,
        };
        const repBonus = repMap[cfg.id] ?? 2;
        const ts = getNow();
        const buildMs = (cfg.buildTimeSec || 25) * 1000;
        await updateMyFarm((prev) => ({
          ...prev,
          gold: prev.gold - structCost,
          exp: prev.exp + 25,
          reputation: (prev.reputation || 0) + repBonus,
          placedStructures: [
            ...(prev.placedStructures || []),
            {
              uid: makeUid('st'),
              structureId: cfg.id,
              gx: target.gx,
              gy: target.gy,
              buildStartedAt: ts,
              buildReadyAt: ts + buildMs,
            },
          ],
          txHistory: appendTx(prev, `🚧 Khởi công xây ${cfg.name}`, { gold: -structCost, rep: repBonus }),
        }));
        confetti({ particleCount: 30, spread: 50, origin: { y: 0.65 } });
        canvasRef.current?.spawnEmote('🔨', target.gx, target.gy);
        if (curCount + 1 >= effectiveLimit) {
          setToolMode({ kind: 'inspect' });
        }
        setToastMsg(`🚧 Đang xây ${cfg.name} (⏱️ ${cfg.buildTimeSec || 25}s, +${repBonus}⭐)!`);
        return;
      }

      if (toolMode.kind === 'move_structure') {
        const uid = toolMode.uid;
        await updateMyFarm((prev) => ({
          ...prev,
          placedStructures: (prev.placedStructures || []).map((s) =>
            s.uid === uid ? { ...s, gx: target.gx, gy: target.gy } : s
          ),
        }));
        setToolMode({ kind: 'inspect' });
        canvasRef.current?.spawnEmote('✅', target.gx, target.gy);
        setToastMsg('✅ Đã sắp xếp lại vị trí công trình!');
        return;
      }

      if (toolMode.kind === 'move_plot') {
        const pIdx = toolMode.plotIndex;
        const hPos = myFarm.buildingPositions?.house || { gx: 3, gy: 3 };
        if (
          target.gx < 1 ||
          (Math.abs(target.gx - hPos.gx) <= 0.6 && Math.abs(target.gy - hPos.gy) <= 0.6)
        ) {
          setToastMsg('🚫 Không thể đặt ô đất lên sông hoặc Nhà chính! Hãy chọn bãi cỏ trống.');
          return;
        }
        const hitsStruct = (myFarm.placedStructures || []).some(
          (s) => Math.round(s.gx) === target.gx && Math.round(s.gy) === target.gy
        );
        if (hitsStruct) {
          setToastMsg('🚫 Ô này đang có công trình khác! Hãy chạm vào ô cỏ trống.');
          return;
        }
        const unlockedCount = getUnlockedPlotCount(
          myFarm.buildings?.house,
          myFarm.level,
          myFarm.landTier || 0,
          myFarm.extraPlotsBought || 0
        );
        const curPlots = myFarm.plots || [];
        const oldDef = ISO_PLOT_CELLS[pIdx] || [6, 3];
        const oldGx = curPlots[pIdx]?.gx !== undefined ? curPlots[pIdx].gx! : oldDef[0];
        const oldGy = curPlots[pIdx]?.gy !== undefined ? curPlots[pIdx].gy! : oldDef[1];
        const occupiedPlotIdx = ISO_PLOT_CELLS.findIndex(([defGx, defGy], idx) => {
          if (idx >= unlockedCount || idx === pIdx) return false;
          const px = Math.round(curPlots[idx]?.gx !== undefined ? curPlots[idx].gx! : defGx);
          const py = Math.round(curPlots[idx]?.gy !== undefined ? curPlots[idx].gy! : defGy);
          return px === target.gx && py === target.gy;
        });

        if (occupiedPlotIdx >= 0) {
          setToastMsg(`🚫 Ô này đang có Ô Đất ${occupiedPlotIdx + 1}! Hãy chạm ô cỏ trống.`);
          return;
        }
        if (Math.round(oldGx) === target.gx && Math.round(oldGy) === target.gy) {
          setToastMsg(`🟫 Đây là vị trí Ô Đất ${pIdx + 1} — chạm ô cỏ trống khác để dời!`);
          return;
        }

        await updateMyFarm((prev) => {
          const plots = [...(prev.plots || [])];
          if (plots[pIdx]) {
            plots[pIdx] = { ...plots[pIdx], gx: target.gx, gy: target.gy };
          }
          return { ...prev, plots };
        });
        setToolMode({ kind: 'inspect' });
        canvasRef.current?.spawnEmote('✅', target.gx, target.gy);
        setToastMsg(`✅ Đã dời Ô Đất ${pIdx + 1} tới (${target.gx}, ${target.gy})!`);
        return;
      }

      if (toolMode.kind === 'move_building') {
        const bId = toolMode.buildingId;
        await updateMyFarm((prev) => ({
          ...prev,
          buildingPositions: { ...(prev.buildingPositions || {}), [bId]: { gx: target.gx, gy: target.gy } },
          placedStructures:
            bId === 'barn' || bId === 'slaughterhouse'
              ? (prev.placedStructures || []).map((s) =>
                  s.structureId === bId ? { ...s, gx: target.gx, gy: target.gy } : s
                )
              : prev.placedStructures,
        }));
        setToolMode({ kind: 'inspect' });
        canvasRef.current?.spawnEmote('✅', target.gx, target.gy);
        setToastMsg(`✅ Đã dời ${BUILDING_CONFIGS[bId].name}!`);
        return;
      }

      if (toolMode.kind === 'place_deco') {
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
        canvasRef.current?.spawnEmote(dec.icon, target.gx, target.gy);
        setToastMsg(`${dec.icon} Đặt thành công!`);
        return;
      }
      if (toolMode.kind === 'plant') {
        setToastMsg('🌱 Chạm vào Ô Đất trồng còn trống (viền xanh) để gieo hạt!');
        return;
      }
    }

    if (!isVisiting && target.type === 'plot') {
      const unlocked = getUnlockedPlotCount(myFarm.buildings?.house, myFarm.level, myFarm.landTier || 0, myFarm.extraPlotsBought || 0);
      const plot = myFarm.plots?.[target.index];
      if (target.index < unlocked && toolMode.kind === 'plant') {
        if (!plot?.cropId) {
          await handlePlantCrop(target.index, toolMode.cropId);
          return;
        }
        if (getPlotProgress(plot, nowMs).ready) {
          await handleHarvestPlot(target.index);
          return;
        }
      }
      if (toolMode.kind === 'inspect' && plot?.cropId && getPlotProgress(plot, nowMs).ready) {
        await handleHarvestPlot(target.index);
        return;
      }
    }

    if (!isVisiting && target.type === 'animal') {
      const unlockedB = getUnlockedBarnCount(myFarm.buildings?.barn, myFarm.level, myFarm.landTier || 0);
      const slot = myFarm.animals?.[target.index];
      if (target.index < unlockedB && toolMode.kind === 'animal' && !slot?.animalId) {
        await handleRaiseAnimal(target.index, toolMode.animalId);
        return;
      }
    }

    if (!isVisiting && toolMode.kind === 'inspect') {
      if (target.type === 'animal') {
        const slot = myFarm.animals?.[target.index];
        const prog = getAnimalProgress(slot, nowMs);
        if (slot?.animalId && prog.byproductReady) {
          await handleCollectByproduct(target.index);
          return;
        }
      }
      if (target.type === 'building') {
        setContextTarget(null);
        if (target.id === 'house') {
          setWarehouseTab('inventory');
          setActivePanel('warehouse');
          return;
        }
        if (target.id === 'barn') {
          setWarehouseTab('barn');
          setActivePanel('warehouse');
          return;
        }
        if (target.id === 'slaughterhouse') {
          setWarehouseTab('kitchen');
          setActivePanel('warehouse');
          return;
        }
      }
      if (target.type === 'structure') {
        const sId = target.structureId;
        if (sId === 'tool_shed' || sId === 'silo' || sId === 'warehouse_hub') {
          setContextTarget(null);
          setWarehouseTab('inventory');
          setActivePanel('warehouse');
          return;
        }
        if (sId === 'bakery' || sId === 'feed_mill') {
          setContextTarget(null);
          setWarehouseTab('kitchen');
          setActivePanel('warehouse');
          return;
        }
        if (sId === 'shop_stall') {
          setContextTarget(null);
          setActivePanel('shop');
          return;
        }
        if (sId === 'mailbox' || sId === 'truck_depot') {
          setContextTarget(null);
          setActivePanel('mailbox');
          return;
        }
        if (sId === 'mgmt_office') {
          setContextTarget(null);
          setActivePanel('workers');
          return;
        }
        if (sId === 'banh_chung_pot' || sId === 'firework_workshop') {
          setContextTarget(null);
          setActivePanel('coop_tet');
          return;
        }
        if (sId === 'love_gate') {
          setContextTarget(null);
          setActivePanel('wedding');
          return;
        }
      }
    }

    setContextTarget(target);
  };

  const unreadMailCount = (myFarm.mailbox || []).filter((m) => !m.read).length;
  const pendingOrderCount = (myFarm.specialOrders || []).filter(
    (o) => o.status === 'pending' || o.status === 'accepted'
  ).length;

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 w-screen h-[100dvh] overflow-hidden flex flex-col justify-between bg-[#5ea338]'
          : 'relative flex-1 min-h-0 h-full overflow-hidden flex flex-col justify-between rounded-2xl border-2 border-amber-700/70 shadow-lg bg-[#5ea338]'
      }
    >
      <div className="absolute inset-0 z-0">
        <IsometricFarmCanvas
          ref={canvasRef}
          farm={activeFarm}
          farmerRole={myRole}
          farmerName={myName}
          partnerName={partnerName}
          toolMode={toolMode}
          isVisiting={isVisiting}
          isStealthActive={isStealthActive && isVisiting}
          isNight={isNight}
          tetMode={tetMode}
          isMarried={isMarried}
          wedding={world.wedding}
          weather={weather}
          coopBanhChung={world.coopBanhChung}
          onInteract={handleSceneInteract}
          onOpenPanel={(p) => setActivePanel(p)}
          onClickBridge={() => {
            setIsVisiting((v) => !v);
            setToolMode({ kind: 'inspect' });
            setContextTarget(null);
            setToastMsg(!isVisiting ? `🌉 Qua cầu sang thăm nhà ${partnerName}!` : `🏡 Quay về nông trại ${myName}!`);
          }}
        />
      </div>

      <CoupleFarmHud
        myRole={myRole}
        myName={myName}
        partnerName={partnerName}
        myAvatar={myAvatar}
        myFarm={myFarm}
        wedding={world.wedding}
        coopBanhChung={world.coopBanhChung}
        isVisiting={isVisiting}
        isFullscreen={isFullscreen}
        isNight={isNight}
        tetMode={tetMode}
        weather={weather}
        nowMs={nowMs}
        stealthRemainSec={stealthRemainSec}
        workerRemainSec={workerRemainSec}
        readyCount={readySummary}
        hungryCount={hungryAnimalCount}
        emptyPlotCount={emptyPlotCount}
        readyQuestCount={readyQuestCount}
        readyAchCount={readyAchCount}
        unreadMailCount={unreadMailCount}
        pendingOrderCount={pendingOrderCount}
        toolMode={toolMode}
        toastMsg={toastMsg}
        onToggleVisiting={(v) => {
          setIsVisiting(v);
          setToolMode({ kind: 'inspect' });
          setContextTarget(null);
        }}
        onToggleFullscreen={() => setIsFullscreen((f) => !f)}
        onToggleNight={() => setIsNight((n) => !n)}
        onToggleTet={handleToggleTet}
        onFireTetFireworks={handleFireTetFireworks}
        onActivateStealth={handleActivateInvisibility}
        onOpenPanel={(p) => {
          if (p === 'warehouse') setWarehouseTab('inventory');
          setActivePanel(p);
        }}
        onChangeTool={setToolMode}
        onHarvestAll={handleHarvestAll}
        onFeedAllAnimals={handleFeedAllAnimals}
        onPlantAllEmpty={handlePlantAllEmpty}
      />

      {/* POPUP CHÚC MỪNG LÊN CẤP KÈM THƯỞNG GDD */}
      {levelUpNotice && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm animate-in fade-in"
          onClick={() => setLevelUpNotice(null)}
        >
          <div
            className="bg-[#fffdf5] w-full max-w-sm rounded-3xl p-5 shadow-2xl border-4 border-amber-500 text-center space-y-3 animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-4xl">🎉🆙👑</div>
            <h3 className="font-serif font-extrabold text-xl text-amber-900">
              Chúc Mừng Đạt Level {levelUpNotice.newLevel}!
            </h3>
            <p className="text-xs font-extrabold text-rose-600">{levelUpNotice.title}</p>
            <div className="p-3 rounded-2xl bg-amber-50 border-2 border-amber-200 text-xs font-bold text-amber-950 space-y-1">
              <div>🎁 Thưởng Lên Cấp: +{levelUpNotice.gold}💰 • +{levelUpNotice.diamonds}💎 • +{levelUpNotice.rep}⭐</div>
              <div className="text-[11px] text-emerald-700">🔓 Mở khóa: {levelUpNotice.unlocksText}</div>
            </div>
            <button
              type="button"
              onClick={() => setLevelUpNotice(null)}
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black shadow cursor-pointer"
            >
              Tuyệt Vời! Tiếp Tục
            </button>
          </div>
        </div>
      )}

      <HayDayFloatingPanels
        activePanel={activePanel}
        warehouseTab={warehouseTab}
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
        onChangeWarehouseTab={setWarehouseTab}
        onCloseContext={() => setContextTarget(null)}
        onOpenPanel={(p) => setActivePanel(p)}
        onSetTool={setToolMode}
        onPlantCrop={handlePlantCrop}
        onPlantAllEmpty={handlePlantAllEmpty}
        onWaterAllGrowing={handleWaterAllGrowing}
        onHarvestPlot={handleHarvestPlot}
        onRaiseAnimal={handleRaiseAnimal}
        onFeedAnimal={handleFeedAnimal}
        onFeedAllAnimals={handleFeedAllAnimals}
        onWaterPlot={handleWaterPlot}
        onUpgradePlotSoil={handleUpgradePlotSoil}
        onCraftAnimalFeed={handleCraftAnimalFeed}
        onDeliverContract={handleDeliverContract}
        onCreateAuction={handleCreateAuction}
        onBidAuction={handleBidAuction}
        onSelectSpecialty={handleSelectSpecialty}
        onCollectByproduct={handleCollectByproduct}
        onSendToSlaughterhouse={handleSendToSlaughterhouse}
        onCookCombo={handleCookCombo}
        onCollectAll={handleHarvestAll}
        onUseFertilizer={handleUseFertilizer}
        onInstantDiamondFinish={handleInstantDiamondFinish}
        onUpgradeBuilding={handleUpgradeBuilding}
        onBuyItem={handleBuyItem}
        onBuySeed={handleBuySeed}
        onBuyBabyAnimal={handleBuyBabyAnimal}
        onSellToNpc={handleSellToNpc}
        onListCoupleMarket={handleListCoupleMarket}
        onBuyCoupleMarket={handleBuyCoupleMarket}
        onClaimQuest={handleClaimQuest}
        onClaimAchievement={handleClaimAchievement}
        onActivateInvis={handleActivateInvisibility}
        onEnterRaidMode={() => setIsVisiting(true)}
        onSteal={handleStealFromPartner}
        onRemoveDecoration={handleRemoveDecoration}
        onRemoveStructure={handleRemoveStructure}
        onContributeWedding={handleContributeWedding}
        onHoldWedding={handleHoldWedding}
        onReplayWedding={handleReplayWedding}
        onSaveWeddingSettings={handleSaveWeddingSettings}
        onUpgradeWeddingRing={handleUpgradeWeddingRing}
        onHostWeddingParty={handleHostWeddingParty}
        onHelpPartnerPlot={handleHelpPartnerPlot}
        onHelpPartnerAnimal={handleHelpPartnerAnimal}
        onContributeBanhChung={handleContributeBanhChung}
        onStokeBanhChung={handleStokeBanhChung}
        onClaimBanhChung={handleClaimBanhChung}
        onCraftFirework={handleCraftFirework}
        onLaunchCraftedFirework={handleLaunchCraftedFirework}
        onBoostConstruction={handleBoostConstruction}
        onHireWorker={handleHireWorker}
        onUpdateWorkerPlan={handleUpdateWorkerPlan}
        onHireStaff={handleHireStaff}
        onFireStaff={handleFireStaff}
        onRefreshCandidates={handleRefreshCandidates}
        onUpgradeOffice={handleUpgradeOffice}
        onExpandMap={handleExpandMap}
        onBuyPlot={handleBuyPlot}
        onSelectBusinessModel={handleSelectBusinessModel}
        onUpdateBusinessPlan={handleUpdateBusinessPlan}
        onSellToBuyer={handleSellToBuyer}
        onAcceptSupplyContract={handleAcceptSupplyContract}
        onDeliverSupplyContract={handleDeliverSupplyContract}
        onCancelSupplyContract={handleCancelSupplyContract}
        onAcceptSpecialOrder={handleAcceptSpecialOrder}
        onDeclineSpecialOrder={handleDeclineSpecialOrder}
        onCompleteSpecialOrder={handleCompleteSpecialOrder}
        onRefreshDailyOrders={handleRefreshDailyOrders}
        onMarkMailsRead={handleMarkMailsRead}
        onResetToLevel0={handleResetToLevel0}
        onRefreshCloud={() =>
          syncPullGameState(FARM_GAME_ID).then((r: unknown) => {
            if (r && typeof r === 'object' && 'farms' in r) {
              setWorld(normalizeFarmWorld(r) as FarmWorldState);
            }
          })
        }
      />
      {toastMsg && (activePanel || contextTarget) && typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[130] px-4 py-2 rounded-2xl border-2 border-amber-700 bg-amber-50 text-amber-950 text-xs font-black shadow-2xl animate-in zoom-in-95 max-w-[92vw] text-center">
            {toastMsg}
          </div>,
          document.body
        )}
    </div>
  );
}
