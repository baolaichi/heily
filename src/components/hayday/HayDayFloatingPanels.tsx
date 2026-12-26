import { useState } from 'react';
import {
  Award,
  Gem,
  Hammer,
  RefreshCw,
  Store,
  Trash2,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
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
  FARM_ACHIEVEMENTS,
  FARM_CROPS,
  FARM_DECORATIONS,
  FARM_ITEMS,
  FARM_PRODUCTS,
  FARM_ANIMALS,
  FARM_QUESTS,
  getAnimalProgress,
  getFarmGoodInfo,
  getMeatPriceBonusMultiplier,
  getPlotProgress,
  getSlaughterSlotCount,
  getUnlockedBarnCount,
  getUnlockedPlotCount,
} from '../../data/farmData';

interface HayDayFloatingPanelsProps {
  activePanel: FloatingPanelId;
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
  onCloseContext: () => void;
  onOpenPanel: (panel: FloatingPanelId) => void;
  onSetTool: (mode: ActiveToolMode) => void;
  onPlantCrop: (plotIdx: number, cropId: string) => void;
  onHarvestPlot: (plotIdx: number) => void;
  onRaiseAnimal: (barnIdx: number, animalId: string) => void;
  onCollectByproduct: (barnIdx: number) => void;
  onSendToSlaughterhouse: (barnIdx: number) => void;
  onCookCombo: (comboId: string) => void;
  onCollectAll: () => void;
  onUseFertilizer: (targetType: 'plot' | 'animal', idx: number) => void;
  onInstantDiamondFinish: (kind: 'plot' | 'animal' | 'slaughter', idxOrUid: number | string) => void;
  onUpgradeBuilding: (bKey: BuildingKey) => void;
  onBuyItem: (itemId: string) => void;
  onSellToNpc: (goodId: string, qty: number) => void;
  onListCoupleMarket: (goodId: string, qty: number, priceEach: number) => void;
  onBuyCoupleMarket: (listing: MarketListing) => void;
  onClaimQuest: (questId: string) => void;
  onClaimAchievement: (achId: string) => void;
  onActivateInvis: () => void;
  onEnterRaidMode: () => void;
  onSteal: (targetType: 'plot' | 'animal' | 'slaughterhouse', idx: number) => void;
  onRemoveDecoration: (uid: string) => void;
  onRefreshCloud: () => void;
}

