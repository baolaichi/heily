import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import Phaser from 'phaser';
import { ActiveToolMode, FarmState, SceneInteractTarget } from '../../types/game';
import { FarmWorldScene } from '../../game/scenes/FarmWorldScene';

export interface FarmCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  spawnFx: (gx: number, gy: number, label: string) => void;
}

interface FarmCanvasHostProps {
  farm: FarmState;
  toolMode: ActiveToolMode;
  isVisiting: boolean;
  isStealthActive: boolean;
  onInteract: (target: SceneInteractTarget) => void;
}

const FarmCanvasHost = forwardRef<FarmCanvasHandle, FarmCanvasHostProps>(
  ({ farm, toolMode, isVisiting, isStealthActive, onInteract }, ref) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const sceneRef = useRef<FarmWorldScene | null>(null);
    const onInteractRef = useRef(onInteract);

    useEffect(() => {
      onInteractRef.current = onInteract;
    }, [onInteract]);

    useImperativeHandle(ref, () => ({
      zoomIn: () => sceneRef.current?.adjustZoom(0.18),
      zoomOut: () => sceneRef.current?.adjustZoom(-0.18),
      resetView: () => sceneRef.current?.focusCenter(),
      spawnFx: (gx, gy, label) => sceneRef.current?.spawnBurstEffect(gx, gy, label),
    }));

    // Khởi tạo Phaser 3 đúng 1 lần duy nhất
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return undefined;

      const scene = new FarmWorldScene();
      scene.setInteractHandler((target) => onInteractRef.current(target));
      sceneRef.current = scene;

      const game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: container,
        width: container.clientWidth || window.innerWidth,
        height: container.clientHeight || window.innerHeight,
        backgroundColor: '#58c7f3',
        antialias: true,
        roundPixels: false,
        scale: {
          mode: Phaser.Scale.RESIZE,
          autoCenter: Phaser.Scale.NONE,
        },
        scene: [scene],
      });

      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(220, Math.floor(entry.contentRect.height));
        game.scale.resize(w, h);
      });
      ro.observe(container);

      return () => {
        ro.disconnect();
        sceneRef.current = null;
        game.destroy(true);
      };
    }, []);

    // Đẩy cập nhật state nông trại xuống Phaser scene mà không khởi động lại renderer
    useEffect(() => {
      sceneRef.current?.updateWorldPayload({
        farm,
        toolMode,
        isVisiting,
        isStealthActive,
      });
    }, [farm, toolMode, isVisiting, isStealthActive]);

    return (
      <div
        ref={mountRef}
        className="w-full h-full overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing"
      />
    );
  }
);

FarmCanvasHost.displayName = 'FarmCanvasHost';
export default React.memo(FarmCanvasHost);
