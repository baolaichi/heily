import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

// Âm thanh gỗ gõ sỏi truyền thống (Web Audio API, không cần file ngoài)
function playOAnQuanSfx(type = 'drop') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!window.__oaqAudioCtx) {
      window.__oaqAudioCtx = new AudioCtx();
    }
    const ctx = window.__oaqAudioCtx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'pick') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.075);
    } else if (type === 'eat') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.06);
      osc.frequency.setValueAtTime(1180, now + 0.12);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.26);
    } else {
      // Tiếng sỏi chạm gỗ cách nhẹ
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340 + Math.random() * 90, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.045);
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.055);
    }
  } catch {
    // Bỏ qua nếu thiết bị chặn audio
  }
}

// Tọa độ local 12 ô trên bàn cờ 3D (khi boy ngồi nhìn từ phía +z):
//   0: Quan Trái (-x)
//   1..5: Hàng trên (của girl, từ trái sang phải)
//   6: Quan Phải (+x)
//   7..11: Hàng dưới (của boy, từ phải sang trái: 7 ở phải -> 11 ở trái)
const CELL_COORDS = [
  { x: -3.15, z: 0.0, isQuan: true },   // 0
  { x: -2.0, z: -0.78, isQuan: false }, // 1
  { x: -1.0, z: -0.78, isQuan: false }, // 2
  { x: 0.0, z: -0.78, isQuan: false },  // 3
  { x: 1.0, z: -0.78, isQuan: false },  // 4
  { x: 2.0, z: -0.78, isQuan: false },  // 5
  { x: 3.15, z: 0.0, isQuan: true },    // 6
  { x: 2.0, z: 0.78, isQuan: false },   // 7
  { x: 1.0, z: 0.78, isQuan: false },   // 8
  { x: 0.0, z: 0.78, isQuan: false },   // 9
  { x: -1.0, z: 0.78, isQuan: false },  // 10
  { x: -2.0, z: 0.78, isQuan: false },  // 11
];

function createWoodBoardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#7c2d12');
    grad.addColorStop(0.5, '#9a3412');
    grad.addColorStop(1, '#5c1f0c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Vân gỗ tự nhiên
    for (let i = 0; i < 65; i++) {
      const y = (i / 65) * 256;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(67, 20, 7, 0.28)' : 'rgba(251, 191, 36, 0.06)';
      ctx.lineWidth = 1.5 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + Math.sin(i) * 8, 340, y - Math.cos(i) * 8, 512, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBadgeTexture(labelText, isQuan, highlight) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 64);
    ctx.fillStyle = highlight
      ? '#dc2626'
      : isQuan
      ? 'rgba(120, 53, 15, 0.9)'
      : 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = highlight ? '#fde047' : 'rgba(253, 224, 71, 0.7)';
    ctx.lineWidth = 4;
    const x = 18;
    const y = 10;
    const w = 92;
    const h = 44;
    const r = 22;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(labelText, 64, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function OAnQuan3DScene({
  board,
  myRole = 'boy',
  isMyTurn = false,
  selectedCell = null,
  lastMove = null,
  onSelectCell,
  fillParent = false,
}) {
  const mountRef = useRef(null);
  const engineRef = useRef(null);

  const propsRef = useRef({
    board,
    myRole,
    isMyTurn,
    selectedCell,
    onSelectCell,
  });
  useEffect(() => {
    propsRef.current = { board, myRole, isMyTurn, selectedCell, onSelectCell };
  });

  const lastPlayedMoveIdRef = useRef(null);
  const animBoardRef = useRef(null);
  const activeTraceTimersRef = useRef([]);

  // === 1. KHỞI TẠO WEBGL BÀN CỜ Ô ĂN QUAN 3D (1 LẦN) ===
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      container.innerHTML =
        '<div class="p-6 text-center text-xs text-amber-800 font-semibold">♟️ Ô Ăn Quan 3D cần bật WebGL trên trình duyệt.</div>';
      return;
    }

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 260;
    const isMobile = (container.clientWidth || window.innerWidth) < 640;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    container.innerHTML = '';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    const fitCameraToAspect = (w, h) => {
      const aspect = Math.max(0.75, w / Math.max(1, h));
      const zoomScale = aspect < 1.45 ? 1.45 / aspect : 1.0;
      camera.aspect = w / h;
      camera.position.set(0, 5.8 * zoomScale, 5.35 * zoomScale);
      camera.lookAt(0, 0.05, 0);
      camera.updateProjectionMatrix();
    };
    fitCameraToAspect(width, height);

    // Ánh sáng ấm chiếu bàn gỗ dân gian
    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x78350f, 1.3);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.0);
    keyLight.position.set(3.5, 7.5, 4.5);
    keyLight.castShadow = true;
    const shadowSize = isMobile ? 512 : 1024;
    keyLight.shadow.mapSize.width = shadowSize;
    keyLight.shadow.mapSize.height = shadowSize;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfef08a, 0.9);
    rimLight.position.set(-4, 4, -4);
    scene.add(rimLight);

    // Nhóm bàn cờ xoay mượt theo người chơi (boy: 0 rad, girl: Math.PI)
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    // Chiếu cói nền dưới bàn cờ
    const matGeo = new THREE.BoxGeometry(8.6, 0.08, 3.9);
    const matMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
    const bambooMat = new THREE.Mesh(matGeo, matMat);
    bambooMat.position.y = -0.22;
    bambooMat.receiveShadow = true;
    boardGroup.add(bambooMat);

    // Thân bàn cờ gỗ gụ chạm vàng
    const woodTex = createWoodBoardTexture();
    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.42,
      metalness: 0.08,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.25,
      metalness: 0.85,
    });
    const pitInnerMat = new THREE.MeshStandardMaterial({
      color: 0x3b1206,
      roughness: 0.72,
    });
    const quanInnerMat = new THREE.MeshStandardMaterial({
      color: 0x450a0a,
      roughness: 0.65,
    });

    // Khối chính chữ nhật bo tròn (5 ô giữa) + 2 đầu bán nguyệt (Quan)
    const centerWood = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.34, 2.75), woodMat);
    centerWood.position.y = -0.02;
    centerWood.castShadow = true;
    centerWood.receiveShadow = true;
    boardGroup.add(centerWood);

    const endCapGeo = new THREE.CylinderGeometry(1.375, 1.375, 0.34, 32);
    [-2.55, 2.55].forEach((xPos) => {
      const cap = new THREE.Mesh(endCapGeo, woodMat);
      cap.position.set(xPos, -0.02, 0);
      cap.castShadow = true;
      cap.receiveShadow = true;
      boardGroup.add(cap);
    });

    // Đường viền chỉ vàng chạy ngang bàn cờ
    const dividerBeam = new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.05, 0.08), goldTrimMat);
    dividerBeam.position.set(0, 0.155, 0);
    boardGroup.add(dividerBeam);

    // Tạo 12 hốc ô + vòng sáng chọn + Sprite hiển thị số quân + nhóm chứa sỏi
    const pitGeo = new THREE.BoxGeometry(0.84, 0.08, 1.05);
    const quanPitGeo = new THREE.CylinderGeometry(1.06, 1.0, 0.08, 28);
    const hitDanGeo = new THREE.BoxGeometry(0.92, 0.42, 1.15);
    const ringGeo = new THREE.RingGeometry(0.38, 0.49, 28);
    const quanRingGeo = new THREE.RingGeometry(0.98, 1.1, 32);
    const invisibleMat = new THREE.MeshBasicMaterial({ visible: false });

    const pebbleGeo = new THREE.SphereGeometry(0.115, 12, 10);
    pebbleGeo.scale(1.12, 0.72, 1.0);
    const quanGeo = new THREE.OctahedronGeometry(0.27, 0);
    quanGeo.scale(1.0, 1.25, 1.0);

    const pebbleMats = [
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.25, metalness: 0.1 }), // Trắng ngà
      new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.22, metalness: 0.15 }), // Ngọc bích
      new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.25, metalness: 0.12 }), // Hồng đào
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.24, metalness: 0.15 }), // Lam ngọc
    ];
    const quanMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.4,
      roughness: 0.18,
      metalness: 0.85,
    });

    const cellNodes = [];
    const hitMeshes = [];

    CELL_COORDS.forEach((coord, idx) => {
      const pitMesh = new THREE.Mesh(
        coord.isQuan ? quanPitGeo : pitGeo,
        coord.isQuan ? quanInnerMat : pitInnerMat
      );
      pitMesh.position.set(coord.x, 0.13, coord.z);
      pitMesh.receiveShadow = true;
      boardGroup.add(pitMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: coord.isQuan ? 0xfacc15 : 0xfde047,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      });
      const ringMesh = new THREE.Mesh(coord.isQuan ? quanRingGeo : ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.set(coord.x, 0.18, coord.z);
      boardGroup.add(ringMesh);

      const stonesGroup = new THREE.Group();
      stonesGroup.position.set(coord.x, 0.19, coord.z);
      boardGroup.add(stonesGroup);

      const spriteMat = new THREE.SpriteMaterial({ transparent: true, depthTest: false });
      const badgeSprite = new THREE.Sprite(spriteMat);
      badgeSprite.scale.set(0.68, 0.34, 1);
      badgeSprite.position.set(coord.x, coord.isQuan ? 0.88 : 0.72, coord.z);
      boardGroup.add(badgeSprite);

      if (!coord.isQuan) {
        const hitMesh = new THREE.Mesh(hitDanGeo, invisibleMat);
        hitMesh.position.set(coord.x, 0.25, coord.z);
        hitMesh.userData = { cellIndex: idx };
        boardGroup.add(hitMesh);
        hitMeshes.push(hitMesh);
      }

      cellNodes.push({
        idx,
        coord,
        ringMesh,
        ringMat,
        stonesGroup,
        badgeSprite,
        spriteMat,
        lastKey: '',
      });
    });

    // Viên ngọc sáng bay theo khi đang rải quân / ăn quân
    const cursorStone = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 12),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
        roughness: 0.15,
        metalness: 0.6,
      })
    );
    cursorStone.visible = false;
    boardGroup.add(cursorStone);

    const cursorPulse = {
      active: false,
      targetX: 0,
      targetZ: 0,
      yOffset: 0.55,
      flashCell: -1,
      flashType: null,
      flashUntil: 0,
    };

    const updateBoardVisuals = (boardArr, selectedIdx, myTurnNow, roleNow) => {
      const homeSet = roleNow === 'girl' ? new Set([1, 2, 3, 4, 5]) : new Set([7, 8, 9, 10, 11]);
      (boardArr || []).forEach((cellData, idx) => {
        const node = cellNodes[idx];
        if (!node) return;
        const quan = Number(cellData?.quan || 0);
        const dan = Number(cellData?.dan || 0);
        const isSel = selectedIdx === idx;
        const isSelectable = myTurnNow && homeSet.has(idx) && dan > 0;

        // Vòng sáng tương tác
        if (isSel) {
          node.ringMat.color.setHex(0xf43f5e);
          node.ringMat.opacity = 0.95;
        } else if (cursorPulse.flashCell === idx && performance.now() < cursorPulse.flashUntil) {
          node.ringMat.color.setHex(cursorPulse.flashType === 'eat' ? 0x22c55e : 0xfacc15);
          node.ringMat.opacity = 0.95;
        } else if (isSelectable) {
          node.ringMat.color.setHex(0xfde047);
          node.ringMat.opacity = 0.42;
        } else {
          node.ringMat.opacity = 0;
        }

        const key = `${quan}-${dan}-${isSel ? 1 : 0}`;
        if (node.lastKey === key) return;
        node.lastKey = key;

        // Cập nhật số sỏi 3D trong ô
        while (node.stonesGroup.children.length > 0) {
          node.stonesGroup.remove(node.stonesGroup.children[0]);
        }

        if (quan > 0) {
          const qMesh = new THREE.Mesh(quanGeo, quanMat);
          qMesh.position.set(0, 0.25, 0);
          qMesh.castShadow = true;
          node.stonesGroup.add(qMesh);
        }

        const renderDanCount = Math.min(dan, 14);
        for (let s = 0; s < renderDanCount; s++) {
          const layer = Math.floor(s / 6);
          const posInLayer = s % 6;
          const angle = (posInLayer / 6) * Math.PI * 2 + layer * 0.45;
          const rad = posInLayer === 0 && layer === 0 ? 0 : node.coord.isQuan ? 0.42 : 0.21;
          const stone = new THREE.Mesh(pebbleGeo, pebbleMats[(idx + s) % pebbleMats.length]);
          stone.position.set(
            Math.cos(angle) * rad + (quan > 0 ? 0.25 : 0),
            0.08 + layer * 0.14,
            Math.sin(angle) * rad
          );
          stone.rotation.y = angle;
          stone.castShadow = true;
          node.stonesGroup.add(stone);
        }

        // Cập nhật nhãn số đếm
        if (node.spriteMat.map) node.spriteMat.map.dispose();
        const text = quan > 0 ? (dan > 0 ? `👑+${dan}` : '👑10') : `${dan}`;
        node.spriteMat.map = createBadgeTexture(text, node.coord.isQuan, isSel);
        node.spriteMat.needsUpdate = true;
      });
    };

    engineRef.current = {
      renderer,
      scene,
      camera,
      boardGroup,
      cellNodes,
      cursorStone,
      cursorPulse,
      updateBoardVisuals,
      resizeToContainer: () => {
        if (!mountRef.current || !renderer) return;
        const w = mountRef.current.clientWidth || 360;
        const h = mountRef.current.clientHeight || 260;
        if (w <= 0 || h <= 0) return;
        fitCameraToAspect(w, h);
        renderer.setSize(w, h);
      },
    };

    // === TƯƠNG TÁC KÉO GÓC NHÌN NHẸ + CHẠM Ô DÂN ===
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const canvas = renderer.domElement;

    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let dragDist = 0;
    let tiltX = 0;
    let yawOffset = 0;

    const getPt = (e) => (e.changedTouches?.[0] || e.touches?.[0] || e);

    const onDown = (e) => {
      isDragging = true;
      dragDist = 0;
      const pt = getPt(e);
      prevX = pt.clientX;
      prevY = pt.clientY;
    };

    const onMove = (e) => {
      if (!isDragging) return;
      const pt = getPt(e);
      const dx = pt.clientX - prevX;
      const dy = pt.clientY - prevY;
      dragDist += Math.hypot(dx, dy);
      yawOffset = Math.max(-0.35, Math.min(0.35, yawOffset + dx * 0.005));
      tiltX = Math.max(-0.18, Math.min(0.22, tiltX + dy * 0.004));
      prevX = pt.clientX;
      prevY = pt.clientY;
    };

    const onUp = (e) => {
      if (isDragging && dragDist < 8) {
        const pt = getPt(e);
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          pointerNdc.x = ((pt.clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdc.y = -((pt.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointerNdc, camera);
          const hits = raycaster.intersectObjects(hitMeshes, false);
          if (hits.length > 0) {
            const cellIndex = hits[0].object.userData.cellIndex;
            const { onSelectCell: cb, isMyTurn: myTurnNow, myRole: roleNow } = propsRef.current;
            const home = roleNow === 'girl' ? [1, 2, 3, 4, 5] : [7, 8, 9, 10, 11];
            const activeBoard = animBoardRef.current || propsRef.current.board;
            if (myTurnNow && home.includes(cellIndex) && (activeBoard?.[cellIndex]?.dan || 0) > 0) {
              playOAnQuanSfx('pick');
              if (cb) cb(cellIndex);
            }
          }
        }
      }
      isDragging = false;
    };

    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);

    const onResize = () => engineRef.current?.resizeToContainer();
    window.addEventListener('resize', onResize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    if (ro) ro.observe(container);

    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const t = clock.getElapsedTime();
      const { myRole: roleNow, isMyTurn: myTurnNow, selectedCell: selNow, board: liveBoard } = propsRef.current;

      const baseYaw = roleNow === 'girl' ? Math.PI : 0;
      const targetYaw = baseYaw + yawOffset;
      boardGroup.rotation.y += (targetYaw - boardGroup.rotation.y) * 0.12;
      boardGroup.rotation.x += (tiltX - boardGroup.rotation.x) * 0.12;

      if (!isDragging) {
        yawOffset *= 0.96;
        tiltX *= 0.96;
      }

      // Nhịp thở cho các Quân Quan vàng
      [0, 6].forEach((qIdx) => {
        const qStone = cellNodes[qIdx]?.stonesGroup?.children?.[0];
        if (qStone) {
          qStone.rotation.y = t * 1.4;
        }
      });

      // Bay viên ngọc dẫn đường khi đang mô phỏng từng bước rải quân
      if (cursorPulse.active) {
        cursorStone.visible = true;
        cursorStone.position.x += (cursorPulse.targetX - cursorStone.position.x) * 0.35;
        cursorStone.position.z += (cursorPulse.targetZ - cursorStone.position.z) * 0.35;
        cursorStone.position.y = cursorPulse.yOffset + Math.abs(Math.sin(t * 14)) * 0.28;
      } else {
        cursorStone.visible = false;
      }

      updateBoardVisuals(animBoardRef.current || liveBoard, selNow, myTurnNow, roleNow);

      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      canvas.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('touchstart', onDown);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
      window.removeEventListener('resize', onResize);
      if (ro) ro.disconnect();

      activeTraceTimersRef.current.forEach((id) => clearTimeout(id));
      activeTraceTimersRef.current = [];

      cellNodes.forEach((n) => {
        if (n.spriteMat.map) n.spriteMat.map.dispose();
        n.spriteMat.dispose();
        n.ringMat.dispose();
      });

      matGeo.dispose();
      matMat.dispose();
      woodTex.dispose();
      woodMat.dispose();
      goldTrimMat.dispose();
      pitInnerMat.dispose();
      quanInnerMat.dispose();
      pitGeo.dispose();
      quanPitGeo.dispose();
      hitDanGeo.dispose();
      ringGeo.dispose();
      quanRingGeo.dispose();
      invisibleMat.dispose();
      pebbleGeo.dispose();
      quanGeo.dispose();
      pebbleMats.forEach((m) => m.dispose());
      quanMat.dispose();
      cursorStone.geometry.dispose();
      cursorStone.material.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
  }, []);

  // === 2. PHÁT HOẠT ẢNH TỪNG BƯỚC RẢI SỎI & ĂN QUÂN KHI CÓ NƯỚC ĐI MỚI ===
  useEffect(() => {
    const moveId = lastMove?.moveId;
    if (!moveId || lastPlayedMoveIdRef.current === moveId) return;
    lastPlayedMoveIdRef.current = moveId;

    const trace = Array.isArray(lastMove.trace) ? lastMove.trace : [];
    const preBoard = Array.isArray(lastMove.boardBefore) ? lastMove.boardBefore : null;
    if (!preBoard || trace.length === 0) {
      animBoardRef.current = null;
      return;
    }

    activeTraceTimersRef.current.forEach((id) => clearTimeout(id));
    activeTraceTimersRef.current = [];

    const workingBoard = preBoard.map((c) => ({ quan: Number(c?.quan || 0), dan: Number(c?.dan || 0) }));
    animBoardRef.current = workingBoard.map((c) => ({ ...c }));

    let elapsed = 40;
    trace.forEach((stepItem) => {
      const delay = stepItem.type === 'eat' ? 240 : stepItem.type === 'pick' ? 160 : 120;
      elapsed += delay;
      const tid = setTimeout(() => {
        const eng = engineRef.current;
        const coord = CELL_COORDS[stepItem.cell];
        if (eng && coord) {
          eng.cursorPulse.active = true;
          eng.cursorPulse.targetX = coord.x;
          eng.cursorPulse.targetZ = coord.z;
          eng.cursorPulse.flashCell = stepItem.cell;
          eng.cursorPulse.flashType = stepItem.type;
          eng.cursorPulse.flashUntil = performance.now() + 260;
        }

        if (stepItem.type === 'pick') {
          workingBoard[stepItem.cell].dan = 0;
          playOAnQuanSfx('pick');
        } else if (stepItem.type === 'drop') {
          workingBoard[stepItem.cell].dan += 1;
          playOAnQuanSfx('drop');
        } else if (stepItem.type === 'eat') {
          workingBoard[stepItem.cell] = { quan: 0, dan: 0 };
          playOAnQuanSfx('eat');
        }
        animBoardRef.current = workingBoard.map((c) => ({ ...c }));
      }, elapsed);
      activeTraceTimersRef.current.push(tid);
    });

    const endTid = setTimeout(() => {
      if (engineRef.current) {
        engineRef.current.cursorPulse.active = false;
      }
      animBoardRef.current = null;
    }, elapsed + 220);
    activeTraceTimersRef.current.push(endTid);

    return () => {
      activeTraceTimersRef.current.forEach((id) => clearTimeout(id));
      activeTraceTimersRef.current = [];
    };
  }, [lastMove]);

  return (
    <div
      ref={mountRef}
      className={`w-full rounded-2xl overflow-hidden cursor-grab active:cursor-grabbing touch-pan-y select-none ${
        fillParent ? 'h-full min-h-[160px]' : 'h-[230px] sm:h-[290px]'
      }`}
      aria-label="Bàn cờ Ô Ăn Quan 3D tương tác"
    />
  );
}
