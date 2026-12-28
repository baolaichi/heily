import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import {
  ActiveToolMode,
  CoopBanhChungState,
  CoupleRole,
  FarmState,
  FireworkStyle,
  SceneInteractTarget,
  WeatherKind,
  WeddingState,
} from '../../../types/game';
import {
  FireworkParticle,
  FloatingEmote,
  FootprintMark,
  HitTargetBox,
  TetPetal,
  WeddingCeremonyRenderState,
  gridToIso,
  isoToGrid,
  renderIsometricFarmFrame,
} from '../isoRenderer';
import { getMapGridSize } from '../../../data/farmData';
import { preloadAllFarmSprites } from '../services/spriteManager';

export interface IsoCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  spawnEmote: (text: string, gx?: number, gy?: number) => void;
  launchFireworks: (bursts?: number, style?: FireworkStyle) => void;
  startWeddingCeremony: (altarGx?: number, altarGy?: number) => void;
}

interface IsometricFarmCanvasProps {
  farm: FarmState;
  farmerRole: CoupleRole;
  farmerName: string;
  partnerName: string;
  toolMode: ActiveToolMode;
  isVisiting: boolean;
  isStealthActive: boolean;
  isNight: boolean;
  tetMode: boolean;
  isMarried: boolean;
  wedding?: WeddingState;
  weather?: WeatherKind;
  coopBanhChung?: CoopBanhChungState;
  onInteract: (target: SceneInteractTarget) => void;
  onClickBridge: () => void;
  onOpenPanel: (panel: 'shop' | 'warehouse' | 'raids' | 'wedding' | 'coop_tet' | 'workers') => void;
}

const FW_COLORS = ['#fde047', '#fb7185', '#38bdf8', '#f97316', '#c084fc', '#4ade80'];

