import { useState } from 'react';
import {
  Award,
  Coins,
  EyeOff,
  Gem,
  Hammer,
  Maximize2,
  Minimize2,
  Package,
  ScrollText,
  Shield,
  ShoppingBag,
  Sparkles,
  Sprout,
  Star,
  Trees,
} from 'lucide-react';
import { ActiveToolMode, CoupleRole, FarmState, FloatingPanelId } from '../../../types/game';
import { FARM_CROPS, FARM_DECORATIONS } from '../../../data/farmData';

interface CoupleFarmHudProps {
  myRole: CoupleRole;
  myName: string;
  partnerName: string;
  myAvatar: string;
  myFarm: FarmState;
  isVisiting: boolean;
  isFullscreen: boolean;
  stealthRemainSec: number;
  readyCount: number;
  readyQuestCount: number;
  readyAchCount: number;
  toolMode: ActiveToolMode;
  toastMsg: string;
  onToggleVisiting: (visiting: boolean) => void;
  onToggleFullscreen: () => void;
  onActivateStealth: () => void;
  onOpenPanel: (panel: FloatingPanelId) => void;
  onChangeTool: (mode: ActiveToolMode) => void;
  onHarvestAll: () => void;
}

const PILL_CLS =
  'rounded-2xl border-2 border-amber-700/80 bg-amber-50/95 shadow-md text-amber-950 font-extrabold';

