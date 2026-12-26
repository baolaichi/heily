/**
 * Engine pháo hoa 3D-projected chuẩn ngoài đời thật (Chrysanthemum, Willow, Peony, Crackle, Heart)
 * với đuôi lửa phát sáng (additive glow), tia tàn than rơi trọng lực và âm thanh Web Audio đa tầng.
 */

const SHELL_PALETTES = [
  ['#fff7ed', '#fde047', '#f59e0b'], // Vàng đồng hoàng gia (Willow Gold)
  ['#fff1f2', '#fb7185', '#e11d48'], // Hoa đào hồng đỏ
  ['#f0f9ff', '#38bdf8', '#2563eb'], // Xanh lam ngọc bích
  ['#faf5ff', '#d8b4fe', '#9333ea'], // Tím ngân hà
  ['#f0fdf4', '#4ade80', '#16a34a'], // Lục bảo rực rỡ
  ['#fffbeb', '#fbbf24', '#dc2626'], // Đỏ vàng song tâm Tết
];

let sharedFwAudioCtx = null;
let sharedNoiseBuf = null;

function ensureFwAudio() {
  try {
    if (!sharedFwAudioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      sharedFwAudioCtx = new AudioCtx();
    }
    if (sharedFwAudioCtx.state === 'suspended') {
      sharedFwAudioCtx.resume().catch(() => {});
    }
    if (!sharedNoiseBuf && sharedFwAudioCtx) {
      const len = sharedFwAudioCtx.sampleRate * 1.5;
      sharedNoiseBuf = sharedFwAudioCtx.createBuffer(1, len, sharedFwAudioCtx.sampleRate);
      const data = sharedNoiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return sharedFwAudioCtx;
  } catch {
    return null;
  }
}

export function playRealFireworkSound(type = 'burst', pan = 0, isMuted = false) {
  if (isMuted) return;
  const ctx = ensureFwAudio();
  if (!ctx || !sharedNoiseBuf) return;

  try {
    const now = ctx.currentTime;
    const out = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.destination;
    if (out !== ctx.destination) {
      out.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      out.connect(ctx.destination);
    }

    if (type === 'launch') {
      const src = ctx.createBufferSource();
      src.buffer = sharedNoiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(5, now);
      filter.frequency.setValueAtTime(380, now);
      filter.frequency.exponentialRampToValueAtTime(2100, now + 0.42);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.048, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      src.connect(filter);
      filter.connect(g);
      g.connect(out);
      src.start(now);
      src.stop(now + 0.47);
      return;
    }

    // 1. Bass nổ trầm chấn động (Low-end thump)
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118 + Math.random() * 28, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.44);
    subG.gain.setValueAtTime(0.28, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    sub.connect(subG);
    subG.connect(out);
    sub.start(now);
    sub.stop(now + 0.5);

    // 2. Tiếng xé khí nén bung vỏ đạn (Air punch)
    const burst = ctx.createBufferSource();
    burst.buffer = sharedNoiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1900, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.42);
    const bG = ctx.createGain();
    bG.gain.setValueAtTime(0.24, now);
    bG.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    burst.connect(lp);
    lp.connect(bG);
    bG.connect(out);
    burst.start(now);
    burst.stop(now + 0.46);

    // 3. Tiếng hạt nổ lách tách râm ran (Sparkling crackle cascade)
    const crackles = 8 + Math.floor(Math.random() * 7);
    for (let i = 0; i < crackles; i++) {
      const dt = 0.16 + Math.random() * 0.72;
      const t = now + dt;
      const cs = ctx.createBufferSource();
      cs.buffer = sharedNoiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2600 + Math.random() * 2400, t);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(0.04 + Math.random() * 0.035, t + 0.005);
      cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.048);
      cs.connect(hp);
      hp.connect(cg);
      cg.connect(out);
      cs.start(t, Math.random() * 0.5, 0.06);
    }
  } catch {}
}

