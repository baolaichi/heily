import { Coins, EyeOff, Gem, Star } from 'lucide-react';
import { CoupleRole, FarmState } from '../../types/game';

interface HayDayTopBarProps {
  myRole: CoupleRole;
  boyName: string;
  girlName: string;
  boyAvatar: string;
  girlAvatar: string;
  myFarm: FarmState;
  isVisiting: boolean;
  stealthRemainSec: number;
  onToggleVisiting: (visiting: boolean) => void;
  onActivateStealth: () => void;
}

export default function HayDayTopBar({
  myRole,
  boyName,
  girlName,
  boyAvatar,
  girlAvatar,
  myFarm,
  isVisiting,
  stealthRemainSec,
  onToggleVisiting,
  onActivateStealth,
}: HayDayTopBarProps) {
  const myName = myRole === 'boy' ? boyName : girlName;
  const partnerName = myRole === 'boy' ? girlName : boyName;
  const myAvatar = myRole === 'boy' ? boyAvatar : girlAvatar;
  const xpNeeded = Math.max(100, (myFarm.level || 1) * 140);
  const xpPct = Math.min(100, Math.round(((myFarm.exp || 0) / xpNeeded) * 100));

  return (
    <header className="pointer-events-none relative z-30 w-full px-2 sm:px-3 pt-1.5 sm:pt-2 flex flex-wrap items-center justify-between gap-1.5 select-none">
      {/* Avatar nông dân + Level & Thanh XP */}
      <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 bg-gradient-to-b from-[#fffbeb] to-[#fef3c7] border-2 border-[#b45309] rounded-2xl px-2 py-1 shadow-[0_3px_0_#78350f]">
        <img
          src={myAvatar}
          alt={myName}
          className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl object-cover border-2 border-[#f59e0b] shrink-0"
        />
        <div className="min-w-0">
          <div className="text-[11px] font-black text-amber-950 truncate leading-tight">
            {myRole === 'boy' ? '👑' : '🎀'} Nông trại {myName}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-0.5 px-1.5 rounded-md bg-sky-500 text-white text-[9.5px] font-black border border-sky-700">
              <Star className="w-2.5 h-2.5 fill-yellow-300 text-yellow-200" />
              Lv.{myFarm.level}
            </span>
            <div className="w-14 sm:w-20 h-2 rounded-full bg-amber-950/20 border border-amber-700/40 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-300"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Chuyển thăm nhà mình <-> nhà đối phương + Tàng hình */}
      <div className="pointer-events-auto flex items-center gap-1 bg-gradient-to-b from-[#fffbeb] to-[#fde68a] border-2 border-[#b45309] rounded-full p-0.5 shadow-[0_3px_0_#78350f]">
        <button
          type="button"
          onClick={() => onToggleVisiting(false)}
          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition active:scale-95 cursor-pointer ${
            !isVisiting
              ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 text-white border border-emerald-800 shadow-2xs'
              : 'text-amber-950 hover:bg-amber-200/60'
          }`}
        >
          🏡 {myName}
        </button>
        <button
          type="button"
          onClick={() => onToggleVisiting(true)}
          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition active:scale-95 cursor-pointer ${
            isVisiting
              ? 'bg-gradient-to-b from-purple-500 to-rose-600 text-white border border-purple-900 shadow-2xs'
              : 'text-amber-950 hover:bg-rose-200/60'
          }`}
        >
          🕵️ {partnerName}
        </button>
        <button
          type="button"
          onClick={onActivateStealth}
          className={`px-2 py-1 rounded-full text-[10px] font-extrabold flex items-center gap-1 transition active:scale-95 cursor-pointer ${
            stealthRemainSec > 0
              ? 'bg-purple-700 text-white animate-pulse'
              : 'bg-white/90 text-purple-800 border border-purple-300 hover:bg-purple-100'
          }`}
          title="Áo choàng tàng hình sang nhà đối phương chôm đồ"
        >
          <EyeOff className="w-3 h-3" />
          <span>{stealthRemainSec > 0 ? `${stealthRemainSec}s` : `(${myFarm.items?.invis_cloak || 0})`}</span>
        </button>
      </div>

      {/* Vàng & Kim cương */}
      <div className="pointer-events-auto flex items-center gap-1">
        <div className="flex items-center gap-1 bg-gradient-to-b from-[#fffbeb] to-[#fef08a] border-2 border-[#b45309] rounded-full px-2.5 py-1 shadow-[0_3px_0_#78350f] text-xs font-black text-amber-950">
          <Coins className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>{myFarm.gold.toLocaleString()}</span>
        </div>
        <div className="flex items-center gap-1 bg-gradient-to-b from-[#ecfeff] to-[#cffafe] border-2 border-[#0e7490] rounded-full px-2.5 py-1 shadow-[0_3px_0_#155e75] text-xs font-black text-cyan-950">
          <Gem className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
          <span>{myFarm.diamonds ?? 12}</span>
        </div>
      </div>
    </header>
  );
}
