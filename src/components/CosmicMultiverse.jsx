import React, { useState, useEffect, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import confetti from 'canvas-confetti';
import {
  Sparkles, Heart, RotateCcw, Plus, X, Maximize2, Minimize2,
  Send, Compass, ArrowRight, Volume2, VolumeX, Lock, KeyRound, Flame,
  Gift, Trash2, CheckCircle2
} from 'lucide-react';
import { useCouple } from '../context/CoupleContext';
import { syncPushGameState, syncPullGameState, subscribeToGame } from '../utils/cloudSync';
import { createRealFireworksController } from '../utils/realFireworks';

// Danh sách ảnh kỷ niệm đặt trong thư mục public/img
const DEFAULT_PHOTOS = [
  {
    url: '/img/photo1.jpg',
    caption: 'Xuân bên em ✨',
  },
  {
    url: '/img/photo2.jpg',
    caption: 'Năm mới an lành 🌸',
  },
  {
    url: '/img/photo3.jpg',
    caption: 'Rấc iu 🥰',
  },
  {
    url: '/img/photo4.jpg',
    caption: 'Rạng rỡ đón Tết 🧧',
  },
  {
    url: '/img/photo5.jpg',
    caption: 'Mãi bên nhau ❤️',
  },
];

// Lời chúc năm mới chân thành, ngọt ngào dành cho đôi ta
const DEFAULT_WISHES = [
  'Chúc mừng năm mới! Mong em luôn bình an, khỏe mạnh và cười thật tươi mỗi ngày nhé 🌸',
  'Sang năm mới, chúc công việc và mọi dự định của em đều thuận buồm xuôi gió ✨',
  'Cảm ơn em đã đồng hành cùng anh suốt năm qua, năm mới mình lại yêu nhau nhiều hơn nha 💖',
  'Chúc người yêu của anh năm mới tiền vô như nước, lộc đầy tay và hạnh phúc ngập tràn 🧧',
  'Mong rằng mọi ngày trong năm mới bên nhau đều dịu dàng, ấm áp và đầy tiếng cười 🥰',
  'Năm mới chúc em luôn tự tin, rạng rỡ như hoa đào ngày xuân và mãi là chính mình 🌸',
  'Cố lên nhé cô bé, sang năm mới anh vẫn luôn ở đây ủng hộ và che chở cho em mọi lúc 💪',
  'Chúc hai đứa mình năm mới luôn thấu hiểu, nhường nhịn và nắm tay nhau thật chặt nhé 🎆',
  'Năm mới an khang thịnh vượng, vạn sự như ý và mọi điều tốt đẹp nhất sẽ đến với em 🌟',
  'Sang năm mới không cần chúc gì xa xôi, chỉ mong hai đứa luôn bình an và bên nhau thật lâu 💕',
];

class SoundFX {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
    this.noiseBuffer = null;
  }

  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (this.ctx && !this.noiseBuffer) {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 1.5;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
  }

  createOutputNode(pan = 0) {
    if (!this.ctx) return null;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, pan)), this.ctx.currentTime);
      panner.connect(this.ctx.destination);
      return panner;
    }
    return this.ctx.destination;
  }

  playChimes() {
    if (this.isMuted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [1046.5, 1318.5, 1567.98, 1760.0, 2093.0];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 1.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 1.3);
    });
  }

  // Tiếng pháo bay vút lên trời ("vút...")
  playFireworkLaunch(pan = 0) {
    if (this.isMuted) return;
    this.init();
    if (!this.ctx || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;
    const out = this.createOutputNode(pan);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(4.5, now);
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1750, now + 0.34);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + 0.38);
  }

  // Tiếng pháo hoa nổ: Bass trầm vang + bung khí + đuôi lách tách râm ran
  playFireworkBurst(pan = 0) {
    if (this.isMuted) return;
    this.init();
    if (!this.ctx || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;
    const out = this.createOutputNode(pan);

    // 1. Tiếng nổ trầm ấm (Deep Boom)
    const boomOsc = this.ctx.createOscillator();
    const boomGain = this.ctx.createGain();
    boomOsc.type = 'sine';
    boomOsc.frequency.setValueAtTime(130 + Math.random() * 25, now);
    boomOsc.frequency.exponentialRampToValueAtTime(32, now + 0.38);
    boomGain.gain.setValueAtTime(0.28, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    boomOsc.connect(boomGain);
    boomGain.connect(out);
    boomOsc.start(now);
    boomOsc.stop(now + 0.44);

    // 2. Tiếng bung pháo trên không (Air Burst)
    const burstSrc = this.ctx.createBufferSource();
    burstSrc.buffer = this.noiseBuffer;
    const burstFilter = this.ctx.createBiquadFilter();
    burstFilter.type = 'bandpass';
    burstFilter.Q.setValueAtTime(0.9, now);
    burstFilter.frequency.setValueAtTime(1100, now);
    burstFilter.frequency.exponentialRampToValueAtTime(220, now + 0.35);

    const burstGain = this.ctx.createGain();
    burstGain.gain.setValueAtTime(0.22, now);
    burstGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    burstSrc.connect(burstFilter);
    burstFilter.connect(burstGain);
    burstGain.connect(out);
    burstSrc.start(now);
    burstSrc.stop(now + 0.38);

    // 3. Đuôi nổ lách tách râm ran (Sparkling Crackles)
    const crackleCount = 7 + Math.floor(Math.random() * 5);
    for (let i = 0; i < crackleCount; i++) {
      const delay = 0.14 + Math.random() * 0.62;
      const t = now + delay;
      const crackSrc = this.ctx.createBufferSource();
      crackSrc.buffer = this.noiseBuffer;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2400 + Math.random() * 2600, t);

      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.001, t);
      cGain.gain.linearRampToValueAtTime(0.055 + Math.random() * 0.04, t + 0.006);
      cGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.055);

      crackSrc.connect(hp);
      hp.connect(cGain);
      cGain.connect(out);
      crackSrc.start(t, Math.random() * 0.4, 0.07);
    }
  }

  playPop() {
    if (this.isMuted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.1);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }
}

const sfx = new SoundFX();

