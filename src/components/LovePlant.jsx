import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import {
  Droplets, Sun, Sparkles, RotateCcw, Heart, Music,
  ShoppingBag, Brain, Trophy, Flame,
  Clock, CheckCircle2, RefreshCw, Play, Lock,
  ShoppingCart, Package, Gift, Zap, Lightbulb, KeyRound, X, Trash2
} from 'lucide-react';
import { useCouple } from '../context/CoupleContext';
import { syncPushGameState, syncPullGameState, subscribeToGame } from '../utils/cloudSync';
import { playNotificationChime } from '../utils/notificationService';
import { QUIZ_BANK, generateQuizDeck } from '../data/quizBank';
import PeachTree3DScene from './PeachTree3DScene';

// Phiên bản mùa mới: tự động reset dữ liệu cũ (lạm phát Xu) về 0 EXP, 0 Xu để chơi lại công bằng
const GARDEN_SEASON_VERSION = 2;

// 27 Tết Âm Lịch (27 tháng Chạp năm Bính Ngọ) = Thứ Tư 03/02/2027 (UTC+7)
const TET_27_TIMESTAMP = new Date('2027-02-03T00:00:00+07:00').getTime();

const BASE_CARE_LIMITS = { water: 4, sun: 4, nutrient: 3, music: 2 };
const PEST_GRACE_MS = 180 * 1000; // 3 phút không bắt sâu sẽ bị sâu ăn lá (-8 EXP)
const DEW_GRACE_MS = 240 * 1000;  // 4 phút không lau sương muối sẽ rụng nụ (-6 EXP)
const PEST_PENALTY_EXP = 8;
const DEW_PENALTY_EXP = 6;

const POT_STYLES = [
  { id: 'clay', name: 'Đất Nung Mộc', price: 0, primary: '#c2410c', secondary: '#7c2d12', rim: '#fdba74', badge: '🪴' },
  { id: 'red', name: 'Gốm Đỏ Tết', price: 60, primary: '#dc2626', secondary: '#991b1b', rim: '#facc15', badge: '🧧' },
  { id: 'jade', name: 'Ngọc Bích Xuân', price: 100, primary: '#10b981', secondary: '#047857', rim: '#a7f3d0', badge: '🎍' },
  { id: 'porcelain', name: 'Sứ Hoa Đào', price: 140, primary: '#f43f5e', secondary: '#be123c', rim: '#fbcfe8', badge: '🌸' },
  { id: 'gold', name: 'Hoàng Kim Quý', price: 200, primary: '#f59e0b', secondary: '#b45309', rim: '#fef08a', badge: '👑' },
  { id: 'crystal', name: 'Pha Lê Hồng Ngọc', price: 260, primary: '#ec4899', secondary: '#9d174d', rim: '#f9a8d4', badge: '💎' },
  { id: 'royal', name: 'Long Phụng Đế Vương', price: 340, primary: '#991b1b', secondary: '#450a0a', rim: '#fde047', badge: '🐉' },
];

const DECOR_ITEMS = [
  { id: 'lantern', name: 'Đèn Lồng Đỏ', price: 35, maxPlace: 4, expBonusPct: 2, icon: '🏮' },
  { id: 'lixi', name: 'Bao Lì Xì Vàng', price: 45, maxPlace: 4, expBonusPct: 3, icon: '🧧' },
  { id: 'firecracker', name: 'Dây Pháo Đỏ', price: 65, maxPlace: 2, expBonusPct: 4, icon: '🧨' },
  { id: 'charm', name: 'Chuông Gió Tim', price: 80, maxPlace: 2, expBonusPct: 5, icon: '🎐' },
  { id: 'butterfly', name: 'Bướm Xuân Bay', price: 95, maxPlace: 3, expBonusPct: 6, icon: '🦋' },
  { id: 'bird', name: 'Chim Én Mùa Xuân', price: 110, maxPlace: 2, expBonusPct: 7, icon: '🕊️' },
  { id: 'flower_ring', name: 'Vòng Hoa Đào Sáng', price: 130, maxPlace: 2, expBonusPct: 8, icon: '💐' },
  { id: 'gold_bar', name: 'Thỏi Vàng Tài Lộc', price: 140, maxPlace: 2, expBonusPct: 6, icon: '🪙' },
  { id: 'lucky_coin', name: 'Tiền Cổ Ngũ Đế', price: 165, maxPlace: 2, expBonusPct: 8, icon: '🧿' },
  { id: 'couple_tag', name: 'Thẻ Gỗ Khắc Tên', price: 150, maxPlace: 1, expBonusPct: 10, icon: '💑' },
  { id: 'starlight', name: 'Đèn Đom Đóm Tán Cây', price: 180, maxPlace: 1, expBonusPct: 12, icon: '✨' },
  { id: 'crystal_heart', name: 'Pha Lê Trái Tim Đôi', price: 220, maxPlace: 1, expBonusPct: 14, icon: '💖' },
];

const BACKDROP_STYLES = [
  {
    id: 'spring_day',
    name: 'Nắng Xuân Ấm Áp',
    price: 0,
    badge: '🌤️',
    containerClass: 'from-rose-50/90 via-white to-amber-50/70',
    darkText: false,
  },
  {
    id: 'tet_night',
    name: 'Đêm Giao Thừa Pháo Hoa',
    price: 120,
    badge: '🎆',
    containerClass: 'from-[#2e0717] via-[#1c0410] to-[#3b0b1d]',
    darkText: true,
  },
  {
    id: 'lantern_street',
    name: 'Phố Đèn Lồng Cổ',
    price: 160,
    badge: '🏮',
    containerClass: 'from-amber-100/90 via-orange-50 to-rose-100/90',
    darkText: false,
  },
  {
    id: 'cherry_mist',
    name: 'Sương Mai Vườn Đào',
    price: 190,
    badge: '🌸',
    containerClass: 'from-pink-100/95 via-rose-50 to-sky-100/80',
    darkText: false,
  },
  {
    id: 'golden_palace',
    name: 'Hoàng Thành Đón Xuân',
    price: 240,
    badge: '🏯',
    containerClass: 'from-[#450a0a] via-[#7c2d12] to-[#3f0e1c]',
    darkText: true,
  },
];

const CONSUMABLE_ITEMS = [
  { id: 'boost_water', name: 'Bình Tưới Siêu Cấp (+1 Lượt Tưới)', price: 30, icon: '🚿' },
  { id: 'boost_sun', name: 'Đèn Nắng Ấm (+1 Lượt Nắng & +25% Nắng)', price: 30, icon: '☀️' },
  { id: 'boost_music', name: 'Loa Nhạc Xuân (+1 Lượt Nhạc & +15% Chỉ Số)', price: 35, icon: '🎵' },
  { id: 'boost_exp', name: 'Phân Siêu Tốc (+60 EXP & +35% Đất)', price: 50, icon: '⚡' },
  { id: 'pest_shield', name: 'Bùa Bảo Vệ Vườn (Dọn Sạch & Chống Sâu/Sương 24h)', price: 45, icon: '🛡️' },
  { id: 'boost_care_all', name: 'Combo Chăm Sóc Đủ Đầy (+1 Tưới, Nắng, Phân)', price: 75, icon: '💖' },
];

function computeDecorExpBonusPct(placedDecor = {}) {
  return DECOR_ITEMS.reduce((sum, item) => {
    const qty = Math.max(0, Math.min(item.maxPlace, placedDecor?.[item.id] || 0));
    return sum + qty * (item.expBonusPct || 0);
  }, 0);
}

function applyDecorExpBonus(baseExp, placedDecor = {}) {
  if (!baseExp || baseExp <= 0) return 0;
  const pct = computeDecorExpBonusPct(placedDecor);
  return Math.max(baseExp, Math.round(baseExp * (1 + pct / 100)));
}

// 10 cấp độ phát triển cân bằng ~40 ngày: từ Giáng Sinh đến 27 Tết (03/02/2027) mới bung nở hoa rực rỡ
const STAGE_THRESHOLDS = [
  { level: 1, minExp: 0, nextExp: 250, title: 'Hạt Giống Đào Tết 🌱', desc: 'Hạt giống đào đang ủ mình trong đất ấm chờ nảy mầm' },
  { level: 2, minExp: 250, nextExp: 650, title: 'Mầm Non Hai Lá 🌿', desc: 'Hai chiếc lá non đầu tiên vừa vươn lên đón nắng sớm' },
  { level: 3, minExp: 650, nextExp: 1250, title: 'Cây Đào Con Bén Rễ 🪴', desc: 'Rễ đã bám chắc, thân bắt đầu phân nhánh nhỏ xinh' },
  { level: 4, minExp: 1250, nextExp: 2100, title: 'Thân Gỗ Uốn Thế 🌳', desc: 'Thân đào hóa gỗ cứng cáp mang dáng thế bonsai ngày xuân' },
  { level: 5, minExp: 2100, nextExp: 3300, title: 'Tán Lá Xum Xuê 🍃', desc: 'Cành lá vươn rộng xanh mướt, tích tụ nhựa sống nuôi hoa' },
  { level: 6, minExp: 3300, nextExp: 4900, title: 'Chớm Mắt Nụ Hồng 🌱', desc: 'Trên các đầu cành đã lấm tấm mắt nụ hoa đào nhỏ xíu' },
  { level: 7, minExp: 4900, nextExp: 6800, title: 'Nụ Đào Căng Mọng 🌷', desc: 'Nụ hoa hồng thắm đang chờ đúng 27 Tết (03/02/2027) để bung nở!' },
  { level: 8, minExp: 6800, nextExp: 8800, title: 'Bông Đào Đầu Tiên 🌸', desc: 'Những đóa hoa đào đầu tiên đã hé nở chào đón 27 Tết!', requiresTet27: true },
  { level: 9, minExp: 8800, nextExp: 11200, title: 'Đào Nở Rộ Đón Xuân 🌸✨', desc: 'Hoa đào bung nở rực rỡ khắp cành, hương xuân ngập tràn!', requiresTet27: true },
  { level: 10, minExp: 11200, nextExp: 99999, title: 'Đại Thụ Hoa Đào Giao Thừa 🌸🎆', desc: 'Cây đào đạt đỉnh rực rỡ nhất, nở hoa viên mãn cùng pháo hoa!', requiresTet27: true },
];

const MEMORY_STAGES = [
  { stage: 1, pairs: 3, cols: 3, seconds: 25, label: 'Màn 1 (3 cặp • 25s)' },
  { stage: 2, pairs: 4, cols: 4, seconds: 35, label: 'Màn 2 (4 cặp • 35s)' },
  { stage: 3, pairs: 6, cols: 4, seconds: 50, label: 'Màn 3 (6 cặp • 50s)' },
  { stage: 4, pairs: 8, cols: 4, seconds: 70, label: 'Màn 4 (8 cặp • 70s)' },
  { stage: 5, pairs: 10, cols: 5, seconds: 95, label: 'Màn 5 Trùm Cuối (10 cặp • 95s)' },
];

const MEMORY_ICON_POOL = ['🌸', '🧧', '🏮', '🎆', '🍊', '💖', '🧨', '🎋', '👑', '🎀'];

const LIXI_CALLIGRAPHY = ['Phúc', 'Lộc', 'Thọ', 'An', 'Tài', 'Hỷ', 'Xuân', 'Yêu'];
const LIXI_POOL = [
  { text: '+15 Xu Đào 🪙', coins: 15, exp: 4 },
  { text: '+10 Xu & +1 Lượt Tưới 💧', coins: 10, exp: 3, addLimit: { water: 1 } },
  { text: '+8 Xu Đào 🪙', coins: 8, exp: 3 },
  { text: '+25 Xu Lộc Lớn! 🧧', coins: 25, exp: 6 },
  { text: '+8 Xu & +1 Bón Phân ✨', coins: 8, exp: 3, addLimit: { nutrient: 1 } },
  { text: '1 Nụ Hôn Má Ngọt Ngào 💋', coins: 5, exp: 5 },
  { text: '+12 Xu Đào 🌸', coins: 12, exp: 4 },
  { text: '+10 Xu & +1 Tắm Nắng ☀️', coins: 10, exp: 3, addLimit: { sun: 1 } },
];

const QUIZ_TOTAL_SECONDS = 45 * 60; // 45 phút tổng cho cả đề 30 câu (thoải mái tính toán câu khó)
const QUIZ_TOTAL_QUESTIONS = 30;

function formatMmSs(totalSec = 0) {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
const CODE_SYMBOLS = [
  { id: 'peach', emoji: '🌸', name: 'Đào', chipBg: 'bg-pink-100 border-pink-300 text-pink-800' },
  { id: 'lantern', emoji: '🏮', name: 'Đèn', chipBg: 'bg-red-100 border-red-300 text-red-800' },
  { id: 'lixi', emoji: '🧧', name: 'Lì Xì', chipBg: 'bg-amber-100 border-amber-400 text-red-800' },
  { id: 'tangerine', emoji: '🍊', name: 'Quất', chipBg: 'bg-orange-100 border-orange-300 text-orange-800' },
  { id: 'bamboo', emoji: '🎋', name: 'Tre', chipBg: 'bg-emerald-100 border-emerald-300 text-emerald-800' },
  { id: 'gem', emoji: '💎', name: 'Ngọc', chipBg: 'bg-sky-100 border-sky-300 text-sky-800' },
  { id: 'crown', emoji: '👑', name: 'Vàng', chipBg: 'bg-yellow-100 border-yellow-400 text-amber-900' },
];
const CODE_MODES = {
  normal: { id: 'normal', label: 'Chuẩn (4 Ô)', slots: 4, maxAttempts: 8, allowHint: true },
  iq: { id: 'iq', label: 'Siêu IQ (5 Ô)', slots: 5, maxAttempts: 9, allowHint: false },
};

const WHACK_SECONDS = 25;

const WHACK_ENTITIES = [
  { type: 'pest', name: 'Sâu Xanh', pts: 2, badge: '+2', weight: 36, minMs: 1120, maxMs: 1480 },
  { type: 'beetle', name: 'Bọ May Mắn', pts: 3, badge: '+3', weight: 24, minMs: 1020, maxMs: 1360 },
  { type: 'lixi', name: 'Túi Lộc', pts: 4, badge: '+4', weight: 15, minMs: 920, maxMs: 1220 },
  { type: 'king', name: 'Sâu Chúa Vàng', pts: 6, badge: '+6', weight: 8, minMs: 780, maxMs: 1040 },
  { type: 'clock', name: '+2 Giây', pts: 2, bonusTime: 2, badge: '+2s', weight: 7, minMs: 820, maxMs: 1060 },
  { type: 'bomb', name: 'Pháo Bẫy', pts: -4, badge: '-4', weight: 10, minMs: 1050, maxMs: 1350 },
];

function pickWhackEntity() {
  const totalWeight = WHACK_ENTITIES.reduce((s, e) => s + e.weight, 0);
  let r = Math.random() * totalWeight;
  for (const entity of WHACK_ENTITIES) {
    r -= entity.weight;
    if (r <= 0) return entity;
  }
  return WHACK_ENTITIES[0];
}

function getStageInfo(exp = 0, nowMs = Date.now()) {
  const isTet27Reached = nowMs >= TET_27_TIMESTAMP;
  let current = STAGE_THRESHOLDS[0];
  for (const st of STAGE_THRESHOLDS) {
    if (exp >= st.minExp) {
      if (st.requiresTet27 && !isTet27Reached) continue;
      current = st;
    }
  }
  const tet27UnlockExp = STAGE_THRESHOLDS.find((s) => s.requiresTet27)?.minExp ?? 6800;
  const waitingForTet27 = !isTet27Reached && exp >= tet27UnlockExp;
  const span = Math.max(1, current.nextExp - current.minExp);
  const progress =
    current.level === 10 || waitingForTet27
      ? 100
      : Math.min(100, Math.round(((exp - current.minExp) / span) * 100));

  const daysToTet27 = Math.max(0, Math.ceil((TET_27_TIMESTAMP - nowMs) / (1000 * 60 * 60 * 24)));
  return { ...current, progress, isTet27Reached, waitingForTet27, daysToTet27 };
}

function clampStat(val) {
  return Math.max(15, Math.min(100, Math.round(val)));
}

function computeDecayedStats(stats, lastCareAt, nowMs = Date.now()) {
  const base = {
    water: stats?.water ?? 75,
    sun: stats?.sun ?? 75,
    nutrient: stats?.nutrient ?? 75,
  };
  if (!lastCareAt) return base;
  const hoursPassed = Math.max(0, (nowMs - new Date(lastCareAt).getTime()) / (1000 * 60 * 60));
  const decay = Math.floor(hoursPassed * 2.2);
  if (decay <= 0) return base;
  return {
    water: clampStat(base.water - decay),
    sun: clampStat(base.sun - decay),
    nutrient: clampStat(base.nutrient - decay),
  };
}

function createMemoryStageDeck(stageNum) {
  const cfg = MEMORY_STAGES.find((s) => s.stage === stageNum) || MEMORY_STAGES[0];
  const chosenSymbols = MEMORY_ICON_POOL.slice(0, cfg.pairs);
  const cards = [...chosenSymbols, ...chosenSymbols].map((symbol, idx) => ({
    id: idx,
    symbol,
    matched: false,
  }));
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return { cfg, cards };
}

function createShuffledLixiBoard() {
  const shuffled = [...LIXI_POOL];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.map((reward, idx) => ({
    id: idx,
    symbol: LIXI_CALLIGRAPHY[idx],
    ...reward,
    openedBy: '',
  }));
}

function createSecretCode(slots = 4) {
  const pool = CODE_SYMBOLS.map((s) => s.id);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, slots);
}

function evaluateCodeGuess(secret = [], guess = []) {
  let exact = 0;
  let near = 0;
  for (let i = 0; i < secret.length; i++) {
    if (guess[i] === secret[i]) {
      exact++;
    } else if (secret.includes(guess[i])) {
      near++;
    }
  }
  return { exact, near };
}

function playWhackHitSound(kind = 'hit', combo = 1) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === 'bomb') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
      return;
    }

    if (kind === 'miss') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
      return;
    }

    // Combo càng cao tiếng càng thanh và phấn khích!
    const pitchBoost = Math.min(260, combo * 24);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440 + pitchBoost, now);
    osc.frequency.exponentialRampToValueAtTime(860 + pitchBoost, now + 0.09);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    if (kind === 'jackpot') {
      const chime = ctx.createOscillator();
      const cGain = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(1174.66, now + 0.05);
      chime.frequency.exponentialRampToValueAtTime(1567.98, now + 0.16);
      cGain.gain.setValueAtTime(0.11, now + 0.05);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      chime.connect(cGain);
      cGain.connect(ctx.destination);
      chime.start(now + 0.05);
      chime.stop(now + 0.24);
    }
  } catch {}
}

