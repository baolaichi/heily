import React, { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { 
  Camera, Send, Image as ImageIcon, 
  Clock, X, History, RefreshCw, Maximize2, 
  ChevronLeft, ChevronRight, MessageCircle,
  Bell, BellRing, ArrowLeft, Pencil, Check
} from 'lucide-react';
import { useCouple } from '../context/CoupleContext';
import { 
  syncPushGameState, syncPullGameState, subscribeToGame, 
  compressImageToBase64, syncSendMessage 
} from '../utils/cloudSync';
import { 
  playNotificationChime, 
  notifyNewLocketPhoto, 
  notifyLocketReaction, 
  getNotificationPermission, 
  requestNotificationPermission 
} from '../utils/notificationService';

// Tính thời gian trước
function timeAgo(dateString) {
  if (!dateString) return '';
  const now = Date.now();
  const past = new Date(dateString).getTime();
  if (isNaN(past)) return '';
  const diffSec = Math.max(0, Math.floor((now - past) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay} ngày trước`;
}

export default function LivePhotoWidget({ onBackToHome }) {
  const { coupleData, myRole } = useCouple();

  const boyName = coupleData.boy.nickname || coupleData.boy.name || 'Bug';
  const girlName = coupleData.girl.nickname || coupleData.girl.name || 'Heily';
  const partnerRole = myRole === 'boy' ? 'girl' : 'boy';
  const partnerName = myRole === 'boy' ? girlName : boyName;

  // State Locket Photo
  const [locketData, setLocketData] = useState(() => {
    try {
      const saved = localStorage.getItem('heily_locket_photo');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      current: null, // { id, senderRole, senderName, image, caption, timestamp, reactions: { boy: '❤️', girl: '🥰' } }
      history: [],
    };
  });

  // Vị trí ảnh đang xem (0: ảnh mới nhất, 1, 2... là các ảnh trước đó)
  const [currentIndex, setCurrentIndex] = useState(0);

  // Ô nhập trả lời ảnh nhảy vào tin nhắn
  const [replyInput, setReplyInput] = useState('');
  const [isReplying, setIsReplying] = useState(false);

  // Camera trực tiếp ngay trong khung Locket + tự động đăng ngay
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState('user'); // 'user' | 'environment'
  const [liveCaption, setLiveCaption] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sửa nhanh caption ngay trên khung ảnh
  const [editingCaptionId, setEditingCaptionId] = useState(null);
  const [editCaptionText, setEditCaptionText] = useState('');

  // Modal xem lịch sử ảnh Locket & phóng to
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showZoomModal, setShowZoomModal] = useState(false);

  // Trạng thái thông báo Web Push & Toast
  const [notificationStatus, setNotificationStatus] = useState(() => getNotificationPermission());
  const [inAppToast, setInAppToast] = useState(null);

  const [photoFilter, setPhotoFilter] = useState('all'); // 'all' | 'boy' | 'girl'

  const fileInputRef = useRef(null);
  const nativeCamInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const locketDataRef = useRef(locketData);
  const lastLocalWriteRef = useRef(0);
  const lastTimestampRef = useRef(locketData.current?.timestamp || '');
  const lastReactionTimeRef = useRef(Date.now());

  useEffect(() => {
    locketDataRef.current = locketData;
  }, [locketData]);

  // Tự tắt Toast sau 5 giây
  useEffect(() => {
    if (!inAppToast) return;
    const timer = setTimeout(() => setInAppToast(null), 5000);
    return () => clearTimeout(timer);
  }, [inAppToast]);

  // Touch Swipe Gesture References
  const touchStartXRef = useRef(null);
  const touchEndXRef = useRef(null);

  const reactionEmojis = [
    { emoji: '❤️', label: 'Yêu thích' },
    { emoji: '🥰', label: 'Ngọt ngào' },
    { emoji: '😂', label: 'Cười xỉu' },
    { emoji: '🔥', label: 'Cháy quá' },
    { emoji: '🥺', label: 'Nhớ nè' },
    { emoji: '💋', label: 'Nụ hôn' },
  ];

  // Danh sách toàn bộ các ảnh Locket (ảnh mới nhất đầu tiên, kế tiếp là lịch sử)
  const allPhotosRaw = [
    ...(locketData.current ? [locketData.current] : []),
    ...(Array.isArray(locketData.history) ? locketData.history : [])
  ].filter((photo, index, self) =>
    photo && photo.image && index === self.findIndex(p => p.id === photo.id)
  );

  // Lọc theo người gửi (Tất cả / Đối phương / Bạn)
  const allPhotos = allPhotosRaw.filter((photo) => {
    if (photoFilter === 'all') return true;
    return photo.senderRole === photoFilter;
  });

  // Đảm bảo chỉ số nằm trong khoảng hợp lệ
  const safeIndex = Math.min(Math.max(0, currentIndex), Math.max(0, allPhotos.length - 1));
  const activePhoto = allPhotos[safeIndex] || null;

  // Lắng nghe & đồng bộ dữ liệu Locket thời gian thực từ Firebase (+ polling dự phòng)
  useEffect(() => {
    const applyRemote = (remote) => {
      if (!remote || (!remote.current && (!Array.isArray(remote.history) || remote.history.length === 0))) {
        return;
      }

      const normalizedRemote = {
        ...remote,
        current: remote.current || remote.history?.[0] || null,
        history: Array.isArray(remote.history) ? remote.history : [],
      };

      // Tránh ghi đè state cục bộ vừa thao tác trong 3.5s trừ khi đối phương vừa gửi ảnh mới
      const remoteTs = normalizedRemote.current?.timestamp || '';
      const localTs = locketDataRef.current?.current?.timestamp || '';
      const isNewRemotePhoto = Boolean(remoteTs && remoteTs !== localTs);
      const isPartnerNewPhoto = isNewRemotePhoto && normalizedRemote.current?.senderRole !== myRole;
      if (Date.now() - lastLocalWriteRef.current < 3500 && !isPartnerNewPhoto) {
        return;
      }

      // a. Nếu có ảnh mới: thông báo Web Push + rung + phát âm thanh + Toast
      if (remoteTs && remoteTs !== lastTimestampRef.current) {
        const isFirstLoad = !lastTimestampRef.current;
        lastTimestampRef.current = remoteTs;

        setCurrentIndex(0);

        if (normalizedRemote.current?.senderRole !== myRole && !isFirstLoad) {
          playNotificationChime();
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate([120, 80, 150]);
          }
          confetti({
            particleCount: 40,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#f43f5e', '#ec4899', '#fb7185', '#ffd166'],
          });

          notifyNewLocketPhoto(
            normalizedRemote.current.senderName || partnerName,
            normalizedRemote.current.caption,
            normalizedRemote.current.image
          );

          setInAppToast({
            title: `📸 ${normalizedRemote.current.senderName || partnerName} vừa gửi ảnh Locket!`,
            body: normalizedRemote.current.caption ? `"${normalizedRemote.current.caption}"` : 'Vừa gửi một khoảnh khắc tức thì đến bạn 💕',
            image: normalizedRemote.current.image,
          });
        }
      }

      // b. Kiểm tra nếu đối phương vừa thả hoặc đổi cảm xúc vào ảnh Locket
      if (normalizedRemote.lastReactionUpdate && normalizedRemote.lastReactionUpdate.timestamp) {
        const { byRole, byName, emoji, caption, timestamp } = normalizedRemote.lastReactionUpdate;
        if (byRole !== myRole && timestamp > lastReactionTimeRef.current) {
          lastReactionTimeRef.current = timestamp;

          playNotificationChime();
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate([120, 80, 150]);
          }
          confetti({
            particleCount: 30,
            spread: 55,
            origin: { y: 0.7 },
            colors: ['#f43f5e', '#ec4899', '#fb7185', '#ffd166'],
          });

          notifyLocketReaction(byName || partnerName, emoji, caption);

          setInAppToast({
            title: `${emoji} ${byName || partnerName} đã thả cảm xúc!`,
            body: caption ? `Biểu cảm "${emoji}" cho ảnh: "${caption}"` : `Đã thả biểu cảm ${emoji} lên ảnh của bạn 💕`,
          });
        }
      }

      setLocketData(normalizedRemote);
      try {
        localStorage.setItem('heily_locket_photo', JSON.stringify(normalizedRemote));
      } catch (e) {}
    };

    const pullLatest = () => {
      syncPullGameState('locket_photo').then(applyRemote);
    };

    // 1. Kéo dữ liệu ban đầu
    pullLatest();

    // 2. Lắng nghe cập nhật realtime (SSE)
    const unsubscribe = subscribeToGame('locket_photo', applyRemote);

    // 3. Polling dự phòng mỗi 4 giây phòng trường hợp SSE trên mobile bị ngắt khi bật camera
    const pollTimer = setInterval(pullLatest, 4000);

    // 4. Đồng bộ ngay khi quay lại tab / focus cửa sổ
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') pullLatest();
    };
    window.addEventListener('focus', pullLatest);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
      clearInterval(pollTimer);
      window.removeEventListener('focus', pullLatest);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [myRole, partnerRole, partnerName]);

  // Bật/Kiểm tra quyền thông báo cho Locket
  const handleToggleNotification = async () => {
    if (notificationStatus === 'granted') {
      playNotificationChime();
      notifyNewLocketPhoto('Locket Đôi Ta', 'Thông báo Locket đang hoạt động rất tốt trên thiết bị của bạn! 🔔');
      return;
    }
    const granted = await requestNotificationPermission();
    const updatedStatus = getNotificationPermission();
    setNotificationStatus(updatedStatus);
    if (granted || updatedStatus === 'granted') {
      playNotificationChime();
      notifyNewLocketPhoto('Locket Đôi Ta', 'Đã bật thông báo thành công! Bạn sẽ nhận thông báo ngay khi có ảnh mới 💕');
    } else if (updatedStatus === 'denied') {
      alert('Trình duyệt đang chặn thông báo. Vui lòng bấm vào biểu tượng ổ khóa cạnh thanh địa chỉ web trên trình duyệt để Cho phép (Allow) thông báo nhé!');
    }
  };

  // XỬ LÝ VUỐT (SWIPE GESTURE) TRÁI / PHẢI
  const handleTouchStart = (e) => {
    touchStartXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e) => {
    touchEndXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartXRef.current || !touchEndXRef.current) return;
    const distance = touchStartXRef.current - touchEndXRef.current;
    const isLeftSwipe = distance > 45;
    const isRightSwipe = distance < -45;

    if (isLeftSwipe && safeIndex < allPhotos.length - 1) {
      // Vuốt sang trái -> Xem ảnh cũ hơn trong lịch sử
      setCurrentIndex((prev) => Math.min(allPhotos.length - 1, prev + 1));
    }
    if (isRightSwipe && safeIndex > 0) {
      // Vuốt sang phải -> Xem ảnh mới hơn
      setCurrentIndex((prev) => Math.max(0, prev - 1));
    }

    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!isCameraOpen) {
      stopCameraStream();
      return;
    }
    let cancelled = false;
    const startCamera = async () => {
      if (!navigator?.mediaDevices?.getUserMedia) {
        setIsCameraOpen(false);
        nativeCamInputRef.current?.click();
        return;
      }
      try {
        stopCameraStream();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1080 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        setIsCameraOpen(false);
        nativeCamInputRef.current?.click();
      }
    };
    startCamera();
    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [isCameraOpen, facingMode, stopCameraStream]);

  // Đăng ảnh trực tiếp lên khung Locket & đồng bộ an toàn (kéo state mới nhất trước khi ghi)
  const publishPhotoImmediately = async (imageBase64, customCaption = '') => {
    if (!imageBase64) return;
    setIsSubmitting(true);
    lastLocalWriteRef.current = Date.now();
    const senderName = myRole === 'boy' ? boyName : girlName;
    const nowIso = new Date().toISOString();

    const newPhoto = {
      id: `locket_${Date.now()}`,
      senderRole: myRole,
      senderName,
      image: imageBase64,
      caption: customCaption.trim(),
      timestamp: nowIso,
      reactions: {},
    };

    const localPrev = locketDataRef.current || {};
    const localHistory = [
      ...(localPrev.current ? [localPrev.current] : []),
      ...(Array.isArray(localPrev.history) ? localPrev.history : []),
    ];

    const optimisticData = {
      ...localPrev,
      current: newPhoto,
      history: localHistory.slice(0, 18),
    };

    setPhotoFilter('all');
    setLocketData(optimisticData);
    setCurrentIndex(0);
    lastTimestampRef.current = nowIso;
    try {
      localStorage.setItem('heily_locket_photo', JSON.stringify(optimisticData));
    } catch {}

    playNotificationChime();
    confetti({
      particleCount: 45,
      spread: 70,
      origin: { y: 0.55 },
      colors: ['#f43f5e', '#fb7185', '#ffd166'],
    });

    // Kéo bản mới nhất từ cloud để ghép lịch sử của đối phương, tránh ghi đè mất ảnh nhau
    let mergedData = optimisticData;
    try {
      const latestRemote = await syncPullGameState('locket_photo');
      if (latestRemote) {
        const combinedHistory = [
          ...(latestRemote.current ? [latestRemote.current] : []),
          ...(Array.isArray(latestRemote.history) ? latestRemote.history : []),
          ...localHistory,
        ].filter(
          (photo, idx, arr) =>
            photo &&
            photo.id &&
            photo.id !== newPhoto.id &&
            photo.image &&
            idx === arr.findIndex((p) => p.id === photo.id)
        );
        mergedData = {
          ...latestRemote,
          current: newPhoto,
          history: combinedHistory.slice(0, 18),
        };
      }
    } catch {}

    setLocketData(mergedData);
    try {
      localStorage.setItem('heily_locket_photo', JSON.stringify(mergedData));
    } catch {}

    const pushed = await syncPushGameState('locket_photo', mergedData);
    if (!pushed) {
      setInAppToast({
        title: '⚠️ Chưa đồng bộ được lên Cloud',
        body: 'Kiểm tra mạng hoặc Firebase rules để đối phương có thể xem ảnh mới.',
      });
    }
    setLiveCaption('');
    setIsSubmitting(false);
  };

  // Chụp từ Camera trực tiếp trong khung -> tự up lên khung luôn!
  const handleSnapAndUpload = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || isSubmitting) return;

    const size = Math.min(video.videoWidth, video.videoHeight, 720);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sx = (video.videoWidth - Math.min(video.videoWidth, video.videoHeight)) / 2;
    const sy = (video.videoHeight - Math.min(video.videoWidth, video.videoHeight)) / 2;
    const sLen = Math.min(video.videoWidth, video.videoHeight);

    if (facingMode === 'user') {
      ctx.translate(size, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, sLen, sLen, 0, 0, size, size);

    const base64 = canvas.toDataURL('image/jpeg', 0.72);
    setIsCameraOpen(false);
    await publishPhotoImmediately(base64, liveCaption);
  };

  // Chọn ảnh / chụp bằng camera hệ thống -> tự up luôn không qua popup xác nhận!
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsSubmitting(true);
      const base64 = await compressImageToBase64(file, 720, 0.72);
      if (base64) {
        setIsCameraOpen(false);
        await publishPhotoImmediately(base64, liveCaption);
      }
    } catch (err) {
      console.error('Lỗi nén ảnh Locket:', err);
      alert('Không thể tải ảnh. Vui lòng thử lại!');
    } finally {
      setIsSubmitting(false);
      if (e.target) e.target.value = '';
    }
  };

  // Cập nhật caption nhanh cho ảnh hiện tại
  const handleSaveInlineCaption = async (e) => {
    e.preventDefault();
    if (!activePhoto) return;
    lastLocalWriteRef.current = Date.now();
    const updatedPhoto = { ...activePhoto, caption: editCaptionText.trim() };
    const newCurrent =
      locketData.current?.id === activePhoto.id ? updatedPhoto : locketData.current;
    const newHistory = (locketData.history || []).map((p) =>
      p.id === activePhoto.id ? updatedPhoto : p
    );
    const updatedData = { ...locketData, current: newCurrent, history: newHistory };
    setLocketData(updatedData);
    setEditingCaptionId(null);
    try {
      localStorage.setItem('heily_locket_photo', JSON.stringify(updatedData));
    } catch {}
    await syncPushGameState('locket_photo', updatedData);
  };

  // THẢ CẢM XÚC (EMOJI REACTION)
  const handleReactEmoji = async (emoji) => {
    if (!activePhoto) return;

    playNotificationChime();
    confetti({
      particleCount: 26,
      spread: 60,
      origin: { y: 0.7 },
      colors: ['#f43f5e', '#ec4899', '#fb7185', '#ffd166'],
    });

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(70);
    }

    const prevReactions = typeof activePhoto.reactions === 'object' && activePhoto.reactions !== null
      ? { ...activePhoto.reactions }
      : {};

    // Gán emoji của vai trò hiện tại
    prevReactions[myRole] = emoji;

    const updatedPhoto = {
      ...activePhoto,
      reactions: prevReactions,
    };

    let newCurrent = locketData.current;
    let newHistory = Array.isArray(locketData.history) ? [...locketData.history] : [];

    if (newCurrent && newCurrent.id === activePhoto.id) {
      newCurrent = updatedPhoto;
    } else {
      newHistory = newHistory.map(p => p.id === activePhoto.id ? updatedPhoto : p);
    }

    const myDisplayName = myRole === 'boy' ? boyName : girlName;
    const nowTimestamp = Date.now();

    const updatedData = {
      current: newCurrent,
      history: newHistory,
      lastReactionUpdate: {
        photoId: activePhoto.id,
        byRole: myRole,
        byName: myDisplayName,
        emoji: emoji,
        caption: activePhoto.caption || '',
        timestamp: nowTimestamp,
      }
    };

    lastLocalWriteRef.current = Date.now();
    setLocketData(updatedData);
    lastReactionTimeRef.current = nowTimestamp;
    try {
      localStorage.setItem('heily_locket_photo', JSON.stringify(updatedData));
    } catch (e) {}

    await syncPushGameState('locket_photo', updatedData);
  };

  // TRẢ LỜI ẢNH LOCKET -> NHẢY VÀO HỘP TIN NHẮN REALTIME
  const handleReplyPhoto = async (e) => {
    e.preventDefault();
    if (!replyInput.trim() || !activePhoto) return;

    setIsReplying(true);
    const myDisplayName = myRole === 'boy' ? boyName : girlName;
    const myAvatar = myRole === 'boy' 
      ? (coupleData.boy.avatar || '/images/avatar-boy.svg') 
      : (coupleData.girl.avatar || '/images/avatar-girl.svg');

    const replyMsg = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      senderRole: myRole,
      senderName: myDisplayName,
      senderAvatar: myAvatar,
      text: `📸 [Trả lời ảnh Locket${activePhoto.caption ? `: "${activePhoto.caption}"` : ''}]\n${replyInput.trim()}`,
      mediaUrl: activePhoto.image || '',
      timestamp: Date.now(),
      reactions: {},
    };

    try {
      // 1. Đẩy vào tin nhắn
      await syncSendMessage(replyMsg);

      // 2. Âm báo & rung
      playNotificationChime();
      confetti({
        particleCount: 30,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#f43f5e', '#ec4899', '#fb7185'],
      });

      // 3. Mở khung chat ngay lập tức
      window.dispatchEvent(new CustomEvent('open_couple_chat'));
      setReplyInput('');
    } catch (err) {
      console.error('Lỗi gửi tin nhắn trả lời Locket:', err);
    } finally {
      setIsReplying(false);
    }
  };

  const isSentByMe = activePhoto?.senderRole === myRole;
  const currentPhotoReactions = activePhoto?.reactions || {};

  return (
    <div className="w-full max-w-md mx-auto flex-1 h-full min-h-0 flex flex-col overflow-hidden px-0.5 sm:px-1">
      {/* In-App Toast Popup khi có ảnh / reaction mới */}
      {inAppToast && (
        <div
          onClick={() => {
            setCurrentIndex(0);
            setIsCameraOpen(false);
            setInAppToast(null);
          }}
          className="fixed top-18 sm:top-20 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border-2 border-rose-300 p-3 flex items-center gap-3 cursor-pointer animate-in fade-in slide-in-from-top duration-300"
        >
          {inAppToast.image ? (
            <img src={inAppToast.image} alt="Locket" className="w-11 h-11 rounded-xl object-cover border border-rose-200" />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-rose-500 to-pink-500 flex items-center justify-center text-white text-lg">
              📸
            </div>
          )}
          <div className="flex-1 min-w-0 text-left">
            <div className="font-bold text-xs sm:text-sm text-slate-800 truncate">{inAppToast.title}</div>
            <div className="text-[11px] text-slate-600 truncate">{inAppToast.body}</div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setInAppToast(null);
            }}
            className="p-1 rounded-full text-slate-400 hover:text-slate-600"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Khung Studio Locket Zin Màn Hình */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-[1.75rem] sm:rounded-[2.2rem] p-2.5 sm:p-4 border-2 border-rose-200/90 shadow-[0_24px_60px_-15px_rgba(244,63,94,0.28)] bg-gradient-to-b from-white via-rose-50/45 to-pink-50/60 relative">
        {/* Top Bar Gọn */}
        <div className="shrink-0 flex items-center justify-between gap-2 mb-1.5 sm:mb-2">
          {onBackToHome ? (
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-rose-50 border border-rose-200 text-xs font-bold text-slate-700 shadow-2xs transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Trang Chủ</span>
            </button>
          ) : (
            <div />
          )}

          <h3 className="font-serif font-bold text-sm sm:text-base text-slate-800">
            Locket 📸
          </h3>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleNotification}
              title={notificationStatus === 'granted' ? 'Thông báo đang bật' : 'Bật chuông thông báo'}
              className={`p-2 rounded-full border transition cursor-pointer ${
                notificationStatus === 'granted'
                  ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                  : 'bg-amber-50 text-amber-600 border-amber-300 animate-pulse'
              }`}
            >
              {notificationStatus === 'granted' ? <Bell className="w-3.5 h-3.5" /> : <BellRing className="w-3.5 h-3.5" />}
            </button>

            {allPhotosRaw.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistoryModal(true)}
                className="p-2 rounded-full bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                title="Lịch sử ảnh"
              >
                <History className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Bộ lọc nhanh ảnh theo người gửi */}
        <div className="shrink-0 flex items-center justify-center gap-1.5 mb-1.5 sm:mb-2">
          {[
            { id: 'all', label: `Tất cả (${allPhotosRaw.length})` },
            { id: partnerRole, label: `Của ${partnerName} (${allPhotosRaw.filter(p => p.senderRole === partnerRole).length})` },
            { id: myRole, label: `Của bạn (${allPhotosRaw.filter(p => p.senderRole === myRole).length})` },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setPhotoFilter(opt.id);
                setCurrentIndex(0);
              }}
              className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                photoFilter === opt.id
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/70'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* KHUNG LOCKET CHÍNH CO GIÃN THEO MÀN HÌNH */}
        <div className="flex-1 min-h-[160px] p-1 sm:p-1.5 rounded-[1.6rem] sm:rounded-[2rem] bg-white border border-rose-100 shadow-lg flex overflow-hidden">
          <div
            onTouchStart={!isCameraOpen ? handleTouchStart : undefined}
            onTouchMove={!isCameraOpen ? handleTouchMove : undefined}
            onTouchEnd={!isCameraOpen ? handleTouchEnd : undefined}
            className="relative w-full h-full rounded-[1.35rem] sm:rounded-[1.65rem] overflow-hidden bg-slate-950 group select-none"
          >
            {/* CHẾ ĐỘ CAMERA TRỰC TIẾP NGAY TRONG KHUNG */}
            {isCameraOpen ? (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`w-full h-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
                />

                {/* Nút Đổi Camera & Đóng */}
                <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                    className="p-2 rounded-full bg-black/55 backdrop-blur-md text-white border border-white/25 hover:bg-black/75 transition cursor-pointer"
                    title="Đổi camera trước / sau"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCameraOpen(false)}
                    className="p-2 rounded-full bg-black/55 backdrop-blur-md text-white border border-white/25 hover:bg-red-600 transition cursor-pointer"
                    title="Đóng camera"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Thanh nhập caption nhanh trước khi bấm chụp */}
                <div className="absolute bottom-3 inset-x-3 z-20">
                  <input
                    type="text"
                    value={liveCaption}
                    onChange={(e) => setLiveCaption(e.target.value)}
                    maxLength={60}
                    placeholder="Viết chú thích (không bắt buộc)..."
                    className="w-full px-3.5 py-2 rounded-full bg-black/55 backdrop-blur-md border border-white/25 text-white text-xs placeholder-white/70 focus:outline-none focus:border-rose-300"
                  />
                </div>
              </>
            ) : activePhoto ? (
              <>
                <img
                  src={activePhoto.image}
                  alt={activePhoto.caption || 'Locket'}
                  onClick={() => setShowZoomModal(true)}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-101 cursor-pointer"
                />

                {/* Tag Người Gửi & Thời Gian */}
                <div className="absolute top-3 inset-x-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white text-[11px] font-bold border border-white/20">
                    <span>{activePhoto.senderRole === 'boy' ? '👑' : '🎀'}</span>
                    <span>{activePhoto.senderName}</span>
                  </span>

                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white/90 text-[10px] font-medium border border-white/20">
                    <Clock className="w-3 h-3 text-amber-300" />
                    <span>{timeAgo(activePhoto.timestamp)}</span>
                  </span>
                </div>

                {/* Điều hướng ảnh */}
                {safeIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/75 backdrop-blur-md text-white flex items-center justify-center transition cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}

                {safeIndex < allPhotos.length - 1 && (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((prev) => Math.min(allPhotos.length - 1, prev + 1))}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/75 backdrop-blur-md text-white flex items-center justify-center transition cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                )}

                {/* Caption + Reaction Badges Overlay */}
                <div className="absolute bottom-0 inset-x-0 p-3 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex items-end justify-between gap-2">
                  <div className="min-w-0 flex-1 text-left">
                    {editingCaptionId === activePhoto.id ? (
                      <form onSubmit={handleSaveInlineCaption} className="flex items-center gap-1">
                        <input
                          type="text"
                          value={editCaptionText}
                          onChange={(e) => setEditCaptionText(e.target.value)}
                          maxLength={60}
                          autoFocus
                          placeholder="Nhập chú thích..."
                          className="w-full px-2.5 py-1 rounded-full bg-white text-slate-800 text-xs focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="p-1.5 rounded-full bg-rose-500 text-white cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {activePhoto.caption ? (
                          <span className="inline-block max-w-full px-3 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-white font-serif text-xs sm:text-sm truncate">
                            {activePhoto.caption}
                          </span>
                        ) : null}
                        {isSentByMe && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCaptionId(activePhoto.id);
                              setEditCaptionText(activePhoto.caption || '');
                            }}
                            className="p-1.5 rounded-full bg-black/45 hover:bg-black/70 text-white/85 border border-white/20 cursor-pointer shrink-0"
                            title="Sửa chú thích"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {currentPhotoReactions.boy && (
                      <span className="px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/25 text-white text-[11px] flex items-center gap-0.5">
                        <span>👑</span>
                        <span>{currentPhotoReactions.boy}</span>
                      </span>
                    )}
                    {currentPhotoReactions.girl && (
                      <span className="px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/25 text-white text-[11px] flex items-center gap-0.5">
                        <span>🎀</span>
                        <span>{currentPhotoReactions.girl}</span>
                      </span>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div
                onClick={() => setIsCameraOpen(true)}
                className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white/80 cursor-pointer hover:bg-slate-900 transition"
              >
                <div className="w-16 h-16 rounded-full bg-white/10 border border-white/20 flex items-center justify-center mb-3 text-rose-400">
                  <Camera className="w-8 h-8" />
                </div>
                <span className="px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-bold shadow-lg">
                  + Chạm Mở Camera
                </span>
              </div>
            )}

            {/* Shimmer loading khi tự up */}
            {isSubmitting && (
              <div className="absolute inset-0 z-30 bg-black/55 backdrop-blur-xs flex items-center justify-center">
                <span className="px-4 py-2 rounded-full bg-white text-rose-600 font-bold text-xs shadow-xl animate-pulse">
                  🚀 Đang đăng lên Locket...
                </span>
              </div>
            )}
          </div>
        </div>

        {/* THANH CHỤP & TỰ UP KIỂU LOCKET */}
        <div className="shrink-0 mt-2 flex items-center justify-center gap-4">
          {/* Chọn ảnh có sẵn -> Tự up luôn */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={nativeCamInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSubmitting}
            className="w-11 h-11 rounded-full bg-white border border-rose-200 text-slate-600 hover:text-rose-600 hover:bg-rose-50 shadow-sm flex items-center justify-center transition active:scale-95 cursor-pointer"
            title="Chọn ảnh từ thư viện (tự up ngay)"
          >
            <ImageIcon className="w-5 h-5" />
          </button>

          {/* Nút tròn trung tâm: Mở Camera / Bấm Chụp Tự Up */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              if (isCameraOpen) handleSnapAndUpload();
              else setIsCameraOpen(true);
            }}
            className={`w-13 h-13 sm:w-15 sm:h-15 rounded-full p-1 border-4 shadow-xl transition active:scale-90 cursor-pointer flex items-center justify-center ${
              isCameraOpen
                ? 'border-rose-500 bg-white'
                : 'border-amber-400 bg-gradient-to-tr from-rose-500 to-pink-500'
            }`}
            title={isCameraOpen ? 'Chụp & Tự Up ngay' : 'Mở Camera chụp ảnh'}
          >
            {isCameraOpen ? (
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-tr from-rose-500 to-pink-500 shadow-inner" />
            ) : (
              <Camera className="w-6 h-6 text-white" />
            )}
          </button>

          {activePhoto && !isCameraOpen ? (
            <button
              type="button"
              onClick={() => setShowZoomModal(true)}
              className="w-11 h-11 rounded-full bg-white border border-rose-200 text-slate-600 hover:text-rose-600 hover:bg-rose-50 shadow-sm flex items-center justify-center transition active:scale-95 cursor-pointer"
              title="Phóng to ảnh"
            >
              <Maximize2 className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsCameraOpen(false)}
              disabled={!isCameraOpen}
              className="w-11 h-11 rounded-full bg-white border border-rose-200 text-slate-600 disabled:opacity-35 shadow-sm flex items-center justify-center transition cursor-pointer"
              title="Quay lại xem ảnh"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Dải Thumbnail chuyển nhanh ảnh gần đây */}
        {!isCameraOpen && allPhotos.length > 1 && (
          <div className="shrink-0 mt-1.5 flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {allPhotos.slice(0, 7).map((p, i) => (
              <button
                key={p.id || i}
                type="button"
                onClick={() => setCurrentIndex(i)}
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl overflow-hidden shrink-0 border-2 transition cursor-pointer ${
                  i === safeIndex
                    ? 'border-rose-500 scale-105 shadow-md'
                    : 'border-white opacity-60 hover:opacity-100'
                }`}
              >
                <img src={p.image} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}

        {/* Thanh Thả Cảm Xúc & Nhắn Tin Gọn */}
        {!isCameraOpen && activePhoto && (
          <div className="shrink-0 mt-1.5 space-y-1.5 pr-11 sm:pr-0">
            <div className="py-1.5 px-2.5 rounded-full bg-white/95 border border-rose-100 shadow-2xs flex items-center justify-around">
              {reactionEmojis.map(({ emoji, label }) => {
                const isSelectedByMe = currentPhotoReactions[myRole] === emoji;
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleReactEmoji(emoji)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-lg transition-transform active:scale-125 hover:scale-115 cursor-pointer ${
                      isSelectedByMe ? 'bg-rose-100 ring-2 ring-rose-400 scale-110' : 'hover:bg-rose-50'
                    }`}
                    title={label}
                  >
                    <span>{emoji}</span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleReplyPhoto} className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={replyInput}
                  onChange={(e) => setReplyInput(e.target.value)}
                  placeholder={`Nhắn ${activePhoto.senderRole === myRole ? partnerName : activePhoto.senderName}...`}
                  className="w-full py-2 pl-3.5 pr-8 rounded-full bg-white border border-rose-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-400"
                />
                <MessageCircle className="w-3.5 h-3.5 text-rose-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <button
                type="submit"
                disabled={!replyInput.trim() || isReplying}
                className="px-3.5 py-2 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-bold shadow-md disabled:opacity-40 flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* MODAL PHÓNG TO ẢNH LOCKET HIỆN TẠI */}
      {showZoomModal && activePhoto && (
        <div 
          onClick={() => setShowZoomModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/90 backdrop-blur-md animate-in fade-in cursor-zoom-out"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full rounded-3xl overflow-hidden bg-slate-900 shadow-2xl border border-white/20 text-white"
          >
            <div className="relative aspect-square">
              <img
                src={activePhoto.image}
                alt={activePhoto.caption || 'Enlarged photo'}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setShowZoomModal(false)}
                className="absolute top-3 right-3 p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-1 bg-slate-900 text-left">
              <div className="flex items-center justify-between text-xs text-white/70">
                <span>{activePhoto.senderName} ({activePhoto.senderRole === 'boy' ? '👑 Chàng trai' : '🎀 Cô gái'})</span>
                <span>{timeAgo(activePhoto.timestamp)}</span>
              </div>
              {activePhoto.caption && (
                <p className="font-serif text-sm sm:text-base text-white pt-1">
                  "{activePhoto.caption}"
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL NHẬT KÝ LỊCH SỬ ẢNH LOCKET */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-lg rounded-3xl p-5 sm:p-6 shadow-2xl border border-rose-200 text-left space-y-4 max-h-[85vh] flex flex-col">
            
            <div className="flex items-center justify-between border-b border-rose-100 pb-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-rose-500" />
                <h4 className="font-serif font-bold text-sm sm:text-base text-slate-800">
                  Nhật Ký Khoảnh Khắc Locket 🎞️
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Danh sách ảnh lưới */}
            <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {allPhotos.map((item, idx) => (
                <div
                  key={item.id || idx}
                  onClick={() => {
                    setCurrentIndex(idx);
                    setShowHistoryModal(false);
                  }}
                  className={`group relative rounded-2xl overflow-hidden aspect-square bg-slate-100 border cursor-pointer transition-all ${
                    idx === safeIndex ? 'ring-2 ring-rose-500 border-rose-300' : 'border-rose-100'
                  }`}
                >
                  <img
                    src={item.image}
                    alt={item.caption || 'History item'}
                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition p-2 flex flex-col justify-end text-white text-[10px]">
                    <span className="font-semibold">{item.senderName}</span>
                    {item.caption && <span className="truncate italic">"{item.caption}"</span>}
                    <span className="text-white/70 text-[9px]">{timeAgo(item.timestamp)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="px-5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
              >
                Đóng
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
