import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Heart, Sparkles, ArrowRight,
  Edit3, Calendar, Plus, Music, Camera, X
} from 'lucide-react';
import { useCouple } from '../context/CoupleContext';
import { formatVietnameseFull, formatVietnameseShort } from '../utils/dateUtils';
import AvatarStatusModal from './AvatarStatusModal';

export default function LoveCounter({ onNavigateToPlant, onNavigateToWishes, onNavigateToLocket }) {
  const { coupleData, setIsSettingsOpen, getClosestEvent, playTrackDirectly, myRole } = useCouple();
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [statusTargetRole, setStatusTargetRole] = useState('boy');

  const handleOpenStatusModal = (role) => {
    if (role !== myRole) {
      const targetName = role === 'boy' 
        ? (coupleData.boy?.nickname || coupleData.boy?.name || 'Bug') 
        : (coupleData.girl?.nickname || coupleData.girl?.name || 'Heily');
      alert(`Đây là suy nghĩ của ${targetName} 💕\nBạn đang đăng nhập với tài khoản của mình nên chỉ có thể sửa suy nghĩ của chính mình nhé!`);
      return;
    }
    setStatusTargetRole(role);
    setIsStatusModalOpen(true);
  };

  const boyStatus = coupleData?.boy?.status || {};
  const girlStatus = coupleData?.girl?.status || {};

  // Tính toán thời gian yêu nhau theo giây
  const [elapsed, setElapsed] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    totalDays: 0,
  });

  // Sự kiện gần nhất
  const closestEvent = getClosestEvent() || {
    title: "Sự Kiện Đặc Biệt",
    date: new Date(Date.now() + 86400000 * 10).toISOString(),
    description: "Sắp đến ngày hẹn ước ngọt ngào của hai đứa!",
    icon: "🎁",
  };

  // Tính toán đếm ngược đến sự kiện gần nhất
  const [countdown, setCountdown] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isToday: false,
  });

  useEffect(() => {
    const updateTimes = () => {
      const now = new Date();
      const start = new Date(coupleData.startDate);
      const targetDate = new Date(closestEvent.date);

      // Love counter (bên nhau bao lâu)
      const diffLove = Math.max(0, now.getTime() - start.getTime());
      const totalSecondsLove = Math.floor(diffLove / 1000);
      const days = Math.floor(totalSecondsLove / (3600 * 24));
      const hours = Math.floor((totalSecondsLove % (3600 * 24)) / 3600);
      const minutes = Math.floor((totalSecondsLove % 3600) / 60);
      const seconds = totalSecondsLove % 60;

      setElapsed({
        days,
        hours,
        minutes,
        seconds,
        totalDays: days,
      });

      // Countdown to closest event
      const diffEvent = targetDate.getTime() - now.getTime();
      if (diffEvent > 0) {
        const totalSecondsEvent = Math.floor(diffEvent / 1000);
        const eventDays = Math.floor(totalSecondsEvent / (3600 * 24));
        const eventHours = Math.floor((totalSecondsEvent % (3600 * 24)) / 3600);
        const eventMinutes = Math.floor((totalSecondsEvent % 3600) / 60);
        const eventSeconds = totalSecondsEvent % 60;
        setCountdown({
          days: eventDays,
          hours: eventHours,
          minutes: eventMinutes,
          seconds: eventSeconds,
          isToday: eventDays === 0 && eventHours < 24,
        });
      } else {
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0, isToday: true });
      }
    };

    updateTimes();
    const interval = setInterval(updateTimes, 1000);
    return () => clearInterval(interval);
  }, [coupleData.startDate, closestEvent.date]);

  // Sắp xếp danh sách toàn bộ các sự kiện
  const allEventsSorted = [...(coupleData.events || [])].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  return (
    <div className="h-full min-h-0 max-w-4xl w-full mx-auto flex flex-col justify-between overflow-hidden px-1 sm:px-0 py-1 sm:py-3 gap-2 sm:gap-3">

      {/* Hero Section: Couple Avatars & Beating Heart */}
      <div className="relative shrink-0 text-center pt-1 sm:pt-2">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-52 h-52 sm:w-64 sm:h-64 bg-rose-200/50 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center justify-center space-x-3 sm:space-x-6 md:space-x-10 mb-1 sm:mb-2">
          
          {/* Chàng trai */}
          <div className="flex flex-col items-center group relative pt-6 sm:pt-7">
            {(boyStatus?.text || boyStatus?.songTitle || (boyStatus?.emoji && boyStatus.emoji !== '💭')) ? (
              <div
                onClick={() => handleOpenStatusModal('boy')}
                className="absolute top-0 left-1/2 -translate-x-1/2 z-20 cursor-pointer animate-bounce-gentle transition hover:scale-105 active:scale-95"
                title="Chạm để đổi suy nghĩ / status hôm nay"
              >
                <div className="bg-white/95 hover:bg-rose-50/95 border border-rose-200/90 shadow-md shadow-rose-200/50 rounded-2xl px-2 sm:px-3 py-0.5 sm:py-1 flex items-center gap-1 whitespace-nowrap text-slate-800">
                  <span className="text-xs sm:text-sm">{boyStatus.emoji || '💭'}</span>
                  <span className="font-semibold text-[10px] sm:text-xs text-slate-700 max-w-[85px] sm:max-w-[130px] truncate">
                    {boyStatus.text || boyStatus.songTitle || 'Đang nghĩ...'}
                  </span>
                  {boyStatus.songTitle && (
                    <span 
                      onClick={(e) => {
                        e.stopPropagation();
                        if (boyStatus.song) playTrackDirectly(boyStatus.song);
                      }}
                      className="text-[9px] text-rose-500 font-bold flex items-center gap-0.5 max-w-[65px] sm:max-w-[95px] truncate hover:underline"
                      title={`Phát: ${boyStatus.songTitle}`}
                    >
                      <Music className="w-2.5 h-2.5 animate-spin-slow shrink-0" />
                      <span className="truncate">{boyStatus.songTitle}</span>
                    </span>
                  )}
                </div>
                <div className="w-2 h-2 bg-white border-r border-b border-rose-200 rotate-45 mx-auto -mt-1 shadow-2xs" />
              </div>
            ) : (
              <button
                onClick={() => handleOpenStatusModal('boy')}
                className="absolute top-0 left-1/2 -translate-x-1/2 z-20 bg-white/95 hover:bg-rose-50 border border-rose-200 shadow-xs px-2 py-0.5 rounded-full text-[10px] text-rose-600 font-medium flex items-center gap-1 transition hover:scale-105 whitespace-nowrap"
                title="Thêm suy nghĩ / status"
              >
                <span>💭</span>
                <span>+ Status</span>
              </button>
            )}

            <div 
              onClick={() => handleOpenStatusModal('boy')}
              className="relative p-1 rounded-full bg-gradient-to-tr from-rose-400 to-rose-200 shadow-lg group-hover:scale-105 transition-all duration-300 cursor-pointer"
            >
              <img
                src={coupleData.boy.avatar}
                alt={coupleData.boy.name}
                className="w-14 h-14 sm:w-20 sm:h-20 md:w-24 md:h-24 rounded-full object-cover border-2 sm:border-4 border-white shadow-inner"
              />
              <span className="absolute bottom-0 right-0 bg-white p-0.5 rounded-full shadow text-[10px]">
                👑
              </span>
            </div>
            <h3 className="mt-1 sm:mt-2 font-serif font-bold text-slate-800 text-xs sm:text-sm md:text-base truncate max-w-[95px] sm:max-w-none">
              {coupleData.boy.nickname || coupleData.boy.name}
            </h3>
          </div>

          {/* Trái tim kết nối + nút sửa gọn ở giữa */}
          <div className="flex flex-col items-center shrink-0 pt-3 sm:pt-4 gap-1">
            <div className="relative">
              <Heart className="w-7 h-7 sm:w-10 sm:h-10 md:w-12 md:h-12 text-rose-500 fill-rose-500 animate-pulse-gentle drop-shadow-md" />
              <Sparkles className="w-3 h-3 sm:w-4 sm:h-4 text-amber-400 absolute -top-1 -right-1 animate-bounce" />
            </div>
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-white/90 hover:bg-rose-50 border border-rose-200 shadow-2xs text-[10px] font-medium text-rose-600 transition active:scale-95"
            >
              <Edit3 className="w-2.5 h-2.5" />
              <span>Sửa</span>
            </button>
          </div>

          {/* Cô gái */}
          <div className="flex flex-col items-center group relative pt-6 sm:pt-7">
            {(girlStatus?.text || girlStatus?.songTitle || (girlStatus?.emoji && girlStatus.emoji !== '💭')) ? (
              <div
                onClick={() => handleOpenStatusModal('girl')}
                className="absolute top-0 left-1/2 -translate-x-1/2 z-20 cursor-pointer animate-bounce-gentle transition hover:scale-105 active:scale-95"
                title="Chạm để đổi suy nghĩ / status hôm nay"
              >
                <div className="bg-white/95 hover:bg-pink-50/95 border border-pink-200/90 shadow-md shadow-pink-200/50 rounded-2xl px-2 sm:px-3 py-0.5 sm:py-1 flex items-center gap-1 whitespace-nowrap text-slate-800">
                  <span className="text-xs sm:text-sm">{girlStatus.emoji || '💭'}</span>
                  <span className="font-semibold text-[10px] sm:text-xs text-slate-700 max-w-[85px] sm:max-w-[130px] truncate">
                    {girlStatus.text || girlStatus.songTitle || 'Đang nghĩ...'}
                  </span>
                  {girlStatus.songTitle && (
                    <span 
                      onClick={(e) => {
                        e.stopPropagation();
                        if (girlStatus.song) playTrackDirectly(girlStatus.song);
                      }}
                      className="text-[9px] text-pink-500 font-bold flex items-center gap-0.5 max-w-[65px] sm:max-w-[95px] truncate hover:underline"
                      title={`Phát: ${girlStatus.songTitle}`}
                    >
                      <Music className="w-2.5 h-2.5 animate-spin-slow shrink-0" />
                      <span className="truncate">{girlStatus.songTitle}</span>
                    </span>
                  )}
                </div>
                <div className="w-2 h-2 bg-white border-r border-b border-pink-200 rotate-45 mx-auto -mt-1 shadow-2xs" />
              </div>
            ) : (
              <button
                onClick={() => handleOpenStatusModal('girl')}
                className="absolute top-0 left-1/2 -translate-x-1/2 z-20 bg-white/95 hover:bg-pink-50 border border-pink-200 shadow-xs px-2 py-0.5 rounded-full text-[10px] text-pink-600 font-medium flex items-center gap-1 transition hover:scale-105 whitespace-nowrap"
                title="Thêm suy nghĩ / status"
              >
                <span>💭</span>
                <span>+ Status</span>
              </button>
            )}

            <div 
              onClick={() => handleOpenStatusModal('girl')}
              className="relative p-1 rounded-full bg-gradient-to-tr from-pink-400 to-rose-200 shadow-lg group-hover:scale-105 transition-all duration-300 cursor-pointer"
            >
              <img
                src={coupleData.girl.avatar}
                alt={coupleData.girl.name}
                className="w-14 h-14 sm:w-20 sm:h-20 md:w-24 md:h-24 rounded-full object-cover border-2 sm:border-4 border-white shadow-inner"
              />
              <span className="absolute bottom-0 right-0 bg-white p-0.5 rounded-full shadow text-[10px]">
                🎀
              </span>
            </div>
            <h3 className="mt-1 sm:mt-2 font-serif font-bold text-slate-800 text-xs sm:text-sm md:text-base truncate max-w-[95px] sm:max-w-none">
              {coupleData.girl.nickname || coupleData.girl.name}
            </h3>
          </div>
        </div>
      </div>

      {/* Main Love Counter Card (tự cân giữa theo màn hình) */}
      <div className="glass-card flex-1 min-h-0 flex flex-col justify-center rounded-2xl sm:rounded-3xl p-3 sm:p-5 md:p-6 border border-rose-200/90 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 translate-x-8 -translate-y-8 w-32 sm:w-40 h-32 sm:h-40 bg-pink-100/60 rounded-full blur-2xl pointer-events-none" />

        <div className="text-center mb-2.5 sm:mb-4">
          <h2 className="text-2xl sm:text-4xl md:text-5xl font-serif font-bold text-rose-600 leading-tight">
            {elapsed.days} <span className="text-sm sm:text-xl md:text-2xl font-sans font-normal text-slate-600">Ngày</span>
          </h2>

          <div className="mt-1 sm:mt-1.5 inline-flex items-center space-x-1.5 px-2.5 py-0.5 bg-rose-50 rounded-full border border-rose-200/90 text-[10px] sm:text-xs font-medium text-slate-600">
            <Calendar className="w-3 h-3 text-rose-500 shrink-0" />
            <span>{formatVietnameseFull(coupleData.startDate)}</span>
          </div>
        </div>

        {/* Time Units Grid (Days, Hours, Minutes, Seconds) */}
        <div className="grid grid-cols-4 gap-1.5 sm:gap-3 md:gap-4 max-w-xl w-full mx-auto">
          {[
            { value: elapsed.days, label: 'Ngày' },
            { value: String(elapsed.hours).padStart(2, '0'), label: 'Giờ' },
            { value: String(elapsed.minutes).padStart(2, '0'), label: 'Phút' },
            { value: String(elapsed.seconds).padStart(2, '0'), label: 'Giây' },
          ].map((item, index) => (
            <div
              key={index}
              className="glass-card-hover bg-white/85 rounded-xl sm:rounded-2xl p-1.5 sm:p-3 text-center border border-rose-100 shadow-xs"
            >
              <div className="text-base sm:text-2xl md:text-3xl font-bold font-serif text-slate-800 tracking-tight">
                {item.value}
              </div>
              <div className="text-[9px] sm:text-xs font-semibold text-rose-500 mt-0.5">
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* HIGHLIGHT: SỰ KIỆN GẦN NHẤT */}
      <div className="glass-card shrink-0 rounded-2xl sm:rounded-3xl p-2.5 sm:p-4 border border-rose-200/90 bg-gradient-to-r from-rose-50/90 via-pink-50/80 to-rose-50/90 shadow-md relative">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-4">

          <div className="flex items-center space-x-2.5 w-full sm:w-auto">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-rose-500 to-pink-500 text-white flex items-center justify-center text-lg shadow-md shrink-0">
              {closestEvent.icon || '🎁'}
            </div>
            <div className="min-w-0 flex-1 text-left">
              <h4 className="text-xs sm:text-base font-serif font-bold text-slate-800 truncate">
                {closestEvent.title}
              </h4>
              <span className="text-[10px] sm:text-[11px] text-rose-600 font-medium">
                {formatVietnameseShort(closestEvent.date)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-center space-x-1 sm:space-x-1.5 shrink-0 w-full sm:w-auto">
            {[
              { val: countdown.days, label: 'Ngày' },
              { val: countdown.hours, label: 'Giờ' },
              { val: countdown.minutes, label: 'Phút' },
              { val: countdown.seconds, label: 'Giây' },
            ].map((c, i) => (
              <div key={i} className="bg-white/95 px-2 sm:px-2.5 py-1 rounded-xl text-center shadow-xs border border-rose-100 min-w-[42px] sm:min-w-[48px]">
                <span className="block text-xs sm:text-sm font-bold text-rose-600 font-serif leading-tight">
                  {c.val}
                </span>
                <span className="block text-[8px] sm:text-[9px] text-slate-500 font-medium">
                  {c.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-2 pt-1.5 border-t border-rose-200/70 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => setShowAllEvents(true)}
            className="font-semibold text-rose-600 hover:text-rose-700 flex items-center space-x-1 text-[11px] transition cursor-pointer"
          >
            <span>Xem tất cả sự kiện ({allEventsSorted.length})</span>
            <ArrowRight className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="text-[11px] font-semibold text-slate-600 hover:text-rose-600 flex items-center space-x-1 bg-white/80 px-2.5 py-0.5 rounded-full border border-rose-100 transition cursor-pointer"
          >
            <Plus className="w-3 h-3 text-rose-500" />
            <span>Thêm</span>
          </button>
        </div>
      </div>

      {/* Bộ 3 Lối Tắt Nhanh gọn vừa 1 hàng/2 hàng trên màn hình */}
      <div className="shrink-0 grid grid-cols-2 sm:grid-cols-3 gap-2 pb-0.5 pr-11 sm:pr-0">
        <button
          type="button"
          onClick={onNavigateToLocket}
          className="glass-card rounded-2xl p-2.5 sm:p-3 border border-rose-200/90 bg-gradient-to-r from-white via-rose-50/80 to-pink-50/80 shadow-sm hover:shadow-md hover:scale-[1.01] transition-all cursor-pointer flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-rose-500 to-pink-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <span className="font-serif font-bold text-slate-800 text-xs sm:text-sm truncate">
              Locket 📸
            </span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-rose-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onNavigateToWishes}
          className="rounded-2xl p-2.5 sm:p-3 text-white cursor-pointer shadow-sm hover:shadow-md hover:scale-[1.01] transition-all border border-amber-400/50 flex items-center justify-between gap-2 text-left"
          style={{
            background: 'radial-gradient(circle at 80% 20%, #7f1d1d 0%, #450a0a 58%, #1a0308 100%)'
          }}
        >
          <span className="font-serif font-bold text-amber-100 text-xs sm:text-sm truncate flex items-center gap-1.5">
            <span>🎆</span>
            <span className="truncate">Pháo Hoa Tết</span>
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onNavigateToPlant}
          className="col-span-2 sm:col-span-1 rounded-2xl p-2.5 sm:p-3 bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white font-semibold shadow-md shadow-rose-300/40 hover:scale-[1.01] active:scale-95 transition-all text-xs sm:text-sm border border-white/20 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-yellow-200 shrink-0" />
          <span>Vào Vườn Đào 3D 🌸</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </div>

      {/* BOX POPUP XEM TẤT CẢ SỰ KIỆN (TRÁNH XỔ DÀI SCROLL TRANG CHỦ) */}
      {showAllEvents &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setShowAllEvents(false)}
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm p-0 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[80dvh] bg-white rounded-t-3xl sm:rounded-3xl border-2 border-rose-200 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95"
            >
              <div className="px-4 py-3 bg-rose-50/90 border-b border-rose-200 flex items-center justify-between">
                <h4 className="font-serif font-bold text-sm sm:text-base text-slate-800">
                  📅 Tất Cả Sự Kiện Đôi Ta ({allEventsSorted.length})
                </h4>
                <button
                  type="button"
                  onClick={() => setShowAllEvents(false)}
                  className="w-8 h-8 rounded-full bg-white text-rose-600 border border-rose-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {allEventsSorted.map((item) => {
                  const isItemClosest = item.id === closestEvent.id;
                  const dateObj = new Date(item.date);
                  const isPast = dateObj.getTime() < Date.now();

                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-2xl border transition-all text-left ${
                        isItemClosest
                          ? 'bg-rose-100/90 border-rose-300 ring-2 ring-rose-200 shadow-xs'
                          : isPast
                          ? 'bg-slate-50/70 border-slate-200 opacity-65'
                          : 'bg-white border-rose-100 shadow-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-base">{item.icon || '💖'}</span>
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                            isItemClosest ? 'bg-rose-500 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isItemClosest ? 'Gần nhất' : formatVietnameseShort(item.date)}
                        </span>
                      </div>
                      <h5 className="font-serif font-bold text-slate-800 text-xs truncate">
                        {item.title}
                      </h5>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Modal Cập Nhật Status Avatar */}
      <AvatarStatusModal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        targetRole={statusTargetRole}
      />
    </div>
  );
}
