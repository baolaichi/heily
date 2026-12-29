import React, { useState, useEffect, useRef } from 'react';
import { 
  MessageCircle, Send, Heart, X, Image, Trash2, 
  Sparkles, CheckCheck, EyeOff, GripHorizontal, Bot, KeyRound, Copy, Brain, FileText, Printer
} from 'lucide-react';
import { useCouple } from '../context/CoupleContext';
import { 
  syncSendMessage, syncPullMessages, syncDeleteMessage, 
  syncReactToMessage, subscribeToMessages, compressImageToBase64,
  syncPullGameState, syncPushGameState, subscribeToGame
} from '../utils/cloudSync';
import {
  AI_CHAT_GAME_ID,
  AI_PROFILE_GAME_ID,
  askDeepSeekAssistant,
  generateExamFromAi,
  getAiProfile,
  getStoredDeepSeekKey,
  isExamGenerationIntent,
  pullAiProfile,
  pullSyncedDeepSeekKey,
  recordWebHabit,
  saveAiProfile,
  saveStoredDeepSeekKey,
} from '../utils/deepseekAi';
import {
  exportExamToDocx,
  exportExamToPdf,
  formatExamForChatDisplay,
  parseExamPayload,
} from '../utils/examExporter';
import { notifyNewMessage } from '../utils/notificationService';
import { useFloatingWidget } from '../hooks/useFloatingWidget';

const LAST_READ_KEY = 'bimatdoita_chat_last_read';
const AI_CHAT_LOCAL_KEY = 'bimatdoita_ai_chat_v1';

const AI_QUICK_PROMPTS = [
  { label: '🛍️ Mua sắm', text: 'Dựa vào hồ sơ & sở thích 2 đứa mình, gợi ý 3 món đồ hoặc quà tặng hợp gu để mua sắp tới nhé!' },
  { label: '📍 Địa điểm', text: 'Gợi ý 3 địa điểm đi chơi, ăn uống hoặc cà phê đẹp ngay tại khu vực của hai đứa mình tuần này!' },
  { label: '👗 Phối đồ', text: 'Gợi ý 2 set phối đồ đôi hợp phong cách của hai đứa mình để đi chơi cuối tuần này!' },
  { label: '📅 Lịch & Kỷ niệm', text: 'Kiểm tra ngày kỷ niệm, lịch trình và các sự kiện sắp tới của hai đứa mình để nhắc nhở nhé!' },
  { label: '👩‍🏫 Soạn đề', text: 'Tạo giúp em 3 câu đố vui Toán & Tiếng Việt tiểu học thú vị cho học sinh!' },
  { label: '🌾 Mẹo Farm', text: 'Xem tình hình Nông Trại hiện tại, mình nên trồng gì và giữ hay bán để tránh lỗ?' },
];

function formatInlineAiText(line) {
  const parts = String(line || '').split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

function AiFormattedText({ text }) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  return (
    <div className="leading-relaxed break-words">
      {lines.map((line, i) => (
        <span key={i}>
          {line ? formatInlineAiText(line) : '\u00A0'}
          {i < lines.length - 1 ? <br /> : null}
        </span>
      ))}
    </div>
  );
}

function trimAiHistory(list) {
  const trimmed = (Array.isArray(list) ? list : []).slice(-24);
  let keptImages = 0;
  const out = [];
  for (let i = trimmed.length - 1; i >= 0; i--) {
    const m = trimmed[i];
    if (m?.mediaUrl) {
      if (keptImages >= 4) {
        out.unshift({
          ...m,
          mediaUrl: '',
          text: m.text || '📷 [đã gửi ảnh]',
        });
      } else {
        keptImages += 1;
        out.unshift(m);
      }
    } else {
      out.unshift(m);
    }
  }
  return out;
}