function WhackSpriteSvg({ type }) {
  if (type === 'king') {
    return (
      <svg viewBox="0 0 90 90" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md">
        <defs>
          <linearGradient id="kingBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
        {/* Vương miện vàng */}
        <path d="M27,27 L31,13 L40,21 L45,10 L50,21 L59,13 L63,27 Z" fill="#facc15" stroke="#b45309" strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="45" cy="11" r="2.2" fill="#ef4444" />
        {/* Thân sâu chúa mập mạp */}
        <path d="M23,82 C23,46 27,26 45,26 C63,26 67,46 67,82 Z" fill="url(#kingBody)" stroke="#92400e" strokeWidth="2.6" />
        <ellipse cx="45" cy="60" rx="14" ry="15" fill="#fef08a" opacity="0.7" />
        {/* Mắt long lanh + má hồng */}
        <circle cx="37" cy="43" r="4.2" fill="#1e293b" />
        <circle cx="53" cy="43" r="4.2" fill="#1e293b" />
        <circle cx="35.8" cy="41.6" r="1.4" fill="#ffffff" />
        <circle cx="51.8" cy="41.6" r="1.4" fill="#ffffff" />
        <ellipse cx="30" cy="49" rx="4" ry="2.3" fill="#fb7185" opacity="0.8" />
        <ellipse cx="60" cy="49" rx="4" ry="2.3" fill="#fb7185" opacity="0.8" />
        <path d="M39,50 Q45,56 51,50" fill="none" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
        {/* Hào quang lấp lánh */}
        <text x="11" y="34" fontSize="11">✨</text>
        <text x="69" y="34" fontSize="11">✨</text>
      </svg>
    );
  }

  if (type === 'beetle') {
    return (
      <svg viewBox="0 0 90 90" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md">
        {/* Râu bọ */}
        <path d="M37,26 Q30,15 25,18" fill="none" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M53,26 Q60,15 65,18" fill="none" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="24" cy="18" r="2.5" fill="#f97316" />
        <circle cx="66" cy="18" r="2.5" fill="#f97316" />
        {/* Thân cánh cứng đỏ cam */}
        <path d="M22,82 C22,46 27,26 45,26 C63,26 68,46 68,82 Z" fill="#f97316" stroke="#7c2d12" strokeWidth="2.6" />
        {/* Đầu đen */}
        <path d="M29,40 C31,26 59,26 61,40 Z" fill="#1e293b" />
        {/* Vạch cánh & chấm tròn */}
        <line x1="45" y1="40" x2="45" y2="82" stroke="#7c2d12" strokeWidth="2" />
        <circle cx="33" cy="54" r="4.5" fill="#1e293b" />
        <circle cx="57" cy="54" r="4.5" fill="#1e293b" />
        <circle cx="35" cy="70" r="3.5" fill="#1e293b" />
        <circle cx="55" cy="70" r="3.5" fill="#1e293b" />
        {/* Mắt */}
        <circle cx="38" cy="34" r="3.3" fill="#ffffff" />
        <circle cx="52" cy="34" r="3.3" fill="#ffffff" />
        <circle cx="38" cy="34" r="1.6" fill="#0f172a" />
        <circle cx="52" cy="34" r="1.6" fill="#0f172a" />
      </svg>
    );
  }

  if (type === 'lixi') {
    return (
      <svg viewBox="0 0 90 90" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md">
        {/* Phong bao lì xì có mặt cười */}
        <rect x="23" y="20" width="44" height="62" rx="9" fill="#dc2626" stroke="#facc15" strokeWidth="2.8" />
        <path d="M23,32 Q45,45 67,32" fill="#b91c1c" stroke="#facc15" strokeWidth="2" />
        <circle cx="45" cy="38" r="7.5" fill="#facc15" />
        <text x="45" y="42" textAnchor="middle" fontSize="9.5" fontWeight="bold" fill="#991b1b">Lộc</text>
        <circle cx="36" cy="55" r="3.2" fill="#fef08a" />
        <circle cx="54" cy="55" r="3.2" fill="#fef08a" />
        <path d="M39,62 Q45,68 51,62" fill="none" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === 'clock') {
    return (
      <svg viewBox="0 0 90 90" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md">
        <circle cx="45" cy="52" r="24" fill="#e0f2fe" stroke="#0284c7" strokeWidth="3.2" />
        <rect x="41" y="21" width="8" height="7" rx="2" fill="#f59e0b" stroke="#92400e" strokeWidth="1.8" />
        <line x1="45" y1="52" x2="45" y2="36" stroke="#0369a1" strokeWidth="3" strokeLinecap="round" />
        <line x1="45" y1="52" x2="57" y2="52" stroke="#dc2626" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="45" cy="52" r="2.8" fill="#0f172a" />
        <rect x="29" y="62" width="32" height="14" rx="7" fill="#0284c7" />
        <text x="45" y="72.5" textAnchor="middle" fontSize="9.5" fontWeight="bold" fill="#ffffff">+2 GIÂY</text>
      </svg>
    );
  }

  if (type === 'bomb') {
    return (
      <svg viewBox="0 0 90 90" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md">
        {/* Dây cháy chậm */}
        <path d="M47,28 Q54,14 64,17" fill="none" stroke="#a16207" strokeWidth="3" strokeLinecap="round" />
        <circle cx="65" cy="16" r="5.5" fill="#f97316" className="animate-pulse" />
        <circle cx="65" cy="16" r="2.8" fill="#fef08a" />
        {/* Quả bom đen */}
        <circle cx="45" cy="55" r="25" fill="#1e293b" stroke="#ef4444" strokeWidth="2.6" />
        <ellipse cx="36" cy="43" rx="6" ry="3.5" transform="rotate(-25 36 43)" fill="#64748b" opacity="0.7" />
        {/* Lông mày cau có */}
        <line x1="31" y1="45" x2="41" y2="50" stroke="#f87171" strokeWidth="3" strokeLinecap="round" />
        <line x1="59" y1="45" x2="49" y2="50" stroke="#f87171" strokeWidth="3" strokeLinecap="round" />
        <circle cx="37" cy="54" r="3" fill="#ef4444" />
        <circle cx="53" cy="54" r="3" fill="#ef4444" />
        <path d="M37,66 Q45,60 53,66" fill="none" stroke="#f87171" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  // Mặc định: Sâu Xanh tinh nghịch có mũ lá non!
  return (
    <svg viewBox="0 0 90 90" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md">
      <defs>
        <linearGradient id="wormGreen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a3e635" />
          <stop offset="100%" stopColor="#16a34a" />
        </linearGradient>
      </defs>
      {/* Chồi lá xanh trên đầu */}
      <path d="M45,27 Q45,16 55,14 Q53,24 45,27 Z" fill="#22c55e" stroke="#14532d" strokeWidth="1.6" />
      <path d="M45,27 Q41,17 34,18 Q36,25 45,27 Z" fill="#4ade80" stroke="#14532d" strokeWidth="1.6" />
      {/* Thân sâu tròn múp */}
      <path d="M23,82 C23,46 27,27 45,27 C63,27 67,46 67,82 Z" fill="url(#wormGreen)" stroke="#14532d" strokeWidth="2.6" />
      {/* Ngấn bụng */}
      <path d="M28,64 Q45,70 62,64" fill="none" stroke="#15803d" strokeWidth="2" opacity="0.55" />
      {/* Mắt tròn tinh nghịch */}
      <circle cx="37" cy="43" r="4.8" fill="#ffffff" stroke="#14532d" strokeWidth="1.5" />
      <circle cx="53" cy="43" r="4.8" fill="#ffffff" stroke="#14532d" strokeWidth="1.5" />
      <circle cx="38" cy="43" r="2.5" fill="#0f172a" />
      <circle cx="54" cy="43" r="2.5" fill="#0f172a" />
      <circle cx="36.8" cy="41.5" r="1" fill="#ffffff" />
      <circle cx="52.8" cy="41.5" r="1" fill="#ffffff" />
      {/* Má hồng & miệng cười */}
      <ellipse cx="30" cy="50" rx="4" ry="2.2" fill="#fb7185" opacity="0.75" />
      <ellipse cx="60" cy="50" rx="4" ry="2.2" fill="#fb7185" opacity="0.75" />
      <path d="M39,51 Q45,57 51,51" fill="none" stroke="#14532d" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function WoodenMalletSvg() {
  return (
    <svg viewBox="0 0 80 80" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-xl">
      {/* Cán búa gỗ */}
      <rect x="44" y="34" width="10" height="40" rx="5" transform="rotate(-35 49 54)" fill="#d97706" stroke="#78350f" strokeWidth="2.4" />
      {/* Đầu búa đỏ vàng kiểu Arcade */}
      <rect x="14" y="14" width="44" height="26" rx="8" transform="rotate(-35 36 27)" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2.5" />
      <ellipse cx="21" cy="36" rx="6" ry="12" transform="rotate(-35 21 36)" fill="#facc15" stroke="#7f1d1d" strokeWidth="2" />
      <ellipse cx="51" cy="18" rx="5" ry="11" transform="rotate(-35 51 18)" fill="#facc15" stroke="#7f1d1d" strokeWidth="2" />
    </svg>
  );
}

function playGardenFireworkSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.35);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);

    [1046.5, 1318.5, 1567.98].forEach((freq, i) => {
      const bell = ctx.createOscillator();
      const bGain = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq, now + 0.08 + i * 0.06);
      bGain.gain.setValueAtTime(0.07, now + 0.08 + i * 0.06);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55 + i * 0.06);
      bell.connect(bGain);
      bGain.connect(ctx.destination);
      bell.start(now + 0.08 + i * 0.06);
      bell.stop(now + 0.6 + i * 0.06);
    });
  } catch {}
}

