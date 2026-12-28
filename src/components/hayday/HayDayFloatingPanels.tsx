import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, Gem, Hammer, Heart, RefreshCw, RotateCcw, Store, Trash2, X, Zap } from 'lucide-react';
import FarmSpriteIcon from '../../features/couple-farm/components/FarmSpriteIcon';
import { FarmSpriteId, getAnimalSpriteById, getCropSpriteById } from '../../features/couple-farm/config/spriteConfig';
import {
  ActiveToolMode,
  AuctionListing,
  AutomationMode,
  BuildingKey,
  BusinessModelId,
  BusinessPlan,
  CoupleRole,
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
  FARM_WORKERS,
  FIREWORK_RECIPES,
  LAND_EXPANSION_TIERS,
  MAIN_STORY_QUESTS,
  MANAGEMENT_LEVEL_TIERS,
  MARKET_FEE_RATE,
  MIN_PVP_LEVEL,
  NPC_BUYERS,
  PLAYER_SPECIALTIES,
  WEDDING_GOAL_DIAMONDS,
  WEDDING_RING_TIERS,
  WEDDING_THEMES,
  calculateNpcBuyerPrice,
  formatDurationSec,
  getAnimalProgress,
  getEffectiveStructureLimit,
  getFarmGoodInfo,
  getFarmUpkeepCost,
  getHouseDefenseBonus,
  getInflationMultiplier,
  getInventoryTotalUnits,
  getMapGridSize,
  getMarketCondition,
  getMaxPlotsByLand,
  getMeatPriceBonusMultiplier,
  getNextPlotCost,
  getPlotProgress,
  getScaledCost,
  getSlaughterSlotCount,
  getStaffCapacity,
  getUnlockedBarnCount,
  getUnlockedPlotCount,
  getWarehouseCapacity,
} from '../../data/farmData';

interface HayDayFloatingPanelsProps {
  activePanel: FloatingPanelId;
  warehouseTab?: 'inventory' | 'plots' | 'barn' | 'kitchen';
  contextTarget: SceneInteractTarget | null;
  world: FarmWorldState;
  myFarm: FarmState;
  activeFarm: FarmState;
  myRole: CoupleRole;
  boyName: string;
  girlName: string;
  partnerName: string;
  isVisiting: boolean;
  isStealthActive: boolean;
  stealthRemainSec: number;
  nowMs: number;
  onClosePanel: () => void;
  onChangeWarehouseTab?: (tab: 'inventory' | 'plots' | 'barn' | 'kitchen') => void;
  onCloseContext: () => void;
  onOpenPanel: (panel: FloatingPanelId) => void;
  onSetTool: (mode: ActiveToolMode) => void;
  onPlantCrop: (plotIdx: number, cropId: string) => void;
  onPlantAllEmpty?: (cropId: string) => void;
  onWaterAllGrowing?: () => void;
  onHarvestPlot: (plotIdx: number) => void;
  onRaiseAnimal: (barnIdx: number, animalId: string) => void;
  onFeedAnimal?: (barnIdx: number, mode?: boolean | 'corn' | 'pack' | 'gold') => void;
  onFeedAllAnimals?: () => void;
  onWaterPlot?: (plotIdx: number) => void;
  onUpgradePlotSoil?: (plotIdx: number) => void;
  onCraftAnimalFeed?: () => void;
  onDeliverContract?: (uid: string) => void;
  onCreateAuction?: (goodId: string, qty: number, startPrice: number) => void;
  onBidAuction?: (uid: string, bidGold: number) => void;
  onSelectSpecialty?: (spec: PlayerSpecialty) => void;
  onCollectByproduct: (barnIdx: number) => void;
  onSendToSlaughterhouse: (barnIdx: number) => void;
  onCookCombo: (comboId: string) => void;
  onCollectAll: () => void;
  onUseFertilizer: (targetType: 'plot' | 'animal', idx: number) => void;
  onInstantDiamondFinish: (kind: 'plot' | 'animal' | 'slaughter', idxOrUid: number | string) => void;
  onUpgradeBuilding: (bKey: BuildingKey) => void;
  onBuyItem: (itemId: string) => void;
  onBuySeed?: (cropId: string, qty?: number) => void;
  onBuyBabyAnimal?: (animalId: string, qty?: number) => void;
  onSellToNpc: (goodId: string, qty: number) => void;
  onListCoupleMarket: (goodId: string, qty: number, priceEach: number) => void;
  onBuyCoupleMarket: (listing: MarketListing) => void;
  onClaimQuest: (questId: string, isDaily?: boolean) => void;
  onClaimAchievement: (achId: string) => void;
  onActivateInvis: () => void;
  onEnterRaidMode: () => void;
  onSteal: (targetType: 'plot' | 'animal' | 'slaughterhouse', idx: number) => void;
  onRemoveDecoration: (uid: string) => void;
  onRemoveStructure?: (uid: string) => void;
  onContributeWedding?: (gems: number) => void;
  onHoldWedding?: () => void;
  onReplayWedding?: () => void;
  onSaveWeddingSettings?: (theme: WeddingThemeId, vowText: string) => void;
  onUpgradeWeddingRing?: () => void;
  onHostWeddingParty?: () => void;
  onHelpPartnerPlot?: (idx: number) => void;
  onHelpPartnerAnimal?: (idx: number) => void;
  onContributeBanhChung?: (slot: 'rice' | 'bean' | 'scallion' | 'meat' | 'meat_gold') => void;
  onStokeBanhChung?: () => void;
  onClaimBanhChung?: () => void;
  onCraftFirework?: (fwId: string) => void;
  onLaunchCraftedFirework?: (fwId: string) => void;
  onBoostConstruction?: (target: SceneInteractTarget & { type: 'construction' }, payWith: 'gold' | 'diamond') => void;
  onHireWorker?: (tier: 'farmer' | 'manager', autoCropId: string) => void;
  onUpdateWorkerPlan?: (autoCropId: string, autoReplant: boolean) => void;
  onHireStaff?: (cand: StaffCandidate) => void;
  onFireStaff?: (uid: string) => void;
  onRefreshCandidates?: () => void;
  onUpgradeOffice?: () => void;
  onExpandMap?: () => void;
  onBuyPlot?: () => void;
  onSelectBusinessModel?: (modelId: BusinessModelId) => void;
  onUpdateBusinessPlan?: (plan: BusinessPlan, mode: AutomationMode) => void;
  onSellToBuyer?: (buyerId: string, goodId: string, qty: number) => void;
  onAcceptSupplyContract?: (uid: string) => void;
  onDeliverSupplyContract?: (uid: string) => void;
  onCancelSupplyContract?: (uid: string) => void;
  onAcceptSpecialOrder?: (uid: string) => void;
  onDeclineSpecialOrder?: (uid: string) => void;
  onCompleteSpecialOrder?: (uid: string) => void;
  onRefreshDailyOrders?: () => void;
  onMarkMailsRead?: () => void;
  onResetToLevel0?: () => void;
  onRefreshCloud: () => void;
}

