import { useState } from 'react';
import { Maximize2, Minimize2, Moon, Sparkles, Star, Sun } from 'lucide-react';
import { ActiveToolMode, CoopBanhChungState, CoupleRole, FarmState, FloatingPanelId, WeatherKind, WeddingState } from '../../../types/game';
import {
  FARM_ANIMALS,
  FARM_CROPS,
  FARM_DECORATIONS,
  FARM_STRUCTURES,
  FARM_WEATHER,
  MIN_PVP_LEVEL,
  getHouseDefenseBonus,
  getInflationMultiplier,
  getLevelConfig,
  getMarketCondition,
} from '../../../data/farmData';
import { getCropSpriteById } from '../config/spriteConfig';
import FarmSpriteIcon from './FarmSpriteIcon';

interface CoupleFarmHudProps {
  myRole: CoupleRole;
  myName: string;
  partnerName: string;
  myAvatar: string;
  myFarm: FarmState;
  wedding?: WeddingState;
  coopBanhChung?: CoopBanhChungState;
  isVisiting: boolean;
  isFullscreen: boolean;
  isNight: boolean;
  tetMode: boolean;
  weather?: WeatherKind;
  nowMs?: number;
  stealthRemainSec: number;
  workerRemainSec: number;
  readyCount: number;
  hungryCount?: number;
  emptyPlotCount?: number;
  readyQuestCount: number;
  readyAchCount: number;
  unreadMailCount?: number;
  pendingOrderCount?: number;
  toolMode: ActiveToolMode;
  toastMsg: string;
  onToggleVisiting: (visiting: boolean) => void;
  onToggleFullscreen: () => void;
  onToggleNight: () => void;
  onToggleTet: () => void;
  onFireTetFireworks: () => void;
  onActivateStealth: () => void;
  onOpenPanel: (panel: FloatingPanelId) => void;
  onChangeTool: (mode: ActiveToolMode) => void;
  onHarvestAll: () => void;
  onFeedAllAnimals?: () => void;
  onPlantAllEmpty?: (cropId: string) => void;
}

const PILL_CLS =
  'rounded-2xl border-2 border-amber-700/80 bg-amber-50/95 shadow-md text-amber-950 font-extrabold';