export default function LovePlant() {
  const { coupleData, myRole } = useCouple();

  const defaultPlant = {
    seasonVersion: GARDEN_SEASON_VERSION,
    exp: 0,
    coins: 0,
    level: 1,
    stats: { water: 70, sun: 75, nutrient: 75 },
    lastCareAt: new Date().toISOString(),
    potStyle: 'clay',
    unlockedPots: ['clay'],
    backdropStyle: 'spring_day',
    unlockedBackdrops: ['spring_day'],
    inventory: {
      lantern: 0, lixi: 0, firecracker: 0, charm: 0, butterfly: 0,
      bird: 0, flower_ring: 0, gold_bar: 0, lucky_coin: 0, couple_tag: 0, starlight: 0, crystal_heart: 0,
    },
    placedDecor: {
      lantern: 0, lixi: 0, firecracker: 0, charm: 0, butterfly: 0,
      bird: 0, flower_ring: 0, gold_bar: 0, lucky_coin: 0, couple_tag: 0, starlight: 0, crystal_heart: 0,
    },
    pestSince: null,
    dewSince: null,
    shieldUntil: 0,
    dailyActions: {},
    bonusLimits: {},
    coopChallenges: {},
    dailyMemoryRewards: {},
    dailyQuizRewards: {},
    dailyLixiRounds: {},
    dailyWhackRewards: {},
    dailyCodeRewards: {},
    whackBest: { boy: 0, girl: 0 },
    lixiGame: {
      status: 'idle',
      envelopes: [],
      turn: 'boy',
      lastReveal: '',
      roundRewarded: false,
    },
    codeGame: {
      status: 'idle', // 'idle' | 'playing' | 'won' | 'lost'
      mode: 'normal', // 'normal' (4 ô) | 'iq' (5 ô không gợi ý)
      secret: [],
      attempts: [],
      hintSlot: null,
      hintSymbol: '',
      rewardGranted: false,
      lastActor: '',
    },
    memoryGame: {
      status: 'idle',
      stage: 1,
      cards: [],
      flipped: [],
      moves: 0,
      endsAt: 0,
      lastActor: '',
      rewardGranted: false,
    },
    quizGame: {
      status: 'idle',
      questionIds: [],
      currentIdx: 0,
      score: 0,
      wrongCount: 0,
      answeredOption: null,
      answeredBy: '',
      isCorrect: null,
      roundEndsAt: 0,
      rewardGranted: false,
    },
    lastLog: '',
  };

  const [plantData, setPlantData] = useState(defaultPlant);
  const plantDataRef = useRef(plantData);
  plantDataRef.current = plantData;
  const lastLocalWriteRef = useRef(0);

  const saveAndSync = useCallback(async (updated) => {
    lastLocalWriteRef.current = Date.now();
    plantDataRef.current = updated;
    setPlantData(updated);
    await syncPushGameState('love_plant', updated);
  }, []);

  const [nowTick, setNowTick] = useState(() => Date.now());
  const [activeEffect, setActiveEffect] = useState(null);
  const [floatingPop, setFloatingPop] = useState('');
  const penaltyLockRef = useRef(false);

  const [marketPanel, setMarketPanel] = useState(null); // null | 'shop' | 'cart' | 'bag'
  const [shopCategory, setShopCategory] = useState('pots'); // 'pots' | 'backdrops' | 'decor' | 'boost'
  const [cart, setCart] = useState({ pots: [], backdrops: [], items: {} });

  // Khóa scroll nền trang khi mở Popup Siêu Thị / Giỏ Hàng / Kho
  useEffect(() => {
    if (!marketPanel) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') setMarketPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [marketPanel]);

  const [isFireworkBursting, setIsFireworkBursting] = useState(false);
  const gardenFwCanvasRef = useRef(null);
  const gardenFwTriggerRef = useRef(null);
  const prevLevelRef = useRef(null);

  const [earnTab, setEarnTab] = useState('memory');

  // Nâng cấp Game Đập Sâu Kiểu Đập Chuột Chũi Arcade 25s
  const [whackState, setWhackState] = useState({
    active: false,
    score: 0,
    combo: 0,
    maxCombo: 0,
    hits: 0,
    timeLeft: WHACK_SECONDS,
    cells: Array(9).fill(null),
    hitFeedback: Array(9).fill(null),
    malletHole: null,
    resultMsg: '',
  });
  const whackLastSpawnRef = useRef(0);
  const [codeDraft, setCodeDraft] = useState([null, null, null, null]);
  const [codeNotes, setCodeNotes] = useState({}); // { [symId]: 'out' | 'sure' }

  const todayStr = new Date(nowTick).toISOString().slice(0, 10);
  const boyName = coupleData.boy.nickname || coupleData.boy.name || 'Bug';
  const girlName = coupleData.girl.nickname || coupleData.girl.name || 'Heily';
  const myDisplayName = myRole === 'boy' ? boyName : girlName;
  const partnerRole = myRole === 'boy' ? 'girl' : 'boy';
  const partnerName = myRole === 'boy' ? girlName : boyName;
  const coupleMonogram = `${(boyName.trim()[0] || 'B').toUpperCase()} ♥ ${(girlName.trim()[0] || 'H').toUpperCase()}`;

  useEffect(() => {
    const memRunning = plantData.memoryGame?.status === 'playing';
    const quizRunning = plantData.quizGame?.status === 'playing';
    const hazardActive = Boolean(plantData.pestSince || plantData.dewSince);
    if (!memRunning && !quizRunning && !hazardActive) return;

    const timer = setInterval(() => setNowTick(Date.now()), memRunning || quizRunning ? 500 : 1000);
    return () => clearInterval(timer);
  }, [plantData.memoryGame?.status, plantData.quizGame?.status, plantData.pestSince, plantData.dewSince]);

  // Đồng bộ real-time + Reset mùa mới nếu Firebase đang giữ dữ liệu cũ (seasonVersion < 2)
  useEffect(() => {
    const normalizeGameState = (state, prev) => {
      const mem = state.memoryGame || prev.memoryGame;
      const qz = state.quizGame || prev.quizGame;
      const cg = state.codeGame || prev.codeGame;
      const lx = state.lixiGame || prev.lixiGame;
      const normalizedExp = typeof state.exp === 'number' ? state.exp : prev.exp;
      return {
        ...prev,
        ...state,
        seasonVersion: GARDEN_SEASON_VERSION,
        exp: normalizedExp,
        level: getStageInfo(normalizedExp).level,
        coins: typeof state.coins === 'number' ? state.coins : prev.coins,
        stats: computeDecayedStats(state.stats, state.lastCareAt),
        unlockedPots: Array.isArray(state.unlockedPots) ? state.unlockedPots : ['clay'],
        unlockedBackdrops: Array.isArray(state.unlockedBackdrops) ? state.unlockedBackdrops : ['spring_day'],
        backdropStyle: state.backdropStyle || 'spring_day',
        inventory: { ...defaultPlant.inventory, ...(state.inventory || {}) },
        placedDecor: { ...defaultPlant.placedDecor, ...(state.placedDecor || {}) },
        pestSince: typeof state.pestSince === 'number' ? state.pestSince : null,
        dewSince: typeof state.dewSince === 'number' ? state.dewSince : null,
        shieldUntil: typeof state.shieldUntil === 'number' ? state.shieldUntil : 0,
        whackBest: { boy: state.whackBest?.boy || 0, girl: state.whackBest?.girl || 0 },
        lixiGame: {
          ...defaultPlant.lixiGame,
          ...lx,
          envelopes: Array.isArray(lx?.envelopes) ? lx.envelopes : [],
        },
        memoryGame: {
          ...defaultPlant.memoryGame,
          ...mem,
          cards: Array.isArray(mem?.cards) ? mem.cards : [],
          flipped: Array.isArray(mem?.flipped) ? mem.flipped : [],
        },
        quizGame: {
          ...defaultPlant.quizGame,
          ...qz,
          questionIds: Array.isArray(qz?.questionIds) ? qz.questionIds : [],
          answeredOption: typeof qz?.answeredOption === 'number' ? qz.answeredOption : null,
          isCorrect: typeof qz?.isCorrect === 'boolean' ? qz.isCorrect : null,
        },
        codeGame: {
          ...defaultPlant.codeGame,
          ...cg,
          mode: cg?.mode === 'iq' ? 'iq' : 'normal',
          secret: Array.isArray(cg?.secret) ? cg.secret : [],
          attempts: Array.isArray(cg?.attempts) ? cg.attempts : [],
          hintSlot: typeof cg?.hintSlot === 'number' ? cg.hintSlot : null,
          hintSymbol: cg?.hintSymbol || '',
        },
      };
    };

    const applyRemote = (state) => {
      if (!state || typeof state !== 'object') return;
      // Nếu dữ liệu cũ trước khi cân bằng lại Xu (chưa có seasonVersion >= 2): reset về 0 Xu, Cấp 1 cho chơi mới
      if ((state.seasonVersion || 1) < GARDEN_SEASON_VERSION) {
        const freshSeason = {
          ...defaultPlant,
          seasonVersion: GARDEN_SEASON_VERSION,
          lastCareAt: new Date().toISOString(),
          lastLog: '🌱 Mùa mới đã mở! Cùng nhau bắt đầu trồng lại từ 0 Xu & Cấp 1 nhé!',
        };
        plantDataRef.current = freshSeason;
        setPlantData(freshSeason);
        syncPushGameState('love_plant', freshSeason);
        return;
      }
      setPlantData((prev) => normalizeGameState(state, prev));
    };

    syncPullGameState('love_plant').then(applyRemote);
    const unsubscribe = subscribeToGame('love_plant', applyRemote);

    const handleRefresh = () => {
      if (Date.now() - lastLocalWriteRef.current < 1500) return;
      syncPullGameState('love_plant').then(applyRemote);
    };
    window.addEventListener('focus', handleRefresh);
    window.addEventListener('visibilitychange', handleRefresh);
    const backupPoll = setInterval(handleRefresh, 3500);

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
      window.removeEventListener('focus', handleRefresh);
      window.removeEventListener('visibilitychange', handleRefresh);
      clearInterval(backupPoll);
    };
  }, []);

  // Tự động xuất hiện sâu / sương muối định kỳ (nếu chưa bật Bùa Bảo Vệ) & Trừ EXP nếu để quá lâu
  useEffect(() => {
    const timer = setInterval(() => {
      const latest = plantDataRef.current;
      const now = Date.now();
      if ((latest.shieldUntil || 0) > now) return;
      if (latest.pestSince && latest.dewSince) return;

      const roll = Math.random();
      if (!latest.pestSince && roll < 0.28) {
        saveAndSync({ ...latest, pestSince: now });
      } else if (!latest.dewSince && roll >= 0.28 && roll < 0.56) {
        saveAndSync({ ...latest, dewSince: now });
      }
    }, 45000);
    return () => clearInterval(timer);
  }, [saveAndSync]);

  const pestSecondsLeft =
    plantData.pestSince && (plantData.shieldUntil || 0) <= nowTick
      ? Math.max(0, Math.ceil((plantData.pestSince + PEST_GRACE_MS - nowTick) / 1000))
      : null;
  const dewSecondsLeft =
    plantData.dewSince && (plantData.shieldUntil || 0) <= nowTick
      ? Math.max(0, Math.ceil((plantData.dewSince + DEW_GRACE_MS - nowTick) / 1000))
      : null;
  const hasPest = Boolean(plantData.pestSince && (plantData.shieldUntil || 0) <= nowTick);
  const hasDew = Boolean(plantData.dewSince && (plantData.shieldUntil || 0) <= nowTick);
  const isShieldActive = (plantData.shieldUntil || 0) > nowTick;

  useEffect(() => {
    if (penaltyLockRef.current) return;
    const latest = plantDataRef.current;
    if ((latest.shieldUntil || 0) > nowTick) return;

    const pestExpired = Boolean(latest.pestSince && nowTick - latest.pestSince >= PEST_GRACE_MS);
    const dewExpired = Boolean(latest.dewSince && nowTick - latest.dewSince >= DEW_GRACE_MS);
    if (!pestExpired && !dewExpired) return;

    penaltyLockRef.current = true;
    let loss = 0;
    const reasons = [];
    if (pestExpired) {
      loss += PEST_PENALTY_EXP;
      reasons.push(`sâu ăn lá (-${PEST_PENALTY_EXP} EXP)`);
    }
    if (dewExpired) {
      loss += DEW_PENALTY_EXP;
      reasons.push(`sương muối quá lâu (-${DEW_PENALTY_EXP} EXP)`);
    }

    const nextExp = Math.max(0, (latest.exp || 0) - loss);
    setFloatingPop(`⚠️ Để ${reasons.join(' & ')}!`);
    setTimeout(() => setFloatingPop(''), 2600);

    saveAndSync({
      ...latest,
      exp: nextExp,
      level: getStageInfo(nextExp, nowTick).level,
      pestSince: pestExpired ? null : latest.pestSince,
      dewSince: dewExpired ? null : latest.dewSince,
      lastLog: `⚠️ Cây đào bị tụt -${loss} EXP vì để ${reasons.join(' và ')}!`,
    }).finally(() => {
      penaltyLockRef.current = false;
    });
  }, [nowTick, plantData.pestSince, plantData.dewSince, plantData.shieldUntil, saveAndSync]);

  const decorExpBonusPct = useMemo(
    () => computeDecorExpBonusPct(plantData.placedDecor),
    [plantData.placedDecor]
  );

  const stageInfo = getStageInfo(plantData.exp || 0, nowTick);
  const currentStats = computeDecayedStats(plantData.stats, plantData.lastCareAt, nowTick);
  const currentBackdrop =
    BACKDROP_STYLES.find((b) => b.id === (plantData.backdropStyle || 'spring_day')) ||
    BACKDROP_STYLES[0];

  const smartAdvice = useMemo(() => {
    if (currentStats.water < 45) {
      return {
        tone: 'urgent',
        text: `Độ ẩm đang thấp (${currentStats.water}%). Tưới nước lúc này được thưởng thêm +30% EXP!`,
        recommended: 'water',
      };
    }
    if (currentStats.sun < 45) {
      return {
        tone: 'urgent',
        text: `Cây đào đang thiếu nắng ấm (${currentStats.sun}%). Hãy cho cây Tắm Nắng ngay!`,
        recommended: 'sun',
      };
    }
    if (currentStats.nutrient < 45) {
      return {
        tone: 'urgent',
        text: `Đất thiếu dinh dưỡng (${currentStats.nutrient}%). Bón phân ngay để nuôi nụ đào!`,
        recommended: 'nutrient',
      };
    }
    if (currentStats.water >= 88) {
      return {
        tone: 'warn',
        text: `Độ ẩm đang rất cao (${currentStats.water}%), không nên tưới thêm kẻo úng rễ! Hãy Tắm Nắng hoặc Bón Phân.`,
        recommended: currentStats.sun <= currentStats.nutrient ? 'sun' : 'nutrient',
      };
    }
    if (currentStats.water >= 65 && currentStats.sun >= 65 && currentStats.nutrient >= 65) {
      return {
        tone: 'optimal',
        text: 'Vườn đào đang cân bằng hoàn hảo (x1.5 EXP thưởng cho mọi thao tác)! ✨',
        recommended: null,
      };
    }
    const lowest = [
      { key: 'water', val: currentStats.water, label: 'Tưới Nước' },
      { key: 'sun', val: currentStats.sun, label: 'Tắm Nắng' },
      { key: 'nutrient', val: currentStats.nutrient, label: 'Bón Phân' },
    ].sort((a, b) => a.val - b.val)[0];

    return {
      tone: 'normal',
      text: `Gợi ý thông minh: Nên ${lowest.label} (${lowest.val}%) để cây phát triển đều nhất.`,
      recommended: lowest.key,
    };
  }, [currentStats.water, currentStats.sun, currentStats.nutrient]);

  const isHealthyBoost =
    currentStats.water >= 65 && currentStats.sun >= 65 && currentStats.nutrient >= 65;

  const myDaily = plantData.dailyActions?.[todayStr]?.[myRole] || {
    water: 0,
    sun: 0,
    nutrient: 0,
    music: 0,
  };
  const partnerDaily = plantData.dailyActions?.[todayStr]?.[partnerRole] || {};
  const myTotalActionsToday =
    (myDaily.water || 0) + (myDaily.sun || 0) + (myDaily.nutrient || 0) + (myDaily.music || 0);
  const partnerTotalActionsToday =
    (partnerDaily.water || 0) +
    (partnerDaily.sun || 0) +
    (partnerDaily.nutrient || 0) +
    (partnerDaily.music || 0);
  const isCoopSynergy = myTotalActionsToday > 0 && partnerTotalActionsToday > 0;

  const myBonusLimits = plantData.bonusLimits?.[todayStr]?.[myRole] || {};
  const effectiveLimits = {
    water: BASE_CARE_LIMITS.water + (myBonusLimits.water || 0),
    sun: BASE_CARE_LIMITS.sun + (myBonusLimits.sun || 0),
    nutrient: BASE_CARE_LIMITS.nutrient + (myBonusLimits.nutrient || 0),
    music: BASE_CARE_LIMITS.music + (myBonusLimits.music || 0),
  };

  // Pháo hoa
  const triggerGardenFireworks = useCallback((burstCount = 4) => {
    setIsFireworkBursting(true);
    playGardenFireworkSound();
    confetti({
      particleCount: 55,
      spread: 85,
      origin: { y: 0.55 },
      colors: ['#dc2626', '#facc15', '#fb7185', '#fde047'],
    });
    if (gardenFwTriggerRef.current) {
      gardenFwTriggerRef.current(burstCount);
    }
    setTimeout(() => setIsFireworkBursting(false), 3800);
  }, []);

  useEffect(() => {
    const canvas = gardenFwCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;
    const sparks = [];
    const palette = ['#fde047', '#f43f5e', '#fb7185', '#f97316', '#38bdf8', '#a855f7'];

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const spawnBurst = (cx, cy) => {
      const color = palette[Math.floor(Math.random() * palette.length)];
      const count = 36;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = 1.5 + Math.random() * 3.8;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.018 + Math.random() * 0.012,
          color,
          size: 2 + Math.random() * 1.8,
        });
      }
    };

    gardenFwTriggerRef.current = (count = 4) => {
      for (let b = 0; b < count; b++) {
        setTimeout(() => {
          spawnBurst(
            canvas.width * (0.18 + Math.random() * 0.64),
            canvas.height * (0.15 + Math.random() * 0.4)
          );
        }, b * 280);
      }
    };

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (stageInfo.level >= 8 && Math.random() < 0.015) {
        spawnBurst(
          canvas.width * (0.2 + Math.random() * 0.6),
          canvas.height * (0.12 + Math.random() * 0.35)
        );
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.05;
        s.vx *= 0.97;
        s.vy *= 0.97;
        s.alpha -= s.decay;
        if (s.alpha <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      gardenFwTriggerRef.current = null;
    };
  }, [stageInfo.level]);

  useEffect(() => {
    if (prevLevelRef.current !== null && stageInfo.level > prevLevelRef.current) {
      triggerGardenFireworks(stageInfo.level >= 8 ? 6 : 3);
    }
    prevLevelRef.current = stageInfo.level;
  }, [stageInfo.level, triggerGardenFireworks]);

  const triggerPop = (msg) => {
    setFloatingPop(msg);
    setTimeout(() => setFloatingPop(''), 2000);
  };

  const buildGrantedBonusLimits = (currentPlant, addMap) => {
    const dayBonus = currentPlant.bonusLimits?.[todayStr] || {};
    const nextDayBonus = { ...dayBonus };
    ['boy', 'girl'].forEach((role) => {
      const prevRoleBonus = nextDayBonus[role] || {};
      const updatedRoleBonus = { ...prevRoleBonus };
      Object.entries(addMap).forEach(([k, v]) => {
        updatedRoleBonus[k] = (updatedRoleBonus[k] || 0) + v;
      });
      nextDayBonus[role] = updatedRoleBonus;
    });
    return {
      ...(currentPlant.bonusLimits || {}),
      [todayStr]: nextDayBonus,
    };
  };

  // ================= CHĂM CÂY THÔNG MINH (XU KIẾM CHẬM & GIÁ TRỊ) =================
  const handleCareAction = async (type) => {
    const count = myDaily[type] || 0;
    if (count >= effectiveLimits[type]) return;

    setActiveEffect(type);
    playNotificationChime();

    let smartBonus = 1;
    let smartNote = '';
    if (type === 'water') {
      if (currentStats.water >= 88) {
        smartBonus = 0.35;
        smartNote = ' (Đất quá ẩm nên ít EXP)';
      } else if (currentStats.water < 45) {
        smartBonus = 1.3;
        smartNote = ' (Tưới đúng lúc +30%!)';
      }
    } else if (type === 'sun' && currentStats.sun < 45) {
      smartBonus = 1.3;
      smartNote = ' (Đón nắng kịp lúc +30%!)';
    } else if (type === 'nutrient' && currentStats.nutrient < 45) {
      smartBonus = 1.3;
      smartNote = ' (Bón đúng lúc +30%!)';
    }

    const baseRewards = {
      water: { exp: 6, coins: 4, dWater: 32, dSun: -2, dNutrient: 0, log: 'tưới nước thông minh 💧' },
      sun: { exp: 6, coins: 4, dWater: -5, dSun: 34, dNutrient: 0, log: 'cho đào tắm nắng ☀️' },
      nutrient: { exp: 8, coins: 5, dWater: -2, dSun: 0, dNutrient: 38, log: 'bón phân nuôi nụ ✨' },
      music: { exp: 7, coins: 5, dWater: 12, dSun: 12, dNutrient: 12, log: 'bật nhạc cho đào nghe 🎵' },
    };

    const r = baseRewards[type];
    const healthMult = isHealthyBoost ? 1.5 : 1;
    const coopMult = isCoopSynergy ? 1.25 : 1;
    const rawCareExp = Math.max(4, Math.round(r.exp * smartBonus * healthMult * coopMult));
    const gainedExp = applyDecorExpBonus(rawCareExp, plantData.placedDecor);
    const gainedCoins = smartBonus < 0.5 ? 1 : r.coins;

    const nextStats = {
      water: clampStat(currentStats.water + r.dWater),
      sun: clampStat(currentStats.sun + r.dSun),
      nutrient: clampStat(currentStats.nutrient + r.dNutrient),
    };

    const updatedDaily = {
      ...(plantData.dailyActions || {}),
      [todayStr]: {
        ...(plantData.dailyActions?.[todayStr] || {}),
        [myRole]: {
          ...myDaily,
          [type]: count + 1,
        },
      },
    };

    const nextExp = (plantData.exp || 0) + gainedExp;
    const updated = {
      ...plantData,
      exp: nextExp,
      level: getStageInfo(nextExp).level,
      coins: (plantData.coins || 0) + gainedCoins,
      stats: nextStats,
      lastCareAt: new Date().toISOString(),
      dailyActions: updatedDaily,
      lastLog: `${myRole === 'boy' ? '👑' : '🎀'} ${myDisplayName} vừa ${r.log}${smartNote}`,
    };

    triggerPop(`+${gainedExp} EXP • +${gainedCoins} Xu${smartNote}`);
    await saveAndSync(updated);
    setTimeout(() => setActiveEffect(null), 1000);
  };

  // Chạm cây chỉ rung rinh gửi tim (không spam farm Xu)
  const handleTreeTap = () => {
    setActiveEffect('tap');
    setTimeout(() => setActiveEffect(null), 350);
    triggerPop('🌸 Cây đào rung rinh đón xuân!');
  };

  const handleCollectBonus = async (kind) => {
    playNotificationChime();
    const latest = plantDataRef.current;
    if (kind === 'pest') {
      const updated = {
        ...latest,
        pestSince: null,
        lastLog: `${myDisplayName} đã bắt sâu kịp lúc để bảo vệ cây đào! 🐛`,
      };
      triggerPop('🛡️ Đã bắt sâu bảo vệ cây! (Tránh bị tụt EXP)');
      await saveAndSync(updated);
    } else if (kind === 'dew') {
      const updated = {
        ...latest,
        dewSince: null,
        lastLog: `${myDisplayName} đã lau sương muối bảo vệ nụ đào! ❄️`,
      };
      triggerPop('🛡️ Đã lau sương muối! (Tránh bị tụt EXP)');
      await saveAndSync(updated);
    }
  };

  // ================= SHOPPING GIỎ HÀNG & KHO ĐỒ =================
  const cartTotal = useMemo(() => {
    let sum = 0;
    for (const potId of cart.pots) {
      const p = POT_STYLES.find((x) => x.id === potId);
      if (p) sum += p.price;
    }
    for (const bdId of cart.backdrops) {
      const b = BACKDROP_STYLES.find((x) => x.id === bdId);
      if (b) sum += b.price;
    }
    for (const [itemId, qty] of Object.entries(cart.items)) {
      if (!qty) continue;
      const d = DECOR_ITEMS.find((x) => x.id === itemId) || CONSUMABLE_ITEMS.find((x) => x.id === itemId);
      if (d) sum += d.price * qty;
    }
    return sum;
  }, [cart]);

  const cartItemCount =
    cart.pots.length +
    cart.backdrops.length +
    Object.values(cart.items).reduce((acc, q) => acc + (q || 0), 0);

  const toggleCartPot = (potId) => {
    if ((plantData.unlockedPots || ['clay']).includes(potId)) return;
    setCart((prev) => ({
      ...prev,
      pots: prev.pots.includes(potId) ? prev.pots.filter((id) => id !== potId) : [...prev.pots, potId],
    }));
  };

  const toggleCartBackdrop = (bdId) => {
    if ((plantData.unlockedBackdrops || ['spring_day']).includes(bdId)) return;
    setCart((prev) => ({
      ...prev,
      backdrops: prev.backdrops.includes(bdId)
        ? prev.backdrops.filter((id) => id !== bdId)
        : [...prev.backdrops, bdId],
    }));
  };

  const adjustCartItem = (itemId, delta) => {
    setCart((prev) => {
      const currentQty = prev.items[itemId] || 0;
      const nextQty = Math.max(0, currentQty + delta);
      const nextItems = { ...prev.items };
      if (nextQty === 0) delete nextItems[itemId];
      else nextItems[itemId] = nextQty;
      return { ...prev, items: nextItems };
    });
  };

  const handleCheckoutCart = async () => {
    if (cartItemCount === 0) return;
    if ((plantData.coins || 0) < cartTotal) {
      alert(`Giỏ hàng cần ${cartTotal} Xu nhưng bạn mới có ${plantData.coins || 0} Xu. Hãy chơi game kiếm thêm hoặc bỏ bớt món nhé!`);
      return;
    }

    const nextUnlockedPots = Array.from(new Set([...(plantData.unlockedPots || ['clay']), ...cart.pots]));
    const nextUnlockedBackdrops = Array.from(
      new Set([...(plantData.unlockedBackdrops || ['spring_day']), ...cart.backdrops])
    );
    const nextInventory = { ...(plantData.inventory || {}) };
    let nextBonusLimits = plantData.bonusLimits;
    let nextExp = plantData.exp || 0;
    let nextStats = { ...currentStats };
    let nextPestSince = plantData.pestSince || null;
    let nextDewSince = plantData.dewSince || null;
    let nextShieldUntil = plantData.shieldUntil || 0;

    Object.entries(cart.items).forEach(([id, qty]) => {
      if (!qty) return;
      if (id === 'boost_water') {
        nextBonusLimits = buildGrantedBonusLimits(
          { ...plantData, bonusLimits: nextBonusLimits },
          { water: qty }
        );
      } else if (id === 'boost_sun') {
        nextBonusLimits = buildGrantedBonusLimits(
          { ...plantData, bonusLimits: nextBonusLimits },
          { sun: qty }
        );
        nextStats = { ...nextStats, sun: clampStat(nextStats.sun + 25 * qty) };
      } else if (id === 'boost_music') {
        nextBonusLimits = buildGrantedBonusLimits(
          { ...plantData, bonusLimits: nextBonusLimits },
          { music: qty }
        );
        nextStats = {
          water: clampStat(nextStats.water + 15 * qty),
          sun: clampStat(nextStats.sun + 15 * qty),
          nutrient: clampStat(nextStats.nutrient + 15 * qty),
        };
      } else if (id === 'boost_care_all') {
        nextBonusLimits = buildGrantedBonusLimits(
          { ...plantData, bonusLimits: nextBonusLimits },
          { water: qty, sun: qty, nutrient: qty }
        );
      } else if (id === 'boost_exp') {
        nextExp += applyDecorExpBonus(60 * qty, plantData.placedDecor);
        nextStats = {
          ...nextStats,
          nutrient: clampStat(nextStats.nutrient + 35 * qty),
        };
      } else if (id === 'pest_shield') {
        nextPestSince = null;
        nextDewSince = null;
        nextShieldUntil = Math.max(nextShieldUntil, Date.now()) + 24 * 60 * 60 * 1000 * qty;
      } else {
        nextInventory[id] = (nextInventory[id] || 0) + qty;
      }
    });

    const remainingCoins = (plantData.coins || 0) - cartTotal;
    playNotificationChime();
    confetti({
      particleCount: 40,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#f59e0b', '#dc2626', '#fb7185'],
    });

    await saveAndSync({
      ...plantData,
      exp: nextExp,
      level: getStageInfo(nextExp).level,
      coins: remainingCoins,
      stats: nextStats,
      unlockedPots: nextUnlockedPots,
      unlockedBackdrops: nextUnlockedBackdrops,
      inventory: nextInventory,
      bonusLimits: nextBonusLimits,
      pestSince: nextPestSince,
      dewSince: nextDewSince,
      shieldUntil: nextShieldUntil,
      lastLog: `🛍️ ${myDisplayName} vừa shopping hết ${cartTotal} Xu (còn ${remainingCoins} Xu)!`,
    });

    setCart({ pots: [], backdrops: [], items: {} });
    setMarketPanel('bag');
    triggerPop(`🛍️ Đã mua xong! Còn ${remainingCoins} Xu — Vào Kho để chọn treo lên cây!`);
  };

  const handleSelectOwnedPot = async (potId) => {
    if (!(plantData.unlockedPots || ['clay']).includes(potId)) return;
    await saveAndSync({ ...plantData, potStyle: potId });
  };

  const handleSelectOwnedBackdrop = async (bdId) => {
    if (!(plantData.unlockedBackdrops || ['spring_day']).includes(bdId)) return;
    await saveAndSync({ ...plantData, backdropStyle: bdId });
  };

  const handleAdjustPlacedDecor = async (item, delta) => {
    const owned = plantData.inventory?.[item.id] || 0;
    const currentPlaced = plantData.placedDecor?.[item.id] || 0;
    const maxAllowed = Math.min(owned, item.maxPlace);
    const nextPlaced = Math.max(0, Math.min(maxAllowed, currentPlaced + delta));
    if (nextPlaced === currentPlaced) return;

    await saveAndSync({
      ...plantData,
      placedDecor: {
        ...(plantData.placedDecor || {}),
        [item.id]: nextPlaced,
      },
    });
  };

  // ================= 1. LẬT THẺ 5 MÀN (CÂN BẰNG XU: TỐI ĐA 2 LẦN THƯỞNG/NGÀY) =================
  const memGame = plantData.memoryGame || defaultPlant.memoryGame;
  const memRewardsToday = plantData.dailyMemoryRewards?.[todayStr] || 0;
  const memSecondsLeft =
    memGame.status === 'playing' && memGame.endsAt
      ? Math.max(0, Math.ceil((memGame.endsAt - nowTick) / 1000))
      : 0;

  useEffect(() => {
    if (memGame.status === 'playing' && memGame.endsAt && nowTick >= memGame.endsAt) {
      saveAndSync({
        ...plantDataRef.current,
        memoryGame: { ...memGame, status: 'timeout' },
      });
    }
  }, [memGame, nowTick, saveAndSync]);

  const startMemoryStage = async (stageNum = 1) => {
    const { cfg, cards } = createMemoryStageDeck(stageNum);
    const nextMem = {
      status: 'playing',
      stage: stageNum,
      cards,
      flipped: [],
      moves: stageNum === 1 ? 0 : memGame.moves || 0,
      endsAt: Date.now() + cfg.seconds * 1000,
      lastActor: myDisplayName,
      rewardGranted: false,
    };
    await saveAndSync({ ...plantDataRef.current, memoryGame: nextMem });
  };

  const handleFlipMemoryCard = async (idx) => {
    const latest = plantDataRef.current;
    const mg = latest.memoryGame || {};
    if (mg.status !== 'playing' || memSecondsLeft <= 0) return;
    const flipped = Array.isArray(mg.flipped) ? mg.flipped : [];
    if (flipped.length >= 2 || flipped.includes(idx) || mg.cards[idx]?.matched) return;

    const nextFlipped = [...flipped, idx];
    const nextMoves = nextFlipped.length === 2 ? (mg.moves || 0) + 1 : mg.moves || 0;

    if (nextFlipped.length === 1) {
      await saveAndSync({
        ...latest,
        memoryGame: { ...mg, flipped: nextFlipped, lastActor: myDisplayName },
      });
      return;
    }

    const [i1, i2] = nextFlipped;
    const isMatch = mg.cards[i1]?.symbol === mg.cards[i2]?.symbol;

    if (isMatch) {
      const updatedCards = mg.cards.map((c, i) =>
        i === i1 || i === i2 ? { ...c, matched: true } : c
      );
      const allMatched = updatedCards.every((c) => c.matched);

      if (!allMatched) {
        await saveAndSync({
          ...latest,
          memoryGame: {
            ...mg,
            cards: updatedCards,
            flipped: [],
            moves: nextMoves,
            lastActor: myDisplayName,
          },
        });
        return;
      }

      const canRewardToday = (latest.dailyMemoryRewards?.[todayStr] || 0) < 2;
      if (mg.stage < 5) {
        playNotificationChime();
        await saveAndSync({
          ...latest,
          coins: (latest.coins || 0) + (canRewardToday ? 5 : 0),
          memoryGame: {
            ...mg,
            status: 'stage_clear',
            cards: updatedCards,
            flipped: [],
            moves: nextMoves,
            lastActor: myDisplayName,
          },
          lastLog: `${myDisplayName} qua Màn ${mg.stage} Lật Thẻ${canRewardToday ? ' (+5 Xu)' : ''} 🧠`,
        });
      } else {
        const memBaseExp = canRewardToday ? 25 : 5;
        const memEarnedExp = applyDecorExpBonus(memBaseExp, latest.placedDecor);
        const nextExp = (latest.exp || 0) + memEarnedExp;
        const nextCoins = (latest.coins || 0) + (canRewardToday ? 35 : 0);
        const nextBonus = canRewardToday
          ? buildGrantedBonusLimits(latest, { water: 1, sun: 1, nutrient: 1, music: 1 })
          : latest.bonusLimits;
        const nextMemRewards = canRewardToday
          ? { ...(latest.dailyMemoryRewards || {}), [todayStr]: (latest.dailyMemoryRewards?.[todayStr] || 0) + 1 }
          : latest.dailyMemoryRewards;

        triggerGardenFireworks(5);
        await saveAndSync({
          ...latest,
          exp: nextExp,
          level: getStageInfo(nextExp).level,
          coins: nextCoins,
          bonusLimits: nextBonus,
          dailyMemoryRewards: nextMemRewards,
          memoryGame: {
            ...mg,
            status: 'won',
            cards: updatedCards,
            flipped: [],
            moves: nextMoves,
            lastActor: myDisplayName,
            rewardGranted: canRewardToday,
          },
          lastLog: canRewardToday
            ? `🏆 Vượt 5 màn Lật Thẻ! Nhận +35 Xu & +1 lượt Tưới/Nắng/Phân/Nhạc!`
            : `🏆 Thắng 5 màn Lật Thẻ (đã nhận đủ 2 ván thưởng Xu hôm nay)!`,
        });
      }
    } else {
      await saveAndSync({
        ...latest,
        memoryGame: {
          ...mg,
          flipped: nextFlipped,
          moves: nextMoves,
          lastActor: myDisplayName,
        },
      });

      setTimeout(() => {
        const cur = plantDataRef.current;
        const lm = cur.memoryGame;
        if (lm && lm.status === 'playing' && Array.isArray(lm.flipped) && lm.flipped.length === 2) {
          saveAndSync({
            ...cur,
            memoryGame: { ...lm, flipped: [] },
          });
        }
      }, 650);
    }
  };

  const handleExitMemory = async () => {
    await saveAndSync({
      ...plantDataRef.current,
      memoryGame: { ...defaultPlant.memoryGame },
    });
  };
  // ================= 2. GIẢI ĐỐ 30 CÂU / 45 PHÚT TỔNG (1 XU/CÂU ĐÚNG, TỐI ĐA 2 VÁN THƯỞNG/NGÀY) =================
  const quizGame = plantData.quizGame || defaultPlant.quizGame;
  const quizRewardsToday = plantData.dailyQuizRewards?.[todayStr] || 0;
  const isQuizAnswered = typeof quizGame.answeredOption === 'number';
  const quizTotalSecondsLeft =
    quizGame.status === 'playing' && quizGame.roundEndsAt
      ? Math.max(0, Math.ceil((quizGame.roundEndsAt - nowTick) / 1000))
      : 0;

  const currentQuizId = quizGame.questionIds?.[quizGame.currentIdx || 0];
  const currentQuiz = QUIZ_BANK.find((q) => q.id === currentQuizId) || null;

  const finishQuizRound = useCallback(
    async (basePlant, reasonNote = '') => {
      const qg = basePlant.quizGame;
      if (!qg || qg.status !== 'playing') return;
      const finalScore = qg.score || 0;
      const canRewardToday = (basePlant.dailyQuizRewards?.[todayStr] || 0) < 2;
      const bonusCoins = canRewardToday && finalScore >= 22 ? 10 : 0;
      const earnedCoins = canRewardToday ? finalScore + bonusCoins : 0;
      const baseQuizExp = canRewardToday ? Math.max(4, Math.round(finalScore * 0.8)) : 4;
      const earnedExp = applyDecorExpBonus(baseQuizExp, basePlant.placedDecor);

      const addLimits = {};
      if (canRewardToday && finalScore >= 18) {
        addLimits.water = 1;
        addLimits.nutrient = 1;
      }
      if (canRewardToday && finalScore >= 25) {
        addLimits.sun = 1;
        addLimits.music = 1;
      }
      const nextBonus =
        Object.keys(addLimits).length > 0
          ? buildGrantedBonusLimits(basePlant, addLimits)
          : basePlant.bonusLimits;

      const nextQuizRewards = canRewardToday
        ? { ...(basePlant.dailyQuizRewards || {}), [todayStr]: (basePlant.dailyQuizRewards?.[todayStr] || 0) + 1 }
        : basePlant.dailyQuizRewards;

      const nextExp = (basePlant.exp || 0) + earnedExp;
      if (finalScore >= 18) triggerGardenFireworks(4);

      await saveAndSync({
        ...basePlant,
        exp: nextExp,
        level: getStageInfo(nextExp).level,
        coins: (basePlant.coins || 0) + earnedCoins,
        bonusLimits: nextBonus,
        dailyQuizRewards: nextQuizRewards,
        quizGame: {
          ...qg,
          status: 'finished',
          answeredOption: null,
          isCorrect: null,
          rewardGranted: canRewardToday,
        },
        lastLog: `🎓 Đề 30 câu${reasonNote}: ${finalScore}/30 đúng${canRewardToday ? ` (+${earnedCoins} Xu)` : ' (Chơi thêm vui)'}!`,
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayStr, saveAndSync, triggerGardenFireworks]
  );

  const advanceQuizStep = useCallback(
    async (basePlant, expectedIdx) => {
      const qg = basePlant.quizGame;
      if (!qg || qg.status !== 'playing') return;
      if (typeof expectedIdx === 'number' && (qg.currentIdx || 0) !== expectedIdx) return;
      const nextIdx = (qg.currentIdx || 0) + 1;

      if (nextIdx >= (qg.questionIds?.length || QUIZ_TOTAL_QUESTIONS)) {
        await finishQuizRound(basePlant);
        return;
      }

      await saveAndSync({
        ...basePlant,
        quizGame: {
          ...qg,
          currentIdx: nextIdx,
          answeredOption: null,
          answeredBy: '',
          isCorrect: null,
        },
      });
    },
    [finishQuizRound, saveAndSync]
  );

  useEffect(() => {
    if (quizGame.status === 'playing' && quizGame.roundEndsAt && nowTick >= quizGame.roundEndsAt) {
      finishQuizRound(plantDataRef.current, ' (hết 45 phút)');
    }
  }, [quizGame.status, quizGame.roundEndsAt, nowTick, finishQuizRound]);

  const handleStartQuizRound = async () => {
    const deck = generateQuizDeck(QUIZ_TOTAL_QUESTIONS);
    const nextQuiz = {
      status: 'playing',
      questionIds: deck.map((q) => q.id),
      currentIdx: 0,
      score: 0,
      wrongCount: 0,
      answeredOption: null,
      answeredBy: '',
      isCorrect: null,
      roundEndsAt: Date.now() + QUIZ_TOTAL_SECONDS * 1000,
      rewardGranted: false,
    };
    await saveAndSync({ ...plantDataRef.current, quizGame: nextQuiz });
  };

  const handleExitQuizRound = async () => {
    await saveAndSync({
      ...plantDataRef.current,
      quizGame: { ...defaultPlant.quizGame },
    });
  };

  const handleAnswerQuizOption = async (optIdx) => {
    const latestQuiz = plantDataRef.current.quizGame || {};
    if (latestQuiz.status !== 'playing' || typeof latestQuiz.answeredOption === 'number' || !currentQuiz) {
      return;
    }
    const idxAtAnswer = latestQuiz.currentIdx || 0;
    const isOk = optIdx === currentQuiz.ans;
    if (isOk) playNotificationChime();

    const updated = {
      ...plantDataRef.current,
      quizGame: {
        ...latestQuiz,
        score: (latestQuiz.score || 0) + (isOk ? 1 : 0),
        wrongCount: (latestQuiz.wrongCount || 0) + (isOk ? 0 : 1),
        answeredOption: optIdx,
        answeredBy: myDisplayName,
        isCorrect: isOk,
      },
    };
    await saveAndSync(updated);
    setTimeout(() => advanceQuizStep(plantDataRef.current, idxAtAnswer), 1400);
  };

  // ================= 3. RÚT LÌ XÌ (1 VÁN THƯỞNG/NGÀY) =================
  const lixiGame = plantData.lixiGame || defaultPlant.lixiGame;
  const lixiRoundsToday = plantData.dailyLixiRounds?.[todayStr] || 0;

  const handleStartLixiRound = async () => {
    const freshBoard = createShuffledLixiBoard();
    await saveAndSync({
      ...plantDataRef.current,
      lixiGame: {
        status: 'playing',
        envelopes: freshBoard,
        turn: 'boy',
        lastReveal: '',
        roundRewarded: false,
      },
    });
  };

  const handleDrawLixiEnvelope = async (idx) => {
    const latest = plantDataRef.current;
    const lg = latest.lixiGame || {};
    if (lg.status !== 'playing') return;
    const env = lg.envelopes?.[idx];
    if (!env || env.openedBy) return;
    if (lg.turn && lg.turn !== myRole) return;

    const canEarnToday = (latest.dailyLixiRounds?.[todayStr] || 0) < 1;
    const nextTurn = myRole === 'boy' ? 'girl' : 'boy';

    const nextEnvelopes = lg.envelopes.map((e, i) =>
      i === idx ? { ...e, openedBy: myRole } : e
    );
    const allDone = nextEnvelopes.every((e) => Boolean(e.openedBy));

    let nextCoins = latest.coins || 0;
    let nextExp = latest.exp || 0;
    let nextBonus = latest.bonusLimits;
    if (canEarnToday) {
      nextCoins += env.coins || 0;
      nextExp += applyDecorExpBonus(env.exp || 0, latest.placedDecor);
      if (env.addLimit) {
        nextBonus = buildGrantedBonusLimits(latest, env.addLimit);
      }
    }

    const nextRoundsMap = { ...(latest.dailyLixiRounds || {}) };
    if (allDone && canEarnToday) {
      nextRoundsMap[todayStr] = (nextRoundsMap[todayStr] || 0) + 1;
    }

    playNotificationChime();
    confetti({
      particleCount: 35,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#dc2626', '#facc15', '#fb7185'],
    });

    await saveAndSync({
      ...latest,
      exp: nextExp,
      level: getStageInfo(nextExp).level,
      coins: nextCoins,
      bonusLimits: nextBonus,
      dailyLixiRounds: nextRoundsMap,
      lixiGame: {
        status: allDone ? 'finished' : 'playing',
        envelopes: nextEnvelopes,
        turn: nextTurn,
        lastReveal: `${myDisplayName} rút được: ${env.text}${!canEarnToday ? ' (Chơi vui — đã nhận đủ thưởng hôm nay)' : ''}`,
        roundRewarded: allDone,
      },
      lastLog: `🧧 ${myDisplayName} rút bao "${env.symbol}": ${env.text}`,
    });
  };

  // ================= 4. ĐẬP SÂU KIỂU ĐẬP CHUỘT CHŨI ARCADE 25S =================
  const whackRewardsToday = plantData.dailyWhackRewards?.[todayStr]?.[myRole] || 0;

  useEffect(() => {
    if (!whackState.active) return;

    const countdown = setInterval(() => {
      setWhackState((prev) => {
        if (!prev.active) return prev;
        if (prev.timeLeft <= 1) {
          return { ...prev, active: false, timeLeft: 0, cells: Array(9).fill(null), malletHole: null };
        }
        return { ...prev, timeLeft: prev.timeLeft - 1 };
      });
    }, 1000);

    // Nhịp trồi lên / thụt xuống tự nhiên từng hố giống máy Đập Chuột Chũi thật
    const spawner = setInterval(() => {
      const now = Date.now();
      setWhackState((prev) => {
        if (!prev.active) return prev;
        let changed = false;
        const nextCells = prev.cells.map((cell) => {
          if (cell && cell.expiresAt <= now) {
            changed = true;
            return null;
          }
          return cell;
        });

        const isRush = prev.timeLeft <= 8;
        const maxActive = isRush ? 3 : 2;
        const spawnEveryMs = isRush ? 320 : 480;
        const activeCount = nextCells.filter(Boolean).length;

        if (activeCount < maxActive && now - whackLastSpawnRef.current >= spawnEveryMs) {
          const emptyIndices = [];
          nextCells.forEach((c, idx) => {
            if (!c) emptyIndices.push(idx);
          });
          if (emptyIndices.length > 0) {
            const slot = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
            const pick = pickWhackEntity();
            const ttlBase = pick.minMs + Math.random() * (pick.maxMs - pick.minMs);
            const ttl = isRush ? ttlBase * 0.78 : ttlBase;
            nextCells[slot] = {
              ...pick,
              uid: Math.random(),
              spawnedAt: now,
              expiresAt: now + ttl,
            };
            whackLastSpawnRef.current = now;
            changed = true;
          }
        }

        return changed ? { ...prev, cells: nextCells } : prev;
      });
    }, 160);

    return () => {
      clearInterval(countdown);
      clearInterval(spawner);
    };
  }, [whackState.active]);

  const prevWhackActiveRef = useRef(false);
  useEffect(() => {
    if (prevWhackActiveRef.current && !whackState.active && whackState.timeLeft === 0) {
      const finalScore = whackState.score;
      const latest = plantDataRef.current;
      const todayUsed = latest.dailyWhackRewards?.[todayStr]?.[myRole] || 0;
      const prevBest = latest.whackBest?.[myRole] || 0;
      const isNewRecord = finalScore > prevBest;

      let addCoins = 0;
      let addExp = 0;
      let addLimit = null;
      if (todayUsed < 2 && finalScore >= 24) {
        addCoins = finalScore >= 40 ? 22 : 12;
        addExp = applyDecorExpBonus(finalScore >= 40 ? 14 : 8, latest.placedDecor);
        if (finalScore >= 40) addLimit = { water: 1 };
      }

      const nextExp = (latest.exp || 0) + addExp;
      const nextBonus = addLimit ? buildGrantedBonusLimits(latest, addLimit) : latest.bonusLimits;
      const nextDailyWhack =
        addCoins > 0
          ? {
              ...(latest.dailyWhackRewards || {}),
              [todayStr]: {
                ...(latest.dailyWhackRewards?.[todayStr] || {}),
                [myRole]: todayUsed + 1,
              },
            }
          : latest.dailyWhackRewards;

      if (addCoins > 0 || isNewRecord) {
        if (finalScore >= 40) triggerGardenFireworks(3);
        saveAndSync({
          ...latest,
          exp: nextExp,
          level: getStageInfo(nextExp).level,
          coins: (latest.coins || 0) + addCoins,
          bonusLimits: nextBonus,
          dailyWhackRewards: nextDailyWhack,
          whackBest: {
            ...(latest.whackBest || {}),
            [myRole]: Math.max(prevBest, finalScore),
          },
          lastLog: `🔨 ${myDisplayName} đạt ${finalScore}đ (Combo ${whackState.maxCombo}) Đập Sâu${addCoins ? ` (+${addCoins} Xu)` : ''}!`,
        });
      }

      setWhackState((prev) => ({
        ...prev,
        resultMsg:
          addCoins > 0
            ? `🎉 Đạt ${finalScore}đ (Max Combo x${prev.maxCombo})! Nhận +${addCoins} Xu, +${addExp} EXP${addLimit ? ' & +1 Lượt Tưới' : ''}!`
            : todayUsed >= 2
            ? `🎯 Đạt ${finalScore}đ (Combo ${prev.maxCombo})! (Đã nhận đủ 2 lượt thưởng hôm nay — vẫn lưu Kỷ lục!)`
            : `😅 Đạt ${finalScore}đ (Cần ≥ 24đ để nhận thưởng Xu — cố lên nhé!).`,
      }));
    }
    prevWhackActiveRef.current = whackState.active;
  }, [whackState.active, whackState.timeLeft, whackState.score, whackState.maxCombo, myRole, myDisplayName, todayStr, saveAndSync, triggerGardenFireworks]);

  const handleStartWhack = () => {
    whackLastSpawnRef.current = 0;
    setWhackState({
      active: true,
      score: 0,
      combo: 0,
      maxCombo: 0,
      hits: 0,
      timeLeft: WHACK_SECONDS,
      cells: Array(9).fill(null),
      hitFeedback: Array(9).fill(null),
      malletHole: null,
      resultMsg: '',
    });
  };

  const handleHitWhackCell = (idx) => {
    if (!whackState.active) return;
    const item = whackState.cells[idx];
    const swingUid = Math.random();

    if (!item) {
      playWhackHitSound('miss');
      setWhackState((prev) => {
        const nextFeedback = [...prev.hitFeedback];
        nextFeedback[idx] = { text: 'Hụt!', tone: 'miss', uid: swingUid };
        return { ...prev, malletHole: { idx, uid: swingUid }, hitFeedback: nextFeedback };
      });
      setTimeout(() => {
        setWhackState((prev) => {
          const cleared = [...prev.hitFeedback];
          if (cleared[idx]?.uid === swingUid) cleared[idx] = null;
          return {
            ...prev,
            hitFeedback: cleared,
            malletHole: prev.malletHole?.uid === swingUid ? null : prev.malletHole,
          };
        });
      }, 320);
      return;
    }

    const isBomb = item.type === 'bomb';
    const isJackpot = item.type === 'king' || item.type === 'lixi' || item.type === 'clock';
    playWhackHitSound(isBomb ? 'bomb' : isJackpot ? 'jackpot' : 'hit', whackState.combo + 1);

    setWhackState((prev) => {
      const nextCells = [...prev.cells];
      nextCells[idx] = null;

      const nextCombo = isBomb ? 0 : prev.combo + 1;
      const mult = nextCombo >= 10 ? 2 : nextCombo >= 5 ? 1.5 : 1;
      const deltaPts = isBomb ? item.pts : Math.round(item.pts * mult);
      const nextFeedback = [...prev.hitFeedback];
      nextFeedback[idx] = {
        text: isBomb
          ? '💥 -4!'
          : item.bonusTime
          ? `+${deltaPts} & +${item.bonusTime}s!`
          : `+${deltaPts}${mult > 1 ? ` x${mult}` : ''}`,
        tone: isBomb ? 'bomb' : isJackpot || mult > 1 ? 'great' : 'good',
        uid: swingUid,
      };

      return {
        ...prev,
        score: Math.max(0, prev.score + deltaPts),
        combo: nextCombo,
        maxCombo: Math.max(prev.maxCombo, nextCombo),
        hits: isBomb ? prev.hits : prev.hits + 1,
        timeLeft: item.bonusTime ? prev.timeLeft + item.bonusTime : prev.timeLeft,
        cells: nextCells,
        hitFeedback: nextFeedback,
        malletHole: { idx, uid: swingUid },
      };
    });

    setTimeout(() => {
      setWhackState((prev) => {
        const cleared = [...prev.hitFeedback];
        if (cleared[idx]?.uid === swingUid) cleared[idx] = null;
        return {
          ...prev,
          hitFeedback: cleared,
          malletHole: prev.malletHole?.uid === swingUid ? null : prev.malletHole,
        };
      });
    }, 460);
  };

  // ================= 5. MẬT MÃ RƯƠNG KHO BÁU IQ (CO-OP MASTERMIND 2 CHẾ ĐỘ) =================
  const codeGame = plantData.codeGame || defaultPlant.codeGame;
  const codeRewardsToday = plantData.dailyCodeRewards?.[todayStr] || 0;
  const activeCodeMode = CODE_MODES[codeGame.mode === 'iq' ? 'iq' : 'normal'];

  const handleStartCodeGame = async (modeId = 'normal') => {
    const cfg = CODE_MODES[modeId] || CODE_MODES.normal;
    setCodeDraft(Array(cfg.slots).fill(null));
    setCodeNotes({});
    await saveAndSync({
      ...plantDataRef.current,
      codeGame: {
        status: 'playing',
        mode: cfg.id,
        secret: createSecretCode(cfg.slots),
        attempts: [],
        hintSlot: null,
        hintSymbol: '',
        rewardGranted: false,
        lastActor: myDisplayName,
      },
    });
  };

  const handleCycleCodeNote = (symId) => {
    setCodeNotes((prev) => {
      const cur = prev[symId];
      const next = cur === 'out' ? 'sure' : cur === 'sure' ? null : 'out';
      const copy = { ...prev };
      if (!next) delete copy[symId];
      else copy[symId] = next;
      return copy;
    });
  };

  const handlePickCodeSymbol = (symId) => {
    if (codeGame.status !== 'playing') return;
    setCodeDraft((prev) => {
      const normalized = Array.from({ length: activeCodeMode.slots }, (_, i) => prev[i] || null);
      const existingIdx = normalized.indexOf(symId);
      if (existingIdx !== -1) {
        const next = [...normalized];
        next[existingIdx] = null;
        return next;
      }
      const emptyIdx = normalized.indexOf(null);
      if (emptyIdx === -1) return normalized;
      const next = [...normalized];
      next[emptyIdx] = symId;
      return next;
    });
  };

  const handleClearCodeSlot = (slotIdx) => {
    setCodeDraft((prev) => {
      const next = Array.from({ length: activeCodeMode.slots }, (_, i) => prev[i] || null);
      next[slotIdx] = null;
      return next;
    });
  };

  const handleUseCodeHint = async () => {
    const latest = plantDataRef.current;
    const cg = latest.codeGame || {};
    const cfg = CODE_MODES[cg.mode === 'iq' ? 'iq' : 'normal'];
    if (
      !cfg.allowHint ||
      cg.status !== 'playing' ||
      typeof cg.hintSlot === 'number' ||
      !Array.isArray(cg.secret) ||
      cg.secret.length !== cfg.slots
    ) {
      return;
    }
    const slot = Math.floor(Math.random() * cfg.slots);
    const symId = cg.secret[slot];
    playWhackHitSound('jackpot', 2);
    await saveAndSync({
      ...latest,
      codeGame: {
        ...cg,
        hintSlot: slot,
        hintSymbol: symId,
        lastActor: myDisplayName,
      },
      lastLog: `💡 ${myDisplayName} đã soi 1 ô khóa Rương Đào!`,
    });
  };

  const handleSubmitCodeGuess = async () => {
    const guessSlice = Array.from({ length: activeCodeMode.slots }, (_, i) => codeDraft[i] || null);
    if (guessSlice.some((s) => !s)) return;
    const latest = plantDataRef.current;
    const cg = latest.codeGame || {};
    const cfg = CODE_MODES[cg.mode === 'iq' ? 'iq' : 'normal'];
    if (cg.status !== 'playing' || !Array.isArray(cg.secret) || cg.secret.length !== cfg.slots) return;

    const { exact, near } = evaluateCodeGuess(cg.secret, guessSlice);
    const prevAttempts = Array.isArray(cg.attempts) ? cg.attempts : [];
    const nextAttempts = [
      ...prevAttempts,
      {
        by: myRole,
        byName: myDisplayName,
        guess: guessSlice,
        exact,
        near,
      },
    ];

    setCodeDraft(Array(cfg.slots).fill(null));

    if (exact === cfg.slots) {
      const canReward = (latest.dailyCodeRewards?.[todayStr] || 0) < 2;
      const isIqMode = cfg.id === 'iq';
      const isFastSolve = nextAttempts.length <= 4;
      const addCoins = canReward ? (isIqMode ? 32 : isFastSolve ? 20 : 14) : 0;
      const baseCodeExp = canReward ? (isIqMode ? 28 : isFastSolve ? 16 : 10) : 3;
      const addExp = applyDecorExpBonus(baseCodeExp, latest.placedDecor);
      const nextExp = (latest.exp || 0) + addExp;
      const nextBonus =
        canReward && (isIqMode || isFastSolve)
          ? buildGrantedBonusLimits(latest, { water: 1 })
          : latest.bonusLimits;
      const nextDailyCode = canReward
        ? { ...(latest.dailyCodeRewards || {}), [todayStr]: (latest.dailyCodeRewards?.[todayStr] || 0) + 1 }
        : latest.dailyCodeRewards;

      triggerGardenFireworks(isIqMode ? 6 : 4);
      await saveAndSync({
        ...latest,
        exp: nextExp,
        level: getStageInfo(nextExp).level,
        coins: (latest.coins || 0) + addCoins,
        bonusLimits: nextBonus,
        dailyCodeRewards: nextDailyCode,
        codeGame: {
          ...cg,
          status: 'won',
          attempts: nextAttempts,
          rewardGranted: canReward,
          lastActor: myDisplayName,
        },
        lastLog: `🔓 Phá khóa ${cfg.label} sau ${nextAttempts.length} lượt${addCoins ? ` (+${addCoins} Xu)` : ''}!`,
      });
      return;
    }

    const lost = nextAttempts.length >= cfg.maxAttempts;
    playWhackHitSound(lost ? 'bomb' : exact > 0 ? 'hit' : 'miss', exact + 1);
    await saveAndSync({
      ...latest,
      codeGame: {
        ...cg,
        status: lost ? 'lost' : 'playing',
        attempts: nextAttempts,
        lastActor: myDisplayName,
      },
      lastLog: lost ? `🔐 Hết ${cfg.maxAttempts} lượt phá Rương ${cfg.label}!` : latest.lastLog,
    });
  };

  const todayCoop = plantData.coopChallenges?.[todayStr] || {};
  const handleClaimAutoCoop = async (id, title, isReady, coins, exp, limitAdd) => {
    const latest = plantDataRef.current;
    if (!isReady || latest.coopChallenges?.[todayStr]?.[id]?.claimed) return;
    const boostedExp = applyDecorExpBonus(exp, latest.placedDecor);
    const nextExp = (latest.exp || 0) + boostedExp;
    const nextBonus = buildGrantedBonusLimits(latest, limitAdd);
    triggerGardenFireworks(3);
    await saveAndSync({
      ...latest,
      exp: nextExp,
      level: getStageInfo(nextExp).level,
      coins: (latest.coins || 0) + coins,
      bonusLimits: nextBonus,
      coopChallenges: {
        ...(latest.coopChallenges || {}),
        [todayStr]: {
          ...(latest.coopChallenges?.[todayStr] || {}),
          [id]: { claimed: true },
        },
      },
      lastLog: `🎉 Hoàn thành "${title}" (+${coins} Xu & thêm lượt chăm cây)!`,
    });
  };

  const handleResetPlant = async () => {
    if (
      window.confirm(
        'Bạn có chắc muốn reset toàn bộ cây đào, đồ trang trí đã mua và Xu về lại 0 để chơi lại từ đầu không?'
      )
    ) {
      const resetState = {
        ...defaultPlant,
        seasonVersion: GARDEN_SEASON_VERSION,
        lastCareAt: new Date().toISOString(),
        lastLog: '🌱 Đã reset vườn đào & tiền về 0 để bắt đầu hành trình mới!',
      };
      setPlantData(resetState);
      setCart({ pots: [], backdrops: [], items: {} });
      setMarketPanel(null);
      await saveAndSync(resetState);
    }
  };

  const activeMemCfg = MEMORY_STAGES.find((s) => s.stage === (memGame.stage || 1)) || MEMORY_STAGES[0];
  const isGardenBalancedReady =
    currentStats.water >= 75 && currentStats.sun >= 75 && currentStats.nutrient >= 75;
  const totalOwnedDecorCount = Object.values(plantData.inventory || {}).reduce((a, b) => a + (b || 0), 0);
  const totalPlacedDecorCount = Object.values(plantData.placedDecor || {}).reduce((a, b) => a + (b || 0), 0);
  const currentPot = POT_STYLES.find((p) => p.id === (plantData.potStyle || 'clay')) || POT_STYLES[0];

  return (
    <div className="py-4 max-w-2xl mx-auto space-y-6 text-center animate-in fade-in">
      {/* Header */}
      <div className="space-y-1">
        <h2 className="font-serif font-bold text-2xl sm:text-3xl text-slate-800">
          Vườn Đào Đôi Ta 3D 🌸
        </h2>
      </div>

      {/* KHU VỰC VƯỜN ĐÀO 3D + PHÁO HOA */}
      <div
        className={`rounded-[2rem] p-4 sm:p-7 border-2 border-b-[6px] shadow-[0_22px_50px_-12px_rgba(225,29,72,0.28)] bg-gradient-to-b ${currentBackdrop.containerClass} relative overflow-hidden transition-colors duration-500 ${
          currentBackdrop.darkText ? 'border-amber-400/60 text-amber-50' : 'border-rose-200/95'
        }`}
      >
        <canvas
          ref={gardenFwCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        />

        {/* Top Bar 3D Pills */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 border border-b-2 border-rose-200 text-rose-700 text-xs font-bold shadow-sm">
            <span>🌸 Cấp {stageInfo.level}/10</span>
            <span className="hidden sm:inline">• {stageInfo.title}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-red-50/95 text-red-700 border border-b-2 border-red-200 shadow-xs">
              {stageInfo.isTet27Reached ? '🎆 27 Tết!' : `⏳ ${stageInfo.daysToTet27} ngày`}
            </span>

            <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-b from-amber-100 to-amber-200 border border-b-2 border-amber-400 text-amber-900 text-xs font-bold shadow-sm">
              <span>🪙 {plantData.coins || 0}</span>
            </div>
          </div>
        </div>

        {/* Badge trạng thái ngắn gọn */}
        <div className="relative z-10 mb-2 flex items-center justify-between gap-1.5 flex-wrap">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shadow-2xs ${
              smartAdvice.tone === 'urgent'
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : smartAdvice.tone === 'warn'
                ? 'bg-rose-50 border-rose-300 text-rose-800'
                : smartAdvice.tone === 'optimal'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-white/95 border-rose-200 text-slate-700'
            }`}
          >
            {smartAdvice.tone === 'optimal'
              ? '✨ Cân bằng x1.5 EXP'
              : smartAdvice.recommended === 'water'
              ? '💧 Cần tưới nước'
              : smartAdvice.recommended === 'sun'
              ? '☀️ Cần tắm nắng'
              : '✨ Cần bón phân'}
          </span>
          <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
            {isShieldActive && (
              <span className="bg-emerald-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold shadow-xs">
                🛡️ Bảo vệ
              </span>
            )}
            {decorExpBonusPct > 0 ? (
              <span className="bg-amber-500 text-white text-[10px] px-2 py-0.5 rounded-full font-bold shadow-xs">
                ✨ +{decorExpBonusPct}% EXP
              </span>
            ) : totalOwnedDecorCount > 0 ? (
              <span className="bg-slate-200 text-slate-700 text-[10px] px-2 py-0.5 rounded-full font-bold">
                📦 +0% EXP
              </span>
            ) : null}
            {isCoopSynergy && (
              <span className="bg-pink-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold shadow-xs">
                💕 +25% EXP
              </span>
            )}
          </div>
        </div>

        {floatingPop && (
          <div className="relative z-30 mb-1 inline-block px-3.5 py-1 rounded-full bg-gradient-to-r from-red-600 to-rose-500 text-white text-xs font-bold shadow-lg border border-rose-200 animate-bounce">
            {floatingPop}
          </div>
        )}

        {/* Sân khấu WebGL Three.js 3D */}
        <div
          className={`relative rounded-3xl border overflow-hidden mb-2 ${
            currentBackdrop.darkText
              ? 'bg-gradient-to-b from-[#1a040e]/75 via-[#2a0717]/60 to-[#120309]/85 border-amber-400/30 shadow-inner'
              : 'bg-gradient-to-b from-rose-100/40 via-white/35 to-amber-100/50 border-white/80 shadow-[inset_0_2px_18px_rgba(244,63,94,0.08)]'
          }`}
        >
          <PeachTree3DScene
            level={stageInfo.level}
            pot={currentPot}
            placedDecor={plantData.placedDecor}
            backdropId={currentBackdrop.id}
            activeEffect={activeEffect}
            hasPest={hasPest}
            hasDew={hasDew}
            pestSecondsLeft={pestSecondsLeft}
            dewSecondsLeft={dewSecondsLeft}
            coupleMonogram={coupleMonogram}
            onTreeClick={handleTreeTap}
            onCollectBonus={handleCollectBonus}
          />
        </div>

        <p className={`relative z-10 text-[11px] mt-1 font-semibold ${currentBackdrop.darkText ? 'text-amber-200' : 'text-rose-700'}`}>
          {stageInfo.waitingForTet27 ? '🌷 Đợi 27 Tết (03/02/2027) bung hoa!' : stageInfo.title}
        </p>

        {/* Thanh EXP nổi khối 3D */}
        <div className="relative z-10 max-w-md mx-auto mt-3 space-y-1">
          <div className={`flex justify-between text-xs font-semibold ${currentBackdrop.darkText ? 'text-amber-100' : 'text-slate-600'}`}>
            <span className="flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
              <span>{boyName} &amp; {girlName}</span>
            </span>
            <span className={currentBackdrop.darkText ? 'text-amber-300 font-bold' : 'text-rose-600 font-bold'}>
              {plantData.exp || 0} {stageInfo.level < 10 ? `/ ${stageInfo.nextExp} EXP` : 'EXP (Đỉnh Cao ✨)'}
            </span>
          </div>
          <div className="w-full h-3.5 bg-rose-100/80 rounded-full overflow-hidden border border-rose-200 shadow-inner p-0.5">
            <div
              className="h-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 rounded-full transition-all duration-700 shadow-xs"
              style={{ width: `${stageInfo.progress}%` }}
            />
          </div>
        </div>

        {/* 3 Thanh Chỉ Số 3D */}
        <div className="relative z-10 grid grid-cols-3 gap-2.5 max-w-md mx-auto mt-4">
          {[
            { label: 'Độ ẩm', val: currentStats.water, icon: '💧', bar: currentStats.water >= 88 ? 'bg-blue-600' : 'bg-sky-400' },
            { label: 'Ánh nắng', val: currentStats.sun, icon: '☀️', bar: 'bg-amber-400' },
            { label: 'Dinh dưỡng', val: currentStats.nutrient, icon: '✨', bar: 'bg-emerald-400' },
          ].map((st) => (
            <div key={st.label} className="bg-white/95 rounded-2xl p-2.5 border border-b-3 border-rose-200 text-left space-y-1 shadow-xs">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-700">
                <span>{st.icon} {st.label}</span>
                <span>{st.val}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                <div className={`h-full ${st.bar} rounded-full transition-all duration-500`} style={{ width: `${st.val}%` }} />
              </div>
            </div>
          ))}
        </div>

        {/* 4 Nút Chăm Sóc dạng phím nổi 3D */}
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
          {[
            {
              key: 'water',
              label: 'Tưới Nước',
              icon: Droplets,
              sub: currentStats.water >= 88 ? 'Đất ẩm!' : currentStats.water < 45 ? '+30% EXP' : '+6 EXP',
            },
            {
              key: 'sun',
              label: 'Tắm Nắng',
              icon: Sun,
              sub: currentStats.sun < 45 ? '+30% EXP' : '+6 EXP',
            },
            {
              key: 'nutrient',
              label: 'Bón Phân',
              icon: Sparkles,
              sub: currentStats.nutrient < 45 ? '+30% EXP' : '+8 EXP',
            },
            {
              key: 'music',
              label: 'Nghe Nhạc',
              icon: Music,
              sub: '+7 EXP',
            },
          ].map((act) => {
            const Icon = act.icon;
            const used = myDaily[act.key] || 0;
            const limit = effectiveLimits[act.key];
            const bonusAmt = myBonusLimits[act.key] || 0;
            const disabled = used >= limit;
            const isRec = smartAdvice.recommended === act.key && !disabled;

            return (
              <button
                key={act.key}
                type="button"
                onClick={() => handleCareAction(act.key)}
                disabled={disabled}
                className={`relative p-2.5 rounded-2xl text-xs font-bold border transition flex flex-col items-center gap-1 ${
                  disabled
                    ? 'bg-slate-100 text-slate-400 border-slate-200 border-b-2 cursor-not-allowed'
                    : isRec
                    ? 'bg-gradient-to-b from-amber-50 to-rose-50 text-red-700 border-amber-400 border-b-4 ring-2 ring-amber-200 cursor-pointer hover:-translate-y-0.5 active:border-b active:translate-y-0.5 shadow-sm'
                    : 'bg-white/95 hover:bg-rose-50 text-slate-700 border-rose-200 border-b-4 cursor-pointer hover:-translate-y-0.5 active:border-b active:translate-y-0.5 shadow-sm'
                }`}
              >
                {isRec && (
                  <span className="absolute -top-2 right-1.5 text-[9px] bg-red-600 text-white px-1.5 py-0.2 rounded-full">
                    Gợi ý
                  </span>
                )}
                {bonusAmt > 0 && (
                  <span className="absolute -top-2 left-1.5 text-[9px] bg-emerald-600 text-white px-1.5 py-0.2 rounded-full">
                    +{bonusAmt} lượt
                  </span>
                )}
                <Icon className="w-4 h-4 text-rose-500" />
                <span>{act.label}</span>
                <span className="text-[10px] font-normal">
                  ({used}/{limit}) {act.sub}
                </span>
              </button>
            );
          })}
        </div>

        {/* Thanh điều khiển */}
        <div className="relative z-10 mt-4 pt-3 border-t border-rose-200/50 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className={`text-[11px] truncate max-w-[230px] ${currentBackdrop.darkText ? 'text-amber-100/80' : 'text-slate-500'}`}>
            {plantData.lastLog || '🛍️ Chơi game kiếm Xu để đi Shopping trang trí đào nhé!'}
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => triggerGardenFireworks(stageInfo.level >= 8 ? 6 : 3)}
              disabled={isFireworkBursting}
              className="px-3 py-1.5 rounded-full bg-gradient-to-r from-rose-600 to-red-600 text-white font-semibold text-xs shadow flex items-center gap-1 hover:scale-105 transition cursor-pointer disabled:opacity-60"
            >
              <Flame className="w-3.5 h-3.5 text-yellow-300" />
              <span>Pháo Hoa 🎆</span>
            </button>

            <button
              type="button"
              onClick={() => setMarketPanel(marketPanel === 'shop' ? null : 'shop')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold shadow flex items-center gap-1 transition cursor-pointer ${
                marketPanel === 'shop' || marketPanel === 'cart'
                  ? 'bg-amber-600 text-white ring-2 ring-amber-200'
                  : 'bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:scale-105'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Siêu Thị {cartItemCount > 0 ? `(${cartItemCount})` : ''}</span>
            </button>

            {cartItemCount > 0 && (
              <button
                type="button"
                onClick={() => setMarketPanel('cart')}
                className="px-2.5 py-1.5 rounded-full text-xs font-bold bg-red-600 text-white shadow flex items-center gap-1 hover:scale-105 transition cursor-pointer"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Giỏ ({cartItemCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMarketPanel(marketPanel === 'bag' ? null : 'bag')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition flex items-center gap-1 cursor-pointer ${
                marketPanel === 'bag'
                  ? 'bg-rose-600 text-white border-rose-600 shadow'
                  : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Kho ({totalPlacedDecorCount}/{totalOwnedDecorCount})</span>
            </button>

            <button
              type="button"
              onClick={handleResetPlant}
              className="px-2.5 py-1.5 rounded-full text-[11px] font-medium bg-white/80 text-slate-500 hover:text-red-600 hover:bg-rose-50 border border-rose-200/70 transition flex items-center gap-1 cursor-pointer"
              title="Reset toàn bộ cây, đồ & Xu về 0 để chơi lại từ đầu"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* BOX POPUP THAO TÁC (PORTAL + KHÓA SCROLL NỀN): SIÊU THỊ, GIỎ HÀNG & KHO */}
      {marketPanel &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm p-0 sm:p-4 overscroll-none"
            onClick={() => setMarketPanel(null)}
          >
            <div
              className="w-full max-w-xl max-h-[82dvh] bg-white rounded-t-3xl sm:rounded-3xl border-2 border-amber-300 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden text-left text-slate-800 animate-in zoom-in-95"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header cố định của Modal Box */}
              <div className="px-3.5 sm:px-5 py-3 bg-gradient-to-r from-rose-50 via-white to-amber-50 border-b border-amber-200 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setMarketPanel('shop')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 transition whitespace-nowrap cursor-pointer ${
                      marketPanel === 'shop'
                        ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow'
                        : 'bg-white border border-amber-200 text-slate-700 hover:bg-amber-50'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Siêu Thị</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarketPanel('cart')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 transition whitespace-nowrap cursor-pointer ${
                      marketPanel === 'cart'
                        ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow'
                        : 'bg-white border border-amber-200 text-slate-700 hover:bg-amber-50'
                    }`}
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Giỏ ({cartItemCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarketPanel('bag')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 transition whitespace-nowrap cursor-pointer ${
                      marketPanel === 'bag'
                        ? 'bg-gradient-to-r from-rose-600 to-pink-500 text-white shadow'
                        : 'bg-white border border-rose-200 text-slate-700 hover:bg-rose-50'
                    }`}
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>Kho ({totalPlacedDecorCount}/{totalOwnedDecorCount})</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900">
                    🪙 {plantData.coins || 0}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMarketPanel(null)}
                    className="w-8 h-8 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 flex items-center justify-center transition cursor-pointer"
                    aria-label="Đóng hộp thao tác"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Thanh lọc danh mục gọn nhẹ khi đang ở Siêu Thị (tránh kéo scroll dài) */}
              {marketPanel === 'shop' && (
                <div className="px-3.5 sm:px-5 py-2 bg-amber-50/50 border-b border-amber-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                  {[
                    { id: 'pots', label: `🪴 Chậu (${POT_STYLES.length})` },
                    { id: 'backdrops', label: `🏞️ Cảnh (${BACKDROP_STYLES.length})` },
                    { id: 'decor', label: `🏮 Phụ Kiện (${DECOR_ITEMS.length})` },
                    { id: 'boost', label: `⚡ Vật Phẩm (${CONSUMABLE_ITEMS.length})` },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setShopCategory(cat.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                        shopCategory === cat.id
                          ? 'bg-red-600 text-white shadow-xs'
                          : 'bg-white border border-amber-200 text-slate-600 hover:border-red-300'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Nội dung bên trong Box (cuộn độc lập, khóa cuộn trang nền) */}
              <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5 space-y-3">
                {/* TAB 1: CỬA HÀNG */}
                {marketPanel === 'shop' && (
                  <>
                    {shopCategory === 'pots' && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {POT_STYLES.map((pot) => {
                          const isOwned = (plantData.unlockedPots || ['clay']).includes(pot.id);
                          const inCart = cart.pots.includes(pot.id);
                          return (
                            <div
                              key={pot.id}
                              className={`p-3 rounded-2xl border flex flex-col justify-between gap-2 text-center ${
                                isOwned
                                  ? 'bg-emerald-50/70 border-emerald-200'
                                  : inCart
                                  ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-200'
                                  : 'bg-white border-slate-200'
                              }`}
                            >
                              <div>
                                <div className="text-2xl">{pot.badge}</div>
                                <div className="text-xs font-bold text-slate-800 mt-1 truncate">{pot.name}</div>
                                <div className="text-[11px] font-bold text-amber-700 mt-0.5">
                                  {isOwned ? 'Đã sở hữu' : `🪙 ${pot.price} Xu`}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={isOwned}
                                onClick={() => toggleCartPot(pot.id)}
                                className={`w-full py-1.5 rounded-xl text-[11px] font-bold transition ${
                                  isOwned
                                    ? 'bg-emerald-100 text-emerald-700 cursor-default'
                                    : inCart
                                    ? 'bg-amber-500 text-white hover:bg-amber-600 cursor-pointer'
                                    : 'bg-red-600 text-white hover:bg-red-700 cursor-pointer'
                                }`}
                              >
                                {isOwned ? '✓ Trong Kho' : inCart ? '✓ Đã chọn (Bỏ)' : '+ Thêm vào giỏ'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {shopCategory === 'backdrops' && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {BACKDROP_STYLES.map((bd) => {
                          const isOwned = (plantData.unlockedBackdrops || ['spring_day']).includes(bd.id);
                          const inCart = cart.backdrops.includes(bd.id);
                          return (
                            <div
                              key={bd.id}
                              className={`p-3 rounded-2xl border flex flex-col justify-between gap-2 text-center ${
                                isOwned
                                  ? 'bg-emerald-50/70 border-emerald-200'
                                  : inCart
                                  ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-200'
                                  : 'bg-white border-slate-200'
                              }`}
                            >
                              <div>
                                <div className="text-2xl">{bd.badge}</div>
                                <div className="text-xs font-bold text-slate-800 mt-1">{bd.name}</div>
                                <div className="text-[11px] font-bold text-amber-700 mt-0.5">
                                  {isOwned ? 'Đã sở hữu' : `🪙 ${bd.price} Xu`}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={isOwned}
                                onClick={() => toggleCartBackdrop(bd.id)}
                                className={`w-full py-1.5 rounded-xl text-[11px] font-bold transition ${
                                  isOwned
                                    ? 'bg-emerald-100 text-emerald-700 cursor-default'
                                    : inCart
                                    ? 'bg-amber-500 text-white hover:bg-amber-600 cursor-pointer'
                                    : 'bg-red-600 text-white hover:bg-red-700 cursor-pointer'
                                }`}
                              >
                                {isOwned ? '✓ Trong Kho' : inCart ? '✓ Đã chọn (Bỏ)' : '+ Thêm vào giỏ'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {shopCategory === 'decor' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {DECOR_ITEMS.map((item) => {
                          const qtyInCart = cart.items[item.id] || 0;
                          const owned = plantData.inventory?.[item.id] || 0;
                          return (
                            <div
                              key={item.id}
                              className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 ${
                                qtyInCart > 0 ? 'bg-amber-50/70 border-amber-300' : 'bg-rose-50/30 border-rose-100'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xl">{item.icon}</span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-800 truncate">{item.name}</div>
                                  <div className="text-[10px] text-slate-500">
                                    🪙 {item.price} Xu • Kho: <strong>{owned}</strong>/{item.maxPlace} •{' '}
                                    <strong className="text-emerald-700">+{item.expBonusPct}% EXP</strong> khi treo
                                  </div>
                                </div>
                              </div>
                              {qtyInCart === 0 ? (
                                <button
                                  type="button"
                                  onClick={() => adjustCartItem(item.id, 1)}
                                  className="shrink-0 px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  + Mua
                                </button>
                              ) : (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => adjustCartItem(item.id, -1)}
                                    className="w-6 h-6 rounded-full bg-white border border-rose-300 text-slate-700 font-bold text-xs cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <span className="w-5 text-center text-xs font-bold text-red-700">{qtyInCart}</span>
                                  <button
                                    type="button"
                                    onClick={() => adjustCartItem(item.id, 1)}
                                    className="w-6 h-6 rounded-full bg-red-600 text-white font-bold text-xs hover:bg-red-700 cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {shopCategory === 'boost' && (
                      <div className="grid grid-cols-1 gap-2.5">
                        {CONSUMABLE_ITEMS.map((item) => {
                          const qtyInCart = cart.items[item.id] || 0;
                          return (
                            <div
                              key={item.id}
                              className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                                qtyInCart > 0 ? 'bg-amber-50 border-amber-400' : 'bg-amber-50/40 border-amber-200'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="text-2xl">{item.icon}</span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-800">{item.name}</div>
                                  <div className="text-[11px] text-amber-700 font-semibold">🪙 {item.price} Xu / lần dùng ngay khi mua</div>
                                </div>
                              </div>
                              {qtyInCart === 0 ? (
                                <button
                                  type="button"
                                  onClick={() => adjustCartItem(item.id, 1)}
                                  className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  + Mua
                                </button>
                              ) : (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => adjustCartItem(item.id, -1)}
                                    className="w-6 h-6 rounded-full bg-white border border-amber-300 text-slate-700 font-bold text-xs cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <span className="w-5 text-center text-xs font-bold text-red-700">{qtyInCart}</span>
                                  <button
                                    type="button"
                                    onClick={() => adjustCartItem(item.id, 1)}
                                    className="w-6 h-6 rounded-full bg-amber-500 text-white font-bold text-xs hover:bg-amber-600 cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {/* TAB 2: GIỎ HÀNG CHI TIẾT */}
                {marketPanel === 'cart' && (
                  <>
                    {cartItemCount === 0 ? (
                      <div className="py-8 text-center space-y-3">
                        <div className="text-4xl">🛒✨</div>
                        <p className="text-xs font-semibold text-slate-600">
                          Giỏ hàng đang trống trơn! Chọn đồ trang trí bên Siêu Thị để thêm vào giỏ nhé.
                        </p>
                        <button
                          type="button"
                          onClick={() => setMarketPanel('shop')}
                          className="px-5 py-2 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                        >
                          Đi Chọn Đồ Ngay 🛍️
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {cart.pots.map((potId) => {
                          const p = POT_STYLES.find((x) => x.id === potId);
                          if (!p) return null;
                          return (
                            <div key={`cp-${potId}`} className="p-2.5 rounded-2xl border border-amber-200 bg-amber-50/40 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xl">{p.badge}</span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-800 truncate">{p.name}</div>
                                  <div className="text-[10px] text-amber-800 font-semibold">Chậu cây • 🪙 {p.price} Xu</div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleCartPot(potId)}
                                className="p-1.5 rounded-full text-rose-600 hover:bg-rose-100 cursor-pointer"
                                title="Bỏ khỏi giỏ"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}

                        {cart.backdrops.map((bdId) => {
                          const b = BACKDROP_STYLES.find((x) => x.id === bdId);
                          if (!b) return null;
                          return (
                            <div key={`cb-${bdId}`} className="p-2.5 rounded-2xl border border-amber-200 bg-amber-50/40 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xl">{b.badge}</span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-800 truncate">{b.name}</div>
                                  <div className="text-[10px] text-amber-800 font-semibold">Khung cảnh • 🪙 {b.price} Xu</div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleCartBackdrop(bdId)}
                                className="p-1.5 rounded-full text-rose-600 hover:bg-rose-100 cursor-pointer"
                                title="Bỏ khỏi giỏ"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}

                        {Object.entries(cart.items).map(([itemId, qty]) => {
                          if (!qty) return null;
                          const d = DECOR_ITEMS.find((x) => x.id === itemId) || CONSUMABLE_ITEMS.find((x) => x.id === itemId);
                          if (!d) return null;
                          return (
                            <div key={`ci-${itemId}`} className="p-2.5 rounded-2xl border border-rose-200 bg-rose-50/35 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xl">{d.icon}</span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-800 truncate">{d.name}</div>
                                  <div className="text-[10px] text-slate-600 font-semibold">
                                    🪙 {d.price} × {qty} = <strong className="text-red-700">{d.price * qty} Xu</strong>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => adjustCartItem(itemId, -1)}
                                  className="w-6 h-6 rounded-full bg-white border border-rose-200 text-slate-700 font-bold text-xs cursor-pointer"
                                >
                                  -
                                </button>
                                <span className="w-5 text-center text-xs font-bold">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => adjustCartItem(itemId, 1)}
                                  className="w-6 h-6 rounded-full bg-red-600 text-white font-bold text-xs cursor-pointer"
                                >
                                  +
                                </button>
                                <button
                                  type="button"
                                  onClick={() => adjustCartItem(itemId, -qty)}
                                  className="p-1 rounded-full text-rose-600 hover:bg-rose-100 cursor-pointer ml-0.5"
                                  title="Xóa món này"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {/* TAB 3: KHO ĐỒ & TREO LÊN CÂY */}
                {marketPanel === 'bag' && (
                  <>
                    <div>
                      <h6 className="text-[11px] font-bold text-slate-700 mb-2">🪴 Chậu Đã Mua</h6>
                      <div className="flex flex-wrap gap-2">
                        {POT_STYLES.filter((p) => (plantData.unlockedPots || ['clay']).includes(p.id)).map((pot) => {
                          const isActive = (plantData.potStyle || 'clay') === pot.id;
                          return (
                            <button
                              key={pot.id}
                              type="button"
                              onClick={() => handleSelectOwnedPot(pot.id)}
                              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                                isActive
                                  ? 'bg-rose-50 border-rose-400 text-rose-700 ring-2 ring-rose-200'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-rose-300'
                              }`}
                            >
                              <span>{pot.badge}</span>
                              <span>{pot.name}</span>
                              {isActive && <span className="text-[10px] text-emerald-600 font-bold">✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <h6 className="text-[11px] font-bold text-slate-700 mb-2">🏞️ Khung Cảnh Đã Mua</h6>
                      <div className="flex flex-wrap gap-2">
                        {BACKDROP_STYLES.filter((b) => (plantData.unlockedBackdrops || ['spring_day']).includes(b.id)).map((bd) => {
                          const isActive = (plantData.backdropStyle || 'spring_day') === bd.id;
                          return (
                            <button
                              key={bd.id}
                              type="button"
                              onClick={() => handleSelectOwnedBackdrop(bd.id)}
                              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                                isActive
                                  ? 'bg-amber-50 border-amber-400 text-red-700 ring-2 ring-amber-200'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
                              }`}
                            >
                              <span>{bd.badge}</span>
                              <span>{bd.name}</span>
                              {isActive && <span className="text-[10px] text-emerald-600 font-bold">✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <h6 className="text-[11px] font-bold text-slate-700 mb-2 flex items-center justify-between gap-2">
                        <span>🌸 Phụ Kiện Đã Mua (Phải treo lên cây mới tăng EXP!)</span>
                        <span className="text-emerald-700">Đang tăng: +{decorExpBonusPct}% EXP</span>
                      </h6>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {DECOR_ITEMS.map((item) => {
                          const owned = plantData.inventory?.[item.id] || 0;
                          const placed = plantData.placedDecor?.[item.id] || 0;
                          const maxAllowed = Math.min(owned, item.maxPlace);

                          return (
                            <div
                              key={item.id}
                              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                                owned > 0 ? 'bg-white border-rose-200' : 'bg-slate-50 border-slate-200 opacity-65'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xl">{item.icon}</span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-800 truncate">{item.name}</div>
                                  <div className="text-[10px] text-slate-500">
                                    Kho: <strong>{owned}</strong> • Treo: <strong className="text-rose-600">{placed}</strong>/{item.maxPlace} •{' '}
                                    <strong className={placed > 0 ? 'text-emerald-700' : 'text-slate-400'}>
                                      {placed > 0 ? `+${placed * item.expBonusPct}% EXP` : `+0% (cần treo)`}
                                    </strong>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleAdjustPlacedDecor(item, -1)}
                                  disabled={placed <= 0}
                                  className="w-6 h-6 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold text-xs disabled:opacity-40 cursor-pointer"
                                >
                                  -
                                </button>
                                <span className="w-5 text-center text-xs font-bold text-slate-800">{placed}</span>
                                <button
                                  type="button"
                                  onClick={() => handleAdjustPlacedDecor(item, 1)}
                                  disabled={placed >= maxAllowed}
                                  className="w-6 h-6 rounded-full bg-rose-500 text-white font-bold text-xs disabled:opacity-40 cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Footer cố định */}
              {marketPanel === 'bag' ? (
                <div className="px-4 sm:px-5 py-3 bg-rose-50/95 border-t border-rose-200 flex items-center justify-between gap-2 shrink-0">
                  <span className="text-[11px] font-semibold text-rose-700">
                    Đang treo {totalPlacedDecorCount} phụ kiện lên Cây Đào 3D 🌸
                  </span>
                  <button
                    type="button"
                    onClick={() => setMarketPanel(null)}
                    className="px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-600 to-red-600 text-white text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                  >
                    Xong &amp; Ngắm Cây 3D 🌸
                  </button>
                </div>
              ) : (
                <div className="px-4 sm:px-5 py-3 bg-amber-50/95 border-t border-amber-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="text-xs">
                    <span className="text-slate-600">Giỏ ({cartItemCount}): </span>
                    <strong className={`${cartTotal > (plantData.coins || 0) ? 'text-red-600' : 'text-emerald-700'} text-sm`}>
                      🪙 {cartTotal} Xu
                    </strong>
                    {cartTotal > (plantData.coins || 0) && (
                      <span className="text-[10px] text-red-600 font-semibold ml-1">
                        (Thiếu {cartTotal - (plantData.coins || 0)} Xu!)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {marketPanel === 'shop' && cartItemCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setMarketPanel('cart')}
                        className="px-3 py-1.5 rounded-full bg-white border border-amber-300 text-xs font-bold text-amber-800 hover:bg-amber-50 cursor-pointer"
                      >
                        Xem Giỏ ({cartItemCount})
                      </button>
                    )}
                    {marketPanel === 'cart' && cartItemCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setCart({ pots: [], backdrops: [], items: {} })}
                        className="px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        Xóa hết
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={cartItemCount === 0 || cartTotal > (plantData.coins || 0)}
                      onClick={handleCheckoutCart}
                      className="px-4 py-1.5 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-xs font-bold shadow disabled:opacity-45 cursor-pointer hover:scale-105 transition"
                    >
                      Thanh Toán 💳
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* KHU VỰC 5 MINI-GAME ĐỒNG BỘ 2 MÁY */}
      <div className="glass-card rounded-3xl p-5 sm:p-7 border border-amber-200/90 shadow-md text-left space-y-4 bg-white/95">
        <div className="flex flex-col gap-3 border-b border-rose-100 pb-3">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-red-500 shrink-0" />
            <h4 className="font-bold text-sm sm:text-base text-slate-800">
              Mini-Game Kiếm Xu &amp; Lượt Chăm Cây 📡
            </h4>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {[
              { id: 'memory', label: '🧠 Lật Thẻ (5 Màn)' },
              { id: 'quiz', label: '🎓 Giải Đố (30 Câu)' },
              { id: 'lixi', label: '🧧 Rút Lì Xì' },
              { id: 'whack', label: '🔨 Đập Sâu (25s)' },
              { id: 'coop', label: '🔐 Mật Mã Rương' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setEarnTab(t.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                  earnTab === t.id
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'bg-rose-50 text-slate-600 hover:text-red-600 border border-rose-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: LẬT THẺ 5 MÀN */}
        {earnTab === 'memory' && (
          <div className="space-y-4 animate-in fade-in">
            {memGame.status === 'idle' && (
              <div className="p-5 rounded-2xl bg-gradient-to-br from-rose-50 to-amber-50 border border-amber-200 text-center space-y-3">
                <div className="text-3xl">🧠🧧🌸</div>
                <h5 className="font-serif font-bold text-base text-slate-800">
                  Lật Thẻ Trí Nhớ 5 Màn (Thưởng: {memRewardsToday}/2 ván/ngày)
                </h5>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  5 màn tăng dần • Thắng nhận <strong>+35 Xu, +25 EXP</strong> &amp; <strong>+1 lượt Tưới/Nắng/Phân/Nhạc</strong>
                </p>
                <button
                  type="button"
                  onClick={() => startMemoryStage(1)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-red-600 to-rose-500 text-white text-xs sm:text-sm font-bold shadow-lg hover:scale-105 transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Bắt Đầu Từ Màn 1</span>
                </button>
              </div>
            )}

            {memGame.status === 'playing' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-rose-50/80 p-2.5 rounded-2xl border border-rose-200">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-red-700">{activeMemCfg.label}</span>
                    {memGame.lastActor && (
                      <span className="text-[10px] text-slate-500">• Vừa lật: {memGame.lastActor}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`font-bold flex items-center gap-1 ${memSecondsLeft <= 8 ? 'text-red-600 animate-pulse' : 'text-slate-700'}`}>
                      <Clock className="w-3.5 h-3.5" />
                      {memSecondsLeft}s
                    </span>
                    <button
                      type="button"
                      onClick={() => startMemoryStage(1)}
                      className="text-[11px] text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Chơi lại
                    </button>
                    <button
                      type="button"
                      onClick={handleExitMemory}
                      className="px-2.5 py-1 rounded-full bg-white border border-rose-200 text-[11px] font-bold text-slate-600 hover:bg-rose-100 hover:text-red-700 cursor-pointer"
                    >
                      ✕ Thoát
                    </button>
                  </div>
                </div>

                <div
                  className={`grid gap-2 max-w-md mx-auto ${
                    activeMemCfg.cols === 5
                      ? 'grid-cols-5'
                      : activeMemCfg.cols === 3
                      ? 'grid-cols-3 max-w-xs'
                      : 'grid-cols-4'
                  }`}
                >
                  {(memGame.cards || []).map((card, idx) => {
                    const isRevealed = (memGame.flipped || []).includes(idx) || card.matched;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => handleFlipMemoryCard(idx)}
                        className={`aspect-square rounded-2xl border-2 text-2xl sm:text-3xl flex items-center justify-center transition-all duration-300 cursor-pointer ${
                          card.matched
                            ? 'bg-emerald-50 border-emerald-300 scale-95 opacity-85'
                            : isRevealed
                            ? 'bg-white border-amber-400 shadow-md'
                            : 'bg-gradient-to-br from-red-600 to-rose-600 border-amber-300 text-amber-200 shadow hover:scale-105'
                        }`}
                      >
                        {isRevealed ? card.symbol : '🧧'}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {memGame.status === 'stage_clear' && (
              <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-300 text-center space-y-3 animate-in zoom-in-95">
                <div className="text-3xl">🎉</div>
                <h5 className="font-bold text-emerald-800 text-sm sm:text-base">
                  Tuyệt vời! Hai bạn đã qua Màn {memGame.stage}/5!
                </h5>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => startMemoryStage(memGame.stage + 1)}
                    className="px-6 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs sm:text-sm font-bold shadow-lg hover:scale-105 transition cursor-pointer"
                  >
                    Tiếp Tục Màn {memGame.stage + 1} ➔
                  </button>
                  <button
                    type="button"
                    onClick={handleExitMemory}
                    className="px-4 py-2.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Thoát game
                  </button>
                </div>
              </div>
            )}

            {memGame.status === 'won' && (
              <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-50 to-rose-50 border-2 border-amber-300 text-center space-y-3 animate-in zoom-in-95">
                <div className="text-4xl">🏆🎆</div>
                <h5 className="font-serif font-bold text-red-700 text-base sm:text-lg">
                  Chúc Mừng! Vượt Qua Cả 5 Màn Lật Thẻ!
                </h5>
                <p className="text-xs text-slate-700">
                  {memGame.rewardGranted
                    ? 'Đã cộng +35 Xu, +25 EXP và tặng +1 lượt Tưới, Nắng, Phân, Nhạc hôm nay!'
                    : 'Đã nhận đủ 2 ván thưởng Xu hôm nay — chơi giải trí thành công!'}
                </p>
                <button
                  type="button"
                  onClick={() => startMemoryStage(1)}
                  className="px-5 py-2 rounded-full bg-red-600 text-white text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                >
                  Chơi Lại Từ Màn 1 🔄
                </button>
              </div>
            )}

            {memGame.status === 'timeout' && (
              <div className="p-5 rounded-2xl bg-rose-50 border border-rose-300 text-center space-y-3">
                <div className="text-3xl">⏰</div>
                <h5 className="font-bold text-rose-800 text-sm">Hết giờ ở Màn {memGame.stage}/5 rồi!</h5>
                <button
                  type="button"
                  onClick={() => startMemoryStage(1)}
                  className="px-5 py-2 rounded-full bg-red-600 text-white text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                >
                  Thử Lại Từ Màn 1 🔄
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: GIẢI ĐỐ 30 CÂU/VÁN */}
        {earnTab === 'quiz' && (
          <div className="space-y-4 animate-in fade-in">
            {quizGame.status === 'idle' && (
              <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-50 to-rose-50 border border-amber-200 text-center space-y-3">
                <div className="text-3xl">🎓📚✨</div>
                <h5 className="font-serif font-bold text-base text-slate-800">
                  Đấu Trí 30 Câu Hỏi (Thưởng: {quizRewardsToday}/2 ván/ngày)
                </h5>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  30 câu • <strong>45 phút tổng</strong> • <strong>+1 Xu/câu đúng</strong> (≥ 18 câu tặng lượt chăm)
                </p>
                <button
                  type="button"
                  onClick={handleStartQuizRound}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-xs sm:text-sm font-bold shadow-lg hover:scale-105 transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Bắt Đầu Đề 30 Câu Mới</span>
                </button>
              </div>
            )}

            {quizGame.status === 'playing' && currentQuiz && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-amber-50/80 p-2.5 rounded-2xl border border-amber-200">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-red-700">
                      Câu {(quizGame.currentIdx || 0) + 1}/{quizGame.questionIds?.length || 30}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-amber-300 text-[10px] font-bold text-amber-800">
                      {currentQuiz.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                    <span className="text-emerald-700 font-bold">Đúng: {quizGame.score || 0}</span>
                    <span className={`font-bold flex items-center gap-1 ${quizTotalSecondsLeft <= 120 ? 'text-red-600 animate-pulse' : 'text-slate-700'}`}>
                      <Clock className="w-3.5 h-3.5" />
                      {formatMmSs(quizTotalSecondsLeft)}
                    </span>
                    <button
                      type="button"
                      onClick={handleStartQuizRound}
                      className="text-[11px] text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Đề mới
                    </button>
                    <button
                      type="button"
                      onClick={handleExitQuizRound}
                      className="px-2.5 py-1 rounded-full bg-white border border-rose-200 text-[11px] font-bold text-slate-600 hover:bg-rose-100 hover:text-red-700 cursor-pointer"
                    >
                      ✕ Thoát
                    </button>
                  </div>
                </div>

                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      quizTotalSecondsLeft <= 120 ? 'bg-red-500' : 'bg-amber-400'
                    }`}
                    style={{ width: `${Math.min(100, (quizTotalSecondsLeft / QUIZ_TOTAL_SECONDS) * 100)}%` }}
                  />
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-r from-rose-50 to-amber-50 border border-rose-200 font-serif font-bold text-sm sm:text-base text-slate-800">
                  {currentQuiz.q}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {currentQuiz.options.map((opt, idx) => {
                    const isPicked = quizGame.answeredOption === idx;
                    const isRightOpt = idx === currentQuiz.ans;

                    let btnClass = 'bg-white hover:bg-rose-50 border-rose-200 text-slate-700 cursor-pointer';
                    if (isQuizAnswered) {
                      if (isRightOpt) {
                        btnClass = 'bg-emerald-50 border-emerald-400 text-emerald-800 ring-2 ring-emerald-200';
                      } else if (isPicked) {
                        btnClass = 'bg-rose-100 border-rose-400 text-rose-800';
                      } else {
                        btnClass = 'bg-slate-50 border-slate-200 text-slate-400';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isQuizAnswered}
                        onClick={() => handleAnswerQuizOption(idx)}
                        className={`p-3 rounded-xl border text-xs sm:text-sm font-semibold text-left transition ${btnClass}`}
                      >
                        {String.fromCharCode(65 + idx)}. {opt}
                      </button>
                    );
                  })}
                </div>

                {isQuizAnswered && (
                  <div
                    className={`p-3 rounded-2xl text-xs font-semibold border flex flex-wrap items-center justify-between gap-2 ${
                      quizGame.isCorrect
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    <span className="flex-1">
                      {quizGame.isCorrect
                        ? `✅ ${quizGame.answeredBy} trả lời chính xác!`
                        : `❌ ${quizGame.answeredBy} chưa đúng! Đáp án: ${String.fromCharCode(65 + currentQuiz.ans)}. (${currentQuiz.hint})`}
                    </span>
                    <button
                      type="button"
                      onClick={() => advanceQuizStep(plantDataRef.current, quizGame.currentIdx || 0)}
                      className="shrink-0 px-3.5 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold shadow cursor-pointer"
                    >
                      {(quizGame.currentIdx || 0) + 1 >= (quizGame.questionIds?.length || 30)
                        ? 'Xem Tổng Kết ➔'
                        : 'Câu Tiếp Theo ➔'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {quizGame.status === 'finished' && (
              <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-50 to-rose-50 border-2 border-amber-300 text-center space-y-3 animate-in zoom-in-95">
                <div className="text-4xl">🎓🏆</div>
                <h5 className="font-serif font-bold text-red-700 text-base sm:text-lg">
                  Hoàn Thành Đề 30 Câu: Đúng {quizGame.score}/30 Câu!
                </h5>
                <p className="text-xs text-slate-700">
                  {quizGame.rewardGranted
                    ? `Nhận +${(quizGame.score || 0) + ((quizGame.score || 0) >= 22 ? 10 : 0)} Xu Đào & +${Math.max(4, Math.round((quizGame.score || 0) * 0.8))} EXP!`
                    : 'Đã nhận đủ 2 ván thưởng Xu hôm nay — chơi giải trí thành công!'}
                </p>
                <button
                  type="button"
                  onClick={handleStartQuizRound}
                  className="px-6 py-2 rounded-full bg-red-600 text-white text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                >
                  Làm Đề 30 Câu Mới 🔄
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: RÚT LÌ XÌ (1 VÁN THƯỞNG/NGÀY) */}
        {earnTab === 'lixi' && (
          <div className="space-y-4 animate-in fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-red-50/80 p-3 rounded-2xl border border-amber-200">
              <div className="flex items-center gap-2 font-bold text-red-700">
                <Gift className="w-4 h-4 text-amber-600" />
                <span>Rút Bao Lì Xì Đôi Ta (Thưởng: {lixiRoundsToday}/1 ván/ngày)</span>
              </div>
              {lixiGame.status === 'playing' && (
                <div className="flex items-center gap-2">
                  <span className={`font-bold ${lixiGame.turn === myRole ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {lixiGame.turn === myRole
                      ? '🧧 Tới lượt bạn rút!'
                      : `⏳ Chờ ${lixiGame.turn === 'boy' ? boyName : girlName} rút...`}
                  </span>
                  <button
                    type="button"
                    onClick={() => saveAndSync({ ...plantDataRef.current, lixiGame: { ...defaultPlant.lixiGame } })}
                    className="px-2.5 py-0.5 rounded-full bg-white border border-amber-200 text-[11px] font-bold text-slate-600 hover:bg-rose-100 hover:text-red-700 cursor-pointer"
                  >
                    ✕ Thoát
                  </button>
                </div>
              )}
            </div>

            {lixiGame.status === 'idle' && (
              <div className="p-5 rounded-2xl bg-gradient-to-br from-red-50 to-amber-50 border border-amber-200 text-center space-y-3">
                <div className="text-3xl">🧧✨🌸</div>
                <h5 className="font-serif font-bold text-base text-slate-800">
                  Rút Bao Lì Xì Đầu Xuân (Chơi Chung 2 Máy)
                </h5>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  Thay phiên mở 8 phong bao lì xì nhận Xu &amp; lượt chăm cây 🧧
                </p>
                <button
                  type="button"
                  onClick={handleStartLixiRound}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-xs sm:text-sm font-bold shadow-lg hover:scale-105 transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Bày 8 Bao Lì Xì Mới</span>
                </button>
              </div>
            )}

            {lixiGame.status !== 'idle' && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(lixiGame.envelopes || []).map((env, idx) => {
                    const isOpened = Boolean(env.openedBy);
                    const canDraw = lixiGame.status === 'playing' && !isOpened && lixiGame.turn === myRole;
                    return (
                      <button
                        key={env.id}
                        type="button"
                        disabled={!canDraw}
                        onClick={() => handleDrawLixiEnvelope(idx)}
                        className={`rounded-2xl p-3 min-h-[115px] flex flex-col items-center justify-between border-2 transition ${
                          isOpened
                            ? 'bg-amber-50 border-amber-300 text-center'
                            : canDraw
                            ? 'bg-gradient-to-b from-red-600 to-red-800 border-amber-300 text-amber-100 shadow-md hover:-translate-y-1 cursor-pointer'
                            : 'bg-red-800/80 border-amber-400/50 text-amber-100/80 cursor-not-allowed'
                        }`}
                      >
                        {!isOpened ? (
                          <>
                            <span className="text-[10px]">🌸 TẾT 🌸</span>
                            <span className="w-9 h-9 rounded-full bg-amber-300 text-red-800 font-serif font-bold flex items-center justify-center">
                              {env.symbol}
                            </span>
                            <span className="text-[10px] font-semibold">
                              {canDraw ? 'Chạm rút' : 'Chờ lượt'}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                              {env.openedBy === 'boy' ? `👑 ${boyName}` : `🎀 ${girlName}`}
                            </span>
                            <span className="text-[11px] font-bold text-red-700 leading-snug">
                              {env.text}
                            </span>
                            <span className="text-[9px] text-emerald-600 font-bold">✓ Đã mở</span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>

                {lixiGame.lastReveal && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-red-700 text-center">
                    🎊 {lixiGame.lastReveal}
                  </div>
                )}

                {lixiGame.status === 'finished' && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={handleStartLixiRound}
                      className="px-5 py-2 rounded-full bg-red-600 text-white text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                    >
                      Xáo 8 Bao Lì Xì Mới 🧧
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 4: ĐẬP SÂU KIỂU ĐẬP CHUỘT CHŨI ARCADE 25S */}
        {earnTab === 'whack' && (
          <div className="space-y-4 animate-in fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-gradient-to-r from-emerald-50 to-amber-50 p-3 rounded-2xl border border-emerald-200">
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <Zap className="w-4 h-4 text-amber-500" />
                <span>Đập Sâu Vườn Đào • Thưởng: {whackRewardsToday}/2 ván/ngày</span>
              </div>
              <div className="text-[11px] font-bold text-slate-700">
                Kỷ lục: 👑 {plantData.whackBest?.boy || 0}đ • 🎀 {plantData.whackBest?.girl || 0}đ
              </div>
            </div>

            {!whackState.active ? (
              <div className="p-5 rounded-3xl bg-gradient-to-b from-lime-50 via-emerald-50 to-amber-50 border-2 border-emerald-200 text-center space-y-3 shadow-inner">
                <div className="flex items-center justify-center gap-2">
                  <div className="w-12 h-12"><WhackSpriteSvg type="pest" /></div>
                  <div className="w-12 h-12"><WhackSpriteSvg type="beetle" /></div>
                  <div className="w-12 h-12"><WhackSpriteSvg type="king" /></div>
                  <div className="w-12 h-12"><WhackSpriteSvg type="bomb" /></div>
                </div>
                <h5 className="font-serif font-bold text-base text-slate-800">
                  Đập Sâu Vườn Đào — Chuẩn Máy Đập Chuột Chũi! 🔨
                </h5>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  25s • Né 💣 <strong>-4đ</strong> • ≥ 24đ: <strong>+12 Xu</strong> • ≥ 40đ: <strong>+22 Xu &amp; +1 Tưới</strong>
                </p>
                {whackState.resultMsg && (
                  <div className="p-2.5 rounded-xl bg-white border border-emerald-300 text-xs font-bold text-emerald-800 shadow-2xs">
                    {whackState.resultMsg}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleStartWhack}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 via-green-600 to-teal-600 text-white text-xs sm:text-sm font-bold shadow-lg hover:scale-105 transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>{whackState.resultMsg ? 'Cầm Búa Đập Lại 🔄' : 'Cầm Búa Ra Vườn Đập Sâu!'}</span>
                </button>
              </div>
            ) : (
              <div
                className={`relative p-3 sm:p-4 rounded-3xl border-4 shadow-xl transition-colors overflow-hidden select-none ${
                  whackState.timeLeft <= 8
                    ? 'bg-gradient-to-b from-amber-200 via-lime-300 to-emerald-600 border-amber-400'
                    : 'bg-gradient-to-b from-sky-200 via-lime-300 to-emerald-600 border-amber-700/70'
                }`}
              >
                {/* Bảng điểm gỗ kiểu máy Arcade */}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-amber-900 via-amber-800 to-amber-900 text-amber-50 px-3 py-2 rounded-2xl border-2 border-amber-400 shadow-md mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-950/80 border border-amber-400/60 font-extrabold text-xs text-yellow-300">
                      ⭐ {whackState.score}đ
                    </span>
                    {whackState.combo >= 2 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-orange-500 to-red-600 text-white font-bold text-[11px] animate-bounce shadow">
                        🔥 x{whackState.combo} {whackState.combo >= 10 ? '(X2 ĐIỂM)' : whackState.combo >= 5 ? '(X1.5)' : ''}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {whackState.timeLeft <= 8 && (
                      <span className="text-[10px] font-extrabold text-yellow-200 bg-red-600 px-2 py-0.5 rounded-full animate-pulse">
                        ⚡ FEVER!
                      </span>
                    )}
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-extrabold text-xs flex items-center gap-1 ${
                        whackState.timeLeft <= 5
                          ? 'bg-red-600 text-white animate-pulse'
                          : 'bg-amber-950/80 text-emerald-300 border border-emerald-400/40'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      {whackState.timeLeft}s
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setWhackState((prev) => ({
                          ...prev,
                          active: false,
                          timeLeft: WHACK_SECONDS,
                          cells: Array(9).fill(null),
                          malletHole: null,
                          resultMsg: 'Đã thoát lượt Đập Sâu.',
                        }))
                      }
                      className="px-2.5 py-0.5 rounded-full bg-amber-950/70 border border-amber-400/60 text-amber-100 hover:bg-red-700 text-[11px] font-bold cursor-pointer"
                    >
                      ✕ Thoát
                    </button>
                  </div>
                </div>

                {/* Sân cỏ 9 ụ đất 3D Đập Chuột Chũi */}
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5 max-w-sm mx-auto pt-3 pb-1">
                  {whackState.cells.map((cell, idx) => {
                    const fb = whackState.hitFeedback[idx];
                    const isSwingingHere = whackState.malletHole?.idx === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleHitWhackCell(idx)}
                        className="relative h-24 sm:h-28 flex flex-col items-center justify-end cursor-pointer focus:outline-none group"
                      >
                        {/* Tia sao & Điểm bay lên khi đập trúng */}
                        {fb && (
                          <div className="pointer-events-none absolute -top-2 inset-x-0 z-30 flex flex-col items-center">
                            {fb.tone !== 'miss' && (
                              <div
                                className={`w-12 h-12 rounded-full border-4 animate-hit-burst absolute top-5 ${
                                  fb.tone === 'bomb'
                                    ? 'border-red-500 bg-red-500/30'
                                    : 'border-yellow-300 bg-yellow-300/30'
                                }`}
                              />
                            )}
                            <span
                              key={fb.uid}
                              className={`animate-whack-score px-2 py-0.5 rounded-full text-xs font-extrabold shadow-md border ${
                                fb.tone === 'bomb'
                                  ? 'bg-red-600 text-white border-red-200'
                                  : fb.tone === 'miss'
                                  ? 'bg-stone-700/85 text-stone-100 border-stone-400 text-[10px]'
                                  : fb.tone === 'great'
                                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-red-950 border-yellow-100'
                                  : 'bg-emerald-500 text-white border-emerald-200'
                              }`}
                            >
                              {fb.text}
                            </span>
                          </div>
                        )}

                        {/* Cây búa gỗ đập xuống hố */}
                        {isSwingingHere && (
                          <div
                            key={whackState.malletHole.uid}
                            className="pointer-events-none absolute -top-5 -right-2 z-40 animate-mallet-smash"
                          >
                            <WoodenMalletSvg />
                          </div>
                        )}

                        {/* Miệng hố đất tối phía sau */}
                        <div className="w-[88%] h-7 rounded-[50%] bg-gradient-to-b from-stone-950 via-amber-950 to-stone-900 border-2 border-amber-950/90 shadow-inner relative z-0" />

                        {/* Khe cắt để con sâu trồi từ dưới hố đất lên mượt mà */}
                        <div className="pointer-events-none absolute bottom-3.5 inset-x-0 h-20 sm:h-24 overflow-hidden flex items-end justify-center z-10">
                          {cell && (
                            <div
                              key={cell.uid}
                              className="animate-mole-pop flex flex-col items-center translate-y-2"
                            >
                              <WhackSpriteSvg type={cell.type} />
                            </div>
                          )}
                        </div>

                        {/* Gò đất nâu 3D + cỏ xanh chắn phía trước miệng hố */}
                        <div className="pointer-events-none relative z-20 -mt-3.5 w-[94%] h-6 rounded-b-2xl rounded-t-[50%] bg-gradient-to-b from-amber-700 via-amber-800 to-amber-950 border-t-2 border-amber-500/70 shadow-md flex items-center justify-between px-2">
                          <span className="w-2 h-2 rounded-full bg-amber-600/70" />
                          {cell ? (
                            <span
                              className={`text-[9px] font-extrabold px-1.5 rounded-full shadow-2xs ${
                                cell.type === 'bomb'
                                  ? 'bg-red-600 text-white'
                                  : cell.type === 'king'
                                  ? 'bg-yellow-300 text-red-900'
                                  : 'bg-amber-950/80 text-amber-100'
                              }`}
                            >
                              {cell.badge}
                            </span>
                          ) : (
                            <span className="w-3 h-1 rounded-full bg-amber-950/40" />
                          )}
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600/70" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: MẬT MÃ RƯƠNG KHO BÁU IQ (CO-OP MASTERMIND 2 CHẾ ĐỘ) + NHIỆM VỤ */}
        {earnTab === 'coop' && (
          <div className="space-y-4 animate-in fade-in">
            <div
              className="p-4 sm:p-5 rounded-3xl border-2 border-b-[5px] border-amber-400/75 text-amber-50 space-y-3.5 shadow-xl"
              style={{
                background: 'radial-gradient(circle at top, #4a0e1f 0%, #260711 65%, #16040a 100%)',
              }}
            >
              {/* Header Két Kho Báu */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-amber-400/20 border border-amber-300/60 flex items-center justify-center">
                    <Lock className="w-3.5 h-3.5 text-amber-300" />
                  </div>
                  <div>
                    <h5 className="font-serif font-bold text-xs sm:text-sm text-amber-200">
                      Mật Mã Rương Kho Báu IQ ({codeRewardsToday}/2 ván/ngày)
                    </h5>
                    <div className="flex items-center gap-2 text-[10px] text-amber-200/75">
                      <span>🟢 Đúng vị trí</span>
                      <span>•</span>
                      <span>🟡 Đúng loại, sai chỗ</span>
                    </div>
                  </div>
                </div>

                {codeGame.status === 'playing' && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200">
                      {activeCodeMode.label} • Còn {activeCodeMode.maxAttempts - (codeGame.attempts?.length || 0)}/{activeCodeMode.maxAttempts}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCodeDraft(Array(activeCodeMode.slots).fill(null));
                        setCodeNotes({});
                        saveAndSync({ ...plantDataRef.current, codeGame: { ...defaultPlant.codeGame } });
                      }}
                      className="px-2.5 py-0.5 rounded-full bg-red-950/80 border border-amber-300/40 text-[11px] font-bold text-amber-100 hover:bg-red-700 cursor-pointer"
                    >
                      ✕ Thoát
                    </button>
                  </div>
                )}
              </div>

              {/* Hàng ổ khóa vàng đỉnh Rương */}
              {codeGame.status !== 'idle' && (
                <div className="flex items-center justify-center gap-2 py-1">
                  {Array.from({ length: activeCodeMode.slots }).map((_, idx) => {
                    const isWon = codeGame.status === 'won';
                    const isLost = codeGame.status === 'lost';
                    const symId = (isWon || isLost)
                      ? codeGame.secret?.[idx]
                      : codeGame.hintSlot === idx
                      ? codeGame.hintSymbol
                      : null;
                    const sym = CODE_SYMBOLS.find((s) => s.id === symId);

                    return (
                      <div
                        key={idx}
                        className={`w-11 h-12 rounded-xl border-2 flex items-center justify-center shadow-inner transition ${
                          isWon
                            ? 'bg-emerald-500/25 border-emerald-300 text-xl'
                            : sym
                            ? 'bg-amber-400/25 border-amber-300 text-xl'
                            : 'bg-black/45 border-amber-400/45 text-amber-300/80 text-sm'
                        }`}
                      >
                        {sym ? sym.emoji : isWon ? '🔓' : '🔒'}
                      </div>
                    );
                  })}
                </div>
              )}

              {codeGame.status === 'idle' && (
                <div className="text-center space-y-3 py-2">
                  <div className="text-3xl">🔐💎👑</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-md mx-auto">
                    <button
                      type="button"
                      onClick={() => handleStartCodeGame('normal')}
                      className="p-3 rounded-2xl bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-red-950 font-bold text-xs shadow-lg border border-amber-200 cursor-pointer transition hover:scale-103"
                    >
                      <div className="text-sm">🔓 Chuẩn (4 Ô • 840 Mã)</div>
                      <div className="text-[10px] opacity-85 mt-0.5">+14 đến +20 Xu • Có 1 gợi ý</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartCodeGame('iq')}
                      className="p-3 rounded-2xl bg-gradient-to-b from-rose-600 to-red-700 hover:from-rose-500 hover:to-red-600 text-white font-bold text-xs shadow-lg border border-amber-300/70 cursor-pointer transition hover:scale-103"
                    >
                      <div className="text-sm">🧠 Siêu IQ (5 Ô • 2.520 Mã)</div>
                      <div className="text-[10px] text-amber-200 mt-0.5">+32 Xu, +28 EXP, +1 Tưới • Không gợi ý</div>
                    </button>
                  </div>
                </div>
              )}

              {codeGame.status !== 'idle' && (
                <div className="space-y-3">
                  {/* Lịch sử các lần đoán đồng bộ 2 máy + Đèn LED Logic */}
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                    {(codeGame.attempts || []).length === 0 ? (
                      <div className="p-3 rounded-xl bg-black/25 border border-dashed border-amber-400/35 text-center text-[11px] text-amber-100/75">
                        Chọn {activeCodeMode.slots} biểu tượng khác nhau bên dưới để mở khóa rương ✨
                      </div>
                    ) : (
                      (codeGame.attempts || []).map((att, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-black/35 border border-amber-400/25"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold text-amber-300/75 w-4">#{idx + 1}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 truncate max-w-[68px]">
                              {att.by === 'boy' ? '👑' : '🎀'} {att.byName}
                            </span>
                            <div className="flex items-center gap-1">
                              {(att.guess || []).map((symId, sIdx) => {
                                const sym = CODE_SYMBOLS.find((s) => s.id === symId);
                                return (
                                  <span
                                    key={sIdx}
                                    className={`w-7 h-7 rounded-lg border flex items-center justify-center text-sm ${sym?.chipBg || 'bg-white'}`}
                                  >
                                    {sym?.emoji || '?'}
                                  </span>
                                );
                              })}
                            </div>
                          </div>

                          {/* Đèn LED Logic Mastermind */}
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1">
                              {Array.from({ length: att.exact || 0 }).map((_, d) => (
                                <span key={`g-${d}`} className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                              ))}
                              {Array.from({ length: att.near || 0 }).map((_, d) => (
                                <span key={`y-${d}`} className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_6px_#fbbf24]" />
                              ))}
                              {Array.from({
                                length: Math.max(0, activeCodeMode.slots - (att.exact || 0) - (att.near || 0)),
                              }).map((_, d) => (
                                <span key={`n-${d}`} className="w-2.5 h-2.5 rounded-full bg-white/15" />
                              ))}
                            </div>
                            <span className="text-[10px] font-bold text-amber-100/90 tabular-nums">
                              🟢{att.exact} 🟡{att.near}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Thanh đánh dấu loại trừ IQ & Khay chọn */}
                  {codeGame.status === 'playing' && (
                    <div className="p-3 rounded-2xl bg-black/35 border border-amber-400/40 space-y-2.5">
                      {/* Bảng nháp loại trừ IQ */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="text-[10px] text-amber-200/80 font-semibold mr-0.5">Nháp IQ:</span>
                          {CODE_SYMBOLS.map((sym) => {
                            const note = codeNotes[sym.id];
                            return (
                              <button
                                key={`n-${sym.id}`}
                                type="button"
                                onClick={() => handleCycleCodeNote(sym.id)}
                                title="Chạm đánh dấu Loại (✕) hoặc Chắc chắn (✓)"
                                className={`px-1.5 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                  note === 'out'
                                    ? 'bg-red-950/90 border-red-500/60 text-red-300 opacity-55 line-through'
                                    : note === 'sure'
                                    ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200'
                                    : 'bg-white/10 border-white/15 text-amber-100/85 hover:bg-white/20'
                                }`}
                              >
                                {sym.emoji}
                                {note === 'out' ? '✕' : note === 'sure' ? '✓' : ''}
                              </button>
                            );
                          })}
                        </div>

                        {activeCodeMode.allowHint && typeof codeGame.hintSlot !== 'number' && (
                          <button
                            type="button"
                            onClick={handleUseCodeHint}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-400/20 border border-sky-300/50 hover:bg-sky-400/30 text-sky-200 text-[10px] font-bold cursor-pointer"
                          >
                            <Lightbulb className="w-3 h-3 text-amber-300" />
                            <span>Soi 1 ô</span>
                          </button>
                        )}
                      </div>

                      {/* Các ô khóa đang lắp */}
                      <div className={`grid gap-2 mx-auto ${activeCodeMode.slots === 5 ? 'grid-cols-5 max-w-sm' : 'grid-cols-4 max-w-xs'}`}>
                        {Array.from({ length: activeCodeMode.slots }).map((_, slotIdx) => {
                          const symId = codeDraft[slotIdx];
                          const sym = CODE_SYMBOLS.find((s) => s.id === symId);
                          const isHintedSlot = codeGame.hintSlot === slotIdx;
                          return (
                            <button
                              key={slotIdx}
                              type="button"
                              onClick={() => handleClearCodeSlot(slotIdx)}
                              className={`h-12 sm:h-13 rounded-xl border-2 flex flex-col items-center justify-center transition cursor-pointer ${
                                sym
                                  ? `${sym.chipBg} shadow-md hover:scale-95`
                                  : isHintedSlot
                                  ? 'bg-sky-500/20 border-dashed border-sky-300 text-sky-200'
                                  : 'bg-black/40 border-dashed border-amber-400/45 text-amber-200/70'
                              }`}
                            >
                              {sym ? (
                                <span className="text-xl">{sym.emoji}</span>
                              ) : (
                                <span className="text-[10px] font-bold">
                                  {isHintedSlot
                                    ? CODE_SYMBOLS.find((s) => s.id === codeGame.hintSymbol)?.emoji
                                    : `#${slotIdx + 1}`}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Bảng 7 biểu tượng để chọn */}
                      <div className="grid grid-cols-7 gap-1">
                        {CODE_SYMBOLS.map((sym) => {
                          const selected = codeDraft.slice(0, activeCodeMode.slots).includes(sym.id);
                          const ruledOut = codeNotes[sym.id] === 'out';
                          return (
                            <button
                              key={sym.id}
                              type="button"
                              onClick={() => handlePickCodeSymbol(sym.id)}
                              className={`py-2 px-0.5 rounded-xl border text-center transition cursor-pointer ${
                                selected
                                  ? 'bg-amber-400 border-yellow-200 text-red-950 shadow-inner scale-95 ring-2 ring-yellow-200/60'
                                  : ruledOut
                                  ? 'bg-black/40 border-white/10 opacity-45'
                                  : `${sym.chipBg} hover:scale-105 shadow-xs`
                              }`}
                            >
                              <div className="text-lg sm:text-xl leading-none">{sym.emoji}</div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-center gap-2 pt-0.5">
                        {codeDraft.some(Boolean) && (
                          <button
                            type="button"
                            onClick={() => setCodeDraft(Array(activeCodeMode.slots).fill(null))}
                            className="px-3.5 py-1.5 rounded-full border border-amber-300/40 text-xs font-semibold text-amber-100 hover:bg-white/10 cursor-pointer"
                          >
                            Xóa chọn
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={Array.from({ length: activeCodeMode.slots }, (_, i) => codeDraft[i]).some((s) => !s)}
                          onClick={handleSubmitCodeGuess}
                          className="px-6 py-2 rounded-full bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-red-950 text-xs font-extrabold shadow-lg disabled:opacity-40 cursor-pointer hover:scale-105 transition"
                        >
                          🔓 Mở Khóa Rương!
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Kết quả Thắng / Thua */}
                  {(codeGame.status === 'won' || codeGame.status === 'lost') && (
                    <div
                      className={`p-3.5 rounded-2xl border text-center space-y-2.5 ${
                        codeGame.status === 'won'
                          ? 'bg-emerald-500/20 border-emerald-300/60'
                          : 'bg-rose-500/20 border-rose-300/60'
                      }`}
                    >
                      <p className="text-xs font-bold text-amber-100">
                        {codeGame.status === 'won'
                          ? `🎉 Phá khóa ${activeCodeMode.label} sau ${codeGame.attempts?.length || 0} lượt! ${
                              codeGame.rewardGranted
                                ? activeCodeMode.id === 'iq'
                                  ? '(+32 Xu, +28 EXP & +1 Tưới!)'
                                  : (codeGame.attempts?.length || 0) <= 4
                                  ? '(+20 Xu, +16 EXP & +1 Tưới!)'
                                  : '(+14 Xu & +10 EXP!)'
                                : '(Đã nhận đủ 2 ván thưởng Xu hôm nay)'
                            }`
                          : `🔐 Hết ${activeCodeMode.maxAttempts} lượt! Thử lại ngay nào!`}
                      </p>

                      <div className="flex items-center justify-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleStartCodeGame('normal')}
                          className="px-4 py-1.5 rounded-full bg-amber-400 text-red-950 text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                        >
                          🔓 Chơi 4 Ô
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartCodeGame('iq')}
                          className="px-4 py-1.5 rounded-full bg-rose-600 text-white border border-amber-300/60 text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                        >
                          🧠 Chơi Siêu IQ 5 Ô
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="p-3 rounded-2xl border border-rose-200 bg-rose-50/40 flex items-center justify-between gap-2">
                <div>
                  <h5 className="font-bold text-xs text-slate-800">🌿 Cân Bằng ≥75% • +15 Xu</h5>
                  <p className="text-[11px] text-slate-500">💧{currentStats.water}% ☀️{currentStats.sun}% ✨{currentStats.nutrient}%</p>
                </div>
                <button
                  type="button"
                  disabled={!isGardenBalancedReady || todayCoop.balanced_garden?.claimed}
                  onClick={() =>
                    handleClaimAutoCoop('balanced_garden', 'Vườn Đào Cân Bằng', isGardenBalancedReady, 15, 20, { water: 1 })
                  }
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1 ${
                    todayCoop.balanced_garden?.claimed
                      ? 'bg-emerald-100 text-emerald-700'
                      : isGardenBalancedReady
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow cursor-pointer'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{todayCoop.balanced_garden?.claimed ? 'Đã nhận' : isGardenBalancedReady ? 'Nhận' : 'Chưa đủ'}</span>
                </button>
              </div>

              <div className="p-3 rounded-2xl border border-rose-200 bg-rose-50/40 flex items-center justify-between gap-2">
                <div>
                  <h5 className="font-bold text-xs text-slate-800">💕 Cùng Chăm Đào • +15 Xu</h5>
                  <p className="text-[11px] text-slate-500">
                    {myTotalActionsToday > 0 ? '✅ Bạn' : '⏳ Bạn'} • {partnerTotalActionsToday > 0 ? `✅ ${partnerName}` : `⏳ ${partnerName}`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!isCoopSynergy || todayCoop.coop_care?.claimed}
                  onClick={() =>
                    handleClaimAutoCoop('coop_care', 'Song Kiếm Hợp Bích', isCoopSynergy, 15, 18, { nutrient: 1 })
                  }
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1 ${
                    todayCoop.coop_care?.claimed
                      ? 'bg-emerald-100 text-emerald-700'
                      : isCoopSynergy
                      ? 'bg-gradient-to-r from-red-600 to-rose-500 text-white shadow cursor-pointer'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{todayCoop.coop_care?.claimed ? 'Đã nhận' : isCoopSynergy ? 'Nhận' : 'Chờ 2 người'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
