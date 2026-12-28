import React, { useState, useEffect } from 'react';
import { 
  Heart, CalendarHeart, Mail, Settings,
  Bell, BellRing, ListTodo, Sprout, HeartPulse, ShieldCheck, 
  KeyRound, Eye, EyeOff, Sparkles, Camera, Trees, MessageCircle, Music 
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useCouple } from '../context/CoupleContext';
import { getNotificationPermission, requestNotificationPermission, sendLocalNotification, playNotificationChime } from '../utils/notificationService';
import { getFloatingHiddenState, setFloatingHiddenState } from '../hooks/useFloatingWidget';

export default function Navbar({ activeTab, setActiveTab }) {
  const { coupleData, setIsSettingsOpen, myRole, setMyRole, switchRoleWithPin } = useCouple();
  const [notifyPermission, setNotifyPermission] = useState(() => getNotificationPermission());
  const [chatHidden, setChatHidden] = useState(() => getFloatingHiddenState('chat'));
  const [musicHidden, setMusicHidden] = useState(() => getFloatingHiddenState('music'));
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  // Modal xác thực mã PIN khi muốn đổi vai trò sang người kia
  const [pinModalTarget, setPinModalTarget] = useState(null); // 'boy' | 'girl' | null
  const [pinInput, setPinInput] = useState('');
  const [showPinText, setShowPinText] = useState(false);
  const [pinError, setPinError] = useState('');
  const [isPinShaking, setIsPinShaking] = useState(false);

  useEffect(() => {
    setNotifyPermission(getNotificationPermission());
    const onWidgetSync = (e) => {
      if (e.detail?.reset) {
        setChatHidden(false);
        setMusicHidden(false);
        return;
      }
      if (e.detail?.id === 'chat') setChatHidden(Boolean(e.detail.hidden));
      if (e.detail?.id === 'music') setMusicHidden(Boolean(e.detail.hidden));
    };
    const onUnread = (e) => setUnreadChatCount(Number(e.detail || 0));
    window.addEventListener('bimatdoita_floating_widget_sync', onWidgetSync);
    window.addEventListener('bimatdoita_chat_unread', onUnread);
    return () => {
      window.removeEventListener('bimatdoita_floating_widget_sync', onWidgetSync);
      window.removeEventListener('bimatdoita_chat_unread', onUnread);
    };
  }, []);

  const toggleChatWidget = () => {
    const next = !chatHidden;
    setChatHidden(next);
    setFloatingHiddenState('chat', next);
  };

  const toggleMusicWidget = () => {
    const next = !musicHidden;
    setMusicHidden(next);
    setFloatingHiddenState('music', next);
  };

  const handleToggleNotification = async () => {
    if (notifyPermission === 'granted') {
      sendLocalNotification({
        title: '🔔 Thông báo đang hoạt động!',
        body: 'Bạn sẽ nhận được thông báo ngay khi có tin nhắn, status, kỷ niệm hay thư mới 💕',
      });
    } else {
      const granted = await requestNotificationPermission();
      if (granted) setNotifyPermission('granted');
    }
  };

  const tabs = [
    { id: 'home', label: 'Trang Chủ', icon: Heart, shortLabel: 'Trang Chủ' },
    { id: 'locket', label: 'Locket', icon: Camera, shortLabel: 'Locket' },
    { id: 'wishes', label: 'Pháo Hoa Tết', icon: Sparkles, shortLabel: 'Pháo Hoa' },
    { id: 'bucketlist', label: 'Ước Mơ', icon: ListTodo, shortLabel: 'Ước Mơ' },
    { id: 'plant', label: 'Cây Đào', icon: Sprout, shortLabel: 'Cây Đào' },
    { id: 'farm', label: 'Nông Trại 3D', icon: Trees, shortLabel: 'Nông Trại' },
    { id: 'heartbeat', label: 'Chạm Tay', icon: HeartPulse, shortLabel: 'Chạm Tay' },
    { id: 'timeline', label: 'Kỷ Niệm', icon: CalendarHeart, shortLabel: 'Kỷ Niệm' },
    { id: 'capsule', label: 'Hộp Thư', icon: Mail, shortLabel: 'Hộp Thư' },
  ];

  const boyDisplayName = (coupleData.boy?.nickname || coupleData.boy?.name || 'Bug').trim().split(' ').pop();
  const girlDisplayName = (coupleData.girl?.nickname || coupleData.girl?.name || 'Heily').trim().split(' ').pop();

  const handleRoleClick = (targetRole) => {
    if (targetRole === myRole) {
      return;
    }
    // Muốn chuyển sang tài khoản đối phương -> Bắt buộc nhập mã PIN của đối phương
    setPinModalTarget(targetRole);
    setPinInput('');
    setPinError('');
    setShowPinText(false);
  };

  const handleConfirmSwitchPin = (e) => {
    e.preventDefault();
    if (!pinModalTarget) return;

    const res = switchRoleWithPin(pinModalTarget, pinInput);
    if (res && res.success) {
      confetti({
        particleCount: 50,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#f43f5e', '#ec4899', '#fb7185', '#ffd166'],
      });
      playNotificationChime();
      setPinModalTarget(null);
      setPinInput('');
      setPinError('');
    } else {
      setIsPinShaking(true);
      setPinError(res?.error || 'Mã PIN bảo mật chưa chính xác!');
      setTimeout(() => setIsPinShaking(false), 500);
    }
  };

  return (
    <header className="sticky top-0 z-30 w-full px-2 sm:px-4 pt-safe pb-1.5 transition-all">
      <div className="max-w-6xl 2xl:max-w-7xl mx-auto glass-card rounded-2xl lg:rounded-full px-3 sm:px-5 py-2 flex flex-col lg:flex-row items-center justify-between gap-2 lg:gap-4 border border-rose-200/80 shadow-md backdrop-blur-md">

        {/* Top row on Mobile / Left on Desktop: Brand Logo + Role Switcher + Action Buttons */}
        <div className="w-full lg:w-auto flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          {/* Brand Logo & Website Title */}
          <div
            onClick={() => setActiveTab('home')}
            className="flex items-center space-x-2 sm:space-x-2.5 cursor-pointer group shrink-0"
          >
            {/* Logo image B & H rose gold heart */}
            <div className="relative shrink-0">
              <img
                src="/img/logo.png"
                alt="Bí Mật Đôi Ta"
                className="w-8 h-8 sm:w-9 sm:h-9 object-contain drop-shadow-sm group-hover:scale-110 transition-transform duration-300"
              />
            </div>

            {/* Couple Avatars Mini */}
            <div className="relative hidden xs:flex -space-x-1.5 overflow-hidden items-center shrink-0">
              <img
                src={coupleData.boy.avatar || '/images/avatar-boy.svg'}
                alt={boyDisplayName}
                className="inline-block h-6 w-6 rounded-full ring-1.5 ring-white object-cover"
              />
              <img
                src={coupleData.girl.avatar || '/images/avatar-girl.svg'}
                alt={girlDisplayName}
                className="inline-block h-6 w-6 rounded-full ring-1.5 ring-white object-cover"
              />
            </div>

            <div className="flex items-center shrink-0">
              <span className="font-serif font-bold text-[11px] sm:text-base text-slate-800 tracking-wide group-hover:text-rose-600 transition whitespace-nowrap">
                Bí Mật Đôi Ta
              </span>
            </div>
          </div>

          {/* BỘ CHỌN VAI TRÒ TOÀN CỤC (GLOBAL ROLE SWITCHER - CÓ PHÂN QUYỀN PIN) */}
          <div className="flex items-center p-0.5 rounded-full bg-rose-100/90 border border-rose-200/90 shadow-2xs shrink-0 whitespace-nowrap">
            <button
              type="button"
              onClick={() => handleRoleClick('boy')}
              className={`flex items-center gap-0.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[10.5px] sm:text-xs font-bold transition-all active:scale-95 whitespace-nowrap ${
                myRole === 'boy'
                  ? 'bg-gradient-to-r from-rose-500 to-rose-600 text-white shadow-xs scale-102 cursor-default'
                  : 'text-slate-600 hover:text-rose-600 cursor-pointer'
              }`}
              title={myRole === 'boy' ? `Bạn đang đăng nhập: ${boyDisplayName} (Đã khóa quyền 🔒)` : `Chuyển sang ${boyDisplayName} (Cần mã PIN)`}
            >
              <span>👑</span>
              <span className="max-w-[42px] sm:max-w-[70px] truncate">{boyDisplayName}</span>
              {myRole === 'boy' && <ShieldCheck className="w-3 h-3 text-white shrink-0" />}
            </button>
            <button
              type="button"
              onClick={() => handleRoleClick('girl')}
              className={`flex items-center gap-0.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[10.5px] sm:text-xs font-bold transition-all active:scale-95 whitespace-nowrap ${
                myRole === 'girl'
                  ? 'bg-gradient-to-r from-pink-500 to-rose-400 text-white shadow-xs scale-102 cursor-default'
                  : 'text-slate-600 hover:text-pink-600 cursor-pointer'
              }`}
              title={myRole === 'girl' ? `Bạn đang đăng nhập: ${girlDisplayName} (Đã khóa quyền 🔒)` : `Chuyển sang ${girlDisplayName} (Cần mã PIN)`}
            >
              <span>🎀</span>
              <span className="max-w-[42px] sm:max-w-[70px] truncate">{girlDisplayName}</span>
              {myRole === 'girl' && <ShieldCheck className="w-3 h-3 text-white shrink-0" />}
            </button>
          </div>

          {/* Mobile/Tablet Right Action Buttons (Chat toggle, Music toggle, Notification & Settings) */}
          <div className="flex items-center space-x-0.5 lg:hidden shrink-0">
            <button
              type="button"
              onClick={toggleChatWidget}
              className={`p-1.5 rounded-full active:scale-95 transition relative ${
                chatHidden ? 'text-slate-400 bg-slate-100/70' : 'text-rose-600 bg-rose-50 hover:bg-rose-100'
              }`}
              title={chatHidden ? 'Hiện nút Nhắn tin' : 'Ẩn nút Nhắn tin'}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {chatHidden && unreadChatCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400 ring-1 ring-white" />
              )}
            </button>
            <button
              type="button"
              onClick={toggleMusicWidget}
              className={`p-1.5 rounded-full active:scale-95 transition ${
                musicHidden ? 'text-slate-400 bg-slate-100/70' : 'text-rose-600 bg-rose-50 hover:bg-rose-100'
              }`}
              title={musicHidden ? 'Hiện nút Nhạc' : 'Ẩn nút Nhạc'}
            >
              <Music className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleToggleNotification}
              className="p-1.5 rounded-full text-rose-500 hover:bg-rose-100/70 active:scale-95 transition relative"
              title={notifyPermission === 'granted' ? 'Thông báo điện thoại đang bật' : 'Bật thông báo điện thoại'}
            >
              {notifyPermission === 'granted' ? (
                <>
                  <Bell className="w-3.5 h-3.5 text-rose-600" />
                  <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-1 ring-white" />
                </>
              ) : (
                <BellRing className="w-3.5 h-3.5 text-amber-500 animate-bounce" />
              )}
            </button>
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="p-1.5 rounded-full text-rose-500 hover:bg-rose-100/70 active:scale-95 transition"
              title="Cài đặt thông tin"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="w-full lg:w-auto flex items-center justify-between lg:justify-end gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <nav className="flex items-center space-x-1 w-full lg:w-auto justify-between lg:justify-start shrink-0">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 lg:flex-initial shrink-0 relative flex items-center justify-center space-x-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full text-xs font-semibold transition-all duration-200 whitespace-nowrap min-h-[34px] ${
                    isActive
                      ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-md shadow-rose-200 scale-102'
                      : 'text-slate-600 hover:text-rose-600 hover:bg-rose-50/70 active:bg-rose-100/60'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-rose-400'}`} />
                  <span className="text-[10.5px] sm:text-xs whitespace-nowrap">{tab.shortLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* Desktop Right Action Buttons (Chat toggle, Music toggle, Notification & Settings) */}
          <div className="hidden lg:flex items-center space-x-1.5 pl-2 border-l border-rose-200/80 ml-1 shrink-0">
            <button
              type="button"
              onClick={toggleChatWidget}
              className={`p-2 rounded-full transition relative flex items-center justify-center shrink-0 border ${
                chatHidden
                  ? 'text-slate-400 bg-slate-100 border-slate-200 hover:text-rose-600'
                  : 'text-rose-600 bg-rose-50 hover:bg-rose-100 border-rose-200/80'
              }`}
              title={chatHidden ? 'Hiện nút Nhắn tin' : 'Ẩn nút Nhắn tin'}
            >
              <MessageCircle className="w-4 h-4" />
              {chatHidden && unreadChatCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-400 ring-2 ring-white" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleMusicWidget}
              className={`p-2 rounded-full transition relative flex items-center justify-center shrink-0 border ${
                musicHidden
                  ? 'text-slate-400 bg-slate-100 border-slate-200 hover:text-rose-600'
                  : 'text-rose-600 bg-rose-50 hover:bg-rose-100 border-rose-200/80'
              }`}
              title={musicHidden ? 'Hiện nút Nhạc' : 'Ẩn nút Nhạc'}
            >
              <Music className="w-4 h-4" />
            </button>

            <button
              onClick={handleToggleNotification}
              className={`p-2 rounded-full transition relative flex items-center justify-center shrink-0 ${
                notifyPermission === 'granted'
                  ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80'
                  : 'text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200/80'
              }`}
              title={notifyPermission === 'granted' ? 'Thông báo điện thoại đang bật' : 'Bật thông báo điện thoại'}
            >
              {notifyPermission === 'granted' ? (
                <>
                  <Bell className="w-4 h-4 text-emerald-600" />
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                </>
              ) : (
                <BellRing className="w-4 h-4 text-amber-500 animate-bounce" />
              )}
            </button>

            <button
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 rounded-full text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition border border-transparent hover:border-rose-200 shrink-0"
              title="Cài đặt thông tin"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>

      {/* MODAL XÁC THỰC MÃ PIN BẢO MẬT PHÂN QUYỀN */}
      {pinModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <div className={`bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-rose-200 text-center space-y-4 animate-in zoom-in-95 transition-transform ${
            isPinShaking ? 'animate-shake' : ''
          }`}>
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-500 mx-auto flex items-center justify-center shadow-inner">
              <KeyRound className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h4 className="font-serif font-bold text-base sm:text-lg text-slate-800">
                Xác Thực Phân Quyền 🔐
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Bạn đang đăng nhập với tư cách <strong>{myRole === 'boy' ? boyDisplayName : girlDisplayName}</strong>.
                Để chuyển sang quyền của <strong>{pinModalTarget === 'boy' ? boyDisplayName : girlDisplayName}</strong>, vui lòng nhập mã PIN bảo mật của {pinModalTarget === 'boy' ? boyDisplayName : girlDisplayName}:
              </p>
            </div>

            <form onSubmit={handleConfirmSwitchPin} className="space-y-3">
              <div className="relative">
                <input
                  type={showPinText ? 'text' : 'password'}
                  autoFocus
                  maxLength={10}
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setPinError('');
                  }}
                  placeholder="Nhập mã PIN..."
                  className="w-full text-center tracking-widest text-base font-bold py-2.5 px-10 rounded-2xl bg-rose-50/60 border border-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-400 focus:bg-white text-slate-800 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPinText(!showPinText)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 p-1"
                >
                  {showPinText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {pinError && (
                <p className="text-xs font-semibold text-rose-600 animate-in fade-in">
                  {pinError}
                </p>
              )}

              <p className="text-[11px] text-slate-400">
                (Mẹo: PIN mặc định là <strong>1234</strong> cho Bug và <strong>5678</strong> cho Heily, có thể đổi trong Cài đặt).
              </p>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPinModalTarget(null);
                    setPinInput('');
                    setPinError('');
                  }}
                  className="flex-1 py-2.5 rounded-full border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={!pinInput.trim()}
                  className="flex-1 py-2.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 text-white text-xs font-bold shadow-md transition disabled:opacity-50"
                >
                  Xác Nhận 🚀
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
