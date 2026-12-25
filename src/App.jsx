import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { CoupleProvider } from './context/CoupleContext';
import Navbar from './components/Navbar';
import LoveCounter from './components/LoveCounter';
import LivePhotoWidget from './components/LivePhotoWidget';
import MemoryTimeline from './components/MemoryTimeline';
import TimeCapsule from './components/TimeCapsule';
import CoupleBucketList from './components/CoupleBucketList';
import LovePlant from './components/LovePlant';
import HeartbeatTouch from './components/HeartbeatTouch';
import MusicPlayer from './components/MusicPlayer';
import FloatingHearts from './components/FloatingHearts';
import SettingsModal from './components/SettingsModal';
import LockScreen from './components/LockScreen';
import Footer from './components/Footer';
import CoupleChat from './components/CoupleChat';
import CosmicMultiverse from './components/CosmicMultiverse';

function MainApp() {
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#locket') {
      return 'locket';
    }
    return 'home';
  });

  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash === '#locket') {
        setActiveTab('locket');
      } else if (activeTab === 'locket') {
        setActiveTab('home');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [activeTab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeTab === 'locket' && window.location.hash !== '#locket') {
      window.history.replaceState(null, '', '#locket');
    } else if (activeTab !== 'locket' && window.location.hash === '#locket') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, [activeTab]);
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem('heily_authenticated') === 'true';
  });

  // Nút bắn pháo hoa & gửi tim Tết
  const handleLoveClick = () => {
    confetti({
      particleCount: 40,
      spread: 80,
      origin: { y: 0.85 },
      colors: ['#dc2626', '#facc15', '#fb7185', '#f43f5e', '#fde047'],
    });
  };

  // Khóa lại màn hình
  const handleLockPage = () => {
    localStorage.removeItem('heily_authenticated');
    setIsAuthenticated(false);
  };

  // Nếu chưa nhập mật khẩu bí mật, hiển thị màn hình khóa
  if (!isAuthenticated) {
    return (
      <LockScreen onUnlock={() => setIsAuthenticated(true)} />
    );
  }

  return (
    <div className={`min-h-screen flex flex-col justify-between relative selection:bg-rose-200 selection:text-rose-900 ${
      activeTab === 'wishes' ? 'overflow-hidden h-screen' : 'overflow-x-hidden'
    }`}>
      {/* Background Floating Ambient Petals and Click Particles */}
      <FloatingHearts />

      {/* Top Navbar */}
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Area */}
      <main className={`flex-1 max-w-5xl w-full mx-auto px-2.5 sm:px-4 pt-2 sm:pt-4 relative z-20 ${
        activeTab === 'wishes' ? 'pb-0 overflow-hidden' : 'pb-24 sm:pb-16'
      }`}>
        {activeTab === 'home' && (
          <div className="animate-in fade-in duration-300">
            <LoveCounter 
              onNavigateToPlant={() => setActiveTab('plant')} 
              onNavigateToWishes={() => setActiveTab('wishes')}
              onNavigateToLocket={() => setActiveTab('locket')}
            />
          </div>
        )}

        {activeTab === 'locket' && (
          <div className="animate-in fade-in duration-300 max-w-xl mx-auto py-1 sm:py-3">
            <LivePhotoWidget onBackToHome={() => setActiveTab('home')} />
          </div>
        )}

        {activeTab === 'wishes' && (
          <div className="animate-in fade-in duration-300 h-full">
            <CosmicMultiverse onBackToHome={() => setActiveTab('home')} />
          </div>
        )}

        {activeTab === 'bucketlist' && (
          <div className="animate-in fade-in duration-300">
            <CoupleBucketList />
          </div>
        )}

        {activeTab === 'plant' && (
          <div className="animate-in fade-in duration-300">
            <LovePlant />
          </div>
        )}

        {activeTab === 'heartbeat' && (
          <div className="animate-in fade-in duration-300">
            <HeartbeatTouch />
          </div>
        )}

        {activeTab === 'timeline' && (
          <div className="animate-in fade-in duration-300">
            <MemoryTimeline />
          </div>
        )}

        {activeTab === 'capsule' && (
          <div className="animate-in fade-in duration-300">
            <TimeCapsule />
          </div>
        )}
      </main>

      {/* Footer - Ẩn hoàn toàn khi xem Vũ Trụ Lời Chúc */}
      {activeTab !== 'wishes' && (
        <Footer onTriggerLove={handleLoveClick} onLockPage={handleLockPage} />
      )}

      {/* Settings Modal (Tùy chỉnh ngày yêu, upload avatar, biệt danh) */}
      <SettingsModal onLockPage={handleLockPage} />

      {/* Real-time Couple Secret Chat (Hộp Chat Đôi Ta) */}
      <CoupleChat />

      {/* Floating Music Widget */}
      <MusicPlayer />
    </div>
  );
}

export default function App() {
  return (
    <CoupleProvider>
      <MainApp />
    </CoupleProvider>
  );
}
