import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Bug, RotateCw } from 'lucide-react';

// Tạo CanvasTexture chữ monogram đôi lứa cho Thẻ Gỗ Khắc Tên
function createMonogramTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 112);
    ctx.fillStyle = '#991b1b';
    ctx.font = 'bold 46px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text || 'B ♥ H', 128, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Tạo bông hoa đào 5 cánh 3D hoàn chỉnh
function createPeachBlossomGroup(petalMat, centerMat, scale = 1, isBud = false) {
  const group = new THREE.Group();
  if (isBud) {
    const budGeo = new THREE.SphereGeometry(0.11 * scale, 10, 10);
    budGeo.scale(0.85, 1.3, 0.85);
    const bud = new THREE.Mesh(budGeo, petalMat);
    group.add(bud);
    return group;
  }

  const petalGeo = new THREE.SphereGeometry(0.13 * scale, 10, 8);
  petalGeo.scale(1, 0.32, 1.35);

  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    const petal = new THREE.Mesh(petalGeo, petalMat);
    petal.position.set(Math.cos(angle) * 0.13 * scale, 0.02, Math.sin(angle) * 0.13 * scale);
    petal.rotation.y = -angle + Math.PI / 2;
    petal.rotation.x = 0.28;
    group.add(petal);
  }

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.065 * scale, 10, 8), centerMat);
  core.position.y = 0.04 * scale;
  group.add(core);
  return group;
}

// Tạo nhánh cong 3D từ mảng điểm
function createBranchMesh(points, rStart, rEnd, material) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 14;
  const radSegs = 8;
  const geo = new THREE.TubeGeometry(curve, segs, rStart, radSegs, false);

  // Thuôn nhỏ dần từ gốc tới ngọn
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const ringIdx = Math.floor(i / (radSegs + 1));
    const t = Math.min(1, ringIdx / segs);
    curve.getPointAt(t, center);
    v.fromBufferAttribute(pos, i).sub(center);
    const factor = (rStart + (rEnd - rStart) * t) / Math.max(0.001, rStart);
    v.multiplyScalar(factor).add(center);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, curve };
}

