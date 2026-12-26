import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  FARM_CROPS,
  FARM_ANIMALS,
  getUnlockedPlotCount,
  getUnlockedBarnCount,
  getPlotProgress,
  getAnimalProgress,
} from '../data/farmData';

function makeLabelSprite(text, bgColor = 'rgba(15, 23, 42, 0.82)', textColor = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = bgColor;
    const r = 24;
    const w = 304;
    const h = 56;
    const x = 8;
    const y = 8;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.8, 0.64, 1);
  return sprite;
}

function tagInteractive(obj, payload) {
  obj.userData = { ...obj.userData, interactive: payload };
  obj.traverse((child) => {
    child.userData = { ...child.userData, interactive: payload };
  });
}

function buildHouseMesh(level = 1) {
  const g = new THREE.Group();
  const wallColors = ['#fde68a', '#fed7aa', '#fef2f2', '#fef3c7'];
  const roofColors = ['#b45309', '#dc2626', '#be123c', '#f59e0b'];
  const wColor = wallColors[Math.min(3, level - 1)];
  const rColor = roofColors[Math.min(3, level - 1)];

  const baseW = level >= 3 ? 3.2 : 2.6;
  const baseH = level >= 3 ? 2.2 : 1.55;
  const baseD = level >= 3 ? 2.8 : 2.3;

  // Nền đá
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(baseW + 0.4, 0.25, baseD + 0.4),
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 })
  );
  plinth.position.y = 0.125;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Thân nhà
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(baseW, baseH, baseD),
    new THREE.MeshStandardMaterial({ color: wColor, roughness: 0.7 })
  );
  body.position.y = 0.25 + baseH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Mái nhà chóp nón 4 cạnh xoay 45 độ
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(baseW, baseD) * 0.82, level >= 4 ? 1.8 : 1.35, 4),
    new THREE.MeshStandardMaterial({ color: rColor, roughness: 0.5, metalness: level >= 4 ? 0.35 : 0.05 })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.25 + baseH + (level >= 4 ? 0.85 : 0.65);
  roof.castShadow = true;
  g.add(roof);

  // Cửa gỗ + ánh đèn ấm
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.95, 0.12),
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 })
  );
  door.position.set(0, 0.72, baseD / 2 + 0.05);
  g.add(door);

  const winMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 0.65,
  });
  [-0.8, 0.8].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.1), winMat);
    win.position.set(wx, 1.15, baseD / 2 + 0.04);
    g.add(win);
  });

  // Lầu 2 & Tháp vàng cho Lv.3 - Lv.4
  if (level >= 3) {
    const balcony = new THREE.Mesh(
      new THREE.BoxGeometry(baseW + 0.35, 0.16, 0.75),
      new THREE.MeshStandardMaterial({ color: '#fecdd3', roughness: 0.6 })
    );
    balcony.position.set(0, 1.65, baseD / 2 + 0.3);
    g.add(balcony);
  }
  if (level >= 4) {
    const turret = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.54, 1.9, 10),
      new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.5 })
    );
    turret.position.set(-baseW / 2 - 0.15, 1.2, -0.5);
    turret.castShadow = true;
    g.add(turret);

    const turretRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.64, 0.9, 10),
      new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.5, roughness: 0.3 })
    );
    turretRoof.position.set(-baseW / 2 - 0.15, 2.55, -0.5);
    g.add(turretRoof);
  }

  const label = makeLabelSprite(`🏡 Nhà Lv.${level}`, 'rgba(190, 18, 60, 0.85)');
  label.position.set(0, baseH + (level >= 4 ? 2.4 : 1.9), 0);
  g.add(label);

  return g;
}

