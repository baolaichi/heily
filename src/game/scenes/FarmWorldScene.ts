import Phaser from 'phaser';
import {
  ActiveToolMode,
  BuildingKey,
  FarmState,
  SceneInteractTarget,
} from '../../types/game';
import {
  DEFAULT_BUILDING_POSITIONS,
  FARM_CROPS,
  getAnimalProgress,
  getPlotProgress,
  getUnlockedBarnCount,
  getUnlockedPlotCount,
} from '../../data/farmData';
import { registerHayDayTextures } from '../assets/CartoonAssetFactory';
import {
  GRID_COLS,
  GRID_ROWS,
  ISO_TILE_H,
  ISO_TILE_W,
  gridToIso,
  isInsideGrid,
  isoDepth,
  isoToGrid,
} from '../isoMath';

export interface SceneRenderPayload {
  farm: FarmState;
  toolMode: ActiveToolMode;
  isVisiting: boolean;
  isStealthActive: boolean;
}

export const PLOT_COORDS = [
  { gx: 6, gy: 4 },
  { gx: 7, gy: 4 },
  { gx: 8, gy: 4 },
  { gx: 6, gy: 5 },
  { gx: 7, gy: 5 },
  { gx: 8, gy: 5 },
];

export const BARN_COORDS = [
  { gx: 2, gy: 7 },
  { gx: 3, gy: 7 },
  { gx: 2, gy: 8 },
  { gx: 3, gy: 8 },
];

function isRoadTile(gx: number, gy: number): boolean {
  if (gx === 5 && gy >= 2 && gy <= 11) return true;
  if (gy === 6 && gx >= 2 && gx <= 11) return true;
  if (gx === 11 && gy >= 1 && gy <= 11) return true;
  if (gy === 11 && gx >= 1 && gx <= 11) return true;
  return false;
}

export class FarmWorldScene extends Phaser.Scene {
  private terrainLayer!: Phaser.GameObjects.Container;
  private entityLayer!: Phaser.GameObjects.Container;
  private fxLayer!: Phaser.GameObjects.Container;
  private hoverHighlight!: Phaser.GameObjects.Graphics;

  private payload: SceneRenderPayload | null = null;
  private onInteract: ((target: SceneInteractTarget) => void) | null = null;
  private isReady = false;
  private occupiedCells = new Set<string>();

  private dragStartX = 0;
  private dragStartY = 0;
  private camStartX = 0;
  private camStartY = 0;
  private isDragging = false;
  private hasDraggedFar = false;

  constructor() {
    super('FarmWorldScene');
  }

  public setInteractHandler(handler: (target: SceneInteractTarget) => void): void {
    this.onInteract = handler;
  }

  public updateWorldPayload(next: SceneRenderPayload): void {
    this.payload = next;
    if (this.isReady) {
      this.rebuildEntities();
    }
  }

  public adjustZoom(delta: number): void {
    if (!this.cameras?.main) return;
    const next = Phaser.Math.Clamp(this.cameras.main.zoom + delta, 0.52, 1.85);
    this.tweens.add({
      targets: this.cameras.main,
      zoom: next,
      duration: 180,
      ease: 'Sine.easeOut',
    });
  }

  public focusCenter(): void {
    if (!this.cameras?.main) return;
    const center = gridToIso(6.2, 6.2);
    this.tweens.add({
      targets: this.cameras.main,
      scrollX: center.x - this.cameras.main.width / 2,
      scrollY: center.y - this.cameras.main.height / 2,
      zoom: 0.92,
      duration: 320,
      ease: 'Cubic.easeOut',
    });
  }