export default function PeachTree3DScene({
  level = 1,
  pot,
  placedDecor = {},
  backdropId = 'spring_day',
  activeEffect = null,
  hasPest = false,
  hasDew = false,
  pestSecondsLeft = null,
  dewSecondsLeft = null,
  coupleMonogram = 'B ♥ H',
  onTreeClick,
  onCollectBonus,
}) {
  const mountRef = useRef(null);
  const effectRef = useRef(activeEffect);
  const onTreeClickRef = useRef(onTreeClick);

  useEffect(() => {
    effectRef.current = activeEffect;
    onTreeClickRef.current = onTreeClick;
  });

  const lanternsCount = Math.min(4, placedDecor?.lantern || 0);
  const lixiCount = Math.min(4, placedDecor?.lixi || 0);
  const firecrackerCount = Math.min(2, placedDecor?.firecracker || 0);
  const charmCount = Math.min(2, placedDecor?.charm || 0);
  const butterflyCount = Math.min(3, placedDecor?.butterfly || 0);
  const birdCount = Math.min(2, placedDecor?.bird || 0);
  const flowerRingCount = Math.min(2, placedDecor?.flower_ring || 0);
  const goldBarCount = Math.min(2, placedDecor?.gold_bar || 0);
  const luckyCoinCount = Math.min(2, placedDecor?.lucky_coin || 0);
  const hasCrystalHeart = (placedDecor?.crystal_heart || 0) >= 1;
  const hasCoupleTag = (placedDecor?.couple_tag || 0) >= 1;
  const hasStarlight = (placedDecor?.starlight || 0) >= 1;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      container.innerHTML =
        '<div class="p-8 text-center text-xs text-rose-700 font-semibold">🌸 Cây Đào 3D đang nghỉ ngơi (thiết bị chưa bật WebGL).</div>';
      return;
    }

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 340;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = backdropId === 'tet_night' ? 1.15 : 1.08;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 2.35, 6.4);
    camera.lookAt(0, 1.45, 0);

    // Ánh sáng 3D nhiều lớp tạo khối sâu sắc nét
    const hemiLight = new THREE.HemisphereLight(
      backdropId === 'tet_night' ? 0xfde68a : 0xfff1f2,
      backdropId === 'tet_night' ? 0x311022 : 0x854d0e,
      backdropId === 'tet_night' ? 0.95 : 1.25
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      backdropId === 'tet_night' ? 0xfbbf24 : 0xfff7ed,
      backdropId === 'tet_night' ? 1.85 : 2.1
    );
    keyLight.position.set(4.5, 7.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.bias = -0.001;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
      backdropId === 'tet_night' ? 0xf43f5e : 0xfbcfe8,
      1.1
    );
    rimLight.position.set(-4.5, 4.0, -4.0);
    scene.add(rimLight);

    const warmCoreLight = new THREE.PointLight(0xfacc15, backdropId === 'tet_night' ? 2.0 : 0.7, 8);
    warmCoreLight.position.set(0, 2.2, 1.2);
    scene.add(warmCoreLight);

    // Nhóm xoay chính (kéo 360 độ)
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // === 1. ĐÔN GỖ + THẢM ĐỎ TẾT + ĐỔ BÓNG ===
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.15, 48),
      new THREE.MeshBasicMaterial({
        color: backdropId === 'tet_night' ? 0x090105 : 0x881337,
        transparent: true,
        opacity: 0.22,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = -0.02;
    rootGroup.add(shadowDisc);

    // Bệ gỗ tròn 3D (Đôn trưng đào Tết)
    const standMat = new THREE.MeshStandardMaterial({
      color: 0x5c2d16,
      roughness: 0.42,
      metalness: 0.12,
    });
    const standBase = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.62, 0.24, 48), standMat);
    standBase.position.y = 0.12;
    standBase.receiveShadow = true;
    rootGroup.add(standBase);

    const goldRingMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.25,
      metalness: 0.85,
    });
    const standTrim = new THREE.Mesh(new THREE.TorusGeometry(1.46, 0.032, 12, 64), goldRingMat);
    standTrim.rotation.x = Math.PI / 2;
    standTrim.position.y = 0.24;
    rootGroup.add(standTrim);

    // Khăn trải lụa đỏ đặt trên đôn
    const matCloth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.16, 1.2, 0.04, 48),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 })
    );
    matCloth.position.y = 0.26;
    matCloth.receiveShadow = true;
    rootGroup.add(matCloth);

    // === 2. CHẬU CÂY 3D THEO MẪU ĐÃ CHỌN ===
    const potPrimary = pot?.primary || '#c2410c';
    const potSecondary = pot?.secondary || '#7c2d12';
    const potRimColor = pot?.rim || '#fdba74';
    const isMetallicPot = pot?.id === 'gold' || pot?.id === 'royal';
    const isCrystalPot = pot?.id === 'crystal';

    const potMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(potPrimary),
      roughness: isCrystalPot ? 0.12 : isMetallicPot ? 0.22 : 0.42,
      metalness: isMetallicPot ? 0.78 : isCrystalPot ? 0.1 : 0.08,
      clearcoat: isCrystalPot || pot?.id === 'porcelain' || pot?.id === 'jade' ? 0.9 : 0.35,
      clearcoatRoughness: 0.15,
    });
    const potAccentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(potRimColor),
      roughness: 0.28,
      metalness: 0.65,
    });
    const potFootMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(potSecondary),
      roughness: 0.5,
      metalness: 0.2,
    });

    // Thân chậu uốn cong bằng LatheGeometry
    const potPoints = [
      new THREE.Vector2(0.0, 0.28),
      new THREE.Vector2(0.68, 0.28),
      new THREE.Vector2(0.84, 0.55),
      new THREE.Vector2(0.95, 0.92),
      new THREE.Vector2(1.06, 1.06),
      new THREE.Vector2(0.94, 1.08),
      new THREE.Vector2(0.86, 0.96),
      new THREE.Vector2(0.0, 0.96),
    ];
    const potBody = new THREE.Mesh(new THREE.LatheGeometry(potPoints, 48), potMat);
    potBody.castShadow = true;
    potBody.receiveShadow = true;
    rootGroup.add(potBody);

    // Đế chậu & viền miệng chậu 3D
    const potFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.64, 0.1, 36), potFootMat);
    potFoot.position.y = 0.32;
    rootGroup.add(potFoot);

    const potRimTorus = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.065, 16, 48), potAccentMat);
    potRimTorus.rotation.x = Math.PI / 2;
    potRimTorus.position.y = 1.06;
    rootGroup.add(potRimTorus);

    // Đất ẩm tơi xốp + rêu xanh quanh gốc
    const soilGeo = new THREE.SphereGeometry(0.86, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42);
    soilGeo.scale(1, 0.28, 1);
    const soilMesh = new THREE.Mesh(
      soilGeo,
      new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.95 })
    );
    soilMesh.position.y = 0.94;
    soilMesh.receiveShadow = true;
    rootGroup.add(soilMesh);

    // Chữ "Phúc" / huy hiệu vàng nổi phía trước chậu
    const sealBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 24), potAccentMat);
    sealBadge.rotation.x = Math.PI / 2;
    sealBadge.position.set(0, 0.68, 0.9);
    rootGroup.add(sealBadge);

    // === 3. CÂY ĐÀO 3D 10 CẤP ĐỘ ===
    const treeGroup = new THREE.Group();
    treeGroup.position.y = 1.02;
    rootGroup.add(treeGroup);

    const barkMat = new THREE.MeshStandardMaterial({
      color: 0x5c3a21,
      roughness: 0.88,
      metalness: 0.04,
    });
    const youngStemMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.55,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const deepLeafMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });
    const petalMat = new THREE.MeshPhysicalMaterial({
      color: 0xfb7185,
      emissive: 0x881337,
      emissiveIntensity: 0.16,
      roughness: 0.35,
      clearcoat: 0.4,
    });
    const brightPetalMat = new THREE.MeshPhysicalMaterial({
      color: 0xfda4af,
      emissive: 0xbe123c,
      emissiveIntensity: 0.18,
      roughness: 0.32,
      clearcoat: 0.45,
    });
    const stamenMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });

    const leafGeo = new THREE.SphereGeometry(0.14, 10, 8);
    leafGeo.scale(0.65, 0.2, 1.55);

    const addLeafCluster = (pos, count = 2, scale = 1) => {
      for (let i = 0; i < count; i++) {
        const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMat : deepLeafMat);
        leaf.position.set(
          pos.x + (Math.random() - 0.5) * 0.22,
          pos.y + (Math.random() - 0.5) * 0.14,
          pos.z + (Math.random() - 0.5) * 0.22
        );
        leaf.scale.setScalar(scale);
        leaf.rotation.set(
          (Math.random() - 0.5) * 0.6,
          Math.random() * Math.PI * 2,
          (Math.random() - 0.5) * 0.7
        );
        leaf.castShadow = true;
        treeGroup.add(leaf);
      }
    };

    // Lưu vị trí đầu cành để gắn đồ trang trí & hoa đào
    const decorAnchors = [];

    if (level === 1) {
      // Hạt giống + mầm nhú tí xíu
      const seed = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 })
      );
      seed.scale.set(1.25, 0.75, 0.95);
      seed.position.y = 0.04;
      treeGroup.add(seed);

      const sprout = createBranchMesh(
        [new THREE.Vector3(0, 0.04, 0), new THREE.Vector3(0.03, 0.28, 0.02), new THREE.Vector3(0.06, 0.45, 0)],
        0.045,
        0.018,
        youngStemMat
      );
      treeGroup.add(sprout.mesh);
      addLeafCluster(new THREE.Vector3(0.06, 0.45, 0), 2, 0.65);
      decorAnchors.push(new THREE.Vector3(0.06, 0.45, 0));
    } else if (level === 2) {
      const stem = createBranchMesh(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.04, 0.45, 0.03), new THREE.Vector3(0.02, 0.85, 0)],
        0.075,
        0.03,
        youngStemMat
      );
      treeGroup.add(stem.mesh);
      addLeafCluster(new THREE.Vector3(-0.18, 0.65, 0.05), 2, 0.95);
      addLeafCluster(new THREE.Vector3(0.2, 0.72, -0.04), 2, 0.95);
      const tipBud = createPeachBlossomGroup(petalMat, stamenMat, 0.75, true);
      tipBud.position.set(0.02, 0.88, 0);
      treeGroup.add(tipBud);
      decorAnchors.push(new THREE.Vector3(-0.2, 0.65, 0.1), new THREE.Vector3(0.22, 0.72, -0.05));
    } else {
      // Cấp 3 trở lên: thân bonsai uốn lượn 3D thật sự
      const trunkThick = level >= 9 ? 0.24 : level >= 6 ? 0.19 : level >= 4 ? 0.14 : 0.1;
      const heightScale = level >= 8 ? 1.15 : level >= 5 ? 1.0 : 0.82;

      const mainTrunk = createBranchMesh(
        [
          new THREE.Vector3(0.06, -0.05, 0.04),
          new THREE.Vector3(-0.2, 0.65 * heightScale, 0.1),
          new THREE.Vector3(0.18, 1.35 * heightScale, -0.06),
          new THREE.Vector3(-0.05, 2.05 * heightScale, 0.05),
          new THREE.Vector3(0.08, 2.55 * heightScale, 0.02),
        ],
        trunkThick,
        trunkThick * 0.28,
        barkMat
      );
      treeGroup.add(mainTrunk.mesh);

      const branchConfigs = [
        // Nhánh trái thấp
        {
          minLevel: 3,
          pts: [
            new THREE.Vector3(-0.12, 0.75 * heightScale, 0.08),
            new THREE.Vector3(-0.62, 1.05 * heightScale, 0.22),
            new THREE.Vector3(-1.12, 1.32 * heightScale, 0.16),
          ],
          r0: trunkThick * 0.56,
          r1: 0.03,
        },
        // Nhánh phải giữa
        {
          minLevel: 3,
          pts: [
            new THREE.Vector3(0.12, 1.15 * heightScale, -0.04),
            new THREE.Vector3(0.66, 1.42 * heightScale, 0.18),
            new THREE.Vector3(1.18, 1.62 * heightScale, 0.08),
          ],
          r0: trunkThick * 0.54,
          r1: 0.028,
        },
        // Nhánh sau sâu tạo khối 3D đa chiều
        {
          minLevel: 4,
          pts: [
            new THREE.Vector3(0.08, 1.32 * heightScale, -0.06),
            new THREE.Vector3(0.28, 1.72 * heightScale, -0.68),
            new THREE.Vector3(0.12, 2.06 * heightScale, -1.04),
          ],
          r0: trunkThick * 0.48,
          r1: 0.026,
        },
        // Nhánh trước chéo
        {
          minLevel: 4,
          pts: [
            new THREE.Vector3(-0.04, 1.55 * heightScale, 0.04),
            new THREE.Vector3(-0.34, 1.88 * heightScale, 0.65),
            new THREE.Vector3(-0.48, 2.15 * heightScale, 0.96),
          ],
          r0: trunkThick * 0.44,
          r1: 0.025,
        },
        // Nhánh tán trên trái
        {
          minLevel: 5,
          pts: [
            new THREE.Vector3(-0.02, 1.88 * heightScale, 0.04),
            new THREE.Vector3(-0.55, 2.22 * heightScale, -0.26),
            new THREE.Vector3(-0.92, 2.48 * heightScale, -0.22),
          ],
          r0: trunkThick * 0.38,
          r1: 0.024,
        },
        // Nhánh tán trên phải
        {
          minLevel: 5,
          pts: [
            new THREE.Vector3(0.04, 2.02 * heightScale, 0.02),
            new THREE.Vector3(0.56, 2.34 * heightScale, -0.22),
            new THREE.Vector3(0.88, 2.55 * heightScale, -0.14),
          ],
          r0: trunkThick * 0.36,
          r1: 0.024,
        },
      ];

      const blossomAnchors = [
        new THREE.Vector3(0.08, 2.56 * heightScale, 0.04),
        new THREE.Vector3(-0.18, 2.38 * heightScale, 0.22),
        new THREE.Vector3(0.24, 2.32 * heightScale, -0.18),
      ];

      branchConfigs.forEach((b) => {
        if (level < b.minLevel) return;
        const built = createBranchMesh(b.pts, b.r0, b.r1, barkMat);
        treeGroup.add(built.mesh);
        const midPt = built.curve.getPointAt(0.6);
        const endPt = built.curve.getPointAt(0.98);
        decorAnchors.push(endPt, midPt);
        blossomAnchors.push(endPt, midPt, built.curve.getPointAt(0.78));
      });

      // Tán lá xanh mượt
      blossomAnchors.forEach((pt, idx) => {
        const leafAmt = level >= 8 ? (idx % 2 === 0 ? 2 : 1) : level >= 5 ? 3 : 2;
        addLeafCluster(pt, leafAmt, level >= 5 ? 1.05 : 0.85);
      });

      // Nụ đào & Hoa đào 3D từ cấp 6 đến 10
      if (level === 6) {
        blossomAnchors.slice(0, 7).forEach((pt) => {
          const bud = createPeachBlossomGroup(petalMat, stamenMat, 0.72, true);
          bud.position.copy(pt).add(new THREE.Vector3(0, 0.06, 0));
          treeGroup.add(bud);
        });
      } else if (level === 7) {
        blossomAnchors.forEach((pt, i) => {
          const bud = createPeachBlossomGroup(i % 2 === 0 ? brightPetalMat : petalMat, stamenMat, 0.95, true);
          bud.position.copy(pt).add(new THREE.Vector3((i % 2 - 0.5) * 0.1, 0.08, 0.06));
          treeGroup.add(bud);
        });
      } else if (level >= 8) {
        const fullBloomRatio = level === 8 ? 0.35 : level === 9 ? 0.75 : 1.0;
        const clusterCount = level >= 10 ? 3 : level === 9 ? 2 : 1;

        blossomAnchors.forEach((pt, idx) => {
          for (let c = 0; c < clusterCount; c++) {
            const offset = new THREE.Vector3(
              (Math.sin(idx * 3.1 + c * 2.1) * 0.22),
              (Math.cos(idx * 2.3 + c) * 0.16) + 0.06,
              (Math.cos(idx * 1.9 + c * 2.7) * 0.22)
            );
            const isBloom = idx / Math.max(1, blossomAnchors.length) <= fullBloomRatio || c === 0;
            const flower = createPeachBlossomGroup(
              (idx + c) % 2 === 0 ? brightPetalMat : petalMat,
              stamenMat,
              isBloom ? 0.88 + ((idx + c) % 3) * 0.14 : 0.82,
              !isBloom
            );
            flower.position.copy(pt).add(offset);
            flower.rotation.set(
              (Math.random() - 0.5) * 0.8,
              Math.random() * Math.PI * 2,
              (Math.random() - 0.5) * 0.8
            );
            treeGroup.add(flower);
          }
        });
      }
    }

    // Bảo đảm đủ tọa độ treo đồ trang trí ngay cả ở cấp thấp
    while (decorAnchors.length < 8) {
      const ang = (decorAnchors.length * Math.PI * 2) / 6;
      decorAnchors.push(new THREE.Vector3(Math.cos(ang) * 0.62, 0.9 + (decorAnchors.length % 3) * 0.35, Math.sin(ang) * 0.55));
    }

    // === 4. ĐỒ TRANG TRÍ 3D ĐÃ MUA & TREO LÊN CÂY ===
    const swingingItems = [];
    const animatedButterflies = [];
    const twinklingOrbs = [];

    const lanternRedMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });

    // Đèn lồng đỏ 3D
    for (let i = 0; i < lanternsCount; i++) {
      const anchor = decorAnchors[i % decorAnchors.length];
      const pivot = new THREE.Group();
      pivot.position.copy(anchor);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6), goldRingMat);
      cord.position.y = -0.11;
      pivot.add(cord);

      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), lanternRedMat);
      globe.scale.set(1, 0.88, 1);
      globe.position.y = -0.26;
      pivot.add(globe);

      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 12), goldRingMat);
      capTop.position.y = -0.15;
      const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 12), goldRingMat);
      capBot.position.y = -0.37;
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 8), goldRingMat);
      tassel.position.y = -0.46;
      pivot.add(capTop, capBot, tassel);

      treeGroup.add(pivot);
      swingingItems.push({ pivot, phase: i * 1.4, amp: 0.09 });
    }

    // Bao lì xì đỏ vàng 3D
    for (let i = 0; i < lixiCount; i++) {
      const anchor = decorAnchors[(i + 2) % decorAnchors.length];
      const pivot = new THREE.Group();
      pivot.position.copy(anchor).add(new THREE.Vector3(0.06, -0.02, 0.06));
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), goldRingMat);
      cord.position.y = -0.09;
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.21, 0.03), lanternRedMat);
      pouch.position.y = -0.24;
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.036, 12), goldRingMat);
      coin.rotation.x = Math.PI / 2;
      coin.position.y = -0.22;
      pivot.add(cord, pouch, coin);
      treeGroup.add(pivot);
      swingingItems.push({ pivot, phase: i * 1.8 + 0.5, amp: 0.11 });
    }

    // Dây pháo đỏ 3D
    for (let i = 0; i < firecrackerCount; i++) {
      const anchor = decorAnchors[(i + 1) % decorAnchors.length];
      const pivot = new THREE.Group();
      pivot.position.copy(anchor).add(new THREE.Vector3(0, -0.04, 0.08));
      for (let k = 0; k < 4; k++) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.1, 8), lanternRedMat);
        tube.position.set(k % 2 === 0 ? -0.04 : 0.04, -0.1 - k * 0.09, 0);
        tube.rotation.z = k % 2 === 0 ? 0.45 : -0.45;
        pivot.add(tube);
      }
      treeGroup.add(pivot);
      swingingItems.push({ pivot, phase: i * 2.1, amp: 0.08 });
    }

    // Chuông gió tim 3D
    for (let i = 0; i < charmCount; i++) {
      const anchor = decorAnchors[(i + 4) % decorAnchors.length];
      const pivot = new THREE.Group();
      pivot.position.copy(anchor);
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.12, 12), brightPetalMat);
      bell.position.y = -0.16;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8), goldRingMat);
      rod.position.y = -0.3;
      pivot.add(bell, rod);
      treeGroup.add(pivot);
      swingingItems.push({ pivot, phase: i * 1.1, amp: 0.14 });
    }

    // Chim én mùa xuân 3D
    const birdMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 });
    const birdBellyMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
    for (let i = 0; i < birdCount; i++) {
      const anchor = decorAnchors[(i + 3) % decorAnchors.length];
      const bird = new THREE.Group();
      bird.position.copy(anchor).add(new THREE.Vector3(0, 0.12, 0));
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), birdMat);
      body.scale.set(1.25, 0.9, 0.85);
      const chest = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), birdBellyMat);
      chest.position.set(0.04, -0.02, 0);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), birdMat);
      head.position.set(0.11, 0.07, 0);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), goldRingMat);
      beak.rotation.z = -Math.PI / 2;
      beak.position.set(0.19, 0.06, 0);
      bird.add(body, chest, head, beak);
      if (i % 2 === 1) bird.rotation.y = Math.PI;
      treeGroup.add(bird);
      swingingItems.push({ pivot: bird, phase: i * 2, amp: 0.05 });
    }

    // Bướm xuân 3D bay lượn đập cánh quanh tán đào
    const butterflyMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xdb2777,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < butterflyCount; i++) {
      const bf = new THREE.Group();
      const wingGeo = new THREE.CircleGeometry(0.11, 10);
      wingGeo.scale(1.2, 0.85, 1);
      const leftWing = new THREE.Mesh(wingGeo, butterflyMat);
      leftWing.position.x = -0.07;
      const rightWing = new THREE.Mesh(wingGeo, butterflyMat);
      rightWing.position.x = 0.07;
      bf.add(leftWing, rightWing);
      treeGroup.add(bf);
      animatedButterflies.push({
        group: bf,
        leftWing,
        rightWing,
        radius: 1.05 + i * 0.24,
        baseY: 1.35 + i * 0.42,
        speed: 0.7 + i * 0.18,
        offset: i * 2.1,
      });
    }

    // Vòng hoa đào phát sáng 3D
    for (let i = 0; i < flowerRingCount; i++) {
      const anchor = decorAnchors[(i + 5) % decorAnchors.length];
      const ringGroup = new THREE.Group();
      ringGroup.position.copy(anchor);
      for (let p = 0; p < 6; p++) {
        const ang = (p * Math.PI * 2) / 6;
        const miniFlower = createPeachBlossomGroup(brightPetalMat, stamenMat, 0.55, false);
        miniFlower.position.set(Math.cos(ang) * 0.16, Math.sin(ang) * 0.16, 0);
        ringGroup.add(miniFlower);
      }
      treeGroup.add(ringGroup);
    }

    // Thẻ gỗ khắc tên đôi lứa (Texture động 3D)
    let monogramTexture = null;
    if (hasCoupleTag) {
      monogramTexture = createMonogramTexture(coupleMonogram);
      const tagPivot = new THREE.Group();
      tagPivot.position.set(0.02, 0.95, 0.18);
      const tagCord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 6), goldRingMat);
      tagCord.position.y = -0.08;
      const tagBoard = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.28, 0.045),
        [
          standMat,
          standMat,
          standMat,
          standMat,
          new THREE.MeshStandardMaterial({ map: monogramTexture, roughness: 0.45 }),
          standMat,
        ]
      );
      tagBoard.position.y = -0.26;
      tagPivot.add(tagCord, tagBoard);
      treeGroup.add(tagPivot);
      swingingItems.push({ pivot: tagPivot, phase: 0.4, amp: 0.07 });
    }

    // Đèn đom đóm lấp lánh trên tán
    if (hasStarlight) {
      const orbGeo = new THREE.SphereGeometry(0.045, 10, 10);
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI * 2) / 12;
        const orbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        const orb = new THREE.Mesh(orbGeo, orbMat);
        orb.position.set(
          Math.cos(ang) * (0.65 + (i % 3) * 0.28),
          1.25 + (i % 4) * 0.34,
          Math.sin(ang) * (0.65 + (i % 3) * 0.28)
        );
        treeGroup.add(orb);
        twinklingOrbs.push({ mesh: orb, phase: i * 0.9 });
      }
    }

    // Thỏi vàng tài lộc 3D
    for (let i = 0; i < goldBarCount; i++) {
      const anchor = decorAnchors[(i + 6) % decorAnchors.length];
      const pivot = new THREE.Group();
      pivot.position.copy(anchor);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), goldRingMat);
      cord.position.y = -0.08;
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.11), goldRingMat);
      barBase.position.y = -0.2;
      const barTop = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), goldRingMat);
      barTop.scale.set(1.2, 0.7, 0.85);
      barTop.position.y = -0.15;
      pivot.add(cord, barBase, barTop);
      treeGroup.add(pivot);
      swingingItems.push({ pivot, phase: i * 1.6 + 0.3, amp: 0.1 });
    }

    // Đồng tiền cổ ngũ đế 3D
    for (let i = 0; i < luckyCoinCount; i++) {
      const anchor = decorAnchors[(i + 7) % decorAnchors.length];
      const pivot = new THREE.Group();
      pivot.position.copy(anchor).add(new THREE.Vector3(-0.05, 0, 0.06));
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), lanternRedMat);
      cord.position.y = -0.08;
      const coinRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.028, 10, 20), goldRingMat);
      coinRing.position.y = -0.24;
      pivot.add(cord, coinRing);
      treeGroup.add(pivot);
      swingingItems.push({ pivot, phase: i * 1.9 + 0.8, amp: 0.12 });
    }

    // Pha lê trái tim đôi 3D
    if (hasCrystalHeart) {
      const crystalMat = new THREE.MeshPhysicalMaterial({
        color: 0xf43f5e,
        emissive: 0xdb2777,
        emissiveIntensity: 0.45,
        roughness: 0.12,
        clearcoat: 1,
      });
      const heartPivot = new THREE.Group();
      heartPivot.position.set(0, 2.25, 0.35);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), goldRingMat);
      cord.position.y = -0.09;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), crystalMat);
      gem.scale.set(1, 1.25, 0.72);
      gem.position.y = -0.28;
      heartPivot.add(cord, gem);
      treeGroup.add(heartPivot);
      swingingItems.push({ pivot: heartPivot, phase: 0.2, amp: 0.12 });
    }

    // === 5. HẠT KHÔNG KHÍ / CÁNH HOA RƠI 3D + HIỆU ỨNG CHĂM CÂY ===
    const ambientCount = level >= 9 ? 52 : 28;
    const ambientParticles = [];
    const ambientGeo =
      level >= 9 ? new THREE.CircleGeometry(0.055, 7) : new THREE.SphereGeometry(0.032, 6, 6);
    const ambientMat = new THREE.MeshBasicMaterial({
      color: level >= 9 ? 0xfda4af : backdropId === 'tet_night' ? 0xfef08a : 0xfecdd3,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < ambientCount; i++) {
      const p = new THREE.Mesh(ambientGeo, ambientMat);
      p.position.set(
        (Math.random() - 0.5) * 4.8,
        Math.random() * 4.2 + 0.3,
        (Math.random() - 0.5) * 3.8
      );
      scene.add(p);
      ambientParticles.push({
        mesh: p,
        vy: level >= 9 ? -(0.008 + Math.random() * 0.01) : 0.004 + Math.random() * 0.006,
        sway: Math.random() * Math.PI * 2,
      });
    }

    // Hạt hiệu ứng tương tác (Nước / Nắng / Phân / Nhạc)
    const fxGroup = new THREE.Group();
    scene.add(fxGroup);
    const fxParticles = [];
    const fxGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const fxMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(fxGeo, fxMat.clone());
      m.position.set((Math.random() - 0.5) * 1.9, 1.5 + Math.random() * 2.2, (Math.random() - 0.5) * 1.9);
      fxGroup.add(m);
      fxParticles.push({ mesh: m, seed: Math.random() * 10 });
    }

    // === 6. TƯƠNG TÁC XOAY 360° BẰNG CHUỘT / CHẠM ===
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let dragDist = 0;
    let targetRotY = 0.22;
    let currentRotY = 0.22;
    let targetRotX = 0.04;
    let currentRotX = 0.04;
    let tapBounce = 0;

    const canvas = renderer.domElement;
    const onPointerDown = (e) => {
      isDragging = true;
      dragDist = 0;
      const pt = e.touches ? e.touches[0] : e;
      prevX = pt.clientX;
      prevY = pt.clientY;
    };
    const onPointerMove = (e) => {
      if (!isDragging) return;
      const pt = e.touches ? e.touches[0] : e;
      const dx = pt.clientX - prevX;
      const dy = pt.clientY - prevY;
      dragDist += Math.hypot(dx, dy);
      targetRotY += dx * 0.011;
      targetRotX = Math.max(-0.22, Math.min(0.45, targetRotX + dy * 0.005));
      prevX = pt.clientX;
      prevY = pt.clientY;
    };
    const onPointerUp = () => {
      if (isDragging && dragDist < 7) {
        tapBounce = 1;
        if (onTreeClickRef.current) onTreeClickRef.current();
      }
      isDragging = false;
    };

    canvas.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    canvas.addEventListener('touchstart', onPointerDown, { passive: true });
    window.addEventListener('touchmove', onPointerMove, { passive: true });
    window.addEventListener('touchend', onPointerUp);

    const onResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // === 7. RENDER LOOP ===
    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const t = clock.getElapsedTime();

      if (!isDragging) {
        targetRotY += 0.0028;
      }
      currentRotY += (targetRotY - currentRotY) * 0.08;
      currentRotX += (targetRotX - currentRotX) * 0.08;

      rootGroup.rotation.y = currentRotY;
      rootGroup.rotation.x = currentRotX;

      // Hiệu ứng nhún nảy đàn hồi khi chạm hoặc vừa chăm sóc
      if (tapBounce > 0.01 || effectRef.current) {
        const boost = effectRef.current ? 0.045 * Math.sin(t * 10) : Math.sin(tapBounce * Math.PI) * 0.08;
        treeGroup.scale.set(1 + boost * 0.6, 1 + boost, 1 + boost * 0.6);
        tapBounce *= 0.88;
      } else {
        treeGroup.scale.set(1, 1, 1);
      }

      // Đung đưa đồ treo theo gió xuân
      swingingItems.forEach((item) => {
        item.pivot.rotation.z = Math.sin(t * 1.9 + item.phase) * item.amp;
      });

      // Bướm vỗ cánh bay vòng
      animatedButterflies.forEach((bf) => {
        const a = t * bf.speed + bf.offset;
        bf.group.position.set(
          Math.cos(a) * bf.radius,
          bf.baseY + Math.sin(t * 2.5 + bf.offset) * 0.14,
          Math.sin(a) * bf.radius
        );
        bf.group.rotation.y = -a;
        const flap = Math.sin(t * 14 + bf.offset) * 0.65;
        bf.leftWing.rotation.y = flap;
        bf.rightWing.rotation.y = -flap;
      });

      // Đèn đom đóm nhấp nháy
      twinklingOrbs.forEach((orb) => {
        const s = 0.72 + Math.sin(t * 3.8 + orb.phase) * 0.35;
        orb.mesh.scale.setScalar(s);
      });

      // Cánh hoa / bụi tiên trôi nhẹ
      ambientParticles.forEach((p) => {
        p.mesh.position.y += p.vy;
        p.mesh.position.x += Math.sin(t * 0.9 + p.sway) * 0.004;
        p.mesh.rotation.z += 0.02;
        if (p.vy < 0 && p.mesh.position.y < 0.1) {
          p.mesh.position.y = 4.2;
          p.mesh.position.x = (Math.random() - 0.5) * 4.2;
        } else if (p.vy > 0 && p.mesh.position.y > 4.4) {
          p.mesh.position.y = 0.25;
        }
      });

      // Hạt tương tác (Nước / Nắng / Phân / Nhạc)
      const activeFx = effectRef.current;
      const fxColorHex =
        activeFx === 'water'
          ? 0x38bdf8
          : activeFx === 'sun'
          ? 0xfacc15
          : activeFx === 'nutrient'
          ? 0x34d399
          : activeFx === 'music'
          ? 0xf472b6
          : 0xffffff;

      fxParticles.forEach((fp, i) => {
        if (activeFx && activeFx !== 'tap') {
          fp.mesh.material.color.setHex(fxColorHex);
          fp.mesh.material.opacity = 0.9;
          if (activeFx === 'water') {
            fp.mesh.position.y -= 0.055;
            if (fp.mesh.position.y < 0.9) fp.mesh.position.y = 3.8;
          } else {
            fp.mesh.position.y += 0.032;
            fp.mesh.position.x = Math.cos(t * 2 + i) * (0.6 + (i % 3) * 0.35);
            fp.mesh.position.z = Math.sin(t * 2 + i) * (0.6 + (i % 3) * 0.35);
            if (fp.mesh.position.y > 3.9) fp.mesh.position.y = 1.0;
          }
        } else {
          fp.mesh.material.opacity = 0;
        }
      });

      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      canvas.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      canvas.removeEventListener('touchstart', onPointerDown);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('touchend', onPointerUp);
      window.removeEventListener('resize', onResize);
      if (monogramTexture) monogramTexture.dispose();
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [
    level,
    pot?.id,
    pot?.primary,
    pot?.secondary,
    pot?.rim,
    backdropId,
    lanternsCount,
    lixiCount,
    firecrackerCount,
    charmCount,
    butterflyCount,
    birdCount,
    flowerRingCount,
    goldBarCount,
    luckyCoinCount,
    hasCrystalHeart,
    hasCoupleTag,
    hasStarlight,
    coupleMonogram,
  ]);

  const formatCountdown = (sec) => {
    if (typeof sec !== 'number' || sec < 0) return '';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="relative w-full h-[300px] sm:h-[360px] mx-auto select-none z-10">
      {/* Hào quang nền phía sau sân khấu 3D */}
      <div
        className={`pointer-events-none absolute inset-4 rounded-full blur-3xl opacity-65 ${
          backdropId === 'tet_night'
            ? 'bg-gradient-to-tr from-amber-500/35 via-rose-500/25 to-purple-500/30'
            : backdropId === 'golden_palace'
            ? 'bg-gradient-to-tr from-yellow-400/45 via-amber-400/35 to-red-500/35'
            : backdropId === 'cherry_mist'
            ? 'bg-gradient-to-tr from-pink-300/50 via-rose-200/45 to-sky-200/35'
            : backdropId === 'lantern_street'
            ? 'bg-gradient-to-tr from-orange-400/40 via-amber-300/35 to-rose-400/35'
            : 'bg-gradient-to-tr from-rose-300/45 via-amber-200/40 to-pink-300/45'
        }`}
      />

      {/* Hiệu ứng banner nổi khi chăm sóc */}
      {activeEffect === 'water' && (
        <div className="absolute inset-x-0 top-3 flex justify-center gap-3 pointer-events-none z-20 animate-bounce text-xl">
          <span>💧</span><span>💧</span><span>💧</span>
        </div>
      )}
      {activeEffect === 'sun' && (
        <div className="absolute top-3 right-8 pointer-events-none z-20 animate-pulse text-3xl drop-shadow-[0_0_16px_rgba(250,204,21,0.9)]">
          ☀️
        </div>
      )}
      {activeEffect === 'nutrient' && (
        <div className="absolute inset-x-0 top-4 flex justify-center gap-4 pointer-events-none z-20 animate-ping text-xl">
          <span>✨</span><span>🌟</span><span>✨</span>
        </div>
      )}
      {activeEffect === 'music' && (
        <div className="absolute inset-x-0 top-3 flex justify-center gap-3 pointer-events-none z-20 animate-bounce text-xl">
          <span>🎵</span><span>🎶</span><span>🎵</span>
        </div>
      )}

      {/* Nút bắt sâu & sương muối (dọn để không bị tụt EXP, không cho EXP) */}
      {hasPest && (
        <button
          type="button"
          onClick={() => onCollectBonus('pest')}
          className={`absolute top-12 left-3 sm:left-6 z-30 border-2 border-b-4 shadow-lg rounded-full px-3 py-1.5 text-xs font-bold flex items-center gap-1 animate-bounce hover:scale-105 active:translate-y-0.5 transition cursor-pointer ${
            typeof pestSecondsLeft === 'number' && pestSecondsLeft <= 45
              ? 'bg-red-600 border-red-200 text-white'
              : 'bg-white/95 border-amber-300 text-amber-800'
          }`}
          title="Dọn sâu để bảo vệ cây — để quá lâu sẽ bị tụt EXP!"
        >
          <Bug className={`w-3.5 h-3.5 ${typeof pestSecondsLeft === 'number' && pestSecondsLeft <= 45 ? 'text-yellow-200' : 'text-lime-600'}`} />
          <span>
            Bắt sâu!{typeof pestSecondsLeft === 'number' ? ` (${formatCountdown(pestSecondsLeft)})` : ''}
          </span>
        </button>
      )}
      {hasDew && (
        <button
          type="button"
          onClick={() => onCollectBonus('dew')}
          className={`absolute top-12 right-3 sm:right-6 z-30 border-2 border-b-4 shadow-lg rounded-full px-3 py-1.5 text-xs font-bold flex items-center gap-1 animate-pulse hover:scale-105 active:translate-y-0.5 transition cursor-pointer ${
            typeof dewSecondsLeft === 'number' && dewSecondsLeft <= 45
              ? 'bg-rose-600 border-rose-200 text-white'
              : 'bg-sky-50/95 border-sky-300 text-sky-700'
          }`}
          title="Lau sương muối bảo vệ cây — để quá lâu sẽ bị tụt EXP!"
        >
          <span>
            ❄️ Lau sương!{typeof dewSecondsLeft === 'number' ? ` (${formatCountdown(dewSecondsLeft)})` : ''}
          </span>
        </button>
      )}

      {/* Khung Canvas WebGL Three.js 3D */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-pan-y"
        aria-label="Mô hình cây đào 3D tương tác 360 độ"
      />

      {/* Gợi ý xoay 3D */}
      <div className="pointer-events-none absolute bottom-1.5 inset-x-0 flex justify-center">
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/25 backdrop-blur-xs text-[10px] font-semibold text-white/90 shadow-xs">
          <RotateCw className="w-3 h-3" />
          <span>Xoay 360°</span>
        </span>
      </div>
    </div>
  );
}
