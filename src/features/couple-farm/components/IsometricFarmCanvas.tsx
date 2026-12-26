import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { ActiveToolMode, CoupleRole, FarmState, SceneInteractTarget } from '../../../types/game';
import {
  FloatingEmote,
  FootprintMark,
  HitTargetBox,
  ISO_COLS,
  ISO_ROWS,
  gridToIso,
  isoToGrid,
  renderIsometricFarmFrame,
} from '../isoRenderer';
import { preloadFarmSprites } from '../spriteLoader';

export interface IsoCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  spawnEmote: (text: string, gx?: number, gy?: number) => void;
}

interface IsometricFarmCanvasProps {
  farm: FarmState;
  farmerRole: CoupleRole;
  farmerName: string;
  toolMode: ActiveToolMode;
  isVisiting: boolean;
  isStealthActive: boolean;
  onInteract: (target: SceneInteractTarget) => void;
  onClickBridge: () => void;
}

const IsometricFarmCanvas = forwardRef<IsoCanvasHandle, IsometricFarmCanvasProps>(
  (
    {
      farm,
      farmerRole,
      farmerName,
      toolMode,
      isVisiting,
      isStealthActive,
      onInteract,
      onClickBridge,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const propsRef = useRef({
      farm,
      farmerRole,
      farmerName,
      toolMode,
      isVisiting,
      isStealthActive,
      onInteract,
      onClickBridge,
    });
    useEffect(() => {
      propsRef.current = {
        farm,
        farmerRole,
        farmerName,
        toolMode,
        isVisiting,
        isStealthActive,
        onInteract,
        onClickBridge,
      };
    }, [farm, farmerRole, farmerName, toolMode, isVisiting, isStealthActive, onInteract, onClickBridge]);

    const initialCenter = gridToIso(5.2, 5.2);
    const stateRef = useRef({
      camX: initialCenter.x,
      camY: initialCenter.y,
      zoom: 0.92,
      targetZoom: 0.92,
      farmerPos: { gx: 4.5, gy: 4.5 },
      farmerTarget: { gx: 4.5, gy: 4.5 },
      lastFootprintMs: 0,
      footprints: [] as FootprintMark[],
      emotes: [] as FloatingEmote[],
      hoverCell: null as { gx: number; gy: number } | null,
      hitBoxes: [] as HitTargetBox[],
      width: 390,
      height: 600,
    });

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        stateRef.current.targetZoom = Math.min(1.9, stateRef.current.targetZoom + 0.2);
      },
      zoomOut: () => {
        stateRef.current.targetZoom = Math.max(0.5, stateRef.current.targetZoom - 0.2);
      },
      resetView: () => {
        const c = gridToIso(5.2, 5.2);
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
    }));

    useEffect(() => {
      preloadFarmSprites();
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return undefined;

      const st = stateRef.current;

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
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      };

      syncCanvasSize();
      if (st.width < 640) {
        st.zoom = 0.7;
        st.targetZoom = 0.7;
      }

      const ro = new ResizeObserver(syncCanvasSize);
      ro.observe(container);

      const clampCamera = () => {
        const c = gridToIso(5.2, 5.2);
        st.camX = Math.max(c.x - 420, Math.min(c.x + 420, st.camX));
        st.camY = Math.max(c.y - 260, Math.min(c.y + 260, st.camY));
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

      // Điều khiển Camera mượt (kéo chuột + vuốt 1 ngón + chụm 2 ngón zoom)
      let pointerDown = false;
      let moved = 0;
      let lastClientX = 0;
      let lastClientY = 0;
      let lastPinchDist = 0;

      const handlePointerDown = (e: PointerEvent) => {
        pointerDown = true;
        moved = 0;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
      };

      const handlePointerMove = (e: PointerEvent) => {
        const { wx, wy } = screenToWorld(e.clientX, e.clientY);
        const gridPt = isoToGrid(wx, wy);
        st.hoverCell = { gx: Math.round(gridPt.gx), gy: Math.round(gridPt.gy) };

        if (!pointerDown) return;
        const dx = e.clientX - lastClientX;
        const dy = e.clientY - lastClientY;
        moved += Math.hypot(dx, dy);
        if (moved > 5) {
          st.camX -= dx / st.zoom;
          st.camY -= dy / st.zoom;
          clampCamera();
        }
        lastClientX = e.clientX;
        lastClientY = e.clientY;
      };

      const handlePointerUp = (e: PointerEvent) => {
        if (!pointerDown) return;
        pointerDown = false;
        if (moved > 9) return;

        const { wx, wy } = screenToWorld(e.clientX, e.clientY);
        const { isStealthActive: stealthNow } = propsRef.current;

        // Hit-test chính xác theo thứ tự ngược Painter's Algorithm (từ vật phía trước ra sau)
        const sortedBoxes = [...st.hitBoxes].sort((a, b) => b.sortDepth - a.sortDepth);
        const hit = sortedBoxes.find(
          (b) => wx >= b.minX && wx <= b.maxX && wy >= b.minY && wy <= b.maxY
        );

        const rawGrid = isoToGrid(wx, wy);
        const gx = Math.max(0, Math.min(ISO_COLS - 1, Math.round(rawGrid.gx)));
        const gy = Math.max(0, Math.min(ISO_ROWS - 1, Math.round(rawGrid.gy)));

        // Di chuyển Chibi Nông Dân lại gần ô vừa chạm
        st.farmerTarget = { gx: Math.max(1, gx), gy: Math.max(1, gy) };
        st.emotes.push({
          id: Date.now() + Math.random(),
          text: stealthNow ? '🥷' : '✨',
          gx: st.farmerTarget.gx,
          gy: st.farmerTarget.gy,
          createdAt: Date.now(),
        });

        if (hit) {
          if (hit.payload.type === 'bridge') {
            propsRef.current.onClickBridge();
          } else {
            propsRef.current.onInteract(hit.payload);
          }
          return;
        }

        propsRef.current.onInteract({ type: 'ground', gx, gy });
      };

      const handleWheel = (e: WheelEvent) => {
        e.preventDefault();
        st.targetZoom = Math.max(0.5, Math.min(1.9, st.targetZoom - e.deltaY * 0.001));
      };

      const handleTouchMove = (e: TouchEvent) => {
        if (e.touches.length === 2) {
          const dist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          if (lastPinchDist > 0) {
            const delta = (dist - lastPinchDist) * 0.004;
            st.targetZoom = Math.max(0.5, Math.min(1.9, st.targetZoom + delta));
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
      canvas.addEventListener('wheel', handleWheel, { passive: false });
      canvas.addEventListener('touchmove', handleTouchMove, { passive: true });
      canvas.addEventListener('touchend', handleTouchEnd);

      // Vòng lặp render 60 FPS
      let rafId = 0;
      const startMs = performance.now();

      const loop = (perfNow: number) => {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const timeSec = (perfNow - startMs) / 1000;
          const nowMs = Date.now();

          // Smooth zoom & chibi walk
          st.zoom += (st.targetZoom - st.zoom) * 0.16;
          const dx = st.farmerTarget.gx - st.farmerPos.gx;
          const dy = st.farmerTarget.gy - st.farmerPos.gy;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.04) {
            const step = Math.min(dist, 0.075);
            st.farmerPos.gx += (dx / dist) * step;
            st.farmerPos.gy += (dy / dist) * step;
            if (propsRef.current.isStealthActive && nowMs - st.lastFootprintMs > 180) {
              st.footprints.push({ gx: st.farmerPos.gx, gy: st.farmerPos.gy, createdAt: nowMs });
              st.lastFootprintMs = nowMs;
            }
          }

          st.footprints = st.footprints.filter((f) => nowMs - f.createdAt < 2800);
          st.emotes = st.emotes.filter((em) => nowMs - em.createdAt < 1300);

          const p = propsRef.current;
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
            farmerPos: st.farmerPos,
            footprints: st.footprints,
            emotes: st.emotes,
            hoverCell: st.hoverCell,
            toolMode: p.toolMode,
            isVisiting: p.isVisiting,
            isStealthActive: p.isStealthActive,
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