export default function HayDayFloatingPanels({
  activePanel,
  warehouseTab = 'inventory',
  contextTarget,
  world,
  myFarm,
  activeFarm,
  myRole,
  boyName,
  girlName,
  partnerName,
  isVisiting,
  isStealthActive,
  stealthRemainSec,
  nowMs,
  onClosePanel,
  onChangeWarehouseTab,
  onCloseContext,
  onOpenPanel,
  onSetTool,
  onPlantCrop,
  onPlantAllEmpty,
  onWaterAllGrowing,
  onHarvestPlot,
  onRaiseAnimal,
  onFeedAnimal,
  onFeedAllAnimals,
  onWaterPlot,
  onUpgradePlotSoil,
  onCraftAnimalFeed,
  onDeliverContract,
  onCreateAuction,
  onBidAuction,
  onSelectSpecialty,
  onCollectByproduct,
  onSendToSlaughterhouse,
  onCookCombo,
  onCollectAll,
  onUseFertilizer,
  onInstantDiamondFinish,
  onUpgradeBuilding,
  onBuyItem,
  onBuySeed,
  onBuyBabyAnimal,
  onSellToNpc,
  onListCoupleMarket,
  onBuyCoupleMarket,
  onClaimQuest,
  onClaimAchievement,
  onActivateInvis,
  onEnterRaidMode,
  onSteal,
  onRemoveDecoration,
  onRemoveStructure,
  onContributeWedding,
  onHoldWedding,
  onReplayWedding,
  onSaveWeddingSettings,
  onUpgradeWeddingRing,
  onHostWeddingParty,
  onHelpPartnerPlot,
  onHelpPartnerAnimal,
  onContributeBanhChung,
  onStokeBanhChung,
  onClaimBanhChung,
  onCraftFirework,
  onLaunchCraftedFirework,
  onBoostConstruction,
  onHireWorker,
  onUpdateWorkerPlan,
  onHireStaff,
  onFireStaff,
  onRefreshCandidates,
  onUpgradeOffice,
  onExpandMap,
  onBuyPlot,
  onSelectBusinessModel,
  onUpdateBusinessPlan,
  onSellToBuyer,
  onAcceptSupplyContract,
  onDeliverSupplyContract,
  onCancelSupplyContract,
  onAcceptSpecialOrder,
  onDeclineSpecialOrder,
  onCompleteSpecialOrder,
  onRefreshDailyOrders,
  onMarkMailsRead,
  onResetToLevel0,
  onRefreshCloud,
}: HayDayFloatingPanelsProps) {
  const [shopTab, setShopTab] = useState<'buy' | 'npc' | 'couple' | 'contracts' | 'auctions'>('buy');
  const [buyFilter, setBuyFilter] = useState<'all' | 'seeds' | 'animals' | 'supplies'>('all');
  const [questTab, setQuestTab] = useState<'main' | 'daily'>('main');
  const [buildTab, setBuildTab] = useState<'place' | 'upgrade'>('place');
  const [coopTab, setCoopTab] = useState<'banh_chung' | 'firework'>('banh_chung');
  const [mgrTab, setMgrTab] = useState<'staff' | 'strategy' | 'buyers'>('staff');
  const [mailTab, setMailTab] = useState<'orders' | 'inbox'>('orders');
  const [selectedBuyerId, setSelectedBuyerId] = useState<string>('mai');
  const [planDraft, setPlanDraft] = useState<BusinessPlan>(() => ({
    primaryCropId: myFarm.businessPlan?.primaryCropId || 'sticky_rice',
    primaryRatioPct: myFarm.businessPlan?.primaryRatioPct || 60,
    secondaryCropId: myFarm.businessPlan?.secondaryCropId || 'wheat',
    minFeedReserve: myFarm.businessPlan?.minFeedReserve || 6,
    preferredBuyerId: myFarm.businessPlan?.preferredBuyerId || 'mai',
    maxBudgetPerCycle: myFarm.businessPlan?.maxBudgetPerCycle || 120,
    minSellPrice: myFarm.businessPlan?.minSellPrice || 25,
    autoSellLimit: myFarm.businessPlan?.autoSellLimit || 5,
  }));
  const [modeDraft, setModeDraft] = useState<AutomationMode>(() => myFarm.automationMode || 'manual');
  const [confirmReset, setConfirmReset] = useState(false);
  const [draft, setDraft] = useState({ goodId: '', qty: 1, priceEach: 50 });
  const [auctionDraft, setAuctionDraft] = useState({ goodId: '', qty: 1, startPrice: 80 });
  const [selectedWorkerCrop, setSelectedWorkerCrop] = useState(() => myFarm.worker?.autoCropId || 'sticky_rice');
  const [invCategory, setInvCategory] = useState<'all' | 'seeds' | 'produce' | 'crafted'>('all');
  const [selectedSlotKey, setSelectedSlotKey] = useState<string>('');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>('sticky_rice_corn');
  const [showWhHelp, setShowWhHelp] = useState(false);
  const [showTxLog, setShowTxLog] = useState(false);
  const [weddingThemeDraft, setWeddingThemeDraft] = useState<WeddingThemeId>(() => world.wedding?.theme || 'royal_red');
  const [vowDraft, setVowDraft] = useState(() =>
    myRole === 'boy' ? world.wedding?.boyVow || '' : world.wedding?.girlVow || ''
  );

  const inventoryEntries = Object.entries(myFarm.inventory || {}).filter(([, q]) => Number(q) > 0);
  const maxStorage = getWarehouseCapacity(myFarm.level, myFarm.buildings?.house, myFarm.placedStructures, nowMs, myFarm.landTier || 0);
  const usedStorage = getInventoryTotalUnits(myFarm.inventory);
  const inflationMult = getInflationMultiplier(myFarm, nowMs);
  const marketCond = getMarketCondition(nowMs);
  const upkeepCost = getFarmUpkeepCost(myFarm);

  const getNpcPrice = (goodId: string) => {
    const info = getFarmGoodInfo(goodId);
    const isHot = (world.hotDemands || []).includes(goodId);
    const meatBonus =
      info.kind === 'meat' || info.kind === 'combo'
        ? getMeatPriceBonusMultiplier(myFarm.buildings?.slaughterhouse)
        : 1;
    return Math.max(1, Math.round(info.sellPrice * (isHot ? 1.4 : 1) * meatBonus * marketCond.sellMult));
  };

  const renderContextBody = () => {
    if (!contextTarget || contextTarget.type === 'ground' || contextTarget.type === 'landmark') return null;

    if (contextTarget.type === 'structure' && !isVisiting) {
      const cfg = FARM_STRUCTURES[contextTarget.structureId as keyof typeof FARM_STRUCTURES];
      return (
        <div className="space-y-2.5 text-center">
          <div className="flex justify-center">
            <FarmSpriteIcon id={(cfg?.spriteId || 'cay') as FarmSpriteId} className="w-16 h-16" />
          </div>
          <h4 className="font-serif font-bold text-amber-950">{cfg?.name || 'Công Trình'}</h4>
          <p className="text-xs text-slate-600">{cfg?.benefit}</p>
          {contextTarget.structureId === 'shop_stall' && (
            <button
              type="button"
              onClick={() => {
                onCloseContext();
                onOpenPanel('shop');
              }}
              className="w-full py-2 rounded-xl bg-amber-500 text-white text-xs font-black cursor-pointer"
            >
              🏪 Mở Cửa Hàng &amp; Chợ
            </button>
          )}
          {(contextTarget.structureId === 'tool_shed' || contextTarget.structureId === 'silo' || contextTarget.structureId === 'bakery') && (
            <button
              type="button"
              onClick={() => {
                onCloseContext();
                onOpenPanel('warehouse');
              }}
              className="w-full py-2 rounded-xl bg-rose-500 text-white text-xs font-black cursor-pointer"
            >
              {contextTarget.structureId === 'bakery' ? '🥐 Mở Bếp & Làm Bánh' : '📦 Mở Kho Đồ'}
            </button>
          )}
          {contextTarget.structureId === 'mailbox' && (
            <button
              type="button"
              onClick={() => {
                onCloseContext();
                onOpenPanel('mailbox');
              }}
              className="w-full py-2 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer"
            >
              💌 Mở Hòm Thư &amp; Đơn Đặt Hàng
            </button>
          )}
          {(contextTarget.structureId === 'banh_chung_pot' || contextTarget.structureId === 'firework_workshop') && (
            <button
              type="button"
              onClick={() => {
                onCloseContext();
                setCoopTab(contextTarget.structureId === 'firework_workshop' ? 'firework' : 'banh_chung');
                onOpenPanel('coop_tet');
              }}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 text-white text-xs font-black cursor-pointer"
            >
              {contextTarget.structureId === 'firework_workshop'
                ? '🧨 Mở Xưởng Chế Pháo Tết'
                : '🍲 Mở Nồi Bánh Chưng Đôi Ta'}
            </button>
          )}
          {contextTarget.structureId === 'love_gate' && (
            <div className="space-y-1.5">
              {world.wedding?.married && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseContext();
                    onReplayWedding?.();
                  }}
                  className="w-full py-2 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white text-xs font-black cursor-pointer"
                >
                  🎬 Xem Lại Nghi Thức Thành Thân
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onCloseContext();
                  onOpenPanel('wedding');
                }}
                className="w-full py-2 rounded-xl bg-pink-500 text-white text-xs font-black cursor-pointer"
              >
                💒 Mở Lễ Đường Thành Thân
              </button>
            </div>
          )}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onCloseContext();
                onSetTool({ kind: 'move_structure', uid: contextTarget.uid, structureId: contextTarget.structureId });
              }}
              className="py-2 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 text-xs font-extrabold cursor-pointer"
            >
              🔄 Dời Chỗ
            </button>
            <button
              type="button"
              onClick={() => onRemoveStructure?.(contextTarget.uid)}
              className="py-2 rounded-xl bg-rose-100 text-rose-800 border border-rose-200 text-xs font-extrabold cursor-pointer"
            >
              💥 Thu hồi
            </button>
          </div>
        </div>
      );
    }

    if (contextTarget.type === 'decoration' && !isVisiting) {
      const dec = FARM_DECORATIONS[contextTarget.decoId as keyof typeof FARM_DECORATIONS];
      return (
        <div className="space-y-3 text-center">
          <div className="text-4xl">{dec?.icon || '🌸'}</div>
          <h4 className="font-serif font-bold text-amber-950">{dec?.name || 'Đồ Trang Trí'}</h4>
          <button
            type="button"
            onClick={() => onRemoveDecoration(contextTarget.uid)}
            className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Dỡ bỏ (+{Math.round((dec?.costGold || 40) * 0.5)}💰)
          </button>
        </div>
      );
    }

    if (isVisiting) {
      if (contextTarget.type === 'plot') {
        const plot = activeFarm.plots?.[contextTarget.index];
        const cfg = plot?.cropId ? FARM_CROPS[plot.cropId as keyof typeof FARM_CROPS] : null;
        const prog = getPlotProgress(plot, nowMs);
        return (
          <div className="space-y-3 text-center">
            <div className="text-4xl">{cfg ? cfg.icon : '🟫'}</div>
            <h4 className="font-serif font-bold text-amber-950">
              {cfg ? `${cfg.name} nhà ${partnerName}` : 'Luống đất trống'}
            </h4>
            {cfg && prog.ready ? (
              <>
                <p className="text-xs text-emerald-700 font-bold">
                  {(activeFarm.level || 0) < MIN_PVP_LEVEL
                    ? `🛡️ Nhà ${partnerName} đang có Bùa Tân Thủ Lv.${activeFarm.level || 0}!`
                    : isStealthActive
                    ? '🫥 Đang Tàng Hình — hái trộm an toàn 100%!'
                    : activeFarm.guardActive
                    ? '⚠️ Có 🐕 Chó Canh Vườn!'
                    : 'Sẵn sàng để hái trộm!'}
                </p>
                <button
                  type="button"
                  onClick={() => onSteal('plot', contextTarget.index)}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-rose-600 text-white text-xs font-black shadow cursor-pointer"
                >
                  🥷 Chôm Ngay {cfg.icon} {cfg.name}!
                </button>
              </>
            ) : cfg ? (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-600">
                  Còn <strong>{prog.remainingSec}s</strong> mới chín.
                </p>
                <button
                  type="button"
                  onClick={() => onHelpPartnerPlot?.(contextTarget.index)}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-emerald-500 text-white text-xs font-black shadow cursor-pointer"
                >
                  💧 Tưới Cây Hộ {partnerName} (+15💰 &amp; +10💖 Ăn Ý)
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-600">Chưa trồng cây trên ô này.</p>
            )}
          </div>
        );
      }

      if (contextTarget.type === 'animal') {
        const slot = activeFarm.animals?.[contextTarget.index];
        const cfg = slot?.animalId ? FARM_ANIMALS[slot.animalId as keyof typeof FARM_ANIMALS] : null;
        const prog = getAnimalProgress(slot, nowMs);
        return (
          <div className="space-y-3 text-center">
            <div className="text-4xl">{cfg ? cfg.icon : '🛖'}</div>
            <h4 className="font-serif font-bold text-amber-950">
              {cfg ? `${cfg.name} nhà ${partnerName}` : 'Chuồng trống'}
            </h4>
            {cfg ? (
              <div className="space-y-2">
                {prog.mature && (
                  <button
                    type="button"
                    onClick={() => onSteal('animal', contextTarget.index)}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-rose-600 text-white text-xs font-black shadow cursor-pointer"
                  >
                    🥷 Cuỗm Thành Phẩm Ngay!
                  </button>
                )}
                {(prog.hungry || !prog.mature) && (
                  <button
                    type="button"
                    onClick={() => onHelpPartnerAnimal?.(contextTarget.index)}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-white text-xs font-black shadow cursor-pointer"
                  >
                    🌽 Cho Ăn &amp; Chăm Hộ (10💰 • +15💰 &amp; +12💖)
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Chưa có vật nuôi trong chuồng.</p>
            )}
          </div>
        );
      }

      if (contextTarget.type === 'building' && contextTarget.id === 'slaughterhouse') {
        const readyMeats = (activeFarm.slaughterQueue || []).filter((q) => q.readyAt <= nowMs).length;
        return (
          <div className="space-y-3 text-center">
            <div className="text-4xl">🔪</div>
            <h4 className="font-serif font-bold text-amber-950">Lò Mổ Nhà {partnerName}</h4>
            {readyMeats > 0 ? (
              <button
                type="button"
                onClick={() => onSteal('slaughterhouse', 0)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-red-600 text-white text-xs font-black cursor-pointer"
              >
                🫥 Chôm Thịt Đã Nấu ({readyMeats})!
              </button>
            ) : (
              <p className="text-xs text-slate-500">Chưa có món nấu xong để chôm.</p>
            )}
          </div>
        );
      }

      return (
        <p className="text-xs text-center text-slate-600 py-2">
          Đang thăm nhà <strong>{partnerName}</strong>. Chạm vào cây chín, chuồng thú hoặc Lò Mổ!
        </p>
      );
    }

    // NHÀ MÌNH
    if (contextTarget.type === 'plot') {
      const idx = contextTarget.index;
      const unlocked = getUnlockedPlotCount(myFarm.buildings?.house, myFarm.level, myFarm.landTier || 0, myFarm.extraPlotsBought || 0);
      if (idx >= unlocked) {
        const nextCost = getNextPlotCost(unlocked);
        return (
          <div className="space-y-3 text-center">
            <div className="text-3xl">🟫</div>
            <h4 className="font-serif font-bold text-amber-950">Ô Đất {idx + 1} Chưa Sở Hữu</h4>
            <p className="text-xs text-slate-600">
              Mua thêm ô đất mới để đặt lên bản đồ.
            </p>
            <button
              type="button"
              onClick={() => onBuyPlot?.()}
              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
            >
              🟫 Mua &amp; Đặt Ô Mới ({nextCost}💰)
            </button>
          </div>
        );
      }
      const plot = myFarm.plots?.[idx];
      if (!plot?.cropId) {
        const ownedSeedsList = Object.values(FARM_CROPS).filter(
          (c) => (myFarm.items?.[`seed_${c.id}`] || 0) > 0
        );
        return (
          <div className="space-y-2.5">
            <h4 className="font-serif font-bold text-amber-950 text-sm text-center">🌱 Ô Đất Trống {idx + 1}</h4>
            {ownedSeedsList.length === 0 ? (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-2">
                <p className="text-xs font-bold text-amber-900">Kho hết Hạt Giống.</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onCloseContext();
                      setShopTab('buy');
                      setBuyFilter('seeds');
                      onOpenPanel('shop');
                    }}
                    className="py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer"
                  >
                    🛒 Mua Hạt Giống
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCloseContext();
                      onOpenPanel('warehouse');
                    }}
                    className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                  >
                    📦 Mở Kho
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-[11px] font-bold text-emerald-800 text-center">Hạt trong Kho:</p>
                <div className="space-y-1.5 max-h-[42vh] overflow-y-auto">
                  {ownedSeedsList.map((c) => {
                    const count = myFarm.items?.[`seed_${c.id}`] || 0;
                    const lockedLv = (myFarm.level || 0) < (c.minLevel || 0);
                    const lockedGarden = (myFarm.buildings?.garden || 1) < c.minGardenLv;
                    const locked = lockedLv || lockedGarden;
                    return (
                      <div
                        key={c.id}
                        className={`p-2 rounded-xl border-2 flex items-center justify-between gap-2 ${
                          locked ? 'bg-slate-100 border-slate-200 opacity-60' : 'bg-emerald-50 border-emerald-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xl">{c.icon}</span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-800 truncate">
                              {c.name} <span className="text-emerald-700">(x{count})</span>
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {lockedLv ? `Mở Lv.${c.minLevel}` : `${formatDurationSec(c.growSeconds)} • +${c.exp}XP`}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => onPlantCrop(idx, c.id)}
                            className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-black cursor-pointer"
                          >
                            Gieo 1
                          </button>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => {
                              onCloseContext();
                              onSetTool({ kind: 'plant', cropId: c.id });
                            }}
                            className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10.5px] font-black cursor-pointer"
                          >
                            ✋ Cầm
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onCloseContext();
                    setShopTab('buy');
                    setBuyFilter('seeds');
                    onOpenPanel('shop');
                  }}
                  className="w-full py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold cursor-pointer"
                >
                  🛒 Mua Thêm Hạt Ở Cửa Hàng
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                onCloseContext();
                onSetTool({ kind: 'move_plot', plotIndex: idx });
              }}
              className="w-full py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-xs font-extrabold cursor-pointer"
            >
              🔄 Dời Ô Đất {idx + 1}
            </button>
          </div>
        );
      }
      const cfg = FARM_CROPS[plot.cropId as keyof typeof FARM_CROPS];
      const prog = getPlotProgress(plot, nowMs);
      return (
        <div className="space-y-3 text-center">
          <div className="text-4xl">{cfg?.icon}</div>
          <h4 className="font-serif font-bold text-amber-950">{cfg?.name}</h4>
          <div className="text-[10.5px] font-bold text-emerald-700">
            Đất Lv.{plot.soilLv || 1}{(plot.soilLv || 1) >= 2 ? ' (Màu mỡ +Hảo Hạng)' : ''}
            {plot.watered ? ' • 💧 Đã tưới ẩm' : ''}
          </div>
          <div className="w-full h-3 bg-amber-100 rounded-full overflow-hidden border border-amber-300">
            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${Math.round(prog.pct * 100)}%` }} />
          </div>
          {prog.ready ? (
            <button
              type="button"
              onClick={() => onHarvestPlot(idx)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-b from-amber-400 to-orange-600 text-white text-xs font-black shadow cursor-pointer"
            >
              🌾 Thu Hoạch Ngay!
            </button>
          ) : (
            <div className="grid grid-cols-1 gap-1.5">
              <p className="text-xs text-slate-600">Chín sau {formatDurationSec(prog.remainingSec)}</p>
              {!plot.watered && (
                <button
                  type="button"
                  onClick={() => onWaterPlot?.(idx)}
                  className="w-full py-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-xs font-black cursor-pointer"
                >
                  💧 Tưới Nước (-15% TG • +Chất Lượng)
                </button>
              )}
              {(plot.soilLv || 1) < 2 && (
                <button
                  type="button"
                  onClick={() => onUpgradePlotSoil?.(idx)}
                  className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer"
                >
                  🪨 Cải Tạo Đất Lv.2 (50💰)
                </button>
              )}
              <button
                type="button"
                onClick={() => onUseFertilizer('plot', idx)}
                className="w-full py-2 rounded-xl bg-sky-500 text-white text-xs font-black cursor-pointer"
              >
                ⚡ Tăng Tốc 50% ({myFarm.items?.fertilizer || 0})
              </button>
              <button
                type="button"
                onClick={() => onInstantDiamondFinish('plot', idx)}
                className="w-full py-2 rounded-xl bg-cyan-600 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
              >
                <Gem className="w-3.5 h-3.5" /> Chín Tức Thì (1 💎)
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              onCloseContext();
              onSetTool({ kind: 'move_plot', plotIndex: idx });
            }}
            className="w-full py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-xs font-extrabold cursor-pointer"
          >
            🔄 Dời Ô Đất Này
          </button>
        </div>
      );
    }

    if (contextTarget.type === 'animal') {
      const idx = contextTarget.index;
      const unlocked = getUnlockedBarnCount(myFarm.buildings?.barn, myFarm.level, myFarm.landTier || 0);
      if (idx >= unlocked) {
        return (
          <div className="space-y-3 text-center">
            <div className="text-3xl">🔒</div>
            <h4 className="font-serif font-bold text-amber-950">Chuồng {idx + 1} Đang Khóa</h4>
            <p className="text-xs text-slate-600">Nâng cấp để mở thêm chuồng.</p>
            <button
              type="button"
              onClick={() => {
                onCloseContext();
                onOpenPanel('build');
              }}
              className="w-full py-2 rounded-xl bg-amber-500 text-white text-xs font-black cursor-pointer"
            >
              🏗️ Nâng Cấp Chuồng
            </button>
          </div>
        );
      }
      const slot = myFarm.animals?.[idx];
      if (!slot?.animalId) {
        const ownedBabiesList = Object.values(FARM_ANIMALS).filter(
          (a) => (myFarm.items?.[`baby_${a.id}`] || 0) > 0
        );
        return (
          <div className="space-y-2.5">
            <h4 className="font-serif font-bold text-amber-950 text-sm text-center">🛖 Chuồng Trống {idx + 1}</h4>
            {ownedBabiesList.length === 0 ? (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-2">
                <p className="text-xs font-bold text-amber-900">Kho hết Con Giống.</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onCloseContext();
                      setShopTab('buy');
                      setBuyFilter('animals');
                      onOpenPanel('shop');
                    }}
                    className="py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer"
                  >
                    🛒 Mua Con Giống
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCloseContext();
                      onChangeWarehouseTab?.('barn');
                      onOpenPanel('warehouse');
                    }}
                    className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                  >
                    📦 Mở Kho Chuồng
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-[11px] font-bold text-amber-800 text-center">Thú giống trong Kho:</p>
                <div className="space-y-1.5 max-h-[42vh] overflow-y-auto">
                  {ownedBabiesList.map((a) => {
                    const count = myFarm.items?.[`baby_${a.id}`] || 0;
                    const lockedLv = (myFarm.level || 0) < (a.minLevel || 1);
                    const lockedBarn = (myFarm.buildings?.barn || 1) < a.minBarnLv;
                    const locked = lockedLv || lockedBarn;
                    return (
                      <div
                        key={a.id}
                        className={`p-2 rounded-xl border-2 flex items-center justify-between gap-2 ${
                          locked ? 'bg-slate-100 border-slate-200 opacity-60' : 'bg-amber-50 border-amber-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xl">{a.icon}</span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-800 truncate">
                              {a.name} <span className="text-amber-700">(x{count})</span>
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {lockedLv ? `Mở Lv.${a.minLevel}` : `${a.byproductIcon} ${a.byproductName}`}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => onRaiseAnimal(idx, a.id)}
                            className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10.5px] font-black cursor-pointer"
                          >
                            Thả 1
                          </button>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => {
                              onCloseContext();
                              onSetTool({ kind: 'animal', animalId: a.id });
                            }}
                            className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-black cursor-pointer"
                          >
                            ✋ Cầm
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onCloseContext();
                    setShopTab('buy');
                    setBuyFilter('animals');
                    onOpenPanel('shop');
                  }}
                  className="w-full py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold cursor-pointer"
                >
                  🛒 Mua Thêm Con Giống Ở Cửa Hàng
                </button>
              </>
            )}
          </div>
        );
      }
      const cfg = FARM_ANIMALS[slot.animalId as keyof typeof FARM_ANIMALS];
      const meat = FARM_PRODUCTS[cfg.slaughterProductId as keyof typeof FARM_PRODUCTS];
      const prog = getAnimalProgress(slot, nowMs);
      return (
        <div className="space-y-3 text-center">
          <div className="text-4xl">{cfg.icon}</div>
          <h4 className="font-serif font-bold text-amber-950">{cfg.name}</h4>
          {prog.hungry ? (
            <div className="space-y-2">
              <p className="text-xs font-bold text-amber-700">
                🌽 {cfg.name} đang đói và tạm dừng sản xuất! Hãy cho ăn để tiếp tục đẻ {cfg.byproductName}.
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => onFeedAnimal?.(idx, 'corn')}
                  className="py-2 rounded-xl bg-amber-500 text-white text-[11px] font-black cursor-pointer"
                >
                  🌽 Ngô
                </button>
                <button
                  type="button"
                  onClick={() => onFeedAnimal?.(idx, 'pack')}
                  className="py-2 rounded-xl bg-lime-600 text-white text-[11px] font-black cursor-pointer"
                >
                  🥣 Cám ({myFarm.items?.animal_feed_pack || 0})
                </button>
                <button
                  type="button"
                  onClick={() => onFeedAnimal?.(idx, 'gold')}
                  className="py-2 rounded-xl bg-emerald-600 text-white text-[11px] font-black cursor-pointer"
                >
                  💰 {cfg.feedCostGold || 12}g
                </button>
              </div>
              {onFeedAllAnimals && (
                <button
                  type="button"
                  onClick={onFeedAllAnimals}
                  className="w-full py-2 rounded-xl bg-lime-700 hover:bg-lime-800 text-white text-xs font-black cursor-pointer"
                >
                  🌽 Cho Ăn Tất Cả Thú Đói Trong Chuồng
                </button>
              )}
              <button
                type="button"
                onClick={() => onSendToSlaughterhouse(idx)}
                className="w-full py-2 rounded-xl bg-red-600 text-white text-xs font-black cursor-pointer"
              >
                🔪 Đưa Vào Lò Mổ → {meat?.icon} {meat?.name}
              </button>
            </div>
          ) : prog.mature ? (
            <div className="space-y-2">
              {'meatOnly' in cfg && cfg.meatOnly ? (
                <>
                  <p className="text-[10.5px] font-bold text-rose-700 bg-rose-50 p-2 rounded-xl border border-rose-200">
                    🐷 Heo lấy thịt: khi thu hoạch thịt hoặc đưa vào Lò Mổ sẽ xuất chuồng &amp; trống ô nuôi mới!
                  </p>
                  <button
                    type="button"
                    onClick={() => onCollectByproduct(idx)}
                    className="w-full py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black cursor-pointer"
                  >
                    🥩 Thu {cfg.byproductName} (Xuất Chuồng)
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={!prog.byproductReady}
                  onClick={() => onCollectByproduct(idx)}
                  className={`w-full py-2 rounded-xl text-xs font-black ${
                    prog.byproductReady
                      ? 'bg-sky-500 text-white cursor-pointer'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {prog.byproductReady
                    ? `${cfg.byproductIcon} Thu ${cfg.byproductName}`
                    : `⏳ Hồi sau ${formatDurationSec(prog.byproductWaitSec)}`}
                </button>
              )}
              <button
                type="button"
                onClick={() => onSendToSlaughterhouse(idx)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 text-white text-xs font-black shadow cursor-pointer"
              >
                🔪 Đưa Vào Lò Mổ → {meat?.icon} {meat?.name}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-slate-600">Lớn sau {formatDurationSec(prog.remainingSec)}</p>
              <button
                type="button"
                onClick={() => onUseFertilizer('animal', idx)}
                className="w-full py-2 rounded-xl bg-sky-500 text-white text-xs font-black cursor-pointer"
              >
                ⚡ Tăng Tốc 50%
              </button>
              <button
                type="button"
                onClick={() => onInstantDiamondFinish('animal', idx)}
                className="w-full py-2 rounded-xl bg-cyan-600 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
              >
                <Gem className="w-3.5 h-3.5" /> Lớn Tức Thì (1 💎)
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
        <div className="space-y-2.5 text-center">
          <div className="text-4xl">{cfg.icon}</div>
          <h4 className="font-serif font-bold text-amber-950">
            {cfg.name} (Lv.{curLv}/{cfg.maxLevel})
          </h4>
          <p className="text-xs font-bold text-rose-600">{cfg.levelNames[curLv - 1]}</p>
          <p className="text-xs text-slate-600">{cfg.benefits[curLv - 1]}</p>
          {curLv < cfg.maxLevel && (
            <button
              type="button"
              onClick={() => onUpgradeBuilding(cfg.id as BuildingKey)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-b from-amber-400 to-orange-600 text-white text-xs font-black shadow cursor-pointer"
            >
              ⬆️ Nâng Lv.{curLv + 1} ({nextCost}💰 • ⏱️ {curLv * 60}s)
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onCloseContext();
              onSetTool({ kind: 'move_building', buildingId: cfg.id as BuildingKey });
            }}
            className="w-full py-2 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1"
          >
            <Hammer className="w-3.5 h-3.5" /> Dời Vị Trí Trên Bản Đồ
          </button>
          {cfg.id === 'slaughterhouse' && (
            <button
              type="button"
              onClick={() => {
                onCloseContext();
                onOpenPanel('warehouse');
              }}
              className="w-full py-2 rounded-xl bg-rose-100 text-rose-800 text-xs font-extrabold cursor-pointer"
            >
              🔪 Mở Bếp & Khay Chế Biến
            </button>
          )}
        </div>
      );
    }

    if (contextTarget.type === 'construction') {
      const totalMs = Math.max(1, contextTarget.readyAt - contextTarget.startedAt);
      const elapsedMs = Math.max(0, nowMs - contextTarget.startedAt);
      const pct = Math.min(100, Math.round((elapsedMs / totalMs) * 100));
      const remSec = Math.max(0, Math.ceil((contextTarget.readyAt - nowMs) / 1000));
      return (
        <div className="space-y-3 text-center">
          <div className="text-4xl animate-bounce">🏗️</div>
          <h4 className="font-serif font-bold text-amber-950">🚧 Công Trường Đang Thi Công</h4>
          <p className="text-xs font-extrabold text-rose-700">{contextTarget.name}</p>
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-bold text-slate-600">
              <span>Tiến độ hoàn thiện</span>
              <span>{remSec > 0 ? `Còn ${remSec}s (${pct}%)` : 'Đã xong!'}</span>
            </div>
            <div className="w-full h-3 rounded-full bg-amber-100 border border-amber-300 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
          {remSec > 0 && (
            <div className="space-y-1.5 pt-1">
              <button
                type="button"
                onClick={() => onBoostConstruction?.(contextTarget, 'gold')}
                className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer"
              >
                🔨 Tăng Tốc Thi Công (-20s • 15💰)
              </button>
              <button
                type="button"
                onClick={() => onBoostConstruction?.(contextTarget, 'diamond')}
                className="w-full py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
              >
                <Gem className="w-3.5 h-3.5" /> Hoàn Thành Ngay (1 💎)
              </button>
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  const modalContent = (
    <>
      {contextTarget && contextTarget.type !== 'ground' && contextTarget.type !== 'landmark' && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
          onClick={onCloseContext}
        >
          <div
            className="bg-[#fffdf5] w-full max-w-xs rounded-3xl p-4 shadow-2xl border-4 border-[#b45309] relative animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onCloseContext}
              className="absolute top-3 right-3 w-7 h-7 rounded-full bg-amber-100 hover:bg-rose-100 text-amber-900 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {renderContextBody()}
          </div>
        </div>
      )}

      {activePanel && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={onClosePanel}
        >
          <div
            className="bg-[#fffdf5] w-full max-w-lg max-h-[84dvh] rounded-3xl shadow-2xl border-4 border-[#b45309] flex flex-col overflow-hidden animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 px-4 py-3 border-b-2 border-amber-200 flex items-center justify-between bg-gradient-to-r from-amber-100 via-yellow-50 to-amber-100">
              <div className="font-serif font-extrabold text-amber-950 text-sm sm:text-base flex items-center gap-2">
                {activePanel === 'warehouse' && <><FarmSpriteIcon id="ruong" className="w-5 h-5" /><span>Kho Thóc &amp; Lò Mổ Chế Biến</span></>}
                {activePanel === 'shop' && <><FarmSpriteIcon id="cua_hang" className="w-5 h-5" /><span>Cửa Hàng &amp; Chợ Giao Thương</span></>}
                {activePanel === 'build' && <><FarmSpriteIcon id="nong_cu" className="w-5 h-5" /><span>Xây Nhà &amp; Sắp Xếp Bản Đồ</span></>}
                {activePanel === 'quests' && <><FarmSpriteIcon id="hom_thu" className="w-5 h-5" /><span>Nhiệm Vụ Nông Trại</span></>}
                {activePanel === 'achievements' && <><FarmSpriteIcon id="hu_vang" className="w-5 h-5" /><span>Bảng Vàng Thành Tựu</span></>}
                {activePanel === 'wedding' && <><Heart className="w-5 h-5 text-rose-500 fill-rose-500" /><span>Lễ Thành Thân Đôi Ta</span></>}
                {activePanel === 'coop_tet' && <><FarmSpriteIcon id="mam_co_tet" className="w-5 h-5" /><span>Hội Xuân Co-op Đôi Ta</span></>}
                {activePanel === 'workers' && <><FarmSpriteIcon id="nam" className="w-5 h-5" /><span>Thuê Nông Dân &amp; Kinh Doanh</span></>}
                {activePanel === 'mailbox' && <><FarmSpriteIcon id="hom_thu" className="w-5 h-5" /><span>Hòm Thư &amp; Đơn Đặt Hàng VIP</span></>}
                {activePanel === 'raids' && <><FarmSpriteIcon id="ao_phu_thuy" className="w-5 h-5" /><span>Đột Nhập &amp; Phòng Thủ</span></>}
              </div>
              <div className="flex items-center gap-1.5">
                {activePanel === 'warehouse' && (
                  <button
                    type="button"
                    title="Hướng dẫn nhanh"
                    onClick={() => setShowWhHelp((v) => !v)}
                    className={`w-8 h-8 rounded-full border-2 font-black text-xs flex items-center justify-center cursor-pointer ${
                      showWhHelp
                        ? 'bg-amber-500 border-amber-700 text-white'
                        : 'bg-amber-100 hover:bg-amber-200 border-amber-400 text-amber-900'
                    }`}
                  >
                    ?
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClosePanel}
                  className="w-8 h-8 rounded-full bg-white hover:bg-rose-100 text-amber-950 border-2 border-amber-400 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {activePanel === 'warehouse' && showWhHelp && (
              <div className="shrink-0 px-3 py-2 bg-slate-900 text-amber-100 text-[11px] font-semibold flex items-center justify-between gap-2 border-b border-amber-700">
                <span>Chạm ô xem chi tiết • Chọn công thức để chế • Giống bấm Cầm rồi chạm sân.</span>
                <button type="button" onClick={() => setShowWhHelp(false)} className="text-amber-300 font-black cursor-pointer shrink-0">✕</button>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              {activePanel === 'warehouse' && (() => {
                const unlockedP = getUnlockedPlotCount(myFarm.buildings?.house, myFarm.level, myFarm.landTier || 0, myFarm.extraPlotsBought || 0);
                const unlockedB = getUnlockedBarnCount(myFarm.buildings?.barn, myFarm.level, myFarm.landTier || 0);
                const hasBarnBuilt = (myFarm.placedStructures || []).some(
                  (s) => s.structureId === 'barn' && (!s.buildReadyAt || s.buildReadyAt <= nowMs)
                );
                const activePlots = (myFarm.plots || []).slice(0, unlockedP);
                const activeAnimals = hasBarnBuilt ? (myFarm.animals || []).slice(0, unlockedB) : [];
                const hungryInBarn = activeAnimals.filter((a) => a.animalId && getAnimalProgress(a, nowMs).hungry).length;
                const houseCfg = BUILDING_CONFIGS.house;
                const barnCfg = BUILDING_CONFIGS.barn;
                const slgCfg = BUILDING_CONFIGS.slaughterhouse;
                const houseLv = myFarm.buildings?.house || 1;
                const barnLv = myFarm.buildings?.barn || 1;
                const slgLv = myFarm.buildings?.slaughterhouse || 1;

                const renderBuildingMgmtBar = (bKey: BuildingKey, cfg: typeof houseCfg, curLv: number) => (
                  <div className="px-2.5 py-2 rounded-2xl bg-amber-50 border border-amber-300 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span className="text-base">{cfg.icon}</span>
                      <span className="text-xs font-extrabold text-amber-950 truncate">{cfg.name} Lv.{curLv}/{cfg.maxLevel}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {curLv < cfg.maxLevel && (
                        <button
                          type="button"
                          onClick={() => onUpgradeBuilding(bKey)}
                          className="px-2 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[10.5px] font-black cursor-pointer"
                        >
                          ⬆️ {cfg.upgradeCosts[curLv]}💰
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onClosePanel();
                          onSetTool({ kind: 'move_building', buildingId: bKey });
                        }}
                        className="px-2 py-1 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 text-[10.5px] font-extrabold cursor-pointer"
                      >
                        🔄 Dời
                      </button>
                    </div>
                  </div>
                );

                type CompactSlotItem = {
                  slotKey: string;
                  category: 'seeds' | 'produce' | 'crafted';
                  kind: 'seed' | 'baby' | 'good' | 'supply';
                  id: string;
                  name: string;
                  count: number;
                  icon: string;
                  spriteId?: FarmSpriteId;
                  sellPrice?: number;
                  fine?: number;
                  premium?: number;
                };

                const allSlots: CompactSlotItem[] = [];
                Object.values(FARM_CROPS).forEach((c) => {
                  const qty = myFarm.items?.[`seed_${c.id}`] || 0;
                  if (qty > 0) {
                    allSlots.push({
                      slotKey: `seed_${c.id}`,
                      category: 'seeds',
                      kind: 'seed',
                      id: c.id,
                      name: `Hạt ${c.name}`,
                      count: qty,
                      icon: c.icon,
                      spriteId: getCropSpriteById(c.id),
                    });
                  }
                });
                Object.values(FARM_ANIMALS).forEach((a) => {
                  const qty = myFarm.items?.[`baby_${a.id}`] || 0;
                  if (qty > 0) {
                    allSlots.push({
                      slotKey: `baby_${a.id}`,
                      category: 'seeds',
                      kind: 'baby',
                      id: a.id,
                      name: `${a.name} giống`,
                      count: qty,
                      icon: a.icon,
                      spriteId: getAnimalSpriteById(a.id),
                    });
                  }
                });
                inventoryEntries.forEach(([gid, rawQty]) => {
                  const qty = Number(rawQty);
                  const info = getFarmGoodInfo(gid);
                  const qs = myFarm.qualityStock?.[gid];
                  const isCrafted = info.kind === 'combo';
                  const cropSp = FARM_CROPS[gid as keyof typeof FARM_CROPS] ? getCropSpriteById(gid) : undefined;
                  allSlots.push({
                    slotKey: `good_${gid}`,
                    category: isCrafted ? 'crafted' : 'produce',
                    kind: 'good',
                    id: gid,
                    name: info.name,
                    count: qty,
                    icon: info.icon,
                    spriteId: cropSp,
                    sellPrice: info.sellPrice,
                    fine: qs?.fine || 0,
                    premium: qs?.premium || 0,
                  });
                });
                Object.entries(myFarm.items || {}).forEach(([iid, rawQty]) => {
                  const qty = Number(rawQty);
                  if (qty <= 0 || iid.startsWith('seed_') || iid.startsWith('baby_')) return;
                  const fItem = FARM_ITEMS[iid as keyof typeof FARM_ITEMS];
                  const fwRec = FIREWORK_RECIPES[iid as keyof typeof FIREWORK_RECIPES];
                  const supplySp: Record<string, FarmSpriteId> = {
                    fertilizer: 'nong_cu',
                    invis_cloak: 'ao_phu_thuy',
                    meat_decoy: 'thit',
                  };
                  const label =
                    fItem?.name ||
                    fwRec?.name ||
                    (iid === 'animal_feed_pack'
                      ? 'Túi Cám'
                      : iid === 'firework_paper'
                      ? 'Giấy Pháo'
                      : iid === 'firework_powder'
                      ? 'Thuốc Pháo'
                      : iid);
                  const ico =
                    fItem?.icon ||
                    fwRec?.icon ||
                    (iid === 'animal_feed_pack' ? '🥣' : iid === 'firework_paper' ? '🧧' : iid === 'firework_powder' ? '✨' : '🧰');
                  allSlots.push({
                    slotKey: `sup_${iid}`,
                    category: 'seeds',
                    kind: 'supply',
                    id: iid,
                    name: label,
                    count: qty,
                    icon: ico,
                    spriteId: supplySp[iid],
                  });
                });

                const filteredSlots = allSlots.filter((s) => invCategory === 'all' || s.category === invCategory);
                const selectedSlot = filteredSlots.find((s) => s.slotKey === selectedSlotKey) || filteredSlots[0] || null;
                const gridSizeMin = 15;
                const paddedSlots: Array<CompactSlotItem | null> = [
                  ...filteredSlots,
                  ...Array.from({ length: Math.max(0, gridSizeMin - filteredSlots.length) }, () => null),
                ];

                const recipeIds = ['sticky_rice_corn', 'corn_bread', 'banh_chung', 'butter', 'fabric', 'bottled_honey', 'cheese', 'strawberry_juice', 'tet_feast', 'luxury_steak_set'];
                const activeRecipeId = recipeIds.includes(selectedRecipeId) ? selectedRecipeId : 'sticky_rice_corn';
                const activeRecipe = FARM_PRODUCTS[activeRecipeId as keyof typeof FARM_PRODUCTS];
                const activeIngs = 'ingredients' in activeRecipe && activeRecipe.ingredients ? activeRecipe.ingredients : {};
                const activeMinLv = 'minLevel' in activeRecipe ? Number(activeRecipe.minLevel || 0) : 0;
                const activeLocked = (myFarm.level || 0) < activeMinLv;
                const activeIngList = Object.entries(activeIngs);
                const activeHasAll = activeIngList.every(([iid, q]) => (myFarm.inventory?.[iid] || 0) >= Number(q));

                const renderCompactCraftingBench = () => (
                  <div className="p-2.5 rounded-2xl bg-[#efe7d6] border-2 border-[#b45309]/50 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-black text-amber-950">
                      <span>🔪 Lò Mổ &amp; Bếp ({(myFarm.slaughterQueue || []).length}/{getSlaughterSlotCount(myFarm.buildings?.slaughterhouse)})</span>
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-200/80 text-amber-900">
                        +{Math.round((getMeatPriceBonusMultiplier(myFarm.buildings?.slaughterhouse) - 1) * 100)}%💰
                      </span>
                    </div>

                    {/* Bảng công thức ô vuông kiểu Recipe Book */}
                    <div className="grid grid-cols-5 gap-1">
                      {recipeIds.map((cid) => {
                        const c = FARM_PRODUCTS[cid as keyof typeof FARM_PRODUCTS];
                        const ings = 'ingredients' in c && c.ingredients ? c.ingredients : {};
                        const minLv = 'minLevel' in c ? Number(c.minLevel || 0) : 0;
                        const locked = (myFarm.level || 0) < minLv;
                        const ready = !locked && Object.entries(ings).every(([iid, q]) => (myFarm.inventory?.[iid] || 0) >= Number(q));
                        const isSel = activeRecipeId === cid;
                        return (
                          <button
                            key={cid}
                            type="button"
                            title={c.name}
                            aria-label={c.name}
                            data-recipe={cid}
                            onClick={() => setSelectedRecipeId(cid)}
                            className={`relative aspect-square rounded-lg border-2 flex items-center justify-center cursor-pointer transition ${
                              isSel
                                ? 'bg-amber-100 border-amber-700 ring-2 ring-amber-500'
                                : locked
                                ? 'bg-slate-200/80 border-slate-400 opacity-60'
                                : ready
                                ? 'bg-emerald-50 border-emerald-500 hover:bg-emerald-100'
                                : 'bg-rose-50/90 border-rose-300 hover:bg-rose-100'
                            }`}
                          >
                            {cid === 'tet_feast' || cid === 'banh_chung' ? (
                              <FarmSpriteIcon id="mam_co_tet" className="w-6 h-6" />
                            ) : (
                              <span className="text-lg leading-none">{c.icon}</span>
                            )}
                            {locked && (
                              <span className="absolute bottom-0 right-0.5 text-[8px] font-black text-slate-700 bg-white/80 px-0.5 rounded">
                                Lv{minLv}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Bàn ghép [NL] -> [Thành phẩm] */}
                    <div className="p-2 rounded-xl bg-[#d6cab2] border-2 border-[#8c7a5b] space-y-1.5">
                      <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold text-amber-950">
                        <span className="truncate">{activeRecipe.name}</span>
                        <span className="shrink-0 text-amber-900">~{activeRecipe.sellPrice}💰</span>
                      </div>
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1 flex-wrap">
                          {activeIngList.map(([iid, rawNeed]) => {
                            const need = Number(rawNeed);
                            const g = getFarmGoodInfo(iid);
                            const have = myFarm.inventory?.[iid] || 0;
                            const ok = have >= need;
                            return (
                              <div
                                key={`craft-ing-${iid}`}
                                title={`${g.name}: ${have}/${need}`}
                                className={`relative w-10 h-10 rounded-lg border-2 flex items-center justify-center ${
                                  ok ? 'bg-[#f4efe4] border-[#78716c]' : 'bg-rose-100 border-rose-400'
                                }`}
                              >
                                <span className="text-lg leading-none">{g.icon}</span>
                                <span
                                  className={`absolute bottom-0 right-0.5 text-[9px] font-black leading-none px-0.5 rounded ${
                                    ok ? 'text-emerald-800 bg-white/85' : 'text-rose-700 bg-white/90'
                                  }`}
                                >
                                  {have}/{need}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                        <span className="text-base font-black text-amber-900 shrink-0">➔</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="w-10 h-10 rounded-lg border-2 border-amber-700 bg-amber-50 flex items-center justify-center">
                            {activeRecipeId === 'tet_feast' || activeRecipeId === 'banh_chung' ? (
                              <FarmSpriteIcon id="mam_co_tet" className="w-7 h-7" />
                            ) : (
                              <span className="text-xl leading-none">{activeRecipe.icon}</span>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={activeLocked}
                            onClick={() => onCookCombo(activeRecipeId)}
                            className={`px-2.5 py-2 rounded-xl font-black text-[11px] whitespace-nowrap ${
                              activeLocked
                                ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                                : activeHasAll
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-xs'
                                : 'bg-rose-500 hover:bg-rose-600 text-white cursor-pointer'
                            }`}
                          >
                            {activeLocked ? `Lv.${activeMinLv}` : activeHasAll ? 'Chế biến' : 'Thiếu NL'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Hàng chờ nấu & Ép cám gọn */}
                    {(myFarm.slaughterQueue || []).length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {myFarm.slaughterQueue.map((q) => {
                          const pInfo = getFarmGoodInfo(q.productId);
                          const rem = Math.max(0, Math.ceil((q.readyAt - nowMs) / 1000));
                          return (
                            <div key={q.uid} className="flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-red-200 text-[10.5px] font-bold">
                              <span>{pInfo.icon}</span>
                              {rem === 0 ? (
                                <button type="button" onClick={onCollectAll} className="px-1.5 py-0.5 rounded bg-amber-500 text-white font-black cursor-pointer">
                                  Nhận!
                                </button>
                              ) : (
                                <>
                                  <span className="text-red-600">{rem}s</span>
                                  <button type="button" onClick={() => onInstantDiamondFinish('slaughter', q.uid)} className="px-1 py-0.5 rounded bg-cyan-500 text-white text-[9.5px] font-black cursor-pointer">
                                    1💎
                                  </button>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onCraftAnimalFeed?.()}
                      className="w-full py-1.5 rounded-xl bg-lime-600 hover:bg-lime-700 text-white text-[11px] font-black cursor-pointer"
                    >
                      🥣 Ép 3 Túi Cám (2🌽 + 1🌾)
                    </button>
                  </div>
                );

                return (
                <>
                  {/* Thanh 4 Tab + Sức chứa gọn */}
                  <div className="grid grid-cols-4 gap-1 bg-amber-100 p-1 rounded-2xl text-[10.5px] sm:text-xs font-extrabold">
                    <button
                      type="button"
                      onClick={() => onChangeWarehouseTab?.('inventory')}
                      className={`py-1.5 rounded-xl cursor-pointer ${warehouseTab === 'inventory' ? 'bg-white text-amber-950 shadow-2xs' : 'text-amber-800'}`}
                    >
                      📦 Kho ({usedStorage})
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeWarehouseTab?.('plots')}
                      className={`py-1.5 rounded-xl cursor-pointer ${warehouseTab === 'plots' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-amber-800'}`}
                    >
                      🌱 Vườn ({unlockedP})
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeWarehouseTab?.('barn')}
                      className={`py-1.5 rounded-xl cursor-pointer ${warehouseTab === 'barn' ? 'bg-white text-rose-800 shadow-2xs' : 'text-amber-800'}`}
                    >
                      🐄 Chuồng ({hasBarnBuilt ? unlockedB : 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeWarehouseTab?.('kitchen')}
                      className={`py-1.5 rounded-xl cursor-pointer ${warehouseTab === 'kitchen' ? 'bg-white text-red-800 shadow-2xs' : 'text-amber-800'}`}
                    >
                      🔪 Bếp ({(myFarm.slaughterQueue || []).length})
                    </button>
                  </div>

                  {/* Thanh dung lượng siêu gọn */}
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-300">
                    <span className="text-[11px] font-black text-amber-950 shrink-0">📦 {usedStorage}/{maxStorage}</span>
                    <div className="flex-1 h-2 rounded-full bg-amber-200 overflow-hidden">
                      <div
                        className={`h-full ${usedStorage >= maxStorage ? 'bg-red-500' : 'bg-emerald-500'}`}
                        style={{ width: `${Math.min(100, Math.round((usedStorage / Math.max(1, maxStorage)) * 100))}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShopTab('buy');
                        setBuyFilter('all');
                        onOpenPanel('shop');
                      }}
                      className="px-2 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black cursor-pointer shrink-0"
                    >
                      🛒 Mua
                    </button>
                  </div>

                  {warehouseTab === 'inventory' && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-start">
                        {/* Cột trái: Ô Chứa Đồ kiểu lưới slot gọn */}
                        <div className="sm:col-span-6 p-2.5 rounded-2xl bg-[#d6cab2] border-2 border-[#8c7a5b] space-y-2">
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1">
                              {[
                                { id: 'all', icon: '✨', title: 'Tất cả' },
                                { id: 'seeds', icon: '🌱', title: 'Giống & VT' },
                                { id: 'produce', icon: '🌾', title: 'Nông sản' },
                                { id: 'crafted', icon: '🍽️', title: 'Món ăn' },
                              ].map((t) => (
                                <button
                                  key={t.id}
                                  type="button"
                                  title={t.title}
                                  onClick={() => setInvCategory(t.id as 'all' | 'seeds' | 'produce' | 'crafted')}
                                  className={`px-2 py-1 rounded-lg border text-xs font-black cursor-pointer ${
                                    invCategory === t.id
                                      ? 'bg-amber-500 border-amber-700 text-white'
                                      : 'bg-[#efe7d6] border-[#9c8c72] text-amber-950'
                                  }`}
                                >
                                  {t.icon}
                                </button>
                              ))}
                            </div>
                            <span className="text-[10.5px] font-black text-amber-950">
                              {filteredSlots.length} ô
                            </span>
                          </div>

                          <div className="grid grid-cols-5 gap-1">
                            {paddedSlots.map((slot, i) => {
                              if (!slot) {
                                return (
                                  <div
                                    key={`empty-slot-${i}`}
                                    className="aspect-square rounded-lg bg-[#b8aa90]/75 border border-[#7c6d53]/60 shadow-inner"
                                  />
                                );
                              }
                              const isSel = selectedSlot?.slotKey === slot.slotKey;
                              return (
                                <button
                                  key={slot.slotKey}
                                  type="button"
                                  title={slot.name}
                                  aria-label={slot.name}
                                  onClick={() => setSelectedSlotKey(slot.slotKey)}
                                  className={`relative aspect-square rounded-lg border-2 flex items-center justify-center cursor-pointer transition ${
                                    isSel
                                      ? 'bg-amber-100 border-amber-700 ring-2 ring-amber-400'
                                      : 'bg-[#efe7d6] border-[#7c6d53] hover:bg-[#faf5ea]'
                                  }`}
                                >
                                  {slot.spriteId ? (
                                    <FarmSpriteIcon id={slot.spriteId} className="w-7 h-7" />
                                  ) : (
                                    <span className="text-xl leading-none">{slot.icon}</span>
                                  )}
                                  {(slot.kind === 'seed' || slot.kind === 'baby') && (
                                    <span className="absolute top-0.5 left-0.5 text-[8.5px] leading-none">
                                      {slot.kind === 'seed' ? '🌱' : '🐣'}
                                    </span>
                                  )}
                                  {(slot.fine || 0) + (slot.premium || 0) > 0 && (
                                    <span className="absolute top-0.5 left-0.5 text-[8.5px] leading-none">⭐</span>
                                  )}
                                  <span className="absolute bottom-0 right-0.5 px-1 rounded bg-slate-900/80 text-white text-[9.5px] font-black leading-tight">
                                    {slot.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Cột phải: Bàn Chế Biến */}
                        <div className="sm:col-span-6">{renderCompactCraftingBench()}</div>
                      </div>

                      {/* Thanh Tooltip Chi Tiết Vật Phẩm Đang Chọn */}
                      <div className="p-2.5 rounded-2xl bg-slate-900 text-amber-50 border-2 border-amber-600 flex items-center justify-between gap-2">
                        {selectedSlot ? (
                          <>
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-2xl shrink-0">{selectedSlot.icon}</span>
                              <div className="min-w-0">
                                <div className="text-xs font-black truncate">{selectedSlot.name}</div>
                                <div className="text-[10.5px] text-amber-200 flex items-center gap-1.5 flex-wrap">
                                  <span>SL: {selectedSlot.count}</span>
                                  {selectedSlot.sellPrice ? <span>• ~{selectedSlot.sellPrice}💰</span> : null}
                                  {(selectedSlot.fine || 0) > 0 && <span>• ✨Tốt:{selectedSlot.fine}</span>}
                                  {(selectedSlot.premium || 0) > 0 && <span>• 👑Thượng:{selectedSlot.premium}</span>}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {selectedSlot.kind === 'seed' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClosePanel();
                                    onSetTool({ kind: 'plant', cropId: selectedSlot.id });
                                  }}
                                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-black cursor-pointer"
                                >
                                  ✋ Cầm Gieo
                                </button>
                              )}
                              {selectedSlot.kind === 'baby' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClosePanel();
                                    onSetTool({ kind: 'animal', animalId: selectedSlot.id });
                                  }}
                                  className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-black cursor-pointer"
                                >
                                  ✋ Cầm Thả
                                </button>
                              )}
                              {selectedSlot.kind === 'good' && (
                                <button
                                  type="button"
                                  onClick={() => onSellToNpc(selectedSlot.id, 1)}
                                  className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-black cursor-pointer"
                                >
                                  🏦 Bán 1
                                </button>
                              )}
                            </div>
                          </>
                        ) : (
                          <div className="w-full flex items-center justify-between text-xs text-amber-200">
                            <span>Kho trống</span>
                            <button
                              type="button"
                              onClick={() => {
                                setShopTab('buy');
                                setBuyFilter('seeds');
                                onOpenPanel('shop');
                              }}
                              className="px-2.5 py-1 rounded-xl bg-amber-500 text-white text-[11px] font-black cursor-pointer"
                            >
                              🛒 Sắm Giống
                            </button>
                          </div>
                        )}
                      </div>

                      {renderBuildingMgmtBar('house', houseCfg, houseLv)}

                      {(myFarm.txHistory || []).length > 0 && (
                        <div>
                          <button
                            type="button"
                            onClick={() => setShowTxLog((v) => !v)}
                            className="text-[11px] font-extrabold text-amber-900 hover:underline cursor-pointer"
                          >
                            📜 {showTxLog ? 'Ẩn nhật ký' : `Nhật ký (${Math.min(6, (myFarm.txHistory || []).length)})`}
                          </button>
                          {showTxLog && (
                            <div className="mt-1 space-y-1">
                              {(myFarm.txHistory || []).slice(0, 6).map((tx) => (
                                <div key={tx.uid} className="text-[10.5px] text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-amber-100">
                                  {tx.text}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {warehouseTab === 'barn' && renderBuildingMgmtBar('barn', barnCfg, barnLv)}
                  {warehouseTab === 'kitchen' && renderBuildingMgmtBar('slaughterhouse', slgCfg, slgLv)}
                  {warehouseTab === 'kitchen' && renderCompactCraftingBench()}

                  {warehouseTab === 'plots' && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => onCollectAll()}
                          className="flex-1 py-1.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer"
                        >
                          🌾 Thu Hết
                        </button>
                        <button
                          type="button"
                          onClick={() => onWaterAllGrowing?.()}
                          className="flex-1 py-1.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-black cursor-pointer"
                        >
                          💧 Tưới Tất Cả Vườn
                        </button>
                      </div>

                      <div className="p-2 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold text-emerald-900">🌱 Hạt Giống:</span>
                          <button
                            type="button"
                            onClick={() => {
                              setShopTab('buy');
                              setBuyFilter('seeds');
                              onOpenPanel('shop');
                            }}
                            className="px-2 py-0.5 rounded-lg bg-amber-500 text-white text-[10px] font-black cursor-pointer"
                          >
                            🛒 Mua
                          </button>
                        </div>
                        {Object.values(FARM_CROPS).every((c) => (myFarm.items?.[`seed_${c.id}`] || 0) <= 0) ? (
                          <div className="text-xs text-slate-600">Chưa có hạt giống.</div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {Object.values(FARM_CROPS)
                              .filter((c) => (myFarm.items?.[`seed_${c.id}`] || 0) > 0)
                              .map((c) => {
                                const have = myFarm.items?.[`seed_${c.id}`] || 0;
                                return (
                                  <div key={`wh-plant-${c.id}`} className="flex items-center gap-1 bg-white border border-emerald-300 rounded-xl px-2 py-1 text-[11px]">
                                    <span className="font-extrabold text-emerald-950">{c.icon} x{have}</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onClosePanel();
                                        onSetTool({ kind: 'plant', cropId: c.id });
                                      }}
                                      className="px-1.5 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black cursor-pointer"
                                    >
                                      ✋ Cầm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onPlantAllEmpty?.(c.id)}
                                      className="px-1.5 py-0.5 rounded-lg bg-amber-500 text-white text-[10px] font-black cursor-pointer"
                                    >
                                      Gieo Đầy
                                    </button>
                                  </div>
                                );
                              })}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {activePlots.map((p, idx) => {
                          const c = p?.cropId ? FARM_CROPS[p.cropId as keyof typeof FARM_CROPS] : null;
                          const prog = getPlotProgress(p, nowMs);
                          const firstOwnedSeed = Object.values(FARM_CROPS).find((cr) => (myFarm.items?.[`seed_${cr.id}`] || 0) > 0);
                          return (
                            <div key={idx} className="p-2 rounded-2xl bg-white border-2 border-amber-200 flex items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-xl">{c ? c.icon : '🟫'}</span>
                                <div className="min-w-0">
                                  <div className="text-[11px] font-extrabold text-amber-950 truncate">Ô {idx + 1}</div>
                                  <div className="text-[10px] text-slate-600 truncate">
                                    {c ? (prog.ready ? '✨ Chín!' : `${formatDurationSec(prog.remainingSec)}`) : 'Trống'}
                                  </div>
                                </div>
                              </div>
                              <div className="shrink-0">
                                {!c ? (
                                  firstOwnedSeed ? (
                                    <button
                                      type="button"
                                      onClick={() => onPlantCrop(idx, firstOwnedSeed.id)}
                                      className="px-2 py-1 rounded-xl bg-emerald-600 text-white text-[10px] font-black cursor-pointer"
                                    >
                                      Gieo
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setShopTab('buy');
                                        setBuyFilter('seeds');
                                        onOpenPanel('shop');
                                      }}
                                      className="px-2 py-1 rounded-xl bg-amber-500 text-white text-[10px] font-black cursor-pointer"
                                    >
                                      🛒
                                    </button>
                                  )
                                ) : prog.ready ? (
                                  <button
                                    type="button"
                                    onClick={() => onHarvestPlot(idx)}
                                    className="px-2 py-1 rounded-xl bg-amber-500 text-white text-[10px] font-black cursor-pointer"
                                  >
                                    Thu
                                  </button>
                                ) : !p.watered ? (
                                  <button
                                    type="button"
                                    onClick={() => onWaterPlot?.(idx)}
                                    className="px-2 py-1 rounded-xl bg-sky-500 text-white text-[10px] font-black cursor-pointer"
                                  >
                                    💧
                                  </button>
                                ) : (
                                  <span className="text-[10px] font-bold text-emerald-600">💧</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {warehouseTab === 'barn' && (
                    <div className="space-y-2.5">
                      {!hasBarnBuilt ? (
                        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-2">
                          <div className="text-2xl">🐄</div>
                          <p className="text-xs font-bold text-amber-900">Chưa xây Chuồng</p>
                          <button
                            type="button"
                            onClick={() => onOpenPanel('build')}
                            className="px-4 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-black cursor-pointer"
                          >
                            🏗️ Xây Dựng
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => onFeedAllAnimals?.()}
                              className="flex-1 py-1.5 px-3 rounded-xl bg-lime-600 hover:bg-lime-700 text-white text-xs font-black cursor-pointer"
                            >
                              🌽 Cho Ăn ({hungryInBarn})
                            </button>
                            <button
                              type="button"
                              onClick={() => onCollectAll()}
                              className="flex-1 py-1.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer"
                            >
                              🥛 Thu Tất Cả
                            </button>
                          </div>

                          <div className="space-y-1.5">
                            {activeAnimals.map((slot, idx) => {
                              const cfg = slot?.animalId ? FARM_ANIMALS[slot.animalId as keyof typeof FARM_ANIMALS] : null;
                              const prog = getAnimalProgress(slot, nowMs);
                              return (
                                <div key={idx} className="p-2 rounded-2xl bg-white border-2 border-amber-200 space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="text-xl">{cfg ? cfg.icon : '🛖'}</span>
                                      <div className="min-w-0">
                                        <div className="text-xs font-extrabold text-amber-950 truncate">
                                          Chuồng {idx + 1} • {cfg ? cfg.name : 'Trống'}
                                        </div>
                                        <div className="text-[10px] text-slate-600">
                                          {!cfg
                                            ? 'Chưa có thú'
                                            : prog.hungry
                                            ? '🌽 Đói'
                                            : prog.mature
                                            ? prog.byproductReady
                                              ? `✨ Thu ${cfg.byproductName}`
                                              : `⏳ ${formatDurationSec(prog.byproductWaitSec)}`
                                            : `⏳ ${formatDurationSec(prog.remainingSec)}`}
                                        </div>
                                      </div>
                                    </div>

                                    {cfg && prog.hungry && (
                                      <div className="flex items-center gap-1 shrink-0">
                                        <button type="button" onClick={() => onFeedAnimal?.(idx, 'pack')} className="px-2 py-1 rounded-lg bg-lime-600 text-white text-[10px] font-black cursor-pointer">🥣</button>
                                        <button type="button" onClick={() => onFeedAnimal?.(idx, 'corn')} className="px-2 py-1 rounded-lg bg-amber-500 text-white text-[10px] font-black cursor-pointer">🌽</button>
                                        <button type="button" onClick={() => onFeedAnimal?.(idx, 'gold')} className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black cursor-pointer">💰</button>
                                      </div>
                                    )}
                                    {cfg && !prog.hungry && prog.mature && (
                                      <div className="flex items-center gap-1 shrink-0">
                                        {prog.byproductReady && (
                                          <button type="button" onClick={() => onCollectByproduct(idx)} className="px-2.5 py-1 rounded-lg bg-sky-500 text-white text-[10.5px] font-black cursor-pointer">
                                            {cfg.byproductIcon} Thu
                                          </button>
                                        )}
                                        <button type="button" onClick={() => onSendToSlaughterhouse(idx)} className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[10.5px] font-black cursor-pointer">
                                          🔪 Lò mổ
                                        </button>
                                      </div>
                                    )}
                                  </div>

                                  {!cfg && (() => {
                                    const ownedBabies = Object.values(FARM_ANIMALS).filter(
                                      (a) => (myFarm.items?.[`baby_${a.id}`] || 0) > 0 && (myFarm.level || 0) >= (a.minLevel || 1) && (myFarm.buildings?.barn || 1) >= a.minBarnLv
                                    );
                                    if (ownedBabies.length === 0) {
                                      return (
                                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-amber-100">
                                          <span className="text-[10.5px] text-slate-600">Kho hết giống</span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setShopTab('buy');
                                              setBuyFilter('animals');
                                              onOpenPanel('shop');
                                            }}
                                            className="px-2.5 py-1 rounded-xl bg-amber-500 text-white text-[10.5px] font-black cursor-pointer shrink-0"
                                          >
                                            🛒 Mua Thú
                                          </button>
                                        </div>
                                      );
                                    }
                                    return (
                                      <div className="flex flex-wrap gap-1 pt-1 border-t border-amber-100">
                                        {ownedBabies.map((a) => {
                                          const cnt = myFarm.items?.[`baby_${a.id}`] || 0;
                                          return (
                                            <div key={a.id} className="flex items-center gap-1 bg-amber-50 border border-amber-300 rounded-xl px-2 py-1 text-[10.5px]">
                                              <span className="font-extrabold text-amber-950">{a.icon} x{cnt}</span>
                                              <button
                                                type="button"
                                                onClick={() => onRaiseAnimal(idx, a.id)}
                                                className="px-1.5 py-0.5 rounded-lg bg-amber-600 text-white text-[10px] font-black cursor-pointer"
                                              >
                                                Thả 1
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  onClosePanel();
                                                  onSetTool({ kind: 'animal', animalId: a.id });
                                                }}
                                                className="px-1.5 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black cursor-pointer"
                                              >
                                                ✋ Cầm
                                              </button>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    );
                                  })()}
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </>
                );
              })()}

              {activePanel === 'shop' && (
                <>
                  <div className="grid grid-cols-5 gap-1 bg-amber-100 p-1 rounded-2xl text-[10.5px] sm:text-xs font-extrabold">
                    <button
                      type="button"
                      onClick={() => setShopTab('buy')}
                      className={`py-1.5 rounded-xl cursor-pointer ${shopTab === 'buy' ? 'bg-white text-amber-900 shadow-2xs' : 'text-amber-700'}`}
                    >
                      🛒 Sắm
                    </button>
                    <button
                      type="button"
                      onClick={() => setShopTab('npc')}
                      className={`py-1.5 rounded-xl cursor-pointer ${shopTab === 'npc' ? 'bg-white text-amber-900 shadow-2xs' : 'text-amber-700'}`}
                    >
                      🏦 NPC
                    </button>
                    <button
                      type="button"
                      onClick={() => setShopTab('couple')}
                      className={`py-1.5 rounded-xl cursor-pointer ${shopTab === 'couple' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-amber-700'}`}
                    >
                      🤝 Chợ
                    </button>
                    <button
                      type="button"
                      onClick={() => setShopTab('contracts')}
                      className={`py-1.5 rounded-xl cursor-pointer ${shopTab === 'contracts' ? 'bg-white text-blue-800 shadow-2xs' : 'text-amber-700'}`}
                    >
                      🚚 Đơn
                    </button>
                    <button
                      type="button"
                      onClick={() => setShopTab('auctions')}
                      className={`py-1.5 rounded-xl cursor-pointer ${shopTab === 'auctions' ? 'bg-white text-purple-800 shadow-2xs' : 'text-amber-700'}`}
                    >
                      🔨 Đ.Giá
                    </button>
                  </div>

                  {shopTab === 'buy' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-4 gap-1 bg-amber-50 p-1 rounded-xl border border-amber-200 text-[10.5px] font-extrabold">
                        {[
                          { id: 'all', label: '✨ Tất cả' },
                          { id: 'seeds', label: '🌱 Hạt Giống' },
                          { id: 'animals', label: '🐣 Con Giống' },
                          { id: 'supplies', label: '🧰 Vật Tư' },
                        ].map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setBuyFilter(f.id as 'all' | 'seeds' | 'animals' | 'supplies')}
                            className={`py-1 rounded-lg cursor-pointer ${
                              buyFilter === f.id ? 'bg-amber-500 text-white shadow-2xs' : 'text-amber-900 hover:bg-amber-100'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      {(inflationMult > 1 || marketCond.id !== 'normal' || upkeepCost > 0) && (
                        <div className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-2 ${
                          marketCond.id === 'crash'
                            ? 'bg-rose-50 border-rose-300 text-rose-800'
                            : 'bg-orange-50 border-orange-300 text-orange-900'
                        }`}>
                          <span>{marketCond.label} • Vật giá x{inflationMult}</span>
                          {upkeepCost > 0 && <span className="shrink-0">Thuế/4p: {upkeepCost}💰</span>}
                        </div>
                      )}

                      {(buyFilter === 'all' || buyFilter === 'seeds') && (
                        <div className="space-y-1.5">
                          <div className="text-xs font-extrabold text-emerald-900 flex items-center justify-between">
                            <span>🌱 Hạt Giống Cây Trồng (Mua về Kho để cầm gieo)</span>
                            <button
                              type="button"
                              onClick={() => {
                                onChangeWarehouseTab?.('inventory');
                                onOpenPanel('warehouse');
                              }}
                              className="text-[10.5px] text-emerald-700 underline cursor-pointer"
                            >
                              Mở Kho cầm gieo →
                            </button>
                          </div>
                          {Object.values(FARM_CROPS).map((c) => {
                            const lockedLv = (myFarm.level || 0) < (c.minLevel || 0);
                            const lockedGarden = (myFarm.buildings?.garden || 1) < c.minGardenLv;
                            const locked = lockedLv || lockedGarden;
                            const owned = myFarm.items?.[`seed_${c.id}`] || 0;
                            const unitCost = getScaledCost(c.seedCost, inflationMult);
                            return (
                              <div key={`buy-s-${c.id}`} className={`p-2 rounded-2xl bg-white border-2 border-emerald-200 flex items-center justify-between gap-2 ${locked ? 'opacity-60' : ''}`}>
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-2xl">{c.icon}</span>
                                  <div className="min-w-0">
                                    <div className="text-xs font-extrabold text-slate-800 truncate">
                                      Hạt {c.name}{' '}
                                      {owned > 0 && <span className="text-emerald-700 font-black">(Kho: {owned})</span>}
                                    </div>
                                    <div className="text-[10px] text-slate-500">
                                      {lockedLv
                                        ? `Mở ở Level ${c.minLevel}`
                                        : lockedGarden
                                        ? `Cần Vườn Lv.${c.minGardenLv}`
                                        : `${formatDurationSec(c.growSeconds)} • Thu x${c.harvestQty || 1} • ${unitCost}💰/hạt`}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={locked}
                                    onClick={() => onBuySeed?.(c.id, 1)}
                                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black ${
                                      locked ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                                    }`}
                                  >
                                    {locked ? `Lv.${c.minLevel}` : `Mua 1 (${unitCost}💰)`}
                                  </button>
                                  {!locked && (
                                    <button
                                      type="button"
                                      onClick={() => onBuySeed?.(c.id, 5)}
                                      className="px-2 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-black cursor-pointer"
                                    >
                                      x5
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {(buyFilter === 'all' || buyFilter === 'animals') && (
                        <div className="space-y-1.5">
                          <div className="text-xs font-extrabold text-amber-950 flex items-center justify-between">
                            <span>🐣 Con Giống Chăn Nuôi (Mua về Kho → Cầm thả chuồng)</span>
                          </div>
                          {Object.values(FARM_ANIMALS).map((a) => {
                            const lockedLv = (myFarm.level || 0) < (a.minLevel || 1);
                            const lockedBarn = (myFarm.buildings?.barn || 1) < a.minBarnLv;
                            const locked = lockedLv || lockedBarn;
                            const owned = myFarm.items?.[`baby_${a.id}`] || 0;
                            const unitCost = getScaledCost(a.buyCost, inflationMult);
                            return (
                              <div key={`buy-a-${a.id}`} className={`p-2 rounded-2xl bg-white border-2 border-amber-200 flex items-center justify-between gap-2 ${locked ? 'opacity-60' : ''}`}>
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-2xl">{a.icon}</span>
                                  <div className="min-w-0">
                                    <div className="text-xs font-extrabold text-slate-800 truncate">
                                      {a.name} giống{' '}
                                      {owned > 0 && <span className="text-amber-700 font-black">(Kho: {owned})</span>}
                                    </div>
                                    <div className="text-[10px] text-slate-500">
                                      {lockedLv
                                        ? `Mở ở Level ${a.minLevel}`
                                        : lockedBarn
                                        ? `Cần Chuồng Lv.${a.minBarnLv}`
                                        : `Sản xuất ${a.byproductIcon} ${a.byproductName} • ${unitCost}💰`}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={locked}
                                  onClick={() => onBuyBabyAnimal?.(a.id, 1)}
                                  className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-black ${
                                    locked ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-amber-500 hover:bg-amber-600 text-white cursor-pointer'
                                  }`}
                                >
                                  {locked ? `Lv.${a.minLevel}` : `Mua (${unitCost}💰)`}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {(buyFilter === 'all' || buyFilter === 'supplies') && (
                        <div className="space-y-2">
                          <div className="text-xs font-extrabold text-slate-800">🧰 Vật Tư &amp; Thiết Bị Nông Trại</div>
                          {Object.values(FARM_ITEMS).map((it) => {
                            const spMap: Record<string, FarmSpriteId> = {
                              fertilizer: 'nong_cu',
                              guard_dog: 'cho',
                              mud_trap: 'bun_tam',
                              meat_decoy: 'thit',
                              invis_cloak: 'ao_phu_thuy',
                              firework_paper: 'xuong_phao',
                              firework_powder: 'xuong_phao',
                              animal_feed_pack: 'nong_cu',
                              tractor: 'nong_cu',
                              auto_sprinkler: 'gieng',
                            };
                            const locked = (myFarm.level || 0) < (it.minLevel || 0);
                            const isUnique = it.id === 'tractor' || it.id === 'auto_sprinkler';
                            const owned = isUnique && (myFarm.items?.[it.id] || 0) > 0;
                            return (
                              <div key={it.id} className={`p-2.5 rounded-2xl bg-white border-2 border-amber-200 flex items-center justify-between gap-2 ${locked ? 'opacity-65' : ''}`}>
                                <div className="flex items-center gap-2">
                                  <FarmSpriteIcon id={spMap[it.id] || 'ruong'} className="w-8 h-8" />
                                  <div>
                                    <div className="text-xs font-extrabold text-slate-800">{it.name}</div>
                                    <div className="text-[10px] text-slate-500">
                                      {locked ? `Mở ở Level ${it.minLevel}` : it.desc}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={locked || owned}
                                  onClick={() => onBuyItem(it.id)}
                                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 ${
                                    owned
                                      ? 'bg-emerald-100 text-emerald-700 cursor-default'
                                      : locked
                                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                      : 'bg-amber-500 text-white cursor-pointer'
                                  }`}
                                >
                                  {owned ? 'Đã có ✓' : locked ? `Lv.${it.minLevel}` : (
                                    <>
                                      <span>{getScaledCost(it.cost, inflationMult)}</span>
                                      <FarmSpriteIcon id="hu_vang" className="w-3.5 h-3.5" />
                                    </>
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {shopTab === 'npc' && (
                    <div className="space-y-2">
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="truncate">
                            <strong>HOT (x1.4):</strong>{' '}
                            {(world.hotDemands || []).map((id) => `${getFarmGoodInfo(id).icon} ${getFarmGoodInfo(id).name}`).join(' & ')}
                          </span>
                        </div>
                        <span className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-black ${
                          marketCond.id === 'crash'
                            ? 'bg-rose-100 text-rose-700'
                            : marketCond.id === 'boom'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-white text-amber-800'
                        }`}>
                          {marketCond.label}
                        </span>
                      </div>
                      {inventoryEntries.map(([gid, qty]) => {
                        const info = getFarmGoodInfo(gid);
                        const price = getNpcPrice(gid);
                        const qs = myFarm.qualityStock?.[gid];
                        const fineQ = qs?.fine || 0;
                        const premQ = qs?.premium || 0;
                        return (
                          <div key={gid} className="p-2.5 rounded-2xl bg-white border border-amber-200 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xl">{info.icon}</span>
                              <div>
                                <div className="text-xs font-extrabold text-slate-800">{info.name} (x{qty})</div>
                                <div className="text-[10px] text-emerald-700 font-bold">
                                  {price}💰 / món (+1⭐)
                                  {(fineQ > 0 || premQ > 0) && (
                                    <span className="text-amber-600 ml-1">
                                      • {premQ > 0 ? `👑${premQ} (+60%)` : `✨${fineQ} (+25%)`}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => onSellToNpc(gid, 1)}
                                className="px-2.5 py-1.5 rounded-xl bg-amber-500 text-white text-[11px] font-black cursor-pointer"
                              >
                                Bán 1
                              </button>
                              {qty > 1 && (
                                <button
                                  type="button"
                                  onClick={() => onSellToNpc(gid, qty)}
                                  className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-black cursor-pointer"
                                >
                                  Hết
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {shopTab === 'couple' && (
                    <div className="space-y-3">
                      <div className="p-3 rounded-2xl bg-emerald-50 border-2 border-emerald-200 space-y-2">
                        <div className="flex items-center justify-between text-xs font-extrabold text-emerald-900">
                          <span className="flex items-center gap-1"><Store className="w-3.5 h-3.5" /> Đăng Sạp Bán Cho {partnerName}</span>
                          <span className="text-[10px] text-amber-800">
                            Phí sàn {myFarm.specialty === 'merchant' ? '0% (Thương nhân!)' : `${Math.round(MARKET_FEE_RATE * 100)}%`} • +Danh tiếng ⭐
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-xs">
                          <select
                            value={draft.goodId}
                            onChange={(e) => {
                              const gid = e.target.value;
                              const baseP = gid ? getFarmGoodInfo(gid).sellPrice : 50;
                              setDraft((d) => ({ ...d, goodId: gid, priceEach: baseP }));
                            }}
                            className="col-span-3 sm:col-span-1 px-2 py-1.5 rounded-xl border border-emerald-300 bg-white text-xs"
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
                            value={draft.qty}
                            onChange={(e) => setDraft((d) => ({ ...d, qty: Number(e.target.value) }))}
                            className="px-2 py-1.5 rounded-xl border border-emerald-300 bg-white text-xs"
                          />
                          <input
                            type="number"
                            min={1}
                            value={draft.priceEach}
                            onChange={(e) => setDraft((d) => ({ ...d, priceEach: Number(e.target.value) }))}
                            className="px-2 py-1.5 rounded-xl border border-emerald-300 bg-white text-xs"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => onListCoupleMarket(draft.goodId, draft.qty, draft.priceEach)}
                          className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
                        >
                          📤 Bày Lên Chợ Đôi Ta
                        </button>
                      </div>

                      {(world.marketListings || []).map((mk) => {
                        const info = getFarmGoodInfo(mk.goodId);
                        const isMine = mk.sellerRole === myRole;
                        return (
                          <div key={mk.uid} className="p-2.5 rounded-2xl bg-white border border-amber-200 flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="text-xl">{info.icon}</span>
                              <div>
                                <div className="font-extrabold text-slate-800">{info.name} x{mk.qty}</div>
                                <div className="text-[10px] text-slate-500">
                                  {mk.sellerRole === 'boy' ? boyName : girlName} • {mk.priceEach}💰/món
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onBuyCoupleMarket(mk)}
                              className={`px-3 py-1.5 rounded-xl font-black text-[11px] cursor-pointer ${
                                isMine ? 'bg-slate-200 text-slate-700' : 'bg-rose-500 text-white'
                              }`}
                            >
                              {isMine ? 'Thu hồi' : `Mua (${mk.qty * mk.priceEach}💰)`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {shopTab === 'contracts' && (
                    <div className="space-y-2.5">
                      <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900 font-semibold">
                        🚚 Giao hàng theo đơn xe tải &amp; hợp đồng bán buôn để nhận nhiều Vàng, Kim cương &amp; Danh tiếng (Thương nhân +15% Vàng, Trạm Xe Tải +12%)!
                      </div>
                      {(world.contracts || []).map((ct: TradeContract) => {
                        const completed = ct.status === 'completed';
                        const hasAll = Object.entries(ct.reqs || {}).every(
                          ([gid, need]) => (myFarm.inventory?.[gid] || 0) >= Number(need || 0)
                        );
                        return (
                          <div
                            key={ct.uid}
                            className={`p-3 rounded-2xl border-2 space-y-2 ${
                              completed
                                ? 'bg-emerald-50 border-emerald-200 opacity-75'
                                : ct.isWholesale
                                ? 'bg-gradient-to-br from-blue-50 to-amber-50 border-blue-300'
                                : 'bg-white border-amber-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs font-extrabold text-slate-800">{ct.title}</div>
                              {ct.isWholesale && (
                                <span className="px-2 py-0.5 rounded-lg bg-blue-600 text-white text-[9.5px] font-black">
                                  Bán Buôn
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {Object.entries(ct.reqs || {}).map(([gid, need]) => {
                                const info = getFarmGoodInfo(gid);
                                const have = myFarm.inventory?.[gid] || 0;
                                return (
                                  <span
                                    key={gid}
                                    className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold border ${
                                      have >= Number(need)
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                        : 'bg-rose-50 border-rose-200 text-rose-700'
                                    }`}
                                  >
                                    {info.icon} {info.name}: {have}/{need}
                                  </span>
                                );
                              })}
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <span className="text-[11px] font-extrabold text-amber-800">
                                🎁 +{ct.rewardGold}💰{ct.rewardDiamonds > 0 ? ` • +${ct.rewardDiamonds}💎` : ''} • +{ct.rewardRep}⭐
                              </span>
                              <button
                                type="button"
                                disabled={completed || !hasAll}
                                onClick={() => onDeliverContract?.(ct.uid)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black ${
                                  completed
                                    ? 'bg-emerald-200 text-emerald-800'
                                    : hasAll
                                    ? 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
                                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                {completed ? 'Đã Giao ✓' : '🚚 Giao Hàng'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {shopTab === 'auctions' && (
                    <div className="space-y-3">
                      <div className="p-3 rounded-2xl bg-purple-50 border-2 border-purple-200 space-y-2">
                        <div className="text-xs font-extrabold text-purple-950">
                          🔨 Mở Phiên Đấu Giá Vật Phẩm (2 phút)
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-xs">
                          <select
                            value={auctionDraft.goodId}
                            onChange={(e) => {
                              const gid = e.target.value;
                              const baseP = gid ? Math.max(20, Math.round(getFarmGoodInfo(gid).sellPrice * 1.2)) : 80;
                              setAuctionDraft((d) => ({ ...d, goodId: gid, startPrice: baseP }));
                            }}
                            className="col-span-3 sm:col-span-1 px-2 py-1.5 rounded-xl border border-purple-300 bg-white text-xs"
                          >
                            <option value="">-- Chọn hàng --</option>
                            {inventoryEntries.map(([gid, q]) => (
                              <option key={gid} value={gid}>
                                {getFarmGoodInfo(gid).icon} {getFarmGoodInfo(gid).name} ({q})
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={1}
                            value={auctionDraft.qty}
                            onChange={(e) => setAuctionDraft((d) => ({ ...d, qty: Number(e.target.value) }))}
                            className="px-2 py-1.5 rounded-xl border border-purple-300 bg-white text-xs"
                          />
                          <input
                            type="number"
                            min={10}
                            value={auctionDraft.startPrice}
                            onChange={(e) => setAuctionDraft((d) => ({ ...d, startPrice: Number(e.target.value) }))}
                            className="px-2 py-1.5 rounded-xl border border-purple-300 bg-white text-xs"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onCreateAuction?.(auctionDraft.goodId, auctionDraft.qty, auctionDraft.startPrice)
                          }
                          className="w-full py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black cursor-pointer"
                        >
                          🔨 Đưa Lên Sàn Đấu Giá
                        </button>
                      </div>

                      {(world.auctions || []).length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-500">
                          Chưa có phiên đấu giá nào đang mở. Hãy đưa món hàng quý lên sàn nhé!
                        </div>
                      ) : (
                        (world.auctions || []).map((auc: AuctionListing) => {
                          const info = getFarmGoodInfo(auc.itemId);
                          const remSec = Math.max(0, Math.ceil((auc.endsAt - nowMs) / 1000));
                          const nextBid = auc.highestBidder ? auc.currentBid + 20 : auc.startPrice;
                          const isSeller = auc.sellerRole === myRole;
                          const isTop = auc.highestBidder === myRole;
                          return (
                            <div key={auc.uid} className="p-2.5 rounded-2xl bg-white border-2 border-purple-200 flex items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2">
                                <span className="text-xl">{info.icon}</span>
                                <div>
                                  <div className="font-extrabold text-slate-800">{info.name} x{auc.qty}</div>
                                  <div className="text-[10px] text-slate-500">
                                    Giá hiện tại: <strong className="text-purple-700">{auc.currentBid || auc.startPrice}💰</strong> • ⏱️ {remSec}s
                                  </div>
                                  {auc.highestBidder && (
                                    <div className="text-[9.5px] font-bold text-emerald-700">
                                      Đang dẫn: {auc.highestBidder === 'boy' ? boyName : girlName}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={isSeller || isTop || remSec <= 0}
                                onClick={() => onBidAuction?.(auc.uid, nextBid)}
                                className={`px-3 py-1.5 rounded-xl font-black text-[11px] ${
                                  isSeller
                                    ? 'bg-slate-100 text-slate-400'
                                    : isTop
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-purple-600 text-white cursor-pointer'
                                }`}
                              >
                                {isSeller ? 'Của bạn' : isTop ? 'Đang dẫn' : `Trả ${nextBid}💰`}
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </>
              )}

              {activePanel === 'build' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-1 bg-amber-100 p-1 rounded-2xl text-xs font-extrabold">
                    <button
                      type="button"
                      onClick={() => setBuildTab('place')}
                      className={`py-1.5 rounded-xl cursor-pointer ${buildTab === 'place' ? 'bg-white text-amber-900 shadow-2xs' : 'text-amber-700'}`}
                    >
                      🔨 Xây &amp; Đặt Mới
                    </button>
                    <button
                      type="button"
                      onClick={() => setBuildTab('upgrade')}
                      className={`py-1.5 rounded-xl cursor-pointer ${buildTab === 'upgrade' ? 'bg-white text-amber-900 shadow-2xs' : 'text-amber-700'}`}
                    >
                      ⬆️ Nâng Cấp &amp; Dời
                    </button>
                  </div>

                  {buildTab === 'place' ? (
                    <div className="space-y-2">
                      {/* KHỐI MỞ RỘNG BẢN ĐỒ & XÂY NHIỀU NHÀ */}
                      {(() => {
                        const curLandTier = Math.max(0, Math.min(3, Math.floor(Number(myFarm.landTier || 0))));
                        const curTierCfg = LAND_EXPANSION_TIERS[curLandTier];
                        const nextTierCfg = LAND_EXPANSION_TIERS[curLandTier + 1];
                        const curGrid = getMapGridSize(curLandTier);
                        const lockedNext = nextTierCfg ? (myFarm.level || 0) < nextTierCfg.minLevel : false;
                        return (
                          <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-50 to-sky-50 border-2 border-emerald-300 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-xs font-extrabold text-emerald-950">
                                  🗺️ Diện Tích Bản Đồ: {curGrid}×{curGrid} (Cấp đất {curLandTier}/3)
                                </div>
                                <div className="text-[10px] text-emerald-800">{curTierCfg.name}</div>
                              </div>
                            </div>
                            {nextTierCfg ? (
                              <div className="p-2 rounded-xl bg-white border border-emerald-200 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-[11px] font-extrabold text-slate-800">
                                    Mở {nextTierCfg.name}
                                  </div>
                                  <div className="text-[10px] text-slate-500">{nextTierCfg.desc}</div>
                                </div>
                                <button
                                  type="button"
                                  disabled={lockedNext}
                                  onClick={() => onExpandMap?.()}
                                  className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[10.5px] font-black ${
                                    lockedNext
                                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                      : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                                  }`}
                                >
                                  {lockedNext
                                    ? `Lv.${nextTierCfg.minLevel}`
                                    : `${nextTierCfg.costGold}💰${nextTierCfg.costDiamonds > 0 ? `+${nextTierCfg.costDiamonds}💎` : ''}`}
                                </button>
                              </div>
                            ) : (
                              <div className="text-[10.5px] font-bold text-emerald-700">
                                ✨ Bạn đã mở khóa bản đồ Đế Chế rộng nhất (26×26) và xây được tối đa công trình!
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* KHỐI MUA THÊM Ô ĐẤT TRỒNG CÂY & DI CHUYỂN TỰ DO */}
                      {(() => {
                        const ownedPlots = getUnlockedPlotCount(
                          myFarm.buildings?.house,
                          myFarm.level,
                          myFarm.landTier || 0,
                          myFarm.extraPlotsBought || 0
                        );
                        const maxPlots = getMaxPlotsByLand(myFarm.landTier || 0, myFarm.buildings?.house, myFarm.level);
                        const nextPlotCost = getScaledCost(getNextPlotCost(ownedPlots), inflationMult);
                        const plotMaxed = ownedPlots >= maxPlots;
                        return (
                          <div className="p-2.5 rounded-2xl bg-amber-50 border-2 border-amber-300 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-amber-950">
                                🟫 Ô Đất Trồng Cây ({ownedPlots}/{maxPlots})
                              </div>
                              <div className="text-[10px] text-amber-800">
                                {plotMaxed
                                  ? 'Đã mua hết ô đất của vùng hiện tại — hãy Mở rộng Bản đồ!'
                                  : 'Mua thêm ô đất & chạm bản đồ để đặt, có thể di chuyển mọi lúc!'}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={plotMaxed}
                              onClick={() => onBuyPlot?.()}
                              className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[11px] font-black ${
                                plotMaxed
                                  ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                  : 'bg-amber-500 hover:bg-amber-600 text-white cursor-pointer'
                              }`}
                            >
                              {plotMaxed ? 'Tối đa' : `Mua ${nextPlotCost}💰`}
                            </button>
                          </div>
                        );
                      })()}

                      <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl font-semibold">
                        ✨ Tự do xây nhiều nhà &amp; công trình cùng loại để mở rộng trang trại!
                      </p>
                      {Object.values(FARM_STRUCTURES).map((st) => {
                        const builtCount = (myFarm.placedStructures || []).filter((p) => p.structureId === st.id).length;
                        const effectiveLimit = getEffectiveStructureLimit(st.id, myFarm.level, myFarm.landTier || 0);
                        const lockedLv = (myFarm.level || 0) < st.minLevel;
                        const minInt = 'minIntimacy' in st ? Number(st.minIntimacy || 0) : 0;
                        const lockedInt = (myFarm.intimacy || 0) < minInt;
                        const locked = lockedLv || lockedInt;
                        const maxed = builtCount >= effectiveLimit;
                        return (
                          <div key={st.id} className="p-2.5 rounded-2xl bg-white border-2 border-amber-200 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FarmSpriteIcon id={st.spriteId as FarmSpriteId} className="w-11 h-11" />
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold text-slate-800 truncate">
                                  {st.name} <span className="text-[10px] text-amber-700">({builtCount}/{effectiveLimit})</span>
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {lockedLv
                                    ? `Mở khóa ở Level ${st.minLevel}`
                                    : lockedInt
                                    ? `Cần ${minInt}💖 Ăn Ý (Tưới cây/Cho ăn hộ)`
                                    : `⏱️ Xây ${st.buildTimeSec || 25}s • ${st.benefit}`}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={locked || maxed}
                              onClick={() => {
                                onClosePanel();
                                onSetTool({ kind: 'place_structure', structureId: st.id });
                              }}
                              className={`shrink-0 px-2.5 py-1.5 rounded-xl text-xs font-black ${
                                locked
                                  ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                  : maxed
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-amber-500 hover:bg-amber-600 text-white cursor-pointer'
                              }`}
                            >
                              {lockedLv ? `Lv.${st.minLevel}` : lockedInt ? `${minInt}💖` : maxed ? 'Đã xây' : `Xây ${getScaledCost(st.costGold, inflationMult)}💰`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <>
                      {(() => {
                        const hDef = getHouseDefenseBonus(myFarm.buildings?.house || 1);
                        return hDef.chance > 0 ? (
                          <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-900 flex items-center justify-between">
                            <span>{hDef.label} đang bảo vệ Nhà Chính</span>
                            <span>Cấp tối đa: Lv.7</span>
                          </div>
                        ) : null;
                      })()}
                      {(Object.keys(BUILDING_CONFIGS) as BuildingKey[]).map((bk) => {
                        const cfg = BUILDING_CONFIGS[bk];
                        const lv = myFarm.buildings?.[bk] || 1;
                        const isMax = lv >= cfg.maxLevel;
                        const cost = cfg.upgradeCosts[lv];
                        return (
                          <div key={bk} className="p-3 rounded-2xl bg-white border-2 border-amber-200 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="text-2xl">{cfg.icon}</span>
                                <div>
                                  <div className="text-xs font-extrabold text-slate-800">
                                    {cfg.name} (Lv.{lv}/{cfg.maxLevel})
                                  </div>
                                  <div className="text-[11px] text-emerald-700 font-bold">{cfg.levelNames[lv - 1]}</div>
                                </div>
                              </div>
                              <div className="flex gap-1">
                                {(bk === 'house' || (myFarm.placedStructures || []).some((s) => s.structureId === bk)) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClosePanel();
                                      onSetTool({ kind: 'move_building', buildingId: bk });
                                    }}
                                    className="px-2.5 py-1.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-extrabold cursor-pointer"
                                  >
                                    Dời
                                  </button>
                                )}
                                {!isMax && (
                                  <button
                                    type="button"
                                    onClick={() => onUpgradeBuilding(bk)}
                                    className="px-3 py-1.5 rounded-xl bg-gradient-to-b from-amber-400 to-orange-600 text-white text-xs font-black cursor-pointer"
                                  >
                                    ⬆️ {cost}💰
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="text-[11px] text-slate-600 bg-amber-50/70 px-2.5 py-1.5 rounded-xl">
                              {isMax ? cfg.benefits[lv - 1] : `Cấp tiếp: ${cfg.benefits[lv]}`}
                            </div>
                          </div>
                        );
                      })}

                      {/* Danh sách Dời Ô Đất & Cây Cố Định / Công Trình trên sân */}
                      <div className="pt-2 border-t border-amber-200 space-y-2">
                        <div className="text-xs font-extrabold text-amber-950">
                          🗺️ Dời Ô Đất Trồng &amp; Cây / Công Trình Trên Sân
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {Array.from(
                            { length: getUnlockedPlotCount(myFarm.buildings?.house, myFarm.level, myFarm.landTier || 0, myFarm.extraPlotsBought || 0) },
                            (_, i) => i
                          ).map((idx) => (
                            <button
                              key={`mv_plot_${idx}`}
                              type="button"
                              onClick={() => {
                                onClosePanel();
                                onSetTool({ kind: 'move_plot', plotIndex: idx });
                              }}
                              className="p-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 flex items-center justify-between text-[11px] font-extrabold text-amber-950 cursor-pointer"
                            >
                              <span>🟫 Ô Đất {idx + 1}</span>
                              <span className="text-amber-700">Dời</span>
                            </button>
                          ))}
                          {(myFarm.placedStructures || []).map((st) => {
                            const sCfg = FARM_STRUCTURES[st.structureId as keyof typeof FARM_STRUCTURES];
                            if (!sCfg) return null;
                            return (
                              <button
                                key={st.uid}
                                type="button"
                                onClick={() => {
                                  onClosePanel();
                                  onSetTool({
                                    kind: 'move_structure',
                                    uid: st.uid,
                                    structureId: st.structureId,
                                  });
                                }}
                                className="p-2 rounded-xl bg-white hover:bg-amber-50 border border-amber-200 flex items-center justify-between gap-1 text-[11px] font-extrabold text-slate-800 cursor-pointer"
                              >
                                <span className="truncate">{sCfg.name}</span>
                                <span className="text-amber-700 shrink-0">Dời</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}

                  {/* Reset Chơi Lại Từ Level 0 */}
                  <div className="pt-2 border-t border-amber-200 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 font-semibold">
                      Muốn trải nghiệm lại tiến trình khởi đầu Level 0?
                    </span>
                    {confirmReset ? (
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmReset(false);
                            onResetToLevel0?.();
                          }}
                          className="px-2.5 py-1 rounded-xl bg-red-600 text-white text-[11px] font-black cursor-pointer"
                        >
                          Xác nhận Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="px-2 py-1 rounded-xl bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="px-2.5 py-1 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Chơi lại từ Lv.0
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* MODAL HỘI XUÂN CO-OP: NỒI BÁNH CHƯNG ĐÔI TA & XƯỞNG CHẾ PHÁO TẾT */}
              {activePanel === 'coop_tet' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-1 bg-red-100 p-1 rounded-2xl text-xs font-extrabold">
                    <button
                      type="button"
                      onClick={() => setCoopTab('banh_chung')}
                      className={`py-1.5 rounded-xl cursor-pointer ${coopTab === 'banh_chung' ? 'bg-white text-red-900 shadow-2xs' : 'text-red-700'}`}
                    >
                      🍲 Nồi Bánh Chưng Đôi
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoopTab('firework')}
                      className={`py-1.5 rounded-xl cursor-pointer ${coopTab === 'firework' ? 'bg-white text-red-900 shadow-2xs' : 'text-red-700'}`}
                    >
                      🧨 Xưởng Chế Pháo
                    </button>
                  </div>

                  {coopTab === 'banh_chung' ? (
                    (() => {
                      const pot = world.coopBanhChung || {
                        status: 'idle',
                        riceUnits: 0,
                        beanUnits: 0,
                        scallionUnits: 0,
                        meatUnits: 0,
                        startedAt: 0,
                        readyAt: 0,
                        stokes: 0,
                        claimedBoy: false,
                        claimedGirl: false,
                      };
                      const isReadyNow = pot.status === 'ready' || (pot.status === 'cooking' && pot.readyAt <= nowMs);
                      const isCookingNow = pot.status === 'cooking' && pot.readyAt > nowMs;
                      const remainSec = isCookingNow ? Math.max(0, Math.ceil((pot.readyAt - nowMs) / 1000)) : 0;
                      const flavorPct = Math.min(150, 100 + (pot.stokes || 0) * 10);
                      const iClaimed = myRole === 'boy' ? pot.claimedBoy : pot.claimedGirl;

                      return (
                        <div className="p-3.5 rounded-3xl bg-gradient-to-br from-orange-50 via-amber-50 to-red-50 border-2 border-amber-300 space-y-3">
                          <div className="flex items-center gap-3">
                            <FarmSpriteIcon id="mam_co_tet" className="w-16 h-16 shrink-0" />
                            <div>
                              <h4 className="font-serif font-extrabold text-sm text-red-900">
                                Nồi Bánh Chưng Chuẩn Vị Đôi Ta
                              </h4>
                              <p className="text-[11px] text-amber-900">
                                Trồng <strong>🌾 Lúa Nếp, 🫘 Đậu Xanh, 🧅 Hành Lá</strong> + <strong>🥓 Thịt Heo</strong> để cùng nhau gói Bánh Chưng!
                              </p>
                            </div>
                          </div>

                          {isReadyNow ? (
                            <div className="p-3 rounded-2xl bg-white border-2 border-amber-400 text-center space-y-2">
                              <div className="text-lg font-black text-emerald-700">✨ Mẻ Bánh Chưng Đã Chín Thơm Nức! ✨</div>
                              <div className="text-xs text-slate-600 font-bold">
                                Độ ngon chung sức: {flavorPct}% • Cả 2 cùng nhận Bánh Chưng + Vàng + +1💎 + +20⭐!
                              </div>
                              <button
                                type="button"
                                disabled={iClaimed}
                                onClick={() => onClaimBanhChung?.()}
                                className={`w-full py-2.5 rounded-xl text-xs font-black ${
                                  iClaimed
                                    ? 'bg-emerald-100 text-emerald-700 cursor-not-allowed'
                                    : 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-md cursor-pointer animate-bounce'
                                }`}
                              >
                                {iClaimed ? `⏳ Bạn đã nhận! Chờ ${partnerName} nhận nốt...` : '🎁 Nhận Bánh Chưng Hoàng Kim Ngay!'}
                              </button>
                            </div>
                          ) : isCookingNow ? (
                            <div className="p-3 rounded-2xl bg-white border-2 border-orange-300 text-center space-y-2.5">
                              <div className="text-xs font-extrabold text-orange-800">
                                🔥 Bếp đang đỏ lửa! Còn <span className="text-base text-red-600">{remainSec}s</span> nữa chín
                              </div>
                              <div className="text-[11px] font-bold text-amber-800">
                                Độ thơm ngon: {flavorPct}% (Đã châm củi {pot.stokes || 0} lần)
                              </div>
                              <button
                                type="button"
                                onClick={() => onStokeBanhChung?.()}
                                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 text-white text-xs font-black shadow cursor-pointer"
                              >
                                🔥 Châm Củi Giúp {partnerName} (-15s &amp; +10% Độ Ngon!)
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="p-2.5 rounded-2xl bg-white border border-amber-200 flex items-center justify-between gap-2 text-xs">
                                <div>
                                  <div className="font-extrabold text-slate-800">🌾 Gạo Nếp (2 Lúa Nếp Thơm)</div>
                                  <div className="text-[10px] text-slate-500">
                                    Tiến độ: {pot.riceUnits || 0}/2 {pot.riceBy ? `• Góp bởi ${pot.riceBy}` : ''}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={(pot.riceUnits || 0) >= 2}
                                  onClick={() => onContributeBanhChung?.('rice')}
                                  className={`px-3 py-1.5 rounded-xl font-black text-[11px] ${
                                    (pot.riceUnits || 0) >= 2 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-500 text-white cursor-pointer'
                                  }`}
                                >
                                  {(pot.riceUnits || 0) >= 2 ? 'Đủ ✓' : `+ Góp Nếp (${myFarm.inventory?.sticky_rice || 0})`}
                                </button>
                              </div>

                              <div className="p-2.5 rounded-2xl bg-white border border-amber-200 flex items-center justify-between gap-2 text-xs">
                                <div>
                                  <div className="font-extrabold text-slate-800">🫘 Nhân Đỗ Xanh (2 Đậu Xanh Bùi)</div>
                                  <div className="text-[10px] text-slate-500">
                                    Tiến độ: {pot.beanUnits || 0}/2 {pot.beanBy ? `• Góp bởi ${pot.beanBy}` : ''}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={(pot.beanUnits || 0) >= 2}
                                  onClick={() => onContributeBanhChung?.('bean')}
                                  className={`px-3 py-1.5 rounded-xl font-black text-[11px] ${
                                    (pot.beanUnits || 0) >= 2 ? 'bg-emerald-100 text-emerald-700' : 'bg-lime-600 text-white cursor-pointer'
                                  }`}
                                >
                                  {(pot.beanUnits || 0) >= 2 ? 'Đủ ✓' : `+ Góp Đỗ (${myFarm.inventory?.mung_bean || 0})`}
                                </button>
                              </div>

                              <div className="p-2.5 rounded-2xl bg-white border border-amber-200 flex items-center justify-between gap-2 text-xs">
                                <div>
                                  <div className="font-extrabold text-slate-800">🧅 Mỡ Hành Thơm (1 Hành Lá)</div>
                                  <div className="text-[10px] text-slate-500">
                                    Tiến độ: {pot.scallionUnits || 0}/1 {pot.scallionBy ? `• Góp bởi ${pot.scallionBy}` : ''}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={(pot.scallionUnits || 0) >= 1}
                                  onClick={() => onContributeBanhChung?.('scallion')}
                                  className={`px-3 py-1.5 rounded-xl font-black text-[11px] ${
                                    (pot.scallionUnits || 0) >= 1 ? 'bg-emerald-100 text-emerald-700' : 'bg-emerald-600 text-white cursor-pointer'
                                  }`}
                                >
                                  {(pot.scallionUnits || 0) >= 1 ? 'Đủ ✓' : `+ Góp Hành (${myFarm.inventory?.scallion || 0})`}
                                </button>
                              </div>

                              <div className="p-2.5 rounded-2xl bg-white border border-amber-200 flex items-center justify-between gap-2 text-xs">
                                <div>
                                  <div className="font-extrabold text-slate-800">🥓 Thịt Heo &amp; Lạt Củi</div>
                                  <div className="text-[10px] text-slate-500">
                                    Tiến độ: {pot.meatUnits || 0}/1 {pot.meatBy ? `• Góp bởi ${pot.meatBy}` : ''}
                                  </div>
                                </div>
                                {(pot.meatUnits || 0) >= 1 ? (
                                  <span className="px-3 py-1.5 rounded-xl font-black text-[11px] bg-emerald-100 text-emerald-700">Đủ ✓</span>
                                ) : (
                                  <div className="flex gap-1">
                                    <button
                                      type="button"
                                      onClick={() => onContributeBanhChung?.('meat')}
                                      className="px-2 py-1.5 rounded-xl font-black text-[10.5px] bg-rose-500 text-white cursor-pointer"
                                    >
                                      Kho
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onContributeBanhChung?.('meat_gold')}
                                      className="px-2 py-1.5 rounded-xl font-black text-[10.5px] bg-orange-600 text-white cursor-pointer"
                                    >
                                      Chợ 40💰
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    <div className="space-y-2.5">
                      <div className="p-2.5 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-between text-xs font-extrabold text-red-900">
                        <span className="flex items-center gap-1.5">
                          <FarmSpriteIcon id="xuong_phao" className="w-7 h-7" />
                          Kho Nguyên Liệu:
                        </span>
                        <div className="flex gap-2">
                          <span className="px-2 py-0.5 rounded-lg bg-white border border-red-200">
                            🧧 Giấy: {myFarm.items?.firework_paper || 0}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-white border border-amber-200">
                            ✨ Thuốc: {myFarm.items?.firework_powder || 0}
                          </span>
                        </div>
                      </div>

                      {Object.values(FIREWORK_RECIPES).map((fw) => {
                        const owned = myFarm.items?.[fw.id] || 0;
                        const needPaper = fw.materials.firework_paper || 0;
                        const needPowder = fw.materials.firework_powder || 0;
                        const needCrop = 'cropNeed' in fw && fw.cropNeed ? fw.cropNeed : null;
                        return (
                          <div key={fw.id} className="p-3 rounded-2xl bg-white border-2 border-amber-200 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-xs font-extrabold text-slate-800">
                                  {fw.icon} {fw.name} <span className="text-rose-600">(Đang có: {owned})</span>
                                </div>
                                <div className="text-[10.5px] text-slate-500">{fw.desc}</div>
                                <div className="text-[10px] font-bold text-amber-800 mt-0.5">
                                  Công thức: {needPaper}🧧 + {needPowder}✨{needCrop ? ` + ${needCrop.qty}🌽` : ''} → Đốt nổ cả 2 máy!
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => onCraftFirework?.(fw.id)}
                                className="py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer"
                              >
                                🛠️ Chế Tạo 1 Quả
                              </button>
                              <button
                                type="button"
                                disabled={owned <= 0}
                                onClick={() => onLaunchCraftedFirework?.(fw.id)}
                                className={`py-1.5 rounded-xl text-xs font-black ${
                                  owned > 0
                                    ? 'bg-gradient-to-r from-red-600 to-pink-600 text-white shadow cursor-pointer'
                                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                🎆 Đốt Gửi 2 Máy ({owned})
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* MODAL QUẢN LÝ TRANG TRẠI, CHIẾN LƯỢC KINH DOANH & 7 NHÀ THU MUA NPC */}
              {activePanel === 'workers' && (() => {
                const staffCap = getStaffCapacity(myFarm.level, myFarm.officeLv || 1, myFarm.placedStructures, nowMs);
                const hiredList = myFarm.staff || [];
                const farmerCount = hiredList.filter((s) => s.role === 'farmer').length;
                const mgrCount = hiredList.filter((s) => s.role === 'manager').length;
                const activeBuyer = NPC_BUYERS[selectedBuyerId as keyof typeof NPC_BUYERS] || NPC_BUYERS.mai;
                const buyerTrust = myFarm.buyerTrust?.[activeBuyer.id] || 0;
                const nextOfficeCost = 180 * (myFarm.officeLv || 1);

                return (
                  <div className="space-y-3">
                    {/* 3 TAB CHÍNH CỦA QUẢN LÝ TRANG TRẠI */}
                    <div className="grid grid-cols-3 gap-1 bg-amber-100 p-1 rounded-2xl text-[11px] font-extrabold">
                      <button
                        type="button"
                        onClick={() => setMgrTab('staff')}
                        className={`py-1.5 rounded-xl cursor-pointer ${mgrTab === 'staff' ? 'bg-white text-emerald-900 shadow-2xs' : 'text-amber-800'}`}
                      >
                        👥 Nhân Sự
                      </button>
                      <button
                        type="button"
                        onClick={() => setMgrTab('strategy')}
                        className={`py-1.5 rounded-xl cursor-pointer ${mgrTab === 'strategy' ? 'bg-white text-amber-900 shadow-2xs' : 'text-amber-800'}`}
                      >
                        📊 Chiến Lược
                      </button>
                      <button
                        type="button"
                        onClick={() => setMgrTab('buyers')}
                        className={`py-1.5 rounded-xl cursor-pointer ${mgrTab === 'buyers' ? 'bg-white text-rose-800 shadow-2xs' : 'text-amber-800'}`}
                      >
                        🤝 Thu Mua &amp; HĐ
                      </button>
                    </div>

                    {/* 3 HƯỚNG CHUYÊN MÔN HÓA GDD */}
                    <div className="p-2.5 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-300 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-950">
                        <span>🧭 Chuyên Môn Hóa Đế Chế</span>
                        <span className="text-[10px] text-rose-700">
                          {PLAYER_SPECIALTIES[(myFarm.specialty || 'none') as keyof typeof PLAYER_SPECIALTIES]?.name}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(['farmer', 'rancher', 'merchant'] as const).map((spId) => {
                          const sp = PLAYER_SPECIALTIES[spId];
                          const active = (myFarm.specialty || 'none') === spId;
                          return (
                            <button
                              key={spId}
                              type="button"
                              onClick={() => onSelectSpecialty?.(spId)}
                              title={sp.desc}
                              className={`p-1.5 rounded-xl border text-center text-[10px] font-black cursor-pointer ${
                                active
                                  ? 'bg-amber-500 border-amber-700 text-white shadow'
                                  : 'bg-white border-amber-200 text-slate-800 hover:bg-amber-100'
                              }`}
                            >
                              <div className="truncate">{sp.icon} {sp.name}</div>
                              <div className="text-[9px] opacity-85">{active ? 'Đang chọn ✓' : 'Chọn'}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {mgrTab === 'staff' && (
                      <div className="space-y-3">
                        {/* Văn phòng Quản lý Nhân sự chính thức Lv.10+ (FM-01, FM-02, FM-11) */}
                        <div className="p-3 rounded-2xl bg-indigo-50 border-2 border-indigo-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="text-xs font-extrabold text-indigo-950">
                                🏛️ Văn Phòng Quản Lý Nhân Sự (Lv.{myFarm.officeLv || 1})
                              </div>
                              <div className="text-[10px] text-indigo-700 font-bold">
                                {!staffCap.unlocked
                                  ? `FM-01: Mở khóa tuyển chính thức ở Level ${FARM_MANAGEMENT_UNLOCK_LEVEL} (hiện Lv.${myFarm.level || 0})`
                                  : `Nông dân: ${farmerCount}/${staffCap.farmers} • Quản gia: ${mgrCount}/${staffCap.managers}`}
                              </div>
                            </div>
                            {staffCap.unlocked && (myFarm.officeLv || 1) < 5 && (
                              <button
                                type="button"
                                onClick={() => onUpgradeOffice?.()}
                                className="px-2.5 py-1 rounded-xl bg-indigo-600 text-white text-[10.5px] font-black cursor-pointer"
                              >
                                ⬆️ Nâng ({nextOfficeCost}💰)
                              </button>
                            )}
                          </div>

                          {!staffCap.unlocked && (
                            <div className="space-y-1 bg-white/80 p-2 rounded-xl border border-indigo-100 text-[10px] text-slate-600">
                              <div className="font-bold text-indigo-900">Lộ trình mở rộng nhân sự:</div>
                              {MANAGEMENT_LEVEL_TIERS.slice(0, 3).map((t) => (
                                <div key={t.minLevel}>• Lv.{t.minLevel}: {t.label}</div>
                              ))}
                            </div>
                          )}

                          {myFarm.managerReport && (
                            <div className="p-2 rounded-xl bg-white border border-indigo-200 text-[10.5px] text-slate-700 font-semibold">
                              📋 {myFarm.managerReport}
                            </div>
                          )}

                          {hiredList.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[10.5px] font-extrabold text-indigo-950">Đội ngũ đang biên chế:</div>
                              {hiredList.map((stf) => (
                                <div key={stf.uid} className="p-2 rounded-xl bg-white border border-indigo-200 flex items-center justify-between gap-2 text-xs">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <FarmSpriteIcon id={(stf.avatarSprite || 'nam') as FarmSpriteId} className="w-7 h-7 shrink-0" />
                                    <div className="min-w-0">
                                      <div className="font-extrabold text-slate-800 truncate">
                                        {stf.role === 'manager' ? '👔 Quản gia' : '👨‍🌾 Nông dân'} {stf.name} • Hiệu suất {stf.efficiency}
                                      </div>
                                      <div className="text-[10px] text-slate-500">
                                        Lương: {stf.dailyWage}💰/chu kỳ •{' '}
                                        <span className={stf.status === 'paused_unpaid' ? 'text-rose-600 font-black' : 'text-emerald-700 font-bold'}>
                                          {stf.status === 'paused_unpaid' ? '⏸️ Tạm nghỉ (nợ lương)' : `✅ Đang làm (${stf.tasksCompleted || 0} việc)`}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => onFireStaff?.(stf.uid)}
                                    className="px-2 py-1 rounded-lg bg-rose-100 text-rose-700 text-[10px] font-black cursor-pointer shrink-0"
                                  >
                                    Sa thải
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[10.5px] font-extrabold text-indigo-950">📜 Danh sách ứng viên NPC</span>
                            <button
                              type="button"
                              onClick={() => onRefreshCandidates?.()}
                              className="px-2 py-0.5 rounded-lg bg-white border border-indigo-300 text-[10px] font-bold text-indigo-800 flex items-center gap-1 cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" /> Đổi danh sách
                            </button>
                          </div>
                          <div className="space-y-1.5 max-h-40 overflow-y-auto">
                            {(world.recruitPool || []).map((cand) => {
                              const lockedLv = (myFarm.level || 0) < Math.max(FARM_MANAGEMENT_UNLOCK_LEVEL, cand.minLevel || 10);
                              return (
                                <div key={cand.uid} className="p-2 rounded-xl bg-white border border-indigo-200 flex items-center justify-between gap-2 text-xs">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <FarmSpriteIcon id={(cand.avatarSprite || 'nam') as FarmSpriteId} className="w-7 h-7 shrink-0" />
                                    <div className="min-w-0">
                                      <div className="font-extrabold text-slate-800 truncate">
                                        {cand.name} ({cand.role === 'manager' ? 'Quản lý' : cand.skill === 'ranching' ? 'Chăn nuôi' : 'Trồng trọt'})
                                      </div>
                                      <div className="text-[10px] text-slate-500">
                                        Hiệu suất {cand.efficiency} • Lương {cand.dailyWage}💰/chu kỳ • Lv.{cand.minLevel}+
                                      </div>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={lockedLv}
                                    onClick={() => onHireStaff?.(cand)}
                                    className={`shrink-0 px-2.5 py-1 rounded-xl text-[10.5px] font-black ${
                                      lockedLv ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-indigo-600 text-white cursor-pointer'
                                    }`}
                                  >
                                    {lockedLv ? `Lv.${cand.minLevel}` : `Tuyển ${cand.hireFee}💰`}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Gói thuê thời vụ ngắn hạn Lv.3+ */}
                        <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-50 to-amber-50 border-2 border-emerald-300 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-emerald-950">👔 Thuê Thời Vụ Nhanh (Lv.3+)</span>
                            <span className="text-[11px] font-black text-emerald-700">
                              {myFarm.worker && myFarm.worker.expiresAt > nowMs
                                ? `Đang làm (${Math.ceil((myFarm.worker.expiresAt - nowMs) / 60000)}p)`
                                : `Mở ở Lv.${FARM_WORKERS.farmer.minLevel}+`}
                            </span>
                          </div>
                          {myFarm.worker && myFarm.worker.expiresAt > nowMs ? (
                            <div className="p-2.5 rounded-xl bg-white border border-emerald-200 text-xs space-y-1">
                              <div className="font-extrabold text-slate-800">
                                {myFarm.worker.tier === 'manager' ? '👩‍🌾' : '👨‍🌾'} {myFarm.worker.name} đang làm việc tự động!
                              </div>
                              <div className="text-[11px] text-slate-600">
                                Đã thu hộ: <strong>{myFarm.worker.harvestedCount || 0}</strong> lượt • Đã gieo hộ: <strong>{myFarm.worker.plantedCount || 0}</strong> lượt
                              </div>
                              <label className="flex items-center gap-2 pt-1 cursor-pointer text-[11px] font-bold text-emerald-800">
                                <input
                                  type="checkbox"
                                  checked={myFarm.worker.autoReplant !== false}
                                  onChange={(e) => onUpdateWorkerPlan?.(selectedWorkerCrop, e.target.checked)}
                                  className="accent-emerald-600"
                                />
                                <span>Tự động mua giống &amp; gieo lại sau khi thu hoạch</span>
                              </label>
                            </div>
                          ) : (
                            <p className="text-[11px] text-slate-600">
                              Thuê nhanh theo ca ngắn từ Lv.3+ trong lúc chờ mở Văn phòng Nhân sự chính thức Lv.10!
                            </p>
                          )}
                        </div>

                        <div className="p-3 rounded-2xl bg-white border-2 border-amber-200 space-y-2">
                          <div className="text-xs font-extrabold text-amber-950">
                            📈 Kế Hoạch Cây Trồng Chiến Lược (Tự động gieo)
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {Object.values(FARM_CROPS).map((c) => {
                              const locked =
                                (myFarm.level || 0) < (c.minLevel || 0) ||
                                (myFarm.buildings?.garden || 1) < c.minGardenLv;
                              const active = selectedWorkerCrop === c.id;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  disabled={locked}
                                  onClick={() => {
                                    setSelectedWorkerCrop(c.id);
                                    if (myFarm.worker && myFarm.worker.expiresAt > nowMs) {
                                      onUpdateWorkerPlan?.(c.id, myFarm.worker.autoReplant !== false);
                                    }
                                  }}
                                  className={`p-2 rounded-xl border text-left text-[11px] flex items-center justify-between cursor-pointer ${
                                    locked
                                      ? 'bg-slate-100 border-slate-200 opacity-50 cursor-not-allowed'
                                      : active
                                      ? 'bg-emerald-500 border-emerald-700 text-white font-black'
                                      : 'bg-amber-50 border-amber-200 text-slate-800 font-bold hover:bg-amber-100'
                                  }`}
                                >
                                  <span className="truncate">{c.icon} {c.name}</span>
                                  <span className="shrink-0 opacity-85">{c.seedCost}g</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-2">
                          {Object.values(FARM_WORKERS).map((wk) => {
                            const locked = (myFarm.level || 0) < wk.minLevel;
                            return (
                              <div key={wk.tier} className="p-3 rounded-2xl bg-white border-2 border-emerald-200 flex items-center justify-between gap-2">
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <span className="text-2xl shrink-0">{wk.icon}</span>
                                  <div className="min-w-0">
                                    <div className="text-xs font-extrabold text-slate-800">
                                      {wk.name} <span className="text-[10px] text-emerald-700">({Math.round(wk.durationSec / 60)} phút)</span>
                                    </div>
                                    <div className="text-[10.5px] text-slate-500">{wk.desc}</div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={locked}
                                  onClick={() => onHireWorker?.(wk.tier as 'farmer' | 'manager', selectedWorkerCrop)}
                                  className={`shrink-0 px-3 py-2 rounded-xl text-xs font-black ${
                                    locked
                                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                      : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                                  }`}
                                >
                                  {locked ? `Lv.${wk.minLevel}` : `Thuê ${wk.costGold}💰`}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {mgrTab === 'strategy' && (
                      <div className="space-y-3">
                        {/* 3 Mô hình Kinh Doanh A / B / C */}
                        <div className="p-3 rounded-2xl bg-white border-2 border-amber-200 space-y-2">
                          <div className="text-xs font-extrabold text-amber-950">🏢 Mô Hình Kinh Doanh Trang Trại</div>
                          <div className="space-y-1.5">
                            {Object.values(BUSINESS_MODELS).map((bm) => {
                              const active = (myFarm.businessModel || 'agriculture') === bm.id;
                              return (
                                <button
                                  key={bm.id}
                                  type="button"
                                  onClick={() => onSelectBusinessModel?.(bm.id as BusinessModelId)}
                                  className={`w-full p-2.5 rounded-xl border-2 text-left flex items-center justify-between gap-2 cursor-pointer ${
                                    active
                                      ? 'bg-amber-500 border-amber-700 text-white'
                                      : 'bg-amber-50 border-amber-200 text-slate-800 hover:bg-amber-100'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-extrabold">{bm.icon} {bm.name}</div>
                                    <div className={`text-[10px] ${active ? 'text-amber-50' : 'text-slate-500'}`}>
                                      {bm.focusLabel} • {bm.pros}
                                    </div>
                                  </div>
                                  <span className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-black ${active ? 'bg-white text-amber-900' : 'bg-white text-amber-800'}`}>
                                    {active ? 'Đang dùng ✓' : bm.switchCost > 0 ? `${bm.switchCost}💰` : 'Chọn'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Chế độ Tự Động & Bảng Kế Hoạch Kinh Doanh */}
                        <div className="p-3 rounded-2xl bg-emerald-50 border-2 border-emerald-200 space-y-2.5">
                          <div className="text-xs font-extrabold text-emerald-950">⚙️ Chế Độ Tự Động &amp; Bảng Kế Hoạch</div>
                          <div className="grid grid-cols-3 gap-1">
                            {Object.values(AUTOMATION_MODES).map((am) => (
                              <button
                                key={am.id}
                                type="button"
                                onClick={() => setModeDraft(am.id as AutomationMode)}
                                className={`p-1.5 rounded-xl border text-[10px] font-extrabold cursor-pointer ${
                                  modeDraft === am.id
                                    ? 'bg-emerald-600 border-emerald-800 text-white'
                                    : 'bg-white border-emerald-200 text-slate-700'
                                }`}
                              >
                                <div>{am.icon}</div>
                                <div className="truncate">{am.name.replace('Chế độ ', 'CĐ ')}</div>
                              </button>
                            ))}
                          </div>
                          <p className="text-[10px] text-emerald-900 bg-white/80 px-2 py-1 rounded-lg">
                            {AUTOMATION_MODES[modeDraft]?.desc}
                          </p>

                          <div className="grid grid-cols-2 gap-2 text-[11px]">
                            <label className="space-y-0.5">
                              <span className="font-bold text-slate-700">Cây chủ lực ({planDraft.primaryRatioPct}% đất)</span>
                              <select
                                value={planDraft.primaryCropId}
                                onChange={(e) => setPlanDraft((d) => ({ ...d, primaryCropId: e.target.value }))}
                                className="w-full px-2 py-1 rounded-xl border border-emerald-300 bg-white"
                              >
                                {Object.values(FARM_CROPS).map((c) => (
                                  <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-0.5">
                              <span className="font-bold text-slate-700">Cây trồng phụ</span>
                              <select
                                value={planDraft.secondaryCropId}
                                onChange={(e) => setPlanDraft((d) => ({ ...d, secondaryCropId: e.target.value }))}
                                className="w-full px-2 py-1 rounded-xl border border-emerald-300 bg-white"
                              >
                                {Object.values(FARM_CROPS).map((c) => (
                                  <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-0.5">
                              <span className="font-bold text-slate-700">Tỷ lệ cây chính (%)</span>
                              <select
                                value={planDraft.primaryRatioPct}
                                onChange={(e) => setPlanDraft((d) => ({ ...d, primaryRatioPct: Number(e.target.value) }))}
                                className="w-full px-2 py-1 rounded-xl border border-emerald-300 bg-white"
                              >
                                <option value={50}>50% / 50%</option>
                                <option value={60}>60% / 40%</option>
                                <option value={80}>80% / 20%</option>
                                <option value={100}>100% Chủ lực</option>
                              </select>
                            </label>
                            <label className="space-y-0.5">
                              <span className="font-bold text-slate-700">Ngân sách tối đa/chu kỳ</span>
                              <input
                                type="number"
                                min={20}
                                value={planDraft.maxBudgetPerCycle}
                                onChange={(e) => setPlanDraft((d) => ({ ...d, maxBudgetPerCycle: Number(e.target.value) }))}
                                className="w-full px-2 py-1 rounded-xl border border-emerald-300 bg-white"
                              />
                            </label>
                            <label className="space-y-0.5">
                              <span className="font-bold text-slate-700">Giữ thức ăn tối thiểu</span>
                              <input
                                type="number"
                                min={0}
                                value={planDraft.minFeedReserve}
                                onChange={(e) => setPlanDraft((d) => ({ ...d, minFeedReserve: Number(e.target.value) }))}
                                className="w-full px-2 py-1 rounded-xl border border-emerald-300 bg-white"
                              />
                            </label>
                            <label className="space-y-0.5">
                              <span className="font-bold text-slate-700">Nhà thu mua ưu tiên</span>
                              <select
                                value={planDraft.preferredBuyerId}
                                onChange={(e) => setPlanDraft((d) => ({ ...d, preferredBuyerId: e.target.value }))}
                                className="w-full px-2 py-1 rounded-xl border border-emerald-300 bg-white"
                              >
                                {Object.values(NPC_BUYERS).map((nb) => (
                                  <option key={nb.id} value={nb.id}>{nb.avatar} {nb.name}</option>
                                ))}
                              </select>
                            </label>
                          </div>
                          <button
                            type="button"
                            onClick={() => onUpdateBusinessPlan?.(planDraft, modeDraft)}
                            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                          >
                            💾 Lưu Kế Hoạch &amp; Kích Hoạt Cho Quản Gia
                          </button>
                        </div>
                      </div>
                    )}

                    {mgrTab === 'buyers' && (
                      <div className="space-y-3">
                        {/* 7 Nhà Thu Mua NPC */}
                        <div className="flex gap-1 overflow-x-auto pb-1">
                          {Object.values(NPC_BUYERS).map((nb) => (
                            <button
                              key={nb.id}
                              type="button"
                              onClick={() => setSelectedBuyerId(nb.id)}
                              className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold cursor-pointer ${
                                selectedBuyerId === nb.id
                                  ? 'bg-rose-500 border-rose-700 text-white'
                                  : 'bg-white border-amber-200 text-slate-800'
                              }`}
                            >
                              {nb.avatar} {nb.name}
                            </button>
                          ))}
                        </div>

                        <div className="p-3 rounded-2xl bg-rose-50 border-2 border-rose-200 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-xs font-extrabold text-rose-950">
                                {activeBuyer.avatar} {activeBuyer.name} – {activeBuyer.roleTitle}
                              </div>
                              <div className="text-[10.5px] text-slate-600">{activeBuyer.desc}</div>
                            </div>
                            <span className="shrink-0 px-2 py-0.5 rounded-lg bg-white border border-rose-200 text-[10px] font-black text-rose-700">
                              Uy tín: {buyerTrust}
                            </span>
                          </div>
                          <div className="space-y-1.5 max-h-40 overflow-y-auto">
                            {inventoryEntries.length === 0 ? (
                              <div className="text-[11px] text-slate-500 text-center py-2">Kho hiện đang trống.</div>
                            ) : (
                              inventoryEntries.map(([gid, qty]) => {
                                const info = getFarmGoodInfo(gid);
                                const wants = activeBuyer.wants.includes('all') || activeBuyer.wants.includes(gid);
                                const price = calculateNpcBuyerPrice(gid, activeBuyer.id, 'normal', buyerTrust);
                                return (
                                  <div key={gid} className="p-2 rounded-xl bg-white border border-rose-100 flex items-center justify-between gap-2 text-xs">
                                    <div>
                                      <div className="font-extrabold text-slate-800">
                                        {info.icon} {info.name} (x{qty})
                                        {wants && <span className="ml-1 text-[9.5px] text-emerald-700 font-black">★ Cần mua</span>}
                                      </div>
                                      <div className="text-[10px] text-amber-800 font-bold">{price}💰/món</div>
                                    </div>
                                    <div className="flex gap-1">
                                      <button
                                        type="button"
                                        onClick={() => onSellToBuyer?.(activeBuyer.id, gid, 1)}
                                        className="px-2 py-1 rounded-lg bg-rose-500 text-white text-[10.5px] font-black cursor-pointer"
                                      >
                                        Giao 1
                                      </button>
                                      {qty > 1 && (
                                        <button
                                          type="button"
                                          onClick={() => onSellToBuyer?.(activeBuyer.id, gid, qty)}
                                          className="px-2 py-1 rounded-lg bg-amber-600 text-white text-[10.5px] font-black cursor-pointer"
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
                        </div>

                        {/* Hợp Đồng Cung Cấp (Open -> Accepted -> In Progress -> Completed) */}
                        <div className="space-y-2">
                          <div className="text-xs font-extrabold text-amber-950">📜 Hợp Đồng Cung Cấp Định Kỳ</div>
                          {(world.supplyContracts || []).map((sc: SupplyContract) => {
                            const info = getFarmGoodInfo(sc.goodId);
                            const have = myFarm.inventory?.[sc.goodId] || 0;
                            const pct = Math.min(100, Math.round((sc.deliveredQty / Math.max(1, sc.qty)) * 100));
                            const done = sc.status === 'completed';
                            const closed = done || sc.status === 'expired' || sc.status === 'cancelled';
                            return (
                              <div key={sc.uid} className="p-2.5 rounded-2xl bg-white border-2 border-amber-200 space-y-1.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="font-extrabold text-slate-800">{sc.buyerName}</div>
                                  <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[9.5px] font-black uppercase">
                                    {sc.status}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-600">
                                  Cần: <strong>{info.icon} {sc.qty} {info.name}</strong> ({sc.priceEach}💰/món • Thưởng +{sc.bonusGold}💰)
                                </div>
                                <div className="w-full h-2 rounded-full bg-amber-100 overflow-hidden">
                                  <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                                </div>
                                <div className="flex items-center justify-between pt-0.5">
                                  <span className="text-[10px] text-slate-500">
                                    Đã góp: {sc.deliveredQty}/{sc.qty} • Kho bạn có: {have}
                                  </span>
                                  <div className="flex gap-1">
                                    {sc.status === 'open' && (
                                      <button
                                        type="button"
                                        onClick={() => onAcceptSupplyContract?.(sc.uid)}
                                        className="px-2.5 py-1 rounded-xl bg-blue-600 text-white text-[10.5px] font-black cursor-pointer"
                                      >
                                        Nhận HĐ
                                      </button>
                                    )}
                                    {!closed && (sc.status === 'accepted' || sc.status === 'in_progress') && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={have <= 0}
                                          onClick={() => onDeliverSupplyContract?.(sc.uid)}
                                          className={`px-2.5 py-1 rounded-xl text-[10.5px] font-black ${
                                            have > 0 ? 'bg-emerald-600 text-white cursor-pointer' : 'bg-slate-200 text-slate-400'
                                          }`}
                                        >
                                          📦 Giao Hàng
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onCancelSupplyContract?.(sc.uid)}
                                          className="px-2 py-1 rounded-xl bg-slate-100 text-slate-600 text-[10px] font-bold cursor-pointer"
                                        >
                                          Hủy
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* MODAL HÒM THƯ THÔNG BÁO & ĐƠN ĐẶT HÀNG YÊU CẦU */}
              {activePanel === 'mailbox' && (() => {
                const orders = myFarm.specialOrders || [];
                const mails = myFarm.mailbox || [];
                const unreadMails = mails.filter((m) => !m.read).length;
                const openOrderCnt = orders.filter((o) => o.status === 'pending' || o.status === 'accepted').length;
                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-1 bg-amber-100 p-1 rounded-2xl text-xs font-extrabold">
                      <button
                        type="button"
                        onClick={() => setMailTab('orders')}
                        className={`py-1.5 rounded-xl cursor-pointer ${mailTab === 'orders' ? 'bg-white text-amber-950 shadow-2xs' : 'text-amber-800'}`}
                      >
                        📋 Đơn Yêu Cầu ({openOrderCnt})
                      </button>
                      <button
                        type="button"
                        onClick={() => setMailTab('inbox')}
                        className={`py-1.5 rounded-xl cursor-pointer ${mailTab === 'inbox' ? 'bg-white text-blue-900 shadow-2xs' : 'text-amber-800'}`}
                      >
                        📬 Hòm Thư ({unreadMails} mới)
                      </button>
                    </div>

                    {mailTab === 'orders' ? (
                      <div className="space-y-2.5">
                        <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-300 flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-amber-950 font-semibold">
                            🔥 Đơn đặt hàng tự động đổ về hằng ngày với <strong>siêu lợi nhuận</strong>. Đơn đã nhận nếu trễ hạn sẽ bị <strong>trừ Gold &amp; Kim cương đền bù</strong>!
                          </span>
                          <button
                            type="button"
                            onClick={() => onRefreshDailyOrders?.()}
                            className="shrink-0 px-2.5 py-1.5 rounded-xl bg-amber-500 text-white font-black text-[10.5px] cursor-pointer"
                          >
                            + Đơn Mới
                          </button>
                        </div>

                        {orders.map((ord: SpecialOrder) => {
                          const remSec = ord.deadlineAt ? Math.max(0, Math.ceil((ord.deadlineAt - nowMs) / 1000)) : ord.durationSec;
                          const canDeliver = Object.entries(ord.reqs || {}).every(
                            ([gid, need]) => (myFarm.inventory?.[gid] || 0) >= Number(need || 0)
                          );
                          return (
                            <div
                              key={ord.uid}
                              className={`p-3 rounded-2xl border-2 space-y-2 ${
                                ord.status === 'accepted'
                                  ? 'bg-emerald-50/70 border-emerald-400'
                                  : ord.status === 'failed_penalized'
                                  ? 'bg-rose-50 border-rose-300 opacity-85'
                                  : ord.status === 'completed' || ord.status === 'declined'
                                  ? 'bg-slate-50 border-slate-200 opacity-75'
                                  : 'bg-white border-amber-300'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-xs font-extrabold text-slate-900">
                                    {ord.clientAvatar} {ord.title}
                                  </div>
                                  <div className="text-[10px] text-slate-500 font-semibold">
                                    Khách đặt: {ord.clientName}
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 px-2 py-0.5 rounded-lg text-[9.5px] font-black ${
                                    ord.status === 'pending'
                                      ? 'bg-amber-100 text-amber-900'
                                      : ord.status === 'accepted'
                                      ? 'bg-emerald-600 text-white animate-pulse'
                                      : ord.status === 'completed'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : ord.status === 'failed_penalized'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  {ord.status === 'pending'
                                    ? 'Chờ nhận'
                                    : ord.status === 'accepted'
                                    ? `⏳ Còn ${formatDurationSec(remSec)}`
                                    : ord.status === 'completed'
                                    ? 'Đã giao ✓'
                                    : ord.status === 'failed_penalized'
                                    ? 'Quá hạn (Đã phạt)'
                                    : 'Đã từ chối'}
                                </span>
                              </div>

                              <div className="flex flex-wrap gap-1.5">
                                {Object.entries(ord.reqs || {}).map(([gid, need]) => {
                                  const info = getFarmGoodInfo(gid);
                                  const have = myFarm.inventory?.[gid] || 0;
                                  return (
                                    <span
                                      key={gid}
                                      className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold border ${
                                        have >= Number(need)
                                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                          : 'bg-rose-50 border-rose-200 text-rose-700'
                                      }`}
                                    >
                                      {info.icon} {info.name}: {have}/{need}
                                    </span>
                                  );
                                })}
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px] font-extrabold pt-0.5">
                                <span className="text-emerald-700">
                                  🎁 Lợi nhuận: +{ord.rewardGold}💰 • +{ord.rewardDiamonds}💎 • +{ord.rewardRep}⭐
                                </span>
                                <span className="text-rose-700">
                                  ⚖️ Hạn {formatDurationSec(ord.durationSec)} • Phạt: -{ord.penaltyGold}💰 -{ord.penaltyDiamonds}💎
                                </span>
                              </div>

                              {ord.status === 'pending' && (
                                <div className="grid grid-cols-2 gap-1.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => onAcceptSpecialOrder?.(ord.uid)}
                                    className="py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                                  >
                                    ✅ Chấp Nhận Đơn
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeclineSpecialOrder?.(ord.uid)}
                                    className="py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                                  >
                                    ❌ Từ Chối
                                  </button>
                                </div>
                              )}

                              {ord.status === 'accepted' && (
                                <button
                                  type="button"
                                  onClick={() => onCompleteSpecialOrder?.(ord.uid)}
                                  className={`w-full py-2 rounded-xl text-xs font-black cursor-pointer ${
                                    canDeliver
                                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow'
                                      : 'bg-amber-200 text-amber-900'
                                  }`}
                                >
                                  {canDeliver ? `📦 Giao Hoàn Thành (+${ord.rewardGold}💰 +${ord.rewardDiamonds}💎)` : '⏳ Chưa đủ hàng trong Kho — Bấm xem món thiếu'}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-blue-950">📬 Hòm Thư Nông Trại</span>
                          {unreadMails > 0 && (
                            <button
                              type="button"
                              onClick={() => onMarkMailsRead?.()}
                              className="px-2.5 py-1 rounded-xl bg-blue-600 text-white text-[10.5px] font-black cursor-pointer"
                            >
                              ✓ Đánh dấu đã đọc hết
                            </button>
                          )}
                        </div>
                        {mails.length === 0 ? (
                          <div className="p-4 text-center text-xs text-slate-500">Hòm thư hiện chưa có thông báo nào.</div>
                        ) : (
                          mails.map((m: FarmMailItem) => (
                            <div
                              key={m.uid}
                              className={`p-3 rounded-2xl border-2 space-y-1 ${
                                m.kind === 'order_penalty'
                                  ? 'bg-rose-50 border-rose-300'
                                  : m.kind === 'order_done'
                                  ? 'bg-emerald-50 border-emerald-300'
                                  : !m.read
                                  ? 'bg-blue-50 border-blue-300'
                                  : 'bg-white border-amber-200 opacity-85'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-xs font-extrabold text-slate-900">{m.title}</div>
                                <span className="text-[10px] text-slate-500 shrink-0">
                                  {new Date(m.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-700 leading-relaxed">{m.body}</p>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* MODAL ĐÁM CƯỚI & HÔN NHÂN ĐÔI TA */}
              {activePanel === 'wedding' && (() => {
                const wed = world.wedding;
                const isMarriedNow = Boolean(wed?.married);
                const curRingLv = Math.max(1, Number(wed?.ringLevel || 1));
                const ringTier = WEDDING_RING_TIERS[curRingLv - 1] || WEDDING_RING_TIERS[0];
                const nextRing = curRingLv < WEDDING_RING_TIERS.length ? WEDDING_RING_TIERS[curRingLv] : null;
                const partyCdRem = Math.max(0, Math.ceil(((wed?.lastPartyAt || 0) + 180000 - nowMs) / 1000));
                const goal = wed?.goalDiamonds || WEDDING_GOAL_DIAMONDS;
                const fund = wed?.fundDiamonds || 0;

                return (
                  <div className="space-y-3 text-center">
                    <div className="p-3.5 rounded-3xl bg-gradient-to-br from-rose-50 via-pink-50 to-amber-50 border-2 border-rose-200 space-y-2.5">
                      <div className="flex items-center justify-center gap-3">
                        <FarmSpriteIcon id="chu_re" className="w-14 h-14" />
                        <span className="text-3xl animate-pulse">{isMarriedNow ? ringTier.icon : '💍'}</span>
                        <FarmSpriteIcon id="co_dau" className="w-14 h-14" />
                      </div>
                      <h4 className="font-serif font-extrabold text-base text-rose-800">
                        {isMarriedNow ? `💍 ${boyName} & ${girlName} Đã Thành Thân!` : 'Quỹ Kim Cương Thành Thân'}
                      </h4>

                      {/* Chọn Chủ Đề Lễ Đường & Lời Thề Trăm Năm */}
                      <div className="p-2.5 rounded-2xl bg-white/90 border border-rose-200 space-y-2 text-left">
                        <div className="flex items-center justify-between text-[11px] font-black text-rose-900">
                          <span>🎨 Chủ đề Thảm &amp; Lễ Đường</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {Object.values(WEDDING_THEMES).map((th) => {
                            const activeTh = (weddingThemeDraft || wed?.theme || 'royal_red') === th.id;
                            return (
                              <button
                                key={th.id}
                                type="button"
                                onClick={() => setWeddingThemeDraft(th.id as WeddingThemeId)}
                                className={`py-1.5 px-1 rounded-xl border text-[10.5px] font-black cursor-pointer ${
                                  activeTh
                                    ? 'bg-rose-500 border-rose-700 text-white shadow-2xs'
                                    : 'bg-rose-50 border-rose-200 text-rose-900'
                                }`}
                              >
                                {th.icon} {th.name.split(' ')[0]}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            maxLength={60}
                            value={vowDraft}
                            onChange={(e) => setVowDraft(e.target.value)}
                            placeholder="Lời thề của bạn trên Lễ Đường..."
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50/40 text-xs font-bold text-slate-800 focus:outline-none focus:border-rose-400"
                          />
                          <button
                            type="button"
                            onClick={() => onSaveWeddingSettings?.(weddingThemeDraft, vowDraft)}
                            className="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-black cursor-pointer shrink-0"
                          >
                            Lưu
                          </button>
                        </div>
                      </div>

                      {isMarriedNow ? (
                        <div className="space-y-2.5 text-left">
                          {/* Giấy Chứng Nhận Thành Thân */}
                          <div className="p-2.5 rounded-2xl bg-white border-2 border-amber-300 space-y-1 text-[11px]">
                            <div className="flex items-center justify-between font-black text-amber-900">
                              <span>📜 Thiệp Hôn Nhân Đôi Ta</span>
                              <span className="text-rose-600">Tiệc: {wed?.partyCount || 0} lần</span>
                            </div>
                            <div className="text-slate-700">
                              👑 <strong>{boyName}:</strong> &quot;{wed?.boyVow || 'Nguyện bên em trọn đời!'}&quot;
                            </div>
                            <div className="text-slate-700">
                              🎀 <strong>{girlName}:</strong> &quot;{wed?.girlVow || 'Nguyện bên anh sớm hôm!'}&quot;
                            </div>
                          </div>

                          {/* Nâng Cấp Nhẫn Cưới & Đặc Quyền Vợ Chồng */}
                          <div className="p-2.5 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-black text-amber-950">
                                {ringTier.icon} {ringTier.name} (Lv.{curRingLv}/5)
                              </span>
                              <span className="text-[10.5px] font-black text-emerald-700">+{ringTier.sellBonusPct}%💰</span>
                            </div>
                            <div className="text-[10.5px] text-amber-900 font-semibold">{ringTier.desc}</div>
                            {nextRing ? (
                              <button
                                type="button"
                                onClick={() => onUpgradeWeddingRing?.()}
                                className="w-full py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[11px] font-black cursor-pointer"
                              >
                                💎 Nâng Nhẫn Lv.{nextRing.level} ({nextRing.costDiamonds}💎 → +{nextRing.sellBonusPct}%💰)
                              </button>
                            ) : (
                              <div className="text-center text-[10.5px] font-black text-emerald-700">
                                ✨ Nhẫn Kim Cương Cấp Tối Đa!
                              </div>
                            )}
                          </div>

                          {/* Khai Tiệc Cưới & Diễn Lại Nghi Thức */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              disabled={partyCdRem > 0}
                              onClick={() => onHostWeddingParty?.()}
                              className={`py-2 px-3 rounded-2xl text-xs font-black shadow-sm ${
                                partyCdRem > 0
                                  ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                  : 'bg-gradient-to-r from-amber-500 to-rose-500 text-white cursor-pointer'
                              }`}
                            >
                              {partyCdRem > 0
                                ? `🥂 Chờ Tiệc (${partyCdRem}s)`
                                : '🥂 Khai Tiệc Mừng Hỷ (+180💰 +1💎)'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onClosePanel();
                                onReplayWedding?.();
                              }}
                              className="py-2 px-3 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white text-xs font-black shadow-sm cursor-pointer"
                            >
                              🎬 Diễn Lại Nghi Thức Bước Lên Thảm Đỏ
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-1 text-left">
                            <div className="flex justify-between text-xs font-extrabold text-rose-800">
                              <span>Quỹ Nhẫn Cưới ({fund}/{goal} 💎)</span>
                              <span>🎁 +500💰 &amp; +100⭐ + Buff Nhẫn!</span>
                            </div>
                            <div className="w-full h-3 rounded-full bg-rose-100 border border-rose-300 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                                style={{ width: `${Math.min(100, Math.round((fund / Math.max(1, goal)) * 100))}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                              <span>👑 {boyName}: {wed?.boyContributed || 0}💎</span>
                              <span>🎀 {girlName}: {wed?.girlContributed || 0}💎</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => onContributeWedding?.(1)}
                              className="py-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-white text-xs font-black cursor-pointer"
                            >
                              +1 💎 Góp Quỹ
                            </button>
                            <button
                              type="button"
                              onClick={() => onContributeWedding?.(5)}
                              className="py-2 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-black cursor-pointer"
                            >
                              +5 💎 Góp Nhanh
                            </button>
                          </div>

                          {fund >= goal && (
                            <button
                              type="button"
                              onClick={() => onHoldWedding?.()}
                              className="w-full py-3 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white text-sm font-black shadow-lg animate-bounce cursor-pointer"
                            >
                              💒 Tổ Chức Đám Cưới Thành Thân Ngay!
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}

              {activePanel === 'quests' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-1 bg-sky-100 p-1 rounded-2xl text-xs font-extrabold">
                    <button
                      type="button"
                      onClick={() => setQuestTab('main')}
                      className={`py-1.5 rounded-xl cursor-pointer ${questTab === 'main' ? 'bg-white text-sky-900 shadow-2xs' : 'text-sky-700'}`}
                    >
                      ⭐ Nhiệm Vụ Chính
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuestTab('daily')}
                      className={`py-1.5 rounded-xl cursor-pointer ${questTab === 'daily' ? 'bg-white text-sky-900 shadow-2xs' : 'text-sky-700'}`}
                    >
                      ☀️ Hằng Ngày
                    </button>
                  </div>

                  {questTab === 'main'
                    ? MAIN_STORY_QUESTS.map((q) => {
                        const cur = myFarm.questStats?.[q.metric as keyof typeof myFarm.questStats] || 0;
                        const done = Boolean(myFarm.claimedQuests?.[q.id]);
                        const ready = !done && cur >= q.target;
                        return (
                          <div key={q.id} className="p-3 rounded-2xl bg-white border-2 border-sky-200 flex items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-extrabold text-slate-800">{q.title}</div>
                              <div className="text-[11px] text-emerald-700 font-bold">{q.rewardLabel}</div>
                              <div className="text-[10px] text-slate-500">
                                Tiến độ: {Math.min(cur, q.target)}/{q.target}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!ready}
                              onClick={() => onClaimQuest(q.id, false)}
                              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black ${
                                done
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : ready
                                  ? 'bg-sky-500 text-white cursor-pointer'
                                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              {done ? 'Đã xong' : ready ? 'Nhận' : 'Chưa đủ'}
                            </button>
                          </div>
                        );
                      })
                    : DAILY_FARM_QUESTS.map((q) => {
                        const cur = Number((myFarm.dailyQuestStats as Record<string, unknown> | undefined)?.[q.metric] || 0);
                        const done = Boolean(myFarm.claimedDailyQuests?.[q.id]);
                        const ready = !done && cur >= q.target;
                        return (
                          <div key={q.id} className="p-3 rounded-2xl bg-white border-2 border-amber-200 flex items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-extrabold text-slate-800">{q.title}</div>
                              <div className="text-[11px] text-emerald-700 font-bold">{q.rewardLabel}</div>
                              <div className="text-[10px] text-slate-500">
                                Hôm nay: {Math.min(cur, q.target)}/{q.target}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!ready}
                              onClick={() => onClaimQuest(q.id, true)}
                              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black ${
                                done
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : ready
                                  ? 'bg-amber-500 text-white cursor-pointer'
                                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              {done ? 'Đã nhận' : ready ? 'Nhận' : 'Chưa đủ'}
                            </button>
                          </div>
                        );
                      })}
                </div>
              )}

              {activePanel === 'achievements' && (
                <div className="space-y-2">
                  {FARM_ACHIEVEMENTS.map((ach) => {
                    const cur = myFarm.questStats?.[ach.metric as keyof typeof myFarm.questStats] || 0;
                    const claimed = Boolean(myFarm.claimedQuests?.[ach.id]);
                    const ready = cur >= ach.target && !claimed;
                    return (
                      <div key={ach.id} className="p-3 rounded-2xl bg-white border-2 border-amber-300 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Award className="w-6 h-6 text-amber-500 shrink-0" />
                          <div>
                            <div className="text-xs font-extrabold text-slate-800">{ach.title}</div>
                            <div className="text-[10px] text-slate-500">{ach.desc} ({Math.min(cur, ach.target)}/{ach.target})</div>
                            <div className="text-[11px] font-bold text-cyan-700">
                              +{ach.rewardDiamonds}💎 • +{ach.rewardGold}💰 • +{ach.rewardRep}⭐
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!ready}
                          onClick={() => onClaimAchievement(ach.id)}
                          className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black ${
                            claimed
                              ? 'bg-emerald-100 text-emerald-700'
                              : ready
                              ? 'bg-amber-500 text-white cursor-pointer'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {claimed ? 'Đã nhận' : ready ? 'Nhận 💎' : 'Đang cày'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {activePanel === 'raids' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-2xl bg-gradient-to-r from-purple-900 to-rose-900 text-white space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-300">
                      <span>🛡️ Điều kiện PvP: Từ Level {MIN_PVP_LEVEL}+</span>
                      <span>Lượt hôm nay: {myFarm.dailyRaidCount || 0}/{DAILY_MAX_RAIDS}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold">
                      <span className="flex items-center gap-1.5"><FarmSpriteIcon id="ao_phu_thuy" className="w-4 h-4" /> Áo choàng: {myFarm.items?.invis_cloak || 0}</span>
                      <span className="flex items-center gap-1.5"><FarmSpriteIcon id="thit" className="w-4 h-4" /> Xương thịt: {myFarm.items?.meat_decoy || 0}</span>
                      <span className="flex items-center gap-1.5"><FarmSpriteIcon id="cho" className="w-4 h-4" /> Chó giữ nhà: {myFarm.guardActive ? 'Bật' : 'Tắt'}</span>
                      <span className="flex items-center gap-1.5"><FarmSpriteIcon id="bun_tam" className="w-4 h-4" /> Bẫy bùn: {myFarm.items?.mud_trap || 0}</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClosePanel();
                          onActivateInvis();
                        }}
                        className="flex-1 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                      >
                        {stealthRemainSec > 0
                          ? `🫥 Sang Nhà ${partnerName} (${stealthRemainSec}s)`
                          : '🫥 Bật Tàn Hình & Đột Nhập'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClosePanel();
                          onEnterRaidMode();
                        }}
                        className="px-3 py-2 rounded-xl bg-white/15 text-white text-xs font-bold cursor-pointer"
                      >
                        👀 Sang Thăm
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>📹 Camera An Ninh</span>
                    <button
                      type="button"
                      onClick={onRefreshCloud}
                      className="text-sky-600 flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" /> Làm mới
                    </button>
                  </div>
                  {(world.raidLogs || []).map((log) => (
                    <div key={log.uid} className="p-2 rounded-xl bg-white border border-amber-200 text-xs text-slate-700">
                      {log.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
}
