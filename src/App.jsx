import React, { useState, useEffect } from 'react';
import { CoupleProvider } from './context/CoupleContext';
import Navbar from './components/Navbar';
import LoveCounter from './components/LoveCounter';
import LivePhotoWidget from './components/LivePhotoWidget';
import MemoryTimeline from './components/MemoryTimeline';
import TimeCapsule from './components/TimeCapsule';
import CoupleBucketList from './components/CoupleBucketList';
import LovePlant from './components/LovePlant';
import CoupleFarmShell from './features/couple-farm/CoupleFarmShell';
import HeartbeatTouch from './components/HeartbeatTouch';
import MusicPlayer from './components/MusicPlayer';
import FloatingHearts from './components/FloatingHearts';
import SettingsModal from './components/SettingsModal';
import LockScreen from './components/LockScreen';
import CoupleChat from './components/CoupleChat';
import CosmicMultiverse from './components/CosmicMultiverse';
import { recordWebHabit } from './utils/deepseekAi';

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

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = isAuthenticated ? 'Bí Mật Đôi Ta • Tết Sum Vầy 🌸🧧' : 'Đăng nhập';
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !activeTab) return;
    recordWebHabit({ type: 'tab', tabId: activeTab });
  }, [activeTab, isAuthenticated]);

  const handleLockPage = () => {
    localStorage.removeItem('heily_authenticated');
    setIsAuthenticated(false);
  };

  if (!isAuthenticated) {
    return <LockScreen onUnlock={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="flex flex-col h-[100dvh] overflow-hidden relative selection:bg-rose-200 selection:text-rose-900">
      <FloatingHearts />

      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      <main
        className={`flex-1 min-h-0 max-w-5xl w-full mx-auto overflow-hidden flex flex-col relative ${
          activeTab === 'wishes'
            ? 'px-2.5 sm:px-4 pt-1 sm:pt-3 pb-0'
            : 'px-2 sm:px-4 pt-0.5 sm:pt-2 pb-1.5 sm:pb-3'
        }`}
      >
        {activeTab === 'home' && (
          <div className="animate-in fade-in duration-300 flex-1 min-h-0 flex flex-col">
            <LoveCounter
              onNavigateToPlant={() => setActiveTab('plant')}
              onNavigateToWishes={() => setActiveTab('wishes')}
              onNavigateToLocket={() => setActiveTab('locket')}
            />
          </div>
        )}

        {activeTab === 'locket' && (
          <div className="animate-in fade-in duration-300 flex-1 min-h-0 flex flex-col w-full max-w-xl mx-auto">
            <LivePhotoWidget onBackToHome={() => setActiveTab('home')} />
          </div>
        )}

        {activeTab === 'wishes' && (
          <div className="animate-in fade-in duration-300 flex-1 min-h-0 flex flex-col">
            <CosmicMultiverse onBackToHome={() => setActiveTab('home')} />
          </div>
        )}

        {activeTab === 'bucketlist' && (
          <div className="animate-in fade-in duration-300 flex-1 min-h-0 flex flex-col">
            <CoupleBucketList />
          </div>
        )}

        {activeTab === 'plant' && (
          <div className="animate-in fade-in duration-300 flex-1 min-h-0 flex flex-col">
            <LovePlant />
          </div>
        )}

        {activeTab === 'farm' && (
          <div className="animate-in fade-in duration-300 flex-1 min-h-0 flex flex-col">
            <CoupleFarmShell />
          </div>
        )}

        {activeTab === 'heartbeat' && (
          <div className="animate-in fade-in duration-300 flex-1 min-h-0 flex flex-col">
            <HeartbeatTouch />
          </div>
        )}

        {activeTab === 'timeline' && (
          <div className="animate-in fade-in duration-300 flex-1 min-h-0 flex flex-col">
            <MemoryTimeline />
          </div>
        )}

        {activeTab === 'capsule' && (
          <div className="animate-in fade-in duration-300 flex-1 min-h-0 flex flex-col">
            <TimeCapsule />
          </div>
        )}
      </main>

      <SettingsModal onLockPage={handleLockPage} />
      <CoupleChat />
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