export default function CosmicMultiverse({ onBackToHome }) {
  const { coupleData, myRole } = useCouple();

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [passError, setPassError] = useState(false);

  // stage 1: Màn pháo hoa đón năm mới -> stage 2: Mở bao lì xì lời chúc -> stage 3: Không gian 360° ngàn lời chúc
  const [stage, setStage] = useState(1);
  const [fireworkSecondsLeft, setFireworkSecondsLeft] = useState(5);
  const [isLetterOpened, setIsLetterOpened] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [activeModalItem, setActiveModalItem] = useState(null);
  const [isAddWishModalOpen, setIsAddWishModalOpen] = useState(false);
  const [newWishText, setNewWishText] = useState('');

  // Lì xì tạo cho đối phương rút ngay trong màn pháo hoa
  const [isLixiModalOpen, setIsLixiModalOpen] = useState(false);
  const [lixiModalTab, setLixiModalTab] = useState('draw'); // 'draw' | 'create'
  const [lixiTitleInput, setLixiTitleInput] = useState('Lì Xì Đêm Giao Thừa 🧧');
  const [lixiGiftInputs, setLixiGiftInputs] = useState([
    '500.000đ chuyển khoản ngay 💸',
    '200.000đ mua trà sữa & ăn vặt 🧋',
    '100.000đ lộc đầu xuân 🌸',
    '1 cái ôm thật chặt + 1 điều ước 😘',
  ]);
  const [lixiPacks, setLixiPacks] = useState(() => {
    try {
      const saved = localStorage.getItem('heily_firework_lixi');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const lastLixiWriteRef = useRef(0);

  const [customWishes, setCustomWishes] = useState(() => {
    try {
      const saved = localStorage.getItem('heily_custom_wishes');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Đồng bộ lời chúc năm mới qua Firebase Realtime Database
  useEffect(() => {
    syncPullGameState('custom_wishes').then((state) => {
      if (state && Array.isArray(state.items)) {
        setCustomWishes(state.items);
        try {
          localStorage.setItem('heily_custom_wishes', JSON.stringify(state.items));
        } catch (e) {}
      }
    });

    const unsubscribe = subscribeToGame('custom_wishes', (remoteState) => {
      if (remoteState && Array.isArray(remoteState.items)) {
        setCustomWishes(remoteState.items);
        try {
          localStorage.setItem('heily_custom_wishes', JSON.stringify(remoteState.items));
        } catch (e) {}
      }
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const allWishes = [...DEFAULT_WISHES, ...customWishes];

  const containerRef = useRef(null);
  const fireworksCanvasRef = useRef(null);
  const fireworkLauncherRef = useRef(null);
  const canvasRef = useRef(null);
  const threeStateRef = useRef({
    renderer: null,
    scene: null,
    camera: null,
    universeGroup: null,
    interactiveMeshes: [],
    petals: [],
    animId: null,
    isDragging: false,
    prevMousePos: { x: 0, y: 0 },
    targetRotX: 0,
    targetRotY: 0,
    currentRotX: 0,
    currentRotY: 0,
    raycaster: new THREE.Raycaster(),
    mouse: new THREE.Vector2(),
  });

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    if (passInput === '080206') {
      sfx.playChimes();
      setIsAuthenticated(true);
      setPassError(false);
      setStage(1);
      setFireworkSecondsLeft(5);
      confetti({
        particleCount: 70,
        spread: 85,
        origin: { y: 0.6 },
        colors: ['#dc2626', '#facc15', '#fb7185', '#fde047'],
      });
    } else {
      sfx.playPop();
      setPassError(true);
      setPassInput('');
    }
  };

  const toggleSound = () => {
    sfx.isMuted = !isMuted;
    setIsMuted(!isMuted);
  };

  // Đồng bộ bao lì xì pháo hoa 2 chiều qua Firebase + polling dự phòng
  useEffect(() => {
    const applyLixiRemote = (remote) => {
      if (!remote || !Array.isArray(remote.packs)) return;
      if (Date.now() - lastLixiWriteRef.current < 3000) return;
      setLixiPacks(remote.packs);
      try {
        localStorage.setItem('heily_firework_lixi', JSON.stringify(remote.packs));
      } catch {}
    };

    const pullLixi = () => syncPullGameState('firework_lixi').then(applyLixiRemote);
    pullLixi();
    const unsubLixi = subscribeToGame('firework_lixi', applyLixiRemote);
    const poll = setInterval(pullLixi, 5000);
    window.addEventListener('focus', pullLixi);

    return () => {
      if (typeof unsubLixi === 'function') unsubLixi();
      clearInterval(poll);
      window.removeEventListener('focus', pullLixi);
    };
  }, []);

  const boyName = coupleData.boy?.nickname || coupleData.boy?.name || 'Anh';
  const girlName = coupleData.girl?.nickname || coupleData.girl?.name || 'Em';
  const partnerName = myRole === 'girl' ? boyName : girlName;
  const myDisplayName = myRole === 'girl' ? girlName : boyName;
  const letterToName = myRole === 'girl' ? boyName : girlName;
  const letterFromName = myRole === 'girl' ? girlName : boyName;

  const pendingPacksForMe = lixiPacks.filter(
    (p) => p.senderRole !== myRole && typeof p.drawnIndex !== 'number'
  );

  const persistLixiPacks = async (nextPacks) => {
    lastLixiWriteRef.current = Date.now();
    setLixiPacks(nextPacks);
    try {
      localStorage.setItem('heily_firework_lixi', JSON.stringify(nextPacks));
    } catch {}
    await syncPushGameState('firework_lixi', { packs: nextPacks });
  };

  const handleCreateLixiPack = async (e) => {
    e.preventDefault();
    const cleaned = lixiGiftInputs.map((g) => g.trim()).filter(Boolean);
    if (cleaned.length < 2) {
      alert('Nhập ít nhất 2 phần quà / mệnh giá để đối phương rút nhé!');
      return;
    }

    // Xáo trộn vị trí các phần quà trong phong bao trước khi lưu
    const shuffled = [...cleaned];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const newPack = {
      id: `fw_lixi_${Date.now()}`,
      senderRole: myRole,
      senderName: myDisplayName,
      title: lixiTitleInput.trim() || `Lì Xì Gửi ${partnerName} 🧧`,
      gifts: shuffled,
      drawnIndex: null,
      drawnBy: '',
      createdAt: new Date().toISOString(),
    };

    let basePacks = lixiPacks;
    try {
      const latest = await syncPullGameState('firework_lixi');
      if (latest && Array.isArray(latest.packs)) basePacks = latest.packs;
    } catch {}

    const nextPacks = [newPack, ...basePacks.filter((p) => p.id !== newPack.id)].slice(0, 12);
    await persistLixiPacks(nextPacks);
    sfx.playChimes();
    if (fireworkLauncherRef.current) fireworkLauncherRef.current();
    setLixiModalTab('draw');
  };

  const handleDrawLixiEnvelope = async (packId, envIdx) => {
    const targetPack = lixiPacks.find((p) => p.id === packId);
    if (!targetPack || typeof targetPack.drawnIndex === 'number') return;
    if (targetPack.senderRole === myRole) return;

    const nextPacks = lixiPacks.map((p) =>
      p.id === packId
        ? {
            ...p,
            drawnIndex: envIdx,
            drawnBy: myDisplayName,
            drawnAt: new Date().toISOString(),
          }
        : p
    );

    await persistLixiPacks(nextPacks);
    sfx.playChimes();
    if (fireworkLauncherRef.current) fireworkLauncherRef.current();
    confetti({
      particleCount: 80,
      spread: 90,
      origin: { y: 0.55 },
      colors: ['#dc2626', '#facc15', '#fb7185', '#fde047'],
    });
  };

  const handleDeleteLixiPack = async (packId) => {
    const nextPacks = lixiPacks.filter((p) => p.id !== packId);
    await persistLixiPacks(nextPacks);
  };

  // Đếm ngược 5 giây trình diễn pháo hoa mở màn
  useEffect(() => {
    if (!isAuthenticated || stage !== 1) return;
    setFireworkSecondsLeft(5);
    const timer = setInterval(() => {
      setFireworkSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isAuthenticated, stage]);

  // STAGE 1: CANVAS MÀN PHÁO HOA TẾT THỰC TẾ 3D
  useEffect(() => {
    if (!isAuthenticated || stage !== 1 || !fireworksCanvasRef.current || !containerRef.current) {
      return;
    }

    const canvas = fireworksCanvasRef.current;
    const container = containerRef.current;
    let width = (canvas.width = container.clientWidth || window.innerWidth);
    let height = (canvas.height = container.clientHeight || window.innerHeight);

    const fw = createRealFireworksController(canvas, {
      transparentOverlay: false,
      withSkyExtras: true,
      onSound: (type, pan) => {
        if (type === 'launch') sfx.playFireworkLaunch(pan);
        else sfx.playFireworkBurst(pan);
      },
    });

    fireworkLauncherRef.current = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      if (typeof clientX === 'number' && typeof clientY === 'number') {
        fw.launch(clientX - rect.left, clientY - rect.top);
      } else {
        fw.launch();
        setTimeout(() => fw.launch(), 220);
        setTimeout(() => fw.launch(), 440);
      }
    };

    // Bắn loạt pháo hoa chào mừng ngay khi vào màn
    fw.launch(width * 0.28, height * 0.28);
    setTimeout(() => fw.launch(width * 0.72, height * 0.24), 260);
    setTimeout(() => fw.launch(width * 0.5, height * 0.2), 560);

    let frame = 0;
    let animId;

    const render = () => {
      frame++;
      if (frame % 48 === 0) {
        fw.launch();
      }
      fw.step();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    const handleResize = () => {
      if (!containerRef.current || !fireworksCanvasRef.current) return;
      width = fireworksCanvasRef.current.width = containerRef.current.clientWidth || window.innerWidth;
      height = fireworksCanvasRef.current.height = containerRef.current.clientHeight || window.innerHeight;
      fw.resize(width, height);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      fireworkLauncherRef.current = null;
    };
  }, [isAuthenticated, stage]);

  const handleOpenNewYearWishes = () => {
    sfx.playChimes();
    setStage(2);
    setIsLetterOpened(false);
    confetti({
      particleCount: 70,
      spread: 80,
      origin: { y: 0.6 },
      colors: ['#dc2626', '#facc15', '#fb7185', '#fde047'],
    });
  };

  const handleOpenEnvelope = () => {
    if (isLetterOpened) return;
    sfx.playPop();
    setIsLetterOpened(true);

    const waxSeal = document.getElementById('cosmicWaxSeal');
    const flap = document.getElementById('cosmicFlap');
    const letter = document.getElementById('cosmicLetter');

    if (waxSeal) waxSeal.style.opacity = '0';
    if (flap) {
      flap.style.transform = 'rotateX(180deg)';
      flap.style.zIndex = '1';
    }

    setTimeout(() => {
      if (letter) {
        const isMobile = window.innerWidth < 640;
        letter.style.transform = isMobile ? 'translateY(-55px)' : 'translateY(-80px)';
        letter.style.zIndex = '5';
      }
      sfx.playChimes();
      confetti({
        particleCount: 65,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#dc2626', '#facc15', '#fbcfe8', '#fde047'],
      });
    }, 300);
  };

  const transitionToMultiverse = () => {
    sfx.playChimes();

    const count = 180;
    const defaults = { origin: { y: 0.5 } };
    function fire(particleRatio, opts) {
      confetti({ ...defaults, ...opts, particleCount: Math.floor(count * particleRatio) });
    }
    fire(0.25, { spread: 35, startVelocity: 60, colors: ['#dc2626', '#fde047'] });
    fire(0.2, { spread: 70, colors: ['#facc15', '#fb7185'] });
    fire(0.35, { spread: 110, decay: 0.91, scalar: 0.8, colors: ['#ef4444', '#f472b6', '#fef08a'] });
    fire(0.2, { spread: 130, startVelocity: 30, colors: ['#fde047', '#fda4af'] });

    setIsFullscreen(true);
    setStage(3);
  };

  // STAGE 3: THREE.JS KHÔNG GIAN NGÀN LỜI CHÚC NĂM MỚI 360°
  useEffect(() => {
    if (!isAuthenticated || stage !== 3 || !canvasRef.current || !containerRef.current) return;

    const canvas = canvasRef.current;
    const container = containerRef.current;
    const state = threeStateRef.current;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const isMobileViewport = width < 640 || width < height;
    const targetCameraZ = isMobileViewport ? 450 : 380;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, width / height, 1, 3000);
    camera.position.z = targetCameraZ;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const universeGroup = new THREE.Group();
    scene.add(universeGroup);

    state.scene = scene;
    state.camera = camera;
    state.renderer = renderer;
    state.universeGroup = universeGroup;
    state.interactiveMeshes = [];
    state.petals = [];

    gsap.fromTo(camera.position, { z: 1000 }, { z: targetCameraZ, duration: 2.0, ease: 'power3.out' });

    // Bầu trời sao vàng đỏ rực rỡ đêm Tết
    const starCount = 1500;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starPalette = [
      new THREE.Color('#fde047'),
      new THREE.Color('#f43f5e'),
      new THREE.Color('#fb7185'),
      new THREE.Color('#ffffff'),
      new THREE.Color('#ffb3c6'),
    ];

    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 1400;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 1400;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 1400;

      const c = starPalette[Math.floor(Math.random() * starPalette.length)];
      starColors[i * 3] = c.r;
      starColors[i * 3 + 1] = c.g;
      starColors[i * 3 + 2] = c.b;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

    const sCanvas = document.createElement('canvas');
    sCanvas.width = 16;
    sCanvas.height = 16;
    const sctx = sCanvas.getContext('2d');
    const grad = sctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.3, 'rgba(253, 224, 71, 0.75)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 16, 16);
    const starTex = new THREE.CanvasTexture(sCanvas);

    const starMat = new THREE.PointsMaterial({
      size: 5,
      map: starTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const starField = new THREE.Points(starGeo, starMat);
    universeGroup.add(starField);

    DEFAULT_PHOTOS.forEach((photoData, idx) => {
      const pCanvas = document.createElement('canvas');
      pCanvas.width = 512;
      pCanvas.height = 620;
      const pCtx = pCanvas.getContext('2d');

      pCtx.fillStyle = '#fffaf5';
      pCtx.fillRect(0, 0, 512, 620);
      pCtx.strokeStyle = '#eab308';
      pCtx.lineWidth = 8;
      pCtx.strokeRect(6, 6, 500, 608);

      pCtx.fillStyle = '#450a0a';
      pCtx.fillRect(24, 24, 464, 464);

      const pTex = new THREE.CanvasTexture(pCanvas);

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = photoData.url;
      img.onload = () => {
        pCtx.drawImage(img, 24, 24, 464, 464);
        pCtx.fillStyle = '#991b1b';
        pCtx.font = 'bold 34px "Montserrat", sans-serif';
        pCtx.textAlign = 'center';
        pCtx.fillText(photoData.caption, 256, 555);
        pTex.needsUpdate = true;
      };

      const geo = new THREE.PlaneGeometry(48, 58);
      const mat = new THREE.MeshBasicMaterial({ map: pTex, transparent: true });
      const mesh = new THREE.Mesh(geo, mat);

      const phi = Math.acos(-1 + (2 * idx) / DEFAULT_PHOTOS.length);
      const theta = Math.sqrt(DEFAULT_PHOTOS.length * Math.PI) * phi;
      const radius = 180 + (idx % 2) * 30;

      mesh.position.set(
        radius * Math.cos(theta) * Math.sin(phi),
        radius * Math.sin(theta) * Math.sin(phi),
        radius * Math.cos(phi)
      );

      mesh.userData = { type: 'photo', data: photoData };
      state.interactiveMeshes.push(mesh);
      universeGroup.add(mesh);
    });

    const wishesToRender = allWishes;
    wishesToRender.forEach((wishText, idx) => {
      const wCanvas = document.createElement('canvas');
      wCanvas.width = 640;
      wCanvas.height = 220;
      const wCtx = wCanvas.getContext('2d');

      const bgGrad = wCtx.createLinearGradient(0, 0, 640, 220);
      bgGrad.addColorStop(0, '#fff7ed');
      bgGrad.addColorStop(0.5, '#ffe4e6');
      bgGrad.addColorStop(1, '#fef3c7');
      wCtx.fillStyle = bgGrad;

      if (wCtx.roundRect) {
        wCtx.roundRect(10, 10, 620, 200, 30);
      } else {
        wCtx.fillRect(10, 10, 620, 200);
      }
      wCtx.fill();

      wCtx.strokeStyle = '#eab308';
      wCtx.lineWidth = 6;
      wCtx.stroke();

      wCtx.fillStyle = '#dc2626';
      wCtx.font = '28px sans-serif';
      wCtx.fillText('🌸', 36, 56);
      wCtx.fillText('🧧', 575, 56);

      wCtx.fillStyle = '#7f1d1d';
      wCtx.font = 'bold 28px "Montserrat", sans-serif';
      wCtx.textAlign = 'center';

      let line1 = wishText;
      let line2 = '';
      if (wishText.length > 26) {
        const splitIdx = wishText.lastIndexOf(' ', 26);
        if (splitIdx !== -1) {
          line1 = wishText.substring(0, splitIdx);
          line2 = wishText.substring(splitIdx + 1);
        }
      }

      if (line2) {
        wCtx.fillText(line1, 320, 95);
        wCtx.font = 'bold 24px "Montserrat", sans-serif';
        wCtx.fillStyle = '#991b1b';
        wCtx.fillText(line2, 320, 145);
      } else {
        wCtx.fillText(line1, 320, 120);
      }

      const wTex = new THREE.CanvasTexture(wCanvas);
      const geo = new THREE.PlaneGeometry(58, 20);
      const mat = new THREE.MeshBasicMaterial({ map: wTex, transparent: true, opacity: 0.96 });
      const mesh = new THREE.Mesh(geo, mat);

      const phi = Math.acos(-1 + (2 * (idx + 0.5)) / wishesToRender.length);
      const theta = Math.sqrt(wishesToRender.length * Math.PI) * phi + 1.2;
      const radius = 215 + (idx % 3) * 30;

      mesh.position.set(
        radius * Math.cos(theta) * Math.sin(phi),
        radius * Math.sin(theta) * Math.sin(phi),
        radius * Math.cos(phi)
      );

      mesh.userData = { type: 'wish', data: wishText };
      state.interactiveMeshes.push(mesh);
      universeGroup.add(mesh);
    });

    // Cánh hoa đào rơi lơ lửng 3D
    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.bezierCurveTo(6, 10, 10, 18, 0, 26);
    petalShape.bezierCurveTo(-10, 18, -6, 10, 0, 0);

    const petalGeo = new THREE.ShapeGeometry(petalShape, 8);
    const petalMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fda4af'),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });

    for (let i = 0; i < 40; i++) {
      const petal = new THREE.Mesh(petalGeo, petalMat.clone());
      const s = Math.random() * 0.25 + 0.2;
      petal.scale.set(s, s, s);

      petal.position.set(
        (Math.random() - 0.5) * 400,
        Math.random() * 400 - 200,
        (Math.random() - 0.5) * 250
      );

      petal.userData = {
        speedY: Math.random() * 0.8 + 0.3,
        rotX: (Math.random() - 0.5) * 0.02,
        rotY: (Math.random() - 0.5) * 0.02,
      };

      state.petals.push(petal);
      scene.add(petal);
    }

    let isDragging = false;
    let prevMousePos = { x: 0, y: 0 };
    let dragDistance = 0;

    const onStart = (clientX, clientY) => {
      isDragging = true;
      dragDistance = 0;
      prevMousePos = { x: clientX, y: clientY };
    };

    const onMove = (clientX, clientY) => {
      if (!isDragging) return;
      const deltaX = clientX - prevMousePos.x;
      const deltaY = clientY - prevMousePos.y;
      dragDistance += Math.abs(deltaX) + Math.abs(deltaY);

      state.targetRotY += deltaX * 0.005;
      state.targetRotX += deltaY * 0.005;

      prevMousePos = { x: clientX, y: clientY };
    };

    const onEnd = () => {
      isDragging = false;
    };

    const handleMouseDown = (e) => onStart(e.clientX, e.clientY);
    const handleMouseMove = (e) => onMove(e.clientX, e.clientY);
    const handleMouseUp = () => onEnd();

    const handleTouchStart = (e) => {
      if (e.touches.length === 1) {
        onStart(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const handleTouchMove = (e) => {
      if (e.touches.length === 1) {
        onMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const handleTouchEnd = () => onEnd();

    const handleCanvasClick = (e) => {
      if (dragDistance > 10) return;

      const rect = canvas.getBoundingClientRect();
      state.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      state.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      state.raycaster.setFromCamera(state.mouse, camera);
      const intersects = state.raycaster.intersectObjects(state.interactiveMeshes);

      if (intersects.length > 0) {
        const hit = intersects[0].object;
        sfx.playPop();
        setActiveModalItem(hit.userData);
      }
    };

    const handleWheel = (e) => {
      camera.position.z += e.deltaY * 0.25;
      camera.position.z = Math.max(140, Math.min(500, camera.position.z));
    };

    canvas.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd);
    canvas.addEventListener('click', handleCanvasClick);
    canvas.addEventListener('wheel', handleWheel, { passive: true });

    const handleResize = () => {
      if (!containerRef.current || !renderer || !camera) return;
      const w = containerRef.current.clientWidth || window.innerWidth;
      const h = containerRef.current.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const animate = () => {
      state.currentRotX += (state.targetRotX - state.currentRotX) * 0.08;
      state.currentRotY += (state.targetRotY - state.currentRotY) * 0.08;

      if (!isDragging) {
        state.targetRotY += 0.0012;
      }

      universeGroup.rotation.x = state.currentRotX;
      universeGroup.rotation.y = state.currentRotY;

      const invGroupQuat = universeGroup.quaternion.clone().invert();
      const billboardQuat = invGroupQuat.multiply(camera.quaternion);

      for (const mesh of state.interactiveMeshes) {
        mesh.quaternion.copy(billboardQuat);
      }

      for (const petal of state.petals) {
        petal.position.y -= petal.userData.speedY;
        petal.rotation.x += petal.userData.rotX;
        petal.rotation.y += petal.userData.rotY;

        if (petal.position.y < -220) {
          petal.position.y = 220;
          petal.position.x = (Math.random() - 0.5) * 400;
        }
      }

      renderer.render(scene, camera);
      state.animId = requestAnimationFrame(animate);
    };

    state.animId = requestAnimationFrame(animate);

    return () => {
      if (state.animId) cancelAnimationFrame(state.animId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('resize', handleResize);
      if (canvas) {
        canvas.removeEventListener('mousedown', handleMouseDown);
        canvas.removeEventListener('touchstart', handleTouchStart);
        canvas.removeEventListener('click', handleCanvasClick);
        canvas.removeEventListener('wheel', handleWheel);
      }
      renderer.dispose();
    };
  }, [isAuthenticated, stage, allWishes.length]);

  const handleBurstMultiverse = () => {
    sfx.playChimes();
    sfx.playFireworkBurst();
    confetti({
      particleCount: 100,
      spread: 95,
      origin: { y: 0.6 },
      colors: ['#dc2626', '#facc15', '#fb7185', '#fde047'],
    });
  };

  const handleSaveCustomWish = (e) => {
    e.preventDefault();
    if (!newWishText.trim()) return;

    const trimmed = newWishText.trim();
    const updated = [...customWishes, trimmed];
    setCustomWishes(updated);
    try {
      localStorage.setItem('heily_custom_wishes', JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
    syncPushGameState('custom_wishes', { items: updated });

    setNewWishText('');
    setIsAddWishModalOpen(false);
    sfx.playChimes();

    confetti({
      particleCount: 65,
      spread: 75,
      origin: { y: 0.5 },
      colors: ['#dc2626', '#facc15', '#fde047'],
    });
  };

  const handleReplay = () => {
    setStage(1);
    setFireworkSecondsLeft(5);
    setIsLetterOpened(false);
    setIsFullscreen(false);
  };

  const isActualFullscreen = isFullscreen || stage === 3;

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden select-none transition-all duration-300 rounded-2xl sm:rounded-3xl ${
        isActualFullscreen
          ? 'fixed inset-0 z-50 bg-[#12020a] min-h-[100dvh] w-screen h-[100dvh]'
          : 'h-[calc(100vh-140px)] sm:h-[490px] max-h-[540px] min-h-[370px] bg-gradient-to-b from-[#3b0714] via-[#1c030c] to-[#0c0106] border border-amber-400/45 shadow-2xl my-1'
      }`}
      style={{
        background: 'radial-gradient(circle at center, #450a18 0%, #1c030c 55%, #0a0105 100%)',
      }}
    >
      {/* MÀN HÌNH NHẬP MẬT KHẨU */}
      {!isAuthenticated && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center p-4 bg-[#14020a]/95 backdrop-blur-md animate-in fade-in duration-500">
          <div className="w-full max-w-xs bg-gradient-to-b from-[#450a18] to-[#1a030b] border border-amber-400/50 rounded-3xl p-6 shadow-2xl text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-red-950/90 border border-amber-400/60 flex items-center justify-center mb-3 shadow-[0_0_18px_rgba(250,204,21,0.4)]">
              <Lock className="w-6 h-6 text-amber-300 animate-pulse" />
            </div>

            <h3 className="text-sm sm:text-base font-serif font-bold text-amber-100 mb-1">
              Pháo Hoa &amp; Lời Chúc Tết 🎆🧧
            </h3>
            <p className="text-[10px] sm:text-xs text-rose-200/80 mb-4">
              Nhập mã khóa bí mật để ngắm pháo hoa và mở lời chúc sang năm mới nhé!
            </p>

            <form onSubmit={handleLoginSubmit} className="flex flex-col gap-3">
              <div className="relative">
                <input
                  type="password"
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  placeholder="Nhập mã 6 số"
                  maxLength={6}
                  autoFocus
                  className="w-full bg-red-950/70 border border-amber-400/45 rounded-xl px-3 py-2 text-center tracking-widest text-amber-100 text-sm placeholder-rose-300/40 focus:outline-none focus:border-amber-300 transition"
                  required
                />
              </div>

              {passError && (
                <p className="text-[10px] text-amber-300 font-medium animate-bounce">
                  ❌ Mật khẩu chưa đúng, thử lại nha!
                </p>
              )}

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white text-xs font-semibold shadow-lg transition active:scale-95 cursor-pointer border border-amber-200/50"
              >
                <KeyRound className="w-3.5 h-3.5 text-yellow-200" />
                <span>Mở Màn Pháo Hoa</span>
              </button>
            </form>

            {onBackToHome && (
              <button
                onClick={onBackToHome}
                className="mt-3 text-[10px] text-amber-200/70 hover:text-amber-100 transition underline cursor-pointer"
              >
                Quay lại trang chủ
              </button>
            )}
          </div>
        </div>
      )}

      {/* NỘI DUNG CHÍNH SAU KHI MỞ KHÓA */}
      {isAuthenticated && (
        <>
          <canvas
            ref={canvasRef}
            className={`absolute inset-0 w-full h-full z-10 cursor-grab active:cursor-grabbing ${
              stage === 3 ? 'block' : 'hidden'
            }`}
          />

          {/* Top Header / Bar */}
          <div className="absolute top-0 left-0 right-0 z-40 px-3 py-2 flex items-center justify-between pointer-events-auto">
            <div className="flex items-center gap-1.5">
              <div className="w-6 h-6 rounded-full border border-amber-400/50 flex items-center justify-center bg-red-950/75 backdrop-blur-md shadow-lg text-amber-300">
                <Sparkles className="w-3 h-3 text-amber-300" />
              </div>
              <div>
                <h2 className="text-[10px] sm:text-xs tracking-[0.12em] uppercase text-amber-200 font-cinzel font-bold">
                  Tết Đôi Ta 🎆
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={toggleSound}
                className="flex items-center gap-1 px-2 py-1 rounded-full bg-red-950/75 border border-amber-400/35 hover:bg-white/15 transition shadow-lg text-[9px] sm:text-xs text-amber-100 cursor-pointer"
                title={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              >
                {isMuted ? (
                  <VolumeX className="w-3 h-3 text-rose-300" />
                ) : (
                  <Volume2 className="w-3 h-3 text-amber-300 animate-pulse" />
                )}
                <span className="hidden sm:inline">{isMuted ? 'Tắt' : 'Bật'}</span>
              </button>

              <button
                onClick={() => setIsFullscreen(!isActualFullscreen)}
                className="p-1.5 rounded-full bg-red-950/75 border border-amber-400/35 hover:bg-white/15 transition shadow-lg text-amber-200 cursor-pointer"
                title={isActualFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
              >
                {isActualFullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
              </button>

              {onBackToHome && (
                <button
                  onClick={() => {
                    setIsFullscreen(false);
                    onBackToHome();
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white border border-amber-300/60 shadow-lg text-[9px] sm:text-xs font-semibold transition active:scale-95 cursor-pointer"
                  title="Thoát khỏi trang"
                >
                  <X className="w-3 h-3" />
                  <span>Thoát</span>
                </button>
              )}
            </div>
          </div>

          {/* STAGE 1: MÀN PHÁO HOA ĐÓN NĂM MỚI */}
          {stage === 1 && (
            <div className="relative z-30 h-full w-full flex flex-col items-center justify-between px-3 pt-12 pb-4 animate-in fade-in duration-500">
              <canvas
                ref={fireworksCanvasRef}
                onClick={(e) => {
                  if (fireworkLauncherRef.current) {
                    fireworkLauncherRef.current(e.clientX, e.clientY);
                  }
                }}
                className="absolute inset-0 w-full h-full z-10 cursor-crosshair"
              />

              <div className="relative z-20 text-center pointer-events-none mt-2">
                <h3 className="text-lg sm:text-2xl font-serif italic gold-glow text-amber-100">
                  🎆 Chúc Mừng Năm Mới 🎆
                </h3>
              </div>

              <div className="relative z-20 flex flex-col items-center gap-2">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fireworkLauncherRef.current && fireworkLauncherRef.current()}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-950/80 hover:bg-red-900/90 text-amber-200 border border-amber-400/45 text-xs font-semibold shadow-lg transition cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5 text-amber-300" />
                    <span>Pháo Hoa 🎆</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLixiModalTab(pendingPacksForMe.length > 0 ? 'draw' : 'create');
                      setIsLixiModalOpen(true);
                    }}
                    className={`relative flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-r from-amber-600 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-red-950 border border-yellow-200/80 text-xs font-bold shadow-lg transition cursor-pointer ${
                      pendingPacksForMe.length > 0 ? 'ring-2 ring-yellow-300 animate-pulse' : ''
                    }`}
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>
                      Lì Xì{pendingPacksForMe.length > 0 ? ` (${pendingPacksForMe.length})` : ''}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenNewYearWishes}
                    className={`flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 text-white text-xs sm:text-sm font-bold shadow-2xl border border-amber-200/70 transition cursor-pointer ${
                      fireworkSecondsLeft === 0 ? 'animate-bounce scale-105' : 'hover:scale-105'
                    }`}
                  >
                    <span>🧧 Mở Lời Chúc</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STAGE 2: MỞ BAO LÌ XÌ LỜI CHÚC SANG NĂM MỚI */}
          {stage === 2 && (
            <div className="relative z-30 flex flex-col items-center justify-center h-full px-2 pt-10 pb-3 animate-in fade-in duration-700">
              <div className="text-center mb-1">
                <h3 className="text-sm sm:text-xl font-serif italic gold-glow text-amber-100">
                  🧧 Gửi {letterToName}
                </h3>
              </div>

              <div
                onClick={handleOpenEnvelope}
                className="envelope-wrapper my-1 animate-float cursor-pointer hover:scale-105 transition-transform scale-[0.68] sm:scale-85"
              >
                <div className="cosmic-envelope" id="cosmicEnvelope">
                  <div className="flap" id="cosmicFlap"></div>
                  <div className="cosmic-wax-seal" id="cosmicWaxSeal">
                    <span className="text-base sm:text-lg font-bold">福</span>
                  </div>
                  <div className="pocket"></div>
                  <div className="cosmic-letter flex flex-col justify-between" id="cosmicLetter">
                    <div>
                      <div className="flex items-center justify-between border-b border-red-200 pb-0.5 mb-1">
                        <span className="text-[8px] sm:text-[10px] tracking-widest text-red-800 font-cinzel uppercase font-semibold">
                          Gửi {letterToName}
                        </span>
                        <span className="text-[8px] sm:text-[10px] text-red-600 font-serif italic">
                          From {letterFromName}
                        </span>
                      </div>
                      <p className="font-handwriting text-xs sm:text-base text-red-950 font-bold leading-snug">
                        &ldquo;Chúc mừng năm mới! Chúc em sang năm mới thật nhiều sức khỏe, bình an, vạn sự như ý và luôn rạng rỡ như hoa đào ngày xuân. Mong năm mới hai đứa mình mãi bên nhau thật hạnh phúc! 🌸🧧🎆&rdquo;
                      </p>
                    </div>
                    <div className="text-right text-[8px] sm:text-[10px] text-red-700 italic font-medium flex items-center justify-end gap-1">
                      <span>{isLetterOpened ? 'Xuân sum vầy bên nhau ❤️' : 'Chạm vào bao lì xì để mở'}</span>
                      <ArrowRight className="w-2.5 h-2.5 inline ml-0.5" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                {!isLetterOpened ? (
                  <button
                    onClick={handleOpenEnvelope}
                    className="flex items-center gap-1.5 text-amber-100 text-xs bg-gradient-to-r from-red-600 to-amber-500 px-4 py-1.5 rounded-full border border-amber-300/60 shadow-lg hover:scale-105 transition cursor-pointer font-semibold"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-yellow-200" />
                    <span>Chạm Mở Bao Lì Xì Lời Chúc 🧧</span>
                  </button>
                ) : (
                  <button
                    onClick={transitionToMultiverse}
                    className="flex items-center gap-1.5 px-5 py-1.5 rounded-full bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 hover:opacity-95 text-white font-semibold text-xs shadow-2xl border border-yellow-300/70 cursor-pointer animate-pulse"
                  >
                    <Compass className="w-3.5 h-3.5 text-yellow-200" />
                    <span>Khám Phá Ngàn Lời Chúc Năm Mới 360°</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* STAGE 3: UI OVERLAYS FOR 3D NEW YEAR WISHES */}
          {stage === 3 && (
            <div className="absolute bottom-2 left-0 right-0 z-30 flex flex-col items-center pointer-events-none px-3">
              <div className="bg-red-950/80 backdrop-blur-md border border-amber-400/40 px-3 py-1 rounded-full shadow-2xl flex items-center gap-2 pointer-events-auto">
                <button
                  onClick={handleBurstMultiverse}
                  className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-600 hover:bg-red-500 text-white text-[9px] sm:text-xs font-semibold shadow transition cursor-pointer"
                >
                  <Sparkles className="w-2.5 h-2.5 text-yellow-300" />
                  <span>Pháo Hoa 🎆</span>
                </button>

                <button
                  onClick={() => setIsAddWishModalOpen(true)}
                  className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-600 hover:bg-amber-500 text-white text-[9px] sm:text-xs font-semibold shadow transition cursor-pointer"
                >
                  <Plus className="w-2.5 h-2.5" />
                  <span>Gửi Chúc Tết 🧧</span>
                </button>

                <button
                  onClick={handleReplay}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-amber-200 text-[9px] sm:text-xs transition cursor-pointer"
                  title="Xem lại màn pháo hoa"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span className="hidden sm:inline">Xem Pháo Hoa Lại</span>
                </button>
              </div>
              <p className="text-[7px] sm:text-[8px] text-amber-200/75 mt-1 text-center drop-shadow">
                💡 Vuốt xoay 360° • Cuộn phóng to/thu nhỏ • Chạm thẻ để đọc lời chúc năm mới
              </p>
            </div>
          )}

          {/* MODAL: VIEW PHOTO OR WISH DETAIL */}
          {activeModalItem && (
            <div className="absolute inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
              <div className="relative w-full max-w-xs max-h-[90vh] overflow-y-auto bg-gradient-to-b from-[#450a18] to-[#1a030b] border border-amber-400/60 rounded-3xl p-4 shadow-2xl text-center my-auto">
                <button
                  onClick={() => setActiveModalItem(null)}
                  className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-red-950/90 hover:bg-red-900 text-amber-200 border border-amber-400/40 transition cursor-pointer shadow-lg"
                >
                  <X className="w-3.5 h-3.5" />
                </button>

                {activeModalItem.type === 'photo' ? (
                  <div className="flex flex-col items-center pt-1">
                    <div className="w-full bg-white p-2.5 rounded-2xl shadow-2xl border border-amber-300 mb-3 transform rotate-1">
                      <div className="aspect-square bg-red-950 rounded-xl overflow-hidden mb-1.5 shadow-inner">
                        <img src={activeModalItem.data.url} alt="" className="w-full h-full object-cover" />
                      </div>
                      <p className="font-sans text-sm sm:text-base text-red-950 font-bold">
                        {activeModalItem.data.caption}
                      </p>
                    </div>
                    <p className="text-[10px] text-amber-200 italic px-2">
                      Xuân mới rạng rỡ bên nhau 💕🌸
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center py-3 px-1">
                    <div className="w-9 h-9 rounded-full bg-red-900/70 border border-amber-400/50 flex items-center justify-center mb-2 shadow-lg">
                      <Heart className="w-4 h-4 text-amber-300 fill-red-500 animate-pulse" />
                    </div>
                    <h4 className="text-[9px] uppercase tracking-[0.2em] text-amber-300 font-cinzel mb-1.5">
                      Lời Chúc Sang Năm Mới 🧧
                    </h4>
                    <p className="text-xs sm:text-sm font-serif text-amber-50 leading-relaxed italic px-2 mb-3">
                      &ldquo;{activeModalItem.data}&rdquo;
                    </p>
                    <div className="w-10 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent"></div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MODAL: TẠO & RÚT LÌ XÌ CHO ĐỐI PHƯƠNG TRONG MÀN PHÁO HOA */}
          {isLixiModalOpen && (
            <div className="absolute inset-0 z-50 flex items-center justify-center p-3 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
              <div className="relative w-full max-w-md max-h-[86vh] flex flex-col bg-gradient-to-b from-[#450a18] to-[#1a030b] border border-amber-400/60 rounded-3xl shadow-2xl overflow-hidden text-amber-50">
                <div className="px-4 py-3 bg-red-950/80 border-b border-amber-400/30 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2">
                    <Gift className="w-4 h-4 text-yellow-300" />
                    <h3 className="text-xs sm:text-sm font-serif font-bold text-amber-100">
                      Lì Xì Đón Pháo Hoa 🧧
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsLixiModalOpen(false)}
                    className="p-1.5 rounded-full bg-red-900/80 hover:bg-red-800 text-amber-200 border border-amber-400/40 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Chuyển tab Rút / Tạo Lì Xì */}
                <div className="px-4 py-2 bg-red-950/40 border-b border-amber-400/20 flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setLixiModalTab('draw')}
                    className={`flex-1 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      lixiModalTab === 'draw'
                        ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-red-950 shadow'
                        : 'bg-white/10 text-amber-200 hover:bg-white/15'
                    }`}
                  >
                    🎁 Rút Lì Xì ({pendingPacksForMe.length} mới)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLixiModalTab('create')}
                    className={`flex-1 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      lixiModalTab === 'create'
                        ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow'
                        : 'bg-white/10 text-amber-200 hover:bg-white/15'
                    }`}
                  >
                    ✍️ Tạo Cho {partnerName}
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
                  {lixiModalTab === 'draw' ? (
                    lixiPacks.length === 0 ? (
                      <div className="text-center py-6 space-y-3">
                        <div className="text-4xl">🧧🎆</div>
                        <p className="text-xs text-amber-200/80">
                          Chưa có bao lì xì nào. Tạo ngay 1 bộ lì xì bất ngờ gửi {partnerName} rút nhé!
                        </p>
                        <button
                          type="button"
                          onClick={() => setLixiModalTab('create')}
                          className="px-5 py-2 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 text-red-950 text-xs font-bold shadow cursor-pointer"
                        >
                          ✍️ Tạo Lì Xì Ngay
                        </button>
                      </div>
                    ) : (
                      lixiPacks.map((pack) => {
                        const isMine = pack.senderRole === myRole;
                        const isDrawn = typeof pack.drawnIndex === 'number';
                        return (
                          <div
                            key={pack.id}
                            className="p-3 rounded-2xl bg-red-950/65 border border-amber-400/35 space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-xs font-bold text-yellow-300">{pack.title}</div>
                                <div className="text-[10px] text-amber-200/75">
                                  Từ {pack.senderName} •{' '}
                                  {isDrawn
                                    ? `✅ ${pack.drawnBy || 'Đã'} rút trúng: "${pack.gifts[pack.drawnIndex]}"`
                                    : isMine
                                    ? `⏳ Đang chờ ${partnerName} chọn 1 bao...`
                                    : '👉 Chọn 1 phong bao bên dưới để rút!'}
                                </div>
                              </div>
                              {isMine && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteLixiPack(pack.id)}
                                  className="p-1 text-rose-300/70 hover:text-rose-200 cursor-pointer"
                                  title="Xóa bộ lì xì này"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {pack.gifts.map((giftText, envIdx) => {
                                const pickedThis = isDrawn && pack.drawnIndex === envIdx;
                                const canDraw = !isDrawn && !isMine;
                                const showContent = isDrawn || isMine;

                                return (
                                  <button
                                    key={`${pack.id}-${envIdx}`}
                                    type="button"
                                    disabled={!canDraw}
                                    onClick={() => handleDrawLixiEnvelope(pack.id, envIdx)}
                                    className={`p-2.5 rounded-xl border text-center transition min-h-[76px] flex flex-col items-center justify-center gap-1 ${
                                      pickedThis
                                        ? 'bg-gradient-to-br from-yellow-400 to-amber-500 border-yellow-100 text-red-950 font-bold shadow-lg scale-[1.02]'
                                        : isDrawn
                                        ? 'bg-red-950/50 border-amber-400/20 text-amber-200/60'
                                        : canDraw
                                        ? 'bg-gradient-to-b from-red-600 to-red-800 border-amber-300/80 text-yellow-200 hover:scale-105 hover:border-yellow-200 shadow-md cursor-pointer'
                                        : 'bg-red-900/40 border-amber-400/25 text-amber-100/85 cursor-default'
                                    }`}
                                  >
                                    <span className="text-xl leading-none">
                                      {pickedThis ? '🎉' : showContent ? '✉️' : '🧧'}
                                    </span>
                                    <span className="text-[11px] leading-snug line-clamp-2">
                                      {showContent ? giftText : `Bao #${envIdx + 1}`}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })
                    )
                  ) : (
                    <form onSubmit={handleCreateLixiPack} className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-amber-200 mb-1">
                          Tiêu đề phong bao
                        </label>
                        <input
                          type="text"
                          value={lixiTitleInput}
                          onChange={(e) => setLixiTitleInput(e.target.value)}
                          maxLength={50}
                          className="w-full px-3 py-2 rounded-xl bg-red-950/80 border border-amber-400/40 text-xs text-amber-50 focus:outline-none focus:border-yellow-300"
                          placeholder="Ví dụ: Lì xì Giao Thừa cho em..."
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-amber-200">
                            Các bao bí mật ({lixiGiftInputs.length} bao)
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setLixiGiftInputs([
                                  '500.000đ chuyển khoản ngay 💸',
                                  '200.000đ trà sữa & ăn vặt 🧋',
                                  '100.000đ lấy hên đầu năm 🌸',
                                  '1 buổi hẹn hò đi ăn thả ga 🍲',
                                ])
                              }
                              className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-amber-200 cursor-pointer"
                            >
                              Gợi ý tiền + quà
                            </button>
                            {lixiGiftInputs.length < 6 && (
                              <button
                                type="button"
                                onClick={() => setLixiGiftInputs((prev) => [...prev, ''])}
                                className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/30 hover:bg-amber-500/50 text-yellow-200 cursor-pointer"
                              >
                                + Thêm bao
                              </button>
                            )}
                          </div>
                        </div>

                        {lixiGiftInputs.map((val, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <span className="text-xs w-5 text-center">🧧</span>
                            <input
                              type="text"
                              value={val}
                              onChange={(e) => {
                                const next = [...lixiGiftInputs];
                                next[idx] = e.target.value;
                                setLixiGiftInputs(next);
                              }}
                              placeholder={`Nội dung bao #${idx + 1} (tiền / quà / điều ước...)`}
                              maxLength={60}
                              className="flex-1 px-2.5 py-1.5 rounded-xl bg-red-950/80 border border-amber-400/35 text-xs text-amber-50 focus:outline-none focus:border-yellow-300"
                            />
                            {lixiGiftInputs.length > 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLixiGiftInputs((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="p-1 text-rose-300/75 hover:text-rose-200 cursor-pointer"
                                title="Bỏ bao này"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-red-950 text-xs font-bold shadow-lg hover:scale-[1.01] transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Gửi Lì Xì Cho {partnerName} Rút 🧧</span>
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* MODAL: ADD CUSTOM NEW YEAR WISH */}
          {isAddWishModalOpen && (
            <div className="absolute inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
              <div className="relative w-full max-w-xs bg-gradient-to-b from-[#450a18] to-[#1a030b] border border-amber-400/60 rounded-3xl p-4 shadow-2xl my-auto">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                    <h3 className="text-xs font-serif font-bold text-amber-100">
                      Gửi Lời Chúc Năm Mới 🧧
                    </h3>
                  </div>
                  <button
                    onClick={() => setIsAddWishModalOpen(false)}
                    className="p-1.5 rounded-full bg-red-950/90 hover:bg-red-900 text-amber-200 border border-amber-400/40 transition cursor-pointer shadow-lg"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                <form onSubmit={handleSaveCustomWish}>
                  <textarea
                    value={newWishText}
                    onChange={(e) => setNewWishText(e.target.value)}
                    placeholder="Nhập lời chúc sang năm mới ngọt ngào gửi người yêu..."
                    rows={3}
                    className="w-full bg-red-950/70 border border-amber-400/40 rounded-xl p-2.5 text-amber-50 text-xs placeholder-rose-300/50 focus:outline-none focus:border-amber-300 resize-none mb-2.5"
                    maxLength={120}
                    required
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-amber-200/70">
                      {120 - newWishText.length} ký tự
                    </span>
                    <button
                      type="submit"
                      className="flex items-center gap-1 px-4 py-1.5 rounded-full bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white text-[11px] font-semibold shadow-lg transition cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>Gửi Lời Chúc</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