function buildSlaughterhouseMesh(level = 1, activeCount = 0, readyCount = 0) {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    color: level >= 3 ? '#fee2e2' : '#fed7aa',
    roughness: 0.75,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: level >= 4 ? '#f59e0b' : '#991b1b',
    roughness: 0.55,
    metalness: level >= 4 ? 0.35 : 0.1,
  });

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(3.1, 0.22, 2.5),
    new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.9 })
  );
  base.position.y = 0.11;
  base.receiveShadow = true;
  g.add(base);

  const hall = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.55, 2.15), wallMat);
  hall.position.y = 0.22 + 0.775;
  hall.castShadow = true;
  g.add(hall);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.35, 2.45), roofMat);
  roof.position.y = 1.92;
  roof.castShadow = true;
  g.add(roof);

  // Ống khói gạch
  const chimney = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.3, 1.45, 8),
    new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: 0.85 })
  );
  chimney.position.set(0.85, 2.45, -0.45);
  chimney.castShadow = true;
  g.add(chimney);

  // Bếp & thớt chế biến trước cửa
  const table = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.52, 0.65),
    new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.8 })
  );
  table.position.set(-0.2, 0.48, 1.42);
  table.castShadow = true;
  g.add(table);

  const furnace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.38, 0.55, 10),
    new THREE.MeshStandardMaterial({
      color: '#334155',
      emissive: activeCount > 0 ? '#ea580c' : '#000000',
      emissiveIntensity: activeCount > 0 ? 1.1 : 0,
    })
  );
  furnace.position.set(0.8, 0.5, 1.38);
  g.add(furnace);

  const statusSuffix = readyCount > 0 ? ` (${readyCount} xong!)` : activeCount > 0 ? ` (${activeCount} đang nấu)` : '';
  const label = makeLabelSprite(
    `🔪 Lò Mổ Lv.${level}${statusSuffix}`,
    readyCount > 0 ? 'rgba(217, 119, 6, 0.92)' : 'rgba(127, 29, 29, 0.85)'
  );
  label.position.set(0, 3.2, 0);
  g.add(label);

  return g;
}

function buildCropVisual(cropId, pct) {
  const g = new THREE.Group();
  const cfg = FARM_CROPS[cropId];
  if (!cfg) return g;

  const s = 0.25 + 0.75 * Math.min(1, Math.max(0, pct));
  const stemMat = new THREE.MeshStandardMaterial({ color: pct >= 1 ? cfg.color : '#22c55e', roughness: 0.7 });

  if (cropId === 'wheat') {
    for (let k = -1; k <= 1; k++) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.85, 6), stemMat);
      stalk.position.set(k * 0.22, 0.42, (k % 2) * 0.14);
      stalk.rotation.z = k * 0.14;
      g.add(stalk);
    }
  } else if (cropId === 'carrot') {
    const bulb = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.35, 8),
      new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.6 })
    );
    bulb.rotation.x = Math.PI;
    bulb.position.y = 0.15;
    g.add(bulb);
    const tops = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.48, 7),
      new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.7 })
    );
    tops.position.y = 0.52;
    g.add(tops);
  } else if (cropId === 'golden_peach') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.13, 0.72, 7),
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 })
    );
    trunk.position.y = 0.36;
    g.add(trunk);
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 10, 8),
      new THREE.MeshStandardMaterial({ color: pct >= 1 ? '#fb7185' : '#4ade80', roughness: 0.75 })
    );
    crown.position.y = 0.86;
    g.add(crown);
  } else {
    const bush = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 9, 8),
      new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.75 })
    );
    bush.position.y = 0.32;
    g.add(bush);
    if (pct >= 0.45) {
      const fruitMat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        roughness: 0.35,
        emissive: pct >= 1 ? cfg.color : '#000000',
        emissiveIntensity: pct >= 1 ? 0.35 : 0,
      });
      [[-0.18, 0.45, 0.24], [0.2, 0.42, 0.2], [0, 0.58, -0.15]].forEach(([fx, fy, fz]) => {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), fruitMat);
        fruit.position.set(fx, fy, fz);
        g.add(fruit);
      });
    }
  }

  g.scale.set(s, s, s);
  return g;
}

