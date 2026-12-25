import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  Gift, RotateCcw, Sparkles, Users, User, Radio,
  Plus, Trash2, CheckCircle2, Heart
} from 'lucide-react';
import { useCouple } from '../../context/CoupleContext';
import {
  syncPushGameState, syncPullGameState, subscribeToGame
} from '../../utils/cloudSync';

const CALLIGRAPHY_WORDS = ['Phúc', 'Lộc', 'Thọ', 'An', 'Tài', 'Hỷ', 'Xuân', 'Yêu'];

const DEFAULT_REWARDS = [
  '🧧 Lì xì 500.000đ Lộc Đầu Năm',
  '🧧 Lì xì 200.000đ + 1 Nụ Hôn 💋',
  '🧋 1 Ly Trà Sữa Full Topping',
  '🤗 Ôm thật chặt 60 giây không buông',
  '🍜 1 Bữa ăn tự chọn do người kia khao',
  '🧧 Lì xì 100.000đ May Mắn 🌸',
  '💆 Phiếu mát-xa vai 15 phút',
  '👑 1 Ngày được chiều theo ý 100%',
];

function createShuffledEnvelopes(rewardPool) {
  const pool = Array.isArray(rewardPool) && rewardPool.length >= 2 ? rewardPool : DEFAULT_REWARDS;
  const expanded = [];
  for (let i = 0; i < 8; i++) {
    expanded.push(pool[i % pool.length]);
  }
  for (let i = expanded.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [expanded[i], expanded[j]] = [expanded[j], expanded[i]];
  }
  return expanded.map((reward, idx) => ({
    id: idx,
    symbol: CALLIGRAPHY_WORDS[idx % CALLIGRAPHY_WORDS.length],
    reward,
    openedBy: null, // 'boy' | 'girl' | null
    openedAt: null,
  }));
}

