import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import {
  Droplets, Sun, Sparkles, RotateCcw, Heart, Music,
  ShoppingBag, Trophy, Flame,
  Clock, CheckCircle2, RefreshCw, Play, Lock,
  ShoppingCart, Package, Gift, Zap, Lightbulb, KeyRound, X, Trash2,
  Bell, Bookmark, Download, Send, Gamepad2, ArrowLeft
} from 'lucide-react';
import { useCouple } from '../context/CoupleContext';
import { syncPushGameState, syncPullGameState, subscribeToGame, syncSendMessage } from '../utils/cloudSync';
import { playNotificationChime, sendLocalNotification } from '../utils/notificationService';
import { QUIZ_BY_ID, QUIZ_EXAM_COUNT, QUIZ_TOPICS, generateQuizDeck } from '../data/quizBank';
import { createRealFireworksController, playRealFireworkSound } from '../utils/realFireworks';
import PeachTree3DScene from './PeachTree3DScene';
import OAnQuan3DScene from './OAnQuan3DScene';
import {
  createDefaultOAnQuanState,
  createInitialOAnQuanBoard,
  computePlayerTotalPoints,
  simulateOAnQuanMove,
  getPlayerHomeIndices,
} from '../utils/oanquanGame';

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
  { id: 'clay', name: 'Đất Nung Mộc', tier: 'Cơ bản', shape: 'classic', finish: 'matte', pattern: 'plain', seal: 'Phúc', price: 0, primary: '#c2410c', secondary: '#7c2d12', rim: '#fdba74', badge: '🪴' },
  { id: 'red', name: 'Gốm Đỏ Trống Hội', tier: 'Tết', shape: 'drum', finish: 'glazed', pattern: 'carved', seal: 'Xuân', price: 60, primary: '#dc2626', secondary: '#991b1b', rim: '#facc15', badge: '🧧' },
  { id: 'terracotta_carved', name: 'Sa Thạch Chạm Vân', tier: 'Nghệ nhân', shape: 'urn', finish: 'stone', pattern: 'carved', seal: 'An', price: 85, primary: '#b45309', secondary: '#78350f', rim: '#fde68a', badge: '🏺' },
  { id: 'jade', name: 'Ngọc Bích Lục Giác', tier: 'Quý phái', shape: 'hex', finish: 'jade', pattern: 'marble', seal: 'Lộc', price: 110, primary: '#10b981', secondary: '#047857', rim: '#d1fae5', badge: '🎍' },
  { id: 'bamboo_lacquer', name: 'Sơn Mài Khảm Trai', tier: 'Thủ công', shape: 'footed', finish: 'lacquer', pattern: 'lacquer', seal: 'Hỷ', price: 130, primary: '#3b0764', secondary: '#1e1b4b', rim: '#fbbf24', badge: '🐚' },
  { id: 'porcelain', name: 'Sứ Hoa Đào Bát Tràng', tier: 'Gốm sứ', shape: 'vase', finish: 'porcelain', pattern: 'floral', seal: 'Đào', price: 150, primary: '#fb7185', secondary: '#be123c', rim: '#fdf2f8', badge: '🌸' },
  { id: 'blue_porcelain', name: 'Sứ Thanh Hoa Men Lam', tier: 'Cổ điển', shape: 'hex', finish: 'porcelain', pattern: 'floral', seal: 'Thọ', price: 175, primary: '#eff6ff', secondary: '#1d4ed8', rim: '#60a5fa', badge: '🫐' },
  { id: 'bronze', name: 'Đỉnh Đồng Tam Túc', tier: 'Cổ vật', shape: 'tripod', finish: 'bronze', pattern: 'carved', seal: 'Đỉnh', price: 200, primary: '#92400e', secondary: '#451a03', rim: '#f59e0b', badge: '⚜️' },
  { id: 'gold', name: 'Hoàng Kim Phú Quý', tier: 'Thượng hạng', shape: 'urn', finish: 'gold', pattern: 'carved', seal: 'Phú', price: 230, primary: '#f59e0b', secondary: '#b45309', rim: '#fef08a', badge: '👑' },
  { id: 'crystal', name: 'Pha Lê Hồng Ngọc', tier: 'Pha lê 3D', shape: 'faceted', finish: 'crystal', pattern: 'gem', seal: 'Yêu', price: 265, primary: '#ec4899', secondary: '#9d174d', rim: '#fbcfe8', badge: '💎' },
  { id: 'obsidian_gold', name: 'Hắc Thạch Dát Vàng', tier: 'Sang trọng', shape: 'hex', finish: 'obsidian', pattern: 'lacquer', seal: 'Quý', price: 295, primary: '#1e293b', secondary: '#090d16', rim: '#facc15', badge: '🖤' },
  { id: 'sapphire_crystal', name: 'Pha Lê Lam Ngọc', tier: 'Pha lê 3D', shape: 'faceted', finish: 'crystal', pattern: 'gem', seal: 'Ngọc', price: 320, primary: '#0284c7', secondary: '#0c4a6e', rim: '#bae6fd', badge: '💠' },
  { id: 'lotus_marble', name: 'Cẩm Thạch Đài Sen', tier: 'Đài sen', shape: 'lotus', finish: 'marble', pattern: 'marble', seal: 'Sen', price: 350, primary: '#fdf2f8', secondary: '#db2777', rim: '#f9a8d4', badge: '🪷' },
  { id: 'royal', name: 'Long Phụng Đế Vương', tier: 'Hoàng gia', shape: 'imperial', finish: 'imperial', pattern: 'carved', seal: 'Vương', price: 390, primary: '#991b1b', secondary: '#450a0a', rim: '#fde047', badge: '🐉' },
  { id: 'celestial_jade', name: 'Phỉ Thúy Đài Sen Vàng', tier: 'Tuyệt phẩm', shape: 'lotus', finish: 'jade', pattern: 'marble', seal: 'Tiên', price: 440, primary: '#059669', secondary: '#064e3b', rim: '#fde047', badge: '🌿' },
  { id: 'aurora_diamond', name: 'Kim Cương Thất Sắc', tier: 'Huyền thoại', shape: 'diamond', finish: 'diamond', pattern: 'gem', seal: 'Tình', price: 520, primary: '#c084fc', secondary: '#4338ca', rim: '#e0f2fe', badge: '✨' },
  { id: 'celadon_pine', name: 'Men Rạn Cổ Thanh Tùng', tier: 'Cổ ngoạn', shape: 'vase', finish: 'porcelain', pattern: 'celadon', seal: 'Tùng', price: 190, primary: '#d1fae5', secondary: '#0f766e', rim: '#99f6e4', badge: '🍵' },
  { id: 'crimson_marble', name: 'Cẩm Thạch Vân Huyết', tier: 'Quý hiếm', shape: 'urn', finish: 'marble', pattern: 'marble', seal: 'Vận', price: 245, primary: '#e11d48', secondary: '#4c0519', rim: '#fde047', badge: '🍁' },
  { id: 'nine_dragon_gold', name: 'Chạm Khắc Cửu Long', tier: 'Đế vương', shape: 'imperial', finish: 'gold', pattern: 'dragon', seal: 'Long', price: 310, primary: '#eab308', secondary: '#713f12', rim: '#fef08a', badge: '🐲' },
  { id: 'amethyst_crystal', name: 'Pha Lê Tím Hoàng Gia', tier: 'Pha lê 3D', shape: 'faceted', finish: 'crystal', pattern: 'gem', seal: 'Mộng', price: 360, primary: '#9333ea', secondary: '#3b0764', rim: '#e9d5ff', badge: '🔮' },
  { id: 'amber_glass', name: 'Lưu Ly Hổ Phách', tier: 'Thượng phẩm', shape: 'lotus', finish: 'crystal', pattern: 'carved', seal: 'Tâm', price: 410, primary: '#f97316', secondary: '#7c2d12', rim: '#fed7aa', badge: '🧡' },
  { id: 'platinum_swan', name: 'Bạch Kim Thiên Nga', tier: 'Tuyệt tác', shape: 'diamond', finish: 'diamond', pattern: 'dragon', seal: 'Vĩnh', price: 480, primary: '#e2e8f0', secondary: '#334155', rim: '#fef08a', badge: '🦢' },
];

function PotMiniPreview3D({ pot, size = 56 }) {
  const gradId = `potg-${pot.id}`;
  const rimId = `potr-${pot.id}`;
  const shineId = `pots-${pot.id}`;
  const isLotus = pot.shape === 'lotus';
  const isTripod = pot.shape === 'tripod';
  const isFaceted = pot.shape === 'faceted' || pot.shape === 'diamond';
  const isHex = pot.shape === 'hex';
  const hasHandles = pot.shape === 'urn' || pot.shape === 'tripod' || pot.shape === 'imperial';
  const hasFeet = pot.shape === 'footed' || pot.shape === 'imperial' || pot.shape === 'hex';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="mx-auto drop-shadow-[0_6px_10px_rgba(15,23,42,0.16)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="15%" y1="10%" x2="88%" y2="95%">
          <stop offset="0%" stopColor={pot.rim} stopOpacity="0.95" />
          <stop offset="32%" stopColor={pot.primary} />
          <stop offset="100%" stopColor={pot.secondary} />
        </linearGradient>
        <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={pot.secondary} />
          <stop offset="45%" stopColor={pot.rim} />
          <stop offset="100%" stopColor={pot.secondary} />
        </linearGradient>
        <linearGradient id={shineId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="60%" stopColor="#ffffff" stopOpacity="0.05" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Bóng đổ & Đĩa lót đẳng cấp dưới chân chậu */}
      <ellipse cx="32" cy="57.5" rx="20" ry="3.8" fill="rgba(15,23,42,0.22)" />
      {pot.price > 0 && (
        <ellipse cx="32" cy="55.2" rx="18" ry="3.2" fill={pot.secondary} stroke={pot.rim} strokeWidth="1" />
      )}

      {/* Tai quai 2 bên (Đỉnh / Lư / Đế Vương) */}
      {hasHandles && (
        <g fill="none" stroke={pot.rim} strokeWidth="2.8" strokeLinecap="round">
          <path d={isTripod ? 'M16 20 C10 12, 16 10, 19 18' : 'M15 24 C8 25, 8 36, 16 37'} />
          <path d={isTripod ? 'M48 20 C54 12, 48 10, 45 18' : 'M49 24 C56 25, 56 36, 48 37'} />
        </g>
      )}

      {/* Chân đế 3D */}
      {isTripod && (
        <g fill={pot.secondary} stroke={pot.rim} strokeWidth="0.9">
          <path d="M19 44 L16 55 L21 55 L23 45 Z" />
          <path d="M30 45 L30 56 L34 56 L34 45 Z" />
          <path d="M45 44 L48 55 L43 55 L41 45 Z" />
        </g>
      )}
      {hasFeet && (
        <g fill={pot.secondary} stroke={pot.rim} strokeWidth="0.9">
          <rect x="17" y="48" width="5" height="6" rx="2" />
          <rect x="42" y="48" width="5" height="6" rx="2" />
        </g>
      )}
      {!isTripod && !hasFeet && (
        <path d="M21 49 L43 49 L41 55 L23 55 Z" fill={pot.secondary} stroke={pot.rim} strokeWidth="0.8" />
      )}

      {/* Thân chậu theo dáng */}
      {isLotus ? (
        <g>
          <path d="M12 24 C10 38, 17 50, 32 51 C47 50, 54 38, 52 24 Z" fill={`url(#${gradId})`} stroke={pot.rim} strokeWidth="1" />
          <path d="M12 24 Q19 42 25 49 Q18 33 17 22 Z" fill={pot.primary} stroke={pot.rim} strokeWidth="0.9" />
          <path d="M52 24 Q45 42 39 49 Q46 33 47 22 Z" fill={pot.primary} stroke={pot.rim} strokeWidth="0.9" />
          <path d="M23 22 Q32 45 32 51 Q32 45 41 22 Q32 28 23 22 Z" fill={`url(#${gradId})`} stroke={pot.rim} strokeWidth="1" />
        </g>
      ) : isFaceted ? (
        <g>
          <polygon points="14,20 50,20 44,49 20,49" fill={`url(#${gradId})`} stroke={pot.rim} strokeWidth="1.1" />
          <polygon points="14,20 26,20 28,49 20,49" fill={`url(#${shineId})`} />
          <polygon points="26,20 38,20 36,49 28,49" fill="rgba(255,255,255,0.16)" stroke={pot.rim} strokeWidth="0.6" />
          <line x1="14" y1="33" x2="50" y2="33" stroke={pot.rim} strokeWidth="0.7" strokeOpacity="0.6" />
        </g>
      ) : isHex ? (
        <g>
          <polygon points="13,20 51,20 44,50 20,50" fill={`url(#${gradId})`} stroke={pot.rim} strokeWidth="1.1" />
          <line x1="25" y1="20" x2="27" y2="50" stroke={pot.rim} strokeWidth="1" strokeOpacity="0.8" />
          <line x1="39" y1="20" x2="37" y2="50" stroke={pot.rim} strokeWidth="1" strokeOpacity="0.8" />
          <path d="M16 22 L24 22 L26 48 L20 48 Z" fill={`url(#${shineId})`} />
        </g>
      ) : (
        <g>
          <path
            d={
              pot.shape === 'drum' || pot.shape === 'vase'
                ? 'M16 20 C11 28, 11 40, 20 50 L44 50 C53 40, 53 28, 48 20 Z'
                : 'M14 20 C14 34, 17 44, 21 50 L43 50 C47 44, 50 34, 50 20 Z'
            }
            fill={`url(#${gradId})`}
            stroke={pot.rim}
            strokeWidth="0.9"
          />
          <path d="M17 22 C15 32, 17 42, 22 48 L27 48 C23 41, 22 31, 23 22 Z" fill={`url(#${shineId})`} />
        </g>
      )}

      {/* Miệng chậu 3D + Chuỗi hạt ngọc viền cổ */}
      <ellipse cx="32" cy="19.5" rx="19.5" ry="4.5" fill={pot.secondary} stroke={pot.rim} strokeWidth="1.4" />
      <ellipse cx="32" cy="19.5" rx="16.5" ry="2.8" fill="#3b2314" />
      <path d="M12.5 19.5 A19.5 4.5 0 0 0 51.5 19.5" fill="none" stroke={`url(#${rimId})`} strokeWidth="2.4" />
      {pot.price >= 110 && (
        <g fill={pot.rim}>
          {[18, 22, 26, 30, 34, 38, 42, 46].map((bx) => (
            <circle key={bx} cx={bx} cy="24.2" r="1.15" />
          ))}
        </g>
      )}

      {/* Huy hiệu nổi giữa thân & nạm đá quý 2 bên */}
      {pot.price >= 200 && (
        <g fill={pot.rim} stroke={pot.secondary} strokeWidth="0.6">
          <polygon points="21,34 23,32 25,34 23,36" />
          <polygon points="39,34 41,32 43,34 41,36" />
        </g>
      )}
      <circle cx="32" cy="35" r="6" fill={pot.rim} stroke={pot.secondary} strokeWidth="1" />
      <text x="32" y="37.2" textAnchor="middle" fontSize="6.2" fontWeight="800" fill={pot.secondary}>
        {pot.seal?.slice(0, 1) || '★'}
      </text>
    </svg>
  );
}

const STAND_STYLES = [
  { id: 'wood_classic', name: 'Đôn Gỗ Gụ Lụa Đỏ', tier: 'Cơ bản', shape: 'round', finish: 'wood', price: 0, baseColor: '#5c2d16', trimColor: '#facc15', clothColor: '#b91c1c', badge: '🪵' },
  { id: 'bamboo_mat', name: 'Đôn Tre Đan Chiếu Hoa', tier: 'Mộc mạc', shape: 'octagon', finish: 'bamboo', price: 75, baseColor: '#a16207', trimColor: '#fde68a', clothColor: '#15803d', badge: '🎋' },
  { id: 'lacquer_red', name: 'Kỷ Sơn Mài Thếp Vàng', tier: 'Tết cổ', shape: 'footed', finish: 'lacquer', price: 120, baseColor: '#7f1d1d', trimColor: '#fbbf24', clothColor: '#fef08a', badge: '🏮' },
  { id: 'rosewood_carved', name: 'Đôn Trắc Chạm Tứ Quý', tier: 'Nghệ nhân', shape: 'hex_tiered', finish: 'wood', price: 165, baseColor: '#3b150d', trimColor: '#f59e0b', clothColor: '#be123c', badge: '🪑' },
  { id: 'white_marble', name: 'Đài Đá Cẩm Thạch Trắng', tier: 'Quý phái', shape: 'tiered', finish: 'marble', price: 210, baseColor: '#f1f5f9', trimColor: '#eab308', clothColor: '#fbcfe8', badge: '🏛️' },
  { id: 'jade_lotus', name: 'Đài Sen Ngọc Bích', tier: 'Thanh tao', shape: 'lotus', finish: 'jade', price: 260, baseColor: '#047857', trimColor: '#fde047', clothColor: '#d1fae5', badge: '🪷' },
  { id: 'obsidian_gold', name: 'Đôn Hắc Thạch Viền Vàng', tier: 'Sang trọng', shape: 'octagon', finish: 'obsidian', price: 320, baseColor: '#0f172a', trimColor: '#facc15', clothColor: '#7c2d12', badge: '🖤' },
  { id: 'imperial_throne', name: 'Bệ Rồng Hoàng Kim', tier: 'Hoàng gia', shape: 'imperial', finish: 'gold', price: 390, baseColor: '#991b1b', trimColor: '#fde047', clothColor: '#f59e0b', badge: '👑' },
  { id: 'crystal_aurora', name: 'Đài Pha Lê Ánh Sao', tier: 'Huyền thoại', shape: 'crystal', finish: 'crystal', price: 460, baseColor: '#c084fc', trimColor: '#bae6fd', clothColor: '#fbcfe8', badge: '💎' },
];

function StandMiniPreview3D({ stand, size = 56 }) {
  const gradId = `stg-${stand.id}`;
  const isFooted = stand.shape === 'footed' || stand.shape === 'hex_tiered';
  const isLotus = stand.shape === 'lotus';
  const isImperial = stand.shape === 'imperial';

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="mx-auto drop-shadow-[0_6px_10px_rgba(15,23,42,0.16)]" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={stand.trimColor} stopOpacity="0.8" />
          <stop offset="35%" stopColor={stand.baseColor} />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="54" rx="26" ry="5" fill="rgba(15,23,42,0.18)" />
      {isFooted && (
        <g fill={stand.baseColor} stroke={stand.trimColor} strokeWidth="0.9">
          <path d="M12 39 L10 52 L16 52 L18 40 Z" />
          <path d="M46 40 L48 52 L54 52 L52 39 Z" />
        </g>
      )}
      {isLotus ? (
        <g>
          <path d="M6 42 Q18 52 32 52 Q46 52 58 42 L52 33 L12 33 Z" fill={`url(#${gradId})`} stroke={stand.trimColor} strokeWidth="1" />
          {[14, 23, 32, 41, 50].map((lx) => (
            <path key={lx} d={`M${lx - 5} 43 Q${lx} 32 ${lx + 5} 43 Z`} fill={stand.baseColor} stroke={stand.trimColor} strokeWidth="0.9" />
          ))}
        </g>
      ) : (
        <g>
          {isImperial && <rect x="6" y="42" width="52" height="8" rx="3" fill={stand.baseColor} stroke={stand.trimColor} strokeWidth="1" />}
          <path d="M8 32 L56 32 L52 44 L12 44 Z" fill={`url(#${gradId})`} stroke={stand.trimColor} strokeWidth="1.1" />
        </g>
      )}
      <ellipse cx="32" cy="31.5" rx="25" ry="7.5" fill={stand.baseColor} stroke={stand.trimColor} strokeWidth="1.5" />
      <ellipse cx="32" cy="31" rx="19" ry="5" fill={stand.clothColor} stroke={stand.trimColor} strokeWidth="1" />
    </svg>
  );
}