const IsometricFarmCanvas = forwardRef<IsoCanvasHandle, IsometricFarmCanvasProps>(
  (
    {
      farm,
      farmerRole,
      farmerName,
      partnerName,
      toolMode,
      isVisiting,
      isStealthActive,
      isNight,
      tetMode,
      isMarried,
      wedding,
      weather = 'sunny',
      coopBanhChung,
      onInteract,
      onClickBridge,
      onOpenPanel,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const propsRef = useRef({
      farm,
      farmerRole,
      farmerName,
      partnerName,
      toolMode,
      isVisiting,
      isStealthActive,
      isNight,
      tetMode,
      isMarried,
      wedding,
      weather,
      coopBanhChung,
      onInteract,
      onClickBridge,
      onOpenPanel,
    });
    useEffect(() => {
      propsRef.current = {
        farm,
        farmerRole,
        farmerName,
        partnerName,
        toolMode,
        isVisiting,
        isStealthActive,
        isNight,
        tetMode,
        isMarried,
        wedding,
        weather,
        coopBanhChung,
        onInteract,
        onClickBridge,
        onOpenPanel,
      };
    }, [
      farm,
      farmerRole,
      farmerName,
      partnerName,
      toolMode,
      isVisiting,
      isStealthActive,
      isNight,
      tetMode,
      isMarried,
      wedding,
      weather,
      coopBanhChung,
      onInteract,
      onClickBridge,
      onOpenPanel,
    ]);

    const initialCenter = gridToIso(4.8, 4.8);
    const stateRef = useRef({
      camX: initialCenter.x,
      camY: initialCenter.y,
      zoom: 0.92,
      targetZoom: 0.92,
      farmerPos: { gx: 4.5, gy: 4.5 },
      farmerTarget: { gx: 4.5, gy: 4.5 },
      lastFootprintMs: 0,
      lastAutoFwMs: 0,
      footprints: [] as FootprintMark[],
      emotes: [] as FloatingEmote[],
      fireworks: [] as FireworkParticle[],
      petals: [] as TetPetal[],
      hoverCell: null as { gx: number; gy: number } | null,
      hitBoxes: [] as HitTargetBox[],
      width: 390,
      height: 600,
      ceremony: {
        active: false,
        startedAt: 0,
        durationMs: 12000,
        altarGx: 10,
        altarGy: 5,
        lastEmoteMs: 0,
        lastFwMs: 0,
      },
    });

    const spawnFireworkBurstAt = (cx: number, cy: number, style: FireworkStyle = 'classic') => {
      if (style === 'heart') {
        const count = 34;
        for (let i = 0; i < count; i++) {
          const t = (i / count) * Math.PI * 2;
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          stateRef.current.fireworks.push({
            x: cx,
            y: cy,
            vx: hx * 0.17,
            vy: hy * 0.17,
            color: i % 3 === 0 ? '#fde047' : '#fb7185',
            life: 1.25,
            maxLife: 1.25,
          });
        }
        return;
      }

      if (style === 'dragon') {
        const count = 38;
        for (let i = 0; i < count; i++) {
          const t = (i / count) * Math.PI * 4;
          const r = 0.9 + (i / count) * 3.1;
          stateRef.current.fireworks.push({
            x: cx,
            y: cy,
            vx: Math.cos(t) * r,
            vy: Math.sin(t) * r - 0.6,
            color: i % 4 === 0 ? '#4ade80' : '#facc15',
            life: 1.3,
            maxLife: 1.3,
          });
        }
        return;
      }

      if (style === 'firecracker') {
        const count = 24;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 1.8 + Math.random() * 3.2;
          stateRef.current.fireworks.push({
            x: cx + (Math.random() - 0.5) * 36,
            y: cy + (Math.random() - 0.5) * 28,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            color: i % 2 === 0 ? '#ef4444' : '#fde047',
            life: 0.95,
            maxLife: 0.95,
          });
        }
        return;
      }

      const color = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
      const count = 28;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + Math.random() * 0.2;
        const spd = 1.4 + Math.random() * 2.8;
        stateRef.current.fireworks.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          life: 1.0,
          maxLife: 1.0,
        });
      }
    };

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        stateRef.current.targetZoom = Math.min(1.9, stateRef.current.targetZoom + 0.2);
      },
      zoomOut: () => {
        stateRef.current.targetZoom = Math.max(0.38, stateRef.current.targetZoom - 0.2);
      },
      resetView: () => {
        const c = gridToIso(4.8, 4.8);
        stateRef.current.camX = c.x;
        stateRef.current.camY = c.y;
        stateRef.current.targetZoom = stateRef.current.width < 640 ? 0.72 : 0.96;
      },
      spawnEmote: (text: string, gx?: number, gy?: number) => {
        const st = stateRef.current;
        st.emotes.push({
          id: Date.now() + Math.random(),
          text,
          gx: gx ?? st.farmerPos.gx,
          gy: gy ?? st.farmerPos.gy,
          createdAt: Date.now(),
        });
      },
      launchFireworks: (bursts = 4, style: FireworkStyle = 'classic') => {
        const st = stateRef.current;
        for (let b = 0; b < bursts; b++) {
          const rx = st.width * (0.2 + Math.random() * 0.6);
          const ry = st.height * (0.14 + Math.random() * 0.36);
          spawnFireworkBurstAt(rx, ry, style);
        }
      },
      startWeddingCeremony: (customGx?: number, customGy?: number) => {
        const st = stateRef.current;
        const placed = propsRef.current.farm.placedStructures || [];
        const gate = placed.find((s) => s.structureId === 'love_gate');
        const gx = customGx ?? gate?.gx ?? 10;
        const gy = customGy ?? gate?.gy ?? 5;
        st.ceremony = {
          active: true,
          startedAt: Date.now(),
          durationMs: 12000,
          altarGx: gx,
          altarGy: gy,
          lastEmoteMs: 0,
          lastFwMs: 0,
        };
        st.targetZoom = st.width < 640 ? 0.82 : 1.05;
        spawnFireworkBurstAt(st.width * 0.32, st.height * 0.25);
        spawnFireworkBurstAt(st.width * 0.68, st.height * 0.25);
      },
    }));

    useEffect(() => {
      preloadAllFarmSprites();
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return undefined;

      const st = stateRef.current;
      st.petals = Array.from({ length: 22 }, (_, i) => ({
        x: Math.random() * 900,
        y: Math.random() * 700,
        vx: 0.4 + Math.random() * 0.7,
        vy: 0.7 + Math.random() * 1.1,
        size: 13 + (i % 6),
        kind: i % 6 === 0 ? 'lixi' : 'petal',
      }));

      const syncCanvasSize = () => {
        const rect = container.getBoundingClientRect();
        const w = Math.max(240, Math.floor(rect.width));
        const h = Math.max(220, Math.floor(rect.height));
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        st.width = w;
        st.height = h;
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      syncCanvasSize();
      if (st.width < 640) {
        st.zoom = 0.8;
        st.targetZoom = 0.8;
      } else {
        st.zoom = 1.02;
        st.targetZoom = 1.02;
      }

      const ro = new ResizeObserver(syncCanvasSize);
      ro.observe(container);

      const clampCamera = () => {
        const gs = getMapGridSize(propsRef.current.farm.landTier || 0);
        const c = gridToIso(gs * 0.42, gs * 0.42);
        const rangeX = Math.max(420, gs * 44);
        const rangeY = Math.max(260, gs * 28);
        st.camX = Math.max(c.x - rangeX, Math.min(c.x + rangeX, st.camX));
        st.camY = Math.max(c.y - rangeY, Math.min(c.y + rangeY, st.camY));
      };

      const screenToWorld = (clientX: number, clientY: number) => {
        const rect = canvas.getBoundingClientRect();
        const sx = clientX - rect.left;
        const sy = clientY - rect.top;
        return {
          wx: (sx - st.width / 2) / st.zoom + st.camX,
          wy: (sy - st.height / 2) / st.zoom + st.camY,
        };
      };

      let pointerDown = false;
      let activePointerId: number | null = null;
      let didPan = false;
      let startClientX = 0;
      let startClientY = 0;
      let lastClientX = 0;
      let lastClientY = 0;
      let lastPinchDist = 0;

      const handlePointerDown = (e: PointerEvent) => {
        if (e.target !== canvas) return;
        if (activePointerId !== null && activePointerId !== e.pointerId) return;
        pointerDown = true;
        activePointerId = e.pointerId;
        didPan = false;
        startClientX = e.clientX;
        startClientY = e.clientY;
        lastClientX = e.clientX;
        lastClientY = e.clientY;

        const { wx, wy } = screenToWorld(e.clientX, e.clientY);
        const gs = getMapGridSize(propsRef.current.farm.landTier || 0);
        const gridPt = isoToGrid(wx, wy);
        st.hoverCell = {
          gx: Math.max(1, Math.min(gs - 1, Math.round(gridPt.gx))),
          gy: Math.max(0, Math.min(gs - 1, Math.round(gridPt.gy))),
        };
      };

      const hitTestBox = (b: HitTargetBox, wx: number, wy: number): boolean => {
        if (b.diamond) {
          const hw = Math.max(1, b.diamond.w / 2);
          const hh = Math.max(1, b.diamond.h / 2);
          const inDiamond = Math.abs(wx - b.diamond.cx) / hw + Math.abs(wy - b.diamond.cy) / hh <= 1.0;
          if (inDiamond) return true;
        }
        return b.maxX >= b.minX && b.maxY >= b.minY && wx >= b.minX && wx <= b.maxX && wy >= b.minY && wy <= b.maxY;
      };

      const handlePointerMove = (e: PointerEvent) => {
        const { wx, wy } = screenToWorld(e.clientX, e.clientY);
        const gs = getMapGridSize(propsRef.current.farm.landTier || 0);
        const gridPt = isoToGrid(wx, wy);
        st.hoverCell = {
          gx: Math.max(1, Math.min(gs - 1, Math.round(gridPt.gx))),
          gy: Math.max(0, Math.min(gs - 1, Math.round(gridPt.gy))),
        };

        if (!pointerDown || e.pointerId !== activePointerId) return;
        const totalDist = Math.hypot(e.clientX - startClientX, e.clientY - startClientY);
        if (!didPan && totalDist > 10) {
          didPan = true;
          lastClientX = e.clientX;
          lastClientY = e.clientY;
          return;
        }
        if (didPan) {
          const dx = e.clientX - lastClientX;
          const dy = e.clientY - lastClientY;
          st.camX -= dx / st.zoom;
          st.camY -= dy / st.zoom;
          clampCamera();
        }
        lastClientX = e.clientX;
        lastClientY = e.clientY;
      };

      const handlePointerCancel = () => {
        pointerDown = false;
        activePointerId = null;
        didPan = false;
      };

      const handlePointerUp = (e: PointerEvent) => {
        if (!pointerDown || (activePointerId !== null && e.pointerId !== activePointerId)) return;
        const wasPan = didPan;
        pointerDown = false;
        activePointerId = null;
        didPan = false;
        if (wasPan) return;

        // Chặn sự kiện `click` trễ (ghost click) ngay tại cùng tọa độ chạm để tránh tự bấm nhầm nút trong modal/popup vừa bật lên!
        const tapX = e.clientX;
        const tapY = e.clientY;
        const suppressGhostClick = (clickEvt: MouseEvent) => {
          window.removeEventListener('click', suppressGhostClick, true);
          if (clickEvt.target === canvas || clickEvt.detail === 0) return;
          if (Math.hypot(clickEvt.clientX - tapX, clickEvt.clientY - tapY) <= 28) {
            clickEvt.preventDefault();
            clickEvt.stopPropagation();
          }
        };
        window.addEventListener('click', suppressGhostClick, true);
        window.setTimeout(() => window.removeEventListener('click', suppressGhostClick, true), 380);

        const { wx, wy } = screenToWorld(e.clientX, e.clientY);
        const { isStealthActive: stealthNow, toolMode: modeNow } = propsRef.current;

        const gs = getMapGridSize(propsRef.current.farm.landTier || 0);
        const rawGrid = isoToGrid(wx, wy);
        const gx = Math.max(1, Math.min(gs - 1, Math.round(rawGrid.gx)));
        const gy = Math.max(0, Math.min(gs - 1, Math.round(rawGrid.gy)));

        st.farmerTarget = { gx, gy };
        st.emotes.push({
          id: Date.now() + Math.random(),
          text: stealthNow ? '🥷' : '✨',
          gx,
          gy,
          createdAt: Date.now(),
        });

        // Nếu đang ở chế độ đặt/dời ô đất, công trình hoặc trang trí -> chọn đúng ô đất vừa chạm!
        if (
          modeNow.kind === 'move_building' ||
          modeNow.kind === 'move_plot' ||
          modeNow.kind === 'place_structure' ||
          modeNow.kind === 'move_structure' ||
          modeNow.kind === 'place_deco'
        ) {
          propsRef.current.onInteract({ type: 'ground', gx, gy });
          return;
        }

        const sortedBoxes = [...st.hitBoxes].sort((a, b) => b.sortDepth - a.sortDepth);

        // Khi đang chọn hạt giống gieo hạt: bắt chuẩn xác bên trong hình thoi ô đất (không gieo bừa ra ngoài)
        if (modeNow.kind === 'plant') {
          const plotHit = sortedBoxes.find(
            (b) => b.payload.type === 'plot' && hitTestBox(b, wx, wy)
          );
          if (plotHit && plotHit.payload.type === 'plot') {
            propsRef.current.onInteract(plotHit.payload);
            return;
          }
          propsRef.current.onInteract({ type: 'ground', gx, gy });
          return;
        }

        // Khi đang cầm con giống thả chuồng: chỉ bắt trúng ô chuồng thú (+ Thú), không bấm nhầm nhà/công trình lân cận
        if (modeNow.kind === 'animal') {
          const animalHit = sortedBoxes.find(
            (b) => b.payload.type === 'animal' && hitTestBox(b, wx, wy)
          );
          if (animalHit && animalHit.payload.type === 'animal') {
            propsRef.current.onInteract(animalHit.payload);
            return;
          }
          propsRef.current.onInteract({ type: 'ground', gx, gy });
          return;
        }

        const hit = sortedBoxes.find((b) => hitTestBox(b, wx, wy));

        if (hit) {
          if (hit.payload.type === 'bridge') {
            propsRef.current.onClickBridge();
          } else if (hit.payload.type === 'open_panel') {
            propsRef.current.onOpenPanel(hit.payload.panel);
          } else {
            propsRef.current.onInteract(hit.payload);
          }
          return;
        }

        propsRef.current.onInteract({ type: 'ground', gx, gy });
      };

      const handleWheel = (e: WheelEvent) => {
        e.preventDefault();
        st.targetZoom = Math.max(0.38, Math.min(1.9, st.targetZoom - e.deltaY * 0.001));
      };

      const handleTouchMove = (e: TouchEvent) => {
        if (e.touches.length === 2) {
          const dist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          if (lastPinchDist > 0) {
            const delta = (dist - lastPinchDist) * 0.004;
            st.targetZoom = Math.max(0.38, Math.min(1.9, st.targetZoom + delta));
          }
          lastPinchDist = dist;
        }
      };

      const handleTouchEnd = () => {
        lastPinchDist = 0;
      };

      canvas.addEventListener('pointerdown', handlePointerDown);
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerCancel);
      canvas.addEventListener('wheel', handleWheel, { passive: false });
      canvas.addEventListener('touchmove', handleTouchMove, { passive: true });
      canvas.addEventListener('touchend', handleTouchEnd);

      let rafId = 0;
      const startMs = performance.now();

      const loop = (perfNow: number) => {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const timeSec = (perfNow - startMs) / 1000;
          const nowMs = Date.now();
          const p = propsRef.current;

          st.zoom += (st.targetZoom - st.zoom) * 0.16;
          const dx = st.farmerTarget.gx - st.farmerPos.gx;
          const dy = st.farmerTarget.gy - st.farmerPos.gy;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.04) {
            const step = Math.min(dist, 0.075);
            st.farmerPos.gx += (dx / dist) * step;
            st.farmerPos.gy += (dy / dist) * step;
            if (p.isStealthActive && nowMs - st.lastFootprintMs > 180) {
              st.footprints.push({ gx: st.farmerPos.gx, gy: st.farmerPos.gy, createdAt: nowMs });
              st.lastFootprintMs = nowMs;
            }
          }

          // Điều khiển chuỗi tự động đi lên Lễ Đường Thành Thân
          let weddingRender: WeddingCeremonyRenderState | undefined;
          if (st.ceremony.active) {
            const elapsed = nowMs - st.ceremony.startedAt;
            const { altarGx, altarGy, durationMs } = st.ceremony;
            if (elapsed >= durationMs) {
              st.ceremony.active = false;
              st.farmerPos = { gx: altarGx - 0.25, gy: altarGy + 0.8 };
              st.farmerTarget = { gx: altarGx - 0.25, gy: altarGy + 0.8 };
            } else {
              const focusIso = gridToIso(altarGx, altarGy + 1.15);
              st.camX += (focusIso.x - st.camX) * 0.08;
              st.camY += (focusIso.y - st.camY) * 0.08;

              let phase: WeddingCeremonyRenderState['phase'] = 'walking';
              let groomPos = { gx: altarGx - 0.34, gy: altarGy + 0.72 };
              let bridePos = { gx: altarGx + 0.34, gy: altarGy + 0.72 };

              if (elapsed < 4200) {
                phase = 'walking';
                const u = Math.min(1, elapsed / 4200);
                const ease = 1 - Math.pow(1 - u, 2);
                const curGy = altarGy + 3.15 + (0.72 - 3.15) * ease;
                const spreadX = 0.56 + (0.34 - 0.56) * ease;
                groomPos = { gx: altarGx - spreadX, gy: curGy };
                bridePos = { gx: altarGx + spreadX, gy: curGy };
                if (nowMs - st.ceremony.lastEmoteMs > 600) {
                  st.emotes.push({
                    id: nowMs + Math.random(),
                    text: ease > 0.5 ? '💕' : '🌸',
                    gx: altarGx,
                    gy: curGy,
                    createdAt: nowMs,
                  });
                  st.ceremony.lastEmoteMs = nowMs;
                }
              } else if (elapsed < 7800) {
                phase = 'vows';
                if (nowMs - st.ceremony.lastEmoteMs > 850) {
                  st.emotes.push({
                    id: nowMs + Math.random(),
                    text: '💍',
                    gx: altarGx,
                    gy: altarGy + 0.65,
                    createdAt: nowMs,
                  });
                  st.ceremony.lastEmoteMs = nowMs;
                }
              } else {
                phase = 'celebrate';
                if (nowMs - st.ceremony.lastFwMs > 780) {
                  spawnFireworkBurstAt(
                    st.width * (0.2 + Math.random() * 0.6),
                    st.height * (0.14 + Math.random() * 0.32),
                    'heart'
                  );
                  st.ceremony.lastFwMs = nowMs;
                }
                if (nowMs - st.ceremony.lastEmoteMs > 650) {
                  st.emotes.push({
                    id: nowMs + Math.random(),
                    text: Math.random() < 0.5 ? '🥂' : '🎊',
                    gx: altarGx + (Math.random() - 0.5) * 0.6,
                    gy: altarGy + 0.6,
                    createdAt: nowMs,
                  });
                  st.ceremony.lastEmoteMs = nowMs;
                }
              }

              weddingRender = {
                active: true,
                phase,
                progress: elapsed / durationMs,
                altarGx,
                altarGy,
                groomPos,
                bridePos,
              };
            }
          }

          // Tự bắn pháo hoa định kỳ khi bật Chế độ Ngày Tết
          if (p.tetMode && nowMs - st.lastAutoFwMs > 2200) {
            spawnFireworkBurstAt(
              st.width * (0.2 + Math.random() * 0.6),
              st.height * (0.12 + Math.random() * 0.34)
            );
            st.lastAutoFwMs = nowMs;
          }

          if (p.tetMode || st.ceremony.active) {
            st.petals.forEach((pt) => {
              pt.x += pt.vx;
              pt.y += pt.vy;
              if (pt.y > st.height + 20) {
                pt.y = -15;
                pt.x = Math.random() * st.width;
              }
              if (pt.x > st.width + 20) pt.x = -15;
            });
          }

          st.fireworks.forEach((fw) => {
            fw.x += fw.vx;
            fw.y += fw.vy;
            fw.vy += 0.035;
            fw.life -= 0.018;
          });
          st.fireworks = st.fireworks.filter((fw) => fw.life > 0);

          st.footprints = st.footprints.filter((f) => nowMs - f.createdAt < 2800);
          st.emotes = st.emotes.filter((em) => nowMs - em.createdAt < 1300);

          st.hitBoxes = renderIsometricFarmFrame({
            ctx,
            width: st.width,
            height: st.height,
            camX: st.camX,
            camY: st.camY,
            zoom: st.zoom,
            timeSec,
            nowMs,
            farm: p.farm,
            farmerRole: p.farmerRole,
            farmerName: p.farmerName,
            partnerName: p.partnerName,
            farmerPos: st.farmerPos,
            footprints: st.footprints,
            emotes: st.emotes,
            fireworks: st.fireworks,
            petals: st.petals,
            hoverCell: st.hoverCell,
            toolMode: p.toolMode,
            isVisiting: p.isVisiting,
            isStealthActive: p.isStealthActive,
            isNight: p.isNight,
            tetMode: p.tetMode || Boolean(st.ceremony.active),
            isMarried: p.isMarried,
            wedding: p.wedding,
            weather: p.weather,
            coopBanhChung: p.coopBanhChung,
            weddingCeremony: weddingRender,
          });
        }
        rafId = requestAnimationFrame(loop);
      };

      rafId = requestAnimationFrame(loop);

      return () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        canvas.removeEventListener('pointerdown', handlePointerDown);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerCancel);
        canvas.removeEventListener('wheel', handleWheel);
        canvas.removeEventListener('touchmove', handleTouchMove);
        canvas.removeEventListener('touchend', handleTouchEnd);
      };
    }, []);

    return (
      <div
        ref={containerRef}
        className="w-full h-full overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing"
      >
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>
    );
  }
);

IsometricFarmCanvas.displayName = 'IsometricFarmCanvas';
export default React.memo(IsometricFarmCanvas);