function buildAnimalVisual(animalId, pct) {
  const g = new THREE.Group();
  const cfg = FARM_ANIMALS[animalId];
  if (!cfg) return g;

  const scale = 0.48 + 0.52 * Math.min(1, Math.max(0, pct));

  if (animalId === 'chicken') {
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#fde047', roughness: 0.65 })
    );
    body.scale.set(1.15, 0.95, 0.95);
    body.position.y = 0.34;
    g.add(body);
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.18, 6),
      new THREE.MeshStandardMaterial({ color: '#f97316' })
    );
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.38, 0.42, 0);
    g.add(beak);
    const comb = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.12, 0.08),
      new THREE.MeshStandardMaterial({ color: '#ef4444' })
    );
    comb.position.set(0.12, 0.68, 0);
    g.add(comb);
  } else if (animalId === 'pig') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.48, 0.48),
      new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.65 })
    );
    body.position.y = 0.38;
    g.add(body);
    const snout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: '#fb7185' })
    );
    snout.rotation.z = Math.PI / 2;
    snout.position.set(0.42, 0.38, 0);
    g.add(snout);
  } else if (animalId === 'cow') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.56, 0.54),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 })
    );
    body.position.y = 0.48;
    g.add(body);
    const spot = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.32, 0.57),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.8 })
    );
    spot.position.set(-0.08, 0.52, 0);
    g.add(spot);
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.36, 0.36),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 })
    );
    head.position.set(0.56, 0.62, 0);
    g.add(head);
  } else {
    // golden_goose
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#fef9c3', roughness: 0.45, metalness: 0.2 })
    );
    body.scale.set(1.25, 0.85, 0.9);
    body.position.y = 0.38;
    g.add(body);
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.12, 0.52, 8),
      new THREE.MeshStandardMaterial({ color: '#fde047', metalness: 0.3, roughness: 0.35 })
    );
    neck.position.set(0.34, 0.68, 0);
    neck.rotation.z = -0.25;
    g.add(neck);
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.16, 5),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.6 })
    );
    crown.position.set(0.4, 1.0, 0);
    g.add(crown);
  }

  g.scale.set(scale, scale, scale);
  return g;
}

function buildGuardDogMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.42, 0.38),
    new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.75 })
  );
  body.position.y = 0.34;
  body.castShadow = true;
  g.add(body);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.32, 0.32),
    new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.75 })
  );
  head.position.set(0.36, 0.52, 0);
  g.add(head);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.04, 6, 12),
    new THREE.MeshStandardMaterial({ color: '#dc2626' })
  );
  collar.rotation.y = Math.PI / 2;
  collar.position.set(0.24, 0.46, 0);
  g.add(collar);

  return g;
}