/**
 * Gắn hệ thống pháo hoa thực tế lên 1 HTMLCanvasElement.
 * @param {HTMLCanvasElement} canvas
 * @param {Object} opts
 * @param {boolean} opts.transparentOverlay - true nếu vẽ đè lên nền sáng (Vườn Đào), false nếu nền đêm tối
 * @param {() => number} opts.getWidth
 * @param {() => number} opts.getHeight
 * @param {(type: 'launch'|'burst', pan: number) => void} [opts.onSound]
 * @param {boolean} [opts.withSkyExtras] - vẽ sao & cánh đào bay nhẹ cho màn đêm
 */
export function createRealFireworksController(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { launch: () => {}, burstDirect: () => {}, step: () => {}, resize: () => {} };

  const transparentOverlay = Boolean(opts.transparentOverlay);
  const withSkyExtras = Boolean(opts.withSkyExtras);

  let width = canvas.width;
  let height = canvas.height;

  const rockets = [];
  const sparks = [];
  const flashes = [];

  const stars = withSkyExtras
    ? Array.from({ length: 85 }, () => ({
        x: Math.random() * Math.max(400, width),
        y: Math.random() * Math.max(300, height) * 0.78,
        r: Math.random() * 1.5 + 0.4,
        phase: Math.random() * Math.PI * 2,
      }))
    : [];

  const petals = withSkyExtras
    ? Array.from({ length: 18 }, () => ({
        x: Math.random() * Math.max(400, width),
        y: Math.random() * Math.max(300, height),
        vy: 0.5 + Math.random() * 0.75,
        vx: -0.35 + Math.random() * 0.7,
        r: 2.8 + Math.random() * 2.5,
        angle: Math.random() * Math.PI * 2,
      }))
    : [];

  const emitSound = (type, x) => {
    const pan = width > 0 ? (x / width) * 2 - 1 : 0;
    if (opts.onSound) opts.onSound(type, pan);
    else playRealFireworkSound(type, pan, false);
  };

  const spawnBurst = (x, y, preferredShell = null) => {
    emitSound('burst', x);
    const pal = SHELL_PALETTES[Math.floor(Math.random() * SHELL_PALETTES.length)];
    const coreColor = pal[0];
    const midColor = pal[1];
    const tailColor = pal[2];

    const shellTypes = ['chrysanthemum', 'willow', 'peony', 'crackle', 'heart'];
    const shell = preferredShell || shellTypes[Math.floor(Math.random() * shellTypes.length)];

    flashes.push({
      x,
      y,
      radius: shell === 'willow' ? 95 : 80,
      alpha: 0.55,
      color: midColor,
    });

    const isWillow = shell === 'willow';
    const isHeart = shell === 'heart';
    const isPeony = shell === 'peony';
    const isCrackle = shell === 'crackle';

    const count = isHeart ? 56 : isWillow ? 68 : 82;
    const baseSpeed = Math.min(width, height) * (transparentOverlay ? 0.0085 : 0.0115);
    const power = Math.max(2.6, Math.min(6.4, baseSpeed));

    for (let i = 0; i < count; i++) {
      let vx;
      let vy;
      let depthScale = 1;

      if (isHeart) {
        // Phương trình trái tim 3D mềm mại nghiêng nhẹ
        const t = (Math.PI * 2 * i) / count;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        const jitter = 0.94 + Math.random() * 0.12;
        vx = (hx / 16) * power * 0.85 * jitter;
        vy = (hy / 16) * power * 0.85 * jitter;
      } else {
        // Phân bố cầu 3D Fibonacci/uniform chiếu 2D -> hình cầu pháo hoa sâu tự nhiên!
        const z = 1 - ((i + 0.5) / count) * 2;
        const radiusAtZ = Math.sqrt(Math.max(0, 1 - z * z));
        const goldenAngle = i * 2.399963 + Math.random() * 0.12;
        const radialSpread =
          shell === 'chrysanthemum'
            ? power * (0.88 + Math.random() * 0.24)
            : power * (0.45 + Math.random() * 0.65);

        vx = Math.cos(goldenAngle) * radiusAtZ * radialSpread;
        vy = Math.sin(goldenAngle) * radiusAtZ * radialSpread * 0.92;
        // Độ sâu z tạo hiệu ứng tiền cảnh/hậu cảnh thật
        depthScale = 0.72 + (z + 1) * 0.28;
      }

      sparks.push({
        x,
        y,
        vx,
        vy,
        trail: [],
        maxTrail: isWillow ? 11 : shell === 'chrysanthemum' ? 8 : 5,
        alpha: 1,
        decay: isWillow ? 0.0085 + Math.random() * 0.005 : 0.013 + Math.random() * 0.009,
        gravity: isWillow ? 0.068 : 0.048,
        drag: isWillow ? 0.955 : 0.968,
        coreColor,
        color: midColor,
        tailColor,
        size: (isWillow ? 2.1 : 2.3) * depthScale,
        twinkle: isCrackle || Math.random() < 0.35,
        canCrackle: isCrackle && Math.random() < 0.45,
        crackled: false,
      });
    }

    // Vòng nhụy tâm (Double Pistil Peony)
    if (isPeony || shell === 'chrysanthemum') {
      const altPal = SHELL_PALETTES[(SHELL_PALETTES.indexOf(pal) + 2) % SHELL_PALETTES.length];
      for (let i = 0; i < 28; i++) {
        const ang = (Math.PI * 2 * i) / 28 + Math.random() * 0.15;
        const sp = power * (0.38 + Math.random() * 0.14);
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          trail: [],
          maxTrail: 5,
          alpha: 1,
          decay: 0.02 + Math.random() * 0.008,
          gravity: 0.04,
          drag: 0.962,
          coreColor: '#ffffff',
          color: altPal[1],
          tailColor: altPal[2],
          size: 1.8,
          twinkle: true,
          canCrackle: false,
          crackled: false,
        });
      }
    }
  };

  const launch = (targetX = null, targetY = null) => {
    if (!width || !height) return;
    const startX = width * (0.22 + Math.random() * 0.56);
    const destX = typeof targetX === 'number' ? targetX : width * (0.16 + Math.random() * 0.68);
    const destY = typeof targetY === 'number' ? targetY : height * (0.14 + Math.random() * 0.34);

    // Tính vận tốc phóng vật lý để vút nhanh rồi chậm dần ngay đỉnh nổ
    const flightFrames = 26 + Math.floor(Math.random() * 10);
    const gRocket = 0.14;
    const vx = (destX - startX) / flightFrames;
    const vy = (destY - (height + 4) - 0.5 * gRocket * flightFrames * flightFrames) / flightFrames;

    emitSound('launch', startX);
    rockets.push({
      x: startX,
      y: height + 4,
      vx,
      vy,
      gravity: gRocket,
      framesLeft: flightFrames,
      trail: [],
      pal: SHELL_PALETTES[Math.floor(Math.random() * SHELL_PALETTES.length)],
    });
  };

  const resize = (newW, newH) => {
    width = newW;
    height = newH;
    stars.forEach((s) => {
      s.x = Math.random() * width;
      s.y = Math.random() * height * 0.78;
    });
  };

  let frame = 0;

  const step = () => {
    frame++;
    if (transparentOverlay) {
      // Làm mờ dần vệt sáng cũ mà vẫn giữ nền sáng trong suốt
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(14, 3, 12, 0.24)';
      ctx.fillRect(0, 0, width, height);
    }

    if (withSkyExtras) {
      for (const s of stars) {
        const a = 0.3 + 0.55 * Math.abs(Math.sin(frame * 0.025 + s.phase));
        ctx.fillStyle = `rgba(254, 240, 138, ${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const p of petals) {
        p.y += p.vy;
        p.x += p.vx + Math.sin(frame * 0.02 + p.angle) * 0.35;
        if (p.y > height + 10) {
          p.y = -10;
          p.x = Math.random() * width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(frame * 0.02 + p.angle);
        ctx.fillStyle = 'rgba(249, 168, 212, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r, p.r * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Ánh lóe sáng trên bầu trời khi pháo nổ
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      const grad = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, f.radius);
      grad.addColorStop(0, `rgba(255, 255, 255, ${f.alpha * 0.75})`);
      grad.addColorStop(0.35, f.color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();

      f.alpha *= 0.82;
      f.radius *= 1.03;
      if (f.alpha < 0.02) flashes.splice(i, 1);
    }

    // Quả pháo đang bay vút lên + tia than tàn rơi phía sau
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 7) r.trail.shift();

      r.x += r.vx;
      r.y += r.vy;
      r.vy += r.gravity;
      r.framesLeft -= 1;

      if (r.trail.length >= 2) {
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(r.trail[0].x, r.trail[0].y);
        for (let k = 1; k < r.trail.length; k++) {
          ctx.lineTo(r.trail[k].x, r.trail[k].y);
        }
        ctx.lineTo(r.x, r.y);
        ctx.stroke();
      }

      // Tia than lửa nhỏ rơi ra từ đuôi tên lửa
      if (Math.random() < 0.7) {
        sparks.push({
          x: r.x + (Math.random() - 0.5) * 3,
          y: r.y + (Math.random() - 0.5) * 3,
          vx: -r.vx * 0.15 + (Math.random() - 0.5) * 0.7,
          vy: -r.vy * 0.08 + Math.random() * 0.7,
          trail: [],
          maxTrail: 2,
          alpha: 0.85,
          decay: 0.075,
          gravity: 0.04,
          drag: 0.94,
          coreColor: '#fffbeb',
          color: '#fbbf24',
          tailColor: '#f59e0b',
          size: 1.4,
          twinkle: false,
          canCrackle: false,
          crackled: false,
        });
      }

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.4, 0, Math.PI * 2);
      ctx.fill();

      if (r.framesLeft <= 0 || r.vy >= 0.4) {
        spawnBurst(r.x, r.y);
        rockets.splice(i, 1);
      }
    }

    // Cập nhật và vẽ các tia lửa pháo hoa có đuôi kéo sáng thật
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.trail.push({ x: sp.x, y: sp.y });
      if (sp.trail.length > sp.maxTrail) sp.trail.shift();

      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vy += sp.gravity;
      sp.vx *= sp.drag;
      sp.vy *= sp.drag;
      sp.alpha -= sp.decay;

      // Hiệu ứng nổ lách tách cuối đuôi (Crackle stars)
      if (sp.canCrackle && !sp.crackled && sp.alpha < 0.34) {
        sp.crackled = true;
        for (let k = 0; k < 3; k++) {
          const ang = Math.random() * Math.PI * 2;
          const v = 0.8 + Math.random() * 1.4;
          sparks.push({
            x: sp.x,
            y: sp.y,
            vx: Math.cos(ang) * v,
            vy: Math.sin(ang) * v,
            trail: [],
            maxTrail: 3,
            alpha: 0.95,
            decay: 0.065,
            gravity: 0.03,
            drag: 0.93,
            coreColor: '#ffffff',
            color: '#fef08a',
            tailColor: '#f59e0b',
            size: 1.6,
            twinkle: true,
            canCrackle: false,
            crackled: false,
          });
        }
      }

      if (sp.alpha <= 0.015) {
        sparks.splice(i, 1);
        continue;
      }

      const flicker = sp.twinkle && Math.random() < 0.25 ? 0.35 : 1;
      const drawAlpha = Math.max(0, Math.min(1, sp.alpha * flicker));

      if (sp.trail.length >= 2) {
        ctx.globalAlpha = drawAlpha * 0.72;
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = Math.max(0.8, sp.size * 0.95);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sp.trail[0].x, sp.trail[0].y);
        for (let tIdx = 1; tIdx < sp.trail.length; tIdx++) {
          ctx.lineTo(sp.trail[tIdx].x, sp.trail[tIdx].y);
        }
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();
      }

      // Lõi trắng nóng rực ở đầu hạt lửa
      ctx.globalAlpha = drawAlpha;
      ctx.fillStyle = sp.coreColor;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(0.8, sp.size * 0.58), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  };

  return {
    launch,
    burstDirect: spawnBurst,
    step,
    resize,
  };
}
