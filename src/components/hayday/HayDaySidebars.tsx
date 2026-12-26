import React from 'react';
import { Award, Hammer, Package, ScrollText, Shield, ShoppingBag } from 'lucide-react';
import { FloatingPanelId } from '../../types/game';

interface HayDaySidebarsProps {
  readyQuestCount: number;
  readyAchCount: number;
  raidLogCount: number;
  onOpenPanel: (panel: FloatingPanelId) => void;
}

interface SideBtnProps {
  icon: React.ReactNode;
  label: string;
  badge?: number;
  gradient: string;
  border: string;
  onClick: () => void;
}

function SideHudButton({ icon, label, badge, gradient, border, onClick }: SideBtnProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative w-12 sm:w-14 py-1.5 rounded-2xl bg-gradient-to-b ${gradient} border-2 ${border} shadow-[0_3px_0_rgba(69,26,3,0.65)] hover:scale-105 active:translate-y-0.5 transition flex flex-col items-center justify-center gap-0.5 text-white cursor-pointer`}
      title={label}
    >
      {icon}
      <span className="text-[9px] font-black leading-tight drop-shadow-2xs truncate max-w-[92%]">
        {label}
      </span>
      {badge && badge > 0 ? (
        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 border border-white text-white text-[10px] font-black flex items-center justify-center animate-bounce">
          {badge}
        </span>
      ) : null}
    </button>
  );
}

export default function HayDaySidebars({
  readyQuestCount,
  readyAchCount,
  raidLogCount,
  onOpenPanel,
}: HayDaySidebarsProps) {
  return (
    <>
      {/* LEFT SIDEBAR: Nhiệm Vụ, Thành Tựu, Đột Nhập */}
      <aside className="pointer-events-auto absolute left-2 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-2 select-none">
        <SideHudButton
          icon={<ScrollText className="w-5 h-5" />}
          label="Nhiệm Vụ"
          badge={readyQuestCount}
          gradient="from-sky-400 to-blue-600"
          border="border-blue-900"
          onClick={() => onOpenPanel('quests')}
        />
        <SideHudButton
          icon={<Award className="w-5 h-5" />}
          label="Thành Tựu"
          badge={readyAchCount}
          gradient="from-amber-400 to-orange-600"
          border="border-amber-900"
          onClick={() => onOpenPanel('achievements')}
        />
        <SideHudButton
          icon={<Shield className="w-5 h-5" />}
          label="Đột Nhập"
          badge={raidLogCount > 0 ? undefined : 0}
          gradient="from-purple-500 to-indigo-700"
          border="border-purple-950"
          onClick={() => onOpenPanel('raids')}
        />
      </aside>

      {/* RIGHT SIDEBAR: Cửa Hàng, Kho & Bếp, Nâng Cấp */}
      <aside className="pointer-events-auto absolute right-2 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-2 select-none">
        <SideHudButton
          icon={<ShoppingBag className="w-5 h-5" />}
          label="Cửa Hàng"
          gradient="from-amber-400 to-yellow-600"
          border="border-amber-900"
          onClick={() => onOpenPanel('shop')}
        />
        <SideHudButton
          icon={<Package className="w-5 h-5" />}
          label="Kho & Bếp"
          gradient="from-red-500 to-rose-700"
          border="border-red-950"
          onClick={() => onOpenPanel('warehouse')}
        />
        <SideHudButton
          icon={<Hammer className="w-5 h-5" />}
          label="Xây Dựng"
          gradient="from-emerald-400 to-green-600"
          border="border-emerald-950"
          onClick={() => onOpenPanel('build')}
        />
      </aside>
    </>
  );
}