export default function Farm3DScene({
  farm,
  isVisiting = false,
  isStealthActive = false,
  onInteract,
}) {
  const containerRef = useRef(null);
  const onInteractRef = useRef(onInteract);
  useEffect(() => {
    onInteractRef.current = onInteract;
  }, [onInteract]);

  const threeRef = useRef({
    scene: null,
    camera: null,
    renderer: null,
    worldGroup: null,
    animatedItems: [],
    smokePuffs: [],
    animId: 0,
    rotY: -0.35,
    rotX: 0.58,
    distance: 19.5,
  });

  // Khởi tạo WebGLRenderer 1 lần duy nhất
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const w = Math.max(container.clientWidth || 360, 260);
    const h = Math.max(container.clientHeight || 320, 240);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 120);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight('#ffffff', 0.88);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight('#fff7ed', 1.35);
    sun.position.set(11, 18, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 48;
    const d = 14;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const state = threeRef.current;
    state.scene = scene;
    state.camera = camera;
    state.renderer = renderer;
    state.worldGroup = worldGroup;

    const updateCameraPos = () => {
      const rx = Math.max(0.28, Math.min(1.12, state.rotX));
      const dist = Math.max(12, Math.min(28, state.distance));
      camera.position.set(
        dist * Math.cos(rx) * Math.sin(state.rotY),
        dist * Math.sin(rx),
        dist * Math.cos(rx) * Math.cos(state.rotY)
      );
      camera.lookAt(0, 0.7, 0);
    };
    updateCameraPos();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let movedDist = 0;
    let lastX = 0;
    let lastY = 0;

    const handlePointerDown = (e) => {
      dragging = true;
      movedDist = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const handlePointerMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      movedDist += Math.abs(dx) + Math.abs(dy);
      state.rotY -= dx * 0.008;
      state.rotX = Math.max(0.28, Math.min(1.12, state.rotX + dy * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const handlePointerUp = (e) => {
      if (!dragging) return;
      dragging = false;
      if (movedDist > 9) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(worldGroup.children, true);
      for (const hit of hits) {
        if (hit.object?.userData?.interactive) {
          onInteractRef.current?.(hit.object.userData.interactive);
          break;
        }
      }
    };
    const handleWheel = (e) => {
      e.preventDefault();
      state.distance = Math.max(12, Math.min(28, state.distance + e.deltaY * 0.015));
    };

    const canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('wheel', handleWheel, { passive: false });

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nw = Math.max(200, Math.floor(entry.contentRect.width));
      const nh = Math.max(180, Math.floor(entry.contentRect.height));
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    const clock = new THREE.Clock();
    const animate = () => {
      const t = clock.getElapsedTime();
      updateCameraPos();

      for (const item of state.animatedItems) {
        if (item.kind === 'bob') {
          item.mesh.position.y = item.baseY + Math.sin(t * 2.8 + item.phase) * 0.08;
        } else if (item.kind === 'animal') {
          item.mesh.position.y = item.baseY + Math.abs(Math.sin(t * 3.1 + item.phase)) * 0.09;
          item.mesh.rotation.y = item.baseRotY + Math.sin(t * 1.4 + item.phase) * 0.22;
        } else if (item.kind === 'ring') {
          item.mesh.rotation.z = t * 1.4;
          item.mesh.position.y = item.baseY + Math.sin(t * 3.2) * 0.09;
        }
      }

      for (const puff of state.smokePuffs) {
        const cycle = (t * 0.45 + puff.phase) % 1;
        puff.mesh.position.y = puff.baseY + cycle * 1.9;
        const sc = Math.max(0.2, 0.5 + cycle * 0.9);
        puff.mesh.scale.set(sc, sc, sc);
        puff.mesh.material.opacity = Math.max(0, 0.65 * (1 - cycle));
      }

      renderer.render(scene, camera);
      state.animId = requestAnimationFrame(animate);
    };
    state.animId = requestAnimationFrame(animate);

    return () => {
      if (state.animId) cancelAnimationFrame(state.animId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('wheel', handleWheel);
      renderer.dispose();
    };
  }, []);

  // Cập nhật các khối 3D khi farm / stealth / thăm nhà thay đổi
  useEffect(() => {
    const state = threeRef.current;
    const { worldGroup, scene } = state;
    if (!worldGroup || !scene || !farm) return;

    scene.fog = isStealthActive
      ? new THREE.FogExp2('#3b0764', 0.018)
      : isVisiting
      ? new THREE.FogExp2('#fff1f2', 0.01)
      : null;

    // Dọn GPU resources cũ
    while (worldGroup.children.length > 0) {
      const child = worldGroup.children.pop();
      child.traverse((n) => {
        if (n.geometry) n.geometry.dispose();
        if (n.material) {
          if (Array.isArray(n.material)) n.material.forEach((m) => m.dispose());
          else n.material.dispose();
        }
      });
    }
    state.animatedItems = [];
    state.smokePuffs = [];

    const nowMs = Date.now();
    const b = farm.buildings || { house: 1, garden: 1, barn: 1, slaughterhouse: 1 };
    const unlockedPlots = getUnlockedPlotCount(b.house);
    const unlockedBarns = getUnlockedBarnCount(b.barn);

    // 1. NỀN ĐẢO NÔNG TRẠI 3D
    const islandTop = new THREE.Mesh(
      new THREE.BoxGeometry(17.5, 0.6, 15.2),
      new THREE.MeshStandardMaterial({
        color: isStealthActive ? '#6ee7b7' : '#86efac',
        roughness: 0.9,
      })
    );
    islandTop.position.y = -0.3;
    islandTop.receiveShadow = true;
    worldGroup.add(islandTop);

    const islandEarth = new THREE.Mesh(
      new THREE.BoxGeometry(17.1, 1.35, 14.8),
      new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.95 })
    );
    islandEarth.position.y = -1.25;
    worldGroup.add(islandEarth);

    // Con đường đá chữ thập chia 4 phân khu rõ rệt
    const pathMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.92 });
    const pathH = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.04, 1.25), pathMat);
    pathH.position.set(0, 0.02, -0.4);
    pathH.receiveShadow = true;
    worldGroup.add(pathH);
    const pathV = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.04, 14.0), pathMat);
    pathV.position.set(-0.2, 0.02, 0);
    pathV.receiveShadow = true;
    worldGroup.add(pathV);

    // Ao nước nhỏ lấp lánh cạnh nhà
    const pond = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.35, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.2, metalness: 0.15 })
    );
    pond.position.set(-0.2, 0.02, -5.6);
    worldGroup.add(pond);

    // 2. NHÀ Ở CHÍNH (Góc Tây Bắc)
    const houseMesh = buildHouseMesh(b.house);
    houseMesh.position.set(-4.8, 0, -4.3);
    tagInteractive(houseMesh, { type: 'building', id: 'house' });
    worldGroup.add(houseMesh);

    // Chó Canh Vườn đứng trước cửa nhà nếu đang kích hoạt
    if (farm.guardActive) {
      const dog = buildGuardDogMesh();
      dog.position.set(-2.6, 0, -2.5);
      dog.rotation.y = 0.65;
      tagInteractive(dog, { type: 'building', id: 'house' });
      worldGroup.add(dog);
      state.animatedItems.push({ kind: 'bob', mesh: dog, baseY: 0, phase: 0.4 });
    }

    // 3. LÒ MỔ & BẾP CHẾ BIẾN (Góc Đông Bắc)
    const sq = Array.isArray(farm.slaughterQueue) ? farm.slaughterQueue : [];
    const activeCook = sq.filter((q) => q.readyAt > nowMs).length;
    const readyCook = sq.filter((q) => q.readyAt <= nowMs).length;
    const slaughterMesh = buildSlaughterhouseMesh(b.slaughterhouse, activeCook, readyCook);
    slaughterMesh.position.set(4.6, 0, -4.3);
    tagInteractive(slaughterMesh, { type: 'building', id: 'slaughterhouse' });
    worldGroup.add(slaughterMesh);

    if (activeCook > 0) {
      for (let sIdx = 0; sIdx < 3; sIdx++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 7, 6),
          new THREE.MeshStandardMaterial({ color: '#f8fafc', transparent: true, opacity: 0.6 })
        );
        puff.position.set(5.45, 3.3, -4.75);
        worldGroup.add(puff);
        state.smokePuffs.push({ mesh: puff, baseY: 3.3, phase: sIdx * 0.33 });
      }
    }

    // 4. KHU VƯỜN TRỒNG CÂY 6 LUỐNG (Góc Đông Nam)
    const gardenBanner = makeLabelSprite(`🌱 Vườn Lv.${b.garden}`, 'rgba(21, 128, 61, 0.88)');
    gardenBanner.position.set(4.4, 2.25, 1.0);
    tagInteractive(gardenBanner, { type: 'building', id: 'garden' });
    worldGroup.add(gardenBanner);

    const fenceColor = b.garden >= 4 ? '#f59e0b' : b.garden >= 3 ? '#16a34a' : b.garden >= 2 ? '#fb7185' : '#92400e';
    const gardenSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 1.1, 0.35),
      new THREE.MeshStandardMaterial({ color: fenceColor, roughness: 0.7 })
    );
    gardenSign.position.set(4.4, 0.55, 0.85);
    tagInteractive(gardenSign, { type: 'building', id: 'garden' });
    worldGroup.add(gardenSign);

    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const px = 2.4 + col * 2.1;
      const pz = 2.3 + row * 2.35;
      const isUnlocked = i < unlockedPlots;
      const plot = farm.plots?.[i];

      const plotGroup = new THREE.Group();
      plotGroup.position.set(px, 0, pz);

      const soil = new THREE.Mesh(
        new THREE.BoxGeometry(1.65, 0.16, 1.65),
        new THREE.MeshStandardMaterial({
          color: isUnlocked ? (plot?.cropId ? '#78350f' : '#92400e') : '#94a3b8',
          roughness: 0.95,
        })
      );
      soil.position.y = 0.08;
      soil.receiveShadow = true;
      plotGroup.add(soil);

      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(1.78, 0.1, 1.78),
        new THREE.MeshStandardMaterial({ color: isUnlocked ? '#d97706' : '#64748b', roughness: 0.85 })
      );
      rim.position.y = 0.04;
      plotGroup.add(rim);

      if (!isUnlocked) {
        const lockPost = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.55, 0.3),
          new THREE.MeshStandardMaterial({ color: '#475569' })
        );
        lockPost.position.y = 0.42;
        plotGroup.add(lockPost);
      } else if (plot?.cropId) {
        const prog = getPlotProgress(plot, nowMs);
        const plantMesh = buildCropVisual(plot.cropId, prog.pct);
        plantMesh.position.y = 0.14;
        plotGroup.add(plantMesh);

        if (prog.ready) {
          const halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.55, 0.06, 8, 18),
            new THREE.MeshStandardMaterial({
              color: '#facc15',
              emissive: '#facc15',
              emissiveIntensity: 0.9,
            })
          );
          halo.rotation.x = Math.PI / 2;
          halo.position.y = 1.35;
          plotGroup.add(halo);
          state.animatedItems.push({ kind: 'ring', mesh: halo, baseY: 1.35, phase: i });
        }
      }

      tagInteractive(plotGroup, { type: 'plot', index: i });
      worldGroup.add(plotGroup);
    }

    // 5. TRANG TRẠI CHĂN NUÔI 4 CHUỒNG (Góc Tây Nam)
    const barnBanner = makeLabelSprite(`🐄 Chuồng Lv.${b.barn}`, 'rgba(180, 83, 9, 0.88)');
    barnBanner.position.set(-4.5, 2.25, 1.0);
    tagInteractive(barnBanner, { type: 'building', id: 'barn' });
    worldGroup.add(barnBanner);

    const barnPost = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 1.2, 0.45),
      new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.8 })
    );
    barnPost.position.set(-4.5, 0.6, 0.85);
    tagInteractive(barnPost, { type: 'building', id: 'barn' });
    worldGroup.add(barnPost);

    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = -5.8 + col * 2.55;
      const bz = 2.45 + row * 2.5;
      const isUnlocked = i < unlockedBarns;
      const slot = farm.animals?.[i];

      const pen = new THREE.Group();
      pen.position.set(bx, 0, bz);

      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(2.05, 0.14, 1.95),
        new THREE.MeshStandardMaterial({
          color: isUnlocked ? '#fef3c7' : '#cbd5e1',
          roughness: 0.92,
        })
      );
      pad.position.y = 0.07;
      pad.receiveShadow = true;
      pen.add(pad);

      // Hàng rào gỗ quanh chuồng
      const railMat = new THREE.MeshStandardMaterial({ color: isUnlocked ? '#a16207' : '#64748b' });
      [
        [0, 0.28, -0.95, 2.05, 0.12, 0.08],
        [0, 0.28, 0.95, 2.05, 0.12, 0.08],
        [-0.98, 0.28, 0, 0.08, 0.12, 1.95],
        [0.98, 0.28, 0, 0.08, 0.12, 1.95],
      ].forEach(([rx, ry, rz, rw, rh, rd]) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rd), railMat);
        rail.position.set(rx, ry, rz);
        pen.add(rail);
      });

      if (!isUnlocked) {
        const lock = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.55, 0.35),
          new THREE.MeshStandardMaterial({ color: '#475569' })
        );
        lock.position.y = 0.42;
        pen.add(lock);
      } else if (slot?.animalId) {
        const prog = getAnimalProgress(slot, nowMs);
        const aniMesh = buildAnimalVisual(slot.animalId, prog.pct);
        aniMesh.position.y = 0.14;
        pen.add(aniMesh);
        state.animatedItems.push({
          kind: 'animal',
          mesh: aniMesh,
          baseY: 0.14,
          baseRotY: (i % 2 === 0 ? 0.25 : -0.35),
          phase: i * 1.1,
        });

        if (prog.mature) {
          const halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.48, 0.055, 8, 16),
            new THREE.MeshStandardMaterial({
              color: prog.byproductReady ? '#38bdf8' : '#f43f5e',
              emissive: prog.byproductReady ? '#38bdf8' : '#f43f5e',
              emissiveIntensity: 0.85,
            })
          );
          halo.rotation.x = Math.PI / 2;
          halo.position.y = 1.45;
          pen.add(halo);
          state.animatedItems.push({ kind: 'ring', mesh: halo, baseY: 1.45, phase: i * 0.7 });
        }
      }

      tagInteractive(pen, { type: 'animal', index: i });
      worldGroup.add(pen);
    }
  }, [farm, isVisiting, isStealthActive]);

  const handleZoom = (delta) => {
    threeRef.current.distance = Math.max(12, Math.min(28, threeRef.current.distance + delta));
  };

  const handleResetView = () => {
    threeRef.current.rotY = -0.35;
    threeRef.current.rotX = 0.58;
    threeRef.current.distance = 19.5;
  };

  return (
    <div className="relative w-full h-full min-h-0 select-none overflow-hidden rounded-2xl">
      <div
        ref={containerRef}
        className={`w-full h-full cursor-grab active:cursor-grabbing ${
          isStealthActive
            ? 'bg-gradient-to-b from-purple-950 via-indigo-900 to-fuchsia-950'
            : isVisiting
            ? 'bg-gradient-to-b from-amber-100 via-rose-100 to-emerald-100'
            : 'bg-gradient-to-b from-sky-200 via-cyan-50 to-emerald-100'
        }`}
      />
      {/* Bộ điều khiển camera 3D nổi gọn góc phải */}
      <div className="absolute right-2.5 bottom-2.5 flex flex-col gap-1 z-10">
        <button
          type="button"
          onClick={() => handleZoom(-2.5)}
          className="w-8 h-8 rounded-xl bg-white/90 hover:bg-white text-slate-700 font-bold shadow border border-slate-200 flex items-center justify-center text-sm cursor-pointer"
          title="Phóng to"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => handleZoom(2.5)}
          className="w-8 h-8 rounded-xl bg-white/90 hover:bg-white text-slate-700 font-bold shadow border border-slate-200 flex items-center justify-center text-sm cursor-pointer"
          title="Thu nhỏ"
        >
          −
        </button>
        <button
          type="button"
          onClick={handleResetView}
          className="w-8 h-8 rounded-xl bg-white/90 hover:bg-white text-slate-700 font-bold shadow border border-slate-200 flex items-center justify-center text-xs cursor-pointer"
          title="Góc nhìn chuẩn"
        >
          ↺
        </button>
      </div>
    </div>
  );
}