  public spawnBurstEffect(gx: number, gy: number, label: string): void {
    if (!this.isReady) return;
    const pos = gridToIso(gx, gy);
    const txt = this.add
      .text(pos.x, pos.y - 36, label, {
        fontFamily: 'Plus Jakarta Sans, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#78350f',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.fxLayer.add(txt);
    this.tweens.add({
      targets: txt,
      y: pos.y - 98,
      alpha: 0,
      duration: 1100,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  create(): void {
    registerHayDayTextures(this);

    this.terrainLayer = this.add.container(0, 0).setDepth(0);
    this.entityLayer = this.add.container(0, 0).setDepth(10);
    this.hoverHighlight = this.add.graphics().setDepth(9990);
    this.fxLayer = this.add.container(0, 0).setDepth(10000);

    this.buildTerrain();

    const cam = this.cameras.main;
    const mid = gridToIso(6.2, 6.2);
    cam.setZoom(this.scale.width < 640 ? 0.68 : 0.92);
    cam.centerOn(mid.x, mid.y);
    cam.setBounds(-950, -180, 1900, 1280);

    this.setupCameraInput();
    this.isReady = true;

    if (this.payload) {
      this.rebuildEntities();
    }
  }

  private buildTerrain(): void {
    this.terrainLayer.removeAll(true);
    for (let gy = 0; gy < GRID_ROWS; gy++) {
      for (let gx = 0; gx < GRID_COLS; gx++) {
        const { x, y } = gridToIso(gx, gy);
        const key =
          gy === 0
            ? 'tile_water'
            : isRoadTile(gx, gy)
            ? 'tile_road'
            : `tile_grass_${(gx + gy) % 2}`;
        const tile = this.add.image(x, y, key).setOrigin(0.5, 0.44);
        tile.setDepth(isoDepth(gx, gy, 0));
        this.terrainLayer.add(tile);
      }
    }
  }

  private setupCameraInput(): void {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.isDragging = true;
      this.hasDraggedFar = false;
      this.dragStartX = p.x;
      this.dragStartY = p.y;
      this.camStartX = this.cameras.main.scrollX;
      this.camStartY = this.cameras.main.scrollY;
    });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const worldPt = this.cameras.main.getWorldPoint(p.x, p.y);
      this.drawPlacementHover(worldPt.x, worldPt.y);

      if (!this.isDragging || !p.isDown) return;
      const dx = p.x - this.dragStartX;
      const dy = p.y - this.dragStartY;
      if (Math.hypot(dx, dy) > 8) {
        this.hasDraggedFar = true;
      }
      if (this.hasDraggedFar) {
        const z = this.cameras.main.zoom;
        this.cameras.main.scrollX = this.camStartX - dx / z;
        this.cameras.main.scrollY = this.camStartY - dy / z;
      }
    });

    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const wasDrag = this.hasDraggedFar;
      this.isDragging = false;
      this.hasDraggedFar = false;
      if (wasDrag) return;

      const worldPt = this.cameras.main.getWorldPoint(p.x, p.y);
      const { gx, gy } = isoToGrid(worldPt.x, worldPt.y);
      if (isInsideGrid(gx, gy) && this.payload) {
        const mode = this.payload.toolMode;
        if (mode.kind === 'move_building' || mode.kind === 'place_deco') {
          this.onInteract?.({ type: 'ground', gx, gy });
        }
      }
    });

