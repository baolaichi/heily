import { useState } from 'react';
import {
  Hammer,
  MousePointerClick,
  RotateCcw,
  Sparkles,
  Sprout,
  Trees,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ActiveToolMode, BuildingKey } from '../../types/game';
import { BUILDING_CONFIGS, FARM_CROPS, FARM_DECORATIONS } from '../../data/farmData';

interface HayDayBottomToolbarProps {
  toolMode: ActiveToolMode;
  isVisiting: boolean;
  readyCount: number;
  fertilizerCount: number;
  farmGold: number;
  gardenLv: number;
  onChangeTool: (mode: ActiveToolMode) => void;
  onHarvestAll: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetCam: () => void;
}

type DrawerKey = 'plant' | 'build' | 'deco' | null;

export default function HayDayBottomToolbar({
  toolMode,
  isVisiting,
  readyCount,
  fertilizerCount,
  farmGold,
  gardenLv,
  onChangeTool,
  onHarvestAll,
  onZoomIn,
  onZoomOut,
  onResetCam,
}: HayDayBottomToolbarProps) {
  const [openDrawer, setOpenDrawer] = useState<DrawerKey>(null);

  const toggleDrawer = (key: DrawerKey) => {
    setOpenDrawer((prev) => (prev === key ? null : key));
  };

  return (
    <div className="pointer-events-none relative z-30 w-full px-2 sm:px-4 pb-2 flex flex-col items-center gap-1.5 select-none">
      {openDrawer && (
        <div className="pointer-events-auto max-w-xl w-full bg-gradient-to-b from-[#fffbeb] to-[#fde68a] border-2 border-[#b45309] rounded-2xl p-2 shadow-[0_6px_20px_rgba(0,0,0,0.28)] animate-in slide-in-from-bottom-2">
          {openDrawer === 'plant' && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {Object.values(FARM_CROPS).map((crop) => {
                const locked = gardenLv < crop.minGardenLv;
                const selected = toolMode.kind === 'plant' && toolMode.cropId === crop.id;
                return (
                  <button
                    key={crop.id}
                    type="button"
                    disabled={locked}
                    onClick={() => onChangeTool({ kind: 'plant', cropId: crop.id })}
                    className={`shrink-0 px-2.5 py-1.5 rounded-xl border-2 text-left transition flex items-center gap-1.5 cursor-pointer ${
                      locked
                        ? 'bg-slate-200 border-slate-300 opacity-55 cursor-not-allowed'
                        : selected
                        ? 'bg-emerald-500 border-emerald-800 text-white scale-102'
                        : 'bg-white border-amber-300 hover:bg-emerald-50 text-slate-800'
                    }`}
                  >
                    <span className="text-lg">{crop.icon}</span>
                    <div>
                      <div className="text-[11px] font-extrabold leading-tight">{crop.name}</div>
                      <div className="text-[9px] font-bold opacity-85">
                        {locked ? `Vườn Lv.${crop.minGardenLv}` : `${crop.seedCost}💰 • ${crop.growSeconds}s`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {openDrawer === 'build' && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(Object.keys(BUILDING_CONFIGS) as BuildingKey[]).map((bk) => {
                const cfg = BUILDING_CONFIGS[bk];
                const selected = toolMode.kind === 'move_building' && toolMode.buildingId === bk;
                return (
                  <button
                    key={bk}
                    type="button"
                    onClick={() => onChangeTool({ kind: 'move_building', buildingId: bk })}
                    className={`shrink-0 px-3 py-1.5 rounded-xl border-2 flex items-center gap-1.5 text-xs font-extrabold cursor-pointer transition ${
                      selected
                        ? 'bg-amber-500 border-amber-900 text-white'
                        : 'bg-white border-amber-300 text-slate-800 hover:bg-amber-50'
                    }`}
                  >
                    <span>{cfg.icon}</span>
                    <span>Dời {cfg.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {openDrawer === 'deco' && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {Object.values(FARM_DECORATIONS).map((d) => {
                const selected = toolMode.kind === 'place_deco' && toolMode.decoId === d.id;
                const affordable = farmGold >= d.costGold;
                return (
                  <button
                    key={d.id}
                    type="button"
                    disabled={!affordable}
                    onClick={() => onChangeTool({ kind: 'place_deco', decoId: d.id })}
                    className={`shrink-0 px-2.5 py-1.5 rounded-xl border-2 flex items-center gap-1.5 text-left transition cursor-pointer ${
                      !affordable
                        ? 'bg-slate-200 border-slate-300 opacity-55 cursor-not-allowed'
                        : selected
                        ? 'bg-pink-500 border-pink-900 text-white'
                        : 'bg-white border-amber-300 text-slate-800 hover:bg-pink-50'
                    }`}
                  >
                    <span className="text-lg">{d.icon}</span>
                    <div>
                      <div className="text-[11px] font-extrabold">{d.name}</div>
                      <div className="text-[9px] font-bold opacity-85">{d.costGold}💰</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="w-full max-w-3xl flex items-end justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5">
          {!isVisiting && readyCount > 0 && (
            <button
              type="button"
              onClick={onHarvestAll}
              className="px-3 py-2 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-600 border-2 border-amber-950 text-white text-xs font-black shadow-[0_3px_0_#78350f] flex items-center gap-1 animate-bounce cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span className="hidden xs:inline">Thu Hết ({readyCount})</span>
              <span className="xs:hidden">({readyCount})</span>
            </button>
          )}
          {toolMode.kind !== 'inspect' && (
            <button
              type="button"
              onClick={() => {
                onChangeTool({ kind: 'inspect' });
                setOpenDrawer(null);
              }}
              className="px-2.5 py-2 rounded-2xl bg-rose-600 border-2 border-rose-950 text-white text-[11px] font-black shadow-[0_3px_0_#4c0519] cursor-pointer"
            >
              ✕ Thoát
            </button>
          )}
        </div>

        <div className="pointer-events-auto mx-auto flex items-center gap-1 sm:gap-1.5 bg-gradient-to-b from-[#fffbeb] to-[#f5d08a] border-2 border-[#92400e] rounded-2xl p-1 shadow-[0_4px_0_#78350f]">
          <button
            type="button"
            onClick={() => {
              onChangeTool({ kind: 'inspect' });
              setOpenDrawer(null);
            }}
            className={`px-2.5 py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-black transition cursor-pointer ${
              toolMode.kind === 'inspect' && !openDrawer
                ? 'bg-emerald-500 text-white shadow-2xs'
                : 'text-amber-950 hover:bg-amber-200/60'
            }`}
          >
            <MousePointerClick className="w-4 h-4" />
            <span>Chạm</span>
          </button>

          {!isVisiting && (
            <>
              <button
                type="button"
                onClick={() => toggleDrawer('plant')}
                className={`px-2.5 py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-black transition cursor-pointer ${
                  openDrawer === 'plant' || toolMode.kind === 'plant'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-amber-950 hover:bg-amber-200/60'
                }`}
              >
                <Sprout className="w-4 h-4" />
                <span>Gieo Hạt</span>
              </button>

              <button
                type="button"
                onClick={() => toggleDrawer('build')}
                className={`px-2.5 py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-black transition cursor-pointer ${
                  openDrawer === 'build' || toolMode.kind === 'move_building'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-amber-950 hover:bg-amber-200/60'
                }`}
              >
                <Hammer className="w-4 h-4" />
                <span>Đặt Nhà</span>
              </button>

              <button
                type="button"
                onClick={() => toggleDrawer('deco')}
                className={`px-2.5 py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-black transition cursor-pointer ${
                  openDrawer === 'deco' || toolMode.kind === 'place_deco'
                    ? 'bg-pink-500 text-white shadow-2xs'
                    : 'text-amber-950 hover:bg-amber-200/60'
                }`}
              >
                <Trees className="w-4 h-4" />
                <span>Trang Trí</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenDrawer(null);
                  onChangeTool(
                    toolMode.kind === 'fertilize' ? { kind: 'inspect' } : { kind: 'fertilize' }
                  );
                }}
                className={`px-2.5 py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-black transition cursor-pointer ${
                  toolMode.kind === 'fertilize'
                    ? 'bg-sky-500 text-white shadow-2xs'
                    : 'text-amber-950 hover:bg-amber-200/60'
                }`}
              >
                <Wrench className="w-4 h-4" />
                <span>Tăng Tốc ({fertilizerCount})</span>
              </button>
            </>
          )}
        </div>

        <div className="pointer-events-auto hidden sm:flex items-center gap-1 bg-white/90 border-2 border-[#b45309] rounded-2xl p-1 shadow-[0_3px_0_#78350f]">
          <button
            type="button"
            onClick={onZoomIn}
            className="w-7 h-7 rounded-xl hover:bg-amber-100 text-amber-950 flex items-center justify-center cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            className="w-7 h-7 rounded-xl hover:bg-amber-100 text-amber-950 flex items-center justify-center cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onResetCam}
            className="w-7 h-7 rounded-xl hover:bg-amber-100 text-amber-950 flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