export default function HayDayFloatingPanels({
  activePanel,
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
  onCloseContext,
  onOpenPanel,
  onSetTool,
  onPlantCrop,
  onHarvestPlot,
  onRaiseAnimal,
  onCollectByproduct,
  onSendToSlaughterhouse,
  onCookCombo,
  onCollectAll,
  onUseFertilizer,
  onInstantDiamondFinish,
  onUpgradeBuilding,
  onBuyItem,
  onSellToNpc,
  onListCoupleMarket,
  onBuyCoupleMarket,
  onClaimQuest,
  onClaimAchievement,
  onActivateInvis,
  onEnterRaidMode,
  onSteal,
  onRemoveDecoration,
  onRefreshCloud,
}: HayDayFloatingPanelsProps) {
  const [shopTab, setShopTab] = useState<'buy' | 'npc' | 'couple'>('buy');
  const [draft, setDraft] = useState({ goodId: '', qty: 1, priceEach: 50 });

  const inventoryEntries = Object.entries(myFarm.inventory || {}).filter(([, q]) => Number(q) > 0);

  const getNpcPrice = (goodId: string) => {
    const info = getFarmGoodInfo(goodId);
    const isHot = (world.hotDemands || []).includes(goodId);
    const meatBonus =
      info.kind === 'meat' || info.kind === 'combo'
        ? getMeatPriceBonusMultiplier(myFarm.buildings?.slaughterhouse)
        : 1;
    return Math.round(info.sellPrice * (isHot ? 1.4 : 1) * meatBonus);
  };

  const renderContextBody = () => {
    if (!contextTarget || contextTarget.type === 'ground' || contextTarget.type === 'landmark') return null;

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
                  {isStealthActive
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
            ) : (
              <p className="text-xs text-slate-600">
                {cfg ? `Còn ${prog.remainingSec}s mới chín.` : 'Chưa trồng cây để trộm.'}
              </p>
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
            {cfg && prog.mature ? (
              <button
                type="button"
                onClick={() => onSteal('animal', contextTarget.index)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-rose-600 text-white text-xs font-black shadow cursor-pointer"
              >
                🥷 Cuỗm Thành Phẩm Ngay!
              </button>
            ) : (
              <p className="text-xs text-slate-500">Chưa có vật nuôi trưởng thành.</p>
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
      const unlocked = getUnlockedPlotCount(myFarm.buildings?.house);
      if (idx >= unlocked) {
        return (
          <div className="space-y-3 text-center">
            <div className="text-3xl">🔒</div>
            <h4 className="font-serif font-bold text-amber-950">Ô Đất #{idx + 1} Chưa Mở</h4>
            <p className="text-xs text-slate-600">Nâng Nhà Ở lên Lv.{idx === 4 ? 2 : 3} để mở thêm đất!</p>
            <button
              type="button"
              onClick={() => {
                onCloseContext();
                onOpenPanel('build');
              }}
              className="w-full py-2 rounded-xl bg-amber-500 text-white text-xs font-black cursor-pointer"
            >
              🏗️ Nâng Cấp Ngay
            </button>
          </div>
        );
      }
      const plot = myFarm.plots?.[idx];
      if (!plot?.cropId) {
        return (
          <div className="space-y-2">
            <h4 className="font-serif font-bold text-amber-950 text-sm text-center">🌱 Gieo Hạt Ô #{idx + 1}</h4>
            <div className="space-y-1.5 max-h-[45vh] overflow-y-auto">
              {Object.values(FARM_CROPS).map((c) => {
                const locked = (myFarm.buildings?.garden || 1) < c.minGardenLv;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={locked}
                    onClick={() => onPlantCrop(idx, c.id)}
                    className={`w-full flex items-center justify-between p-2 rounded-xl border-2 text-left cursor-pointer ${
                      locked
                        ? 'bg-slate-100 border-slate-200 opacity-55 cursor-not-allowed'
                        : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{c.icon}</span>
                      <div>
                        <div className="text-xs font-extrabold text-slate-800">{c.name}</div>
                        <div className="text-[10px] text-slate-500">
                          {locked ? `Cần Vườn Lv.${c.minGardenLv}` : `${c.growSeconds}s • Bán ${c.sellPrice}💰`}
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-black">
                      {c.seedCost}💰
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      }
      const cfg = FARM_CROPS[plot.cropId as keyof typeof FARM_CROPS];
      const prog = getPlotProgress(plot, nowMs);
      return (
        <div className="space-y-3 text-center">
          <div className="text-4xl">{cfg?.icon}</div>
          <h4 className="font-serif font-bold text-amber-950">{cfg?.name}</h4>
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
              <p className="text-xs text-slate-600">Chín sau {prog.remainingSec}s</p>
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
            <h4 className="font-serif font-bold text-amber-950">Chuồng #{idx + 1} Đang Khóa</h4>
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
        return (
          <div className="space-y-2">
            <h4 className="font-serif font-bold text-amber-950 text-sm text-center">🐄 Thả Con Giống #{idx + 1}</h4>
            <div className="space-y-1.5 max-h-[45vh] overflow-y-auto">
              {Object.values(FARM_ANIMALS).map((a) => {
                const locked = (myFarm.buildings?.barn || 1) < a.minBarnLv;
                return (
                  <button
                    key={a.id}
                    type="button"
                    disabled={locked}
                    onClick={() => onRaiseAnimal(idx, a.id)}
                    className={`w-full flex items-center justify-between p-2 rounded-xl border-2 text-left cursor-pointer ${
                      locked
                        ? 'bg-slate-100 border-slate-200 opacity-55 cursor-not-allowed'
                        : 'bg-amber-50 hover:bg-amber-100 border-amber-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{a.icon}</span>
                      <div>
                        <div className="text-xs font-extrabold text-slate-800">{a.name}</div>
                        <div className="text-[10px] text-slate-500">
                          {locked ? `Cần Chuồng Lv.${a.minBarnLv}` : `${a.byproductIcon} + Lò Mổ`}
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-black">
                      {a.buyCost}💰
                    </span>
                  </button>
                );
              })}
            </div>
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
          {prog.mature ? (
            <div className="space-y-2">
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
                  : `⏳ Hồi sau ${prog.byproductWaitSec}s`}
              </button>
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
              <p className="text-xs text-slate-600">Lớn sau {prog.remainingSec}s</p>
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
              ⬆️ Nâng Lv.{curLv + 1} ({nextCost}💰)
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

    return null;
  };

  return (
    <>
      {contextTarget && contextTarget.type !== 'ground' && contextTarget.type !== 'landmark' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={onClosePanel}
        >
          <div
            className="bg-[#fffdf5] w-full max-w-lg max-h-[84dvh] rounded-3xl shadow-2xl border-4 border-[#b45309] flex flex-col overflow-hidden animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 px-4 py-3 border-b-2 border-amber-200 flex items-center justify-between bg-gradient-to-r from-amber-100 via-yellow-50 to-amber-100">
              <div className="font-serif font-extrabold text-amber-950 text-sm sm:text-base">
                {activePanel === 'warehouse' && '📦 Kho Thóc & 🔪 Lò Mổ Chế Biến'}
                {activePanel === 'shop' && '🏪 Cửa Hàng & Chợ Giao Thương'}
                {activePanel === 'build' && '🏗️ Nâng Cấp & Bố Trí Trang Trại'}
                {activePanel === 'quests' && '📜 Nhiệm Vụ Nông Trại'}
                {activePanel === 'achievements' && '🏆 Bảng Vàng Thành Tựu'}
                {activePanel === 'raids' && '🕵️ Đột Nhập & Camera An Ninh'}
              </div>
              <button
                type="button"
                onClick={onClosePanel}
                className="w-8 h-8 rounded-full bg-white hover:bg-rose-100 text-amber-950 border-2 border-amber-400 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              {activePanel === 'warehouse' && (
                <>
                  <div className="p-3 rounded-2xl bg-red-50 border-2 border-red-200 space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold text-red-900">
                      <span>
                        🔪 Lò Mổ ({(myFarm.slaughterQueue || []).length}/
                        {getSlaughterSlotCount(myFarm.buildings?.slaughterhouse)})
                      </span>
                      <span className="text-amber-800">
                        Giá +{Math.round((getMeatPriceBonusMultiplier(myFarm.buildings?.slaughterhouse) - 1) * 100)}%
                      </span>
                    </div>
                    {(myFarm.slaughterQueue || []).length === 0 ? (
                      <p className="text-xs text-slate-500">Chọn thú trưởng thành hoặc nấu Combo bên dưới!</p>
                    ) : (
                      <div className="space-y-1.5">
                        {myFarm.slaughterQueue.map((q) => {
                          const pInfo = getFarmGoodInfo(q.productId);
                          const rem = Math.max(0, Math.ceil((q.readyAt - nowMs) / 1000));
                          return (
                            <div key={q.uid} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-xl border border-red-100 text-xs">
                              <span className="font-bold text-slate-800">{pInfo.icon} {pInfo.name}</span>
                              {rem === 0 ? (
                                <button
                                  type="button"
                                  onClick={onCollectAll}
                                  className="px-2.5 py-1 rounded-lg bg-amber-500 text-white font-black text-[11px] cursor-pointer"
                                >
                                  Nhận!
                                </button>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-red-600 font-bold">{rem}s</span>
                                  <button
                                    type="button"
                                    onClick={() => onInstantDiamondFinish('slaughter', q.uid)}
                                    className="px-2 py-0.5 rounded-lg bg-cyan-500 text-white font-bold text-[10px] cursor-pointer"
                                  >
                                    1💎
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="pt-2 border-t border-red-200 space-y-1.5">
                      <div className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1">
                        <Utensils className="w-3.5 h-3.5 text-red-600" /> Nấu Món Combo Hảo Hạng:
                      </div>
                      {['tet_feast', 'luxury_steak_set'].map((cid) => {
                        const c = FARM_PRODUCTS[cid as keyof typeof FARM_PRODUCTS];
                        const ings = 'ingredients' in c && c.ingredients ? c.ingredients : {};
                        const ingsTxt = Object.entries(ings)
                          .map(([iid, q]) => `${getFarmGoodInfo(iid).icon}x${q}`)
                          .join(' + ');
                        return (
                          <div key={cid} className="flex items-center justify-between bg-white p-2 rounded-xl border border-amber-200 text-xs">
                            <div>
                              <div className="font-extrabold text-slate-800">{c.icon} {c.name}</div>
                              <div className="text-[10px] text-slate-500">{ingsTxt} → ~{c.sellPrice}💰</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onCookCombo(cid)}
                              className="px-2.5 py-1.5 rounded-xl bg-red-600 text-white font-black text-[11px] cursor-pointer"
                            >
                              Nấu
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {inventoryEntries.map(([gid, qty]) => {
                      const info = getFarmGoodInfo(gid);
                      return (
                        <div key={gid} className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2">
                          <span className="text-xl">{info.icon}</span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-amber-950 truncate">{info.name}</div>
                            <div className="text-[10px] text-slate-600">SL: {qty} • ~{info.sellPrice}💰</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {activePanel === 'shop' && (
                <>
                  <div className="grid grid-cols-3 gap-1 bg-amber-100 p-1 rounded-2xl text-xs font-extrabold">
                    <button
                      type="button"
                      onClick={() => setShopTab('buy')}
                      className={`py-1.5 rounded-xl cursor-pointer ${shopTab === 'buy' ? 'bg-white text-amber-900 shadow-2xs' : 'text-amber-700'}`}
                    >
                      🛒 Phép &amp; Thẻ
                    </button>
                    <button
                      type="button"
                      onClick={() => setShopTab('npc')}
                      className={`py-1.5 rounded-xl cursor-pointer ${shopTab === 'npc' ? 'bg-white text-amber-900 shadow-2xs' : 'text-amber-700'}`}
                    >
                      🏦 Bán NPC
                    </button>
                    <button
                      type="button"
                      onClick={() => setShopTab('couple')}
                      className={`py-1.5 rounded-xl cursor-pointer ${shopTab === 'couple' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-amber-700'}`}
                    >
                      🤝 Chợ Đôi Ta
                    </button>
                  </div>

                  {shopTab === 'buy' && (
                    <div className="space-y-2">
                      {Object.values(FARM_ITEMS).map((it) => (
                        <div key={it.id} className="p-2.5 rounded-2xl bg-white border-2 border-amber-200 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-2xl">{it.icon}</span>
                            <div>
                              <div className="text-xs font-extrabold text-slate-800">{it.name}</div>
                              <div className="text-[10px] text-slate-500">{it.desc}</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onBuyItem(it.id)}
                            className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-black cursor-pointer"
                          >
                            {it.cost}💰
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {shopTab === 'npc' && (
                    <div className="space-y-2">
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                        <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                          <strong>HOT Hôm Nay (x1.4):</strong>{' '}
                          {(world.hotDemands || []).map((id) => `${getFarmGoodInfo(id).icon} ${getFarmGoodInfo(id).name}`).join(' & ')}
                        </span>
                      </div>
                      {inventoryEntries.map(([gid, qty]) => {
                        const info = getFarmGoodInfo(gid);
                        const price = getNpcPrice(gid);
                        return (
                          <div key={gid} className="p-2.5 rounded-2xl bg-white border border-amber-200 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xl">{info.icon}</span>
                              <div>
                                <div className="text-xs font-extrabold text-slate-800">{info.name} (x{qty})</div>
                                <div className="text-[10px] text-emerald-700 font-bold">{price}💰 / món</div>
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
                        <div className="text-xs font-extrabold text-emerald-900 flex items-center gap-1">
                          <Store className="w-3.5 h-3.5" /> Đăng Sạp Bán Cho {partnerName}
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
                </>
              )}

              {activePanel === 'build' && (
                <div className="space-y-2.5">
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
                </div>
              )}

              {activePanel === 'quests' && (
                <div className="space-y-2">
                  {FARM_QUESTS.map((q) => {
                    const cur = myFarm.questStats?.[q.metric as keyof typeof myFarm.questStats] || 0;
                    const claimed = myFarm.claimedQuests?.[q.id] || 0;
                    const target = (claimed + 1) * q.target;
                    const ready = cur >= target;
                    return (
                      <div key={q.id} className="p-3 rounded-2xl bg-white border-2 border-sky-200 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-slate-800">{q.title}</div>
                          <div className="text-[11px] text-emerald-700 font-bold">{q.rewardLabel}</div>
                          <div className="text-[10px] text-slate-500">
                            {Math.min(cur, target)}/{target} (Đã nhận {claimed} lần)
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!ready}
                          onClick={() => onClaimQuest(q.id)}
                          className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black ${
                            ready ? 'bg-sky-500 text-white cursor-pointer' : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {ready ? 'Nhận' : 'Chưa đủ'}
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
                              +{ach.rewardDiamonds} 💎 &amp; +{ach.rewardGold} 💰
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
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>🫥 Áo Choàng: {myFarm.items?.invis_cloak || 0}</span>
                      <span>🐕 Chó Canh: {myFarm.guardActive ? 'Đang trực' : 'Chưa có'}</span>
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
}