export default function LuckyEnvelopeGame() {
  const { coupleData, myRole } = useCouple();

  const [playMode, setPlayMode] = useState('online'); // 'online' | 'local'
  const [rewardPool, setRewardPool] = useState(DEFAULT_REWARDS);
  const [envelopes, setEnvelopes] = useState(() => createShuffledEnvelopes(DEFAULT_REWARDS));
  const [currentTurn, setCurrentTurn] = useState('boy'); // 'boy' | 'girl'
  const [lastOpened, setLastOpened] = useState(null); // { reward, byRole, symbol }
  const [showCustomize, setShowCustomize] = useState(false);
  const [newRewardInput, setNewRewardInput] = useState('');

  const boyName = coupleData.boy?.nickname || coupleData.boy?.name || 'Chàng Trai';
  const girlName = coupleData.girl?.nickname || coupleData.girl?.name || 'Cô Gái';

  // Đồng bộ game Rút Lì Xì Real-time qua Firebase
  useEffect(() => {
    if (playMode !== 'online') return;

    syncPullGameState('love_lixi').then((state) => {
      if (state && Array.isArray(state.envelopes) && state.envelopes.length > 0) {
        setEnvelopes(state.envelopes);
        if (state.currentTurn) setCurrentTurn(state.currentTurn);
        if (Array.isArray(state.rewardPool) && state.rewardPool.length >= 2) {
          setRewardPool(state.rewardPool);
        }
        if (state.lastOpened !== undefined) setLastOpened(state.lastOpened);
      }
    });

    const unsubscribe = subscribeToGame('love_lixi', (remoteState) => {
      if (!remoteState || !Array.isArray(remoteState.envelopes)) return;
      setEnvelopes(remoteState.envelopes);
      if (remoteState.currentTurn) setCurrentTurn(remoteState.currentTurn);
      if (Array.isArray(remoteState.rewardPool) && remoteState.rewardPool.length >= 2) {
        setRewardPool(remoteState.rewardPool);
      }
      if (remoteState.lastOpened !== undefined) setLastOpened(remoteState.lastOpened);
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [playMode]);

  const isAllOpened = envelopes.every((env) => env.openedBy !== null);
  const isMyTurn = playMode === 'local' ? true : currentTurn === myRole;

  const pushState = async (nextEnvelopes, nextTurn, nextPool, nextLastOpened) => {
    if (playMode !== 'online') return;
    await syncPushGameState('love_lixi', {
      envelopes: nextEnvelopes,
      currentTurn: nextTurn,
      rewardPool: nextPool,
      lastOpened: nextLastOpened,
    });
  };

  const handleOpenEnvelope = async (index) => {
    const target = envelopes[index];
    if (!target || target.openedBy || isAllOpened) return;
    if (playMode === 'online' && !isMyTurn) return;

    const drawerRole = playMode === 'online' ? myRole : currentTurn;
    const nextTurn = drawerRole === 'boy' ? 'girl' : 'boy';

    const nextEnvelopes = envelopes.map((env, idx) =>
      idx === index
        ? { ...env, openedBy: drawerRole, openedAt: new Date().toISOString() }
        : env
    );

    const openedInfo = {
      symbol: target.symbol,
      reward: target.reward,
      byRole: drawerRole,
    };

    setEnvelopes(nextEnvelopes);
    setCurrentTurn(nextTurn);
    setLastOpened(openedInfo);

    confetti({
      particleCount: 45,
      spread: 75,
      origin: { y: 0.6 },
      colors: ['#dc2626', '#facc15', '#fb7185', '#fde047'],
    });

    await pushState(nextEnvelopes, nextTurn, rewardPool, openedInfo);
  };

  const handleShuffleNewRound = async (customPool) => {
    const poolToUse = Array.isArray(customPool) ? customPool : rewardPool;
    const fresh = createShuffledEnvelopes(poolToUse);
    setEnvelopes(fresh);
    setCurrentTurn('boy');
    setLastOpened(null);

    await pushState(fresh, 'boy', poolToUse, null);
  };

  const handleAddReward = async (e) => {
    e.preventDefault();
    const trimmed = newRewardInput.trim();
    if (!trimmed) return;
    const updatedPool = [...rewardPool, trimmed];
    setRewardPool(updatedPool);
    setNewRewardInput('');
    await pushState(envelopes, currentTurn, updatedPool, lastOpened);
  };

  const handleDeleteReward = async (idx) => {
    if (rewardPool.length <= 2) {
      alert('Cần giữ ít nhất 2 phần thưởng lì xì nhé!');
      return;
    }
    const updatedPool = rewardPool.filter((_, i) => i !== idx);
    setRewardPool(updatedPool);
    await pushState(envelopes, currentTurn, updatedPool, lastOpened);
  };

  const handleResetDefaultRewards = async () => {
    setRewardPool(DEFAULT_REWARDS);
    await handleShuffleNewRound(DEFAULT_REWARDS);
  };

  const boyDraws = envelopes.filter((e) => e.openedBy === 'boy');
  const girlDraws = envelopes.filter((e) => e.openedBy === 'girl');

  return (
    <div className="glass-card rounded-3xl p-5 sm:p-7 md:p-8 border border-amber-300/80 shadow-xl max-w-2xl mx-auto space-y-5 text-center animate-in fade-in">
      {/* Title */}
      <div>
        <div className="inline-flex items-center space-x-2 bg-gradient-to-r from-red-100 to-amber-100 px-3.5 py-1 rounded-full text-red-700 text-xs font-semibold mb-1 border border-amber-300/60">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>Mini-game Tết May Mắn 🌸🧧</span>
        </div>
        <h3 className="font-serif font-bold text-2xl sm:text-3xl text-slate-800">
          Rút Bao Lì Xì Đôi Ta 🧧
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Hai bạn thay phiên rút bao lì xì đỏ đầu xuân để nhận lộc và điều bất ngờ!
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <div className="inline-flex p-1 bg-red-50 rounded-full border border-amber-200 text-xs shadow-2xs">
          <button
            onClick={() => setPlayMode('online')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-semibold transition ${
              playMode === 'online' ? 'bg-red-600 text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${playMode === 'online' ? 'animate-pulse' : ''}`} />
            <span>Chơi Online 2 Máy</span>
          </button>
          <button
            onClick={() => setPlayMode('local')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-semibold transition ${
              playMode === 'local' ? 'bg-red-600 text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Chơi Chung 1 Máy</span>
          </button>
        </div>

        {playMode === 'online' && (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 border border-amber-200 text-xs font-bold text-red-700 shadow-2xs">
            <User className="w-3.5 h-3.5 text-red-500" />
            <span>Đang là: {myRole === 'boy' ? `👑 ${boyName}` : `🎀 ${girlName}`}</span>
          </div>
        )}
      </div>

      {/* Turn Banner */}
      <div className="py-1">
        {isAllOpened ? (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-gradient-to-r from-red-600 to-amber-500 text-white text-xs sm:text-sm font-bold shadow-md">
            <Gift className="w-4 h-4 text-yellow-200" />
            <span>Đã khui hết 8 bao lì xì rồi! Chúc hai bạn năm mới phát tài phát lộc 🎆</span>
          </div>
        ) : (
          <div
            className={`inline-flex items-center space-x-2 px-4 py-1.5 rounded-full text-xs font-semibold border ${
              isMyTurn
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700 animate-pulse'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            <span>
              {playMode === 'online'
                ? isMyTurn
                  ? '🧧 Tới lượt bạn rồi! Chạm 1 bao lì xì bên dưới để rút nhé'
                  : `⏳ Đang chờ ${currentTurn === 'boy' ? boyName : girlName} rút bao lì xì...`
                : `🧧 Lượt rút hiện tại: ${currentTurn === 'boy' ? `👑 ${boyName}` : `🎀 ${girlName}`}`}
            </span>
          </div>
        )}
      </div>

      {/* Lưới 8 Phong Bao Lì Xì */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 pt-1">
        {envelopes.map((env, idx) => {
          const isOpened = env.openedBy !== null;
          const canClick = !isOpened && !isAllOpened && isMyTurn;
          const drawerLabel = env.openedBy === 'boy' ? `👑 ${boyName}` : `🎀 ${girlName}`;

          return (
            <button
              key={env.id}
              type="button"
              onClick={() => handleOpenEnvelope(idx)}
              disabled={!canClick}
              className={`relative rounded-2xl p-3 min-h-[142px] sm:min-h-[156px] flex flex-col items-center justify-between transition-all duration-300 border-2 text-center overflow-hidden ${
                isOpened
                  ? 'bg-gradient-to-b from-amber-50 to-rose-50 border-amber-300 shadow-inner'
                  : canClick
                  ? 'bg-gradient-to-b from-red-600 via-red-700 to-red-800 border-amber-300 shadow-lg hover:-translate-y-1.5 hover:shadow-red-300/60 cursor-pointer active:scale-95'
                  : 'bg-gradient-to-b from-red-700/85 to-red-900/90 border-amber-400/50 opacity-80 cursor-not-allowed'
              }`}
            >
              {!isOpened ? (
                <>
                  {/* Nắp bao lì xì */}
                  <div className="w-full flex items-center justify-between text-[10px] text-amber-200/90">
                    <span>🌸</span>
                    <span className="font-bold tracking-wider">TẾT</span>
                    <span>🌸</span>
                  </div>

                  {/* Đồng xu chữ Tết */}
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-500 border-2 border-yellow-100 flex items-center justify-center shadow-md">
                    <span className="font-serif font-bold text-red-800 text-base">
                      {env.symbol}
                    </span>
                  </div>

                  <span className="text-[11px] font-semibold text-amber-100">
                    {canClick ? 'Chạm rút ngay' : 'Chờ lượt'}
                  </span>
                </>
              ) : (
                <>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full truncate max-w-full ${
                      env.openedBy === 'boy'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-pink-100 text-pink-700'
                    }`}
                  >
                    {drawerLabel}
                  </span>

                  <p className="text-xs font-bold text-red-800 leading-snug px-0.5">
                    {env.reward}
                  </p>

                  <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Đã mở ({env.symbol})</span>
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Thẻ thông báo kết quả vừa rút */}
      {lastOpened && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-red-50 via-amber-50 to-rose-50 border-2 border-amber-300 shadow-md space-y-1 animate-in zoom-in-95">
          <p className="text-[11px] uppercase tracking-wider font-bold text-red-600">
            🎊 Lộc Vừa Rút Được ({lastOpened.symbol})
          </p>
          <p className="text-sm sm:text-base font-serif font-bold text-slate-800">
            {lastOpened.byRole === 'boy' ? `👑 ${boyName}` : `🎀 ${girlName}`} vừa mở được:{' '}
            <span className="text-red-600">{lastOpened.reward}</span>
          </p>
        </div>
      )}

      {/* Bảng tổng kết lộc của 2 người */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
        <div className="p-3.5 rounded-2xl bg-white/90 border border-rose-200 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-rose-700">
            <span>👑 Lộc của {boyName}</span>
            <span className="bg-rose-100 px-2 py-0.5 rounded-full">{boyDraws.length} bao</span>
          </div>
          {boyDraws.length === 0 ? (
            <p className="text-[11px] text-slate-400 italic">Chưa rút bao lì xì nào</p>
          ) : (
            <ul className="space-y-1 text-[11px] text-slate-700">
              {boyDraws.map((item) => (
                <li key={item.id} className="flex items-start gap-1.5">
                  <Heart className="w-3 h-3 text-red-500 fill-red-500 shrink-0 mt-0.5" />
                  <span>{item.reward}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-3.5 rounded-2xl bg-white/90 border border-pink-200 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-pink-700">
            <span>🎀 Lộc của {girlName}</span>
            <span className="bg-pink-100 px-2 py-0.5 rounded-full">{girlDraws.length} bao</span>
          </div>
          {girlDraws.length === 0 ? (
            <p className="text-[11px] text-slate-400 italic">Chưa rút bao lì xì nào</p>
          ) : (
            <ul className="space-y-1 text-[11px] text-slate-700">
              {girlDraws.map((item) => (
                <li key={item.id} className="flex items-start gap-1.5">
                  <Heart className="w-3 h-3 text-pink-500 fill-pink-500 shrink-0 mt-0.5" />
                  <span>{item.reward}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Action Buttons & Customize Rewards */}
      <div className="pt-2 border-t border-amber-200/70 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowCustomize(!showCustomize)}
            className="text-xs font-semibold text-red-600 hover:text-red-700 flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            <span>
              {showCustomize
                ? 'Đóng tùy chỉnh phần thưởng'
                : `Tùy chỉnh phần thưởng lì xì (${rewardPool.length} món)`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleShuffleNewRound()}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-xs font-semibold shadow hover:scale-105 active:scale-95 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Xáo Trộn Lì Xì Mới 🧧</span>
          </button>
        </div>

        {showCustomize && (
          <div className="bg-white/95 p-4 rounded-2xl border border-amber-200 text-left space-y-3 animate-in fade-in">
            <form onSubmit={handleAddReward} className="flex gap-2">
              <input
                type="text"
                placeholder="Thêm phần thưởng/mệnh giá (VD: 🧧 Lì xì 1.000.000đ, Hôn 10 cái...)"
                value={newRewardInput}
                onChange={(e) => setNewRewardInput(e.target.value)}
                className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-amber-200 focus:outline-none focus:ring-2 focus:ring-red-400"
              />
              <button
                type="submit"
                className="px-4 py-1.5 bg-red-600 text-white rounded-xl text-xs font-semibold hover:bg-red-700 transition"
              >
                + Thêm
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
              {rewardPool.map((rw, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 border border-amber-200 text-[11px] font-medium text-slate-700"
                >
                  <span>{rw}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteReward(idx)}
                    className="text-slate-400 hover:text-red-600"
                    title="Xóa phần thưởng này"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[10px] text-slate-500">
                * Bấm &ldquo;Xáo Trộn Lì Xì Mới&rdquo; sau khi thêm để áp dụng vào 8 bao nhé!
              </span>
              <button
                type="button"
                onClick={handleResetDefaultRewards}
                className="text-[11px] text-slate-500 hover:text-red-600 underline"
              >
                Khôi phục mặc định
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