const DECOR_ITEMS = [
  { id: 'lantern', name: 'Đèn Lồng Đỏ', price: 35, maxPlace: 4, expBonusPct: 2, icon: '🏮' },
  { id: 'lixi', name: 'Bao Lì Xì Vàng', price: 45, maxPlace: 4, expBonusPct: 3, icon: '🧧' },
  { id: 'firecracker', name: 'Dây Pháo Đỏ', price: 65, maxPlace: 2, expBonusPct: 4, icon: '🧨' },
  { id: 'charm', name: 'Chuông Gió Tim', price: 80, maxPlace: 2, expBonusPct: 5, icon: '🎐' },
  { id: 'fairy_warm', name: 'Dây Đèn Nháy Vàng Ấm', price: 90, maxPlace: 2, expBonusPct: 8, icon: '💡' },
  { id: 'butterfly', name: 'Bướm Xuân Bay', price: 95, maxPlace: 3, expBonusPct: 6, icon: '🦋' },
  { id: 'bird', name: 'Chim Én Mùa Xuân', price: 110, maxPlace: 2, expBonusPct: 7, icon: '🕊️' },
  { id: 'peach_koi', name: 'Cá Chép Vàng Tài Lộc', price: 125, maxPlace: 2, expBonusPct: 8, icon: '🎏' },
  { id: 'flower_ring', name: 'Vòng Hoa Đào Sáng', price: 130, maxPlace: 2, expBonusPct: 8, icon: '💐' },
  { id: 'fairy_rainbow', name: 'Dây Đèn Nháy Ngũ Sắc', price: 135, maxPlace: 2, expBonusPct: 11, icon: '🌈' },
  { id: 'gold_bar', name: 'Thỏi Vàng Tài Lộc', price: 140, maxPlace: 2, expBonusPct: 6, icon: '🪙' },
  { id: 'love_lock', name: 'Ổ Khóa Tình Yêu Vàng', price: 145, maxPlace: 2, expBonusPct: 9, icon: '🔐' },
  { id: 'couple_tag', name: 'Thẻ Gỗ Khắc Tên', price: 150, maxPlace: 1, expBonusPct: 10, icon: '💑' },
  { id: 'mini_pagoda', name: 'Đèn Lồng Tháp Ngọc', price: 155, maxPlace: 2, expBonusPct: 10, icon: '🏯' },
  { id: 'lucky_coin', name: 'Tiền Cổ Ngũ Đế', price: 165, maxPlace: 2, expBonusPct: 8, icon: '🧿' },
  { id: 'fairy_star', name: 'Rèm Đèn Nháy Ngôi Sao', price: 175, maxPlace: 1, expBonusPct: 14, icon: '🌠' },
  { id: 'starlight', name: 'Đèn Đom Đóm Tán Cây', price: 180, maxPlace: 1, expBonusPct: 12, icon: '✨' },
  { id: 'couple_cats', name: 'Tượng Đôi Mèo Thần Tài', price: 195, maxPlace: 1, expBonusPct: 13, icon: '🐱' },
  { id: 'stone_lantern', name: 'Đèn Đá Sân Vườn Nhật', price: 210, maxPlace: 1, expBonusPct: 14, icon: '⛩️' },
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
    id: 'sunset_river',
    name: 'Hoàng Hôn Bến Xuân',
    price: 180,
    badge: '🌇',
    containerClass: 'from-amber-200/90 via-rose-100 to-orange-100/90',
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
    id: 'starry_galaxy',
    name: 'Đêm Ngân Hà Lung Linh',
    price: 210,
    badge: '🌌',
    containerClass: 'from-[#090d2c] via-[#1b1145] to-[#0f172a]',
    darkText: true,
  },
  {
    id: 'bamboo_courtyard',
    name: 'Hiên Trà Trúc Xanh',
    price: 230,
    badge: '🎋',
    containerClass: 'from-emerald-100/90 via-teal-50 to-amber-50/80',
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
  {
    id: 'royal_wedding',
    name: 'Lễ Đường Hoa Hồng Đôi',
    price: 280,
    badge: '💒',
    containerClass: 'from-[#3b0722] via-[#5c0a31] to-[#230414]',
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

const STREAK_MILESTONES = [
  { days: 3, coins: 15, exp: 15 },
  { days: 7, coins: 35, exp: 35 },
  { days: 14, coins: 70, exp: 60 },
  { days: 27, coins: 150, exp: 120 },
];

function getPreviousDateStr(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function advanceCareStreak(prevStreak = {}, todayStr) {
  const lastDate = prevStreak?.lastDate || '';
  const claimed = Array.isArray(prevStreak?.claimedMilestones) ? [...prevStreak.claimedMilestones] : [];
  if (lastDate === todayStr) {
    return { nextStreak: { count: Math.max(1, prevStreak?.count || 1), lastDate, claimedMilestones: claimed }, milestoneHit: null };
  }
  const yesterdayStr = getPreviousDateStr(todayStr);
  const nextCount = lastDate === yesterdayStr ? (prevStreak?.count || 0) + 1 : 1;
  let milestoneHit = null;
  for (const m of STREAK_MILESTONES) {
    if (nextCount >= m.days && !claimed.includes(m.days)) {
      claimed.push(m.days);
      milestoneHit = m;
      break;
    }
  }
  return {
    nextStreak: { count: nextCount, lastDate: todayStr, claimedMilestones: claimed },
    milestoneHit,
  };
}

function appendGardenLog(prevLogs = [], actor, text) {
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const entry = { id: `log_${Date.now()}`, actor, text, time: hhmm };
  return [entry, ...(Array.isArray(prevLogs) ? prevLogs : [])].slice(0, 6);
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
  { stage: 1, pairs: 4, cols: 4, seconds: 24, peekMs: 2200, maxMistakes: 6, swapStreak: 0, hasClock: false, hasBomb: false, hardIcons: false, label: 'Màn 1 • Khởi Động' },
  { stage: 2, pairs: 6, cols: 4, seconds: 34, peekMs: 2400, maxMistakes: 7, swapStreak: 0, hasClock: false, hasBomb: false, hardIcons: false, label: 'Màn 2 • Nhịp Xuân' },
  { stage: 3, pairs: 8, cols: 4, seconds: 42, peekMs: 2400, maxMistakes: 8, swapStreak: 0, hasClock: true, hasBomb: false, hardIcons: false, label: 'Màn 3 • Đồng Hồ' },
  { stage: 4, pairs: 10, cols: 5, seconds: 54, peekMs: 2500, maxMistakes: 9, swapStreak: 3, hasClock: true, hasBomb: true, hardIcons: false, label: 'Màn 4 • Pháo Bẫy' },
  { stage: 5, pairs: 10, cols: 5, seconds: 46, peekMs: 2100, maxMistakes: 8, swapStreak: 2, hasClock: true, hasBomb: true, hardIcons: true, label: 'Màn 5 • Cao Thủ' },
  { stage: 6, pairs: 12, cols: 6, seconds: 58, peekMs: 2400, maxMistakes: 9, swapStreak: 2, hasClock: true, hasBomb: true, hardIcons: true, label: 'Màn 6 • Trùm Cuối' },
];

const MEMORY_ICON_EASY = ['🌸', '🧧', '🏮', '🎆', '🍊', '💖', '🧨', '🎋', '👑', '🎀', '🍀', '🦋'];
// Bộ icon đánh lừa thị giác cho màn cao & chế độ Siêu Khó
const MEMORY_ICON_HARD = ['🌸', '🌺', '💖', '💘', '🧧', '🏮', '🍀', '🌿', '💎', '💠', '👑', '🪙'];

const LIXI_CALLIGRAPHY = ['Phúc', 'Lộc', 'Thọ', 'An', 'Tài', 'Hỷ', 'Xuân', 'Yêu', 'Vinh', 'Hoa', 'Phú', 'Quý'];
const LIXI_POOL = [
  { kind: 'jackpot', text: '👑 Hoàng Kim +30đ', pts: 30, coins: 15, exp: 5 },
  { kind: 'wealth', text: '🧧 Thần Tài +16đ', pts: 16, coins: 10, exp: 4 },
  { kind: 'wealth', text: '🧧 Đại Cát +16đ', pts: 16, coins: 10, exp: 4 },
  { kind: 'peach', text: '🌸 +10đ & +1 Tưới 💧', pts: 10, coins: 6, exp: 3, addLimit: { water: 1 } },
  { kind: 'peach', text: '🌸 +10đ & +1 Nắng ☀️', pts: 10, coins: 6, exp: 3, addLimit: { sun: 1 } },
  { kind: 'peach', text: '🌸 +10đ & +1 Phân ✨', pts: 10, coins: 6, exp: 3, addLimit: { nutrient: 1 } },
  { kind: 'steal', text: '🥷 Cướp 8đ Đối Thủ!', pts: 6, stealPts: 8, coins: 6, exp: 4 },
  { kind: 'double', text: '⚡ Rút Thêm 1 Bao! +8đ', pts: 8, extraTurn: true, coins: 6, exp: 4 },
  { kind: 'shield', text: '🛡️ Khiên Chống Bom +5đ', pts: 5, grantShield: true, coins: 5, exp: 3 },
  { kind: 'shuffle', text: '🌀 Tráo Hết Bao! +6đ', pts: 6, shuffleRest: true, coins: 5, exp: 3 },
  { kind: 'bomb', text: '🧨 Pháo Xịt! -12đ', pts: -12, isBomb: true, coins: 0, exp: 1 },
  { kind: 'bomb', text: '🧨 Pháo Nổ! -12đ', pts: -12, isBomb: true, coins: 0, exp: 1 },
];
const LIXI_DARES = [
  '💋 Hình phạt ngọt: Gửi tin nhắn khen đối phương 3 điểm đáng yêu nhất!',
  '🎤 Hình phạt vui: Hát tặng người kia 1 câu nhạc Tết hoặc gửi voice!',
  '😘 Hình phạt hẹn hò: Bao người thắng 1 ly trà sữa / ôm thật chặt lần tới gặp!',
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
const WHACK_HARD_SECONDS = 30;
const WHACK_HARD_LIVES = 4;

const WHACK_ENTITIES = [
  { type: 'pest', name: 'Sâu Xanh', pts: 2, hp: 1, badge: '+2', weight: 30, minMs: 1080, maxMs: 1420 },
  { type: 'beetle', name: 'Bọ May Mắn', pts: 3, hp: 1, badge: '+3', weight: 21, minMs: 960, maxMs: 1280 },
  { type: 'armored', name: 'Sâu Giáp 2 Hit', pts: 8, hp: 2, badge: '🛡️x2', weight: 10, minMs: 1350, maxMs: 1680 },
  { type: 'lixi', name: 'Túi Lộc', pts: 4, hp: 1, badge: '+4', weight: 11, minMs: 880, maxMs: 1160 },
  { type: 'king', name: 'Sâu Chúa Vàng', pts: 7, hp: 1, badge: '+7', weight: 7, minMs: 740, maxMs: 980 },
  { type: 'clock', name: '+2 Giây', pts: 2, hp: 1, bonusTime: 2, badge: '+2s', weight: 6, minMs: 800, maxMs: 1040 },
  { type: 'lightning', name: 'Búa Sét x2', pts: 3, hp: 1, furyMs: 5000, badge: '⚡x2', weight: 5, minMs: 780, maxMs: 1020 },
  { type: 'bee', name: 'Ong Mật (Né!)', pts: -5, hp: 1, isHazard: true, badge: '🐝NÉ', weight: 5, minMs: 980, maxMs: 1260 },
  { type: 'bomb', name: 'Pháo Bẫy', pts: -6, hp: 1, isHazard: true, badge: '💣-6', weight: 5, minMs: 980, maxMs: 1260 },
];

function pickWhackEntity(mode = 'normal') {
  const isHard = mode === 'hard';
  const weights = WHACK_ENTITIES.map((e) => {
    if (!isHard) return e.weight;
    if (e.type === 'armored') return 16;
    if (e.type === 'bee') return 11;
    if (e.type === 'bomb') return 11;
    if (e.type === 'king') return 10;
    if (e.type === 'lightning') return 7;
    if (e.type === 'pest') return 20;
    return e.weight;
  });
  const totalWeight = weights.reduce((s, w) => s + w, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < WHACK_ENTITIES.length; i++) {
    r -= weights[i];
    if (r <= 0) return WHACK_ENTITIES[i];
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

function createMemoryStageDeck(stageNum, mode = 'normal') {
  const cfg = MEMORY_STAGES.find((s) => s.stage === stageNum) || MEMORY_STAGES[0];
  const isHardMode = mode === 'hard';
  const pool = isHardMode || cfg.hardIcons ? MEMORY_ICON_HARD : MEMORY_ICON_EASY;

  const specialCount = (cfg.hasClock ? 1 : 0) + (cfg.hasBomb ? 1 : 0);
  const normalPairsNeeded = Math.max(1, cfg.pairs - specialCount);
  const chosenSymbols = pool.slice(0, normalPairsNeeded);
  if (cfg.hasClock) chosenSymbols.push('⏱️');
  if (cfg.hasBomb) chosenSymbols.push('💣');

  const cards = [...chosenSymbols, ...chosenSymbols].map((symbol, idx) => ({
    id: idx,
    symbol,
    kind: symbol === '💣' ? 'bomb' : symbol === '⏱️' ? 'clock' : 'normal',
    matched: false,
  }));
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  const stageSeconds = isHardMode ? cfg.seconds : Math.round(cfg.seconds * 1.28);
  const maxMistakes = isHardMode ? cfg.maxMistakes : cfg.maxMistakes + 3;
  const peekMs = isHardMode ? Math.max(1700, cfg.peekMs - 400) : cfg.peekMs + 400;
  const swapThreshold = isHardMode ? (cfg.stage >= 3 ? Math.min(2, cfg.swapStreak || 2) : 3) : cfg.swapStreak;

  return { cfg, cards, stageSeconds, maxMistakes, peekMs, swapThreshold };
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

function WhackSpriteSvg({ type, hp = 1 }) {
  if (type === 'armored') {
    const isCracked = hp <= 1;
    return (
      <svg viewBox="0 0 90 90" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md">
        <path d="M23,82 C23,46 27,26 45,26 C63,26 67,46 67,82 Z" fill={isCracked ? '#f97316' : '#64748b'} stroke="#0f172a" strokeWidth="2.6" />
        {/* Mũ giáp sắt */}
        <path d="M25,44 C25,22 65,22 65,44 Z" fill={isCracked ? '#94a3b8' : '#475569'} stroke="#0f172a" strokeWidth="2.4" />
        <rect x="41" y="18" width="8" height="10" rx="2" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.6" />
        {isCracked ? (
          <>
            <path d="M36,27 L43,35 L38,42" fill="none" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="37" cy="52" r="3.6" fill="#fef08a" />
            <circle cx="53" cy="52" r="3.6" fill="#fef08a" />
            <path d="M38,63 Q45,57 52,63" fill="none" stroke="#7f1d1d" strokeWidth="2.4" strokeLinecap="round" />
          </>
        ) : (
          <>
            <line x1="31" y1="49" x2="41" y2="52" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" />
            <line x1="59" y1="49" x2="49" y2="52" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="37" cy="54" r="3" fill="#ef4444" />
            <circle cx="53" cy="54" r="3" fill="#ef4444" />
          </>
        )}
      </svg>
    );
  }

  if (type === 'bee') {
    return (
      <svg viewBox="0 0 90 90" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md">
        <ellipse cx="26" cy="40" rx="11" ry="7" transform="rotate(-25 26 40)" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="1.8" opacity="0.9" />
        <ellipse cx="64" cy="40" rx="11" ry="7" transform="rotate(25 64 40)" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="1.8" opacity="0.9" />
        <path d="M26,82 C26,48 30,28 45,28 C60,28 64,48 64,82 Z" fill="#facc15" stroke="#78350f" strokeWidth="2.5" />
        <rect x="27" y="54" width="36" height="6" rx="3" fill="#1e293b" />
        <rect x="26" y="67" width="38" height="6" rx="3" fill="#1e293b" />
        <circle cx="38" cy="42" r="3.8" fill="#1e293b" />
        <circle cx="52" cy="42" r="3.8" fill="#1e293b" />
        <circle cx="37" cy="40.8" r="1.3" fill="#ffffff" />
        <circle cx="51" cy="40.8" r="1.3" fill="#ffffff" />
        <path d="M40,48 Q45,52 50,48" fill="none" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === 'lightning') {
    return (
      <svg viewBox="0 0 90 90" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md">
        <circle cx="45" cy="52" r="24" fill="#fef08a" stroke="#f59e0b" strokeWidth="3" />
        <polygon points="48,26 31,54 44,54 39,77 59,47 46,47" fill="#eab308" stroke="#b45309" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
    );
  }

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
  playRealFireworkSound('burst', 0, false);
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
    standStyle: 'wood_classic',
    unlockedStands: ['wood_classic'],
    backdropStyle: 'spring_day',
    unlockedBackdrops: ['spring_day'],
    inventory: {
      lantern: 0, lixi: 0, firecracker: 0, charm: 0, fairy_warm: 0, butterfly: 0,
      bird: 0, peach_koi: 0, flower_ring: 0, fairy_rainbow: 0, gold_bar: 0, love_lock: 0,
      couple_tag: 0, mini_pagoda: 0, lucky_coin: 0, fairy_star: 0, starlight: 0,
      couple_cats: 0, stone_lantern: 0, crystal_heart: 0,
    },
    placedDecor: {
      lantern: 0, lixi: 0, firecracker: 0, charm: 0, fairy_warm: 0, butterfly: 0,
      bird: 0, peach_koi: 0, flower_ring: 0, fairy_rainbow: 0, gold_bar: 0, love_lock: 0,
      couple_tag: 0, mini_pagoda: 0, lucky_coin: 0, fairy_star: 0, starlight: 0,
      couple_cats: 0, stone_lantern: 0, crystal_heart: 0,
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
    dailyOAnQuanRewards: {},
    whackBest: { boy: 0, girl: 0 },
    whackHardBest: { boy: 0, girl: 0 },
    oanquanGame: createDefaultOAnQuanState(),
    lixiGame: {
      status: 'idle',
      roundId: '',
      envelopes: [],
      turn: 'boy',
      scores: { boy: 0, girl: 0 },
      shields: { boy: 0, girl: 0 },
      winner: null,
      dareText: '',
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
      mode: 'normal', // 'normal' | 'hard'
      stage: 1,
      cards: [],
      flipped: [],
      moves: 0,
      combo: 0,
      maxCombo: 0,
      mistakesLeft: 6,
      maxMistakes: 6,
      wrongStreak: 0,
      peekUntil: 0,
      endsAt: 0,
      swappedPair: [],
      swappedNoticeAt: 0,
      specialNotice: '',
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
    careStreak: { count: 0, lastDate: '', claimedMilestones: [] },
    careLogs: [],
    dailyQuests: {},
    treeWishes: [],
    decorPresets: [],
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
  const [gameModalOpen, setGameModalOpen] = useState(false); // Mở Box / Trang Mini-Game riêng
  const [earnTab, setEarnTab] = useState(null); // null = sảnh chọn game | 'oanquan' | 'memory' | 'quiz' | 'lixi' | 'whack' | 'coop'
  const [shopCategory, setShopCategory] = useState('pots'); // 'pots' | 'stands' | 'backdrops' | 'decor' | 'boost'
  const [cart, setCart] = useState({ pots: [], stands: [], backdrops: [], items: {} });

  // Trạng thái Điều ước, Nhật ký, Nhiệm vụ ngày, Presets & Ảnh chụp cây 3D
  const [showGardenExtras, setShowGardenExtras] = useState(false); // 'quests' | 'logs' | 'wishes' | false
  const [wishInput, setWishInput] = useState('');
  const [viewingWish, setViewingWish] = useState(null);
  const [capturedTreeImg, setCapturedTreeImg] = useState(null);
  const [isSendingToLocket, setIsSendingToLocket] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [whackRecordModal, setWhackRecordModal] = useState(null);
  const [whackChallengeSent, setWhackChallengeSent] = useState(false);

  // Khóa scroll nền trang & hỗ trợ ESC đóng bất kỳ Box thao tác / Mini-Game nào
  const hasAnyModalOpen = Boolean(
    marketPanel || gameModalOpen || showGardenExtras || viewingWish || capturedTreeImg || whackRecordModal
  );
  useEffect(() => {
    if (!hasAnyModalOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (whackRecordModal) setWhackRecordModal(null);
      else if (viewingWish) setViewingWish(null);
      else if (capturedTreeImg) setCapturedTreeImg(null);
      else if (marketPanel) setMarketPanel(null);
      else if (showGardenExtras) setShowGardenExtras(false);
      else if (gameModalOpen) {
        if (earnTab !== null) setEarnTab(null);
        else setGameModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [hasAnyModalOpen, whackRecordModal, viewingWish, capturedTreeImg, marketPanel, showGardenExtras, gameModalOpen, earnTab]);

  const [isFireworkBursting, setIsFireworkBursting] = useState(false);
  const gardenFwCanvasRef = useRef(null);
  const gardenFwTriggerRef = useRef(null);
  const prevLevelRef = useRef(null);

  const [selectedExamNo, setSelectedExamNo] = useState('1'); // '1'..'100' | 'random'
  const [selectedTopicId, setSelectedTopicId] = useState('all'); // 'all' | topicId

  // Nâng cấp Game Đập Sâu Đấu Trường Ganh Đua (Thường 25s / Siêu Khó 30s)
  const [whackState, setWhackState] = useState({
    active: false,
    mode: 'normal', // 'normal' | 'hard'
    score: 0,
    combo: 0,
    maxCombo: 0,
    hits: 0,
    misses: 0,
    lives: WHACK_HARD_LIVES,
    furyUntil: 0,
    isFuryActive: false,
    overtookRival: false,
    showOvertakeBanner: false,
    timeLeft: WHACK_SECONDS,
    endedNaturally: false,
    endReason: '',
    cells: Array(9).fill(null),
    hitFeedback: Array(9).fill(null),
    malletHole: null,
    resultMsg: '',
  });
  const whackLastSpawnRef = useRef(0);
  const [codeDraft, setCodeDraft] = useState([null, null, null, null]);
  const [codeNotes, setCodeNotes] = useState({}); // { [symId]: 'out' | 'sure' }
  const [oaqSelectedCell, setOaqSelectedCell] = useState(null);
  const lastNotifiedOaqInviteRef = useRef('');
  const [lixiPeekMode, setLixiPeekMode] = useState(false);
  const [lixiLocalPeek, setLixiLocalPeek] = useState({ roundId: '', idx: null, isBomb: false });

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

    const timer = setInterval(() => setNowTick(Date.now()), memRunning || quizRunning ? 250 : 1000);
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
        standStyle: state.standStyle || 'wood_classic',
        unlockedStands: Array.isArray(state.unlockedStands) ? state.unlockedStands : ['wood_classic'],
        unlockedBackdrops: Array.isArray(state.unlockedBackdrops) ? state.unlockedBackdrops : ['spring_day'],
        backdropStyle: state.backdropStyle || 'spring_day',
        inventory: { ...defaultPlant.inventory, ...(state.inventory || {}) },
        placedDecor: { ...defaultPlant.placedDecor, ...(state.placedDecor || {}) },
        pestSince: typeof state.pestSince === 'number' ? state.pestSince : null,
        dewSince: typeof state.dewSince === 'number' ? state.dewSince : null,
        shieldUntil: typeof state.shieldUntil === 'number' ? state.shieldUntil : 0,
        whackBest: { boy: state.whackBest?.boy || 0, girl: state.whackBest?.girl || 0 },
        whackHardBest: { boy: state.whackHardBest?.boy || 0, girl: state.whackHardBest?.girl || 0 },
        careStreak: {
          count: state.careStreak?.count || 0,
          lastDate: state.careStreak?.lastDate || '',
          claimedMilestones: Array.isArray(state.careStreak?.claimedMilestones) ? state.careStreak.claimedMilestones : [],
        },
        careLogs: Array.isArray(state.careLogs) ? state.careLogs : [],
        dailyQuests: state.dailyQuests && typeof state.dailyQuests === 'object' ? state.dailyQuests : {},
        treeWishes: Array.isArray(state.treeWishes) ? state.treeWishes : [],
        decorPresets: Array.isArray(state.decorPresets) ? state.decorPresets : [],
        lixiGame: {
          ...defaultPlant.lixiGame,
          ...lx,
          envelopes: Array.isArray(lx?.envelopes) ? lx.envelopes : [],
          scores: {
            boy: Number(lx?.scores?.boy || 0),
            girl: Number(lx?.scores?.girl || 0),
          },
          shields: {
            boy: Number(lx?.shields?.boy || 0),
            girl: Number(lx?.shields?.girl || 0),
          },
        },
        memoryGame: {
          ...defaultPlant.memoryGame,
          ...mem,
          mode: mem?.mode === 'hard' ? 'hard' : 'normal',
          cards: Array.isArray(mem?.cards) ? mem.cards : [],
          flipped: Array.isArray(mem?.flipped) ? mem.flipped : [],
          swappedPair: Array.isArray(mem?.swappedPair) ? mem.swappedPair : [],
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
        oanquanGame: {
          ...createDefaultOAnQuanState(),
          ...(state.oanquanGame || {}),
          board:
            Array.isArray(state.oanquanGame?.board) && state.oanquanGame.board.length === 12
              ? state.oanquanGame.board
              : createInitialOAnQuanBoard(),
          scores: {
            boy: {
              quan: state.oanquanGame?.scores?.boy?.quan || 0,
              dan: state.oanquanGame?.scores?.boy?.dan || 0,
              debt: state.oanquanGame?.scores?.boy?.debt || 0,
            },
            girl: {
              quan: state.oanquanGame?.scores?.girl?.quan || 0,
              dan: state.oanquanGame?.scores?.girl?.dan || 0,
              debt: state.oanquanGame?.scores?.girl?.debt || 0,
            },
          },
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

  // Pháo hoa thực tế bắn từ mặt đất lên bầu trời Vườn Đào
  const triggerGardenFireworks = useCallback((burstCount = 4) => {
    setIsFireworkBursting(true);
    playGardenFireworkSound();
    if (gardenFwTriggerRef.current) {
      gardenFwTriggerRef.current(burstCount);
    }
    setTimeout(() => setIsFireworkBursting(false), 3800);
  }, []);

  useEffect(() => {
    const canvas = gardenFwCanvasRef.current;
    if (!canvas) return;
    let animId;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    };
    resize();

    const fw = createRealFireworksController(canvas, {
      transparentOverlay: true,
      withSkyExtras: false,
    });

    const onResize = () => {
      resize();
      fw.resize(canvas.width, canvas.height);
    };
    window.addEventListener('resize', onResize);

    gardenFwTriggerRef.current = (count = 4) => {
      for (let b = 0; b < count; b++) {
        setTimeout(() => {
          fw.launch(
            canvas.width * (0.16 + Math.random() * 0.68),
            canvas.height * (0.12 + Math.random() * 0.34)
          );
        }, b * 320);
      }
    };

    const tick = () => {
      if (stageInfo.level >= 8 && Math.random() < 0.014) {
        fw.launch(
          canvas.width * (0.18 + Math.random() * 0.64),
          canvas.height * (0.12 + Math.random() * 0.32)
        );
      }
      fw.step();
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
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

    const { nextStreak, milestoneHit } = advanceCareStreak(plantData.careStreak, todayStr);
    const milestoneCoins = milestoneHit ? milestoneHit.coins : 0;
    const milestoneExp = milestoneHit ? milestoneHit.exp : 0;
    const nextExp = (plantData.exp || 0) + gainedExp + milestoneExp;
    const updated = {
      ...plantData,
      exp: nextExp,
      level: getStageInfo(nextExp).level,
      coins: (plantData.coins || 0) + gainedCoins + milestoneCoins,
      stats: nextStats,
      lastCareAt: new Date().toISOString(),
      dailyActions: updatedDaily,
      careStreak: nextStreak,
      careLogs: appendGardenLog(plantData.careLogs, myDisplayName, r.log),
      lastLog: milestoneHit
        ? `🔥 Chuỗi ${milestoneHit.days} ngày! +${milestoneCoins} Xu & +${milestoneExp} EXP!`
        : `${myRole === 'boy' ? '👑' : '🎀'} ${myDisplayName} vừa ${r.log}${smartNote}`,
    };

    triggerPop(
      milestoneHit
        ? `🔥 Chuỗi ${milestoneHit.days} ngày! +${milestoneCoins} Xu!`
        : `+${gainedExp} EXP • +${gainedCoins} Xu${smartNote}`
    );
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
    const todayQ = latest.dailyQuests?.[todayStr] || {};
    const nextDailyQuests = {
      ...(latest.dailyQuests || {}),
      [todayStr]: { ...todayQ, cleanedHazard: true },
    };

    if (kind === 'pest') {
      const updated = {
        ...latest,
        pestSince: null,
        dailyQuests: nextDailyQuests,
        careLogs: appendGardenLog(latest.careLogs, myDisplayName, 'bắt sâu bảo vệ cây 🐛'),
        lastLog: `${myDisplayName} đã bắt sâu kịp lúc để bảo vệ cây đào! 🐛`,
      };
      triggerPop('🛡️ Đã bắt sâu bảo vệ cây! (Tránh bị tụt EXP)');
      await saveAndSync(updated);
    } else if (kind === 'dew') {
      const updated = {
        ...latest,
        dewSince: null,
        dailyQuests: nextDailyQuests,
        careLogs: appendGardenLog(latest.careLogs, myDisplayName, 'lau sương muối giữ nụ ❄️'),
        lastLog: `${myDisplayName} đã lau sương muối bảo vệ nụ đào! ❄️`,
      };
      triggerPop('🛡️ Đã lau sương muối! (Tránh bị tụt EXP)');
      await saveAndSync(updated);
    }
  };

  // Nhắc nhẹ đối phương qua tin nhắn + nhật ký vườn
  const handleRemindPartner = async () => {
    const partnerName = myRole === 'boy' ? girlName : boyName;
    const myAvatar =
      myRole === 'boy'
        ? coupleData.boy?.avatar || '/images/avatar-boy.svg'
        : coupleData.girl?.avatar || '/images/avatar-girl.svg';

    playNotificationChime();
    await syncSendMessage({
      id: `msg_plant_${Date.now()}`,
      senderRole: myRole,
      senderName: myDisplayName,
      senderAvatar: myAvatar,
      text: `🌸 ${partnerName} ơi vào Vườn Đào 3D tưới cây cùng mình nhé (+25% EXP đôi)! 💧✨`,
      timestamp: Date.now(),
    });
    const latest = plantDataRef.current;
    await saveAndSync({
      ...latest,
      careLogs: appendGardenLog(latest.careLogs, myDisplayName, `gửi lời nhắc tới ${partnerName} 💌`),
      lastLog: `💌 ${myDisplayName} vừa nhắc ${partnerName} vào chăm cây!`,
    });
    triggerPop(`💌 Đã gửi lời nhắc cho ${partnerName}!`);
  };

  // Treo dải lụa điều ước lên cây đào 3D
  const handleAddTreeWish = async (e) => {
    e.preventDefault();
    const txt = wishInput.trim();
    if (!txt) return;
    const latest = plantDataRef.current;
    const newWish = {
      id: `tw_${Date.now()}`,
      authorRole: myRole,
      authorName: myDisplayName,
      text: txt,
      createdAt: new Date().toISOString(),
    };
    const nextWishes = [newWish, ...(latest.treeWishes || [])].slice(0, 8);
    setWishInput('');
    triggerGardenFireworks(2);
    await saveAndSync({
      ...latest,
      treeWishes: nextWishes,
      careLogs: appendGardenLog(latest.careLogs, myDisplayName, 'treo dải lụa điều ước 🎀'),
      lastLog: `🎀 ${myDisplayName} vừa treo điều ước lên cành đào!`,
    });
    triggerPop('🎀 Đã treo dải lụa điều ước lên cây!');
  };

  const handleDeleteTreeWish = async (wishId) => {
    const latest = plantDataRef.current;
    await saveAndSync({
      ...latest,
      treeWishes: (latest.treeWishes || []).filter((w) => w.id !== wishId),
    });
    setViewingWish(null);
  };

  // Nhiệm vụ ngày
  const handleClaimDailyQuest = async (questId, ready, coins, exp, label) => {
    const latest = plantDataRef.current;
    const dayObj = latest.dailyQuests?.[todayStr] || {};
    if (!ready || dayObj.claimed?.[questId]) return;
    const boostedExp = applyDecorExpBonus(exp, latest.placedDecor);
    const nextExp = (latest.exp || 0) + boostedExp;
    triggerGardenFireworks(3);
    await saveAndSync({
      ...latest,
      exp: nextExp,
      level: getStageInfo(nextExp).level,
      coins: (latest.coins || 0) + coins,
      dailyQuests: {
        ...(latest.dailyQuests || {}),
        [todayStr]: {
          ...dayObj,
          claimed: { ...(dayObj.claimed || {}), [questId]: true },
        },
      },
      careLogs: appendGardenLog(latest.careLogs, myDisplayName, `nhận thưởng "${label}" 🎯`),
      lastLog: `🎯 Hoàn thành "${label}" (+${coins} Xu & +${boostedExp} EXP)!`,
    });
    triggerPop(`🎯 +${coins} Xu • +${boostedExp} EXP!`);
  };

  // Lưu & Áp dụng nhanh Bộ Phối Cảnh (Preset)
  const handleSavePreset = async (e) => {
    e.preventDefault();
    const latest = plantDataRef.current;
    const list = Array.isArray(latest.decorPresets) ? latest.decorPresets : [];
    const name = presetNameInput.trim() || `Phối cảnh #${list.length + 1}`;
    const preset = {
      id: `pre_${Date.now()}`,
      name,
      potStyle: latest.potStyle || 'clay',
      standStyle: latest.standStyle || 'wood_classic',
      backdropStyle: latest.backdropStyle || 'spring_day',
      placedDecor: { ...(latest.placedDecor || {}) },
    };
    setPresetNameInput('');
    await saveAndSync({
      ...latest,
      decorPresets: [preset, ...list].slice(0, 3),
    });
    triggerPop(`💾 Đã lưu "${name}"!`);
  };

  const handleApplyPreset = async (preset) => {
    const latest = plantDataRef.current;
    const nextPot = (latest.unlockedPots || ['clay']).includes(preset.potStyle)
      ? preset.potStyle
      : latest.potStyle || 'clay';
    const nextStand = (latest.unlockedStands || ['wood_classic']).includes(preset.standStyle)
      ? preset.standStyle
      : latest.standStyle || 'wood_classic';
    const nextBd = (latest.unlockedBackdrops || ['spring_day']).includes(preset.backdropStyle)
      ? preset.backdropStyle
      : latest.backdropStyle || 'spring_day';
    const safeDecor = {};
    DECOR_ITEMS.forEach((d) => {
      const owned = latest.inventory?.[d.id] || 0;
      const want = preset.placedDecor?.[d.id] || 0;
      safeDecor[d.id] = Math.min(owned, d.maxPlace, want);
    });
    await saveAndSync({
      ...latest,
      potStyle: nextPot,
      standStyle: nextStand,
      backdropStyle: nextBd,
      placedDecor: safeDecor,
    });
    triggerPop(`✨ Đã áp dụng "${preset.name}"!`);
  };

  // Gửi ảnh chụp Cây Đào 3D thẳng sang trang Locket Đôi Ta
  const handleSendSnapshotToLocket = async () => {
    if (!capturedTreeImg || isSendingToLocket) return;
    setIsSendingToLocket(true);
    try {
      const nowIso = new Date().toISOString();
      const newPhoto = {
        id: `locket_tree_${Date.now()}`,
        senderRole: myRole,
        senderName: myDisplayName,
        image: capturedTreeImg,
        caption: `🌸 Cây Đào Cấp ${stageInfo.level}/10 của hai đứa (${boyName} & ${girlName})`,
        timestamp: nowIso,
        reactions: {},
      };
      let prevRemote = {};
      try {
        const remote = await syncPullGameState('locket_photo');
        if (remote) prevRemote = remote;
      } catch {}
      const combined = [
        ...(prevRemote.current ? [prevRemote.current] : []),
        ...(Array.isArray(prevRemote.history) ? prevRemote.history : []),
      ].filter((p, idx, arr) => p && p.id && p.id !== newPhoto.id && p.image && idx === arr.findIndex((x) => x.id === p.id));

      const ok = await syncPushGameState('locket_photo', {
        ...prevRemote,
        current: newPhoto,
        history: combined.slice(0, 18),
      });
      if (ok) {
        confetti({ particleCount: 45, spread: 70, origin: { y: 0.55 } });
        triggerPop('📸 Đã gửi ảnh Cây Đào 3D lên Locket!');
        setCapturedTreeImg(null);
      } else {
        alert('Chưa đồng bộ được lên Cloud để gửi sang Locket!');
      }
    } finally {
      setIsSendingToLocket(false);
    }
  };

  // ================= SHOPPING GIỎ HÀNG & KHO ĐỒ =================
  const cartTotal = useMemo(() => {
    let sum = 0;
    for (const potId of cart.pots) {
      const p = POT_STYLES.find((x) => x.id === potId);
      if (p) sum += p.price;
    }
    for (const stId of cart.stands || []) {
      const s = STAND_STYLES.find((x) => x.id === stId);
      if (s) sum += s.price;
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
    (cart.stands?.length || 0) +
    cart.backdrops.length +
    Object.values(cart.items).reduce((acc, q) => acc + (q || 0), 0);

  const toggleCartPot = (potId) => {
    if ((plantData.unlockedPots || ['clay']).includes(potId)) return;
    setCart((prev) => ({
      ...prev,
      pots: prev.pots.includes(potId) ? prev.pots.filter((id) => id !== potId) : [...prev.pots, potId],
    }));
  };

  const toggleCartStand = (standId) => {
    if ((plantData.unlockedStands || ['wood_classic']).includes(standId)) return;
    setCart((prev) => {
      const list = prev.stands || [];
      return {
        ...prev,
        stands: list.includes(standId) ? list.filter((id) => id !== standId) : [...list, standId],
      };
    });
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
    const nextUnlockedStands = Array.from(
      new Set([...(plantData.unlockedStands || ['wood_classic']), ...(cart.stands || [])])
    );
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
      unlockedStands: nextUnlockedStands,
      unlockedBackdrops: nextUnlockedBackdrops,
      inventory: nextInventory,
      bonusLimits: nextBonusLimits,
      pestSince: nextPestSince,
      dewSince: nextDewSince,
      shieldUntil: nextShieldUntil,
      lastLog: `🛍️ ${myDisplayName} vừa shopping hết ${cartTotal} Xu (còn ${remainingCoins} Xu)!`,
    });

    setCart({ pots: [], stands: [], backdrops: [], items: {} });
    setMarketPanel('bag');
    triggerPop(`🛍️ Đã mua xong! Còn ${remainingCoins} Xu — Vào Kho để chọn treo lên cây!`);
  };

  const handleSelectOwnedPot = async (potId) => {
    if (!(plantData.unlockedPots || ['clay']).includes(potId)) return;
    await saveAndSync({ ...plantData, potStyle: potId });
  };

  const handleSelectOwnedStand = async (standId) => {
    if (!(plantData.unlockedStands || ['wood_classic']).includes(standId)) return;
    await saveAndSync({ ...plantData, standStyle: standId });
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

  // ================= 1. LẬT THẺ 6 MÀN THỬ THÁCH (2 CHẾ ĐỘ CHUẨN & SIÊU KHÓ) =================
  const memGame = plantData.memoryGame || defaultPlant.memoryGame;
  const memRewardsToday = plantData.dailyMemoryRewards?.[todayStr] || 0;
  const isMemPeeking =
    memGame.status === 'playing' && Boolean(memGame.peekUntil) && nowTick < memGame.peekUntil;
  const memPeekSecondsLeft = isMemPeeking
    ? Math.max(0.1, (memGame.peekUntil - nowTick) / 1000).toFixed(1)
    : 0;
  const memSecondsLeft =
    memGame.status === 'playing' && memGame.endsAt
      ? isMemPeeking
        ? Math.max(0, Math.round((memGame.endsAt - memGame.peekUntil) / 1000))
        : Math.max(0, Math.ceil((memGame.endsAt - nowTick) / 1000))
      : 0;

  useEffect(() => {
    if (
      memGame.status === 'playing' &&
      !isMemPeeking &&
      memGame.endsAt &&
      nowTick >= memGame.endsAt
    ) {
      playWhackHitSound('bomb');
      saveAndSync({
        ...plantDataRef.current,
        memoryGame: { ...memGame, status: 'timeout' },
      });
    }
  }, [memGame, isMemPeeking, nowTick, saveAndSync]);

  const startMemoryStage = async (stageNum = 1, modeOverride = null) => {
    const chosenMode = modeOverride || memGame.mode || 'normal';
    const { cards, stageSeconds, maxMistakes, peekMs } = createMemoryStageDeck(stageNum, chosenMode);
    const now = Date.now();
    const peekUntil = now + peekMs;
    const nextMem = {
      status: 'playing',
      mode: chosenMode,
      stage: stageNum,
      cards,
      flipped: [],
      moves: stageNum === 1 ? 0 : memGame.moves || 0,
      combo: stageNum === 1 ? 0 : memGame.combo || 0,
      maxCombo: stageNum === 1 ? 0 : memGame.maxCombo || 0,
      mistakesLeft: maxMistakes,
      maxMistakes,
      wrongStreak: 0,
      peekUntil,
      endsAt: peekUntil + stageSeconds * 1000,
      swappedPair: [],
      swappedNoticeAt: 0,
      specialNotice: `👀 Ghi nhớ nhanh vị trí các thẻ trong ${(peekMs / 1000).toFixed(1)}s!`,
      lastActor: myDisplayName,
      rewardGranted: false,
    };
    await saveAndSync({ ...plantDataRef.current, memoryGame: nextMem });
  };

  const handleFlipMemoryCard = async (idx) => {
    const latest = plantDataRef.current;
    const mg = latest.memoryGame || {};
    const now = Date.now();
    if (mg.status !== 'playing') return;
    if (mg.peekUntil && now < mg.peekUntil) return; // Đang pha ghi nhớ nhanh
    if (mg.endsAt && now >= mg.endsAt) return;

    const flipped = Array.isArray(mg.flipped) ? mg.flipped : [];
    if (flipped.length >= 2 || flipped.includes(idx) || mg.cards[idx]?.matched) return;

    const nextFlipped = [...flipped, idx];
    const nextMoves = nextFlipped.length === 2 ? (mg.moves || 0) + 1 : mg.moves || 0;

    if (nextFlipped.length === 1) {
      playWhackHitSound('miss');
      await saveAndSync({
        ...latest,
        memoryGame: { ...mg, flipped: nextFlipped, lastActor: myDisplayName },
      });
      return;
    }

    const [i1, i2] = nextFlipped;
    const c1 = mg.cards[i1];
    const c2 = mg.cards[i2];
    const isMatch = c1?.symbol === c2?.symbol;
    const stageCfg = MEMORY_STAGES.find((s) => s.stage === (mg.stage || 1)) || MEMORY_STAGES[0];
    const isHardMode = mg.mode === 'hard';

    if (isMatch) {
      const updatedCards = mg.cards.map((c, i) =>
        i === i1 || i === i2 ? { ...c, matched: true } : c
      );
      const nextCombo = (mg.combo || 0) + 1;
      const nextMaxCombo = Math.max(mg.maxCombo || 0, nextCombo);

      let nextEndsAt = mg.endsAt || now;
      let bonusCoinsInstant = 0;
      let specialNotice = nextCombo >= 2 ? `🔥 Combo x${nextCombo}! (+2s)` : '';

      if (nextCombo >= 2) {
        nextEndsAt += 2000;
      }

      if (c1?.kind === 'clock') {
        nextEndsAt += 5000;
        specialNotice = '⏱️ Ghép Đồng Hồ: +5 giây!';
        playWhackHitSound('jackpot', nextCombo);
      } else if (c1?.kind === 'bomb') {
        bonusCoinsInstant = 5;
        specialNotice = '🛡️ Gỡ Pháo Bẫy thành công: +5 Xu!';
        playWhackHitSound('jackpot', nextCombo);
      } else {
        playWhackHitSound('hit', nextCombo);
      }

      const allMatched = updatedCards.every((c) => c.matched);
      if (!allMatched) {
        await saveAndSync({
          ...latest,
          coins: (latest.coins || 0) + bonusCoinsInstant,
          memoryGame: {
            ...mg,
            cards: updatedCards,
            flipped: [],
            moves: nextMoves,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            wrongStreak: 0,
            endsAt: nextEndsAt,
            specialNotice,
            lastActor: myDisplayName,
          },
        });
        return;
      }

      const canRewardToday = (latest.dailyMemoryRewards?.[todayStr] || 0) < 2;
      const totalStages = MEMORY_STAGES.length;
      if ((mg.stage || 1) < totalStages) {
        playNotificationChime();
        const stageClearCoins = canRewardToday ? (isHardMode ? 8 : 5) : 0;
        await saveAndSync({
          ...latest,
          coins: (latest.coins || 0) + bonusCoinsInstant + stageClearCoins,
          memoryGame: {
            ...mg,
            status: 'stage_clear',
            cards: updatedCards,
            flipped: [],
            moves: nextMoves,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            wrongStreak: 0,
            endsAt: nextEndsAt,
            specialNotice,
            lastActor: myDisplayName,
          },
          lastLog: `${myDisplayName} qua Màn ${mg.stage}/${totalStages} Lật Thẻ${stageClearCoins ? ` (+${stageClearCoins} Xu)` : ''} 🧠`,
        });
      } else {
        const memBaseExp = canRewardToday ? (isHardMode ? 40 : 25) : 6;
        const memEarnedExp = applyDecorExpBonus(memBaseExp, latest.placedDecor);
        const winCoins = canRewardToday ? (isHardMode ? 55 : 35) : 0;
        const nextExp = (latest.exp || 0) + memEarnedExp;
        const nextCoins = (latest.coins || 0) + bonusCoinsInstant + winCoins;
        const nextBonus = canRewardToday
          ? buildGrantedBonusLimits(
              latest,
              isHardMode ? { water: 2, sun: 1, nutrient: 1, music: 1 } : { water: 1, sun: 1, nutrient: 1, music: 1 }
            )
          : latest.bonusLimits;
        const nextMemRewards = canRewardToday
          ? { ...(latest.dailyMemoryRewards || {}), [todayStr]: (latest.dailyMemoryRewards?.[todayStr] || 0) + 1 }
          : latest.dailyMemoryRewards;

        triggerGardenFireworks(isHardMode ? 6 : 5);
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
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            wrongStreak: 0,
            specialNotice,
            lastActor: myDisplayName,
            rewardGranted: canRewardToday,
          },
          lastLog: canRewardToday
            ? `🏆 Chinh phục ${totalStages} màn Lật Thẻ (${isHardMode ? 'Siêu Khó' : 'Chuẩn'})! +${winCoins} Xu & thêm lượt chăm!`
            : `🏆 Thắng ${totalStages} màn Lật Thẻ (đã nhận đủ 2 ván thưởng Xu hôm nay)!`,
        });
      }
      return;
    }

    // Lật sai cặp
    const nextMistakesLeft = Math.max(0, (mg.mistakesLeft ?? stageCfg.maxMistakes) - 1);
    const nextWrongStreak = (mg.wrongStreak || 0) + 1;
    const hitBomb = c1?.kind === 'bomb' || c2?.kind === 'bomb';
    let nextEndsAt = mg.endsAt || now;
    let specialNotice = '';

    if (hitBomb) {
      nextEndsAt = Math.max(now + 1000, nextEndsAt - 3000);
      specialNotice = '💣 Trượt cặp Pháo Bẫy! Phạt -3 giây & -1 ❤️';
      playWhackHitSound('bomb');
    } else {
      playWhackHitSound('miss');
    }

    if (nextMistakesLeft <= 0) {
      playWhackHitSound('bomb');
      await saveAndSync({
        ...latest,
        memoryGame: {
          ...mg,
          flipped: nextFlipped,
          moves: nextMoves,
          combo: 0,
          mistakesLeft: 0,
          status: 'lost_hearts',
          specialNotice: '💔 Hết lượt tim mất rồi!',
          lastActor: myDisplayName,
        },
      });
      return;
    }

    await saveAndSync({
      ...latest,
      memoryGame: {
        ...mg,
        flipped: nextFlipped,
        moves: nextMoves,
        combo: 0,
        mistakesLeft: nextMistakesLeft,
        wrongStreak: nextWrongStreak,
        endsAt: nextEndsAt,
        specialNotice,
        lastActor: myDisplayName,
      },
    });

    setTimeout(() => {
      const cur = plantDataRef.current;
      const lm = cur.memoryGame;
      if (!lm || lm.status !== 'playing' || !Array.isArray(lm.flipped) || lm.flipped.length !== 2) return;

      const curCfg = MEMORY_STAGES.find((s) => s.stage === (lm.stage || 1)) || MEMORY_STAGES[0];
      const swapLimit = lm.mode === 'hard' ? (curCfg.stage >= 3 ? Math.min(2, curCfg.swapStreak || 2) : 3) : curCfg.swapStreak;

      let nextCards = lm.cards;
      let nextWrong = lm.wrongStreak || 0;
      let swappedPair = [];
      let swappedNoticeAt = lm.swappedNoticeAt || 0;
      let swapMsg = lm.specialNotice || '';

      // Twist 🌀: Sai liên tiếp đủ ngưỡng -> đảo chỗ 2 thẻ chưa ghép!
      if (swapLimit > 0 && nextWrong >= swapLimit) {
        const unmatchedIndices = [];
        (lm.cards || []).forEach((c, i) => {
          if (!c.matched) unmatchedIndices.push(i);
        });
        if (unmatchedIndices.length >= 2) {
          const idxA = unmatchedIndices[Math.floor(Math.random() * unmatchedIndices.length)];
          let idxB = unmatchedIndices[Math.floor(Math.random() * unmatchedIndices.length)];
          while (idxB === idxA) {
            idxB = unmatchedIndices[Math.floor(Math.random() * unmatchedIndices.length)];
          }
          nextCards = [...lm.cards];
          const temp = nextCards[idxA];
          nextCards[idxA] = nextCards[idxB];
          nextCards[idxB] = temp;
          swappedPair = [idxA, idxB];
          swappedNoticeAt = Date.now();
          nextWrong = 0;
          swapMsg = '🌀 Sai liên tiếp! 2 thẻ vừa tự đổi chỗ cho nhau!';
        }
      }

      saveAndSync({
        ...cur,
        memoryGame: {
          ...lm,
          cards: nextCards,
          flipped: [],
          wrongStreak: nextWrong,
          swappedPair,
          swappedNoticeAt,
          specialNotice: swapMsg,
        },
      });
    }, 680);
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
  const currentQuiz = QUIZ_BY_ID.get(currentQuizId) || null;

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

  const handleStartQuizRound = async (overrideRandom = false) => {
    const useRandom = overrideRandom || selectedTopicId !== 'all' || selectedExamNo === 'random';
    const examNum = useRandom ? null : Number(selectedExamNo) || 1;
    const deck = generateQuizDeck(QUIZ_TOTAL_QUESTIONS, examNum, selectedTopicId);
    const topicLabel =
      selectedTopicId !== 'all'
        ? QUIZ_TOPICS.find((t) => t.id === selectedTopicId)?.label || selectedTopicId
        : null;
    const examLabel = examNum
      ? `Đề ${String(examNum).padStart(2, '0')}/${QUIZ_EXAM_COUNT}`
      : topicLabel
      ? `Chủ đề: ${topicLabel}`
      : 'Đề Ngẫu Nhiên';

    const nextQuiz = {
      status: 'playing',
      examLabel,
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

  // ================= 3. RÚT LÌ XÌ ĐẤU TRÍ 12 BAO (KHO BÁU VS PHÁO BẪY) =================
  const lixiGame = plantData.lixiGame || defaultPlant.lixiGame;
  const lixiRoundsToday = plantData.dailyLixiRounds?.[todayStr] || 0;
  const myLixiPeekedInRound =
    Boolean(lixiGame.roundId) && lixiLocalPeek.roundId === lixiGame.roundId && lixiLocalPeek.idx !== null;
  const unOpenedLixiEnvs = (lixiGame.envelopes || []).filter((e) => !e.openedBy);
  const remainingLixiBombs = unOpenedLixiEnvs.filter((e) => e.isBomb).length;

  const handleStartLixiRound = async () => {
    const freshBoard = createShuffledLixiBoard();
    const roundId = `lx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setLixiPeekMode(false);
    setLixiLocalPeek({ roundId, idx: null, isBomb: false });
    await saveAndSync({
      ...plantDataRef.current,
      lixiGame: {
        status: 'playing',
        roundId,
        envelopes: freshBoard,
        turn: myRole,
        scores: { boy: 0, girl: 0 },
        shields: { boy: 0, girl: 0 },
        winner: null,
        dareText: '',
        lastReveal: `🎴 Đã bày 12 phong bao! (Có 2 quả 🧨 Pháo Xịt ẩn — dùng 🔮 Soi Mật thật khéo nhé!)`,
        roundRewarded: false,
      },
    });
  };

  const handlePeekLixiEnvelope = (idx) => {
    if (!lixiPeekMode || lixiGame.status !== 'playing' || myLixiPeekedInRound) return;
    const env = lixiGame.envelopes?.[idx];
    if (!env || env.openedBy) return;
    playWhackHitSound(env.isBomb ? 'bomb' : 'jackpot', 2);
    setLixiPeekMode(false);
    setLixiLocalPeek({
      roundId: lixiGame.roundId,
      idx,
      isBomb: Boolean(env.isBomb),
    });
  };

  const handleDrawLixiEnvelope = async (idx) => {
    if (lixiPeekMode) {
      handlePeekLixiEnvelope(idx);
      return;
    }

    const latest = plantDataRef.current;
    const lg = latest.lixiGame || {};
    if (lg.status !== 'playing') return;
    const env = lg.envelopes?.[idx];
    if (!env || env.openedBy) return;
    if (lg.turn && lg.turn !== myRole) return;

    const canEarnToday = (latest.dailyLixiRounds?.[todayStr] || 0) < 1;
    const oppRole = myRole === 'boy' ? 'girl' : 'boy';
    const nextScores = {
      boy: Number(lg.scores?.boy || 0),
      girl: Number(lg.scores?.girl || 0),
    };
    const nextShields = {
      boy: Number(lg.shields?.boy || 0),
      girl: Number(lg.shields?.girl || 0),
    };

    let revealMsg = `${myDisplayName} mở "${env.symbol}": ${env.text}`;
    let shieldedHit = false;

    if (env.isBomb) {
      if (nextShields[myRole] > 0) {
        nextShields[myRole] -= 1;
        shieldedHit = true;
        revealMsg = `🛡️ ${myDisplayName} gặp 🧨 Pháo Xịt nhưng ĐƯỢC KHIÊN BẢO VỆ (-0đ)!`;
        playWhackHitSound('jackpot', 4);
      } else {
        nextScores[myRole] = Math.max(-20, nextScores[myRole] + (env.pts || -12));
        playWhackHitSound('bomb');
      }
    } else {
      nextScores[myRole] += env.pts || 0;
      if (env.stealPts) {
        const stolen = Math.min(Math.max(0, nextScores[oppRole]), env.stealPts);
        nextScores[oppRole] -= stolen;
        nextScores[myRole] += stolen;
        revealMsg = `🥷 ${myDisplayName} trộm gọn +${stolen}đ từ ${partnerName} & +${env.pts}đ!`;
      }
      if (env.grantShield) {
        nextShields[myRole] += 1;
      }
      playWhackHitSound(env.kind === 'jackpot' || env.stealPts ? 'jackpot' : 'hit', 3);
    }

    let nextEnvelopes = (lg.envelopes || []).map((e, i) =>
      i === idx ? { ...e, openedBy: myRole, blockedByShield: shieldedHit } : e
    );

    // Nếu trúng thẻ 🌀 Tráo Bao: xáo trộn vị trí & chữ thư pháp các bao chưa mở!
    if (env.shuffleRest) {
      const closedEnvs = nextEnvelopes.filter((e) => !e.openedBy);
      for (let i = closedEnvs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = closedEnvs[i];
        closedEnvs[i] = closedEnvs[j];
        closedEnvs[j] = tmp;
      }
      let ci = 0;
      nextEnvelopes = nextEnvelopes.map((e) => {
        if (e.openedBy) return e;
        const picked = closedEnvs[ci++];
        return { ...picked, symbol: e.symbol, id: e.id };
      });
      // Xóa kết quả soi cũ vì các bao đã tráo chỗ!
      setLixiLocalPeek({ roundId: lg.roundId, idx: null, isBomb: false });
      revealMsg = `🌀 ${myDisplayName} rút được Tráo Bàn (+6đ)! Tất cả bao chưa mở vừa đổi chỗ!`;
    }

    const unopenedAfter = nextEnvelopes.filter((e) => !e.openedBy);
    const onlyBombsLeft = unopenedAfter.length > 0 && unopenedAfter.every((e) => e.isBomb);
    const allDone = unopenedAfter.length === 0 || onlyBombsLeft;

    // Nếu chỉ còn toàn bom -> lật mở nốt cho cả 2 cùng xem vị trí bom
    if (onlyBombsLeft) {
      nextEnvelopes = nextEnvelopes.map((e) => (e.openedBy ? e : { ...e, openedBy: 'revealed_bomb' }));
    }

    const nextTurn = allDone ? lg.turn : env.extraTurn ? myRole : oppRole;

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

    let winner = null;
    let dareText = '';
    const nextRoundsMap = { ...(latest.dailyLixiRounds || {}) };

    if (allDone) {
      winner =
        nextScores.boy > nextScores.girl
          ? 'boy'
          : nextScores.girl > nextScores.boy
          ? 'girl'
          : 'draw';
      dareText = LIXI_DARES[Math.floor(Math.random() * LIXI_DARES.length)];

      if (canEarnToday) {
        const winBonusCoins = winner === 'draw' ? 10 : 18;
        nextCoins += winBonusCoins;
        nextExp += applyDecorExpBonus(12, latest.placedDecor);
        nextRoundsMap[todayStr] = (nextRoundsMap[todayStr] || 0) + 1;
      }

      triggerGardenFireworks(4);
      confetti({
        particleCount: 65,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#dc2626', '#facc15', '#fb7185'],
      });
    } else if (env.kind === 'jackpot' || env.stealPts) {
      confetti({
        particleCount: 35,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#dc2626', '#facc15', '#fb7185'],
      });
    }

    await saveAndSync({
      ...latest,
      exp: nextExp,
      level: getStageInfo(nextExp).level,
      coins: nextCoins,
      bonusLimits: nextBonus,
      dailyLixiRounds: nextRoundsMap,
      lixiGame: {
        ...lg,
        status: allDone ? 'finished' : 'playing',
        envelopes: nextEnvelopes,
        turn: nextTurn,
        scores: nextScores,
        shields: nextShields,
        winner,
        dareText,
        lastReveal: revealMsg,
        roundRewarded: allDone && canEarnToday,
      },
      lastLog: allDone
        ? `🧧 Đấu Trí Lì Xì xong: ${winner === 'draw' ? 'Hòa!' : `${winner === 'boy' ? boyName : girlName} thắng (${nextScores.boy}-${nextScores.girl})!`}`
        : `🧧 ${revealMsg}`,
    });
  };

  // ================= 4. ĐẬP SÂU ĐẤU TRƯỜNG GANH ĐUA (THƯỜNG 25S / KHÓ 30S) =================
  const whackRewardsToday = plantData.dailyWhackRewards?.[todayStr]?.[myRole] || 0;

  useEffect(() => {
    if (!whackState.active) return;

    const countdown = setInterval(() => {
      setWhackState((prev) => {
        if (!prev.active) return prev;
        if (prev.timeLeft <= 1) {
          return {
            ...prev,
            active: false,
            timeLeft: 0,
            endedNaturally: true,
            endReason: 'timeout',
            cells: Array(9).fill(null),
            malletHole: null,
          };
        }
        return { ...prev, timeLeft: prev.timeLeft - 1 };
      });
    }, 1000);

    // Nhịp trồi lên / thụt xuống tăng tốc dần theo điểm & giai đoạn Rush cuối trận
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

        const isHard = prev.mode === 'hard';
        const isRush = prev.timeLeft <= 9;
        const scoreFactor = Math.min(0.32, prev.score * 0.004);
        const speedScale = Math.max(0.56, (isHard ? 0.86 : 1.0) - scoreFactor - (isRush ? 0.14 : 0));
        const maxActive = isHard ? (isRush ? 4 : 3) : isRush ? 3 : 2;
        const spawnEveryMs = Math.round((isHard ? 360 : 460) * speedScale);
        const activeCount = nextCells.filter(Boolean).length;

        if (activeCount < maxActive && now - whackLastSpawnRef.current >= spawnEveryMs) {
          const emptyIndices = [];
          nextCells.forEach((c, idx) => {
            if (!c) emptyIndices.push(idx);
          });
          if (emptyIndices.length > 0) {
            const slot = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
            const pick = pickWhackEntity(prev.mode);
            const ttlBase = pick.minMs + Math.random() * (pick.maxMs - pick.minMs);
            const ttl = Math.max(460, Math.round(ttlBase * speedScale));
            nextCells[slot] = {
              ...pick,
              hp: pick.hp || 1,
              uid: Math.random(),
              spawnedAt: now,
              expiresAt: now + ttl,
            };
            whackLastSpawnRef.current = now;
            changed = true;
          }
        }

        const nextFuryActive = Boolean(prev.furyUntil && now < prev.furyUntil);
        if (nextFuryActive !== prev.isFuryActive) changed = true;

        return changed ? { ...prev, cells: nextCells, isFuryActive: nextFuryActive } : prev;
      });
    }, 130);

    return () => {
      clearInterval(countdown);
      clearInterval(spawner);
    };
  }, [whackState.active]);

  const prevWhackActiveRef = useRef(false);
  useEffect(() => {
    if (prevWhackActiveRef.current && !whackState.active && whackState.endedNaturally) {
      const finalScore = whackState.score;
      const isHard = whackState.mode === 'hard';
      const latest = plantDataRef.current;
      const todayUsed = latest.dailyWhackRewards?.[todayStr]?.[myRole] || 0;
      const bestField = isHard ? 'whackHardBest' : 'whackBest';
      const prevMyBest = latest[bestField]?.[myRole] || 0;
      const partnerBest = latest[bestField]?.[partnerRole] || 0;
      const isNewPersonalBest = finalScore > prevMyBest;
      const beatPartnerRecord = finalScore > partnerBest && finalScore > 0;

      let addCoins = 0;
      let addExp = 0;
      let addLimit = null;
      if (todayUsed < 2) {
        if (isHard && finalScore >= 35) {
          addCoins = finalScore >= 60 ? 32 : 18;
          addExp = applyDecorExpBonus(finalScore >= 60 ? 22 : 12, latest.placedDecor);
          if (finalScore >= 60) addLimit = { water: 1, sun: 1 };
        } else if (!isHard && finalScore >= 24) {
          addCoins = finalScore >= 45 ? 22 : 12;
          addExp = applyDecorExpBonus(finalScore >= 45 ? 14 : 8, latest.placedDecor);
          if (finalScore >= 45) addLimit = { water: 1 };
        }
      }

      // Thưởng nóng +8 Xu nếu lần đầu phá kỷ lục của đối phương!
      const rivalryBonusCoins = beatPartnerRecord && prevMyBest <= partnerBest ? 8 : 0;
      const totalCoinsEarned = addCoins + rivalryBonusCoins;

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

      if (totalCoinsEarned > 0 || isNewPersonalBest) {
        if (beatPartnerRecord || finalScore >= (isHard ? 55 : 40)) {
          triggerGardenFireworks(beatPartnerRecord ? 5 : 3);
        }
        saveAndSync({
          ...latest,
          exp: nextExp,
          level: getStageInfo(nextExp).level,
          coins: (latest.coins || 0) + totalCoinsEarned,
          bonusLimits: nextBonus,
          dailyWhackRewards: nextDailyWhack,
          [bestField]: {
            ...(latest[bestField] || {}),
            [myRole]: Math.max(prevMyBest, finalScore),
          },
          lastLog: beatPartnerRecord
            ? `🔥 ${myDisplayName} PHÁ KỶ LỤC Đập Sâu (${isHard ? 'Khó' : 'Thường'}) của ${partnerName}: ${finalScore}đ > ${partnerBest}đ!${totalCoinsEarned ? ` (+${totalCoinsEarned} Xu)` : ''}`
            : `🔨 ${myDisplayName} đạt ${finalScore}đ (Combo ${whackState.maxCombo}) Đập Sâu${totalCoinsEarned ? ` (+${totalCoinsEarned} Xu)` : ''}!`,
        });
      }

      // Mở Khung Chúc Mừng Phá Kỷ Lục nếu đạt kỷ lục mới hoặc vượt kỷ lục đối phương!
      if ((isNewPersonalBest || beatPartnerRecord) && finalScore > 0) {
        playNotificationChime();
        confetti({
          particleCount: beatPartnerRecord ? 90 : 55,
          spread: 85,
          origin: { y: 0.55 },
          colors: ['#facc15', '#dc2626', '#f43f5e', '#34d399', '#38bdf8'],
        });
        setWhackChallengeSent(false);
        setWhackRecordModal({
          finalScore,
          prevMyBest,
          partnerBest,
          isHard,
          maxCombo: whackState.maxCombo,
          hits: whackState.hits,
          misses: whackState.misses || 0,
          totalCoinsEarned,
          rivalryBonusCoins,
          addExp,
          beatPartnerRecord,
          isNewPersonalBest,
        });
      }

      const endPrefix = whackState.endReason === 'hearts' ? '💔 Hết tim! ' : '';
      setWhackState((prev) => ({
        ...prev,
        resultMsg:
          totalCoinsEarned > 0
            ? `${endPrefix}🎉 Đạt ${finalScore}đ (Combo x${prev.maxCombo})! +${totalCoinsEarned} Xu, +${addExp} EXP${beatPartnerRecord ? ' (Vượt kỷ lục đối phương! 🏆)' : ''}${addLimit ? ' & +lượt chăm' : ''}!`
            : beatPartnerRecord
            ? `${endPrefix}🏆 Đạt ${finalScore}đ — Đã VƯỢT KỶ LỤC của ${partnerName} (${partnerBest}đ)!`
            : todayUsed >= 2
            ? `${endPrefix}🎯 Đạt ${finalScore}đ (Combo x${prev.maxCombo})! (Đã nhận đủ 2 lượt thưởng hôm nay)`
            : `${endPrefix}😅 Đạt ${finalScore}đ (Cần ≥ ${isHard ? 35 : 24}đ để nhận Xu thưởng!).`,
      }));
    }
    prevWhackActiveRef.current = whackState.active;
  }, [
    whackState.active,
    whackState.endedNaturally,
    whackState.endReason,
    whackState.mode,
    whackState.score,
    whackState.maxCombo,
    whackState.hits,
    whackState.misses,
    myRole,
    partnerRole,
    myDisplayName,
    partnerName,
    todayStr,
    saveAndSync,
    triggerGardenFireworks,
  ]);

  const handleStartWhack = (mode = 'normal') => {
    whackLastSpawnRef.current = 0;
    setWhackRecordModal(null);
    setWhackChallengeSent(false);
    const isHard = mode === 'hard';
    setWhackState({
      active: true,
      mode: isHard ? 'hard' : 'normal',
      score: 0,
      combo: 0,
      maxCombo: 0,
      hits: 0,
      misses: 0,
      lives: WHACK_HARD_LIVES,
      furyUntil: 0,
      isFuryActive: false,
      overtookRival: false,
      showOvertakeBanner: false,
      timeLeft: isHard ? WHACK_HARD_SECONDS : WHACK_SECONDS,
      endedNaturally: false,
      endReason: '',
      cells: Array(9).fill(null),
      hitFeedback: Array(9).fill(null),
      malletHole: null,
      resultMsg: '',
    });
  };

  const handleSendWhackChallenge = async () => {
    if (!whackRecordModal || whackChallengeSent) return;
    const myAvatar =
      myRole === 'boy'
        ? coupleData.boy?.avatar || '/images/avatar-boy.svg'
        : coupleData.girl?.avatar || '/images/avatar-girl.svg';
    const modeLabel = whackRecordModal.isHard ? 'Đấu Trường Khó' : 'Vườn Thường';
    playNotificationChime();
    setWhackChallengeSent(true);
    await syncSendMessage({
      id: `msg_whack_${Date.now()}`,
      senderRole: myRole,
      senderName: myDisplayName,
      senderAvatar: myAvatar,
      text: `🏆 ${partnerName} ơi! Mình vừa lập kỷ lục mới ${whackRecordModal.finalScore}đ (Combo x${whackRecordModal.maxCombo}) ở Đập Sâu (${modeLabel})! Vào phá kỷ lục đi nè 🔨🔥`,
      timestamp: Date.now(),
    });
    const latest = plantDataRef.current;
    await saveAndSync({
      ...latest,
      careLogs: appendGardenLog(
        latest.careLogs,
        myDisplayName,
        `khiêu chiến Đập Sâu (${whackRecordModal.finalScore}đ) tới ${partnerName} 🏆`
      ),
      lastLog: `📣 ${myDisplayName} vừa gửi lời khiêu chiến ${whackRecordModal.finalScore}đ Đập Sâu tới ${partnerName}!`,
    });
  };

  const handleHitWhackCell = (idx) => {
    if (!whackState.active) return;
    const item = whackState.cells[idx];
    const swingUid = Math.random();
    const now = Date.now();

    if (!item) {
      playWhackHitSound('miss');
      setWhackState((prev) => {
        const missPenalty = prev.mode === 'hard' ? 2 : 1;
        const nextFeedback = [...prev.hitFeedback];
        nextFeedback[idx] = { text: `Hụt -${missPenalty}`, tone: 'miss', uid: swingUid };
        return {
          ...prev,
          score: Math.max(0, prev.score - missPenalty),
          combo: 0,
          misses: (prev.misses || 0) + 1,
          malletHole: { idx, uid: swingUid },
          hitFeedback: nextFeedback,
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
      }, 320);
      return;
    }

    const isHazard = Boolean(item.isHazard);
    // Sâu giáp 2 hit: đập nhát 1 làm nứt giáp & giữ nguyên trên hố!
    if (!isHazard && (item.hp || 1) > 1) {
      playWhackHitSound('hit', whackState.combo + 1);
      setWhackState((prev) => {
        const nextCells = [...prev.cells];
        if (nextCells[idx]) {
          nextCells[idx] = {
            ...nextCells[idx],
            hp: (nextCells[idx].hp || 2) - 1,
            badge: '💥1 HIT',
            expiresAt: Math.max(nextCells[idx].expiresAt, now + 850),
          };
        }
        const nextFeedback = [...prev.hitFeedback];
        nextFeedback[idx] = { text: '🛡️ Nứt giáp!', tone: 'good', uid: swingUid };
        return {
          ...prev,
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
      }, 380);
      return;
    }

    const isJackpot =
      item.type === 'king' ||
      item.type === 'armored' ||
      item.type === 'lixi' ||
      item.type === 'clock' ||
      item.type === 'lightning';
    playWhackHitSound(isHazard ? 'bomb' : isJackpot ? 'jackpot' : 'hit', whackState.combo + 1);

    setWhackState((prev) => {
      const nextCells = [...prev.cells];
      nextCells[idx] = null;

      const isHard = prev.mode === 'hard';
      const isFury = prev.furyUntil && now < prev.furyUntil;
      const nextCombo = isHazard ? 0 : prev.combo + 1;
      const comboMult = nextCombo >= 10 ? 2 : nextCombo >= 5 ? 1.5 : 1;
      const totalMult = comboMult * (isFury ? 2 : 1);
      const deltaPts = isHazard ? item.pts : Math.round(item.pts * totalMult);
      const nextLives = isHazard && isHard ? Math.max(0, prev.lives - 1) : prev.lives;
      const outOfLives = isHard && nextLives <= 0;
      const nextFuryUntil = item.furyMs ? Math.max(prev.furyUntil || 0, now + item.furyMs) : prev.furyUntil;

      const nextFeedback = [...prev.hitFeedback];
      nextFeedback[idx] = {
        text: isHazard
          ? `${item.type === 'bee' ? '🐝' : '💣'} ${deltaPts}${isHard ? ' -1❤️' : '!'}`
          : item.furyMs
          ? `⚡ X2 FURY!`
          : item.bonusTime
          ? `+${deltaPts} & +${item.bonusTime}s!`
          : `+${deltaPts}${totalMult > 1 ? ` x${totalMult}` : ''}`,
        tone: isHazard ? 'bomb' : isJackpot || totalMult > 1 ? 'great' : 'good',
        uid: swingUid,
      };

      const nextScore = Math.max(0, prev.score + deltaPts);
      const bestField = isHard ? 'whackHardBest' : 'whackBest';
      const rivalTarget = plantDataRef.current?.[bestField]?.[partnerRole] || 0;
      const justOvertook = rivalTarget > 0 && !prev.overtookRival && nextScore > rivalTarget;
      if (justOvertook) {
        playWhackHitSound('jackpot', 10);
        setTimeout(() => {
          setWhackState((p) => (p.active ? { ...p, showOvertakeBanner: false } : p));
        }, 2200);
      }

      return {
        ...prev,
        active: outOfLives ? false : prev.active,
        endedNaturally: outOfLives ? true : prev.endedNaturally,
        endReason: outOfLives ? 'hearts' : prev.endReason,
        lives: nextLives,
        furyUntil: nextFuryUntil,
        isFuryActive: Boolean(nextFuryUntil && now < nextFuryUntil) && !outOfLives,
        overtookRival: prev.overtookRival || justOvertook,
        showOvertakeBanner: prev.showOvertakeBanner || justOvertook,
        score: nextScore,
        combo: nextCombo,
        maxCombo: Math.max(prev.maxCombo, nextCombo),
        hits: isHazard ? prev.hits : prev.hits + 1,
        timeLeft: item.bonusTime ? prev.timeLeft + item.bonusTime : prev.timeLeft,
        cells: outOfLives ? Array(9).fill(null) : nextCells,
        hitFeedback: nextFeedback,
        malletHole: outOfLives ? null : { idx, uid: swingUid },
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

  // ================= 6. Ô ĂN QUAN 3D (DÂN GIAN PVP MỜI ĐỐI PHƯƠNG) =================
  const oaqGame = plantData.oanquanGame || createDefaultOAnQuanState();
  const oaqRewardsToday = plantData.dailyOAnQuanRewards?.[todayStr] || 0;
  const isOaqInviteForMe = oaqGame.status === 'invited' && oaqGame.guest === myRole;
  const isMyOaqTurn = oaqGame.status === 'playing' && oaqGame.turn === myRole;

  useEffect(() => {
    if (isOaqInviteForMe && oaqGame.matchId && lastNotifiedOaqInviteRef.current !== oaqGame.matchId) {
      lastNotifiedOaqInviteRef.current = oaqGame.matchId;
      playNotificationChime();
      sendLocalNotification({
        title: `♟️ ${oaqGame.hostName} mời bạn đấu Ô Ăn Quan 3D!`,
        body: 'Vào Vườn Đào chấp nhận lời mời để bắt đầu ván cờ ngay 💕',
      });
    }
  }, [isOaqInviteForMe, oaqGame.matchId, oaqGame.hostName]);

  const handleInviteOAnQuan = async () => {
    const latest = plantDataRef.current;
    const matchId = `oaq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nextState = {
      ...createDefaultOAnQuanState(),
      status: 'invited',
      matchId,
      host: myRole,
      hostName: myDisplayName,
      guest: partnerRole,
      turn: myRole,
      invitedAt: Date.now(),
      updatedAt: Date.now(),
    };
    setOaqSelectedCell(null);
    await saveAndSync({
      ...latest,
      oanquanGame: nextState,
      lastLog: `♟️ ${myDisplayName} đã gửi lời mời đấu Ô Ăn Quan 3D tới ${partnerName}!`,
    });
  };

  const handleRespondOAnQuanInvite = async (accept) => {
    const latest = plantDataRef.current;
    const cur = latest.oanquanGame || createDefaultOAnQuanState();
    if (cur.status !== 'invited') return;

    if (!accept) {
      setOaqSelectedCell(null);
      await saveAndSync({
        ...latest,
        oanquanGame: createDefaultOAnQuanState(),
        lastLog: `♟️ ${myDisplayName} tạm hoãn lời mời Ô Ăn Quan 3D.`,
      });
      return;
    }

    playNotificationChime();
    setOaqSelectedCell(null);
    setEarnTab('oanquan');
    setGameModalOpen(true);

    await saveAndSync({
      ...latest,
      oanquanGame: {
        ...cur,
        status: 'playing',
        board: createInitialOAnQuanBoard(),
        scores: {
          boy: { quan: 0, dan: 0, debt: 0 },
          girl: { quan: 0, dan: 0, debt: 0 },
        },
        turn: cur.host || 'boy',
        moveCount: 0,
        lastMove: null,
        winner: null,
        finalTotals: null,
        rewardGranted: false,
        updatedAt: Date.now(),
      },
      lastLog: `♟️ ${myDisplayName} đã nhận lời thách đấu Ô Ăn Quan 3D! Ván cờ bắt đầu!`,
    });
  };

  const handleExitOAnQuan = async () => {
    setOaqSelectedCell(null);
    await saveAndSync({
      ...plantDataRef.current,
      oanquanGame: createDefaultOAnQuanState(),
    });
  };

  const handleMakeOAnQuanMove = async (cellIdx, step) => {
    const latest = plantDataRef.current;
    const cur = latest.oanquanGame;
    if (!cur || cur.status !== 'playing' || cur.turn !== myRole) return;

    const boardBefore = cur.board.map((c) => ({ ...c }));
    const res = simulateOAnQuanMove(cur.board, cur.scores, myRole, cellIdx, step);
    if (!res.valid) return;

    setOaqSelectedCell(null);
    const moveId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;

    let nextCoins = latest.coins || 0;
    let nextExp = latest.exp || 0;
    let nextDailyOaq = latest.dailyOAnQuanRewards || {};
    let rewardGranted = false;

    if (res.gameOver) {
      const canReward = (nextDailyOaq?.[todayStr] || 0) < 3;
      if (canReward) {
        const addCoins = res.winner === 'draw' ? 18 : 26;
        const addExp = applyDecorExpBonus(18, latest.placedDecor);
        nextCoins += addCoins;
        nextExp += addExp;
        nextDailyOaq = { ...nextDailyOaq, [todayStr]: (nextDailyOaq?.[todayStr] || 0) + 1 };
        rewardGranted = true;
      }
      triggerGardenFireworks(4);
      confetti({
        particleCount: 55,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#dc2626', '#facc15', '#fb7185'],
      });
    }

    const winLabel =
      res.winner === 'boy'
        ? boyName
        : res.winner === 'girl'
        ? girlName
        : 'Hòa nhau';

    await saveAndSync({
      ...latest,
      exp: nextExp,
      level: getStageInfo(nextExp).level,
      coins: nextCoins,
      dailyOAnQuanRewards: nextDailyOaq,
      oanquanGame: {
        ...cur,
        status: res.gameOver ? 'finished' : 'playing',
        board: res.board,
        scores: res.scores,
        turn: res.nextTurn,
        moveCount: (cur.moveCount || 0) + 1,
        lastMove: {
          moveId,
          by: myRole,
          byName: myDisplayName,
          cell: cellIdx,
          step,
          gainedQuan: res.gainedQuan,
          gainedDan: res.gainedDan,
          gainedPoints: res.gainedPoints,
          boardBefore,
          trace: res.trace,
        },
        winner: res.winner,
        finalTotals: res.finalTotals,
        rewardGranted,
        updatedAt: Date.now(),
      },
      lastLog: res.gameOver
        ? `🏆 Ô Ăn Quan 3D kết thúc: ${winLabel} thắng (${res.finalTotals.boy} - ${res.finalTotals.girl})${rewardGranted ? ' (+Xu & EXP!)' : ''}`
        : res.gainedPoints > 0
        ? `♟️ ${myDisplayName} ăn +${res.gainedPoints}đ ở Ô Ăn Quan 3D!`
        : `♟️ ${myDisplayName} vừa rải quân, tới lượt ${res.nextTurn === 'boy' ? boyName : girlName}!`,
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
      setCart({ pots: [], stands: [], backdrops: [], items: {} });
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
  const currentStand =
    STAND_STYLES.find((s) => s.id === (plantData.standStyle || 'wood_classic')) || STAND_STYLES[0];

  const careStreakCount = plantData.careStreak?.count || 0;
  const todayQuestState = plantData.dailyQuests?.[todayStr] || {};
  const dailyQuestItems = [
    {
      id: 'balanced',
      label: 'Vườn cân bằng (x1.5 EXP)',
      ready: isGardenBalancedReady || isHealthyBoost,
      claimed: Boolean(todayQuestState.claimed?.balanced),
      coins: 12,
      exp: 15,
    },
    {
      id: 'clean',
      label: 'Dọn sạch sâu hoặc sương 1 lần',
      ready: Boolean(todayQuestState.cleanedHazard),
      claimed: Boolean(todayQuestState.claimed?.clean),
      coins: 10,
      exp: 12,
    },
    {
      id: 'play',
      label: 'Hoàn thành 1 ván mini-game đôi',
      ready:
        (plantData.dailyMemoryRewards?.[todayStr] || 0) +
          (plantData.dailyQuizRewards?.[todayStr] || 0) +
          (plantData.dailyWhackRewards?.[todayStr] || 0) +
          (plantData.dailyCodeRewards?.[todayStr] || 0) +
          (plantData.dailyOAnQuanRewards?.[todayStr] || 0) >=
        1,
      claimed: Boolean(todayQuestState.claimed?.play),
      coins: 15,
      exp: 18,
    },
  ];
  const claimableQuestCount = dailyQuestItems.filter((q) => q.ready && !q.claimed).length;

  return (
    <div className="flex-1 h-full min-h-0 max-w-2xl w-full mx-auto flex flex-col overflow-hidden text-center animate-in fade-in">
      {/* KHUNG VƯỜN ĐÀO 3D ZIN MÀN HÌNH (100% FIT VIEWPORT - KHÔNG KÉO SCROLL) */}
      <div
        className={`flex-1 min-h-0 flex flex-col rounded-[1.5rem] sm:rounded-[2rem] p-2.5 sm:p-4 border-2 border-b-[5px] shadow-[0_22px_50px_-12px_rgba(225,29,72,0.28)] bg-gradient-to-b ${currentBackdrop.containerClass} relative overflow-hidden transition-colors duration-500 ${
          currentBackdrop.darkText ? 'border-amber-400/60 text-amber-50' : 'border-rose-200/95'
        }`}
      >
        <canvas
          ref={gardenFwCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        />

        {/* Top Bar 3D Pills gọn trong 1 hàng */}
        <div className="relative z-10 shrink-0 flex items-center justify-between gap-1.5 mb-1.5">
          <div className="flex items-center gap-1 min-w-0">
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/95 border border-b-2 border-rose-200 text-rose-700 text-[11px] sm:text-xs font-bold shadow-sm truncate">
              <span>🌸 Cấp {stageInfo.level}/10</span>
              <span className="hidden sm:inline truncate">• {stageInfo.title}</span>
            </div>
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-50/95 text-orange-700 border border-b-2 border-orange-200 shadow-xs shrink-0"
              title="Chuỗi ngày chăm cây liên tiếp (thưởng ở mốc 3, 7, 14, 27 ngày)"
            >
              🔥 {careStreakCount}d
            </span>
            <span className="hidden xs:inline-flex text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50/95 text-red-700 border border-b-2 border-red-200 shadow-xs shrink-0">
              {stageInfo.isTet27Reached ? '🎆 27 Tết!' : `⏳ ${stageInfo.daysToTet27}N`}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isShieldActive && (
              <span className="bg-emerald-600 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold shadow-xs" title="Khiên bảo vệ đang bật">
                🛡️
              </span>
            )}
            {decorExpBonusPct > 0 && (
              <span className="bg-amber-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold shadow-xs">
                +{decorExpBonusPct}%
              </span>
            )}
            {isCoopSynergy && (
              <span className="bg-pink-600 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold shadow-xs" title="Cả hai cùng chăm hôm nay">
                💕 +25%
              </span>
            )}
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-b from-amber-100 to-amber-200 border border-b-2 border-amber-400 text-amber-900 text-[11px] sm:text-xs font-bold shadow-sm">
              <span>🪙 {plantData.coins || 0}</span>
            </div>
          </div>
        </div>

        {/* Sân khấu WebGL Three.js 3D co giãn vừa khít chiều cao còn lại */}
        <div
          className={`relative flex-1 min-h-[160px] rounded-2xl sm:rounded-3xl border overflow-hidden ${
            currentBackdrop.darkText
              ? 'bg-gradient-to-b from-[#1a040e]/75 via-[#2a0717]/60 to-[#120309]/85 border-amber-400/30 shadow-inner'
              : 'bg-gradient-to-b from-rose-100/40 via-white/35 to-amber-100/50 border-white/80 shadow-[inset_0_2px_18px_rgba(244,63,94,0.08)]'
          }`}
        >
          {/* Nhãn trạng thái nổi gọn góc trái sân khấu */}
          <div className="pointer-events-none absolute top-2 left-2.5 z-30 flex flex-wrap items-center gap-1">
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shadow-2xs backdrop-blur-xs ${
                smartAdvice.tone === 'urgent'
                  ? 'bg-amber-50/95 border-amber-300 text-amber-900'
                  : smartAdvice.tone === 'warn'
                  ? 'bg-rose-50/95 border-rose-300 text-rose-800'
                  : smartAdvice.tone === 'optimal'
                  ? 'bg-emerald-50/95 border-emerald-300 text-emerald-800'
                  : 'bg-white/90 border-rose-200 text-slate-700'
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
            {stageInfo.waitingForTet27 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600/90 text-white shadow-2xs">
                🌷 Đợi 27 Tết bung hoa
              </span>
            )}
          </div>

          {floatingPop && (
            <div className="pointer-events-none absolute top-9 inset-x-0 z-30 flex justify-center">
              <span className="px-3 py-1 rounded-full bg-gradient-to-r from-red-600 to-rose-500 text-white text-[11px] font-bold shadow-lg border border-rose-200 animate-bounce">
                {floatingPop}
              </span>
            </div>
          )}

          {/* Banner mời chơi Ô Ăn Quan 3D realtime ngay trên Vườn Đào */}
          {isOaqInviteForMe && (
            <div className="absolute bottom-8 inset-x-2.5 sm:inset-x-6 z-30 flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-gradient-to-r from-amber-900/95 via-red-900/95 to-amber-900/95 border-2 border-amber-300 text-amber-50 shadow-2xl animate-in zoom-in-95">
              <div className="text-left min-w-0">
                <div className="text-[11px] sm:text-xs font-bold text-amber-200 truncate">
                  ♟️ {oaqGame.hostName} mời bạn đấu Ô Ăn Quan 3D!
                </div>
                <div className="text-[10px] text-amber-100/80">
                  Bấm chấp nhận để vào bàn gỗ 3D ngay
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRespondOAnQuanInvite(false)}
                  className="px-2 py-1 rounded-full bg-white/15 hover:bg-white/25 text-[10px] font-bold cursor-pointer"
                >
                  Từ chối
                </button>
                <button
                  type="button"
                  onClick={() => handleRespondOAnQuanInvite(true)}
                  className="px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-red-950 text-[11px] font-extrabold shadow cursor-pointer hover:scale-105 transition"
                >
                  Chấp nhận ⚔️
                </button>
              </div>
            </div>
          )}

          <PeachTree3DScene
            fillParent
            level={stageInfo.level}
            pot={currentPot}
            stand={currentStand}
            placedDecor={plantData.placedDecor}
            backdropId={currentBackdrop.id}
            activeEffect={activeEffect}
            hasPest={hasPest}
            hasDew={hasDew}
            pestSecondsLeft={pestSecondsLeft}
            dewSecondsLeft={dewSecondsLeft}
            coupleMonogram={coupleMonogram}
            treeWishes={plantData.treeWishes || []}
            onTreeClick={handleTreeTap}
            onCollectBonus={handleCollectBonus}
            onWishClick={(w) => setViewingWish(w)}
            onCaptureSnapshot={(dataUrl) => setCapturedTreeImg(dataUrl)}
          />
        </div>

        {/* Thanh EXP + 3 Chỉ số gọn trong 1 cụm */}
        <div className="relative z-10 shrink-0 mt-1.5 space-y-1">
          <div className={`flex justify-between text-[11px] font-semibold px-0.5 ${currentBackdrop.darkText ? 'text-amber-100' : 'text-slate-600'}`}>
            <span className="flex items-center gap-1 truncate">
              <Heart className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
              <span className="truncate">{boyName} &amp; {girlName}</span>
            </span>
            <span className={currentBackdrop.darkText ? 'text-amber-300 font-bold shrink-0' : 'text-rose-600 font-bold shrink-0'}>
              {plantData.exp || 0} {stageInfo.level < 10 ? `/ ${stageInfo.nextExp} EXP` : 'EXP ✨'}
            </span>
          </div>
          <div className="w-full h-2.5 bg-rose-100/80 rounded-full overflow-hidden border border-rose-200 shadow-inner p-0.5">
            <div
              className="h-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 rounded-full transition-all duration-700 shadow-xs"
              style={{ width: `${stageInfo.progress}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            {[
              { label: 'Ẩm', full: 'Độ ẩm', val: currentStats.water, icon: '💧', bar: currentStats.water >= 88 ? 'bg-blue-600' : 'bg-sky-400' },
              { label: 'Nắng', full: 'Nắng', val: currentStats.sun, icon: '☀️', bar: 'bg-amber-400' },
              { label: 'Phân', full: 'Dinh dưỡng', val: currentStats.nutrient, icon: '✨', bar: 'bg-emerald-400' },
            ].map((st) => (
              <div key={st.label} className="bg-white/95 rounded-xl px-2 py-1 border border-b-2 border-rose-200 text-left space-y-0.5 shadow-2xs">
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-700">
                  <span>
                    {st.icon} <span className="sm:hidden">{st.label}</span>
                    <span className="hidden sm:inline">{st.full}</span>
                  </span>
                  <span>{st.val}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className={`h-full ${st.bar} rounded-full transition-all duration-500`} style={{ width: `${st.val}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4 Nút Chăm Sóc nhanh 1 hàng */}
        <div className="relative z-10 shrink-0 grid grid-cols-4 gap-1.5 mt-1.5">
          {[
            { key: 'water', label: 'Tưới', full: 'Tưới Nước', icon: Droplets },
            { key: 'sun', label: 'Nắng', full: 'Tắm Nắng', icon: Sun },
            { key: 'nutrient', label: 'Bón', full: 'Bón Phân', icon: Sparkles },
            { key: 'music', label: 'Nhạc', full: 'Nghe Nhạc', icon: Music },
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
                className={`relative py-1.5 px-1 rounded-xl text-[11px] font-bold border transition flex flex-col items-center justify-center gap-0.5 ${
                  disabled
                    ? 'bg-slate-100 text-slate-400 border-slate-200 border-b-2 cursor-not-allowed'
                    : isRec
                    ? 'bg-gradient-to-b from-amber-50 to-rose-50 text-red-700 border-amber-400 border-b-3 ring-1 ring-amber-200 cursor-pointer active:translate-y-0.5 shadow-xs'
                    : 'bg-white/95 hover:bg-rose-50 text-slate-700 border-rose-200 border-b-3 cursor-pointer active:translate-y-0.5 shadow-xs'
                }`}
              >
                {isRec && (
                  <span className="absolute -top-1.5 right-1 w-2 h-2 rounded-full bg-red-600 ring-2 ring-white" title="Gợi ý chăm sóc" />
                )}
                {bonusAmt > 0 && (
                  <span className="absolute -top-1.5 left-1 text-[8px] bg-emerald-600 text-white px-1 rounded-full">
                    +{bonusAmt}
                  </span>
                )}
                <div className="flex items-center gap-1">
                  <Icon className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span className="sm:hidden">{act.label}</span>
                  <span className="hidden sm:inline">{act.full}</span>
                </div>
                <span className="text-[9px] font-semibold opacity-75">
                  {used}/{limit}
                </span>
              </button>
            );
          })}
        </div>

        {/* Thanh Dock Mở Box Thao Tác & Mini-Game */}
        <div className="relative z-10 shrink-0 mt-1.5 pt-1.5 border-t border-rose-200/50 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar pr-11 sm:pr-0">
          <button
            type="button"
            onClick={() => triggerGardenFireworks(stageInfo.level >= 8 ? 6 : 3)}
            disabled={isFireworkBursting}
            className="px-2.5 py-1.5 rounded-full bg-gradient-to-r from-rose-600 to-red-600 text-white font-bold text-[11px] shadow flex items-center gap-1 shrink-0 hover:scale-105 transition cursor-pointer disabled:opacity-60"
          >
            <Flame className="w-3.5 h-3.5 text-yellow-300" />
            <span>Pháo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEarnTab(isOaqInviteForMe || oaqGame.status === 'playing' ? 'oanquan' : null);
              setGameModalOpen(true);
            }}
            className="relative px-2.5 sm:px-3 py-1.5 rounded-full bg-gradient-to-r from-red-600 to-rose-500 text-white font-bold text-[11px] shadow flex items-center gap-1 shrink-0 hover:scale-105 transition cursor-pointer"
          >
            <Gamepad2 className="w-3.5 h-3.5 text-amber-200" />
            <span>Mini-Game</span>
            {isOaqInviteForMe && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-300 text-red-950 text-[9px] font-extrabold animate-bounce">
                Mời!
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMarketPanel(marketPanel === 'shop' ? null : 'shop')}
            className="px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-bold shadow flex items-center gap-1 shrink-0 bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:scale-105 transition cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Siêu Thị{cartItemCount > 0 ? ` (${cartItemCount})` : ''}</span>
          </button>

          {cartItemCount > 0 && (
            <button
              type="button"
              onClick={() => setMarketPanel('cart')}
              className="px-2 py-1.5 rounded-full text-[11px] font-bold bg-red-600 text-white shadow flex items-center gap-1 shrink-0 hover:scale-105 transition cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>{cartItemCount}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMarketPanel(marketPanel === 'bag' ? null : 'bag')}
            className="px-2.5 py-1.5 rounded-full text-[11px] font-bold border bg-white/95 text-rose-700 border-rose-200 hover:bg-rose-50 transition flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Package className="w-3.5 h-3.5" />
            <span>Kho ({totalPlacedDecorCount}/{totalOwnedDecorCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGardenExtras('quests')}
            className="relative px-2.5 py-1.5 rounded-full text-[11px] font-bold border bg-white/95 text-amber-800 border-amber-200 hover:bg-amber-50 transition flex items-center gap-1 shrink-0 cursor-pointer"
            title="Nhiệm vụ, Điều ước, Nhật ký, Nhắc đối phương & Reset"
          >
            <span>🎯 Tiện ích</span>
            {claimableQuestCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[9px] font-extrabold">
                {claimableQuestCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* BOX TIỆN ÍCH VƯỜN ĐÀO (PORTAL: NHIỆM VỤ / ĐIỀU ƯỚC 3D / NHẬT KÝ / NHẮC / RESET) */}
      {showGardenExtras &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm p-0 sm:p-4 overscroll-none"
            onClick={() => setShowGardenExtras(false)}
          >
            <div
              className="w-full max-w-lg max-h-[82dvh] bg-white rounded-t-3xl sm:rounded-3xl border-2 border-rose-200 shadow-2xl flex flex-col overflow-hidden text-left text-slate-800 animate-in zoom-in-95"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 bg-gradient-to-r from-rose-50 via-white to-amber-50 border-b border-rose-200 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {[
                    { id: 'quests', label: `🎯 Nhiệm vụ${claimableQuestCount > 0 ? ` (${claimableQuestCount})` : ''}` },
                    { id: 'wishes', label: `🎀 Điều ước (${(plantData.treeWishes || []).length})` },
                    { id: 'logs', label: '📜 Nhật ký' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setShowGardenExtras(tab.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                        showGardenExtras === tab.id
                          ? 'bg-rose-600 text-white shadow'
                          : 'bg-white border border-rose-200 text-slate-700 hover:bg-rose-50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowGardenExtras(false)}
                  className="w-8 h-8 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Đóng hộp tiện ích"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
                {showGardenExtras === 'quests' && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-amber-800 flex items-center justify-between">
                      <span>🎯 Nhiệm Vụ Hôm Nay</span>
                      <span className="text-[10px] font-normal text-slate-500">Reset mỗi ngày</span>
                    </div>
                    {dailyQuestItems.map((q) => (
                      <div key={q.id} className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-xl bg-amber-50/60 border border-amber-200">
                        <div>
                          <div className="font-semibold text-slate-800">{q.label}</div>
                          <div className="text-[10px] text-amber-700">Thưởng: +{q.coins} Xu • +{q.exp} EXP</div>
                        </div>
                        <button
                          type="button"
                          disabled={!q.ready || q.claimed}
                          onClick={() => handleClaimDailyQuest(q.id, q.ready, q.coins, q.exp, q.label)}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                            q.claimed
                              ? 'bg-emerald-100 text-emerald-700 cursor-default'
                              : q.ready
                              ? 'bg-red-600 text-white hover:bg-red-700 cursor-pointer shadow-xs'
                              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {q.claimed ? '✓ Đã nhận' : q.ready ? 'Nhận thưởng' : 'Chưa xong'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {showGardenExtras === 'wishes' && (
                  <div className="space-y-3">
                    <form onSubmit={handleAddTreeWish} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={wishInput}
                        onChange={(e) => setWishInput(e.target.value)}
                        maxLength={70}
                        placeholder="Viết điều ước treo dải lụa đỏ lên cây đào 3D..."
                        className="flex-1 px-3 py-2 rounded-xl bg-rose-50/70 border border-rose-200 text-xs text-slate-800 focus:outline-none focus:border-rose-400"
                      />
                      <button
                        type="submit"
                        disabled={!wishInput.trim()}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold disabled:opacity-45 cursor-pointer"
                      >
                        Treo 🎀
                      </button>
                    </form>
                    {(plantData.treeWishes || []).length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-4">Chưa có dải điều ước nào treo trên cây 3D.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {(plantData.treeWishes || []).map((w) => (
                          <div key={w.id} className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-rose-50/60 border border-rose-100">
                            <div className="min-w-0 truncate">
                              <span className="font-bold text-rose-700">{w.authorName}: </span>
                              <span className="text-slate-700">{w.text}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteTreeWish(w.id)}
                              className="text-rose-400 hover:text-rose-600 shrink-0 cursor-pointer"
                              title="Gỡ dải lụa"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {showGardenExtras === 'logs' && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-700">📜 Nhật Ký Vườn Đào</div>
                    {(plantData.careLogs || []).length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-4">Chưa có hoạt động nào.</p>
                    ) : (
                      (plantData.careLogs || []).map((lg) => (
                        <div key={lg.id} className="text-xs text-slate-600 flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 last:border-0 last:pb-0">
                          <span className="truncate">
                            <strong className="text-rose-700">{lg.actor}</strong> {lg.text}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0">{lg.time}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="px-4 py-3 bg-rose-50/80 border-t border-rose-200 flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRemindPartner}
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-white hover:bg-pink-50 text-pink-700 border border-pink-200 flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Nhắc {partnerName}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetPlant}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white text-slate-500 hover:text-red-600 hover:bg-rose-50 border border-rose-200 flex items-center gap-1 cursor-pointer"
                  title="Reset toàn bộ cây, đồ & Xu về 0 để chơi lại từ đầu"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset vườn</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* POPUP ĐỌC DẢI LỤA ĐIỀU ƯỚC KHI CHẠM VÀO TRÊN CÂY 3D */}
      {viewingWish &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
            onClick={() => setViewingWish(null)}
          >
            <div
              className="w-full max-w-xs rounded-3xl bg-gradient-to-b from-red-700 to-rose-900 border-2 border-amber-300 p-5 text-center text-amber-50 shadow-2xl space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-3xl">🎀🧧</div>
              <h5 className="font-serif font-bold text-amber-200 text-sm">
                Điều Ước Trên Cành Đào
              </h5>
              <p className="text-sm font-serif italic text-white leading-relaxed">
                &ldquo;{viewingWish.text}&rdquo;
              </p>
              <div className="text-[11px] text-amber-200/80">
                — {viewingWish.authorName} —
              </div>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleDeleteTreeWish(viewingWish.id)}
                  className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] text-rose-200 cursor-pointer"
                >
                  Gỡ dải lụa
                </button>
                <button
                  type="button"
                  onClick={() => setViewingWish(null)}
                  className="px-4 py-1 rounded-full bg-amber-400 text-red-950 text-xs font-bold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* POPUP XEM ẢNH CHỤP CÂY ĐÀO 3D & GỬI SANG LOCKET */}
      {capturedTreeImg &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
            onClick={() => setCapturedTreeImg(null)}
          >
            <div
              className="w-full max-w-sm rounded-3xl bg-white border-2 border-rose-200 p-4 text-center shadow-2xl space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h5 className="font-serif font-bold text-sm text-rose-700">📸 Ảnh Kỷ Niệm Cây Đào 3D</h5>
                <button
                  type="button"
                  onClick={() => setCapturedTreeImg(null)}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img
                src={capturedTreeImg}
                alt="Cây đào 3D"
                className="w-full rounded-2xl border border-rose-200 shadow-inner"
              />
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={capturedTreeImg}
                  download={`vuon-dao-cap-${stageInfo.level}.jpg`}
                  className="py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải ảnh</span>
                </a>
                <button
                  type="button"
                  disabled={isSendingToLocket}
                  onClick={handleSendSnapshotToLocket}
                  className="py-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-bold flex items-center justify-center gap-1 shadow cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingToLocket ? 'Đang gửi...' : 'Gửi lên Locket'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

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
                    { id: 'stands', label: `🪵 Đế (${STAND_STYLES.length})` },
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
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                        {POT_STYLES.map((pot) => {
                          const isOwned = (plantData.unlockedPots || ['clay']).includes(pot.id);
                          const inCart = cart.pots.includes(pot.id);
                          return (
                            <div
                              key={pot.id}
                              className={`p-3 rounded-2xl border flex flex-col justify-between gap-2 text-center transition ${
                                isOwned
                                  ? 'bg-emerald-50/75 border-emerald-200'
                                  : inCart
                                  ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-200'
                                  : 'bg-gradient-to-b from-white to-amber-50/30 border-slate-200 hover:border-rose-300'
                              }`}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-1 mb-1">
                                  <span className="px-1.5 py-0.5 rounded-full bg-amber-100/80 text-amber-800 text-[9px] font-bold">
                                    {pot.tier}
                                  </span>
                                  <span className="text-sm">{pot.badge}</span>
                                </div>
                                <PotMiniPreview3D pot={pot} size={58} />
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
                                {isOwned ? '✓ Trong Kho' : inCart ? '✓ Đã chọn' : '+ Thêm giỏ'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {shopCategory === 'stands' && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {STAND_STYLES.map((st) => {
                          const isOwned = (plantData.unlockedStands || ['wood_classic']).includes(st.id);
                          const inCart = (cart.stands || []).includes(st.id);
                          return (
                            <div
                              key={st.id}
                              className={`p-3 rounded-2xl border flex flex-col justify-between gap-2 text-center transition ${
                                isOwned
                                  ? 'bg-emerald-50/75 border-emerald-200'
                                  : inCart
                                  ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-200'
                                  : 'bg-gradient-to-b from-white to-amber-50/30 border-slate-200 hover:border-rose-300'
                              }`}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-1 mb-1">
                                  <span className="px-1.5 py-0.5 rounded-full bg-amber-100/80 text-amber-800 text-[9px] font-bold">
                                    {st.tier}
                                  </span>
                                  <span className="text-sm">{st.badge}</span>
                                </div>
                                <StandMiniPreview3D stand={st} size={58} />
                                <div className="text-xs font-bold text-slate-800 mt-1 truncate">{st.name}</div>
                                <div className="text-[11px] font-bold text-amber-700 mt-0.5">
                                  {isOwned ? 'Đã sở hữu' : `🪙 ${st.price} Xu`}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={isOwned}
                                onClick={() => toggleCartStand(st.id)}
                                className={`w-full py-1.5 rounded-xl text-[11px] font-bold transition ${
                                  isOwned
                                    ? 'bg-emerald-100 text-emerald-700 cursor-default'
                                    : inCart
                                    ? 'bg-amber-500 text-white hover:bg-amber-600 cursor-pointer'
                                    : 'bg-red-600 text-white hover:bg-red-700 cursor-pointer'
                                }`}
                              >
                                {isOwned ? '✓ Trong Kho' : inCart ? '✓ Đã chọn' : '+ Thêm giỏ'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {shopCategory === 'backdrops' && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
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
                                <div
                                  className={`h-14 rounded-xl bg-gradient-to-br ${bd.containerClass} border border-black/10 flex items-center justify-center shadow-inner mb-1.5`}
                                >
                                  <span className="text-2xl drop-shadow">{bd.badge}</span>
                                </div>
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
                                <PotMiniPreview3D pot={p} size={36} />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-800 truncate">{p.name}</div>
                                  <div className="text-[10px] text-amber-800 font-semibold">{p.tier} • 🪙 {p.price} Xu</div>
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

                        {(cart.stands || []).map((stId) => {
                          const s = STAND_STYLES.find((x) => x.id === stId);
                          if (!s) return null;
                          return (
                            <div key={`cs-${stId}`} className="p-2.5 rounded-2xl border border-amber-200 bg-amber-50/40 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <StandMiniPreview3D stand={s} size={36} />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-800 truncate">{s.name}</div>
                                  <div className="text-[10px] text-amber-800 font-semibold">{s.tier} • 🪙 {s.price} Xu</div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleCartStand(stId)}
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
                    {/* Lưu nhanh phối cảnh yêu thích (Presets) */}
                    <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h6 className="text-[11px] font-bold text-amber-900 flex items-center gap-1">
                          <Bookmark className="w-3.5 h-3.5" />
                          <span>Phối Cảnh Yêu Thích ({(plantData.decorPresets || []).length}/3)</span>
                        </h6>
                      </div>
                      <form onSubmit={handleSavePreset} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={presetNameInput}
                          onChange={(e) => setPresetNameInput(e.target.value)}
                          maxLength={24}
                          placeholder="Tên bộ phối (VD: Đêm Giao Thừa)"
                          className="flex-1 px-2.5 py-1 rounded-xl bg-white border border-amber-200 text-xs focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Lưu hiện tại
                        </button>
                      </form>
                      {(plantData.decorPresets || []).length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {(plantData.decorPresets || []).map((pre) => (
                            <button
                              key={pre.id}
                              type="button"
                              onClick={() => handleApplyPreset(pre)}
                              className="px-2.5 py-1 rounded-full bg-white hover:bg-amber-100 border border-amber-300 text-[11px] font-semibold text-amber-900 cursor-pointer"
                            >
                              ✨ {pre.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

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
                              <span className="text-[10px] text-slate-400 font-normal">({pot.tier})</span>
                              {isActive && <span className="text-[10px] text-emerald-600 font-bold">✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <h6 className="text-[11px] font-bold text-slate-700 mb-2">🪵 Đế Đặt Cây Đã Mua</h6>
                      <div className="flex flex-wrap gap-2">
                        {STAND_STYLES.filter((s) => (plantData.unlockedStands || ['wood_classic']).includes(s.id)).map((st) => {
                          const isActive = (plantData.standStyle || 'wood_classic') === st.id;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => handleSelectOwnedStand(st.id)}
                              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                                isActive
                                  ? 'bg-amber-50 border-amber-400 text-amber-800 ring-2 ring-amber-200'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
                              }`}
                            >
                              <span>{st.badge}</span>
                              <span>{st.name}</span>
                              <span className="text-[10px] text-slate-400 font-normal">({st.tier})</span>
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

      {/* TRANG MINI-GAME TOÀN MÀN HÌNH (100DVH ZIN MÀN HÌNH - SẢNH CHỌN GAME + TỪNG GAME KHÔNG SCROLL) */}
      {gameModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-gradient-to-b from-rose-50 via-[#fff9fb] to-amber-50 flex flex-col overflow-hidden text-left text-slate-800 animate-in fade-in overscroll-none">
            {/* Top Bar cố định: Trở về Chọn Game / Về Vườn Đào */}
            <header className="shrink-0 bg-white/95 backdrop-blur-md border-b border-rose-200 px-3 sm:px-5 py-2.5 shadow-2xs">
              <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {earnTab !== null ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setEarnTab(null)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 shadow-xs cursor-pointer transition"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Chọn Game</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setGameModalOpen(false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold shrink-0 cursor-pointer transition"
                        title="Quay lại Vườn Đào 3D"
                      >
                        <span>🌸</span>
                        <span className="hidden sm:inline">Vườn Đào</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setGameModalOpen(false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-bold shrink-0 cursor-pointer transition"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Về Vườn Đào</span>
                    </button>
                  )}
                </div>

                <h4 className="font-serif font-bold text-xs sm:text-base text-slate-800 truncate">
                  {earnTab === null
                    ? '🎮 Khu Vui Chơi Đôi Ta'
                    : earnTab === 'oanquan'
                    ? '♟️ Ô Ăn Quan 3D'
                    : earnTab === 'memory'
                    ? '🧠 Lật Thẻ 6 Màn'
                    : earnTab === 'quiz'
                    ? '🎓 Giải Đố 30 Câu'
                    : earnTab === 'lixi'
                    ? '🧧 Rút Lì Xì Tết'
                    : earnTab === 'whack'
                    ? '🔨 Đập Sâu Arcade'
                    : '🔐 Mật Mã Rương IQ'}
                </h4>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900">
                    🪙 {plantData.coins || 0}
                  </span>
                </div>
              </div>
            </header>

            {/* Thân trang Mini-Game 100% zin màn hình */}
            <div className="flex-1 min-h-0 max-w-3xl w-full mx-auto p-2.5 sm:p-4 flex flex-col overflow-hidden">

              {/* MÀN HÌNH 1: SẢNH CHỌN GAME (KHÔNG SCROLL) */}
              {earnTab === null && (
                <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5 animate-in fade-in overflow-hidden">
                  <div className="shrink-0 text-center space-y-0.5">
                    <p className="text-xs sm:text-sm font-semibold text-rose-700">
                      Chọn 1 trò chơi bên dưới để kiếm Xu &amp; lượt chăm cây 📡
                    </p>
                  </div>

                  {/* Lưới 6 thẻ chọn game co giãn vừa khít màn hình */}
                  <div className="flex-1 min-h-0 grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
                    {[
                      {
                        id: 'oanquan',
                        emoji: '♟️',
                        title: 'Ô Ăn Quan 3D',
                        desc: isOaqInviteForMe
                          ? `${oaqGame.hostName} đang mời!`
                          : oaqGame.status === 'playing'
                          ? 'Ván đang diễn ra'
                          : 'Đấu 2 máy bàn gỗ 3D',
                        badge: `${oaqRewardsToday}/3 thưởng`,
                        accent: isOaqInviteForMe
                          ? 'from-amber-100 via-rose-100 to-amber-50 border-amber-400 ring-2 ring-amber-300 animate-pulse'
                          : 'from-amber-50 to-orange-50 border-amber-300',
                      },
                      {
                        id: 'memory',
                        emoji: '🧠',
                        title: 'Lật Thẻ 6 Màn',
                        desc: memGame.status === 'playing' ? `Màn ${memGame.stage}/6` : 'Có Combo, Bẫy 💣 & Đảo Thẻ',
                        badge: `${memRewardsToday}/2 thưởng`,
                        accent: 'from-rose-50 to-pink-50 border-rose-200',
                      },
                      {
                        id: 'quiz',
                        emoji: '🎓',
                        title: 'Giải Đố 30 Câu',
                        desc: '100 Đề (45 phút/đề)',
                        badge: `${quizRewardsToday}/2 thưởng`,
                        accent: 'from-amber-50 to-yellow-50 border-amber-200',
                      },
                      {
                        id: 'lixi',
                        emoji: '🧧',
                        title: 'Đấu Trí Lì Xì',
                        desc: '12 bao Kho Báu vs 🧨 Bom',
                        badge: `${lixiRoundsToday}/1 thưởng`,
                        accent: 'from-red-50 to-rose-50 border-red-200',
                      },
                      {
                        id: 'whack',
                        emoji: '🔨',
                        title: 'Đập Sâu 25s',
                        desc: `Kỷ lục: ${Math.max(plantData.whackBest?.boy || 0, plantData.whackBest?.girl || 0)}đ`,
                        badge: `${whackRewardsToday}/2 thưởng`,
                        accent: 'from-emerald-50 to-lime-50 border-emerald-200',
                      },
                      {
                        id: 'coop',
                        emoji: '🔐',
                        title: 'Mật Mã Rương IQ',
                        desc: 'Giải mã 4 ô & 5 ô',
                        badge: `${codeRewardsToday}/2 thưởng`,
                        accent: 'from-purple-50 to-rose-50 border-purple-200',
                      },
                    ].map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setEarnTab(card.id)}
                        className={`rounded-2xl sm:rounded-3xl p-2.5 sm:p-4 border-2 border-b-4 bg-gradient-to-br ${card.accent} shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0.5 transition flex flex-col items-center justify-between text-center cursor-pointer`}
                      >
                        <div className="w-full flex items-center justify-between gap-1">
                          <span className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/90 text-slate-700 border border-black/5">
                            {card.badge}
                          </span>
                          {card.id === 'oanquan' && isOaqInviteForMe && (
                            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-red-600 text-white">
                              MỚI!
                            </span>
                          )}
                        </div>

                        <div className="text-3xl sm:text-4xl my-0.5">{card.emoji}</div>

                        <div className="space-y-0.5 w-full">
                          <div className="font-serif font-bold text-xs sm:text-sm text-slate-800 truncate">
                            {card.title}
                          </div>
                          <div className="text-[10px] sm:text-[11px] text-slate-600 truncate">
                            {card.desc}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Thanh thưởng đồng đội gọn dưới đáy sảnh */}
                  <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="px-3 py-2 rounded-2xl border border-rose-200 bg-white/90 flex items-center justify-between gap-2 shadow-2xs">
                      <div className="min-w-0">
                        <div className="font-bold text-[11px] text-slate-800 truncate">🌿 Vườn Cân Bằng ≥75% • +15 Xu</div>
                        <div className="text-[10px] text-slate-500">💧{currentStats.water}% ☀️{currentStats.sun}% ✨{currentStats.nutrient}%</div>
                      </div>
                      <button
                        type="button"
                        disabled={!isGardenBalancedReady || todayCoop.balanced_garden?.claimed}
                        onClick={() =>
                          handleClaimAutoCoop('balanced_garden', 'Vườn Đào Cân Bằng', isGardenBalancedReady, 15, 20, { water: 1 })
                        }
                        className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold transition flex items-center gap-1 ${
                          todayCoop.balanced_garden?.claimed
                            ? 'bg-emerald-100 text-emerald-700'
                            : isGardenBalancedReady
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow cursor-pointer'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <Trophy className="w-3 h-3" />
                        <span>{todayCoop.balanced_garden?.claimed ? 'Đã nhận' : isGardenBalancedReady ? 'Nhận' : 'Chưa đủ'}</span>
                      </button>
                    </div>

                    <div className="px-3 py-2 rounded-2xl border border-rose-200 bg-white/90 flex items-center justify-between gap-2 shadow-2xs">
                      <div className="min-w-0">
                        <div className="font-bold text-[11px] text-slate-800 truncate">💕 Cùng Chăm Đào • +15 Xu</div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {myTotalActionsToday > 0 ? '✅ Bạn' : '⏳ Bạn'} • {partnerTotalActionsToday > 0 ? `✅ ${partnerName}` : `⏳ ${partnerName}`}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!isCoopSynergy || todayCoop.coop_care?.claimed}
                        onClick={() =>
                          handleClaimAutoCoop('coop_care', 'Song Kiếm Hợp Bích', isCoopSynergy, 15, 18, { nutrient: 1 })
                        }
                        className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold transition flex items-center gap-1 ${
                          todayCoop.coop_care?.claimed
                            ? 'bg-emerald-100 text-emerald-700'
                            : isCoopSynergy
                            ? 'bg-gradient-to-r from-red-600 to-rose-500 text-white shadow cursor-pointer'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{todayCoop.coop_care?.claimed ? 'Đã nhận' : isCoopSynergy ? 'Nhận' : 'Chờ 2 người'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

        {/* TAB 0: GAME DÂN GIAN 3D - Ô ĂN QUAN ĐỐI KHÁNG 2 NGƯỜI */}
        {earnTab === 'oanquan' && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5 overflow-hidden animate-in fade-in">
            {/* Chưa tạo ván */}
            {oaqGame.status === 'idle' && (
              <div className="flex-1 flex flex-col items-center justify-center p-5 rounded-3xl bg-gradient-to-br from-amber-50 via-rose-50 to-orange-50 border-2 border-amber-300 text-center space-y-3 shadow-inner">
                <div className="text-4xl">♟️🎋👑</div>
                <h5 className="font-serif font-bold text-base sm:text-lg text-amber-950">
                  Ô Ăn Quan Dân Gian 3D (Thưởng: {oaqRewardsToday}/3 ván/ngày)
                </h5>
                <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  Đấu trí trực tiếp 2 máy trên bàn gỗ 3D! Bấm mời <strong>{partnerName}</strong> để đối phương chấp nhận và vào bàn cờ cùng lúc. Hoàn thành nhận <strong>+26 Xu &amp; +18 EXP</strong>.
                </p>
                <button
                  type="button"
                  onClick={handleInviteOAnQuan}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-amber-600 via-red-600 to-rose-600 text-white text-xs sm:text-sm font-bold shadow-lg hover:scale-105 active:scale-95 transition cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Tạo Ván &amp; Mời {partnerName} Chơi ⚔️</span>
                </button>
              </div>
            )}

            {/* Đã mời & đang chờ đối phương chấp nhận */}
            {oaqGame.status === 'invited' && (
              <div className="flex-1 flex flex-col items-center justify-center p-5 rounded-3xl bg-gradient-to-br from-amber-50 to-rose-50 border-2 border-amber-300 text-center space-y-3.5">
                {oaqGame.host === myRole ? (
                  <>
                    <div className="w-12 h-12 rounded-full bg-amber-100 border-2 border-amber-400 mx-auto flex items-center justify-center text-2xl animate-bounce">
                      ⏳
                    </div>
                    <h5 className="font-serif font-bold text-base text-slate-800">
                      Đang chờ {partnerName} chấp nhận...
                    </h5>
                    <p className="text-xs text-slate-600 max-w-sm mx-auto">
                      Lời mời đấu <strong>Ô Ăn Quan 3D</strong> đã được gửi sang máy của <strong>{partnerName}</strong>. Ngay khi {partnerName} bấm Chấp nhận, ván cờ sẽ tự động mở!
                    </p>
                    <button
                      type="button"
                      onClick={handleExitOAnQuan}
                      className="px-4 py-1.5 rounded-full bg-white border border-rose-200 text-xs font-bold text-slate-600 hover:text-red-600 hover:bg-rose-50 cursor-pointer"
                    >
                      Hủy lời mời
                    </button>
                  </>
                ) : (
                  <>
                    <div className="text-4xl animate-bounce">♟️⚔️</div>
                    <h5 className="font-serif font-bold text-base text-red-700">
                      {oaqGame.hostName} mời bạn đấu Ô Ăn Quan 3D!
                    </h5>
                    <p className="text-xs text-slate-600">
                      Nhận lời ngay để mở bàn gỗ 3D và so tài rải sỏi ăn Quan cùng {oaqGame.hostName} nhé!
                    </p>
                    <div className="flex items-center justify-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleRespondOAnQuanInvite(false)}
                        className="px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        Từ chối
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondOAnQuanInvite(true)}
                        className="px-6 py-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs sm:text-sm font-bold shadow-lg hover:scale-105 transition cursor-pointer"
                      >
                        ✅ Chấp Nhận &amp; Vào Chơi
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Đang đấu trực tiếp trên bàn cờ 3D */}
            {oaqGame.status === 'playing' && (
              <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
                {/* Bảng tỷ số 2 người chơi */}
                <div className="shrink-0 grid grid-cols-3 gap-1.5 sm:gap-2 items-center bg-gradient-to-r from-amber-950 via-red-950 to-amber-950 text-amber-50 p-2 sm:p-2.5 rounded-2xl border-2 border-amber-400/70 shadow-md">
                  <div
                    className={`p-1.5 sm:p-2 rounded-xl border text-left transition ${
                      oaqGame.turn === partnerRole
                        ? 'bg-amber-400/20 border-amber-300 ring-1 ring-amber-300'
                        : 'bg-black/25 border-white/10 opacity-80'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-amber-200 truncate">
                      {partnerRole === 'boy' ? '👑' : '🎀'} {partnerName}
                    </div>
                    <div className="text-xs sm:text-sm font-extrabold text-white">
                      {computePlayerTotalPoints(oaqGame.scores?.[partnerRole])}đ
                    </div>
                    <div className="text-[9px] text-amber-200/80">
                      Quan:{oaqGame.scores?.[partnerRole]?.quan || 0} • Dân:{oaqGame.scores?.[partnerRole]?.dan || 0}
                    </div>
                  </div>

                  <div className="text-center space-y-0.5">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-[10px] font-bold text-amber-200">
                      Nước #{oaqGame.moveCount || 0}
                    </span>
                    <div className={`text-[10px] font-extrabold ${isMyOaqTurn ? 'text-emerald-300 animate-pulse' : 'text-amber-200'}`}>
                      {isMyOaqTurn ? '🟢 Lượt bạn' : `⏳ ${partnerName}`}
                    </div>
                    <button
                      type="button"
                      onClick={handleExitOAnQuan}
                      className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-red-700 text-[9px] text-amber-100 cursor-pointer"
                    >
                      ✕ Thoát ván
                    </button>
                  </div>

                  <div
                    className={`p-1.5 sm:p-2 rounded-xl border text-right transition ${
                      isMyOaqTurn
                        ? 'bg-emerald-500/25 border-emerald-300 ring-1 ring-emerald-300'
                        : 'bg-black/25 border-white/10 opacity-85'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-emerald-200 truncate">
                      Bạn {myRole === 'boy' ? '👑' : '🎀'}
                    </div>
                    <div className="text-xs sm:text-sm font-extrabold text-white">
                      {computePlayerTotalPoints(oaqGame.scores?.[myRole])}đ
                    </div>
                    <div className="text-[9px] text-amber-200/80">
                      Quan:{oaqGame.scores?.[myRole]?.quan || 0} • Dân:{oaqGame.scores?.[myRole]?.dan || 0}
                    </div>
                  </div>
                </div>

                {/* Sân khấu WebGL 3D Ô Ăn Quan co giãn zin màn hình */}
                <div className="flex-1 min-h-[160px] rounded-2xl border-2 border-amber-300/80 bg-gradient-to-b from-amber-100/70 via-orange-50/70 to-amber-200/60 shadow-inner overflow-hidden">
                  <OAnQuan3DScene
                    fillParent
                    board={oaqGame.board}
                    myRole={myRole}
                    isMyTurn={isMyOaqTurn}
                    selectedCell={oaqSelectedCell}
                    lastMove={oaqGame.lastMove}
                    onSelectCell={(idx) => setOaqSelectedCell(idx)}
                  />
                </div>

                {/* Thanh chọn hướng rải quân gọn cố định dưới đáy */}
                <div className="shrink-0 space-y-1">
                  {isMyOaqTurn ? (
                    oaqSelectedCell !== null &&
                    getPlayerHomeIndices(myRole).includes(oaqSelectedCell) &&
                    (oaqGame.board?.[oaqSelectedCell]?.dan || 0) > 0 ? (
                      <div className="p-2 rounded-2xl bg-gradient-to-r from-rose-50 to-amber-50 border-2 border-amber-400 flex items-center justify-between gap-1.5 shadow-sm animate-in zoom-in-95">
                        <button
                          type="button"
                          onClick={() => handleMakeOAnQuanMove(oaqSelectedCell, 1)}
                          className="flex-1 py-2 px-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 text-white text-xs font-extrabold shadow hover:scale-102 active:scale-95 transition cursor-pointer"
                        >
                          ⬅ Rải Trái
                        </button>
                        <button
                          type="button"
                          onClick={() => setOaqSelectedCell(null)}
                          className="px-2.5 py-2 rounded-xl bg-white border border-rose-200 text-[11px] font-bold text-slate-600 cursor-pointer"
                        >
                          Hủy ({oaqGame.board[oaqSelectedCell].dan})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMakeOAnQuanMove(oaqSelectedCell, -1)}
                          className="flex-1 py-2 px-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-extrabold shadow hover:scale-102 active:scale-95 transition cursor-pointer"
                        >
                          Rải Phải ➔
                        </button>
                      </div>
                    ) : (
                      <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] sm:text-xs font-semibold text-emerald-800 text-center">
                        👆 Chạm vào 1 ô Dân sáng viền vàng ở hàng dưới để rải quân!
                      </div>
                    )
                  ) : (
                    <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] sm:text-xs font-semibold text-amber-800 text-center">
                      ⏳ Đang chờ <strong>{partnerName}</strong> đi nước tiếp theo...
                    </div>
                  )}

                  {oaqGame.lastMove && (
                    <div className="text-[10px] sm:text-[11px] text-center text-slate-600 font-medium truncate">
                      Vừa rồi: <strong>{oaqGame.lastMove.byName}</strong> rải sang{' '}
                      <strong>{oaqGame.lastMove.step === 1 ? 'Trái ⬅' : 'Phải ➔'}</strong>
                      {oaqGame.lastMove.gainedPoints > 0
                        ? ` (ăn +${oaqGame.lastMove.gainedPoints}đ 🔥)`
                        : ''}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Kết quả ván Ô Ăn Quan 3D */}
            {oaqGame.status === 'finished' && (
              <div className="flex-1 flex flex-col items-center justify-center p-5 rounded-3xl bg-gradient-to-r from-amber-50 via-rose-50 to-amber-50 border-2 border-amber-300 text-center space-y-3 animate-in zoom-in-95">
                <div className="text-4xl">
                  {oaqGame.winner === 'draw' ? '🤝✨' : oaqGame.winner === myRole ? '🏆👑' : '🌸💪'}
                </div>
                <h5 className="font-serif font-bold text-red-700 text-base sm:text-lg">
                  {oaqGame.winner === 'draw'
                    ? 'Hòa Nhau Căng Đét!'
                    : `${oaqGame.winner === 'boy' ? boyName : girlName} Chiến Thắng Ván Ô Ăn Quan 3D!`}
                </h5>

                <div className="grid grid-cols-2 gap-2 w-full max-w-sm mx-auto text-xs">
                  <div className="p-2.5 rounded-2xl bg-white border border-rose-200">
                    <div className="font-bold text-slate-700">👑 {boyName}</div>
                    <div className="text-lg font-extrabold text-rose-600">
                      {oaqGame.finalTotals?.boy ?? computePlayerTotalPoints(oaqGame.scores?.boy)} điểm
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-white border border-rose-200">
                    <div className="font-bold text-slate-700">🎀 {girlName}</div>
                    <div className="text-lg font-extrabold text-pink-600">
                      {oaqGame.finalTotals?.girl ?? computePlayerTotalPoints(oaqGame.scores?.girl)} điểm
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600">
                  {oaqGame.rewardGranted
                    ? '🎉 Đã cộng thưởng +26 Xu & +18 EXP vào vườn đào đôi ta!'
                    : 'Đã nhận đủ 3 ván thưởng Xu Ô Ăn Quan hôm nay — vẫn mời đấu giao hữu thoải mái!'}
                </p>

                <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                  <button
                    type="button"
                    onClick={handleInviteOAnQuan}
                    className="px-5 py-2 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                  >
                    📨 Mời {partnerName} Chơi Ván Mới 🔄
                  </button>
                  <button
                    type="button"
                    onClick={handleExitOAnQuan}
                    className="px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Về Sảnh
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 1: LẬT THẺ 6 MÀN THỬ THÁCH (ZIN MÀN HÌNH) */}
        {earnTab === 'memory' && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden animate-in fade-in">
            {memGame.status === 'idle' && (
              <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-rose-50 via-white to-amber-50 border-2 border-amber-200 text-center space-y-3 shadow-inner">
                <div className="text-4xl">🧠💣⏱️🌀</div>
                <h5 className="font-serif font-bold text-base sm:text-lg text-slate-800">
                  Lật Thẻ Trí Nhớ 6 Màn (Thưởng: {memRewardsToday}/2 ván/ngày)
                </h5>
                <p className="text-[11px] sm:text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  Ghi nhớ nhanh đầu màn • Combo <strong>+2s</strong> • Thẻ <strong>⏱️ +5s</strong> • Thẻ <strong>💣</strong> bẫy (-3s / gỡ được +5 Xu) • Sai liên tiếp tự <strong>🌀 đổi chỗ</strong>!
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-md pt-1">
                  <button
                    type="button"
                    onClick={() => startMemoryStage(1, 'normal')}
                    className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-bold shadow-md hover:scale-103 active:scale-95 transition cursor-pointer text-left"
                  >
                    <div className="text-sm">🌱 Chế Độ Chuẩn</div>
                    <div className="text-[10px] opacity-90 mt-0.5">Nhiều tim ❤️ &amp; time • Thắng +35 Xu, +25 EXP</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => startMemoryStage(1, 'hard')}
                    className="p-3.5 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 text-white text-xs font-bold shadow-lg hover:scale-103 active:scale-95 transition cursor-pointer text-left border border-amber-200/70"
                  >
                    <div className="text-sm">🔥 Chế Độ Siêu Khó</div>
                    <div className="text-[10px] text-amber-100 mt-0.5">Ít tim, đảo thẻ sớm, icon dễ nhầm • +55 Xu, +40 EXP</div>
                  </button>
                </div>
              </div>
            )}

            {memGame.status === 'playing' && (
              <>
                <div className="shrink-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs bg-rose-50/95 p-2 sm:p-2.5 rounded-2xl border border-rose-200">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-red-700">{activeMemCfg.label}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        memGame.mode === 'hard' ? 'bg-red-600 text-white' : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {memGame.mode === 'hard' ? '🔥 Khó' : '🌱 Chuẩn'}
                      </span>
                      {(memGame.combo || 0) >= 2 && (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400 text-red-950 animate-bounce">
                          🔥 x{memGame.combo}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full border ${
                          (memGame.mistakesLeft ?? 1) <= 2
                            ? 'bg-red-100 border-red-300 text-red-700 animate-pulse'
                            : 'bg-white border-rose-200 text-rose-600'
                        }`}
                      >
                        ❤️ {memGame.mistakesLeft ?? activeMemCfg.maxMistakes}
                      </span>
                      <span
                        className={`font-bold flex items-center gap-1 ${
                          isMemPeeking
                            ? 'text-sky-600'
                            : memSecondsLeft <= 8
                            ? 'text-red-600 animate-pulse'
                            : 'text-slate-700'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        {isMemPeeking ? `Nhớ ${memPeekSecondsLeft}s` : `${memSecondsLeft}s`}
                      </span>
                      <button
                        type="button"
                        onClick={() => startMemoryStage(1, memGame.mode || 'normal')}
                        className="text-[11px] text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={handleExitMemory}
                        className="px-2 py-0.5 rounded-full bg-white border border-rose-200 text-[11px] font-bold text-slate-600 hover:bg-rose-100 hover:text-red-700 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  {memGame.specialNotice && (
                    <div
                      className={`text-[11px] font-bold text-center py-1 px-3 rounded-full border truncate ${
                        isMemPeeking
                          ? 'bg-sky-50 border-sky-200 text-sky-700 animate-pulse'
                          : memGame.specialNotice.includes('💣')
                          ? 'bg-red-50 border-red-300 text-red-700'
                          : memGame.specialNotice.includes('🌀')
                          ? 'bg-purple-50 border-purple-300 text-purple-700'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {memGame.specialNotice}
                    </div>
                  )}
                </div>

                <div className="flex-1 min-h-0 flex items-center justify-center">
                  <div
                    className={`grid gap-1.5 sm:gap-2 w-full mx-auto ${
                      activeMemCfg.cols === 6
                        ? 'grid-cols-4 sm:grid-cols-6 max-w-[340px] sm:max-w-xl'
                        : activeMemCfg.cols === 5
                        ? 'grid-cols-5 max-w-[340px] sm:max-w-md'
                        : 'grid-cols-4 max-w-[330px] sm:max-w-md'
                    }`}
                  >
                    {(memGame.cards || []).map((card, idx) => {
                      const isFlipped = (memGame.flipped || []).includes(idx);
                      const isRevealed = isMemPeeking || isFlipped || card.matched;
                      const isSwappedHighlight =
                        !card.matched &&
                        (memGame.swappedPair || []).includes(idx) &&
                        nowTick - (memGame.swappedNoticeAt || 0) < 1400;
                      const isBombCard = isRevealed && card.kind === 'bomb';
                      const isClockCard = isRevealed && card.kind === 'clock';

                      return (
                        <button
                          key={card.id}
                          type="button"
                          disabled={isMemPeeking}
                          onClick={() => handleFlipMemoryCard(idx)}
                          className={`aspect-square rounded-xl sm:rounded-2xl border-2 text-lg sm:text-2xl flex items-center justify-center transition-all duration-300 relative ${
                            activeMemCfg.pairs >= 12 ? 'max-h-[58px] sm:max-h-[78px]' : 'max-h-[68px] sm:max-h-[84px]'
                          } ${
                            card.matched
                              ? 'bg-emerald-50 border-emerald-300 scale-95 opacity-80 cursor-default'
                              : isBombCard
                              ? 'bg-red-950 border-red-400 text-white shadow-md scale-102'
                              : isClockCard
                              ? 'bg-sky-50 border-sky-400 shadow-md scale-102'
                              : isRevealed
                              ? 'bg-white border-amber-400 shadow-md cursor-default'
                              : isSwappedHighlight
                              ? 'bg-gradient-to-br from-purple-600 to-rose-600 border-yellow-300 ring-2 ring-purple-300 text-yellow-200 shadow-lg animate-pulse cursor-pointer'
                              : 'bg-gradient-to-br from-red-600 to-rose-600 border-amber-300 text-amber-200 shadow hover:scale-105 cursor-pointer'
                          }`}
                        >
                          {isRevealed ? card.symbol : isSwappedHighlight ? '🌀' : '🧧'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {memGame.status === 'stage_clear' && (
              <div className="flex-1 flex flex-col items-center justify-center p-5 rounded-3xl bg-emerald-50 border border-emerald-300 text-center space-y-3 animate-in zoom-in-95">
                <div className="text-4xl">🎉🔥</div>
                <h5 className="font-bold text-emerald-800 text-sm sm:text-base">
                  Tuyệt vời! Đã qua Màn {memGame.stage}/6!
                </h5>
                <p className="text-xs text-slate-600">
                  Max Combo: <strong>x{memGame.maxCombo || 1}</strong> • Tim còn: <strong>❤️ {memGame.mistakesLeft}</strong>
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => startMemoryStage(memGame.stage + 1, memGame.mode || 'normal')}
                    className="px-6 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs sm:text-sm font-bold shadow-lg hover:scale-105 transition cursor-pointer"
                  >
                    Tiếp Màn {memGame.stage + 1} ➔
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
              <div className="flex-1 flex flex-col items-center justify-center p-5 rounded-3xl bg-gradient-to-r from-amber-50 to-rose-50 border-2 border-amber-300 text-center space-y-3 animate-in zoom-in-95">
                <div className="text-4xl">🏆🎆</div>
                <h5 className="font-serif font-bold text-red-700 text-base sm:text-lg">
                  Chinh Phục Cả 6 Màn Lật Thẻ ({memGame.mode === 'hard' ? '🔥 Siêu Khó' : '🌱 Chuẩn'})!
                </h5>
                <p className="text-xs text-slate-700">
                  {memGame.rewardGranted
                    ? memGame.mode === 'hard'
                      ? 'Đã cộng +55 Xu, +40 EXP và +2 Tưới, +1 Nắng/Phân/Nhạc!'
                      : 'Đã cộng +35 Xu, +25 EXP và +1 lượt Tưới, Nắng, Phân, Nhạc!'
                    : 'Đã nhận đủ 2 ván thưởng Xu hôm nay — chiến tích cực đỉnh!'}
                </p>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => startMemoryStage(1, 'normal')}
                    className="px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                  >
                    🌱 Chơi Chuẩn 🔄
                  </button>
                  <button
                    type="button"
                    onClick={() => startMemoryStage(1, 'hard')}
                    className="px-4 py-2 rounded-full bg-red-600 text-white text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                  >
                    🔥 Chơi Siêu Khó ⚔️
                  </button>
                </div>
              </div>
            )}

            {(memGame.status === 'timeout' || memGame.status === 'lost_hearts') && (
              <div className="flex-1 flex flex-col items-center justify-center p-5 rounded-3xl bg-rose-50 border border-rose-300 text-center space-y-3">
                <div className="text-4xl">{memGame.status === 'lost_hearts' ? '💔' : '⏰'}</div>
                <h5 className="font-bold text-rose-800 text-sm sm:text-base">
                  {memGame.status === 'lost_hearts'
                    ? `Hết Tim ở Màn ${memGame.stage}/6 rồi!`
                    : `Hết giờ ở Màn ${memGame.stage}/6 rồi!`}
                </h5>
                <p className="text-xs text-slate-600">
                  Max Combo: <strong>x{memGame.maxCombo || 0}</strong> • Đã mở <strong>{memGame.cards?.filter((c) => c.matched).length / 2 || 0}/{activeMemCfg.pairs} cặp</strong>
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => startMemoryStage(1, memGame.mode || 'normal')}
                    className="px-5 py-2 rounded-full bg-red-600 text-white text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                  >
                    Thử Lại Từ Màn 1 🔄
                  </button>
                  <button
                    type="button"
                    onClick={handleExitMemory}
                    className="px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                  >
                    Đổi Chế Độ
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: GIẢI ĐỐ 30 CÂU/VÁN (ZIN MÀN HÌNH) */}
        {earnTab === 'quiz' && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden animate-in fade-in">
            {quizGame.status === 'idle' && (
              <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-amber-50 to-rose-50 border border-amber-200 text-center space-y-3">
                <div className="text-4xl">🎓📚✨</div>
                <h5 className="font-serif font-bold text-base sm:text-lg text-slate-800">
                  100 Đề Thi 30 Câu (Thưởng: {quizRewardsToday}/2 ván/ngày)
                </h5>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  30 câu • 45 phút tổng • +1 Xu/câu đúng (≥ 18 câu tặng lượt chăm)
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl mx-auto">
                  <select
                    value={selectedTopicId}
                    onChange={(e) => setSelectedTopicId(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs text-slate-700 cursor-pointer focus:outline-none"
                    aria-label="Chọn chủ đề câu hỏi"
                  >
                    <option value="all">Tổng hợp 10 môn (100 Đề)</option>
                    {QUIZ_TOPICS.map((t) => (
                      <option key={t.id} value={t.id}>
                        Chuyên đề: {t.label}
                      </option>
                    ))}
                  </select>

                  {selectedTopicId === 'all' && (
                    <select
                      value={selectedExamNo}
                      onChange={(e) => setSelectedExamNo(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs text-slate-700 cursor-pointer focus:outline-none"
                      aria-label="Chọn số đề"
                    >
                      <option value="random">🎲 Đề ngẫu nhiên (3.000 câu)</option>
                      {Array.from({ length: QUIZ_EXAM_COUNT }, (_, idx) => {
                        const num = String(idx + 1);
                        return (
                          <option key={num} value={num}>
                            Đề số {String(idx + 1).padStart(2, '0')} (30 câu)
                          </option>
                        );
                      })}
                    </select>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleStartQuizRound(false)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-xs sm:text-sm font-bold shadow-lg hover:scale-105 transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Bắt Đầu Làm Bài</span>
                </button>
              </div>
            )}

            {quizGame.status === 'playing' && currentQuiz && (
              <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
                <div className="shrink-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs bg-amber-50/90 p-2 sm:p-2.5 rounded-2xl border border-amber-200">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-red-700">
                        Câu {(quizGame.currentIdx || 0) + 1}/{quizGame.questionIds?.length || 30}
                      </span>
                      {quizGame.examLabel && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                          {quizGame.examLabel}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-white border border-amber-300 text-[10px] font-medium text-amber-800">
                        {currentQuiz.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-emerald-700 font-bold">Đúng: {quizGame.score || 0}</span>
                      <span className={`font-bold flex items-center gap-1 ${quizTotalSecondsLeft <= 120 ? 'text-red-600 animate-pulse' : 'text-slate-700'}`}>
                        <Clock className="w-3.5 h-3.5" />
                        {formatMmSs(quizTotalSecondsLeft)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStartQuizRound(true)}
                        className="text-[11px] text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Đề mới
                      </button>
                      <button
                        type="button"
                        onClick={handleExitQuizRound}
                        className="px-2 py-0.5 rounded-full bg-white border border-rose-200 text-[11px] font-bold text-slate-600 hover:bg-rose-100 hover:text-red-700 cursor-pointer"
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
                </div>

                <div className="shrink-0 max-h-32 overflow-y-auto p-3 sm:p-4 rounded-2xl bg-gradient-to-r from-rose-50 to-amber-50 border border-rose-200 font-serif font-medium text-xs sm:text-base text-slate-800">
                  {currentQuiz.q}
                </div>

                <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2.5 content-center overflow-y-auto">
                  {currentQuiz.options.map((opt, idx) => {
                    const isPicked = quizGame.answeredOption === idx;
                    const isRightOpt = idx === currentQuiz.ans;

                    let btnClass = 'bg-white hover:bg-rose-50/70 border-rose-200 text-slate-700 cursor-pointer';
                    if (isQuizAnswered) {
                      if (isRightOpt) {
                        btnClass = 'bg-emerald-50 border-emerald-400 text-emerald-800';
                      } else if (isPicked) {
                        btnClass = 'bg-rose-100 border-rose-400 text-rose-800';
                      } else {
                        btnClass = 'bg-slate-50 border-slate-200 text-slate-400';
                      }
                    }

                    return (
                      <button
                        key={`${currentQuiz.id}-${idx}`}
                        type="button"
                        disabled={isQuizAnswered}
                        onClick={() => handleAnswerQuizOption(idx)}
                        className={`p-2.5 sm:p-3 rounded-xl border text-xs sm:text-sm font-normal text-left transition focus:outline-none focus-visible:outline-none ${btnClass}`}
                      >
                        {String.fromCharCode(65 + idx)}. {opt}
                      </button>
                    );
                  })}
                </div>

                {isQuizAnswered && (
                  <div
                    className={`shrink-0 p-2.5 rounded-2xl text-xs font-semibold border flex flex-wrap items-center justify-between gap-2 ${
                      quizGame.isCorrect
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    <span className="flex-1 line-clamp-2">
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
              <div className="flex-1 flex flex-col items-center justify-center p-5 rounded-3xl bg-gradient-to-r from-amber-50 to-rose-50 border-2 border-amber-300 text-center space-y-3 animate-in zoom-in-95">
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
                  onClick={() => handleStartQuizRound(true)}
                  className="px-6 py-2 rounded-full bg-red-600 text-white text-xs font-bold shadow hover:scale-105 transition cursor-pointer"
                >
                  Làm Đề 30 Câu Mới 🔄
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ĐẤU TRÍ RÚT LÌ XÌ 12 BAO (KHO BÁU VS PHÁO BẪY - ZIN MÀN HÌNH) */}
        {earnTab === 'lixi' && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden animate-in fade-in">
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 text-xs bg-red-50/95 p-2 sm:p-2.5 rounded-2xl border border-amber-200">
              <div className="flex items-center gap-1.5 font-bold text-red-700">
                <Gift className="w-4 h-4 text-amber-600" />
                <span>Đấu Trí 12 Bao ({lixiRoundsToday}/1 thưởng)</span>
              </div>
              {lixiGame.status === 'playing' && (
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">
                    🧨 Còn {remainingLixiBombs} bom
                  </span>
                  <span className={`text-[11px] font-bold ${lixiGame.turn === myRole ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {lixiGame.turn === myRole
                      ? '🧧 Lượt bạn!'
                      : `⏳ ${lixiGame.turn === 'boy' ? boyName : girlName}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setLixiPeekMode(false);
                      saveAndSync({ ...plantDataRef.current, lixiGame: { ...defaultPlant.lixiGame } });
                    }}
                    className="px-2 py-0.5 rounded-full bg-white border border-amber-200 text-[10px] font-bold text-slate-600 hover:bg-rose-100 hover:text-red-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>

            {lixiGame.status === 'idle' && (
              <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-red-50 via-white to-amber-50 border-2 border-amber-200 text-center space-y-3 shadow-inner">
                <div className="text-4xl">🧧🧨🥷🛡️</div>
                <h5 className="font-serif font-bold text-base sm:text-lg text-slate-800">
                  Đấu Trí Lì Xì: Kho Báu vs Pháo Bẫy (2 Máy)
                </h5>
                <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  12 bao ẩn chứa <strong>👑 Hoàng Kim (+30đ)</strong>, <strong>🥷 Cướp điểm</strong>, <strong>⚡ Rút Kép</strong>, <strong>🛡️ Khiên</strong> &amp; <strong>2 quả 🧨 Pháo Xịt (-12đ)</strong>! Dùng quyền <strong>🔮 Soi Mật</strong> để né bẫy &amp; thắng đối phương!
                </p>
                <button
                  type="button"
                  onClick={handleStartLixiRound}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-xs sm:text-sm font-bold shadow-lg hover:scale-105 transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Bày 12 Bao Đấu Trí Ngay!</span>
                </button>
              </div>
            )}

            {lixiGame.status === 'playing' && (
              <>
                {/* Bảng tỷ số 2 người + Khiên */}
                <div className="shrink-0 grid grid-cols-3 gap-1.5 items-center bg-gradient-to-r from-red-900 via-rose-900 to-red-900 text-amber-50 px-2.5 py-1.5 rounded-2xl border border-amber-300/70 text-xs">
                  <div className={`text-left ${lixiGame.turn === 'boy' ? 'text-yellow-300 font-extrabold' : 'opacity-85'}`}>
                    <div className="text-[10px] truncate">👑 {boyName}</div>
                    <div className="text-sm font-extrabold">
                      {lixiGame.scores?.boy || 0}đ {(lixiGame.shields?.boy || 0) > 0 ? '🛡️' : ''}
                    </div>
                  </div>

                  <div className="text-center">
                    <button
                      type="button"
                      disabled={myLixiPeekedInRound}
                      onClick={() => setLixiPeekMode((v) => !v)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold transition cursor-pointer ${
                        myLixiPeekedInRound
                          ? 'bg-white/10 text-white/50 cursor-not-allowed'
                          : lixiPeekMode
                          ? 'bg-sky-400 text-slate-950 ring-2 ring-sky-200 animate-pulse'
                          : 'bg-amber-400 text-red-950 hover:scale-105 shadow'
                      }`}
                    >
                      {myLixiPeekedInRound
                        ? '🔮 Đã Soi'
                        : lixiPeekMode
                        ? '👆 Chọn bao để Soi'
                        : '🔮 Soi Mật (1)'}
                    </button>
                  </div>

                  <div className={`text-right ${lixiGame.turn === 'girl' ? 'text-yellow-300 font-extrabold' : 'opacity-85'}`}>
                    <div className="text-[10px] truncate">{girlName} 🎀</div>
                    <div className="text-sm font-extrabold">
                      {(lixiGame.shields?.girl || 0) > 0 ? '🛡️ ' : ''}{lixiGame.scores?.girl || 0}đ
                    </div>
                  </div>
                </div>

                {/* 12 Phong Bao Lì Xì */}
                <div className="flex-1 min-h-0 grid grid-cols-3 sm:grid-cols-4 gap-1.5 sm:gap-2">
                  {(lixiGame.envelopes || []).map((env, idx) => {
                    const isOpened = Boolean(env.openedBy);
                    const isPeekedByMe = myLixiPeekedInRound && lixiLocalPeek.idx === idx && !isOpened;
                    const canClick =
                      !isOpened &&
                      (lixiPeekMode || lixiGame.turn === myRole);

                    return (
                      <button
                        key={env.id}
                        type="button"
                        disabled={!canClick}
                        onClick={() => handleDrawLixiEnvelope(idx)}
                        className={`rounded-2xl p-1.5 sm:p-2.5 h-full flex flex-col items-center justify-between border-2 transition relative ${
                          isOpened
                            ? env.isBomb
                              ? 'bg-slate-900 border-red-400 text-white text-center'
                              : 'bg-amber-50 border-amber-300 text-center'
                            : isPeekedByMe
                            ? lixiLocalPeek.isBomb
                              ? 'bg-gradient-to-b from-slate-800 to-red-900 border-red-400 ring-2 ring-red-300 text-red-200 cursor-pointer'
                              : 'bg-gradient-to-b from-red-600 to-emerald-700 border-emerald-300 ring-2 ring-emerald-200 text-emerald-100 cursor-pointer'
                            : lixiPeekMode
                            ? 'bg-gradient-to-b from-sky-700 to-indigo-900 border-sky-300 text-sky-100 shadow hover:scale-103 cursor-pointer'
                            : canClick
                            ? 'bg-gradient-to-b from-red-600 to-red-800 border-amber-300 text-amber-100 shadow-md hover:-translate-y-0.5 cursor-pointer'
                            : 'bg-red-800/80 border-amber-400/45 text-amber-100/75 cursor-not-allowed'
                        }`}
                      >
                        {!isOpened ? (
                          <>
                            <span className="text-[9px] font-bold">
                              {isPeekedByMe
                                ? lixiLocalPeek.isBomb
                                  ? '🧨 NGUY HIỂM!'
                                  : '✅ AN TOÀN!'
                                : lixiPeekMode
                                ? '🔮 Bấm soi'
                                : '🌸 TẾT'}
                            </span>
                            <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-amber-300 text-red-800 font-serif font-bold text-xs sm:text-sm flex items-center justify-center">
                              {env.symbol}
                            </span>
                            <span className="text-[9px] font-semibold">
                              {lixiPeekMode ? 'Soi mật' : canClick ? 'Chạm rút' : 'Chờ lượt'}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-700 truncate max-w-full">
                              {env.openedBy === 'boy'
                                ? `👑 ${boyName}`
                                : env.openedBy === 'girl'
                                ? `🎀 ${girlName}`
                                : '🧨 Bom ẩn'}
                            </span>
                            <span className={`text-[10px] sm:text-[11px] font-bold leading-tight ${env.isBomb ? 'text-red-300' : 'text-red-700'}`}>
                              {env.text}
                            </span>
                            <span className="text-[8px] font-bold opacity-80">
                              {env.blockedByShield ? '🛡️ Đã đỡ!' : env.isBomb ? '💥 Bẫy' : '✓ Mở'}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>

                {lixiGame.lastReveal && (
                  <div className="shrink-0 p-1.5 sm:p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-red-700 text-center truncate">
                    {lixiGame.lastReveal}
                  </div>
                )}
              </>
            )}

            {lixiGame.status === 'finished' && (
              <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-amber-50 via-rose-50 to-amber-50 border-2 border-amber-300 text-center space-y-2.5 animate-in zoom-in-95">
                <div className="text-4xl">
                  {lixiGame.winner === 'draw' ? '🤝🧧' : '🏆🧧'}
                </div>
                <h5 className="font-serif font-bold text-red-700 text-base sm:text-lg">
                  {lixiGame.winner === 'draw'
                    ? 'Hòa Nhau Cân Tài Cân Sức!'
                    : `${lixiGame.winner === 'boy' ? boyName : girlName} Thắng Ván Đấu Trí Lì Xì!`}
                </h5>

                <div className="grid grid-cols-2 gap-2 w-full max-w-xs mx-auto text-xs">
                  <div className="p-2 rounded-2xl bg-white border border-rose-200">
                    <div className="font-bold text-slate-700">👑 {boyName}</div>
                    <div className="text-lg font-extrabold text-rose-600">{lixiGame.scores?.boy || 0}đ</div>
                  </div>
                  <div className="p-2 rounded-2xl bg-white border border-rose-200">
                    <div className="font-bold text-slate-700">🎀 {girlName}</div>
                    <div className="text-lg font-extrabold text-pink-600">{lixiGame.scores?.girl || 0}đ</div>
                  </div>
                </div>

                {lixiGame.dareText && (
                  <div className="p-2.5 rounded-2xl bg-rose-100/80 border border-rose-300 text-xs font-semibold text-rose-800 max-w-sm">
                    {lixiGame.dareText}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleStartLixiRound}
                  className="px-6 py-2 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-xs font-bold shadow-lg hover:scale-105 transition cursor-pointer"
                >
                  Xáo 12 Bao Ván Mới 🧧
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: ĐẬP SÂU ĐẤU TRƯỜNG GANH ĐUA (THƯỜNG 25S / KHÓ 30S - ZIN MÀN HÌNH) */}
        {earnTab === 'whack' && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden animate-in fade-in">
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 text-xs bg-gradient-to-r from-emerald-50 to-amber-50 p-2 rounded-2xl border border-emerald-200">
              <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                <Zap className="w-4 h-4 text-amber-500" />
                <span>Thưởng: {whackRewardsToday}/2 • Phá kỷ lục +8 Xu 🏆</span>
              </div>
              <div className="text-[10px] sm:text-[11px] font-bold text-slate-700 flex items-center gap-2">
                <span>🌱 👑{plantData.whackBest?.boy || 0} / 🎀{plantData.whackBest?.girl || 0}</span>
                <span className="text-red-700">🔥 👑{plantData.whackHardBest?.boy || 0} / 🎀{plantData.whackHardBest?.girl || 0}</span>
              </div>
            </div>

            {!whackState.active ? (
              <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-5 rounded-3xl bg-gradient-to-b from-lime-50 via-emerald-50 to-amber-50 border-2 border-emerald-200 text-center space-y-2.5 shadow-inner">
                <div className="flex items-center justify-center gap-1.5">
                  <div className="w-10 h-10 sm:w-12 sm:h-12"><WhackSpriteSvg type="armored" hp={2} /></div>
                  <div className="w-10 h-10 sm:w-12 sm:h-12"><WhackSpriteSvg type="king" /></div>
                  <div className="w-10 h-10 sm:w-12 sm:h-12"><WhackSpriteSvg type="lightning" /></div>
                  <div className="w-10 h-10 sm:w-12 sm:h-12"><WhackSpriteSvg type="bee" /></div>
                  <div className="w-10 h-10 sm:w-12 sm:h-12"><WhackSpriteSvg type="bomb" /></div>
                </div>
                <h5 className="font-serif font-bold text-sm sm:text-base text-slate-800">
                  Đập Sâu Đấu Trường — Tranh Ngôi Vô Địch Đôi Ta! 🔨
                </h5>
                <p className="text-[11px] text-slate-600 max-w-md mx-auto leading-snug">
                  <strong>🛡️ Giáp</strong> đập 2 hit (+8đ) • <strong>⚡ Sét</strong> x2 điểm 5s • Né <strong>🐝 Ong (-5đ)</strong> &amp; <strong>💣 Bom (-6đ)</strong> • Đập hụt hố trống bị mất Combo!
                </p>

                {whackState.resultMsg && (
                  <div className="p-2 rounded-xl bg-white border border-emerald-300 text-xs font-bold text-emerald-800 shadow-2xs max-w-md">
                    {whackState.resultMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-md pt-1">
                  <button
                    type="button"
                    onClick={() => handleStartWhack('normal')}
                    className="p-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-bold shadow-md hover:scale-103 active:scale-95 transition cursor-pointer text-left"
                  >
                    <div className="text-sm">🌱 Vườn Thường (25s)</div>
                    <div className="text-[10px] opacity-90 mt-0.5">
                      Kỷ lục {partnerName}: {plantData.whackBest?.[partnerRole] || 0}đ • Thưởng đến +22 Xu
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartWhack('hard')}
                    className="p-3 rounded-2xl bg-gradient-to-r from-red-600 via-orange-600 to-amber-500 text-white text-xs font-bold shadow-lg hover:scale-103 active:scale-95 transition cursor-pointer text-left border border-amber-200/70"
                  >
                    <div className="text-sm">🔥 Đấu Trường Khó (30s • 4❤️)</div>
                    <div className="text-[10px] text-amber-100 mt-0.5">
                      Kỷ lục {partnerName}: {plantData.whackHardBest?.[partnerRole] || 0}đ • Thưởng +32 Xu &amp; +2 lượt
                    </div>
                  </button>
                </div>
              </div>
            ) : (
              (() => {
                const isHardMode = whackState.mode === 'hard';
                const rivalBest =
                  (isHardMode
                    ? plantData.whackHardBest?.[partnerRole]
                    : plantData.whackBest?.[partnerRole]) || 0;
                const racePct = rivalBest > 0 ? Math.min(100, Math.round((whackState.score / rivalBest) * 100)) : 100;
                const isAheadOfRival = whackState.score > rivalBest;
                const isFuryNow = Boolean(whackState.isFuryActive);

                return (
                  <div
                    className={`flex-1 min-h-0 flex flex-col justify-between relative p-2.5 sm:p-4 rounded-3xl border-4 shadow-xl transition-colors overflow-hidden select-none ${
                      isFuryNow
                        ? 'bg-gradient-to-b from-yellow-200 via-amber-300 to-orange-500 border-yellow-300'
                        : whackState.timeLeft <= 8
                        ? 'bg-gradient-to-b from-amber-200 via-lime-300 to-emerald-600 border-amber-400'
                        : 'bg-gradient-to-b from-sky-200 via-lime-300 to-emerald-600 border-amber-700/70'
                    }`}
                  >
                    <div className="shrink-0 space-y-1.5 relative z-10">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 bg-gradient-to-r from-amber-900 via-amber-800 to-amber-900 text-amber-50 px-3 py-1.5 rounded-2xl border-2 border-amber-400 shadow-md">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-950/80 border border-amber-400/60 font-extrabold text-xs text-yellow-300">
                            ⭐ {whackState.score}đ
                          </span>
                          {whackState.combo >= 2 && (
                            <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-orange-500 to-red-600 text-white font-bold text-[10px] animate-bounce shadow">
                              🔥x{whackState.combo}{whackState.combo >= 10 ? '(X2)' : whackState.combo >= 5 ? '(X1.5)' : ''}
                            </span>
                          )}
                          {isFuryNow && (
                            <span className="px-2 py-0.5 rounded-full bg-yellow-300 text-red-950 font-extrabold text-[10px] animate-pulse">
                              ⚡ X2 FURY
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isHardMode && (
                            <span className="px-2 py-0.5 rounded-full bg-red-950/80 border border-rose-400/50 text-[10px] font-bold text-rose-200">
                              ❤️ {whackState.lives}/{WHACK_HARD_LIVES}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full font-extrabold text-xs flex items-center gap-1 ${
                              whackState.timeLeft <= 5
                                ? 'bg-red-600 text-white animate-pulse'
                                : 'bg-amber-950/80 text-emerald-300 border border-emerald-400/40'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {whackState.timeLeft}s
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setWhackState((prev) => ({
                                ...prev,
                                active: false,
                                endedNaturally: false,
                                timeLeft: WHACK_SECONDS,
                                cells: Array(9).fill(null),
                                malletHole: null,
                                resultMsg: 'Đã thoát lượt Đập Sâu.',
                              }))
                            }
                            className="px-2 py-0.5 rounded-full bg-amber-950/70 border border-amber-400/60 text-amber-100 hover:bg-red-700 text-[10px] font-bold cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      </div>

                      {/* Thanh Ganh Đua Trực Tiếp Với Đối Phương */}
                      <div className="px-2.5 py-1 rounded-xl bg-black/45 text-white flex items-center gap-2 text-[10px] font-bold">
                        <span className="shrink-0">
                          {rivalBest === 0
                            ? '🏁 Tạo kỷ lục đầu tiên!'
                            : isAheadOfRival
                            ? `👑 Đã vượt ${partnerName} (${rivalBest}đ)!`
                            : `⚔️ Đua ${partnerName}: thiếu ${rivalBest - whackState.score + 1}đ`}
                        </span>
                        <div className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-200 ${
                              isAheadOfRival ? 'bg-yellow-300' : 'bg-emerald-400'
                            }`}
                            style={{ width: `${racePct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Banner nổi chúc mừng ngay lúc vừa vượt kỷ lục đối phương giữa trận */}
                    {whackState.showOvertakeBanner && (
                      <div className="pointer-events-none absolute top-14 inset-x-0 z-40 flex justify-center animate-bounce">
                        <span className="px-3.5 py-1 rounded-full bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-500 text-red-950 font-extrabold text-xs border-2 border-white shadow-xl">
                          👑 VƯỢT KỶ LỤC {partnerName.toUpperCase()}! 🔥
                        </span>
                      </div>
                    )}

                    {/* Sân cỏ 9 ụ đất 3D Đập Chuột Chũi căn giữa không scroll */}
                    <div className="flex-1 min-h-0 grid grid-cols-3 gap-2 sm:gap-3.5 max-w-sm w-full mx-auto items-center pt-1">
                      {whackState.cells.map((cell, idx) => {
                        const fb = whackState.hitFeedback[idx];
                        const isSwingingHere = whackState.malletHole?.idx === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleHitWhackCell(idx)}
                            className="relative h-20 sm:h-25 flex flex-col items-center justify-end cursor-pointer focus:outline-none group"
                          >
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

                            {isSwingingHere && (
                              <div
                                key={whackState.malletHole.uid}
                                className="pointer-events-none absolute -top-5 -right-2 z-40 animate-mallet-smash"
                              >
                                <WoodenMalletSvg />
                              </div>
                            )}

                            <div className="w-[88%] h-6 sm:h-7 rounded-[50%] bg-gradient-to-b from-stone-950 via-amber-950 to-stone-900 border-2 border-amber-950/90 shadow-inner relative z-0" />

                            <div className="pointer-events-none absolute bottom-3 inset-x-0 h-16 sm:h-20 overflow-hidden flex items-end justify-center z-10">
                              {cell && (
                                <div
                                  key={cell.uid}
                                  className="animate-mole-pop flex flex-col items-center translate-y-2"
                                >
                                  <WhackSpriteSvg type={cell.type} hp={cell.hp || 1} />
                                </div>
                              )}
                            </div>

                            <div className="pointer-events-none relative z-20 -mt-3.5 w-[94%] h-5 sm:h-6 rounded-b-2xl rounded-t-[50%] bg-gradient-to-b from-amber-700 via-amber-800 to-amber-950 border-t-2 border-amber-500/70 shadow-md flex items-center justify-between px-2">
                              <span className="w-2 h-2 rounded-full bg-amber-600/70" />
                              {cell ? (
                                <span
                                  className={`text-[8px] sm:text-[9px] font-extrabold px-1.5 rounded-full shadow-2xs ${
                                    cell.type === 'bomb' || cell.type === 'bee'
                                      ? 'bg-red-600 text-white'
                                      : cell.type === 'king' || cell.type === 'lightning'
                                      ? 'bg-yellow-300 text-red-900'
                                      : cell.type === 'armored'
                                      ? 'bg-slate-200 text-slate-900'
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
                );
              })()
            )}
          </div>
        )}

        {/* TAB 5: MẬT MÃ RƯƠNG KHO BÁU IQ (ZIN MÀN HÌNH) */}
        {earnTab === 'coop' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden animate-in fade-in">
            <div
              className="flex-1 min-h-0 flex flex-col justify-between p-3 sm:p-4 rounded-3xl border-2 border-b-[5px] border-amber-400/75 text-amber-50 gap-2 shadow-xl overflow-hidden"
              style={{
                background: 'radial-gradient(circle at top, #4a0e1f 0%, #260711 65%, #16040a 100%)',
              }}
            >
              {/* Header Két Kho Báu */}
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 pb-2">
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
                <div className="shrink-0 flex items-center justify-center gap-2 py-0.5">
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
                        className={`w-10 h-11 rounded-xl border-2 flex items-center justify-center shadow-inner transition ${
                          isWon
                            ? 'bg-emerald-500/25 border-emerald-300 text-lg'
                            : sym
                            ? 'bg-amber-400/25 border-amber-300 text-lg'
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
                <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="text-4xl">🔐💎👑</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-md mx-auto">
                    <button
                      type="button"
                      onClick={() => handleStartCodeGame('normal')}
                      className="p-3.5 rounded-2xl bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-red-950 font-bold text-xs shadow-lg border border-amber-200 cursor-pointer transition hover:scale-103"
                    >
                      <div className="text-sm">🔓 Chuẩn (4 Ô • 840 Mã)</div>
                      <div className="text-[10px] opacity-85 mt-0.5">+14 đến +20 Xu • Có 1 gợi ý</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartCodeGame('iq')}
                      className="p-3.5 rounded-2xl bg-gradient-to-b from-rose-600 to-red-700 hover:from-rose-500 hover:to-red-600 text-white font-bold text-xs shadow-lg border border-amber-300/70 cursor-pointer transition hover:scale-103"
                    >
                      <div className="text-sm">🧠 Siêu IQ (5 Ô • 2.520 Mã)</div>
                      <div className="text-[10px] text-amber-200 mt-0.5">+32 Xu, +28 EXP, +1 Tưới • Không gợi ý</div>
                    </button>
                  </div>
                </div>
              )}

              {codeGame.status !== 'idle' && (
                <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
                  {/* Lịch sử các lần đoán co giãn ở giữa */}
                  <div className="flex-1 min-h-[64px] overflow-y-auto overscroll-contain space-y-1.5 pr-0.5">
                    {(codeGame.attempts || []).length === 0 ? (
                      <div className="h-full flex items-center justify-center p-3 rounded-xl bg-black/25 border border-dashed border-amber-400/35 text-center text-[11px] text-amber-100/75">
                        Chọn {activeCodeMode.slots} biểu tượng khác nhau bên dưới để mở khóa rương ✨
                      </div>
                    ) : (
                      (codeGame.attempts || []).map((att, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center justify-between gap-2 p-1.5 sm:p-2 rounded-xl bg-black/35 border border-amber-400/25"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold text-amber-300/75 w-4">#{idx + 1}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 truncate max-w-[60px]">
                              {att.by === 'boy' ? '👑' : '🎀'} {att.byName}
                            </span>
                            <div className="flex items-center gap-1">
                              {(att.guess || []).map((symId, sIdx) => {
                                const sym = CODE_SYMBOLS.find((s) => s.id === symId);
                                return (
                                  <span
                                    key={sIdx}
                                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg border flex items-center justify-center text-xs sm:text-sm ${sym?.chipBg || 'bg-white'}`}
                                  >
                                    {sym?.emoji || '?'}
                                  </span>
                                );
                              })}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <div className="flex items-center gap-1">
                              {Array.from({ length: att.exact || 0 }).map((_, d) => (
                                <span key={`g-${d}`} className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                              ))}
                              {Array.from({ length: att.near || 0 }).map((_, d) => (
                                <span key={`y-${d}`} className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-amber-400 shadow-[0_0_6px_#fbbf24]" />
                              ))}
                              {Array.from({
                                length: Math.max(0, activeCodeMode.slots - (att.exact || 0) - (att.near || 0)),
                              }).map((_, d) => (
                                <span key={`n-${d}`} className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-white/15" />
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

                  {/* Khay chọn khóa cố định đáy rương */}
                  {codeGame.status === 'playing' && (
                    <div className="shrink-0 p-2.5 rounded-2xl bg-black/35 border border-amber-400/40 space-y-2">
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="text-[10px] text-amber-200/80 font-semibold mr-0.5">Nháp:</span>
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
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-400/20 border border-sky-300/50 hover:bg-sky-400/30 text-sky-200 text-[10px] font-bold cursor-pointer"
                          >
                            <Lightbulb className="w-3 h-3 text-amber-300" />
                            <span>Soi 1 ô</span>
                          </button>
                        )}
                      </div>

                      <div className={`grid gap-1.5 mx-auto ${activeCodeMode.slots === 5 ? 'grid-cols-5 max-w-sm' : 'grid-cols-4 max-w-xs'}`}>
                        {Array.from({ length: activeCodeMode.slots }).map((_, slotIdx) => {
                          const symId = codeDraft[slotIdx];
                          const sym = CODE_SYMBOLS.find((s) => s.id === symId);
                          const isHintedSlot = codeGame.hintSlot === slotIdx;
                          return (
                            <button
                              key={slotIdx}
                              type="button"
                              onClick={() => handleClearCodeSlot(slotIdx)}
                              className={`h-10 sm:h-11 rounded-xl border-2 flex flex-col items-center justify-center transition cursor-pointer ${
                                sym
                                  ? `${sym.chipBg} shadow-md hover:scale-95`
                                  : isHintedSlot
                                  ? 'bg-sky-500/20 border-dashed border-sky-300 text-sky-200'
                                  : 'bg-black/40 border-dashed border-amber-400/45 text-amber-200/70'
                              }`}
                            >
                              {sym ? (
                                <span className="text-lg">{sym.emoji}</span>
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

                      <div className="grid grid-cols-7 gap-1">
                        {CODE_SYMBOLS.map((sym) => {
                          const selected = codeDraft.slice(0, activeCodeMode.slots).includes(sym.id);
                          const ruledOut = codeNotes[sym.id] === 'out';
                          return (
                            <button
                              key={sym.id}
                              type="button"
                              onClick={() => handlePickCodeSymbol(sym.id)}
                              className={`py-1.5 px-0.5 rounded-xl border text-center transition cursor-pointer ${
                                selected
                                  ? 'bg-amber-400 border-yellow-200 text-red-950 shadow-inner scale-95 ring-2 ring-yellow-200/60'
                                  : ruledOut
                                  ? 'bg-black/40 border-white/10 opacity-45'
                                  : `${sym.chipBg} hover:scale-105 shadow-xs`
                              }`}
                            >
                              <div className="text-base sm:text-lg leading-none">{sym.emoji}</div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-center gap-2">
                        {codeDraft.some(Boolean) && (
                          <button
                            type="button"
                            onClick={() => setCodeDraft(Array(activeCodeMode.slots).fill(null))}
                            className="px-3 py-1 rounded-full border border-amber-300/40 text-xs font-semibold text-amber-100 hover:bg-white/10 cursor-pointer"
                          >
                            Xóa chọn
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={Array.from({ length: activeCodeMode.slots }, (_, i) => codeDraft[i]).some((s) => !s)}
                          onClick={handleSubmitCodeGuess}
                          className="px-6 py-1.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-red-950 text-xs font-extrabold shadow-lg disabled:opacity-40 cursor-pointer hover:scale-105 transition"
                        >
                          🔓 Mở Khóa Rương!
                        </button>
                      </div>
                    </div>
                  )}

                  {(codeGame.status === 'won' || codeGame.status === 'lost') && (
                    <div
                      className={`shrink-0 p-3 rounded-2xl border text-center space-y-2 ${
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
          </div>
        )}
            </div>
          </div>,
          document.body
        )}

      {/* POPUP KHUNG CHÚC MỪNG PHÁ KỶ LỤC ĐẬP SÂU (HẤP DẪN & GANH ĐUA) */}
      {whackRecordModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setWhackRecordModal(null)}
            className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 animate-in fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[2rem] border-2 border-amber-300 shadow-[0_25px_70px_-10px_rgba(250,204,21,0.45)] p-5 text-center text-amber-50 space-y-3.5 relative overflow-hidden animate-in zoom-in-95"
              style={{
                background: 'radial-gradient(circle at top, #7f1d1d 0%, #450a0a 58%, #1e050b 100%)',
              }}
            >
              <button
                type="button"
                onClick={() => setWhackRecordModal(null)}
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-amber-100 flex items-center justify-center cursor-pointer"
                aria-label="Đóng khung kỷ lục"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Cúp vàng lấp lánh */}
              <div className="mx-auto w-16 h-16 rounded-full bg-gradient-to-b from-yellow-300 to-amber-500 border-4 border-amber-100 shadow-xl flex items-center justify-center text-3xl animate-bounce">
                {whackRecordModal.beatPartnerRecord ? '👑' : '🏆'}
              </div>

              <div className="space-y-1">
                <span className="inline-block px-3 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/60 text-[10px] font-extrabold uppercase tracking-wider text-yellow-300">
                  {whackRecordModal.isHard ? '🔥 Đấu Trường Khó' : '🌱 Vườn Thường'}
                </span>
                <h4 className="font-serif font-extrabold text-lg sm:text-xl text-yellow-200 leading-snug">
                  {whackRecordModal.beatPartnerRecord
                    ? `CHÚC MỪNG! PHÁ KỶ LỤC CỦA ${partnerName.toUpperCase()}!`
                    : 'CHÚC MỪNG! KỶ LỤC CÁ NHÂN MỚI!'}
                </h4>
              </div>

              {/* So sánh kỷ lục cũ -> mới */}
              <div className="p-3 rounded-2xl bg-black/35 border border-amber-400/35 space-y-2">
                <div className="flex items-center justify-center gap-3">
                  <div className="text-center">
                    <div className="text-[10px] text-amber-200/75">Kỷ lục cũ</div>
                    <div className="text-base font-bold text-amber-100/80 line-through">
                      {whackRecordModal.prevMyBest}đ
                    </div>
                  </div>
                  <div className="text-xl text-yellow-300 font-bold">➔</div>
                  <div className="text-center">
                    <div className="text-[10px] text-emerald-300 font-bold">KỶ LỤC MỚI</div>
                    <div className="text-2xl font-extrabold text-yellow-300 drop-shadow">
                      {whackRecordModal.finalScore}đ
                    </div>
                  </div>
                </div>

                <div className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/10 text-amber-100 inline-block">
                  {whackRecordModal.beatPartnerRecord
                    ? `👑 Dẫn trước ${partnerName} +${whackRecordModal.finalScore - whackRecordModal.partnerBest} điểm!`
                    : `⚔️ Đối thủ ${partnerName}: ${whackRecordModal.partnerBest}đ (còn ${Math.max(1, whackRecordModal.partnerBest - whackRecordModal.finalScore + 1)}đ để vượt!)`}
                </div>
              </div>

              {/* Thành tích & Thưởng nhận được */}
              <div className="flex items-center justify-center gap-1.5 flex-wrap text-[11px] font-bold">
                <span className="px-2.5 py-1 rounded-full bg-orange-500/30 border border-orange-300/50 text-orange-200">
                  🔥 Combo x{whackRecordModal.maxCombo}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/30 border border-emerald-300/50 text-emerald-200">
                  🎯 {whackRecordModal.hits} trúng
                </span>
                {whackRecordModal.totalCoinsEarned > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-yellow-400 text-red-950 font-extrabold shadow">
                    🪙 +{whackRecordModal.totalCoinsEarned} Xu
                    {whackRecordModal.rivalryBonusCoins > 0 ? ' (Phá kỷ lục!)' : ''}
                  </span>
                )}
              </div>

              {/* Các nút hành động: Khoe khiêu chiến / Chơi tiếp / Đóng */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={whackChallengeSent}
                  onClick={handleSendWhackChallenge}
                  className={`w-full py-2.5 px-4 rounded-full text-xs font-extrabold shadow-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    whackChallengeSent
                      ? 'bg-emerald-500 text-white cursor-default'
                      : 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-red-950 hover:scale-103 active:scale-95'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {whackChallengeSent
                      ? `✅ Đã gửi khiêu chiến tới ${partnerName}!`
                      : `📣 Khoe & Khiêu Chiến ${partnerName}!`}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleStartWhack(whackRecordModal.isHard ? 'hard' : 'normal')}
                    className="py-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold border border-rose-300/40 shadow cursor-pointer"
                  >
                    🔨 Đập Tiếp 🔄
                  </button>
                  <button
                    type="button"
                    onClick={() => setWhackRecordModal(null)}
                    className="py-2 rounded-full bg-white/15 hover:bg-white/25 text-amber-100 text-xs font-bold cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