    this.input.on('wheel', (_p: Phaser.Input.Pointer, _gos: unknown, _dx: number, dy: number) => {
      const cam = this.cameras.main;
      const nextZoom = Phaser.Math.Clamp(cam.zoom - dy * 0.0009, 0.52, 1.85);
      cam.setZoom(nextZoom);
    });
  }

  private drawPlacementHover(wx: number, wy: number): void {
    this.hoverHighlight.clear();
    if (!this.payload) return;
    const mode = this.payload.toolMode;
    if (mode.kind !== 'move_building' && mode.kind !== 'place_deco') return;

    const { gx, gy } = isoToGrid(wx, wy);
    if (!isInsideGrid(gx, gy) || gy === 0) return;

    const blocked = this.occupiedCells.has(`${gx},${gy}`) || isRoadTile(gx, gy);
    const { x, y } = gridToIso(gx, gy);
    const hw = ISO_TILE_W / 2 - 4;
    const hh = ISO_TILE_H / 2 - 2;

    this.hoverHighlight.lineStyle(3, blocked ? 0xef4444 : 0x22c55e, 0.95);
    this.hoverHighlight.fillStyle(blocked ? 0xef4444 : 0x22c55e, 0.32);
    this.hoverHighlight.beginPath();
    this.hoverHighlight.moveTo(x, y - hh);
    this.hoverHighlight.lineTo(x + hw, y);
    this.hoverHighlight.lineTo(x, y + hh);
    this.hoverHighlight.lineTo(x - hw, y);
    this.hoverHighlight.closePath();
    this.hoverHighlight.fillPath();
    this.hoverHighlight.strokePath();
  }

  private registerInteractiveContainer(
    container: Phaser.GameObjects.Container,
    hitW: number,
    hitH: number,
    payload: SceneInteractTarget
  ): void {
    container.setSize(hitW, hitH);
    container.setInteractive({ useHandCursor: true });
    container.on('pointerover', () => {
      this.tweens.add({ targets: container, scale: 1.06, duration: 110, ease: 'Sine.easeOut' });
    });
    container.on('pointerout', () => {
      this.tweens.add({ targets: container, scale: 1, duration: 110, ease: 'Sine.easeOut' });
    });
    container.on('pointerup', () => {
      if (this.hasDraggedFar) return;
      this.tweens.add({
        targets: container,
        scale: 1.12,
        yoyo: true,
        duration: 95,
      });
      this.onInteract?.(payload);
    });
  }

  private createBadge(text: string, bgColor: string, offsetY: number): Phaser.GameObjects.Text {
    return this.add
      .text(0, offsetY, text, {
        fontFamily: 'Plus Jakarta Sans, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: bgColor,
        padding: { x: 7, y: 3 },
      })
      .setOrigin(0.5);
  }

  private rebuildEntities(): void {
    if (!this.payload) return;
    this.entityLayer.removeAll(true);
    this.occupiedCells.clear();

    const { farm, isVisiting, isStealthActive } = this.payload;
    const nowMs = Date.now();
    const b = farm.buildings || { house: 1, garden: 1, barn: 1, slaughterhouse: 1 };
    const positions = { ...DEFAULT_BUILDING_POSITIONS, ...(farm.buildingPositions || {}) };

    // Nền hiệu ứng tàng hình nhẹ nếu đang bật phép
    this.cameras.main.setBackgroundColor(
      isStealthActive ? '#3b1c63' : isVisiting ? '#60a5fa' : '#58c7f3'
    );

    // 1. 4 CÔNG TRÌNH CHÍNH (Có thể di chuyển trong Chế độ Đặt Công Trình)
    const bMeta: Array<{ id: BuildingKey; label: string; color: string }> = [
      { id: 'house', label: '🏡 Nhà', color: '#be123c' },
      { id: 'garden', label: '🌱 Vườn', color: '#15803d' },
      { id: 'barn', label: '🐄 Chuồng', color: '#b45309' },
      { id: 'slaughterhouse', label: '🔪 Lò Mổ', color: '#991b1b' },
    ];

    bMeta.forEach((meta) => {
      const coord = positions[meta.id] || DEFAULT_BUILDING_POSITIONS[meta.id];
      this.occupiedCells.add(`${coord.gx},${coord.gy}`);
      const lv = Math.min(4, Math.max(1, Number(b[meta.id] || 1)));
      const pos = gridToIso(coord.gx, coord.gy);
      const wrap = this.add.container(pos.x, pos.y - 26);
      wrap.setDepth(isoDepth(coord.gx, coord.gy, 25));

      const sprite = this.add.image(0, -16, `bld_${meta.id}_${lv}`);
      wrap.add(sprite);

      let suffix = '';
      if (meta.id === 'slaughterhouse') {
        const ready = (farm.slaughterQueue || []).filter((q) => q.readyAt <= nowMs).length;
        if (ready > 0) suffix = ` ✨(${ready})`;
      }
      wrap.add(this.createBadge(`${meta.label} Lv.${lv}${suffix}`, meta.color, -82));

      this.registerInteractiveContainer(wrap, 130, 120, {
        type: 'building',
        id: meta.id,
        gx: coord.gx,
        gy: coord.gy,
      });
      this.entityLayer.add(wrap);
    });

    // Chó Canh Vườn trước nhà chính
    if (farm.guardActive) {
      const hCoord = positions.house || DEFAULT_BUILDING_POSITIONS.house;
      const dogGx = hCoord.gx + 1;
      const dogGy = hCoord.gy;
      const dp = gridToIso(dogGx, dogGy);
      const dogWrap = this.add.container(dp.x, dp.y - 8).setDepth(isoDepth(dogGx, dogGy, 30));
      const dogImg = this.add.image(0, -6, 'guard_dog');
      dogWrap.add(dogImg);
      dogWrap.add(this.createBadge('🐕 Canh Vườn', '#b45309', -44));
      this.tweens.add({
        targets: dogImg,
        y: -11,
        yoyo: true,
        repeat: -1,
        duration: 620,
        ease: 'Sine.easeInOut',
      });
      this.entityLayer.add(dogWrap);
    }

    // 2. 6 LUỐNG ĐẤT TRỒNG CÂY
    const unlockedPlots = getUnlockedPlotCount(b.house);
    PLOT_COORDS.forEach((coord, idx) => {
      this.occupiedCells.add(`${coord.gx},${coord.gy}`);
      const isUnlocked = idx < unlockedPlots;
      const plot = farm.plots?.[idx];
      const pos = gridToIso(coord.gx, coord.gy);
      const wrap = this.add.container(pos.x, pos.y).setDepth(isoDepth(coord.gx, coord.gy, 15));

      const soil = this.add.image(0, 0, isUnlocked ? 'plot_open' : 'plot_locked');
      wrap.add(soil);

      if (isUnlocked && plot?.cropId) {
        const prog = getPlotProgress(plot, nowMs);
        const cfg = (FARM_CROPS as Record<string, { icon?: string } | undefined>)[plot.cropId];
        const cropTex = prog.pct >= 0.68 ? `crop_${plot.cropId}_ripe` : 'crop_sprout';
        const plant = this.add.image(0, -24, cropTex);
        const sc = 0.65 + 0.35 * prog.pct;
        plant.setScale(sc);
        wrap.add(plant);

        if (prog.ready) {
          const badge = this.createBadge(`✨ ${cfg?.icon || '🌾'} Chín!`, '#d97706', -62);
          wrap.add(badge);
          this.tweens.add({
            targets: badge,
            y: -70,
            yoyo: true,
            repeat: -1,
            duration: 550,
            ease: 'Sine.easeInOut',
          });
        } else {
          wrap.add(this.createBadge(`${cfg?.icon || '🌱'} ${prog.remainingSec}s`, '#15803d', -56));
        }
      }

      this.registerInteractiveContainer(wrap, 94, 60, {
        type: 'plot',
        index: idx,
        gx: coord.gx,
        gy: coord.gy,
      });
      this.entityLayer.add(wrap);
    });

    // 3. 4 CHUỒNG NUÔI GIA SÚC
    const unlockedBarns = getUnlockedBarnCount(b.barn);
    BARN_COORDS.forEach((coord, idx) => {
      this.occupiedCells.add(`${coord.gx},${coord.gy}`);
      const isUnlocked = idx < unlockedBarns;
      const slot = farm.animals?.[idx];
      const pos = gridToIso(coord.gx, coord.gy);
      const wrap = this.add.container(pos.x, pos.y).setDepth(isoDepth(coord.gx, coord.gy, 18));

      const pad = this.add.image(0, -4, isUnlocked ? 'barn_pad_open' : 'barn_pad_locked');
      wrap.add(pad);

      if (isUnlocked && slot?.animalId) {
        const prog = getAnimalProgress(slot, nowMs);
        const aniImg = this.add.image(0, -18, `animal_${slot.animalId}`);
        aniImg.setScale(0.68 + 0.32 * prog.pct);
        wrap.add(aniImg);

        this.tweens.add({
          targets: aniImg,
          y: -24,
          yoyo: true,
          repeat: -1,
          duration: 720 + idx * 140,
          ease: 'Sine.easeInOut',
        });

        if (prog.mature) {
          const text = prog.byproductReady ? '🥛 Thu ngay!' : '🔪 Đủ lớn';
          wrap.add(this.createBadge(text, prog.byproductReady ? '#0284c7' : '#e11d48', -58));
        } else {
          wrap.add(this.createBadge(`⏳ ${prog.remainingSec}s`, '#b45309', -54));
        }
      }

      this.registerInteractiveContainer(wrap, 96, 68, {
        type: 'animal',
        index: idx,
        gx: coord.gx,
        gy: coord.gy,
      });
      this.entityLayer.add(wrap);
    });

    // 4. ĐỒ TRANG TRÍ ĐÃ ĐẶT TRÊN SÂN
    (farm.decorations || []).forEach((deco) => {
      this.occupiedCells.add(`${deco.gx},${deco.gy}`);
      const pos = gridToIso(deco.gx, deco.gy);
      const wrap = this.add.container(pos.x, pos.y - 16).setDepth(isoDepth(deco.gx, deco.gy, 22));
      const texKey = `deco_${deco.decoId}`;
      const sprite = this.add.image(0, -12, this.textures.exists(texKey) ? texKey : 'deco_flower_bed');
      wrap.add(sprite);
      this.registerInteractiveContainer(wrap, 70, 74, {
        type: 'decoration',
        uid: deco.uid,
        decoId: deco.decoId,
        gx: deco.gx,
        gy: deco.gy,
      });
      this.entityLayer.add(wrap);
    });
  }
}