export default function CoupleFarmHud({
  myRole,
  myName,
  partnerName,
  myAvatar,
  myFarm,
  wedding,
  coopBanhChung,
  isVisiting,
  isFullscreen,
  isNight,
  tetMode,
  weather = 'sunny',
  stealthRemainSec,
  workerRemainSec,
  readyCount,
  hungryCount = 0,
  emptyPlotCount = 0,
  readyQuestCount,
  readyAchCount,
  unreadMailCount = 0,
  pendingOrderCount = 0,
  toolMode,
  toastMsg,
  onToggleVisiting,
  onToggleFullscreen,
  onToggleNight,
  onToggleTet,
  onFireTetFireworks,
  onActivateStealth,
  onOpenPanel,
  onChangeTool,
  onHarvestAll,
  onFeedAllAnimals,
  onPlantAllEmpty,
  nowMs,
}: CoupleFarmHudProps) {
  const [tray, setTray] = useState<'seed' | 'deco' | null>(null);
  const lvCfg = getLevelConfig(myFarm.level || 0);
  const xpNeeded = Math.max(40, lvCfg.expToNext);
  const xpPct = Math.min(100, Math.round(((myFarm.exp || 0) / xpNeeded) * 100));
  const inflationMult = getInflationMultiplier(myFarm, nowMs);
  const marketCond = getMarketCondition(nowMs);
  const houseDef = getHouseDefenseBonus(myFarm.buildings?.house || 1);

  const wedFund = wedding?.fundDiamonds || 0;
  const wedGoal = wedding?.goalDiamonds || 25;

  return (
    <>
      {/* TOP BAR HUD + TẾT + ĐÁM CƯỚI + BAN ĐÊM + FULLSCREEN */}
      <div className="pointer-events-none relative z-20 px-2 sm:px-3 pt-2 flex flex-wrap items-center justify-between gap-1.5 select-none">
        <div className={`pointer-events-auto ${PILL_CLS} px-2 py-1 flex items-center gap-1.5 sm:gap-2`}>
          <img
            src={myAvatar}
            alt={myName}
            className="w-7 h-7 rounded-xl object-cover border-2 border-amber-600 shrink-0"
          />
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-xl bg-sky-500 text-white text-[10px] font-black" title={lvCfg.title}>
            <Star className="w-3 h-3 fill-yellow-300 text-yellow-200" />
            Lv.{myFarm.level ?? 0}
          </span>
          {(myFarm.level ?? 0) < MIN_PVP_LEVEL && (
            <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-xl bg-emerald-100 text-emerald-800 text-[9.5px] font-black">
              🛡️ Tân thủ
            </span>
          )}
          <div className="hidden xs:block w-10 h-2 rounded-full bg-amber-200 border border-amber-700/40 overflow-hidden" title={`${myFarm.exp}/${xpNeeded} XP`}>
            <div className="h-full bg-emerald-500" style={{ width: `${xpPct}%` }} />
          </div>
          <span className="flex items-center gap-1 text-xs font-black text-amber-800 pl-1 border-l border-amber-300">
            <FarmSpriteIcon id="hu_vang" className="w-4 h-4" />
            {myFarm.gold.toLocaleString()}
          </span>
          <span className="flex items-center gap-0.5 text-xs font-black text-cyan-800">
            💎{myFarm.diamonds ?? 5}
          </span>
          <span className="hidden md:flex items-center gap-0.5 text-xs font-black text-purple-800">
            ⭐{myFarm.reputation ?? 0}
          </span>
          <span className="hidden md:flex items-center gap-0.5 text-xs font-black text-rose-700" title="Điểm Ăn Ý (Tưới cây / cho ăn hộ người yêu)">
            💖{myFarm.intimacy ?? 0}
          </span>
          <span
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-xl bg-sky-100 text-sky-900 text-[10px] font-black"
            title={`${FARM_WEATHER[weather].label} • ${FARM_WEATHER[weather].desc}`}
          >
            <span>{FARM_WEATHER[weather].label.split(' ')[0]}</span>
            <span className="hidden sm:inline">{FARM_WEATHER[weather].label.slice(FARM_WEATHER[weather].label.indexOf(' ') + 1)}</span>
          </span>
          {(inflationMult > 1 || marketCond.id !== 'normal') && (
            <span
              className={`hidden md:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-xl text-[10px] font-black ${
                marketCond.id === 'crash'
                  ? 'bg-rose-100 text-rose-800'
                  : inflationMult >= 1.3
                  ? 'bg-orange-100 text-orange-800'
                  : 'bg-amber-100 text-amber-900'
              }`}
              title={`${marketCond.label} (${marketCond.desc}) • Vật giá x${inflationMult}`}
            >
              <span>{marketCond.id === 'crash' ? '📉' : '📈'}</span>
              <span>x{inflationMult}</span>
            </span>
          )}
          {houseDef.chance > 0 && (
            <span
              className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded-xl bg-indigo-100 text-indigo-800 text-[10px] font-black"
              title={houseDef.label}
            >
              {houseDef.label}
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1 flex-wrap">
          <div className={`${PILL_CLS} p-0.5 flex items-center gap-0.5`}>
            <button
              type="button"
              onClick={() => onToggleVisiting(false)}
              className={`px-2 py-1 rounded-xl text-[10.5px] font-black whitespace-nowrap flex items-center gap-1 transition cursor-pointer ${
                !isVisiting ? 'bg-emerald-500 text-white shadow-2xs' : 'text-amber-900 hover:bg-amber-200/70'
              }`}
            >
              <FarmSpriteIcon id={myRole === 'boy' ? 'nam' : 'nu'} className="w-4 h-4" />
              <span>{myName}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleVisiting(true)}
              className={`px-2 py-1 rounded-xl text-[10.5px] font-black whitespace-nowrap flex items-center gap-1 transition cursor-pointer ${
                isVisiting ? 'bg-rose-500 text-white shadow-2xs' : 'text-amber-900 hover:bg-rose-100'
              }`}
            >
              <FarmSpriteIcon id="cau" className="w-4 h-4" />
              <span>{partnerName}</span>
            </button>
            <button
              type="button"
              onClick={onActivateStealth}
              className={`px-1.5 py-1 rounded-xl text-[10px] font-black flex items-center gap-0.5 cursor-pointer ${
                stealthRemainSec > 0 ? 'bg-purple-600 text-white animate-pulse' : 'bg-purple-100 text-purple-800'
              }`}
              title="Bật phép tàng hình"
            >
              <FarmSpriteIcon id="ao_phu_thuy" className="w-4 h-4" />
              <span>{stealthRemainSec > 0 ? `${stealthRemainSec}s` : myFarm.items?.invis_cloak || 0}</span>
            </button>
          </div>

          {/* Nút Quản Lý & Thuê Nông Dân */}
          <button
            type="button"
            onClick={() => onOpenPanel('workers')}
            className={`px-2 py-1 rounded-2xl border-2 text-[10.5px] font-black shadow-md flex items-center gap-0.5 cursor-pointer ${
              workerRemainSec > 0
                ? 'border-emerald-700 bg-emerald-500 text-white'
                : 'border-amber-700/80 bg-amber-50/95 text-emerald-800'
            }`}
            title="Thuê Nông Dân & Kế Hoạch Kinh Doanh (Lv.3+)"
          >
            <span>👨‍🌾</span>
            <span className="hidden xs:inline">
              {workerRemainSec > 0 ? `${Math.ceil(workerRemainSec / 60)}p` : 'Quản Lý'}
            </span>
          </button>

          {/* Nút Hội Xuân Co-op: Bánh Chưng & Chế Pháo */}
          <button
            type="button"
            onClick={() => onOpenPanel('coop_tet')}
            className={`px-2 py-1 rounded-2xl border-2 text-[10.5px] font-black shadow-md flex items-center gap-1 cursor-pointer ${
              coopBanhChung?.status === 'ready'
                ? 'border-amber-600 bg-amber-300 text-red-900 animate-bounce'
                : coopBanhChung?.status === 'cooking'
                ? 'border-orange-600 bg-orange-100 text-orange-800'
                : 'border-amber-700/80 bg-amber-50/95 text-red-700'
            }`}
            title="Hội Xuân Co-op: Nấu Bánh Chưng Đôi Ta & Xưởng Chế Pháo Tết"
          >
            <span>🏮</span>
            <span className="hidden sm:inline">Hội Tết</span>
          </button>

          {/* Nút Hòm Thư & Đơn Hàng Yêu Cầu */}
          <button
            type="button"
            onClick={() => onOpenPanel('mailbox')}
            className={`relative px-2 py-1 rounded-2xl border-2 text-[10.5px] font-black shadow-md flex items-center gap-0.5 cursor-pointer ${
              unreadMailCount > 0
                ? 'border-blue-600 bg-blue-50 text-blue-800'
                : 'border-amber-700/80 bg-amber-50/95 text-blue-800'
            }`}
            title="Hòm Thư Thông Báo & Đơn Đặt Hàng VIP Lợi Nhuận Cao"
          >
            <span>💌</span>
            <span className="hidden xs:inline">Thư</span>
            {(unreadMailCount > 0 || pendingOrderCount > 0) && (
              <span className="px-1 rounded-full bg-rose-500 text-white text-[9px] font-black leading-tight">
                {unreadMailCount > 0 ? unreadMailCount : pendingOrderCount}
              </span>
            )}
          </button>

          {/* Nút Đám Cưới Thành Thân */}
          <button
            type="button"
            onClick={() => onOpenPanel('wedding')}
            className={`px-2 py-1 rounded-2xl border-2 text-[10.5px] font-black shadow-md flex items-center gap-1 cursor-pointer ${
              wedding?.married
                ? 'border-rose-600 bg-rose-500 text-white'
                : wedFund >= wedGoal
                ? 'border-pink-600 bg-pink-100 text-rose-700 animate-bounce'
                : 'border-amber-700/80 bg-amber-50/95 text-rose-700'
            }`}
            title="Kiếm đủ kim cương tổ chức Đám Cưới Thành Thân"
          >
            <span>💍</span>
            <span className="hidden xs:inline">{wedding?.married ? 'Thành Thân' : `${wedFund}/${wedGoal}💎`}</span>
          </button>

          {/* Nút Chế Độ Ngày Tết Bắn Pháo */}
          <button
            type="button"
            onClick={onToggleTet}
            className={`px-2 py-1 rounded-2xl border-2 text-[10.5px] font-black shadow-md flex items-center gap-0.5 cursor-pointer ${
              tetMode
                ? 'border-red-700 bg-gradient-to-r from-red-600 to-amber-500 text-white'
                : 'border-amber-700/80 bg-amber-50/95 text-red-700'
            }`}
            title="Bật/tắt Chế độ Ngày Tết & Pháo Hoa"
          >
            <span>🧧</span>
            <span className="hidden sm:inline">Tết</span>
          </button>

          <button
            type="button"
            onClick={onToggleNight}
            className={`${PILL_CLS} w-8 h-8 flex items-center justify-center hover:bg-amber-100 active:scale-95 cursor-pointer shrink-0`}
            title={isNight ? 'Chuyển Ban Ngày' : 'Chuyển Ban Đêm'}
          >
            {isNight ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-indigo-700" />}
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className={`${PILL_CLS} w-8 h-8 flex items-center justify-center hover:bg-amber-100 active:scale-95 cursor-pointer shrink-0`}
            title={isFullscreen ? 'Thu nhỏ' : 'Phóng to toàn màn hình'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* TOAST / THÔNG BÁO CHẾ ĐỘ ĐẶT CÔNG TRÌNH & GIEO HẠT */}
      {(toastMsg || toolMode.kind !== 'inspect') && (
        <div className="pointer-events-auto relative z-20 mx-auto mt-1 px-3 py-1 rounded-2xl border-2 border-amber-700/80 bg-amber-50/95 text-amber-950 text-[11px] font-extrabold shadow-md flex items-center gap-2 whitespace-nowrap max-w-[95vw] overflow-x-auto no-scrollbar">
          <span>
            {toastMsg
              ? toastMsg
              : toolMode.kind === 'place_structure'
              ? `🔨 Chạm vào ô cỏ trống để xây & đặt ${FARM_STRUCTURES[toolMode.structureId as keyof typeof FARM_STRUCTURES]?.name || 'công trình'}`
              : toolMode.kind === 'move_structure'
              ? '🔄 Chạm vào ô cỏ trống để dời công trình tới vị trí mới'
              : toolMode.kind === 'move_plot'
              ? `🟫 Chạm cỏ trống đặt Ô Đất ${toolMode.plotIndex + 1}`
              : toolMode.kind === 'move_building'
              ? '🏗️ Chạm vào bãi cỏ để đặt lại công trình'
              : toolMode.kind === 'place_deco'
              ? '🎀 Chạm vào bãi cỏ để đặt đồ trang trí'
              : toolMode.kind === 'plant'
              ? `🌱 Giống: ${FARM_CROPS[toolMode.cropId as keyof typeof FARM_CROPS]?.name || 'cây'} — Chạm chuẩn vào ô đất trống!`
              : '🌱 Chạm vào luống đất để gieo hạt'}
          </span>
          {toolMode.kind === 'plant' && (() => {
            const cropCfg = FARM_CROPS[toolMode.cropId as keyof typeof FARM_CROPS];
            const ownedSeeds = myFarm.items?.[`seed_${toolMode.cropId}`] || 0;
            return (
              <div className="flex items-center gap-1.5">
                <span className="text-emerald-900 font-black">
                  ✋ Đang cầm: {cropCfg?.icon} {cropCfg?.name} (Còn {ownedSeeds} hạt)
                </span>
                {emptyPlotCount > 0 && ownedSeeds > 0 && onPlantAllEmpty && (
                  <button
                    type="button"
                    onClick={() => onPlantAllEmpty(toolMode.cropId)}
                    className="px-2 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black cursor-pointer shrink-0"
                  >
                    🌾 Gieo Đầy ({Math.min(emptyPlotCount, ownedSeeds)} ô)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTray('seed')}
                  className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black cursor-pointer shrink-0"
                >
                  Đổi hạt
                </button>
              </div>
            );
          })()}
          {toolMode.kind === 'animal' && (() => {
            const aCfg = FARM_ANIMALS[toolMode.animalId as keyof typeof FARM_ANIMALS];
            const ownedBabies = myFarm.items?.[`baby_${toolMode.animalId}`] || 0;
            return (
              <div className="flex items-center gap-1.5">
                <span className="text-amber-950 font-black">
                  ✋ Đang cầm: {aCfg?.icon} {aCfg?.name} giống (Còn {ownedBabies} con) — Chạm &quot;+ Thú&quot; để thả!
                </span>
              </div>
            );
          })()}
          {toolMode.kind !== 'inspect' && (
            <button
              type="button"
              onClick={() => {
                onChangeTool({ kind: 'inspect' });
                setTray(null);
              }}
              className="px-2 py-0.5 rounded-lg bg-rose-500 text-white text-[10px] font-black cursor-pointer shrink-0"
            >
              Xong
            </button>
          )}
        </div>
      )}

      {/* BOTTOM BAR HUD */}
      <div className="pointer-events-none relative z-20 px-2 sm:px-4 pb-1.5 sm:pb-2 flex flex-col items-center gap-1.5 select-none">
        {tray && !isVisiting && (
          <div className={`pointer-events-auto ${PILL_CLS} p-1.5 max-w-md w-full flex items-center gap-1.5 overflow-x-auto no-scrollbar`}>
            {tray === 'seed' && (() => {
              const ownedSeedsList = Object.values(FARM_CROPS).filter(
                (c) => (myFarm.items?.[`seed_${c.id}`] || 0) > 0
              );
              if (ownedSeedsList.length === 0) {
                return (
                  <div className="w-full flex items-center justify-between gap-2 px-2 py-0.5">
                    <span className="text-[11px] font-extrabold text-amber-900">
                      🌱 Trong Kho hết hạt giống! Hãy mua hạt từ Cửa Hàng nhé.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setTray(null);
                        onOpenPanel('shop');
                      }}
                      className="shrink-0 px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[10.5px] font-black cursor-pointer"
                    >
                      🛒 Mua Hạt Giống
                    </button>
                  </div>
                );
              }
              return ownedSeedsList.map((c) => {
                const count = myFarm.items?.[`seed_${c.id}`] || 0;
                const lockedByLv = (myFarm.level || 0) < (c.minLevel || 0);
                const locked = lockedByLv || (myFarm.buildings?.garden || 1) < c.minGardenLv;
                const active = toolMode.kind === 'plant' && toolMode.cropId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      onChangeTool({ kind: 'plant', cropId: c.id });
                      setTray(null);
                    }}
                    className={`shrink-0 px-2.5 py-1 rounded-xl border-2 flex items-center gap-1.5 text-[10.5px] whitespace-nowrap cursor-pointer ${
                      locked
                        ? 'bg-slate-100 border-slate-300 opacity-55 cursor-not-allowed'
                        : active
                        ? 'bg-emerald-500 border-emerald-700 text-white'
                        : 'bg-white border-amber-300 text-amber-950'
                    }`}
                  >
                    <FarmSpriteIcon id={getCropSpriteById(c.id)} className="w-4 h-4" />
                    <span className="font-bold">{c.name}</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 text-[9.5px] font-black">
                      x{count}
                    </span>
                  </button>
                );
              });
            })()}

            {tray === 'deco' &&
              Object.values(FARM_DECORATIONS).map((d) => {
                const active = toolMode.kind === 'place_deco' && toolMode.decoId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onChangeTool({ kind: 'place_deco', decoId: d.id })}
                    className={`shrink-0 px-2.5 py-1 rounded-xl border-2 flex items-center gap-1 text-[10.5px] whitespace-nowrap cursor-pointer ${
                      active ? 'bg-pink-500 border-pink-700 text-white' : 'bg-white border-amber-300 text-amber-950'
                    }`}
                  >
                    <span>{d.icon}</span>
                    <span className="font-bold">{d.name}</span>
                    <span className="text-[10px] opacity-80">{d.costGold}g</span>
                  </button>
                );
              })}
          </div>
        )}

        {(tetMode || (!isVisiting && (readyCount > 0 || hungryCount > 0)) || toolMode.kind !== 'inspect') && (
          <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap justify-center">
            {tetMode && (
              <button
                type="button"
                onClick={onFireTetFireworks}
                className="rounded-2xl border-2 border-red-800 bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 text-white px-3 py-1 text-[11px] font-black shadow-md flex items-center gap-1 whitespace-nowrap cursor-pointer active:scale-95"
              >
                <span>🎆 Bắn Pháo Tết!</span>
              </button>
            )}
            {!isVisiting && readyCount > 0 && (
              <button
                type="button"
                onClick={onHarvestAll}
                className="rounded-2xl border-2 border-amber-800 bg-gradient-to-b from-amber-400 to-orange-500 text-white px-3 py-1 text-[11px] font-black shadow-md flex items-center gap-1 whitespace-nowrap animate-bounce cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Thu Hết ({readyCount})</span>
              </button>
            )}
            {!isVisiting && hungryCount > 0 && onFeedAllAnimals && (
              <button
                type="button"
                onClick={onFeedAllAnimals}
                className="rounded-2xl border-2 border-lime-800 bg-gradient-to-b from-lime-500 to-emerald-600 text-white px-3 py-1 text-[11px] font-black shadow-md flex items-center gap-1 whitespace-nowrap cursor-pointer hover:scale-105 transition"
              >
                <span>🌽 Cho Ăn Hết ({hungryCount})</span>
              </button>
            )}
            {toolMode.kind !== 'inspect' && (
              <button
                type="button"
                onClick={() => {
                  onChangeTool({ kind: 'inspect' });
                  setTray(null);
                }}
                className="rounded-2xl border-2 border-rose-800 bg-rose-500 text-white px-2.5 py-1 text-[11px] font-black shadow-md whitespace-nowrap cursor-pointer"
              >
                ✕ Hủy đặt
              </button>
            )}
          </div>
        )}

        <div className="w-full pr-14 sm:px-16 flex justify-center">
          <div
            className={`pointer-events-auto ${PILL_CLS} w-full max-w-xl flex items-center justify-between gap-1 px-2 py-2 overflow-x-auto no-scrollbar`}
          >
            {!isVisiting && (
              <>
                <button
                  type="button"
                  onClick={() => setTray((t) => (t === 'seed' ? null : 'seed'))}
                  className={`flex-1 min-w-[48px] py-1 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition ${
                    tray === 'seed' || toolMode.kind === 'plant'
                      ? 'bg-emerald-500 text-white'
                      : 'hover:bg-amber-200/70'
                  }`}
                >
                  <FarmSpriteIcon id="gio_cay_giong" className="w-5 h-5" />
                  <span className="text-[10px] font-semibold whitespace-nowrap">Gieo hạt</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPanel('build')}
                  className={`flex-1 min-w-[48px] py-1 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition ${
                    toolMode.kind === 'place_structure' || toolMode.kind === 'move_structure'
                      ? 'bg-amber-500 text-white'
                      : 'hover:bg-amber-200/70'
                  }`}
                >
                  <FarmSpriteIcon id="nong_cu" className="w-5 h-5" />
                  <span className="text-[10px] font-semibold whitespace-nowrap">Xây dựng</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onOpenPanel('shop')}
              className="flex-1 min-w-[48px] py-1 px-1 rounded-xl hover:bg-amber-200/70 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <FarmSpriteIcon id="gio_nong_san" className="w-5 h-5" />
              <span className="text-[10px] font-semibold whitespace-nowrap">Cửa hàng</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('warehouse')}
              className="flex-1 min-w-[48px] py-1 px-1 rounded-xl hover:bg-amber-200/70 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <FarmSpriteIcon id="ruong" className="w-5 h-5" />
              <span className="text-[10px] font-semibold whitespace-nowrap">Kho đồ</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('quests')}
              className="relative flex-1 min-w-[48px] py-1 px-1 rounded-xl hover:bg-amber-200/70 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <FarmSpriteIcon id="hom_thu" className="w-5 h-5" />
              <span className="text-[10px] font-semibold whitespace-nowrap">Nhiệm vụ</span>
              {readyQuestCount > 0 && (
                <span className="absolute top-0 right-1 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black">
                  {readyQuestCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('achievements')}
              className="relative flex-1 min-w-[44px] py-1 px-1 rounded-xl hover:bg-amber-200/70 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <FarmSpriteIcon id="hu_vang" className="w-5 h-5" />
              <span className="text-[10px] font-semibold whitespace-nowrap">Thành tựu</span>
              {readyAchCount > 0 && (
                <span className="absolute top-0 right-1 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black">
                  {readyAchCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('raids')}
              className="flex-1 min-w-[44px] py-1 px-1 rounded-xl hover:bg-purple-100 flex flex-col items-center justify-center gap-0.5 text-purple-800 cursor-pointer"
            >
              <FarmSpriteIcon id="ao_phu_thuy" className="w-5 h-5" />
              <span className="text-[10px] font-semibold whitespace-nowrap">Đột nhập</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
