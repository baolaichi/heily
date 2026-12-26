import React, { createContext, useContext, useState, useEffect } from 'react';
import { coupleConfig as defaultConfig } from '../data/config';
import { saveSongToDB, getAllSongsFromDB, deleteSongFromDB } from '../utils/musicDB';
import { syncPushToCloud, syncPullFromCloud, 
  subscribeToFirebase,
  generateSyncCode, parseSyncCode, 
  getFirebaseUrl, setFirebaseUrl,
  getLastCloudError, testFirebaseConnection,
  getCloudinaryConfig, setCloudinaryConfig,
  isCloudinaryConfigured, uploadMediaToCloudinary,
  syncPushCustomSongs, syncPullCustomSongs
} from '../utils/cloudSync';
import { fetchRealTetTracksOnline } from '../utils/tetMelodySynth';
import { notifyStatusUpdate, notifyUpcomingEvent } from '../utils/notificationService';

const CoupleContext = createContext(null);

export function CoupleProvider({ children }) {
  const [coupleData, setCoupleData] = useState(() => {
    try {
      const saved = localStorage.getItem('couple_custom_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...defaultConfig,
          ...parsed,
          boy: { ...defaultConfig.boy, ...(parsed.boy || {}) },
          girl: { ...defaultConfig.girl, ...(parsed.girl || {}) },
          events: Array.isArray(parsed.events) ? parsed.events : [],
        };
      }
    } catch (e) {
      console.error('Failed to load couple data from localStorage:', e);
    }
    return defaultConfig;
  });

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [customSongs, setCustomSongs] = useState([]);
  const [onlineTetSongs, setOnlineTetSongs] = useState([]);
  const [activePlaylist, setActivePlaylist] = useState(defaultConfig.playlist);
  const [directPlayTrack, setDirectPlayTrack] = useState(null);
  const [cloudStatus, setCloudStatus] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'error'
  const [cloudError, setCloudError] = useState(null); // null | 'auth_error' | 'network_error'
  const [firebaseUrl, setFirebaseUrlState] = useState(() => getFirebaseUrl());
  const [cloudinaryConfig, setCloudinaryConfigState] = useState(() => getCloudinaryConfig());

  // Vai trò người dùng toàn cục ('boy' hoặc 'girl')
  const [myRole, setMyRoleState] = useState(() => {
    try {
      return localStorage.getItem('user_chat_role') || 'boy';
    } catch {
      return 'boy';
    }
  });

  const [isRoleLocked, setIsRoleLocked] = useState(() => {
    try {
      return localStorage.getItem('is_role_locked') === 'true';
    } catch {
      return false;
    }
  });

  const setMyRole = (newRole) => {
    setMyRoleState(newRole);
    try {
      localStorage.setItem('user_chat_role', newRole);
      localStorage.setItem('puzzle_my_role', newRole);
      localStorage.setItem('is_role_locked', 'true');
      setIsRoleLocked(true);
    } catch (e) {}
  };

  // Xác thực mã PIN để chuyển quyền danh tính sang người kia (chống mạo danh)
  const switchRoleWithPin = (targetRole, pinInput) => {
    const expectedPin = targetRole === 'boy' 
      ? (coupleData.boy?.pin || '1234')
      : (coupleData.girl?.pin || '5678');
    
    if (String(pinInput).trim() === String(expectedPin).trim()) {
      setMyRole(targetRole);
      return { success: true };
    }
    return { 
      success: false, 
      error: 'Mã PIN bảo mật không chính xác! Không thể tự tiện mạo danh người ấy.' 
    };
  };

  const playTrackDirectly = (track) => {
    if (!track) return;
    setDirectPlayTrack({ ...track, timestamp: Date.now() });
  };

  // Tải danh sách bài hát tự upload + nhạc Tết trực tuyến khi mở trang
  useEffect(() => {
    loadCustomSongs();
    fetchRealTetTracksOnline().then((tracks) => {
      if (Array.isArray(tracks) && tracks.length > 0) {
        setOnlineTetSongs(tracks);
        setActivePlaylist((prev) => {
          const seen = new Set(prev.map((s) => s.id));
          return [...prev, ...tracks.filter((t) => !seen.has(t.id))];
        });
      }
    });

    const unsubSongs = subscribeToFirebase('customSongs', async (remoteSongs) => {
      if (Array.isArray(remoteSongs)) {
        await mergeSongsWithLocal(remoteSongs);
      }
    });

    return () => {
      if (typeof unsubSongs === 'function') unsubSongs();
    };
  }, []);

  // Tự động kéo dữ liệu từ đám mây (Cloud Sync) và lắng nghe SSE Realtime
  useEffect(() => {
    checkCloudUpdates();

    // Lắng nghe cập nhật thời gian thực bằng Firebase SSE (Real-time tức thì)
    const unsubscribe = subscribeToFirebase('coupleData', (remoteData) => {
      if (remoteData && remoteData.boy && remoteData.girl) {
        if (remoteData.cloudinary?.cloudName && remoteData.cloudinary?.uploadPreset) {
          setCloudinaryConfig(remoteData.cloudinary.cloudName, remoteData.cloudinary.uploadPreset);
          setCloudinaryConfigState(remoteData.cloudinary);
        }

        setCoupleData((prev) => {
          // Kiểm tra xem đối phương có vừa cập nhật status mới không
          try {
            const currentMyRole = localStorage.getItem('user_chat_role') || 'boy';
            const partnerRole = currentMyRole === 'boy' ? 'girl' : 'boy';
            const newStatus = remoteData[partnerRole]?.status;
            const oldStatus = prev[partnerRole]?.status;

            if (
              newStatus && 
              newStatus.updatedAt && 
              newStatus.updatedAt !== oldStatus?.updatedAt
            ) {
              const partnerName = partnerRole === 'boy' 
                ? (remoteData.boy?.nickname || remoteData.boy?.name || 'Bug')
                : (remoteData.girl?.nickname || remoteData.girl?.name || 'Heily');
              notifyStatusUpdate(partnerName, newStatus.text, newStatus.songTitle);
            }
          } catch (e) {
            console.warn('Lỗi kiểm tra thông báo status:', e);
          }

          const merged = {
            ...prev,
            ...remoteData,
            boy: { ...prev.boy, ...(remoteData.boy || {}) },
            girl: { ...prev.girl, ...(remoteData.girl || {}) },
            events: Array.isArray(remoteData.events) ? remoteData.events : prev.events,
          };
          try {
            localStorage.setItem('couple_custom_data', JSON.stringify(merged));
          } catch (e) {}
          setCloudStatus('synced');
          setCloudError(null);
          return merged;
        });
      }
    });

    const handleFocus = () => {
      checkCloudUpdates();
    };

    window.addEventListener('focus', handleFocus);
    window.addEventListener('visibilitychange', handleFocus);
    const interval = setInterval(checkCloudUpdates, 8000); // 8s tự kiểm tra đồng bộ dự phòng

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('visibilitychange', handleFocus);
      clearInterval(interval);
    };
  }, []);

  const checkCloudUpdates = async () => {
    const cloudData = await syncPullFromCloud();
    if (!cloudData) {
      const err = getLastCloudError();
      if (err) {
        setCloudError(err);
        setCloudStatus('error');
      }
      return { ok: false, error: err };
    }

    setCloudError(null);
    if (cloudData.boy && cloudData.girl) {
      if (cloudData.cloudinary?.cloudName && cloudData.cloudinary?.uploadPreset) {
        setCloudinaryConfig(cloudData.cloudinary.cloudName, cloudData.cloudinary.uploadPreset);
        setCloudinaryConfigState(cloudData.cloudinary);
      }

      setCoupleData((prev) => {
        // Luôn ưu tiên dữ liệu Cloud nếu máy này chưa cấu hình (vừa reset trình duyệt / máy mới)
        // hoặc nếu Cloud có bản cập nhật mới hơn
        const prevTime = prev.lastUpdated ? new Date(prev.lastUpdated).getTime() : 0;
        const cloudTime = cloudData.lastUpdated ? new Date(cloudData.lastUpdated).getTime() : 0;

        if (!prev.isConfigured || !prev.lastUpdated || cloudTime > prevTime) {
          const merged = {
            ...prev,
            ...cloudData,
            boy: { ...prev.boy, ...(cloudData.boy || {}) },
            girl: { ...prev.girl, ...(cloudData.girl || {}) },
            events: Array.isArray(cloudData.events) ? cloudData.events : prev.events,
          };
          try {
            localStorage.setItem('couple_custom_data', JSON.stringify(merged));
          } catch (e) {}
          setCloudStatus('synced');
          return merged;
        }
        setCloudStatus('synced');
        return prev;
      });
      return { ok: true, error: null };
    }
    return { ok: true, error: null };
  };

  const mergeSongsWithLocal = async (cloudSongsInput) => {
    try {
      const dbSongs = await getAllSongsFromDB();
      const localFormatted = (dbSongs || []).map((s) => ({
        ...s,
        isLocalOnly: true,
        url: URL.createObjectURL(s.blob),
      }));

      const cloudSongs = Array.isArray(cloudSongsInput) ? cloudSongsInput : [];
      const cloudIds = new Set(cloudSongs.map((s) => s.id));
      const mergedCustom = [
        ...cloudSongs.map((s) => ({ ...s, isLocalOnly: false })),
        ...localFormatted.filter((s) => !cloudIds.has(s.id)),
      ];

      setCustomSongs(mergedCustom);
      const baseWithTet = [...defaultConfig.playlist, ...onlineTetSongs];
      const baseIds = new Set(baseWithTet.map((s) => s.id));
      setActivePlaylist([...baseWithTet, ...mergedCustom.filter((c) => !baseIds.has(c.id))]);
    } catch (err) {
      console.error('Lỗi khi gộp danh sách nhạc:', err);
    }
  };

  const loadCustomSongs = async () => {
    try {
      const [dbSongs, cloudSongs] = await Promise.all([
        getAllSongsFromDB().catch(() => []),
        syncPullCustomSongs().catch(() => null),
      ]);
      const localFormatted = (dbSongs || []).map((s) => ({
        ...s,
        isLocalOnly: true,
        url: URL.createObjectURL(s.blob),
      }));

      const safeCloud = Array.isArray(cloudSongs) ? cloudSongs : [];
      const cloudIds = new Set(safeCloud.map((s) => s.id));
      const mergedCustom = [
        ...safeCloud.map((s) => ({ ...s, isLocalOnly: false })),
        ...localFormatted.filter((s) => !cloudIds.has(s.id)),
      ];

      setCustomSongs(mergedCustom);
      const baseWithTet = [...defaultConfig.playlist, ...onlineTetSongs];
      const baseIds = new Set(baseWithTet.map((s) => s.id));
      setActivePlaylist([...baseWithTet, ...mergedCustom.filter((c) => !baseIds.has(c.id))]);
    } catch (err) {
      console.error('Lỗi khi tải nhạc:', err);
    }
  };

  const uploadCustomSong = async (file, title, artist) => {
    if (!file) return;

    const songId = `custom-song-${Date.now()}`;
    const songTitle = title || file.name.replace(/\.[^/.]+$/, '');
    const songArtist = artist || coupleData.girl.nickname || 'Giai điệu đôi ta';
    const songCover = 'https://images.unsplash.com/photo-1518895949257-7621c3c786d7?q=80&w=400&auto=format&fit=crop';

    if (isCloudinaryConfigured()) {
      const uploaded = await uploadMediaToCloudinary(file);
      const cloudSong = {
        id: songId,
        title: songTitle,
        artist: songArtist,
        url: uploaded.url,
        cover: songCover,
        isCustom: true,
        isLocalOnly: false,
        addedAt: new Date().toISOString(),
      };

      const nextCustom = [...customSongs, cloudSong];
      setCustomSongs(nextCustom);
      setActivePlaylist((prev) => [...prev, cloudSong]);
      await syncPushCustomSongs(nextCustom);
      return cloudSong;
    }

    const newSong = {
      id: songId,
      title: songTitle,
      artist: songArtist,
      blob: file,
      cover: songCover,
      isCustom: true,
      isLocalOnly: true,
      addedAt: new Date().toISOString(),
    };

    await saveSongToDB(newSong);

    const playableSong = {
      ...newSong,
      url: URL.createObjectURL(file),
    };

    setCustomSongs((prev) => [...prev, playableSong]);
    setActivePlaylist((prev) => [...prev, playableSong]);
    return playableSong;
  };

  const removeCustomSong = async (id) => {
    try {
      await deleteSongFromDB(id);
    } catch (e) {}
    const nextCustom = customSongs.filter((s) => s.id !== id);
    setCustomSongs(nextCustom);
    setActivePlaylist((prev) => prev.filter((s) => s.id !== id));
    await syncPushCustomSongs(nextCustom);
  };

  // Lưu thông tin và tự động đẩy lên Cloud Sync (functional update tránh ghi đè chéo)
  const saveCoupleData = (newData) => {
    let updatedSnapshot = null;

    setCoupleData((prev) => {
      updatedSnapshot = {
        ...prev,
        ...newData,
        isConfigured: true,
        lastUpdated: new Date().toISOString(),
        boy: { ...prev.boy, ...(newData.boy || {}) },
        girl: { ...prev.girl, ...(newData.girl || {}) },
        events: Array.isArray(newData.events) ? newData.events : prev.events,
      };
      try {
        localStorage.setItem('couple_custom_data', JSON.stringify(updatedSnapshot));
      } catch (err) {
        console.error('Failed to save to localStorage:', err);
      }
      return updatedSnapshot;
    });

    if (updatedSnapshot) {
      setCloudStatus('syncing');
      syncPushToCloud(updatedSnapshot).then((ok) => {
        if (ok) {
          setCloudStatus('synced');
          setCloudError(null);
        } else {
          setCloudStatus('error');
          setCloudError(getLastCloudError() || 'network_error');
        }
      });
    }
  };

  // Thêm sự kiện mới
  const addEvent = (newEvent) => {
    const eventWithId = {
      id: `event-${Date.now()}`,
      icon: '💖',
      ...newEvent,
    };
    const updatedEvents = [...(coupleData.events || []), eventWithId];
    saveCoupleData({ events: updatedEvents });
  };

  // Xóa sự kiện
  const deleteEvent = (id) => {
    const updatedEvents = (coupleData.events || []).filter((e) => e.id !== id);
    saveCoupleData({ events: updatedEvents });
  };

  // Cập nhật Firebase Realtime Database URL
  const updateFirebaseUrl = async (url) => {
    setFirebaseUrl(url);
    setFirebaseUrlState(url);
    if (url.trim()) {
      setCloudStatus('syncing');
      const conn = await testFirebaseConnection();
      if (!conn.ok) {
        setCloudStatus('error');
        setCloudError(conn.error);
        return conn;
      }
      // Kéo dữ liệu từ Firebase về trước để tránh ghi đè dữ liệu cũ bằng defaultConfig
      const pullRes = await checkCloudUpdates();
      const existingCloud = await syncPullFromCloud();
      if (!existingCloud || !existingCloud.boy) {
        const ok = await syncPushToCloud(coupleData);
        setCloudStatus(ok ? 'synced' : 'error');
        setCloudError(ok ? null : getLastCloudError());
      }
      return pullRes;
    } else {
      setCloudStatus('idle');
      setCloudError(null);
      return { ok: true, error: null };
    }
  };

  // Cập nhật Cloudinary để đồng bộ Video & MP3 trên mọi thiết bị
  const updateCloudinaryConfig = (cloudName, uploadPreset) => {
    const cleanConfig = {
      cloudName: (cloudName || '').trim(),
      uploadPreset: (uploadPreset || '').trim(),
    };
    setCloudinaryConfig(cleanConfig.cloudName, cleanConfig.uploadPreset);
    setCloudinaryConfigState(cleanConfig);
    saveCoupleData({ cloudinary: cleanConfig });
  };

  // Xuất mã đồng bộ 1 chạm
  const exportMySyncCode = () => {
    return generateSyncCode(coupleData);
  };

  // Nhập mã đồng bộ 1 chạm từ máy khác
  const importMySyncCode = (codeStr) => {
    const parsed = parseSyncCode(codeStr);
    if (!parsed || !parsed.boy || !parsed.girl) {
      throw new Error('Mã đồng bộ không hợp lệ hoặc bị lỗi!');
    }
    saveCoupleData(parsed);
    return true;
  };

  const resetToDefault = () => {
    localStorage.removeItem('couple_custom_data');
    setCoupleData(defaultConfig);
  };

  const getClosestEvent = () => {
    const list = coupleData.events || [];
    if (list.length === 0) {
      return coupleData.nextEvent || defaultConfig.nextEvent;
    }

    const now = Date.now();
    const upcoming = list.filter((e) => new Date(e.date).getTime() >= now - 86400000);

    if (upcoming.length > 0) {
      upcoming.sort((a, b) => new Date(a.date).getTime() - new Date(a.date).getTime());
      return upcoming[0];
    }

    const sorted = [...list].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return sorted[0];
  };

  // Kiểm tra nhắc nhở ngày kỷ niệm sắp tới (chạy 1 lần/ngày)
  useEffect(() => {
    try {
      const closest = getClosestEvent();
      if (closest && closest.date) {
        const now = new Date();
        const target = new Date(closest.date);
        const diffMs = target.setHours(0,0,0,0) - now.setHours(0,0,0,0);
        const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

        if (daysLeft >= 0 && daysLeft <= 3) {
          const todayStr = new Date().toISOString().slice(0, 10);
          const key = `event_notified_${closest.title || 'event'}_${todayStr}`;
          const lastAlert = localStorage.getItem(key);
          if (!lastAlert) {
            localStorage.setItem(key, 'true');
            setTimeout(() => {
              notifyUpcomingEvent(closest.title, daysLeft);
            }, 3500);
          }
        }
      }
    } catch (e) {
      console.warn('Lỗi kiểm tra sự kiện:', e);
    }
  }, [coupleData.events]);

  return (
    <CoupleContext.Provider
      value={{
        coupleData,
        saveCoupleData,
        addEvent,
        deleteEvent,
        getClosestEvent,
        resetToDefault,
        isSettingsOpen,
        setIsSettingsOpen,
        activePlaylist,
        setActivePlaylist,
        customSongs,
        uploadCustomSong,
        removeCustomSong,
        directPlayTrack,
        playTrackDirectly,
        // Cloud Sync capabilities
        cloudStatus,
        cloudError,
        firebaseUrl,
        updateFirebaseUrl,
        cloudinaryConfig,
        updateCloudinaryConfig,
        exportMySyncCode,
        importMySyncCode,
        checkCloudUpdates,
        myRole,
        setMyRole,
        isRoleLocked,
        switchRoleWithPin,
      }}
    >
      {children}
    </CoupleContext.Provider>
  );
}

export function useCouple() {
  const context = useContext(CoupleContext);
  if (!context) {
    throw new Error('useCouple must be used within a CoupleProvider');
  }
  return context;
}