export default function CoupleChat() {
  const { coupleData, myRole } = useCouple();
  const [isOpen, setIsOpen] = useState(false);
  const [chatTab, setChatTab] = useState('couple'); // 'couple' | 'ai'
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [floatingHearts, setFloatingHearts] = useState([]);

  // AI Assistant state (Synced between couple devices via Firebase)
  const [aiMessages, setAiMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(AI_CHAT_LOCAL_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [aiInput, setAiInput] = useState('');
  const [aiSelectedImage, setAiSelectedImage] = useState(null);
  const [aiImagePreview, setAiImagePreview] = useState('');
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [aiError, setAiError] = useState('');
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [showProfileBox, setShowProfileBox] = useState(false);
  const [aiProfile, setAiProfile] = useState(() => getAiProfile());
  const [apiKeyDraft, setApiKeyDraft] = useState(() => getStoredDeepSeekKey());
  const [copiedAiId, setCopiedAiId] = useState('');
  const [savedNoteId, setSavedNoteId] = useState('');
  const [examMode, setExamMode] = useState(false);
  const [includeExamAnswers, setIncludeExamAnswers] = useState(true);
  const [streamingAiText, setStreamingAiText] = useState('');
  const [streamingIsExam, setStreamingIsExam] = useState(false);

  const messagesEndRef = useRef(null);
  const aiEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const aiFileInputRef = useRef(null);
  const aiInputRef = useRef(null);
  const chatBoxRef = useRef(null);

  const {
    containerRef: chatDragRef,
    pos: chatPos,
    isHidden: isChatHidden,
    isDragging: isChatDragging,
    setHidden: setChatHidden,
    onPointerDownDrag: onChatPointerDown,
    shouldSuppressClick: shouldSuppressChatClick,
  } = useFloatingWidget(
    'chat',
    () => ({
      x: typeof window !== 'undefined' ? (window.innerWidth < 640 ? window.innerWidth - 72 : 24) : 24,
      y: typeof window !== 'undefined' ? window.innerHeight - (window.innerWidth < 640 ? 156 : 74) : 520,
    }),
    { width: 72, height: 56 }
  );

  // Role: Đồng bộ trực tiếp với vai trò toàn cục từ Header
  const userRole = myRole || 'boy';

  // Đóng khung chat khi nhấn phím Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Đóng khung chat khi bấm chuột ra ngoài
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!isOpen) return;
      if (
        chatBoxRef.current && 
        !chatBoxRef.current.contains(e.target) && 
        !e.target.closest('#chat-trigger-btn')
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Lắng nghe sự kiện mở chat từ bên ngoài (khi trả lời ảnh Locket...)
  useEffect(() => {
    const handleExternalOpen = () => {
      setIsOpen(true);
      setTimeout(() => {
        if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
      }, 300);
    };
    window.addEventListener('open_couple_chat', handleExternalOpen);
    return () => window.removeEventListener('open_couple_chat', handleExternalOpen);
  }, []);

  const boyName = coupleData?.boy?.nickname || coupleData?.boy?.name || 'Anh';
  const girlName = coupleData?.girl?.nickname || coupleData?.girl?.name || 'Em';
  const boyAvatar = coupleData?.boy?.avatar || '/images/avatar-boy.svg';
  const girlAvatar = coupleData?.girl?.avatar || '/images/avatar-girl.svg';

  const currentName = userRole === 'boy' ? boyName : girlName;
  const currentAvatar = userRole === 'boy' ? boyAvatar : girlAvatar;

  const lastKnownMsgTimeRef = useRef(Date.now());

  // Lắng nghe và kéo tin nhắn từ Firebase Realtime Database
  useEffect(() => {
    // 1. Kéo tin nhắn khi vừa mở web
    syncPullMessages().then((list) => {
      setMessages(list);
      updateUnread(list);
      if (Array.isArray(list) && list.length > 0) {
        lastKnownMsgTimeRef.current = list[list.length - 1].timestamp || Date.now();
      }
    });

    // 2. Lắng nghe cập nhật thời gian thực bằng SSE
    const unsubscribe = subscribeToMessages((updatedList) => {
      if (Array.isArray(updatedList) && updatedList.length > 0) {
        const latest = updatedList[updatedList.length - 1];
        if (latest && (latest.timestamp || 0) > lastKnownMsgTimeRef.current) {
          lastKnownMsgTimeRef.current = latest.timestamp;
          // Nếu tin nhắn từ đối phương và không phải do mình đang mở chat
          if (latest.senderRole !== userRole) {
            const partnerSenderName = latest.senderName || (userRole === 'boy' ? girlName : boyName);
            notifyNewMessage(partnerSenderName, latest.text || 'Đã gửi một hình ảnh 📸');
          }
        }
      }
      setMessages(updatedList);
      updateUnread(updatedList);
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [isOpen, userRole, boyName, girlName]);

  const updateUnread = (list) => {
    if (isOpen) {
      localStorage.setItem(LAST_READ_KEY, String(Date.now()));
      setUnreadCount(0);
    } else {
      const lastRead = Number(localStorage.getItem(LAST_READ_KEY) || 0);
      const unread = list.filter((m) => (m.timestamp || 0) > lastRead);
      setUnreadCount(unread.length);
    }
  };

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('bimatdoita_chat_unread', { detail: unreadCount }));
  }, [unreadCount]);

  useEffect(() => {
    if (isOpen) {
      localStorage.setItem(LAST_READ_KEY, String(Date.now()));
      setUnreadCount(0);
      if (chatTab === 'ai') {
        setTimeout(() => aiEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
      } else {
        scrollToBottom();
      }
    }
  }, [isOpen, messages.length, aiMessages.length, chatTab]);

  // Đồng bộ lịch sử Trợ Lý AI, Hồ Sơ Cá Nhân & API key giữa 2 máy qua Firebase
  useEffect(() => {
    pullSyncedDeepSeekKey().then((k) => {
      if (k) setApiKeyDraft(k);
    });
    pullAiProfile().then((p) => {
      if (p) setAiProfile(p);
    });
    syncPullGameState(AI_CHAT_GAME_ID).then((res) => {
      if (res && Array.isArray(res.messages) && res.messages.length > 0) {
        setAiMessages(res.messages);
        try {
          localStorage.setItem(AI_CHAT_LOCAL_KEY, JSON.stringify(res.messages));
        } catch {}
      }
    });
    const unsubAi = subscribeToGame(AI_CHAT_GAME_ID, (remote) => {
      if (remote && Array.isArray(remote.messages)) {
        setAiMessages(remote.messages);
        try {
          localStorage.setItem(AI_CHAT_LOCAL_KEY, JSON.stringify(remote.messages));
        } catch {}
      }
    });
    const unsubProfile = subscribeToGame(AI_PROFILE_GAME_ID, (remote) => {
      if (remote && typeof remote === 'object') {
        const merged = saveAiProfile(remote, false);
        setAiProfile(merged);
      }
    });
    return () => {
      if (typeof unsubAi === 'function') unsubAi();
      if (typeof unsubProfile === 'function') unsubProfile();
    };
  }, []);

  const persistAiThread = async (nextList) => {
    const trimmed = trimAiHistory(nextList);
    setAiMessages(trimmed);
    try {
      localStorage.setItem(AI_CHAT_LOCAL_KEY, JSON.stringify(trimmed));
    } catch {
      try {
        const lighter = trimAiHistory(
          trimmed.map((m, i) =>
            i < trimmed.length - 2 ? { ...m, mediaUrl: m.mediaUrl ? '' : m.mediaUrl } : m
          )
        );
        localStorage.setItem(AI_CHAT_LOCAL_KEY, JSON.stringify(lighter));
      } catch {}
    }
    await syncPushGameState(AI_CHAT_GAME_ID, { messages: trimmed });
  };

  const resizeAiInput = (el) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };

  const handleAiFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (aiImagePreview) URL.revokeObjectURL(aiImagePreview);
    setAiSelectedImage(file);
    setAiImagePreview(URL.createObjectURL(file));
  };

  const clearAiImage = () => {
    if (aiImagePreview) URL.revokeObjectURL(aiImagePreview);
    setAiSelectedImage(null);
    setAiImagePreview('');
    if (aiFileInputRef.current) aiFileInputRef.current.value = '';
  };

  const handleAskAi = async (customText, forceExam = false) => {
    const fromQuickPrompt = typeof customText === 'string';
    const text = (fromQuickPrompt ? customText : aiInput).trim();
    const imageFile = aiSelectedImage;
    if ((!text && !imageFile) || isAiThinking) return;

    setIsAiThinking(true);
    setAiError('');
    if (!fromQuickPrompt) {
      setAiInput('');
      if (aiInputRef.current) {
        aiInputRef.current.style.height = 'auto';
      }
    }

    let mediaUrl = '';
    if (imageFile) {
      mediaUrl = await compressImageToBase64(imageFile, 1280, 0.85);
      clearAiImage();
    }

    const hasExamInHistory = aiMessages.slice(-4).some((m) => Boolean(m?.examData || m?.mediaUrl));
    const wantsExam = forceExam || examMode || isExamGenerationIntent(text, Boolean(mediaUrl), hasExamInHistory);
    setStreamingAiText('');
    setStreamingIsExam(wantsExam);
    const userEntry = {
      id: `ai_u_${Date.now()}`,
      role: 'user',
      senderRole: userRole,
      senderName: currentName,
      text:
        text ||
        (wantsExam && mediaUrl
          ? 'Đọc đề trong ảnh này, giữ nguyên dạng bài và thay số liệu mới để tạo đề chuẩn!'
          : mediaUrl
            ? 'Xem giúp mình bức ảnh này nhé!'
            : ''),
      mediaUrl: mediaUrl || '',
      timestamp: Date.now(),
    };
    const nextWithUser = [...aiMessages, userEntry];
    const updatedProfile = recordWebHabit({ type: 'prompt', text: userEntry.text });
    setAiProfile(updatedProfile);
    persistAiThread(nextWithUser);

    try {
      let botText = '';
      let examData = null;
      if (wantsExam) {
        const rawExamReply = await generateExamFromAi({
          promptText: userEntry.text,
          imageDataUrl: mediaUrl,
          history: nextWithUser,
          onChunk: (partial) => setStreamingAiText(partial),
        });
        examData = parseExamPayload(rawExamReply);
        botText = examData ? formatExamForChatDisplay(examData) : rawExamReply;
      } else {
        botText = await askDeepSeekAssistant({
          history: nextWithUser,
          coupleData,
          userRole,
          profile: updatedProfile,
          onChunk: (partial) => setStreamingAiText(partial),
        });
      }
      const botEntry = {
        id: `ai_b_${Date.now()}`,
        role: 'assistant',
        senderName: 'Trợ Lý AI',
        text: botText,
        examData: examData || undefined,
        timestamp: Date.now(),
      };
      persistAiThread([...nextWithUser, botEntry]);
    } catch (err) {
      if (err?.code === 'NO_API_KEY' || err?.message === 'NO_API_KEY') {
        setAiError('Chưa có DeepSeek API Key. Bấm 🔑 ở trên để nhập key dùng chung cho cả 2 máy!');
        setShowKeyBox(true);
      } else {
        setAiError(err?.message || 'Không thể kết nối AI lúc này.');
      }
    } finally {
      setIsAiThinking(false);
      setStreamingAiText('');
      setStreamingIsExam(false);
    }
  };

  const handleSaveAiKey = async (e) => {
    e.preventDefault();
    const cleaned = await saveStoredDeepSeekKey(apiKeyDraft, true);
    setApiKeyDraft(cleaned);
    setAiError('');
    setShowKeyBox(false);
  };

  const handleSaveProfileField = async (e) => {
    e.preventDefault();
    const saved = await saveAiProfile(aiProfile, true);
    setAiProfile(saved);
    setShowProfileBox(false);
  };

  const handleRememberAiReply = async (msgId, rawText) => {
    const snippet = String(rawText || '').replace(/\s+/g, ' ').trim().slice(0, 140);
    if (!snippet) return;
    const prevNotes = Array.isArray(aiProfile.learnedNotes) ? aiProfile.learnedNotes : [];
    const nextNotes = [snippet, ...prevNotes.filter((n) => n !== snippet)].slice(0, 12);
    const saved = await saveAiProfile({ ...aiProfile, learnedNotes: nextNotes }, true);
    setAiProfile(saved);
    setSavedNoteId(msgId);
    setTimeout(() => setSavedNoteId(''), 1500);
  };

  const handleRemoveLearnedNote = async (idx) => {
    const prevNotes = Array.isArray(aiProfile.learnedNotes) ? aiProfile.learnedNotes : [];
    const nextNotes = prevNotes.filter((_, i) => i !== idx);
    const saved = await saveAiProfile({ ...aiProfile, learnedNotes: nextNotes }, true);
    setAiProfile(saved);
  };

  const handleForwardAiToCouple = async (text) => {
    await syncSendMessage({
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      senderRole: userRole,
      senderName: currentName,
      senderAvatar: currentAvatar,
      text,
      mediaUrl: '',
      timestamp: Date.now(),
      reactions: {},
    });
    setChatTab('couple');
    scrollToBottom();
  };

  const handleClearAiThread = async () => {
    if (window.confirm('Xóa lịch sử trò chuyện với Trợ Lý AI?')) {
      setAiError('');
      await persistAiThread([]);
    }
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedImage(file);
    const preview = URL.createObjectURL(file);
    setImagePreview(preview);
  };

  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    if (!inputText.trim() && !selectedImage) return;

    setIsSending(true);
    try {
      let mediaUrl = '';
      if (selectedImage) {
        mediaUrl = await compressImageToBase64(selectedImage, 800, 0.7);
      }

      const newMsg = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        senderRole: userRole,
        senderName: currentName,
        senderAvatar: currentAvatar,
        text: inputText.trim(),
        mediaUrl: mediaUrl || '',
        timestamp: Date.now(),
        reactions: {},
      };

      // Đẩy lên Firebase Realtime Database
      await syncSendMessage(newMsg);

      setInputText('');
      setSelectedImage(null);
      setImagePreview('');
      scrollToBottom();
    } catch (err) {
      console.error('Lỗi khi gửi tin nhắn:', err);
    } finally {
      setIsSending(false);
    }
  };

  const handleSendHeartBomb = async () => {
    // Spawn tim trên màn hình hiện tại
    triggerScreenHearts();

    const heartMsg = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      senderRole: userRole,
      senderName: currentName,
      senderAvatar: currentAvatar,
      text: '💖 Vừa gửi một bão tim yêu thương đến người ấy! 💖',
      isHeartBomb: true,
      timestamp: Date.now(),
      reactions: { [userRole]: '🥰' },
    };

    await syncSendMessage(heartMsg);
    scrollToBottom();
  };

  const triggerScreenHearts = () => {
    const newHearts = Array.from({ length: 14 }).map((_, i) => ({
      id: Date.now() + i,
      left: Math.random() * 80 + 10,
      size: Math.random() * 20 + 20,
      duration: Math.random() * 1.5 + 1.8,
    }));
    setFloatingHearts(newHearts);
    setTimeout(() => setFloatingHearts([]), 3500);
  };

  const handleDeleteMessage = async (msgId) => {
    if (window.confirm('Bạn có muốn thu hồi tin nhắn này?')) {
      await syncDeleteMessage(msgId);
    }
  };

  const handleReact = async (msgId, emoji) => {
    await syncReactToMessage(msgId, userRole, emoji);
  };

  const formatMessageTime = (ts) => {
    if (!ts) return '';
    const date = new Date(ts);
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <>
      {/* Hiệu ứng bão tim bay khi ấn Bắn Tim */}
      {floatingHearts.map((h) => (
        <div
          key={h.id}
          className="fixed pointer-events-none z-[9999] animate-float-heart"
          style={{
            left: `${h.left}%`,
            bottom: '50px',
            fontSize: `${h.size}px`,
            animationDuration: `${h.duration}s`,
          }}
        >
          💖
        </div>
      ))}

      {/* NÚT BÓNG CHAT NỔI (Kéo thả di chuyển tự do + Nút ẩn gọn) */}
      {!isChatHidden && (
        <div
          ref={chatDragRef}
          onPointerDown={onChatPointerDown}
          style={{ left: `${chatPos.x}px`, top: `${chatPos.y}px` }}
          className={`fixed z-40 touch-none select-none ${
            isChatDragging ? 'scale-105 cursor-grabbing opacity-90' : 'cursor-grab transition-shadow'
          }`}
        >
          <button
            type="button"
            data-no-drag="true"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              setChatHidden(true);
            }}
            title="Ẩn nút Chat (bật lại trên thanh menu)"
            className="absolute -top-1.5 -left-1.5 z-10 w-5 h-5 rounded-full bg-slate-800/85 hover:bg-rose-600 text-white border border-white/80 flex items-center justify-center shadow cursor-pointer"
          >
            <EyeOff className="w-2.5 h-2.5" />
          </button>

          <button
            id="chat-trigger-btn"
            type="button"
            onClick={() => {
              if (shouldSuppressChatClick()) return;
              setIsOpen(!isOpen);
            }}
            className="group flex items-center gap-2 px-3.5 py-2.5 bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600 text-white rounded-full shadow-lg shadow-rose-400/40 hover:shadow-xl hover:shadow-rose-400/60 active:scale-95 transition-all duration-200 border border-white/40 backdrop-blur-md"
            aria-label="Mở khung chat đôi ta (kéo để di chuyển)"
          >
            <GripHorizontal className="w-3.5 h-3.5 text-white/75 hidden sm:block shrink-0" />
            <div className="relative">
              <MessageCircle className="w-5 h-5 text-white animate-pulse" />
              {unreadCount > 0 && (
                <span className="absolute -top-2 -right-2.5 min-w-[20px] h-5 px-1 bg-amber-400 text-rose-950 font-bold text-xs rounded-full flex items-center justify-center shadow-md animate-bounce">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </div>
            <span className="hidden sm:inline font-medium text-sm tracking-wide text-rose-50">
              Chat Đôi Ta 💕
            </span>
          </button>
        </div>
      )}

      {/* KHUNG CHAT (Bottom Sheet on Mobile / Compact Popup on Desktop) */}
      {isOpen && (
        <>
          {/* Backdrop tối nhẹ trên mobile - chạm ra ngoài là đóng ngay */}
          <div
            className="fixed inset-0 z-[104] bg-slate-950/40 backdrop-blur-xs sm:hidden"
            onClick={() => setIsOpen(false)}
          />

          {/* Cửa sổ chat nhỏ gọn vừa vặn mọi màn hình laptop/desktop */}
          <div
            ref={chatBoxRef}
            className="fixed z-[105] bottom-0 sm:bottom-20 left-0 sm:left-6 w-full sm:w-[360px] h-[82vh] sm:h-[480px] max-h-[calc(100vh-95px)] bg-gradient-to-b from-rose-50/98 via-white/98 to-pink-50/98 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-rose-200/90 flex flex-col overflow-hidden pb-safe animate-in fade-in slide-in-from-bottom-3 duration-200"
          >
            {/* Header */}
            <div className="px-3 pt-2.5 pb-2 bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600 text-white shadow-md select-none shrink-0 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex -space-x-1.5">
                    <img
                      src={boyAvatar}
                      alt={boyName}
                      className="w-7 h-7 rounded-full border-2 border-white object-cover bg-white shadow-sm"
                    />
                    <img
                      src={girlAvatar}
                      alt={girlName}
                      className="w-7 h-7 rounded-full border-2 border-white object-cover bg-white shadow-sm"
                    />
                  </div>
                  <div>
                    <h3 className="font-semibold text-xs sm:text-sm flex items-center gap-1.5 leading-tight">
                      {chatTab === 'ai' ? 'Trợ Lý AI Đôi Ta' : 'Hộp Chat Đôi Ta'}
                      <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    </h3>
                    <div className="text-[10.5px] text-rose-100 flex items-center gap-1 mt-0.5">
                      <span className="font-bold text-white bg-white/20 px-2 rounded-full">{currentName}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {chatTab === 'ai' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileBox((v) => !v);
                          setShowKeyBox(false);
                        }}
                        title="Hồ sơ cá nhân & thói quen AI đã học"
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition text-white cursor-pointer ${
                          showProfileBox ? 'bg-white/40' : 'bg-white/20 hover:bg-white/35'
                        }`}
                      >
                        <Brain className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowKeyBox((v) => !v);
                          setShowProfileBox(false);
                        }}
                        title="Cài đặt DeepSeek API Key"
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition text-white cursor-pointer ${
                          showKeyBox ? 'bg-white/40' : 'bg-white/20 hover:bg-white/35'
                        }`}
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleClearAiThread}
                        title="Xóa hội thoại AI"
                        className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/35 flex items-center justify-center transition text-white cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={handleSendHeartBomb}
                      title="Bắn tim cho người ấy"
                      className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 active:scale-90 flex items-center justify-center transition text-white cursor-pointer"
                    >
                      <Heart className="w-3.5 h-3.5 fill-white" />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setIsOpen(false);
                      setChatHidden(true);
                    }}
                    title="Ẩn nút Chat khỏi màn hình"
                    className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/35 active:scale-90 flex items-center justify-center transition text-white cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setIsOpen(false)}
                    title="Đóng chat (Esc hoặc chạm ra ngoài)"
                    className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/40 active:scale-90 flex items-center justify-center transition text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Tab Switcher: Chat Đôi Ta <-> Trợ Lý AI */}
              <div className="grid grid-cols-2 gap-1 bg-black/15 p-0.5 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setChatTab('couple')}
                  className={`py-1 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition ${
                    chatTab === 'couple' ? 'bg-white text-rose-600 shadow-xs' : 'text-white/90 hover:bg-white/10'
                  }`}
                >
                  <Heart className="w-3 h-3 fill-current" />
                  <span>Đôi Ta</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChatTab('ai')}
                  className={`py-1 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition ${
                    chatTab === 'ai' ? 'bg-white text-indigo-700 shadow-xs' : 'text-white/90 hover:bg-white/10'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>Trợ Lý AI</span>
                </button>
              </div>
            </div>

            {chatTab === 'ai' ? (
              <>
                {showProfileBox && (
                  <form
                    onSubmit={handleSaveProfileField}
                    className="p-2.5 bg-indigo-50/95 border-b border-indigo-200 space-y-1.5 shrink-0 max-h-60 overflow-y-auto text-[11px]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-indigo-900">🧠 Hồ Sơ & Thói Quen Đôi Ta</span>
                      <button
                        type="button"
                        onClick={() => setShowProfileBox(false)}
                        className="text-indigo-500 hover:text-indigo-800 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={aiProfile.location || ''}
                      onChange={(e) => setAiProfile((p) => ({ ...p, location: e.target.value }))}
                      placeholder="Thành phố / Khu vực sinh sống (VD: Quận 1, TP.HCM)"
                      className="w-full px-2 py-1 rounded-lg border border-indigo-200 bg-white focus:outline-none focus:border-indigo-500"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={aiProfile.boyBio || ''}
                        onChange={(e) => setAiProfile((p) => ({ ...p, boyBio: e.target.value }))}
                        placeholder="Về Anh (nghề, gu...)"
                        className="w-full px-2 py-1 rounded-lg border border-indigo-200 bg-white focus:outline-none focus:border-indigo-500"
                      />
                      <input
                        type="text"
                        value={aiProfile.girlBio || ''}
                        onChange={(e) => setAiProfile((p) => ({ ...p, girlBio: e.target.value }))}
                        placeholder="Về Em (nghề, gu...)"
                        className="w-full px-2 py-1 rounded-lg border border-indigo-200 bg-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <input
                      type="text"
                      value={aiProfile.styleNotes || ''}
                      onChange={(e) => setAiProfile((p) => ({ ...p, styleNotes: e.target.value }))}
                      placeholder="Gu ăn mặc / phối đồ (VD: tối giản, pastel, áo dài...)"
                      className="w-full px-2 py-1 rounded-lg border border-indigo-200 bg-white focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      type="text"
                      value={aiProfile.scheduleNotes || ''}
                      onChange={(e) => setAiProfile((p) => ({ ...p, scheduleNotes: e.target.value }))}
                      placeholder="Lịch rảnh / thói quen (VD: rảnh tối T7, CN...)"
                      className="w-full px-2 py-1 rounded-lg border border-indigo-200 bg-white focus:outline-none focus:border-indigo-500"
                    />
                    <div className="text-[10px] text-indigo-700 bg-white/80 rounded-lg px-2 py-1 border border-indigo-100">
                      <span>🤖 Tự học: </span>
                      {Object.keys(aiProfile.tabVisits || {}).length > 0
                        ? Object.entries(aiProfile.tabVisits)
                            .sort((a, b) => b[1] - a[1])
                            .slice(0, 3)
                            .map(([k, v]) => `${k}(${v})`)
                            .join(', ')
                        : 'Chưa có dữ liệu tab'}
                    </div>
                    {Array.isArray(aiProfile.learnedNotes) && aiProfile.learnedNotes.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {aiProfile.learnedNotes.map((note, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white border border-indigo-200 text-[10px] text-indigo-800 max-w-full"
                          >
                            <span className="truncate max-w-[180px]">{note}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveLearnedNote(idx)}
                              className="text-rose-500 hover:text-rose-700 font-bold cursor-pointer"
                              title="Xóa ghi nhớ"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <button
                      type="submit"
                      className="w-full py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                    >
                      Lưu Hồ Sơ (Đồng Bộ 2 Máy)
                    </button>
                  </form>
                )}
                {showKeyBox && (
                  <form
                    onSubmit={handleSaveAiKey}
                    className="p-2.5 bg-indigo-50 border-b border-indigo-200 space-y-1.5 shrink-0"
                  >
                    <div className="text-[11px] font-bold text-indigo-950 flex items-center justify-between">
                      <span>🔑 DeepSeek API Key (Lưu &amp; đồng bộ 2 máy)</span>
                      <button type="button" onClick={() => setShowKeyBox(false)} className="text-indigo-500 cursor-pointer">
                        ✕
                      </button>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="password"
                        value={apiKeyDraft}
                        onChange={(e) => setApiKeyDraft(e.target.value)}
                        placeholder="sk-..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-indigo-400"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Lưu
                      </button>
                    </div>
                  </form>
                )}

                <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-indigo-50/30">
                  {aiMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-4 text-slate-600">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mb-2.5 shadow-inner">
                        <Bot className="w-7 h-7" />
                      </div>
                      <p className="font-bold text-slate-800 text-sm">Trợ Lý DeepSeek của {boyName} &amp; {girlName}</p>
                      <p className="text-xs text-slate-500 mt-1 max-w-xs">
                        Hỏi bất cứ gì hoặc gửi ảnh để AI đọc giúp: đề bài, ảnh hẹn hò, mẹo Nông Trại... Enter để gửi, Shift+Enter để xuống dòng.
                      </p>
                    </div>
                  ) : (
                    aiMessages.map((m) => {
                      const isUser = m.role === 'user';
                      return (
                        <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                          <span className="text-[10px] font-semibold text-slate-500 px-1 mb-0.5">
                            {isUser ? m.senderName || currentName : '🤖 Trợ Lý AI'}
                          </span>
                          <div
                            className={`max-w-[86%] p-2.5 rounded-2xl text-xs sm:text-[13px] shadow-xs ${
                              isUser
                                ? 'bg-indigo-600 text-white rounded-br-none'
                                : 'bg-white border border-indigo-100 text-slate-800 rounded-bl-none'
                            }`}
                          >
                            {m.mediaUrl ? (
                              <img
                                src={m.mediaUrl}
                                alt="ảnh gửi AI"
                                className="rounded-xl max-h-44 w-auto object-cover mb-1.5 cursor-pointer hover:opacity-95"
                                onClick={() => window.open(m.mediaUrl, '_blank')}
                              />
                            ) : null}
                            <AiFormattedText text={m.text} />
                          </div>
                          {!isUser && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 px-1">
                              <button
                                type="button"
                                onClick={() => exportExamToDocx(m.examData || m.text, { includeAnswers: includeExamAnswers })}
                                className="px-2 py-0.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                                title="Tải file Word (.docx) chuẩn A4"
                              >
                                <FileText className="w-2.5 h-2.5" />
                                <span>Word (.docx)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => exportExamToPdf(m.examData || m.text, { includeAnswers: includeExamAnswers })}
                                className="px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                                title="Xuất PDF / In khổ A4"
                              >
                                <Printer className="w-2.5 h-2.5" />
                                <span>PDF (A4)</span>
                              </button>
                              {m.examData && (
                                <button
                                  type="button"
                                  onClick={() => setIncludeExamAnswers((v) => !v)}
                                  className={`px-1.5 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer border ${
                                    includeExamAnswers
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                      : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}
                                  title="Bật/tắt trang đáp án khi xuất file"
                                >
                                  {includeExamAnswers ? '✓ Kèm đáp án' : 'Chỉ đề thi'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleForwardAiToCouple(m.text)}
                                className="px-2 py-0.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 text-[10px] font-bold cursor-pointer"
                              >
                                📤 Chat Đôi
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRememberAiReply(m.id, m.text)}
                                className="px-2 py-0.5 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-700 text-[10px] font-bold cursor-pointer"
                                title="Lưu vào trí nhớ Trợ Lý"
                              >
                                {savedNoteId === m.id ? '✅ Đã nhớ' : '🧠 Nhớ'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(m.text);
                                  setCopiedAiId(m.id);
                                  setTimeout(() => setCopiedAiId(''), 1500);
                                }}
                                className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                              >
                                <Copy className="w-2.5 h-2.5" />
                                <span>{copiedAiId === m.id ? 'Đã chép' : 'Copy'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                  {isAiThinking && (
                    <div className="flex flex-col items-start">
                      <span className="text-[10px] font-semibold text-indigo-600 px-1 mb-0.5 flex items-center gap-1">
                        <Bot className="w-3 h-3 animate-pulse" />
                        <span>
                          {streamingIsExam
                            ? `⚡ Đang soạn đề chuẩn${streamingAiText ? ` (${streamingAiText.length} ký tự)...` : '...'}`
                            : streamingAiText
                              ? '⚡ Đang trả lời...'
                              : 'Trợ Lý đang suy nghĩ...'}
                        </span>
                      </span>
                      {!streamingIsExam && streamingAiText ? (
                        <div className="max-w-[86%] p-2.5 rounded-2xl text-xs sm:text-[13px] shadow-xs bg-white border border-indigo-100 text-slate-800 rounded-bl-none">
                          <AiFormattedText text={streamingAiText} />
                        </div>
                      ) : null}
                    </div>
                  )}
                  {aiError && (
                    <div className="p-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                      {aiError}
                    </div>
                  )}
                  <div ref={aiEndRef} />
                </div>

                {/* Gợi ý hỏi nhanh 1 chạm + Chế độ Tạo Đề */}
                <div className="px-2.5 py-1.5 bg-indigo-50/70 border-t border-indigo-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                  <button
                    type="button"
                    disabled={isAiThinking}
                    onClick={() => setExamMode((v) => !v)}
                    className={`shrink-0 px-2.5 py-1 rounded-full border text-[10.5px] font-bold cursor-pointer transition ${
                      examMode
                        ? 'bg-amber-500 border-amber-600 text-white shadow-xs'
                        : 'bg-white hover:bg-amber-50 border-amber-300 text-amber-800'
                    }`}
                    title="Bật để mọi tin nhắn/ảnh gửi lên tự động xuất thành đề chuẩn Word & PDF"
                  >
                    {examMode ? '📝 Đang bật: Tạo Đề' : '📝 Chế độ Tạo Đề'}
                  </button>
                  {AI_QUICK_PROMPTS.map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      disabled={isAiThinking}
                      onClick={() => handleAskAi(q.text)}
                      className="shrink-0 px-2.5 py-1 rounded-full bg-white hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10.5px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      {q.label}
                    </button>
                  ))}
                </div>

                {aiImagePreview && (
                  <div className="px-2.5 py-1.5 bg-indigo-50 border-t border-indigo-100 flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={aiImagePreview}
                        alt="preview"
                        className="w-11 h-11 object-cover rounded-lg border border-indigo-200 shrink-0"
                      />
                      <div className="min-w-0 flex flex-col gap-0.5">
                        <span className="text-[11px] text-indigo-800 font-medium truncate">
                          Ảnh sẽ gửi cho AI đọc
                        </span>
                        <button
                          type="button"
                          disabled={isAiThinking}
                          onClick={() =>
                            handleAskAi(
                              aiInput.trim() ||
                                'Đọc kỹ đề trong ảnh này, giữ nguyên dạng bài và cấu trúc nhưng thay toàn bộ số liệu mới để tạo thành 1 đề chuẩn kèm đáp án chi tiết!',
                              true
                            )
                          }
                          className="self-start px-2 py-0.5 rounded-md bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          📝 Tạo đề mới từ ảnh này (thay số)
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearAiImage}
                      className="text-indigo-500 hover:text-indigo-800 p-1 cursor-pointer"
                      title="Bỏ ảnh"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAskAi();
                  }}
                  className="p-2.5 bg-white border-t border-indigo-200/80 flex items-end gap-2 shrink-0"
                >
                  <input
                    type="file"
                    ref={aiFileInputRef}
                    onChange={handleAiFileSelect}
                    accept="image/*"
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isAiThinking}
                    onClick={() => aiFileInputRef.current?.click()}
                    className="w-9 h-9 rounded-full bg-indigo-100 hover:bg-indigo-200 text-indigo-600 flex items-center justify-center transition shrink-0 cursor-pointer disabled:opacity-50"
                    title="Gửi ảnh cho AI đọc"
                  >
                    <Image className="w-4 h-4" />
                  </button>
                  <textarea
                    ref={aiInputRef}
                    rows={1}
                    value={aiInput}
                    onChange={(e) => {
                      setAiInput(e.target.value);
                      resizeAiInput(e.target);
                    }}
                    onPaste={(e) => {
                      const file = [...(e.clipboardData?.files || [])].find((f) =>
                        f.type.startsWith('image/')
                      );
                      if (!file) return;
                      e.preventDefault();
                      if (aiImagePreview) URL.revokeObjectURL(aiImagePreview);
                      setAiSelectedImage(file);
                      setAiImagePreview(URL.createObjectURL(file));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleAskAi();
                      }
                    }}
                    placeholder="Hỏi Trợ Lý AI... Shift+Enter xuống dòng"
                    className="flex-1 max-h-[120px] min-h-[36px] py-2 px-3.5 bg-indigo-50/50 border border-indigo-200 rounded-2xl text-sm text-slate-800 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white transition resize-none leading-relaxed"
                  />
                  <button
                    type="submit"
                    disabled={isAiThinking || (!aiInput.trim() && !aiSelectedImage)}
                    className="w-9 h-9 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shadow-md disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            ) : (
            <>
            {/* DANH SÁCH TIN NHẮN ĐÔI TA */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-rose-50/30">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
                  <div className="w-16 h-16 rounded-full bg-rose-100 text-rose-500 flex items-center justify-center mb-3 shadow-inner">
                    <Heart className="w-8 h-8 fill-rose-400 text-rose-500 animate-pulse" />
                  </div>
                  <p className="font-medium text-slate-700 text-sm">Chưa có tin nhắn nào</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs">
                    Hãy gửi lời nhắn yêu thương đầu tiên cho người ấy nhé! Tin nhắn sẽ đồng bộ 24/7 ngay lập tức 💕
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMe = userRole ? msg.senderRole === userRole : false;
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-2.5 items-end ${isMe ? 'flex-row-reverse' : 'flex-row'} group`}
                    >
                      {/* Avatar */}
                      <img
                        src={msg.senderAvatar || (msg.senderRole === 'boy' ? boyAvatar : girlAvatar)}
                        alt={msg.senderName}
                        className="w-7 h-7 rounded-full object-cover border border-rose-200 bg-white flex-shrink-0"
                      />

                      {/* Bubble */}
                      <div className={`max-w-[78%] flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <span className="text-[10px] text-slate-500 mb-0.5 px-1 font-medium">
                          {msg.senderName}
                        </span>

                        <div
                          className={`relative p-3 rounded-2xl text-sm break-words shadow-sm ${
                            msg.isHeartBomb
                              ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white font-medium border border-rose-300'
                              : isMe
                              ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white rounded-br-none shadow-rose-200'
                              : 'bg-white text-slate-800 border border-rose-100 rounded-bl-none shadow-slate-100'
                          }`}
                        >
                          {/* Ảnh đính kèm */}
                          {msg.mediaUrl && (
                            <img
                              src={msg.mediaUrl}
                              alt="media"
                              className="rounded-xl max-h-48 w-auto object-cover mb-1.5 cursor-pointer hover:opacity-95"
                              onClick={() => window.open(msg.mediaUrl, '_blank')}
                            />
                          )}

                          <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>

                          {/* Giờ gửi */}
                          <div
                            className={`text-[9px] mt-1 text-right flex items-center justify-end gap-1 ${
                              isMe || msg.isHeartBomb ? 'text-rose-100' : 'text-slate-500'
                            }`}
                          >
                            <span>{formatMessageTime(msg.timestamp)}</span>
                            {isMe && <CheckCheck className="w-3 h-3 opacity-80" />}
                          </div>

                          {/* Reaction emojis hiển thị dưới bong bóng */}
                          {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                            <div className="absolute -bottom-2.5 right-2 bg-white/95 border border-rose-200 rounded-full px-1.5 py-0.5 shadow-sm flex items-center gap-0.5 text-xs">
                              {Object.entries(msg.reactions).map(([role, emoji]) => (
                                <span key={role} title={`${role === 'boy' ? boyName : girlName}`}>
                                  {emoji}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Thanh công cụ thả tim / xóa nhanh khi hover hoặc click */}
                        <div
                          className={`flex items-center gap-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity ${
                            isMe ? 'flex-row-reverse' : 'flex-row'
                          }`}
                        >
                          <button
                            onClick={() => handleReact(msg.id, '❤️')}
                            className="text-xs hover:scale-125 transition"
                            title="Thả tim"
                          >
                            ❤️
                          </button>
                          <button
                            onClick={() => handleReact(msg.id, '🥰')}
                            className="text-xs hover:scale-125 transition"
                            title="Thương thương"
                          >
                            🥰
                          </button>
                          <button
                            onClick={() => handleReact(msg.id, '😘')}
                            className="text-xs hover:scale-125 transition"
                            title="Hôn"
                          >
                            😘
                          </button>
                          {isMe && (
                            <button
                              onClick={() => handleDeleteMessage(msg.id)}
                              className="text-slate-500 hover:text-rose-500 p-0.5 rounded transition"
                              title="Thu hồi tin nhắn"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Emoji Bar */}
            <div className="px-3 py-1.5 bg-rose-50/70 border-t border-rose-100 flex items-center gap-2 overflow-x-auto no-scrollbar">
              <span className="text-[11px] text-rose-500 font-medium flex items-center gap-0.5 whitespace-nowrap">
                <Sparkles className="w-3 h-3" /> Thả nhanh:
              </span>
              {['❤️', '😘', '💖', '🌹', '💌', '🥺', '🥰', '💍'].map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setInputText((prev) => prev + emoji)}
                  className="hover:scale-125 active:scale-95 transition text-sm flex-shrink-0"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Preview ảnh nếu đang chọn */}
            {imagePreview && (
              <div className="p-2 bg-rose-100/60 border-t border-rose-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <img
                    src={imagePreview}
                    alt="preview"
                    className="w-12 h-12 object-cover rounded-lg border border-rose-300"
                  />
                  <span className="text-xs text-rose-700 font-medium">Đã chọn 1 ảnh</span>
                </div>
                <button
                  onClick={() => {
                    setSelectedImage(null);
                    setImagePreview('');
                  }}
                  className="text-rose-500 hover:text-rose-700 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* FORM NHẬP TIN NHẮN */}
            <form
              onSubmit={handleSendMessage}
              className="p-3 bg-white border-t border-rose-200/80 flex items-center gap-2"
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept="image/*"
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-9 h-9 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-600 flex items-center justify-center transition flex-shrink-0"
                title="Gửi ảnh"
              >
                <Image className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Nhắn gửi yêu thương..."
                className="flex-1 py-2 px-3.5 bg-rose-50/50 border border-rose-200 rounded-full text-sm text-slate-800 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-400 focus:bg-white transition"
              />

              <button
                type="submit"
                disabled={isSending || (!inputText.trim() && !selectedImage)}
                className="w-9 h-9 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white flex items-center justify-center shadow-md shadow-rose-300 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition flex-shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            </>
            )}

          </div>
        </>
      )}
    </>
  );
}