export default function CoupleFarmHud({
  myRole,
  myName,
  partnerName,
  myAvatar,
  myFarm,
  isVisiting,
  isFullscreen,
  stealthRemainSec,
  readyCount,
  readyQuestCount,
  readyAchCount,
  toolMode,
  toastMsg,
  onToggleVisiting,
  onToggleFullscreen,
  onActivateStealth,
  onOpenPanel,
  onChangeTool,
  onHarvestAll,
}: CoupleFarmHudProps) {
  const [tray, setTray] = useState<'seed' | 'deco' | null>(null);
  const xpNeeded = Math.max(100, (myFarm.level || 1) * 140);
  const xpPct = Math.min(100, Math.round(((myFarm.exp || 0) / xpNeeded) * 100));

  return (
    <>
      {/* TOP BAR HUD + NÚT TOÀN MÀN HÌNH GÓC PHẢI */}
      <div className="pointer-events-none relative z-20 px-2 sm:px-3 pt-2 flex flex-wrap items-center justify-between gap-1.5 select-none">
        <div className={`pointer-events-auto ${PILL_CLS} px-2 py-1 flex items-center gap-1.5 sm:gap-2`}>
          <img
            src={myAvatar}
            alt={myName}
            className="w-7 h-7 rounded-xl object-cover border-2 border-amber-600 shrink-0"
          />
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-xl bg-sky-500 text-white text-[10px] font-black">
            <Star className="w-3 h-3 fill-yellow-300 text-yellow-200" />
            Lv.{myFarm.level}
          </span>
          <div className="hidden xs:block w-12 h-2 rounded-full bg-amber-200 border border-amber-700/40 overflow-hidden">
            <div className="h-full bg-emerald-500" style={{ width: `${xpPct}%` }} />
          </div>
          <span className="flex items-center gap-0.5 text-xs font-black text-amber-800 pl-1 border-l border-amber-300">
            <Coins className="w-3.5 h-3.5 text-amber-600" />
            {myFarm.gold.toLocaleString()}
          </span>
          <span className="flex items-center gap-0.5 text-xs font-black text-cyan-800">
            <Gem className="w-3.5 h-3.5 text-cyan-500" />
            {myFarm.diamonds ?? 12}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1">
          <div className={`${PILL_CLS} p-0.5 flex items-center gap-0.5 sm:gap-1`}>
            <button
              type="button"
              onClick={() => onToggleVisiting(false)}
              className={`px-2 py-1 rounded-xl text-[10.5px] font-black whitespace-nowrap transition cursor-pointer ${
                !isVisiting ? 'bg-emerald-500 text-white shadow-2xs' : 'text-amber-900 hover:bg-amber-200/70'
              }`}
            >
              {myRole === 'boy' ? '👑' : '🎀'} {myName}
            </button>
            <button
              type="button"
              onClick={() => onToggleVisiting(true)}
              className={`px-2 py-1 rounded-xl text-[10.5px] font-black whitespace-nowrap transition cursor-pointer ${
                isVisiting ? 'bg-rose-500 text-white shadow-2xs' : 'text-amber-900 hover:bg-rose-100'
              }`}
            >
              🌉 {partnerName}
            </button>
            <button
              type="button"
              onClick={onActivateStealth}
              className={`px-1.5 py-1 rounded-xl text-[10px] font-black flex items-center gap-0.5 cursor-pointer ${
                stealthRemainSec > 0 ? 'bg-purple-600 text-white animate-pulse' : 'bg-purple-100 text-purple-800'
              }`}
              title="Bật phép tàng hình"
            >
              <EyeOff className="w-3 h-3" />
              <span>{stealthRemainSec > 0 ? `${stealthRemainSec}s` : myFarm.items?.invis_cloak || 0}</span>
            </button>
          </div>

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

      {/* TOAST / THÔNG BÁO CHẾ ĐỘ ĐẶT */}
      {(toastMsg || toolMode.kind !== 'inspect') && (
        <div className="pointer-events-none relative z-20 mx-auto mt-1 px-3 py-1 rounded-2xl border-2 border-amber-700/80 bg-amber-50/95 text-amber-950 text-[11px] font-extrabold shadow-md whitespace-nowrap">
          {toastMsg
            ? toastMsg
            : toolMode.kind === 'move_building'
            ? '🏗️ Chạm vào bãi cỏ để đặt lại công trình'
            : toolMode.kind === 'place_deco'
            ? '🎀 Chạm vào bãi cỏ để đặt đồ trang trí'
            : '🌱 Chạm vào luống đất để gieo hạt'}
        </div>
      )}

      {/* BOTTOM BAR HUD: CỐ ĐỊNH 1 DÒNG SẮC NÉT, CHỪA KHOẢNG TRÁNH NÚT CHAT/NHẠC */}
      <div className="pointer-events-none relative z-20 px-2 sm:px-4 pb-1.5 sm:pb-2 flex flex-col items-center gap-1.5 select-none">
        {tray && !isVisiting && (
          <div className={`pointer-events-auto ${PILL_CLS} p-1.5 max-w-md w-full flex items-center gap-1.5 overflow-x-auto no-scrollbar`}>
            {tray === 'seed' &&
              Object.values(FARM_CROPS).map((c) => {
                const locked = (myFarm.buildings?.garden || 1) < c.minGardenLv;
                const active = toolMode.kind === 'plant' && toolMode.cropId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={locked}
                    onClick={() => onChangeTool({ kind: 'plant', cropId: c.id })}
                    className={`shrink-0 px-2.5 py-1 rounded-xl border-2 flex items-center gap-1 text-[10.5px] whitespace-nowrap cursor-pointer ${
                      locked
                        ? 'bg-slate-100 border-slate-300 opacity-55 cursor-not-allowed'
                        : active
                        ? 'bg-emerald-500 border-emerald-700 text-white'
                        : 'bg-white border-amber-300 text-amber-950'
                    }`}
                  >
                    <span>{c.icon}</span>
                    <span className="font-bold">{c.name}</span>
                    <span className="text-[10px] opacity-80">{c.seedCost}💰</span>
                  </button>
                );
              })}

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
                    <span className="text-[10px] opacity-80">{d.costGold}💰</span>
                  </button>
                );
              })}
          </div>
        )}

        {/* Hàng action nhanh trên toolbar nếu đang chọn hoặc có đồ thu hoạch */}
        {((!isVisiting && readyCount > 0) || toolMode.kind !== 'inspect') && (
          <div className="pointer-events-auto flex items-center gap-1.5">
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
            {toolMode.kind !== 'inspect' && (
              <button
                type="button"
                onClick={() => {
                  onChangeTool({ kind: 'inspect' });
                  setTray(null);
                }}
                className="rounded-2xl border-2 border-rose-800 bg-rose-500 text-white px-2.5 py-1 text-[11px] font-black shadow-md whitespace-nowrap cursor-pointer"
              >
                ✕ Thoát chọn
              </button>
            )}
          </div>
        )}

        {/* Bottom Dock: Căn gọn giữa & chừa khoảng trống phải để không đè nút Chat/Nhạc */}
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
                  <Sprout className="w-5 h-5 shrink-0" />
                  <span className="text-[10px] font-semibold whitespace-nowrap">Gieo hạt</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTray((t) => (t === 'deco' ? null : 'deco'))}
                  className={`flex-1 min-w-[48px] py-1 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition ${
                    tray === 'deco' || toolMode.kind === 'place_deco'
                      ? 'bg-pink-500 text-white'
                      : 'hover:bg-amber-200/70'
                  }`}
                >
                  <Trees className="w-5 h-5 shrink-0" />
                  <span className="text-[10px] font-semibold whitespace-nowrap">Trang trí</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onOpenPanel('shop')}
              className="flex-1 min-w-[48px] py-1 px-1 rounded-xl hover:bg-amber-200/70 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <ShoppingBag className="w-5 h-5 text-amber-600 shrink-0" />
              <span className="text-[10px] font-semibold whitespace-nowrap">Cửa hàng</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('warehouse')}
              className="flex-1 min-w-[48px] py-1 px-1 rounded-xl hover:bg-amber-200/70 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <Package className="w-5 h-5 text-rose-600 shrink-0" />
              <span className="text-[10px] font-semibold whitespace-nowrap">Kho đồ</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('build')}
              className="flex-1 min-w-[48px] py-1 px-1 rounded-xl hover:bg-amber-200/70 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <Hammer className="w-5 h-5 text-emerald-700 shrink-0" />
              <span className="text-[10px] font-semibold whitespace-nowrap">Xây dựng</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('quests')}
              className="relative flex-1 min-w-[48px] py-1 px-1 rounded-xl hover:bg-amber-200/70 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <ScrollText className="w-5 h-5 text-sky-600 shrink-0" />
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
              <Award className="w-5 h-5 text-orange-600 shrink-0" />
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
              <Shield className="w-5 h-5 shrink-0" />
              <span className="text-[10px] font-semibold whitespace-nowrap">Đột nhập</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
