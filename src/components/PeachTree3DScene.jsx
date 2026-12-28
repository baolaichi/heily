import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Bug, RotateCw, Camera, Maximize2, Minimize2 } from 'lucide-react';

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

// Tạo cặp CanvasTexture hoa văn & độ nổi (bump) cho chậu 3D
function createPotSurfaceTextures(pot) {
  const primary = pot?.primary || '#c2410c';
  const secondary = pot?.secondary || '#7c2d12';
  const rim = pot?.rim || '#fdba74';
  const pattern = pot?.pattern || 'plain';

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 256;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d');

  if (cCtx && bCtx) {
    const grad = cCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, primary);
    grad.addColorStop(0.55, primary);
    grad.addColorStop(1, secondary);
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, 512, 256);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, 512, 256);

    if (pattern === 'floral') {
      // Họa tiết hoa đào / thanh hoa men sứ thủ công
      for (let i = 0; i < 10; i++) {
        const cx = 26 + i * 50;
        const cy = i % 2 === 0 ? 105 : 148;
        cCtx.strokeStyle = secondary;
        cCtx.lineWidth = 2.5;
        cCtx.beginPath();
        cCtx.moveTo(cx - 24, cy + 28);
        cCtx.quadraticCurveTo(cx, cy - 6, cx + 22, cy - 18);
        cCtx.stroke();

        for (let p = 0; p < 5; p++) {
          const ang = (p * Math.PI * 2) / 5;
          const px = cx + Math.cos(ang) * 9;
          const py = cy + Math.sin(ang) * 9;
          cCtx.fillStyle = rim;
          cCtx.beginPath();
          cCtx.arc(px, py, 5.2, 0, Math.PI * 2);
          cCtx.fill();

          bCtx.fillStyle = '#c8c8c8';
          bCtx.beginPath();
          bCtx.arc(px, py, 5, 0, Math.PI * 2);
          bCtx.fill();
        }
        cCtx.fillStyle = '#facc15';
        cCtx.beginPath();
        cCtx.arc(cx, cy, 3.6, 0, Math.PI * 2);
        cCtx.fill();
      }
      // Viền men gốm cổ
      cCtx.fillStyle = secondary;
      cCtx.fillRect(0, 22, 512, 8);
      cCtx.fillRect(0, 224, 512, 10);
    } else if (pattern === 'carved') {
      // Hồi văn chạm khắc nổi + đai đồng/vàng
      cCtx.strokeStyle = rim;
      cCtx.lineWidth = 4;
      bCtx.strokeStyle = '#ececec';
      bCtx.lineWidth = 5;
      for (let x = 0; x < 512; x += 32) {
        cCtx.strokeRect(x + 4, 34, 24, 18);
        cCtx.strokeRect(x + 10, 40, 12, 6);
        bCtx.strokeRect(x + 4, 34, 24, 18);

        cCtx.beginPath();
        cCtx.arc(x + 16, 134, 12, 0, Math.PI * 2);
        cCtx.stroke();
        bCtx.beginPath();
        bCtx.arc(x + 16, 134, 12, 0, Math.PI * 2);
        bCtx.stroke();
      }
      cCtx.fillStyle = rim;
      cCtx.fillRect(0, 208, 512, 8);
      bCtx.fillStyle = '#ffffff';
      bCtx.fillRect(0, 208, 512, 8);
    } else if (pattern === 'marble') {
      // Vân đá cẩm thạch / ngọc bích tự nhiên
      for (let v = 0; v < 18; v++) {
        cCtx.strokeStyle = v % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.12)';
        cCtx.lineWidth = 1.5 + (v % 3);
        cCtx.beginPath();
        let x = 0;
        let y = (v * 17) % 256;
        cCtx.moveTo(x, y);
        while (x < 512) {
          x += 32;
          y += Math.sin(x * 0.03 + v) * 18;
          cCtx.lineTo(x, y);
        }
        cCtx.stroke();
      }
    } else if (pattern === 'lacquer') {
      // Sơn mài khảm trai óng ánh
      const pearlColors = ['rgba(253,224,71,0.55)', 'rgba(244,114,182,0.45)', 'rgba(125,211,252,0.45)', 'rgba(255,255,255,0.5)'];
      for (let k = 0; k < 90; k++) {
        const px = (k * 73) % 512;
        const py = (k * 41) % 256;
        cCtx.fillStyle = pearlColors[k % pearlColors.length];
        cCtx.fillRect(px, py, 6 + (k % 5), 3 + (k % 4));
      }
      cCtx.fillStyle = rim;
      cCtx.fillRect(0, 26, 512, 5);
      cCtx.fillRect(0, 224, 512, 5);
    } else if (pattern === 'gem') {
      // Đường cắt giác pha lê bắt sáng
      for (let i = 0; i < 16; i++) {
        const x = i * 32;
        cCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.06)';
        cCtx.beginPath();
        cCtx.moveTo(x, 0);
        cCtx.lineTo(x + 32, 0);
        cCtx.lineTo(x + 16, 130);
        cCtx.closePath();
        cCtx.fill();

        bCtx.fillStyle = i % 2 === 0 ? '#b8b8b8' : '#6a6a6a';
        bCtx.beginPath();
        bCtx.moveTo(x, 0);
        bCtx.lineTo(x + 32, 0);
        bCtx.lineTo(x + 16, 130);
        bCtx.closePath();
        bCtx.fill();
      }
    } else if (pattern === 'dragon') {
      // Vảy rồng chạm khắc nổi & vân mây hoàng gia viền vàng đôi
      for (let row = 0; row < 5; row++) {
        const yBase = 56 + row * 28;
        const offsetX = (row % 2) * 16;
        for (let x = -16; x < 528; x += 32) {
          cCtx.strokeStyle = rim;
          cCtx.lineWidth = 2.6;
          cCtx.beginPath();
          cCtx.arc(x + offsetX, yBase, 16, 0, Math.PI);
          cCtx.stroke();

          bCtx.strokeStyle = '#f2f2f2';
          bCtx.lineWidth = 4;
          bCtx.beginPath();
          bCtx.arc(x + offsetX, yBase, 16, 0, Math.PI);
          bCtx.stroke();
        }
      }
      cCtx.fillStyle = rim;
      cCtx.fillRect(0, 20, 512, 7);
      cCtx.fillRect(0, 214, 512, 8);
      bCtx.fillStyle = '#ffffff';
      bCtx.fillRect(0, 20, 512, 7);
      bCtx.fillRect(0, 214, 512, 8);
    } else if (pattern === 'celadon') {
      // Men rạn ngọc cổ & cành tùng thanh tao
      cCtx.strokeStyle = 'rgba(15, 118, 110, 0.25)';
      cCtx.lineWidth = 1.2;
      bCtx.strokeStyle = '#585858';
      bCtx.lineWidth = 1.5;
      for (let i = 0; i < 40; i++) {
        const sx = (i * 67) % 512;
        const sy = (i * 37) % 240;
        cCtx.beginPath();
        cCtx.moveTo(sx, sy);
        cCtx.lineTo(sx + ((i % 3) - 1) * 26, sy + 28);
        cCtx.stroke();
        bCtx.beginPath();
        bCtx.moveTo(sx, sy);
        bCtx.lineTo(sx + ((i % 3) - 1) * 26, sy + 28);
        bCtx.stroke();
      }
      for (let x = 32; x < 512; x += 96) {
        cCtx.fillStyle = rim;
        cCtx.fillRect(x, 36, 48, 3);
        cCtx.beginPath();
        cCtx.arc(x + 24, 128, 14, 0, Math.PI * 2);
        cCtx.strokeStyle = secondary;
        cCtx.lineWidth = 2.5;
        cCtx.stroke();
      }
    } else {
      // Gốm xoay mộc
      for (let y = 12; y < 256; y += 14) {
        cCtx.fillStyle = 'rgba(0,0,0,0.07)';
        cCtx.fillRect(0, y, 512, 2);
        bCtx.fillStyle = '#606060';
        bCtx.fillRect(0, y, 512, 3);
      }
    }
  }

  const mapTex = new THREE.CanvasTexture(colorCanvas);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  mapTex.wrapS = THREE.RepeatWrapping;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.wrapS = THREE.RepeatWrapping;

  return { mapTex, bumpTex };
}

// Tạo huy hiệu thư pháp nổi giữa thân chậu 3D
function createPotSealTexture(pot) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = pot?.secondary || '#7c2d12';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = pot?.rim || '#facc15';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = pot?.rim || '#fef08a';
    ctx.font = 'bold 34px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pot?.seal || 'Phúc', 64, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Tạo chậu cây 3D đa hình khối nghệ nhân + vật liệu cao cấp
function buildLuxuryPot3D(pot, rootGroup) {
  const disposableTextures = [];
  const potPrimary = pot?.primary || '#c2410c';
  const potSecondary = pot?.secondary || '#7c2d12';
  const potRimColor = pot?.rim || '#fdba74';
  const shape = pot?.shape || 'classic';
  const finish = pot?.finish || 'matte';

  const { mapTex, bumpTex } = createPotSurfaceTextures(pot);
  const sealTex = createPotSealTexture(pot);
  disposableTextures.push(mapTex, bumpTex, sealTex);

  const isCrystal = finish === 'crystal' || finish === 'diamond';
  const isDiamond = finish === 'diamond';
  const isMetal = finish === 'gold' || finish === 'imperial' || finish === 'bronze';
  const isGlossy = finish === 'porcelain' || finish === 'glazed' || finish === 'lacquer' || finish === 'jade' || finish === 'marble';

  const potMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isCrystal ? potPrimary : '#ffffff'),
    map: isCrystal ? null : mapTex,
    bumpMap: bumpTex,
    bumpScale: shape === 'classic' ? 0.015 : 0.032,
    roughness: isCrystal ? 0.08 : isMetal ? (finish === 'bronze' ? 0.34 : 0.18) : isGlossy ? 0.18 : 0.56,
    metalness: isMetal ? 0.82 : finish === 'obsidian' ? 0.28 : isCrystal ? 0.12 : 0.06,
    clearcoat: isCrystal || isGlossy || isMetal ? 1.0 : 0.25,
    clearcoatRoughness: isCrystal ? 0.04 : 0.1,
    iridescence: isDiamond ? 1.0 : isCrystal ? 0.55 : finish === 'lacquer' ? 0.35 : 0,
    iridescenceIOR: 1.75,
    transparent: isCrystal,
    opacity: isCrystal ? 0.88 : 1,
    flatShading: shape === 'hex' || shape === 'faceted' || shape === 'diamond' || shape === 'footed',
  });

  const potAccentMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(potRimColor),
    roughness: 0.18,
    metalness: isCrystal ? 0.55 : 0.86,
    clearcoat: 0.85,
  });

  const potFootMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(potSecondary),
    roughness: isMetal ? 0.32 : 0.42,
    metalness: isMetal ? 0.72 : 0.22,
  });

  // Chọn profile & số cạnh theo dáng chậu
  let potPoints;
  let radialSegs = 48;
  if (shape === 'drum') {
    potPoints = [
      new THREE.Vector2(0.0, 0.3),
      new THREE.Vector2(0.72, 0.3),
      new THREE.Vector2(0.98, 0.56),
      new THREE.Vector2(1.03, 0.76),
      new THREE.Vector2(0.98, 0.96),
      new THREE.Vector2(1.04, 1.06),
      new THREE.Vector2(0.92, 1.08),
      new THREE.Vector2(0.86, 0.96),
      new THREE.Vector2(0.0, 0.96),
    ];
  } else if (shape === 'vase') {
    potPoints = [
      new THREE.Vector2(0.0, 0.3),
      new THREE.Vector2(0.62, 0.3),
      new THREE.Vector2(0.94, 0.54),
      new THREE.Vector2(0.86, 0.82),
      new THREE.Vector2(0.92, 0.96),
      new THREE.Vector2(1.08, 1.07),
      new THREE.Vector2(0.94, 1.09),
      new THREE.Vector2(0.86, 0.97),
      new THREE.Vector2(0.0, 0.97),
    ];
  } else if (shape === 'hex') {
    radialSegs = 6;
    potPoints = [
      new THREE.Vector2(0.0, 0.36),
      new THREE.Vector2(0.72, 0.36),
      new THREE.Vector2(0.92, 0.68),
      new THREE.Vector2(1.02, 0.98),
      new THREE.Vector2(1.12, 1.08),
      new THREE.Vector2(0.96, 1.08),
      new THREE.Vector2(0.88, 0.96),
      new THREE.Vector2(0.0, 0.96),
    ];
  } else if (shape === 'footed') {
    radialSegs = 8;
    potPoints = [
      new THREE.Vector2(0.0, 0.38),
      new THREE.Vector2(0.74, 0.38),
      new THREE.Vector2(0.88, 0.68),
      new THREE.Vector2(0.99, 0.98),
      new THREE.Vector2(1.08, 1.07),
      new THREE.Vector2(0.94, 1.08),
      new THREE.Vector2(0.86, 0.96),
      new THREE.Vector2(0.0, 0.96),
    ];
  } else if (shape === 'faceted' || shape === 'diamond') {
    radialSegs = shape === 'diamond' ? 12 : 10;
    potPoints = [
      new THREE.Vector2(0.0, 0.36),
      new THREE.Vector2(0.64, 0.36),
      new THREE.Vector2(0.98, 0.62),
      new THREE.Vector2(0.88, 0.78),
      new THREE.Vector2(1.06, 1.05),
      new THREE.Vector2(0.94, 1.08),
      new THREE.Vector2(0.86, 0.96),
      new THREE.Vector2(0.0, 0.96),
    ];
  } else if (shape === 'tripod' || shape === 'imperial') {
    potPoints = [
      new THREE.Vector2(0.0, 0.38),
      new THREE.Vector2(0.76, 0.38),
      new THREE.Vector2(1.02, 0.64),
      new THREE.Vector2(0.96, 0.92),
      new THREE.Vector2(1.08, 1.06),
      new THREE.Vector2(0.95, 1.08),
      new THREE.Vector2(0.86, 0.96),
      new THREE.Vector2(0.0, 0.96),
    ];
  } else {
    potPoints = [
      new THREE.Vector2(0.0, 0.28),
      new THREE.Vector2(0.68, 0.28),
      new THREE.Vector2(0.88, 0.58),
      new THREE.Vector2(0.97, 0.92),
      new THREE.Vector2(1.08, 1.06),
      new THREE.Vector2(0.95, 1.08),
      new THREE.Vector2(0.86, 0.96),
      new THREE.Vector2(0.0, 0.96),
    ];
  }

  const potBody = new THREE.Mesh(new THREE.LatheGeometry(potPoints, radialSegs), potMat);
  potBody.castShadow = true;
  potBody.receiveShadow = true;
  rootGroup.add(potBody);

  // Vành miệng 3D + đường chỉ vàng cổ chậu
  if (shape === 'hex' || shape === 'faceted' || shape === 'diamond' || shape === 'footed') {
    const polyRim = new THREE.Mesh(
      new THREE.CylinderGeometry(1.09, 1.05, 0.09, radialSegs),
      potAccentMat
    );
    polyRim.position.y = 1.04;
    rootGroup.add(polyRim);

    // Gân kim loại dọc các cạnh lục giác / đa giác
    const ribStep = shape === 'hex' || shape === 'footed' ? 1 : 2;
    for (let i = 0; i < radialSegs; i += ribStep) {
      const ang = (i * Math.PI * 2) / radialSegs;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.68, 0.04), potAccentMat);
      rib.position.set(Math.sin(ang) * 0.92, 0.72, Math.cos(ang) * 0.92);
      rib.rotation.y = ang;
      rib.rotation.x = -0.22;
      rootGroup.add(rib);
    }
  } else {
    const potRimTorus = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.068, 16, 48), potAccentMat);
    potRimTorus.rotation.x = Math.PI / 2;
    potRimTorus.position.y = 1.05;
    rootGroup.add(potRimTorus);

    const neckBand = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.025, 10, 48), potAccentMat);
    neckBand.rotation.x = Math.PI / 2;
    neckBand.position.y = 0.91;
    rootGroup.add(neckBand);
  }

  // Chân đế 3D theo dáng chậu
  if (shape === 'tripod') {
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3 + Math.PI / 6;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.36, 12), potFootMat);
      leg.position.set(Math.cos(ang) * 0.74, 0.36, Math.sin(ang) * 0.74);
      leg.rotation.z = Math.cos(ang) * 0.16;
      leg.rotation.x = -Math.sin(ang) * 0.16;
      leg.castShadow = true;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), potAccentMat);
      paw.position.set(Math.cos(ang) * 0.78, 0.25, Math.sin(ang) * 0.78);
      rootGroup.add(leg, paw);
    }
  } else if (shape === 'footed' || shape === 'imperial' || shape === 'hex') {
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI * 2) / 4 + Math.PI / 4;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.22), potFootMat);
      foot.position.set(Math.cos(ang) * 0.68, 0.33, Math.sin(ang) * 0.68);
      foot.rotation.y = ang;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.24), potAccentMat);
      cap.position.set(Math.cos(ang) * 0.68, 0.27, Math.sin(ang) * 0.68);
      cap.rotation.y = ang;
      rootGroup.add(foot, cap);
    }
  } else {
    const potFoot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.67, 0.11, isCrystal ? radialSegs : 40),
      potFootMat
    );
    potFoot.position.y = 0.32;
    rootGroup.add(potFoot);
  }

  // Đinh tán đồng vàng quanh trống hội / hoàng gia
  if (shape === 'drum' || shape === 'imperial') {
    const studGeo = new THREE.SphereGeometry(0.042, 10, 8);
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI * 2) / 12;
      const studTop = new THREE.Mesh(studGeo, potAccentMat);
      studTop.position.set(Math.cos(ang) * 0.99, 0.91, Math.sin(ang) * 0.99);
      const studBot = new THREE.Mesh(studGeo, potAccentMat);
      studBot.position.set(Math.cos(ang) * 0.87, 0.45, Math.sin(ang) * 0.87);
      rootGroup.add(studTop, studBot);
    }
  }

  // Đài sen 3D: 2 tầng 16 cánh sen ôm quanh thân chậu
  if (shape === 'lotus') {
    const petalGeo = new THREE.SphereGeometry(0.32, 12, 10);
    petalGeo.scale(0.68, 1.35, 0.28);
    for (let ring = 0; ring < 2; ring++) {
      const count = 8;
      const radius = ring === 0 ? 0.93 : 0.84;
      const yPos = ring === 0 ? 0.64 : 0.78;
      const tilt = ring === 0 ? 0.36 : 0.22;
      for (let i = 0; i < count; i++) {
        const ang = (i * Math.PI * 2) / count + ring * (Math.PI / count);
        const lotusPetal = new THREE.Mesh(petalGeo, ring === 0 ? potMat : potFootMat);
        lotusPetal.position.set(Math.sin(ang) * radius, yPos, Math.cos(ang) * radius);
        lotusPetal.rotation.y = ang;
        lotusPetal.rotation.x = tilt;
        lotusPetal.castShadow = true;
        const rimTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), potAccentMat);
        rimTip.position.set(Math.sin(ang) * (radius + 0.14), yPos + 0.32, Math.cos(ang) * (radius + 0.14));
        rootGroup.add(lotusPetal, rimTip);
      }
    }
  }

  // Tai quai 3D chạm khắc + đầu lân/vòng ngậm sang trọng (Đỉnh đồng, Hoàng Kim, Sa thạch, Cửu Long)
  if (shape === 'tripod') {
    for (const side of [-1, 1]) {
      const mount = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), potAccentMat);
      mount.scale.set(0.65, 1, 1);
      mount.position.set(side * 0.94, 0.94, 0);
      const ear = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 10, 24, Math.PI * 1.25), potAccentMat);
      ear.position.set(side * 0.96, 1.08, 0);
      ear.rotation.z = side > 0 ? -0.45 : 0.45;
      rootGroup.add(mount, ear);
    }
  } else if (shape === 'urn' || shape === 'imperial') {
    for (const side of [-1, 1]) {
      const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 16), potAccentMat);
      rosette.rotation.z = Math.PI / 2;
      rosette.position.set(side * 0.97, 0.74, 0);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 12, 24, Math.PI), potAccentMat);
      handle.position.set(side * 0.98, 0.72, 0);
      handle.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      rootGroup.add(rosette, handle);
      if (shape === 'imperial') {
        const dropRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 20), potAccentMat);
        dropRing.position.set(side * 1.1, 0.54, 0);
        dropRing.rotation.y = Math.PI / 2;
        rootGroup.add(dropRing);
      }
    }
  }

  // Đĩa lót chân chậu chạm khắc + vòng hạt ngọc cổ chậu cho chậu cao cấp
  if ((pot?.price || 0) > 0 || shape !== 'classic') {
    const saucerBase = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 0.92, 0.055, 36), potFootMat);
    saucerBase.position.y = 0.275;
    saucerBase.receiveShadow = true;
    const saucerRim = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.024, 10, 36), potAccentMat);
    saucerRim.rotation.x = Math.PI / 2;
    saucerRim.position.y = 0.295;
    rootGroup.add(saucerBase, saucerRim);

    const beadGeo = new THREE.SphereGeometry(0.032, 8, 8);
    const beadCount = 18;
    for (let b = 0; b < beadCount; b++) {
      const ang = (b * Math.PI * 2) / beadCount;
      const bead = new THREE.Mesh(beadGeo, potAccentMat);
      bead.position.set(Math.cos(ang) * 0.97, 0.91, Math.sin(ang) * 0.97);
      rootGroup.add(bead);
    }
  }

  // Nạm đá quý quanh thân cho các dòng chậu thượng hạng
  if (
    finish === 'gold' ||
    finish === 'imperial' ||
    finish === 'obsidian' ||
    finish === 'jade' ||
    (pot?.price || 0) >= 230
  ) {
    const gemStudGeo = new THREE.OctahedronGeometry(0.055, 0);
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(potRimColor),
      emissive: new THREE.Color(potPrimary),
      emissiveIntensity: 0.35,
      roughness: 0.1,
      clearcoat: 1,
    });
    for (let g = 0; g < 8; g++) {
      const ang = (g * Math.PI * 2) / 8 + Math.PI / 8;
      if (Math.abs(Math.cos(ang)) > 0.92 || Math.abs(Math.sin(ang)) > 0.92) continue;
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 8, 16), potAccentMat);
      const radius = 0.97;
      bezel.position.set(Math.sin(ang) * radius, 0.66, Math.cos(ang) * radius);
      bezel.rotation.y = ang;
      const gem = new THREE.Mesh(gemStudGeo, gemMat);
      gem.position.set(Math.sin(ang) * (radius + 0.015), 0.66, Math.cos(ang) * (radius + 0.015));
      gem.rotation.y = ang;
      rootGroup.add(bezel, gem);
    }
  }

  // Đính ngọc kim cương 3D trên vành chậu Kim Cương & Pha Lê
  let sparkleLight = null;
  if (isCrystal) {
    const coreGlow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.54, 1),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(potRimColor), transparent: true, opacity: 0.42 })
    );
    coreGlow.position.y = 0.68;
    rootGroup.add(coreGlow);

    sparkleLight = new THREE.PointLight(new THREE.Color(potPrimary), 1.35, 3.6);
    sparkleLight.position.set(0, 0.75, 1.25);
    rootGroup.add(sparkleLight);

    if (isDiamond) {
      const gemGeo = new THREE.OctahedronGeometry(0.068, 0);
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI * 2) / 12;
        const gem = new THREE.Mesh(gemGeo, potAccentMat);
        gem.position.set(Math.cos(ang) * 1.09, 1.05, Math.sin(ang) * 1.09);
        rootGroup.add(gem);
      }
    }
  }

  // Đất ẩm + các cụm rêu xanh 3D & đá cuội quanh gốc cây
  const soilGeo = new THREE.SphereGeometry(0.87, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42);
  soilGeo.scale(1, 0.28, 1);
  const soilMesh = new THREE.Mesh(
    soilGeo,
    new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.95 })
  );
  soilMesh.position.y = 0.94;
  soilMesh.receiveShadow = true;
  rootGroup.add(soilMesh);

  const mossMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.45 });
  for (let i = 0; i < 10; i++) {
    const ang = (i * Math.PI * 2) / 10 + 0.25;
    const rad = 0.44 + (i % 3) * 0.14;
    const moss = new THREE.Mesh(new THREE.SphereGeometry(0.095 + (i % 2) * 0.03, 8, 6), mossMat);
    moss.scale.set(1.25, 0.55, 1.05);
    moss.position.set(Math.cos(ang) * rad, 1.02, Math.sin(ang) * rad);
    rootGroup.add(moss);
    if (i % 3 === 0) {
      const stone = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), pebbleMat);
      stone.scale.set(1.3, 0.65, 1);
      stone.position.set(Math.cos(ang + 0.35) * (rad + 0.06), 1.01, Math.sin(ang + 0.35) * (rad + 0.06));
      rootGroup.add(stone);
    }
  }

  // Huy hiệu thư pháp nổi cả mặt trước và sau
  const sealMat = new THREE.MeshStandardMaterial({ map: sealTex, roughness: 0.28, metalness: 0.35 });
  const sealZ = shape === 'drum' || shape === 'tripod' || shape === 'imperial' ? 0.99 : 0.93;
  for (const dir of [1, -1]) {
    const badgeGroup = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 24), potAccentMat);
    ring.rotation.x = Math.PI / 2;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.175, 24), sealMat);
    face.position.z = dir * 0.024;
    if (dir < 0) face.rotation.y = Math.PI;
    badgeGroup.add(ring, face);
    badgeGroup.position.set(0, 0.68, dir * sealZ);
    rootGroup.add(badgeGroup);
  }

  return disposableTextures;
}

// Tạo đế đặt cây 3D đa kiểu dáng (Đôn gỗ, Lục giác, Kỷ sơn mài, Đài sen ngọc, Bệ rồng, Pha lê)
function buildLuxuryStand3D(stand, standGroup) {
  const shape = stand?.shape || 'round';
  const finish = stand?.finish || 'wood';
  const baseCol = stand?.baseColor || '#5c2d16';
  const trimCol = stand?.trimColor || '#facc15';
  const clothCol = stand?.clothColor || '#b91c1c';

  const isCrystal = finish === 'crystal';
  const isMetal = finish === 'gold' || finish === 'imperial';
  const isGlossy = finish === 'lacquer' || finish === 'jade' || finish === 'marble' || finish === 'obsidian';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(baseCol),
    roughness: isCrystal ? 0.08 : isMetal ? 0.2 : isGlossy ? 0.18 : 0.48,
    metalness: isMetal ? 0.78 : finish === 'obsidian' ? 0.28 : isCrystal ? 0.1 : 0.1,
    clearcoat: isCrystal || isGlossy || isMetal ? 1.0 : 0.25,
    iridescence: isCrystal ? 0.9 : finish === 'lacquer' ? 0.35 : 0,
    transparent: isCrystal,
    opacity: isCrystal ? 0.88 : 1,
    flatShading: shape === 'octagon' || shape === 'hex_tiered' || shape === 'crystal',
  });

  const trimMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(trimCol),
    roughness: 0.2,
    metalness: 0.86,
    clearcoat: 0.85,
  });

  const clothMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(clothCol),
    roughness: isCrystal ? 0.18 : 0.72,
    metalness: isCrystal ? 0.2 : 0.04,
  });

  const radialSegs = shape === 'octagon' ? 8 : shape === 'hex_tiered' ? 6 : shape === 'crystal' ? 12 : 48;

  if (shape === 'lotus') {
    const coreDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.56, 0.24, 36), bodyMat);
    coreDisc.position.y = 0.12;
    coreDisc.receiveShadow = true;
    standGroup.add(coreDisc);

    const petalGeo = new THREE.SphereGeometry(0.32, 10, 8);
    petalGeo.scale(0.85, 0.65, 1.3);
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI * 2) / 12;
      const p = new THREE.Mesh(petalGeo, bodyMat);
      p.position.set(Math.cos(ang) * 1.48, 0.12, Math.sin(ang) * 1.48);
      p.rotation.y = -ang + Math.PI / 2;
      p.rotation.x = 0.38;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), trimMat);
      tip.position.set(Math.cos(ang) * 1.66, 0.18, Math.sin(ang) * 1.66);
      standGroup.add(p, tip);
    }
  } else if (shape === 'footed' || shape === 'hex_tiered') {
    const legCount = shape === 'hex_tiered' ? 6 : 4;
    const topPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.44, 0.11, radialSegs), bodyMat);
    topPlate.position.y = 0.2;
    topPlate.receiveShadow = true;
    standGroup.add(topPlate);

    for (let i = 0; i < legCount; i++) {
      const ang = (i * Math.PI * 2) / legCount + Math.PI / legCount;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.2), bodyMat);
      leg.position.set(Math.cos(ang) * 1.24, 0.09, Math.sin(ang) * 1.24);
      leg.rotation.y = -ang;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.045, 0.23), trimMat);
      cap.position.set(Math.cos(ang) * 1.24, 0.025, Math.sin(ang) * 1.24);
      cap.rotation.y = -ang;
      standGroup.add(leg, cap);
    }
  } else if (shape === 'imperial' || shape === 'tiered') {
    const lowerStep = new THREE.Mesh(new THREE.CylinderGeometry(1.64, 1.74, 0.12, 48), bodyMat);
    lowerStep.position.y = 0.06;
    lowerStep.receiveShadow = true;
    const upperStep = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.5, 0.14, 48), bodyMat);
    upperStep.position.y = 0.19;
    upperStep.receiveShadow = true;
    standGroup.add(lowerStep, upperStep);

    const lowTrim = new THREE.Mesh(new THREE.TorusGeometry(1.64, 0.028, 10, 48), trimMat);
    lowTrim.rotation.x = Math.PI / 2;
    lowTrim.position.y = 0.12;
    standGroup.add(lowTrim);

    if (shape === 'imperial') {
      const knobGeo = new THREE.SphereGeometry(0.055, 10, 8);
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI * 2) / 8;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, 0.14, 8), trimMat);
        pillar.position.set(Math.cos(ang) * 1.56, 0.18, Math.sin(ang) * 1.56);
        const orb = new THREE.Mesh(knobGeo, trimMat);
        orb.position.set(Math.cos(ang) * 1.56, 0.27, Math.sin(ang) * 1.56);
        standGroup.add(pillar, orb);
      }
    }
  } else {
    const baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.46, 1.62, 0.24, radialSegs), bodyMat);
    baseMesh.position.y = 0.12;
    baseMesh.receiveShadow = true;
    standGroup.add(baseMesh);

    if (isCrystal) {
      const crystalLight = new THREE.PointLight(new THREE.Color(baseCol), 1.15, 3.8);
      crystalLight.position.set(0, 0.2, 1.3);
      standGroup.add(crystalLight);

      const studGeo = new THREE.OctahedronGeometry(0.058, 0);
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI * 2) / 12;
        const stud = new THREE.Mesh(studGeo, trimMat);
        stud.position.set(Math.cos(ang) * 1.52, 0.22, Math.sin(ang) * 1.52);
        standGroup.add(stud);
      }
    }
  }

  // Viền kim loại vàng & mặt lụa trải trên mặt đôn
  if (shape === 'octagon' || shape === 'hex_tiered') {
    const polyTrim = new THREE.Mesh(new THREE.CylinderGeometry(1.49, 1.49, 0.036, radialSegs), trimMat);
    polyTrim.position.y = 0.245;
    standGroup.add(polyTrim);
  } else {
    const rimRadius = shape === 'imperial' || shape === 'tiered' ? 1.43 : 1.46;
    const standTrim = new THREE.Mesh(new THREE.TorusGeometry(rimRadius, 0.032, 12, 64), trimMat);
    standTrim.rotation.x = Math.PI / 2;
    standTrim.position.y = 0.245;
    standGroup.add(standTrim);
  }

  const matCloth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.16, 1.2, 0.04, radialSegs === 6 || radialSegs === 8 ? radialSegs : 48),
    clothMat
  );
  matCloth.position.y = 0.26;
  matCloth.receiveShadow = true;
  standGroup.add(matCloth);
}

// Tạo cặp texture vỏ cây đào (gỗ sần + vân ngang đặc trưng thân đào thật)
function createBarkTextures() {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 256;
  colorCanvas.height = 256;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d');

  if (cCtx && bCtx) {
    const grad = cCtx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#442615');
    grad.addColorStop(0.5, '#59331d');
    grad.addColorStop(1, '#3b1f10');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, 256, 256);

    bCtx.fillStyle = '#787878';
    bCtx.fillRect(0, 0, 256, 256);

    // Khe nứt dọc thân gỗ cổ thụ
    for (let i = 0; i < 65; i++) {
      const x = (i * 41) % 256;
      const y = (i * 29) % 256;
      const h = 24 + (i % 40);
      cCtx.fillStyle = i % 2 === 0 ? 'rgba(30,15,6,0.52)' : 'rgba(110,68,38,0.28)';
      cCtx.fillRect(x, y, 2 + (i % 3), h);
      bCtx.fillStyle = i % 2 === 0 ? '#303030' : '#bcbcbc';
      bCtx.fillRect(x, y, 3, h);
    }

    // Bì khổng (vằn ngang đặc trưng của vỏ thân cây đào)
    for (let i = 0; i < 42; i++) {
      const x = (i * 53) % 230;
      const y = (i * 37) % 250;
      const w = 14 + (i % 18);
      cCtx.fillStyle = 'rgba(166,114,72,0.42)';
      cCtx.fillRect(x, y, w, 2);
      bCtx.fillStyle = '#dcdcdc';
      bCtx.fillRect(x, y, w, 2);
    }

    // Đốm rêu địa y nhẹ trên vỏ già
    for (let i = 0; i < 14; i++) {
      cCtx.fillStyle = 'rgba(77,124,15,0.22)';
      cCtx.beginPath();
      cCtx.arc((i * 79) % 240, (i * 67) % 240, 4 + (i % 6), 0, Math.PI * 2);
      cCtx.fill();
    }
  }

  const barkMap = new THREE.CanvasTexture(colorCanvas);
  barkMap.colorSpace = THREE.SRGBColorSpace;
  barkMap.wrapS = THREE.RepeatWrapping;
  barkMap.wrapT = THREE.RepeatWrapping;
  barkMap.repeat.set(2, 3);

  const barkBump = new THREE.CanvasTexture(bumpCanvas);
  barkBump.wrapS = THREE.RepeatWrapping;
  barkBump.wrapT = THREE.RepeatWrapping;
  barkBump.repeat.set(2, 3);

  return { barkMap, barkBump };
}

// Tạo cặp texture lá đào thật (lá bánh tẻ xanh ngọc + lộc non đồng đỏ viền răng cưa)
function createLeafTextures() {
  const makeLeafCanvas = (isYoungShoot) => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 128, 192);

      // Cuống lá mảnh ở đáy (y = 192 -> 170)
      ctx.strokeStyle = isYoungShoot ? '#a16207' : '#365314';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(64, 190);
      ctx.lineTo(64, 168);
      ctx.stroke();

      // Phiến lá đào thon nhọn có răng cưa mịn tự nhiên dọc 2 mép
      const grad = ctx.createLinearGradient(28, 170, 100, 12);
      if (isYoungShoot) {
        grad.addColorStop(0, '#4d7c0f');
        grad.addColorStop(0.55, '#84cc16');
        grad.addColorStop(1, '#d97706');
      } else {
        grad.addColorStop(0, '#14532d');
        grad.addColorStop(0.42, '#16a34a');
        grad.addColorStop(0.82, '#4ade80');
        grad.addColorStop(1, '#84cc16');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(64, 6); // Đầu lá nhọn

      // Mép phải răng cưa mịn
      const steps = 22;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const y = 6 + t * 164;
        const widthProfile = Math.sin(Math.pow(t, 0.78) * Math.PI) * 34;
        const tooth = i < steps - 1 && i > 1 ? (i % 2 === 0 ? 2.4 : -0.8) : 0;
        ctx.lineTo(64 + widthProfile + tooth, y);
      }
      ctx.lineTo(64, 172);
      // Mép trái răng cưa mịn
      for (let i = steps; i >= 1; i--) {
        const t = i / steps;
        const y = 6 + t * 164;
        const widthProfile = Math.sin(Math.pow(t, 0.78) * Math.PI) * 34;
        const tooth = i < steps - 1 && i > 1 ? (i % 2 === 0 ? 2.4 : -0.8) : 0;
        ctx.lineTo(64 - widthProfile - tooth, y);
      }
      ctx.closePath();
      ctx.fill();

      // Bóng sáng nửa lá tạo khối 3D chữ V tự nhiên
      ctx.fillStyle = 'rgba(255,255,255,0.11)';
      ctx.beginPath();
      ctx.moveTo(64, 8);
      ctx.quadraticCurveTo(92, 76, 64, 170);
      ctx.closePath();
      ctx.fill();

      // Gân chính giữa lá
      ctx.strokeStyle = isYoungShoot ? 'rgba(254,240,138,0.85)' : 'rgba(217,249,157,0.88)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(64, 12);
      ctx.lineTo(64, 172);
      ctx.stroke();

      // Gân phụ cong tự nhiên dọc thân lá
      ctx.lineWidth = 1.15;
      ctx.strokeStyle = isYoungShoot ? 'rgba(253,224,71,0.5)' : 'rgba(190,242,100,0.55)';
      for (let i = 2; i <= 11; i++) {
        const t = i / 13;
        const y = 14 + t * 150;
        const span = Math.sin(t * Math.PI) * 28;
        ctx.beginPath();
        ctx.moveTo(64, y);
        ctx.quadraticCurveTo(64 - span * 0.45, y - 4, 64 - span * 0.92, y - 14);
        ctx.moveTo(64, y);
        ctx.quadraticCurveTo(64 + span * 0.45, y - 4, 64 + span * 0.92, y - 14);
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    matureLeafTex: makeLeafCanvas(false),
    youngLeafTex: makeLeafCanvas(true),
  };
}

// Tạo texture cánh hoa đào chuyển sắc hồng phớt từ nhị ra viền
function createPeachPetalTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    const grad = ctx.createRadialGradient(64, 104, 8, 64, 62, 62);
    grad.addColorStop(0, '#be123c');
    grad.addColorStop(0.28, '#f43f5e');
    grad.addColorStop(0.68, '#fda4af');
    grad.addColorStop(1, '#fff1f2');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(64, 118);
    ctx.bezierCurveTo(22, 92, 16, 36, 46, 14);
    ctx.quadraticCurveTo(64, 24, 64, 28);
    ctx.quadraticCurveTo(64, 24, 82, 14);
    ctx.bezierCurveTo(112, 36, 106, 92, 64, 118);
    ctx.closePath();
    ctx.fill();

    // Vân cánh mỏng tinh tế
    ctx.strokeStyle = 'rgba(225,29,72,0.18)';
    ctx.lineWidth = 1.2;
    for (let a = -2; a <= 2; a++) {
      ctx.beginPath();
      ctx.moveTo(64, 108);
      ctx.quadraticCurveTo(64 + a * 10, 62, 64 + a * 14, 26);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Tạo hình khối 1 lá đào có gốc tọa độ đặt ngay tại CUỐNG LÁ (y = 0) -> không bao giờ bay lơ lửng!
function createCurvedLeafGeometry() {
  const len = 0.34;
  const geo = new THREE.PlaneGeometry(0.17, len, 4, 8);
  geo.translate(0, len * 0.5, 0); // Đưa gốc (0,0,0) về ngay cuống lá
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / len; // 0 ở cuống, 1 ở mũi lá
    // Cong rủ tự nhiên xuống dưới (-z) + rãnh chữ V nhẹ dọc gân lá (+z ở mép)
    const archDroop = -Math.pow(t, 1.8) * 0.095 + Math.sin(t * Math.PI) * 0.022;
    const midribV = Math.abs(x) * 0.28;
    pos.setZ(i, archDroop + midribV);
  }
  geo.computeVertexNormals();
  return geo;
}

// Tạo 1 chồi lá đào tự nhiên gồm 3-5 lá tỏa xoắn ốc 137.5° từ cùng 1 cuống nhánh
function createLeafSprigGroup(leafGeo, matureMat, youngMat, twigMat, scale = 1, leafCount = 4, seed = 0) {
  const group = new THREE.Group();
  const twigH = 0.065 * scale;
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008 * scale, 0.013 * scale, twigH, 5),
    twigMat
  );
  stem.position.y = twigH * 0.5;
  group.add(stem);

  for (let i = 0; i < leafCount; i++) {
    const ratio = i / Math.max(1, leafCount - 1);
    const isTopShoot = i === leafCount - 1 && leafCount >= 3;
    const leaf = new THREE.Mesh(leafGeo, isTopShoot ? youngMat : matureMat);
    const phi = i * 2.39996 + seed; // Góc vàng thực vật học (137.5 độ)
    const bladeHolder = new THREE.Group();
    bladeHolder.position.y = twigH * (0.35 + ratio * 0.65);
    bladeHolder.rotation.y = phi;

    const bladeScale = scale * (isTopShoot ? 0.72 : 1.05 - ratio * 0.22);
    leaf.scale.setScalar(bladeScale);
    // Lá dưới xòe ngang rủ tự nhiên, lá ngọn vươn cao đón nắng
    leaf.rotation.x = isTopShoot ? 0.35 : 0.72 + (1 - ratio) * 0.42;
    leaf.rotation.z = Math.sin(seed + i) * 0.14;
    leaf.castShadow = true;

    bladeHolder.add(leaf);
    group.add(bladeHolder);
  }

  return group;
}

// Tạo bông hoa đào 5 cánh thật (có đài hoa nâu đỏ, cánh hoa khum & tua nhị vàng)
function createPeachBlossomGroup(petalMat, calyxMat, stamenMat, stamenTipMat, scale = 1, stage = 'open') {
  const group = new THREE.Group();
  if (stage === 'bud') {
    const calyx = new THREE.Mesh(new THREE.CylinderGeometry(0.048 * scale, 0.025 * scale, 0.055 * scale, 7), calyxMat);
    calyx.position.y = -0.02 * scale;
    const budGeo = new THREE.SphereGeometry(0.075 * scale, 10, 10);
    budGeo.scale(0.82, 1.35, 0.82);
    const bud = new THREE.Mesh(budGeo, petalMat);
    bud.position.y = 0.04 * scale;
    group.add(calyx, bud);
    return group;
  }

  // Đài hoa 5 cánh nhỏ bên dưới
  const calyx = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.026 * scale, 0.05 * scale, 5), calyxMat);
  calyx.position.y = -0.018 * scale;
  group.add(calyx);

  // 5 cánh hoa đào khum tự nhiên
  const petalPlaneGeo = new THREE.PlaneGeometry(0.15 * scale, 0.18 * scale, 2, 2);
  const pPos = petalPlaneGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const px = pPos.getX(i);
    const py = pPos.getY(i);
    pPos.setZ(i, Math.pow(px * 4.5, 2) * 0.03 + Math.pow((py - 0.02) * 3.5, 2) * 0.02);
  }
  petalPlaneGeo.computeVertexNormals();

  const tiltAngle = stage === 'half' ? 0.88 : 0.42;
  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    const holder = new THREE.Group();
    holder.rotation.y = angle;
    const petal = new THREE.Mesh(petalPlaneGeo, petalMat);
    petal.position.set(0, 0.065 * scale, 0.045 * scale);
    petal.rotation.x = -Math.PI / 2 + tiltAngle;
    holder.add(petal);
    group.add(holder);
  }

  // Bó 10 nhị hoa tơ mảnh + đầu phấn vàng rực
  const filGeo = new THREE.CylinderGeometry(0.004 * scale, 0.003 * scale, 0.08 * scale, 4);
  const antherGeo = new THREE.SphereGeometry(0.012 * scale, 6, 5);
  const stamenCount = stage === 'half' ? 6 : 10;
  for (let s = 0; s < stamenCount; s++) {
    const ang = (s * Math.PI * 2) / stamenCount;
    const stGroup = new THREE.Group();
    stGroup.rotation.y = ang;
    const fil = new THREE.Mesh(filGeo, stamenMat);
    fil.position.set(0, 0.045 * scale, 0.022 * scale);
    fil.rotation.x = 0.34;
    const tip = new THREE.Mesh(antherGeo, stamenTipMat);
    tip.position.set(0, 0.082 * scale, 0.038 * scale);
    stGroup.add(fil, tip);
    group.add(stGroup);
  }

  return group;
}

// Tạo nhánh gỗ sần 3D thuôn mượt từ mảng điểm
function createBranchMesh(points, rStart, rEnd, material, irregularity = 0.08) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 18;
  const radSegs = 10;
  const geo = new THREE.TubeGeometry(curve, segs, rStart, radSegs, false);

  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const ringIdx = Math.floor(i / (radSegs + 1));
    const radialIdx = i % (radSegs + 1);
    const t = Math.min(1, ringIdx / segs);
    const theta = (radialIdx / radSegs) * Math.PI * 2;
    curve.getPointAt(t, center);
    v.fromBufferAttribute(pos, i).sub(center);
    // Độ sần vỏ gỗ tự nhiên dọc thân + thuôn dần lên ngọn
    const knotWave = 1 + Math.sin(t * 16 + theta * 2) * irregularity;
    const factor = ((rStart + (rEnd - rStart) * Math.pow(t, 0.9)) / Math.max(0.001, rStart)) * knotWave;
    v.multiplyScalar(factor).add(center);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, curve };
}

function disposeGroupContents(group, textures = []) {
  if (!group) return;
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
  textures.forEach((t) => {
    if (t && typeof t.dispose === 'function') t.dispose();
  });
}

function findHitMeta(obj) {
  let curr = obj;
  while (curr) {
    if (curr.userData && curr.userData.hitType) {
      return curr.userData;
    }
    curr = curr.parent;
  }
  return null;
}

export default function PeachTree3DScene({
  level = 1,
  pot,
  stand = null,
  placedDecor = {},
  backdropId = 'spring_day',
  activeEffect = null,
  hasPest = false,
  hasDew = false,
  pestSecondsLeft = null,
  dewSecondsLeft = null,
  coupleMonogram = 'B ♥ H',
  treeWishes = [],
  onTreeClick,
  onCollectBonus,
  onWishClick,
  onCaptureSnapshot,
  fillParent = false,
}) {
  const mountRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const effectRef = useRef(activeEffect);
  const onTreeClickRef = useRef(onTreeClick);
  const onCollectBonusRef = useRef(onCollectBonus);
  const onWishClickRef = useRef(onWishClick);
  const potRef = useRef(pot);
  const standRef = useRef(stand);

  useEffect(() => {
    effectRef.current = activeEffect;
    onTreeClickRef.current = onTreeClick;
    onCollectBonusRef.current = onCollectBonus;
    onWishClickRef.current = onWishClick;
    potRef.current = pot;
    standRef.current = stand;
  });

  // Persistent Three.js refs (giữ nguyên renderer/scene/camera, chỉ cập nhật từng group riêng biệt)
  const engineRef = useRef(null);
  const potTexturesRef = useRef([]);
  const decorTexturesRef = useRef([]);
  const animListsRef = useRef({
    decorSwinging: [],
    wishSwinging: [],
    animatedButterflies: [],
    twinklingOrbs: [],
    fairyBulbs: [],
    bgTwinklers: [],
    bgLanterns: [],
    ambientParticles: [],
    hazards: [],
    decorAnchors: [],
    level: 1,
  });

  const lanternsCount = Math.min(4, placedDecor?.lantern || 0);
  const lixiCount = Math.min(4, placedDecor?.lixi || 0);
  const firecrackerCount = Math.min(2, placedDecor?.firecracker || 0);
  const charmCount = Math.min(2, placedDecor?.charm || 0);
  const fairyWarmCount = Math.min(2, placedDecor?.fairy_warm || 0);
  const butterflyCount = Math.min(3, placedDecor?.butterfly || 0);
  const birdCount = Math.min(2, placedDecor?.bird || 0);
  const peachKoiCount = Math.min(2, placedDecor?.peach_koi || 0);
  const flowerRingCount = Math.min(2, placedDecor?.flower_ring || 0);
  const fairyRainbowCount = Math.min(2, placedDecor?.fairy_rainbow || 0);
  const goldBarCount = Math.min(2, placedDecor?.gold_bar || 0);
  const loveLockCount = Math.min(2, placedDecor?.love_lock || 0);
  const miniPagodaCount = Math.min(2, placedDecor?.mini_pagoda || 0);
  const luckyCoinCount = Math.min(2, placedDecor?.lucky_coin || 0);
  const hasFairyStar = (placedDecor?.fairy_star || 0) >= 1;
  const hasCrystalHeart = (placedDecor?.crystal_heart || 0) >= 1;
  const hasCoupleTag = (placedDecor?.couple_tag || 0) >= 1;
  const hasStarlight = (placedDecor?.starlight || 0) >= 1;
  const hasCoupleCats = (placedDecor?.couple_cats || 0) >= 1;
  const hasStoneLantern = (placedDecor?.stone_lantern || 0) >= 1;

  // === 1. KHỞI TẠO WEBGL SCENE DUY NHẤT 1 LẦN ===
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
        '<div class="p-8 text-center text-xs text-rose-700 font-semibold">🌸 Cây Đào 3D đang nghỉ ngơi (thiết bị chưa bật WebGL).</div>';
      return;
    }

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 340;
    const isMobileViewport = (container.clientWidth || window.innerWidth) < 640;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    container.innerHTML = '';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 2.35, 6.4);
    camera.lookAt(0, 1.45, 0);

    const hemiLight = new THREE.HemisphereLight(0xfff1f2, 0x854d0e, 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.1);
    keyLight.position.set(4.5, 7.5, 5.5);
    keyLight.castShadow = true;
    const shadowRes = isMobileViewport ? 512 : 1024;
    keyLight.shadow.mapSize.width = shadowRes;
    keyLight.shadow.mapSize.height = shadowRes;
    keyLight.shadow.bias = -0.001;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfbcfe8, 1.1);
    rimLight.position.set(-4.5, 4.0, -4.0);
    scene.add(rimLight);

    const warmCoreLight = new THREE.PointLight(0xfacc15, 0.7, 8);
    warmCoreLight.position.set(0, 2.2, 1.2);
    scene.add(warmCoreLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Đế đặt cây linh hoạt (standGroup) + vật liệu dùng chung
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.15, 48),
      new THREE.MeshBasicMaterial({ color: 0x881337, transparent: true, opacity: 0.22 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = -0.02;
    rootGroup.add(shadowDisc);

    const standMat = new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.42, metalness: 0.12 });
    const goldRingMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 });

    const standGroup = new THREE.Group();
    rootGroup.add(standGroup);

    // Các layer tách biệt hoàn toàn: đế, chậu, cây, phụ kiện, dải lụa ước, sâu/sương
    const potGroup = new THREE.Group();
    rootGroup.add(potGroup);

    const treeGroup = new THREE.Group();
    treeGroup.position.y = 1.02;
    rootGroup.add(treeGroup);

    const decorGroup = new THREE.Group();
    decorGroup.position.y = 1.02;
    rootGroup.add(decorGroup);

    const wishGroup = new THREE.Group();
    wishGroup.position.y = 1.02;
    rootGroup.add(wishGroup);

    const hazardGroup = new THREE.Group();
    hazardGroup.position.y = 1.02;
    rootGroup.add(hazardGroup);

    const ambientGroup = new THREE.Group();
    scene.add(ambientGroup);

    const backdropGroup = new THREE.Group();
    scene.add(backdropGroup);

    const fxGroup = new THREE.Group();
    scene.add(fxGroup);

    // Cache GPU textures & materials dùng chung cho cây/phụ kiện (không upload lại GPU khi đổi đồ/cấp)
    const { barkMap, barkBump } = createBarkTextures();
    const { matureLeafTex, youngLeafTex } = createLeafTextures();
    const petalTex = createPeachPetalTexture();

    const barkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: barkMap,
      bumpMap: barkBump,
      bumpScale: 0.065,
      roughness: 0.9,
      metalness: 0.02,
    });
    const youngStemMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.52 });
    const leafMat = new THREE.MeshPhysicalMaterial({
      map: matureLeafTex,
      alphaTest: 0.35,
      roughness: 0.36,
      metalness: 0.02,
      clearcoat: 0.32,
      clearcoatRoughness: 0.28,
      side: THREE.DoubleSide,
    });
    const youngLeafMat = new THREE.MeshPhysicalMaterial({
      map: youngLeafTex,
      alphaTest: 0.35,
      roughness: 0.3,
      clearcoat: 0.42,
      side: THREE.DoubleSide,
    });
    const petalMat = new THREE.MeshPhysicalMaterial({
      map: petalTex,
      alphaTest: 0.35,
      emissive: 0x881337,
      emissiveIntensity: 0.1,
      roughness: 0.38,
      clearcoat: 0.25,
      side: THREE.DoubleSide,
    });
    const brightPetalMat = new THREE.MeshPhysicalMaterial({
      map: petalTex,
      alphaTest: 0.35,
      color: 0xfff1f2,
      emissive: 0xbe123c,
      emissiveIntensity: 0.14,
      roughness: 0.32,
      clearcoat: 0.3,
      side: THREE.DoubleSide,
    });
    const budMat = new THREE.MeshPhysicalMaterial({
      color: 0xe11d48,
      emissive: 0x881337,
      emissiveIntensity: 0.18,
      roughness: 0.35,
      clearcoat: 0.45,
    });
    const calyxMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72 });
    const stamenMat = new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.4 });
    const stamenTipMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    const lanternRedMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xe11d48,
      emissive: 0x881337,
      emissiveIntensity: 0.22,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });
    const leafGeo = createCurvedLeafGeometry();
    const ambientMat = new THREE.MeshBasicMaterial({
      color: 0xfecdd3,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    });

    const sharedTextures = [barkMap, barkBump, matureLeafTex, youngLeafTex, petalTex];
    const sharedMats = [
      barkMat, youngStemMat, leafMat, youngLeafMat, petalMat, brightPetalMat,
      budMat, calyxMat, stamenMat, stamenTipMat, lanternRedMat, ribbonMat, ambientMat,
    ];

    // Đạo cụ 3D chăm cây (Bình tưới nước 3D + Luồng nắng 3D + Hạt chăm sóc)
    const wateringCan = new THREE.Group();
    const canMat = new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.25, clearcoat: 0.8 });
    const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.34, 16), canMat);
    const canSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 0.34, 10), canMat);
    canSpout.position.set(0.22, 0.08, 0);
    canSpout.rotation.z = -1.05;
    const canRose = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.045, 12), goldRingMat);
    canRose.position.set(0.36, 0.16, 0);
    canRose.rotation.z = -1.05;
    const canHandle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 8, 18, Math.PI * 1.25), goldRingMat);
    canHandle.position.set(-0.14, 0.04, 0);
    canHandle.rotation.z = Math.PI * 0.45;
    wateringCan.add(canBody, canSpout, canRose, canHandle);
    wateringCan.position.set(-0.75, 3.3, 0.4);
    wateringCan.rotation.z = -0.58;
    wateringCan.visible = false;
    fxGroup.add(wateringCan);

    const sunBeam = new THREE.Group();
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    sunDisc.position.set(1.5, 4.1, 0.8);
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rayCone = new THREE.Mesh(new THREE.ConeGeometry(1.45, 3.8, 24, 1, true), rayMat);
    rayCone.position.set(0.55, 2.5, 0.3);
    rayCone.rotation.z = 0.48;
    sunBeam.add(sunDisc, rayCone);
    sunBeam.visible = false;
    fxGroup.add(sunBeam);

    const fxParticles = [];
    const fxGeo = new THREE.SphereGeometry(0.052, 8, 8);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(
        fxGeo,
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 })
      );
      m.position.set((Math.random() - 0.5) * 1.8, 1.5 + Math.random() * 2.2, (Math.random() - 0.5) * 1.8);
      fxGroup.add(m);
      fxParticles.push({ mesh: m, seed: Math.random() * 10 });
    }

    engineRef.current = {
      renderer,
      scene,
      camera,
      hemiLight,
      keyLight,
      rimLight,
      warmCoreLight,
      shadowDisc,
      standMat,
      goldRingMat,
      rootGroup,
      standGroup,
      potGroup,
      treeGroup,
      decorGroup,
      wishGroup,
      hazardGroup,
      ambientGroup,
      backdropGroup,
      sharedAssets: {
        barkMat,
        youngStemMat,
        leafMat,
        youngLeafMat,
        petalMat,
        brightPetalMat,
        budMat,
        calyxMat,
        stamenMat,
        stamenTipMat,
        lanternRedMat,
        ribbonMat,
        leafGeo,
        ambientMat,
      },
      resizeToContainer: () => {
        if (!mountRef.current || !renderer) return;
        const w = mountRef.current.clientWidth || 360;
        const h = mountRef.current.clientHeight || 340;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      },
    };

    // === TƯƠNG TÁC XOAY 360° + CHẠM RAYCASTER SÂU / SƯƠNG / DẢI LỤA ƯỚC ===
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let dragDist = 0;
    let targetRotY = 0.22;
    let currentRotY = 0.22;
    let targetRotX = 0.04;
    let currentRotX = 0.04;
    let tapBounce = 0;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const canvas = renderer.domElement;

    const getClientXY = (e) => {
      if (e.changedTouches && e.changedTouches[0]) return e.changedTouches[0];
      if (e.touches && e.touches[0]) return e.touches[0];
      return e;
    };

    const onPointerDown = (e) => {
      isDragging = true;
      dragDist = 0;
      const pt = getClientXY(e);
      prevX = pt.clientX;
      prevY = pt.clientY;
    };

    const onPointerMove = (e) => {
      if (!isDragging) return;
      const pt = getClientXY(e);
      const dx = pt.clientX - prevX;
      const dy = pt.clientY - prevY;
      dragDist += Math.hypot(dx, dy);
      targetRotY += dx * 0.011;
      targetRotX = Math.max(-0.22, Math.min(0.45, targetRotX + dy * 0.005));
      prevX = pt.clientX;
      prevY = pt.clientY;
    };

    const onPointerUp = (e) => {
      if (isDragging && dragDist < 7) {
        const pt = getClientXY(e);
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          pointerNdc.x = ((pt.clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdc.y = -((pt.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointerNdc, camera);
          const hits = raycaster.intersectObjects([...hazardGroup.children, ...wishGroup.children], true);
          const matchedHit = hits.map((h) => findHitMeta(h.object)).find(Boolean);

          if (matchedHit?.hitType === 'pest' || matchedHit?.hitType === 'dew') {
            tapBounce = 0.85;
            if (onCollectBonusRef.current) onCollectBonusRef.current(matchedHit.hitType);
            isDragging = false;
            return;
          }
          if (matchedHit?.hitType === 'wish' && onWishClickRef.current) {
            tapBounce = 0.65;
            onWishClickRef.current(matchedHit.wish);
            isDragging = false;
            return;
          }
        }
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

    const onResize = () => engineRef.current?.resizeToContainer();
    window.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    if (resizeObserver) resizeObserver.observe(container);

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

      treeGroup.rotation.z = Math.sin(t * 0.85) * 0.014;
      treeGroup.rotation.x = Math.cos(t * 0.65) * 0.008;
      decorGroup.rotation.copy(treeGroup.rotation);
      wishGroup.rotation.copy(treeGroup.rotation);
      hazardGroup.rotation.copy(treeGroup.rotation);

      if (tapBounce > 0.01 || effectRef.current) {
        const boost = effectRef.current ? 0.045 * Math.sin(t * 10) : Math.sin(tapBounce * Math.PI) * 0.08;
        treeGroup.scale.set(1 + boost * 0.6, 1 + boost, 1 + boost * 0.6);
        tapBounce *= 0.88;
      } else {
        treeGroup.scale.set(1, 1, 1);
      }
      decorGroup.scale.copy(treeGroup.scale);
      wishGroup.scale.copy(treeGroup.scale);
      hazardGroup.scale.copy(treeGroup.scale);

      const lists = animListsRef.current;

      lists.decorSwinging.forEach((item) => {
        item.pivot.rotation.z = Math.sin(t * 1.9 + item.phase) * item.amp;
      });
      lists.wishSwinging.forEach((item) => {
        item.pivot.rotation.z = Math.sin(t * 1.9 + item.phase) * item.amp;
      });

      lists.animatedButterflies.forEach((bf) => {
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

      lists.twinklingOrbs.forEach((orb) => {
        const s = 0.72 + Math.sin(t * 3.8 + orb.phase) * 0.35;
        orb.mesh.scale.setScalar(s);
      });

      lists.fairyBulbs.forEach((bulb) => {
        const wave = 0.5 + 0.5 * Math.sin(t * bulb.speed + bulb.phase);
        const on = wave > 0.25 ? 1 : 0.22;
        bulb.mesh.scale.setScalar(0.82 + wave * 0.38);
        if (bulb.halo) {
          bulb.halo.scale.setScalar(0.8 + wave * 0.75);
          bulb.halo.material.opacity = 0.14 + wave * 0.38;
        }
        if (bulb.mesh.material && typeof bulb.mesh.material.emissiveIntensity === 'number') {
          bulb.mesh.material.emissiveIntensity = 0.45 + on * 1.45;
        }
      });

      lists.bgTwinklers.forEach((st) => {
        const p = 0.65 + 0.45 * Math.sin(t * 2.4 + st.phase);
        st.mesh.scale.setScalar(p);
      });
      lists.bgLanterns.forEach((lt) => {
        lt.group.position.y = lt.baseY + Math.sin(t * 0.9 + lt.phase) * 0.14;
        lt.group.rotation.z = Math.sin(t * 1.1 + lt.phase) * 0.06;
      });

      lists.hazards.forEach((hz, idx) => {
        if (hz.kind === 'pest') {
          hz.group.rotation.z = Math.sin(t * 5.2 + idx * 1.7) * 0.18;
          hz.group.position.y = hz.baseY + Math.abs(Math.sin(t * 4.5 + idx)) * 0.035;
        } else {
          hz.group.scale.setScalar(0.92 + Math.sin(t * 3.2 + idx) * 0.14);
        }
      });

      lists.ambientParticles.forEach((p) => {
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

      const activeFx = effectRef.current;
      wateringCan.visible = activeFx === 'water';
      if (wateringCan.visible) {
        wateringCan.position.y = 3.25 + Math.sin(t * 4.5) * 0.08;
        wateringCan.rotation.z = -0.55 + Math.sin(t * 6) * 0.08;
      }

      sunBeam.visible = activeFx === 'sun';
      if (sunBeam.visible) {
        rayMat.opacity = 0.14 + Math.sin(t * 5) * 0.06;
        sunDisc.scale.setScalar(1 + Math.sin(t * 6) * 0.12);
      }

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
          fp.mesh.material.opacity = 0.92;
          if (activeFx === 'water') {
            fp.mesh.position.y -= 0.072;
            fp.mesh.position.x = -0.15 + Math.sin(i * 1.3 + t) * 0.35;
            fp.mesh.position.z = Math.cos(i * 1.7 + t) * 0.32;
            if (fp.mesh.position.y < 1.05) fp.mesh.position.y = 3.25;
          } else if (activeFx === 'music') {
            const ang = t * 2.4 + i * 0.65;
            const rad = 0.85 + (i % 3) * 0.28;
            fp.mesh.position.set(
              Math.cos(ang) * rad,
              1.6 + ((i * 0.2 + t * 0.45) % 2.1),
              Math.sin(ang) * rad
            );
          } else {
            fp.mesh.position.y += 0.036;
            fp.mesh.position.x = Math.cos(t * 2.2 + i) * (0.55 + (i % 3) * 0.34);
            fp.mesh.position.z = Math.sin(t * 2.2 + i) * (0.55 + (i % 3) * 0.34);
            if (fp.mesh.position.y > 3.9) fp.mesh.position.y = 1.05;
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
      if (resizeObserver) resizeObserver.disconnect();

      disposeGroupContents(standGroup);
      disposeGroupContents(potGroup, potTexturesRef.current);
      disposeGroupContents(decorGroup, decorTexturesRef.current);
      disposeGroupContents(wishGroup);
      disposeGroupContents(treeGroup);
      disposeGroupContents(hazardGroup);
      disposeGroupContents(ambientGroup);
      disposeGroupContents(backdropGroup);
      disposeGroupContents(rootGroup);
      disposeGroupContents(fxGroup);
      leafGeo.dispose();
      sharedTextures.forEach((t) => t.dispose());
      sharedMats.forEach((m) => m.dispose());
      renderer.dispose();
      engineRef.current = null;
    };
  }, []);

  // === 2. CẬP NHẬT ÁNH SÁNG, BACKGROUND 3D & MÀU HẠT THEO BỐI CẢNH (ZERO REBUILD) ===
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const isNight =
      backdropId === 'tet_night' || backdropId === 'starry_galaxy' || backdropId === 'royal_wedding';
    const isWarmPalace = backdropId === 'golden_palace' || backdropId === 'lantern_street';

    eng.renderer.toneMappingExposure = isNight ? 1.16 : 1.08;
    eng.hemiLight.color.setHex(
      backdropId === 'starry_galaxy'
        ? 0xc7d2fe
        : isNight
        ? 0xfde68a
        : backdropId === 'bamboo_courtyard'
        ? 0xecfdf5
        : 0xfff1f2
    );
    eng.hemiLight.groundColor.setHex(isNight ? 0x311022 : 0x854d0e);
    eng.hemiLight.intensity = isNight ? 0.95 : 1.25;
    eng.keyLight.color.setHex(isNight || isWarmPalace ? 0xfbbf24 : 0xfff7ed);
    eng.keyLight.intensity = isNight ? 1.85 : 2.1;
    eng.rimLight.color.setHex(
      backdropId === 'starry_galaxy'
        ? 0x818cf8
        : isNight
        ? 0xf43f5e
        : 0xfbcfe8
    );
    eng.warmCoreLight.intensity = isNight ? 2.1 : 0.75;
    eng.shadowDisc.material.color.setHex(isNight ? 0x090105 : 0x881337);
    eng.sharedAssets.ambientMat.color.setHex(
      level >= 9 ? 0xfda4af : isNight ? 0xfef08a : 0xfecdd3
    );

    // Dựng cảnh nền 3D tách biệt hoàn toàn phía sau (backdropGroup)
    const { backdropGroup, goldRingMat, sharedAssets } = eng;
    disposeGroupContents(backdropGroup);
    const bgTwinklers = [];
    const bgLanterns = [];

    if (isNight) {
      // Trăng tròn phát sáng + hào quang + bầu trời sao lấp lánh
      const moonColor = backdropId === 'starry_galaxy' ? 0xe0e7ff : 0xfef08a;
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 20, 16),
        new THREE.MeshBasicMaterial({ color: moonColor })
      );
      moon.position.set(1.75, 3.65, -4.4);
      const halo = new THREE.Mesh(
        new THREE.CircleGeometry(0.95, 24),
        new THREE.MeshBasicMaterial({ color: moonColor, transparent: true, opacity: 0.16, depthWrite: false })
      );
      halo.position.set(1.75, 3.65, -4.5);
      backdropGroup.add(moon, halo);

      const starGeo = new THREE.OctahedronGeometry(0.045, 0);
      for (let i = 0; i < 34; i++) {
        const starMat = new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0xfde047 : i % 3 === 1 ? 0xfbcfe8 : 0xbae6fd,
        });
        const star = new THREE.Mesh(starGeo, starMat);
        star.position.set(
          Math.sin(i * 2.13) * 3.8,
          1.1 + ((i * 1.37) % 3.2),
          -3.6 - (i % 4) * 0.45
        );
        backdropGroup.add(star);
        bgTwinklers.push({ mesh: star, phase: i * 0.65 });
      }
    }

    if (backdropId === 'lantern_street' || backdropId === 'golden_palace' || backdropId === 'tet_night') {
      // Đèn hoa đăng bay lơ lửng phía xa
      const lanternBodyMat = new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.78 });
      const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 });
      const coords = [
        [-2.2, 2.9, -3.2],
        [-1.3, 3.6, -4.1],
        [1.9, 2.7, -3.5],
        [2.3, 3.3, -3.9],
      ];
      coords.forEach(([x, y, z], idx) => {
        const lg = new THREE.Group();
        lg.position.set(x, y, z);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.28, 12), lanternBodyMat);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), lanternGlowMat);
        core.position.y = -0.04;
        lg.add(body, core);
        backdropGroup.add(lg);
        bgLanterns.push({ group: lg, baseY: y, phase: idx * 1.7 });
      });
    }

    if (backdropId === 'bamboo_courtyard') {
      // Khóm trúc xanh tạo khung hiên trà thiền định 2 bên
      const bambooMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45 });
      [-2.35, -2.05, 2.05, 2.38].forEach((bx, bIdx) => {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 4.4, 10), bambooMat);
        stalk.position.set(bx, 1.9, -2.8 - (bIdx % 2) * 0.4);
        stalk.rotation.z = bx < 0 ? -0.04 : 0.04;
        backdropGroup.add(stalk);
        for (let node = 0; node < 4; node++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 6, 12), goldRingMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(bx, 0.8 + node * 0.9, -2.8 - (bIdx % 2) * 0.4);
          backdropGroup.add(ring);
        }
      });
    } else if (
      backdropId === 'spring_day' ||
      backdropId === 'sunset_river' ||
      backdropId === 'cherry_mist'
    ) {
      // Mặt trời nắng xuân + dãy núi mờ & áng mây phía xa
      const sunCol = backdropId === 'sunset_river' ? 0xfb7185 : backdropId === 'cherry_mist' ? 0xfbcfe8 : 0xfef08a;
      const sunOrb = new THREE.Mesh(
        new THREE.CircleGeometry(0.62, 24),
        new THREE.MeshBasicMaterial({ color: sunCol, transparent: true, opacity: 0.55, depthWrite: false })
      );
      sunOrb.position.set(backdropId === 'sunset_river' ? -1.4 : 1.5, 3.35, -4.4);
      backdropGroup.add(sunOrb);

      const cloudMat = new THREE.MeshBasicMaterial({
        color: backdropId === 'cherry_mist' ? 0xfce7f3 : 0xffffff,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      [[-1.8, 3.1, -3.9], [1.9, 2.8, -4.1]].forEach(([cx, cy, cz], idx) => {
        const cg = new THREE.Group();
        cg.position.set(cx, cy, cz);
        const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), cloudMat);
        c1.scale.set(1.7, 0.55, 0.6);
        const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), cloudMat);
        c2.position.set(0.32, -0.05, 0);
        c2.scale.set(1.4, 0.5, 0.6);
        cg.add(c1, c2);
        backdropGroup.add(cg);
        bgLanterns.push({ group: cg, baseY: cy, phase: idx * 2.1 });
      });
    } else if (backdropId === 'royal_wedding') {
      // Cổng vòm hoa hồng & đèn chùm pha lê phía sau lễ đường
      const archMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.42, depthWrite: false });
      const arch = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.08, 10, 48, Math.PI), archMat);
      arch.position.set(0, 1.35, -3.4);
      backdropGroup.add(arch);
      for (let i = 0; i < 9; i++) {
        const ang = (i / 8) * Math.PI;
        const rose = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), sharedAssets.ribbonMat);
        rose.position.set(Math.cos(ang) * 2.35, 1.35 + Math.sin(ang) * 2.35, -3.35);
        backdropGroup.add(rose);
      }
    }

    animListsRef.current.bgTwinklers = bgTwinklers;
    animListsRef.current.bgLanterns = bgLanterns;
  }, [backdropId, level]);

  // === 3. CẬP NHẬT RIÊNG standGroup & potGroup (KHÔNG ĐỤNG ĐẾN CÂY HAY ĐỒ) ===
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    disposeGroupContents(eng.standGroup);
    buildLuxuryStand3D(standRef.current, eng.standGroup);
  }, [
    stand?.id,
    stand?.shape,
    stand?.baseColor,
    stand?.trimColor,
    stand?.clothColor,
    stand?.finish,
  ]);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    disposeGroupContents(eng.potGroup, potTexturesRef.current);
    potTexturesRef.current = buildLuxuryPot3D(potRef.current, eng.potGroup);
  }, [
    pot?.id,
    pot?.primary,
    pot?.secondary,
    pot?.rim,
    pot?.shape,
    pot?.finish,
    pot?.pattern,
    pot?.seal,
  ]);

  // === 4. CẬP NHẬT RIÊNG treeGroup & ambientGroup CHỈ KHI THAY ĐỔI LEVEL ===
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    const { treeGroup, ambientGroup, sharedAssets } = eng;
    const {
      barkMat,
      youngStemMat,
      leafMat,
      youngLeafMat,
      petalMat,
      brightPetalMat,
      budMat,
      calyxMat,
      stamenMat,
      stamenTipMat,
      leafGeo,
      ambientMat,
    } = sharedAssets;

    disposeGroupContents(treeGroup);
    disposeGroupContents(ambientGroup);

    const addLeafSprig = (pos, dirVec = null, count = 4, scale = 1, seed = 0) => {
      const sprig = createLeafSprigGroup(leafGeo, leafMat, youngLeafMat, youngStemMat, scale, count, seed);
      sprig.position.copy(pos);
      if (dirVec) {
        const up = new THREE.Vector3(0, 1, 0);
        sprig.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(up, dirVec.clone().normalize()));
      } else {
        sprig.rotation.set(
          (Math.sin(seed * 1.7) - 0.5) * 0.45,
          seed * 1.3,
          (Math.cos(seed * 2.1) - 0.5) * 0.45
        );
      }
      treeGroup.add(sprig);
    };

    const decorAnchors = [];

    if (level === 1) {
      const seed = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72 })
      );
      seed.scale.set(1.25, 0.75, 0.95);
      seed.position.y = 0.04;
      treeGroup.add(seed);

      const sprout = createBranchMesh(
        [new THREE.Vector3(0, 0.04, 0), new THREE.Vector3(0.04, 0.28, 0.03), new THREE.Vector3(0.08, 0.5, 0.01)],
        0.048,
        0.014,
        youngStemMat,
        0.03
      );
      treeGroup.add(sprout.mesh);
      addLeafSprig(new THREE.Vector3(0.08, 0.48, 0.01), new THREE.Vector3(0.15, 1, 0.1), 4, 0.85, 0.5);
      decorAnchors.push(new THREE.Vector3(0.08, 0.48, 0.01));
    } else if (level === 2) {
      const mainStem = createBranchMesh(
        [
          new THREE.Vector3(0, -0.02, 0),
          new THREE.Vector3(-0.07, 0.34, 0.05),
          new THREE.Vector3(0.05, 0.68, -0.02),
          new THREE.Vector3(0.02, 0.96, 0.02),
        ],
        0.082,
        0.024,
        barkMat,
        0.06
      );
      const sideShoot = createBranchMesh(
        [new THREE.Vector3(-0.04, 0.42, 0.04), new THREE.Vector3(-0.26, 0.62, 0.14), new THREE.Vector3(-0.42, 0.76, 0.12)],
        0.044,
        0.014,
        youngStemMat,
        0.04
      );
      const rightShoot = createBranchMesh(
        [new THREE.Vector3(0.04, 0.58, -0.01), new THREE.Vector3(0.28, 0.78, -0.1), new THREE.Vector3(0.42, 0.92, -0.08)],
        0.04,
        0.014,
        youngStemMat,
        0.04
      );
      treeGroup.add(mainStem.mesh, sideShoot.mesh, rightShoot.mesh);

      addLeafSprig(new THREE.Vector3(0.02, 0.94, 0.02), new THREE.Vector3(0.1, 1, 0.05), 5, 0.98, 0.2);
      addLeafSprig(new THREE.Vector3(-0.42, 0.76, 0.12), new THREE.Vector3(-0.55, 0.8, 0.2), 4, 0.9, 1.4);
      addLeafSprig(new THREE.Vector3(0.42, 0.92, -0.08), new THREE.Vector3(0.5, 0.85, -0.15), 4, 0.9, 2.7);

      [new THREE.Vector3(-0.24, 0.62, 0.13), new THREE.Vector3(0.04, 0.82, 0.01)].forEach((bp, idx) => {
        const bud = createPeachBlossomGroup(budMat, calyxMat, stamenMat, stamenTipMat, 0.82, 'bud');
        bud.position.copy(bp);
        bud.rotation.z = idx === 0 ? 0.35 : -0.25;
        treeGroup.add(bud);
      });
      decorAnchors.push(new THREE.Vector3(-0.32, 0.68, 0.14), new THREE.Vector3(0.32, 0.84, -0.08));
    } else {
      const trunkThick = level >= 9 ? 0.26 : level >= 6 ? 0.21 : level >= 4 ? 0.16 : 0.13;
      const heightScale = level >= 8 ? 1.18 : level >= 5 ? 1.04 : 0.9;

      for (let r = 0; r < 6; r++) {
        const ang = (r * Math.PI * 2) / 6 + (r % 2) * 0.18;
        const rootCurve = createBranchMesh(
          [
            new THREE.Vector3(Math.cos(ang) * trunkThick * 0.42, 0.16, Math.sin(ang) * trunkThick * 0.42),
            new THREE.Vector3(Math.cos(ang + 0.1) * 0.33, 0.05, Math.sin(ang + 0.1) * 0.33),
            new THREE.Vector3(Math.cos(ang - 0.12) * 0.58, -0.05, Math.sin(ang - 0.12) * 0.58),
          ],
          trunkThick * 0.46,
          0.02,
          barkMat,
          0.12
        );
        treeGroup.add(rootCurve.mesh);
      }

      const mainTrunk = createBranchMesh(
        [
          new THREE.Vector3(0.06, -0.05, 0.04),
          new THREE.Vector3(-0.24, 0.58 * heightScale, 0.12),
          new THREE.Vector3(0.22, 1.28 * heightScale, -0.08),
          new THREE.Vector3(-0.08, 1.98 * heightScale, 0.07),
          new THREE.Vector3(0.1, 2.58 * heightScale, 0.02),
        ],
        trunkThick,
        trunkThick * 0.2,
        barkMat,
        0.1
      );
      treeGroup.add(mainTrunk.mesh);

      const branchConfigs = [
        {
          minLevel: 3,
          pts: [
            new THREE.Vector3(-0.14, 0.68 * heightScale, 0.09),
            new THREE.Vector3(-0.62, 0.96 * heightScale, 0.26),
            new THREE.Vector3(-1.05, 1.18 * heightScale, 0.14),
            new THREE.Vector3(-1.32, 1.38 * heightScale, 0.22),
          ],
          r0: trunkThick * 0.56,
          r1: 0.024,
        },
        {
          minLevel: 3,
          pts: [
            new THREE.Vector3(0.14, 1.06 * heightScale, -0.04),
            new THREE.Vector3(0.64, 1.34 * heightScale, 0.22),
            new THREE.Vector3(1.12, 1.54 * heightScale, 0.08),
            new THREE.Vector3(1.36, 1.72 * heightScale, 0.14),
          ],
          r0: trunkThick * 0.52,
          r1: 0.022,
        },
        {
          minLevel: 3,
          pts: [
            new THREE.Vector3(0.06, 1.52 * heightScale, 0.02),
            new THREE.Vector3(-0.42, 1.84 * heightScale, -0.18),
            new THREE.Vector3(-0.88, 2.08 * heightScale, -0.12),
          ],
          r0: trunkThick * 0.42,
          r1: 0.02,
        },
        {
          minLevel: 4,
          pts: [
            new THREE.Vector3(0.1, 1.28 * heightScale, -0.06),
            new THREE.Vector3(0.32, 1.68 * heightScale, -0.66),
            new THREE.Vector3(0.16, 2.06 * heightScale, -1.08),
          ],
          r0: trunkThick * 0.46,
          r1: 0.022,
        },
        {
          minLevel: 4,
          pts: [
            new THREE.Vector3(-0.04, 1.48 * heightScale, 0.05),
            new THREE.Vector3(-0.34, 1.82 * heightScale, 0.64),
            new THREE.Vector3(-0.52, 2.1 * heightScale, 0.98),
          ],
          r0: trunkThick * 0.42,
          r1: 0.02,
        },
        {
          minLevel: 5,
          pts: [
            new THREE.Vector3(0.02, 1.92 * heightScale, 0.02),
            new THREE.Vector3(0.56, 2.26 * heightScale, -0.24),
            new THREE.Vector3(0.96, 2.52 * heightScale, -0.12),
          ],
          r0: trunkThick * 0.35,
          r1: 0.018,
        },
        {
          minLevel: 5,
          pts: [
            new THREE.Vector3(-0.02, 2.12 * heightScale, 0.04),
            new THREE.Vector3(0.46, 2.38 * heightScale, 0.48),
            new THREE.Vector3(0.76, 2.6 * heightScale, 0.68),
          ],
          r0: trunkThick * 0.3,
          r1: 0.017,
        },
      ];

      const leafAnchors = [
        { pos: new THREE.Vector3(0.1, 2.58 * heightScale, 0.02), dir: new THREE.Vector3(0.15, 1, 0.05) },
      ];
      const blossomNodes = [
        new THREE.Vector3(0.1, 2.56 * heightScale, 0.03),
        new THREE.Vector3(-0.12, 2.42 * heightScale, 0.16),
        new THREE.Vector3(0.22, 2.34 * heightScale, -0.14),
      ];

      branchConfigs.forEach((b, bIdx) => {
        if (level < b.minLevel) return;
        const built = createBranchMesh(b.pts, b.r0, b.r1, barkMat, 0.09);
        treeGroup.add(built.mesh);

        const pMid = built.curve.getPointAt(0.48);
        const pSub = built.curve.getPointAt(0.74);
        const pEnd = built.curve.getPointAt(0.98);
        const endTan = built.curve.getTangentAt(0.98);

        decorAnchors.push(pEnd, pMid);
        leafAnchors.push({ pos: pEnd, dir: endTan });
        blossomNodes.push(pEnd, pSub, pMid);

        const twigCount = level >= 5 ? 3 : 2;
        for (let tw = 0; tw < twigCount; tw++) {
          const originT = tw === 0 ? 0.44 : tw === 1 ? 0.68 : 0.84;
          const origin = built.curve.getPointAt(originT);
          const sideSign = (tw + bIdx) % 2 === 0 ? 1 : -1;
          const twigDelta = new THREE.Vector3(
            sideSign * (0.28 + (tw % 2) * 0.1),
            0.22 + (tw % 2) * 0.08,
            (tw === 1 ? -0.26 : 0.24) * (bIdx % 2 === 0 ? 1 : -1)
          );
          const twigTip = origin.clone().add(twigDelta);
          const twig = createBranchMesh(
            [origin, origin.clone().lerp(twigTip, 0.48).add(new THREE.Vector3(0, 0.075, 0)), twigTip],
            Math.max(0.022, b.r1 * 1.2),
            0.008,
            barkMat,
            0.05
          );
          treeGroup.add(twig.mesh);

          const twMid = twig.curve.getPointAt(0.55);
          const twTipTan = twig.curve.getTangentAt(0.95);
          leafAnchors.push({ pos: twigTip, dir: twTipTan });
          if (level <= 6) {
            leafAnchors.push({ pos: twMid, dir: twTipTan.clone().add(new THREE.Vector3(0, 0.4, 0)) });
          }
          blossomNodes.push(twigTip, twMid, twig.curve.getPointAt(0.8));
        }
      });

      leafAnchors.forEach((la, idx) => {
        const sprigLeaves = level >= 8 ? (idx % 2 === 0 ? 4 : 3) : 5;
        const sprigScale = level >= 5 ? 0.92 + (idx % 3) * 0.08 : 0.85;
        addLeafSprig(la.pos, la.dir, sprigLeaves, sprigScale, idx * 1.7);
      });

      if (level === 4) {
        blossomNodes.slice(0, 6).forEach((pt, idx) => {
          const tinyBud = createPeachBlossomGroup(budMat, calyxMat, stamenMat, stamenTipMat, 0.65, 'bud');
          tinyBud.position.copy(pt).add(new THREE.Vector3(0, 0.025, 0));
          tinyBud.rotation.set(0.2, idx * 1.2, 0.2);
          treeGroup.add(tinyBud);
        });
      } else if (level === 5) {
        blossomNodes.slice(0, 12).forEach((pt, idx) => {
          const stage = idx % 5 === 0 ? 'half' : 'bud';
          const f = createPeachBlossomGroup(stage === 'bud' ? budMat : petalMat, calyxMat, stamenMat, stamenTipMat, 0.82, stage);
          f.position.copy(pt).add(new THREE.Vector3((idx % 2 - 0.5) * 0.05, 0.03, 0.03));
          f.rotation.set((idx % 3) * 0.25, idx * 1.4, 0.2);
          treeGroup.add(f);
        });
      } else if (level === 6) {
        blossomNodes.slice(0, 20).forEach((pt, idx) => {
          const stage = idx % 4 === 0 ? 'half' : 'bud';
          const f = createPeachBlossomGroup(stage === 'bud' ? budMat : petalMat, calyxMat, stamenMat, stamenTipMat, 0.88, stage);
          f.position.copy(pt).add(new THREE.Vector3((idx % 2 - 0.5) * 0.06, 0.035, 0.04));
          f.rotation.set(0.22, idx * 1.3, -0.2);
          treeGroup.add(f);
        });
      } else if (level === 7) {
        blossomNodes.forEach((pt, i) => {
          const stage = i % 3 === 0 ? 'open' : i % 3 === 1 ? 'half' : 'bud';
          const matChoice = stage === 'bud' ? budMat : petalMat;
          const bud = createPeachBlossomGroup(matChoice, calyxMat, stamenMat, stamenTipMat, 0.96, stage);
          bud.position.copy(pt).add(new THREE.Vector3(((i % 2) - 0.5) * 0.07, 0.04, 0.04));
          bud.rotation.set((i % 3) * 0.28, i * 1.1, (i % 2 - 0.5) * 0.3);
          treeGroup.add(bud);
        });
      } else if (level >= 8) {
        const fullBloomRatio = level === 8 ? 0.48 : level === 9 ? 0.8 : 1.0;
        const clusterCount = level >= 10 ? 3 : 2;
        blossomNodes.forEach((pt, idx) => {
          for (let c = 0; c < clusterCount; c++) {
            const offset = new THREE.Vector3(
              Math.sin(idx * 3.1 + c * 2.1) * 0.14,
              Math.cos(idx * 2.3 + c) * 0.1 + 0.035,
              Math.cos(idx * 1.9 + c * 2.7) * 0.14
            );
            const ratioCheck = idx / Math.max(1, blossomNodes.length);
            const stage = ratioCheck <= fullBloomRatio || c === 0 ? ((idx + c) % 4 === 0 ? 'half' : 'open') : 'bud';
            const fMat = stage === 'bud' ? budMat : (idx + c) % 2 === 0 ? brightPetalMat : petalMat;
            const flower = createPeachBlossomGroup(
              fMat,
              calyxMat,
              stamenMat,
              stamenTipMat,
              stage === 'open' ? 0.92 + ((idx + c) % 3) * 0.14 : 0.85,
              stage
            );
            flower.position.copy(pt).add(offset);
            flower.rotation.set(
              (Math.sin(idx + c) - 0.5) * 0.85,
              (idx * 1.7 + c * 2.1) % (Math.PI * 2),
              (Math.cos(idx + c) - 0.5) * 0.85
            );
            treeGroup.add(flower);
          }
        });
      }
    }

    while (decorAnchors.length < 8) {
      const ang = (decorAnchors.length * Math.PI * 2) / 6;
      decorAnchors.push(new THREE.Vector3(Math.cos(ang) * 0.62, 0.9 + (decorAnchors.length % 3) * 0.35, Math.sin(ang) * 0.55));
    }

    const ambientCount = level >= 9 ? 46 : 24;
    const ambientParticles = [];
    const ambientGeo =
      level >= 9 ? new THREE.CircleGeometry(0.055, 7) : new THREE.SphereGeometry(0.032, 6, 6);
    for (let i = 0; i < ambientCount; i++) {
      const p = new THREE.Mesh(ambientGeo, ambientMat);
      p.position.set(
        (Math.random() - 0.5) * 4.8,
        Math.random() * 4.2 + 0.3,
        (Math.random() - 0.5) * 3.8
      );
      ambientGroup.add(p);
      ambientParticles.push({
        mesh: p,
        vy: level >= 9 ? -(0.008 + Math.random() * 0.01) : 0.004 + Math.random() * 0.006,
        sway: Math.random() * Math.PI * 2,
      });
    }

    animListsRef.current.ambientParticles = ambientParticles;
    animListsRef.current.decorAnchors = decorAnchors;
    animListsRef.current.level = level;
  }, [level]);

  // === 5. CẬP NHẬT RIÊNG decorGroup KHI THAY ĐỒ TRANG TRÍ (KHÔNG DỰNG LẠI CÂY) ===
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    const { decorGroup, standMat, goldRingMat, sharedAssets } = eng;
    const {
      lanternRedMat,
      brightPetalMat,
      calyxMat,
      stamenMat,
      stamenTipMat,
    } = sharedAssets;

    disposeGroupContents(decorGroup, decorTexturesRef.current);
    const localDecorTex = [];
    const decorAnchors = animListsRef.current.decorAnchors;
    const decorSwinging = [];
    const animatedButterflies = [];
    const twinklingOrbs = [];
    const fairyBulbs = [];

    for (let i = 0; i < lanternsCount; i++) {
      const anchor = decorAnchors[i % decorAnchors.length] || new THREE.Vector3(0, 1.5, 0);
      const pivot = new THREE.Group();
      pivot.position.copy(anchor);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6), goldRingMat);
      cord.position.y = -0.11;
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), lanternRedMat);
      globe.scale.set(1, 0.88, 1);
      globe.position.y = -0.26;
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 12), goldRingMat);
      capTop.position.y = -0.15;
      const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 12), goldRingMat);
      capBot.position.y = -0.37;
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 8), goldRingMat);
      tassel.position.y = -0.46;
      pivot.add(cord, globe, capTop, capBot, tassel);
      decorGroup.add(pivot);
      decorSwinging.push({ pivot, phase: i * 1.4, amp: 0.09 });
    }

    for (let i = 0; i < lixiCount; i++) {
      const anchor = decorAnchors[(i + 2) % decorAnchors.length] || new THREE.Vector3(0.4, 1.4, 0.2);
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
      decorGroup.add(pivot);
      decorSwinging.push({ pivot, phase: i * 1.8 + 0.5, amp: 0.11 });
    }

    for (let i = 0; i < firecrackerCount; i++) {
      const anchor = decorAnchors[(i + 1) % decorAnchors.length] || new THREE.Vector3(-0.4, 1.3, 0.2);
      const pivot = new THREE.Group();
      pivot.position.copy(anchor).add(new THREE.Vector3(0, -0.04, 0.08));
      for (let k = 0; k < 4; k++) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.1, 8), lanternRedMat);
        tube.position.set(k % 2 === 0 ? -0.04 : 0.04, -0.1 - k * 0.09, 0);
        tube.rotation.z = k % 2 === 0 ? 0.45 : -0.45;
        pivot.add(tube);
      }
      decorGroup.add(pivot);
      decorSwinging.push({ pivot, phase: i * 2.1, amp: 0.08 });
    }

    for (let i = 0; i < charmCount; i++) {
      const anchor = decorAnchors[(i + 4) % decorAnchors.length] || new THREE.Vector3(0, 1.6, -0.2);
      const pivot = new THREE.Group();
      pivot.position.copy(anchor);
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.12, 12), brightPetalMat);
      bell.position.y = -0.16;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8), goldRingMat);
      rod.position.y = -0.3;
      pivot.add(bell, rod);
      decorGroup.add(pivot);
      decorSwinging.push({ pivot, phase: i * 1.1, amp: 0.14 });
    }

    const birdMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 });
    const birdBellyMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
    for (let i = 0; i < birdCount; i++) {
      const anchor = decorAnchors[(i + 3) % decorAnchors.length] || new THREE.Vector3(0.3, 1.8, 0);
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
      decorGroup.add(bird);
      decorSwinging.push({ pivot: bird, phase: i * 2, amp: 0.05 });
    }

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
      decorGroup.add(bf);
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

    for (let i = 0; i < flowerRingCount; i++) {
      const anchor = decorAnchors[(i + 5) % decorAnchors.length] || new THREE.Vector3(-0.2, 1.7, 0.1);
      const ringGroup = new THREE.Group();
      ringGroup.position.copy(anchor);
      for (let p = 0; p < 6; p++) {
        const ang = (p * Math.PI * 2) / 6;
        const miniFlower = createPeachBlossomGroup(brightPetalMat, calyxMat, stamenMat, stamenTipMat, 0.55, 'open');
        miniFlower.position.set(Math.cos(ang) * 0.16, Math.sin(ang) * 0.16, 0);
        ringGroup.add(miniFlower);
      }
      decorGroup.add(ringGroup);
    }

    if (hasCoupleTag) {
      const monogramTexture = createMonogramTexture(coupleMonogram);
      localDecorTex.push(monogramTexture);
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
      decorGroup.add(tagPivot);
      decorSwinging.push({ pivot: tagPivot, phase: 0.4, amp: 0.07 });
    }

    if (hasStarlight) {
      const orbGeo = new THREE.SphereGeometry(0.045, 10, 10);
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI * 2) / 12;
        const orb = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: 0xfef08a }));
        orb.position.set(
          Math.cos(ang) * (0.65 + (i % 3) * 0.28),
          1.25 + (i % 4) * 0.34,
          Math.sin(ang) * (0.65 + (i % 3) * 0.28)
        );
        decorGroup.add(orb);
        twinklingOrbs.push({ mesh: orb, phase: i * 0.9 });
      }
    }

    for (let i = 0; i < goldBarCount; i++) {
      const anchor = decorAnchors[(i + 6) % decorAnchors.length] || new THREE.Vector3(0.4, 1.3, 0.2);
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
      decorGroup.add(pivot);
      decorSwinging.push({ pivot, phase: i * 1.6 + 0.3, amp: 0.1 });
    }

    for (let i = 0; i < luckyCoinCount; i++) {
      const anchor = decorAnchors[(i + 7) % decorAnchors.length] || new THREE.Vector3(-0.3, 1.5, 0.2);
      const pivot = new THREE.Group();
      pivot.position.copy(anchor).add(new THREE.Vector3(-0.05, 0, 0.06));
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), lanternRedMat);
      cord.position.y = -0.08;
      const coinRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.028, 10, 20), goldRingMat);
      coinRing.position.y = -0.24;
      pivot.add(cord, coinRing);
      decorGroup.add(pivot);
      decorSwinging.push({ pivot, phase: i * 1.9 + 0.8, amp: 0.12 });
    }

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
      decorGroup.add(heartPivot);
      decorSwinging.push({ pivot: heartPivot, phase: 0.2, amp: 0.12 });
    }

    // DÂY ĐÈN NHÁY VÀNG ẤM (Quấn xoắn quanh tán cây & nhấp nháy ấm áp)
    if (fairyWarmCount > 0) {
      const wireMat = new THREE.MeshStandardMaterial({ color: 0x3f2e18, roughness: 0.7 });
      const layers = fairyWarmCount;
      for (let layer = 0; layer < layers; layer++) {
        const strandPts = [];
        const bulbCount = 18;
        for (let b = 0; b <= bulbCount; b++) {
          const u = b / bulbCount;
          const ang = u * Math.PI * 4.2 + layer * 1.8;
          const r = 0.56 + Math.sin(u * Math.PI) * (0.62 + layer * 0.14);
          const y = 0.65 + u * 1.65 + Math.sin(b * 1.7) * 0.05;
          strandPts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
        }
        const curve = new THREE.CatmullRomCurve3(strandPts);
        const wireMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 52, 0.009, 6, false), wireMat);
        decorGroup.add(wireMesh);

        for (let b = 0; b < bulbCount; b++) {
          const pt = curve.getPointAt((b + 0.5) / bulbCount);
          const bulbMat = new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            emissive: 0xf59e0b,
            emissiveIntensity: 1.5,
            roughness: 0.18,
          });
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), bulbMat);
          bulb.position.copy(pt);
          const halo = new THREE.Mesh(
            new THREE.SphereGeometry(0.068, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.35 })
          );
          halo.position.copy(pt);
          decorGroup.add(bulb, halo);
          fairyBulbs.push({ mesh: bulb, halo, phase: b * 0.65 + layer * 1.2, speed: 4.5 });
        }
      }
      const warmStringLight = new THREE.PointLight(0xfbbf24, 0.85, 4.2);
      warmStringLight.position.set(0, 1.5, 0.8);
      decorGroup.add(warmStringLight);
    }

    // DÂY ĐÈN NHÁY NGŨ SẮC (Sóng màu rực rỡ chạy dọc cành)
    if (fairyRainbowCount > 0) {
      const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
      const palette = [0xf43f5e, 0xfacc15, 0x38bdf8, 0x34d399, 0xc084fc];
      for (let layer = 0; layer < fairyRainbowCount; layer++) {
        const strandPts = [];
        const bulbCount = 20;
        for (let b = 0; b <= bulbCount; b++) {
          const u = b / bulbCount;
          const ang = -u * Math.PI * 4.5 + layer * 2.2 + 0.8;
          const r = 0.64 + Math.sin(u * Math.PI) * (0.68 + layer * 0.15);
          const y = 0.72 + u * 1.78 + Math.cos(b * 1.9) * 0.05;
          strandPts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
        }
        const curve = new THREE.CatmullRomCurve3(strandPts);
        const wireMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 56, 0.009, 6, false), wireMat);
        decorGroup.add(wireMesh);

        for (let b = 0; b < bulbCount; b++) {
          const pt = curve.getPointAt((b + 0.5) / bulbCount);
          const col = palette[(b + layer) % palette.length];
          const bulbMat = new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 1.65,
            roughness: 0.15,
          });
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), bulbMat);
          bulb.position.copy(pt);
          const halo = new THREE.Mesh(
            new THREE.SphereGeometry(0.072, 8, 8),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.34 })
          );
          halo.position.copy(pt);
          decorGroup.add(bulb, halo);
          fairyBulbs.push({ mesh: bulb, halo, phase: b * 0.42 + layer, speed: 6.2 });
        }
      }
    }

    // RÈM ĐÈN NHÁY NGÔI SAO (Dây thả lấp lánh rủ xuống từ tán cành)
    if (hasFairyStar) {
      const starMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 1.7,
        roughness: 0.18,
      });
      for (let i = 0; i < 6; i++) {
        const anchor = decorAnchors[i % decorAnchors.length] || new THREE.Vector3(0.4, 1.8, 0.2);
        const dropPivot = new THREE.Group();
        dropPivot.position.copy(anchor);
        const len = 0.38 + (i % 3) * 0.12;
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, len, 6), goldRingMat);
        wire.position.y = -len / 2;
        dropPivot.add(wire);

        for (let k = 1; k <= 2; k++) {
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), starMat);
          bead.position.y = -(len * k) / 3;
          dropPivot.add(bead);
          fairyBulbs.push({ mesh: bead, phase: i * 1.1 + k, speed: 5.2 });
        }
        const starGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), starMat);
        starGem.scale.set(1, 1.25, 0.48);
        starGem.position.y = -len - 0.04;
        const halo = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.28 })
        );
        halo.position.y = -len - 0.04;
        dropPivot.add(starGem, halo);
        decorGroup.add(dropPivot);
        decorSwinging.push({ pivot: dropPivot, phase: i * 1.25, amp: 0.11 });
        fairyBulbs.push({ mesh: starGem, halo, phase: i * 0.9, speed: 4.0 });
      }
    }

    // CÁ CHÉP VÀNG TÀI LỘC
    for (let i = 0; i < peachKoiCount; i++) {
      const anchor = decorAnchors[(i + 2) % decorAnchors.length] || new THREE.Vector3(-0.3, 1.7, 0.2);
      const pivot = new THREE.Group();
      pivot.position.copy(anchor).add(new THREE.Vector3(-0.04, -0.02, 0.04));
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), goldRingMat);
      cord.position.y = -0.08;
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.26, 12), lanternRedMat);
      body.rotation.x = Math.PI;
      body.position.y = -0.24;
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 0.09, 10), goldRingMat);
      fin.position.y = -0.39;
      pivot.add(cord, body, fin);
      decorGroup.add(pivot);
      decorSwinging.push({ pivot, phase: i * 1.7, amp: 0.14 });
    }

    // ĐÈN LỒNG THÁP NGỌC LỤC GIÁC
    for (let i = 0; i < miniPagodaCount; i++) {
      const anchor = decorAnchors[(i + 5) % decorAnchors.length] || new THREE.Vector3(0.4, 1.6, 0.1);
      const pivot = new THREE.Group();
      pivot.position.copy(anchor);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6), goldRingMat);
      cord.position.y = -0.08;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.09, 6), lanternRedMat);
      roof.position.y = -0.18;
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.16, 6),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 1.1 })
      );
      core.position.y = -0.29;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.04, 6), goldRingMat);
      base.position.y = -0.39;
      pivot.add(cord, roof, core, base);
      decorGroup.add(pivot);
      decorSwinging.push({ pivot, phase: i * 1.5 + 0.4, amp: 0.1 });
    }

    // Ổ KHÓA TÌNH YÊU VÀNG
    for (let i = 0; i < loveLockCount; i++) {
      const anchor = decorAnchors[(i + 3) % decorAnchors.length] || new THREE.Vector3(0.1, 1.4, 0.3);
      const pivot = new THREE.Group();
      pivot.position.copy(anchor);
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), lanternRedMat);
      ribbon.position.y = -0.08;
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 16, Math.PI), goldRingMat);
      shackle.position.y = -0.18;
      const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.055), goldRingMat);
      lockBody.position.y = -0.27;
      const heartGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), lanternRedMat);
      heartGem.position.set(0, -0.27, 0.032);
      pivot.add(ribbon, shackle, lockBody, heartGem);
      decorGroup.add(pivot);
      decorSwinging.push({ pivot, phase: i * 1.9, amp: 0.1 });
    }

    // TƯỢNG ĐÔI MÈO THẦN TÀI ĐẶT CẠNH CHÂN CHẬU TRÊN ĐÔN GỖ
    if (hasCoupleCats) {
      const whiteCatMat = new THREE.MeshPhysicalMaterial({ color: 0xfffbeb, roughness: 0.2, clearcoat: 0.85 });
      [-0.92, -0.68].forEach((cxPos, idx) => {
        const cat = new THREE.Group();
        cat.position.set(cxPos, -0.73, idx === 0 ? 0.62 : 0.78);
        cat.rotation.y = 0.45;
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), whiteCatMat);
        body.scale.set(1, 1.15, 0.92);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), whiteCatMat);
        head.position.y = 0.15;
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 16), lanternRedMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.y = 0.08;
        const bell = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), goldRingMat);
        bell.position.set(0, 0.07, 0.082);
        const earL = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.05, 4), lanternRedMat);
        earL.position.set(-0.05, 0.23, 0);
        const earR = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.05, 4), lanternRedMat);
        earR.position.set(0.05, 0.23, 0);
        cat.add(body, head, collar, bell, earL, earR);
        decorGroup.add(cat);
      });
    }

    // ĐÈN ĐÁ SÂN VƯỜN NHẬT ĐẶT BÊN CẠNH CHẬU
    if (hasStoneLantern) {
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78 });
      const stLantern = new THREE.Group();
      stLantern.position.set(0.95, -0.73, 0.56);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.08, 6), stoneMat);
      base.position.y = 0.04;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.22, 6), stoneMat);
      post.position.y = 0.18;
      const firebox = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.095, 0.14, 6),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.2 })
      );
      firebox.position.y = 0.35;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.11, 6), stoneMat);
      roof.position.y = 0.46;
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), goldRingMat);
      finial.position.y = 0.53;
      stLantern.add(base, post, firebox, roof, finial);
      decorGroup.add(stLantern);
    }

    decorTexturesRef.current = localDecorTex;
    animListsRef.current.decorSwinging = decorSwinging;
    animListsRef.current.animatedButterflies = animatedButterflies;
    animListsRef.current.twinklingOrbs = twinklingOrbs;
    animListsRef.current.fairyBulbs = fairyBulbs;
  }, [
    level,
    lanternsCount,
    lixiCount,
    firecrackerCount,
    charmCount,
    fairyWarmCount,
    butterflyCount,
    birdCount,
    peachKoiCount,
    flowerRingCount,
    fairyRainbowCount,
    goldBarCount,
    loveLockCount,
    miniPagodaCount,
    luckyCoinCount,
    hasFairyStar,
    hasCrystalHeart,
    hasCoupleTag,
    hasStarlight,
    hasCoupleCats,
    hasStoneLantern,
    coupleMonogram,
  ]);

  // === 6. CẬP NHẬT RIÊNG wishGroup KHI TREO / XÓA DẢI LỤA ĐIỀU ƯỚC ===
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const { wishGroup, goldRingMat, sharedAssets } = eng;
    disposeGroupContents(wishGroup);

    const decorAnchors = animListsRef.current.decorAnchors;
    const wishSwinging = [];
    (Array.isArray(treeWishes) ? treeWishes.slice(0, 8) : []).forEach((w, idx) => {
      const anchor =
        decorAnchors[(idx * 3 + 1) % Math.max(1, decorAnchors.length)] || new THREE.Vector3(0.25, 1.6, 0.15);
      const pivot = new THREE.Group();
      pivot.position.copy(anchor).add(new THREE.Vector3(0.05, -0.02, 0.04));
      pivot.userData = { hitType: 'wish', wish: w };

      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 12), goldRingMat);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.34, 0.014), sharedAssets.ribbonMat);
      strip.position.y = -0.2;
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), goldRingMat);
      knot.position.y = -0.37;
      pivot.add(loop, strip, knot);
      wishGroup.add(pivot);
      wishSwinging.push({ pivot, phase: idx * 1.15 + 0.3, amp: 0.11 });
    });

    animListsRef.current.wishSwinging = wishSwinging;
  }, [level, treeWishes]);

  // === 7. SÂU BỆNH & GIỌT SƯƠNG 3D BÁM TRỰC TIẾP TRÊN CÀNH CÂY ===
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const { hazardGroup, goldRingMat } = eng;
    disposeGroupContents(hazardGroup);

    const anchors = animListsRef.current.decorAnchors;
    const nextHazards = [];

    if (hasPest) {
      const bugMat = new THREE.MeshPhysicalMaterial({
        color: 0x84cc16,
        emissive: 0x4d7c0f,
        emissiveIntensity: 0.28,
        roughness: 0.3,
        clearcoat: 0.5,
      });
      const headMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
      const bugCount = level <= 2 ? 1 : 2;
      for (let b = 0; b < bugCount; b++) {
        const pt =
          anchors[(b * 3) % Math.max(1, anchors.length)] ||
          new THREE.Vector3(b === 0 ? -0.35 : 0.45, 1.15, 0.25);
        const bugGroup = new THREE.Group();
        bugGroup.position.copy(pt).add(new THREE.Vector3(0, 0.08, 0.08));
        bugGroup.userData = { hitType: 'pest' };

        for (let seg = 0; seg < 4; seg++) {
          const sphere = new THREE.Mesh(
            new THREE.SphereGeometry(seg === 0 ? 0.075 : 0.062 - seg * 0.008, 10, 8),
            seg === 0 ? headMat : bugMat
          );
          sphere.position.set(seg * 0.075 - 0.1, Math.sin(seg * 1.1) * 0.025, 0);
          bugGroup.add(sphere);
        }
        const hitBubble = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 8, 8),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })
        );
        bugGroup.add(hitBubble);

        hazardGroup.add(bugGroup);
        nextHazards.push({ kind: 'pest', group: bugGroup, baseY: bugGroup.position.y });
      }
    }

    if (hasDew) {
      const dewMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.32,
        roughness: 0.08,
        clearcoat: 1,
        transparent: true,
        opacity: 0.88,
      });
      const dewCount = level <= 2 ? 2 : 3;
      for (let d = 0; d < dewCount; d++) {
        const pt =
          anchors[(d * 2 + 1) % Math.max(1, anchors.length)] ||
          new THREE.Vector3((d - 1) * 0.42, 1.35, -0.15);
        const dewGroup = new THREE.Group();
        dewGroup.position.copy(pt).add(new THREE.Vector3(0.04, -0.08, 0.05));
        dewGroup.userData = { hitType: 'dew' };

        const dropTop = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.13, 12), dewMat);
        dropTop.position.y = 0.04;
        const dropBall = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), dewMat);
        dropBall.position.y = -0.02;
        const glint = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), goldRingMat);
        glint.position.set(0.028, 0.0, 0.045);
        const hitBubble = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 8, 8),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })
        );
        dewGroup.add(dropTop, dropBall, glint, hitBubble);

        hazardGroup.add(dewGroup);
        nextHazards.push({ kind: 'dew', group: dewGroup, baseY: dewGroup.position.y });
      }
    }

    animListsRef.current.hazards = nextHazards;
  }, [hasPest, hasDew, level]);

  useEffect(() => {
    const timer = setTimeout(() => {
      engineRef.current?.resizeToContainer();
    }, 60);
    return () => clearTimeout(timer);
  }, [isFullscreen]);

  const handleCapture = () => {
    const eng = engineRef.current;
    if (!eng || !onCaptureSnapshot) return;
    eng.renderer.render(eng.scene, eng.camera);
    const glCanvas = eng.renderer.domElement;

    // Gộp nền gradient ấm + khung cây 3D thành ảnh sắc nét
    const outCanvas = document.createElement('canvas');
    outCanvas.width = glCanvas.width;
    outCanvas.height = glCanvas.height;
    const ctx = outCanvas.getContext('2d');
    if (ctx) {
      const g = ctx.createLinearGradient(0, 0, 0, outCanvas.height);
      if (backdropId === 'tet_night') {
        g.addColorStop(0, '#2e0717');
        g.addColorStop(1, '#120309');
      } else if (backdropId === 'starry_galaxy') {
        g.addColorStop(0, '#090d2c');
        g.addColorStop(1, '#0f172a');
      } else if (backdropId === 'royal_wedding') {
        g.addColorStop(0, '#3b0722');
        g.addColorStop(1, '#230414');
      } else if (backdropId === 'golden_palace') {
        g.addColorStop(0, '#450a0a');
        g.addColorStop(1, '#7c2d12');
      } else if (backdropId === 'bamboo_courtyard') {
        g.addColorStop(0, '#d1fae5');
        g.addColorStop(1, '#fef3c7');
      } else if (backdropId === 'sunset_river') {
        g.addColorStop(0, '#fed7aa');
        g.addColorStop(1, '#ffe4e6');
      } else {
        g.addColorStop(0, '#fff1f2');
        g.addColorStop(1, '#fef3c7');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
      ctx.drawImage(glCanvas, 0, 0);
      onCaptureSnapshot(outCanvas.toDataURL('image/jpeg', 0.88));
    }
  };

  const formatCountdown = (sec) => {
    if (typeof sec !== 'number' || sec < 0) return '';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-gradient-to-b from-rose-950/95 via-[#2a0717] to-black flex flex-col items-center justify-center p-4'
          : fillParent
          ? 'relative w-full h-full min-h-[160px] mx-auto select-none z-10'
          : 'relative w-full h-[300px] sm:h-[360px] mx-auto select-none z-10'
      }
    >
      {/* Hào quang nền phía sau sân khấu 3D */}
      <div
        className={`pointer-events-none absolute inset-4 rounded-full blur-3xl opacity-65 ${
          backdropId === 'tet_night'
            ? 'bg-gradient-to-tr from-amber-500/35 via-rose-500/25 to-purple-500/30'
            : backdropId === 'starry_galaxy'
            ? 'bg-gradient-to-tr from-indigo-500/40 via-purple-500/30 to-cyan-400/30'
            : backdropId === 'royal_wedding'
            ? 'bg-gradient-to-tr from-rose-500/40 via-pink-500/30 to-amber-400/30'
            : backdropId === 'golden_palace'
            ? 'bg-gradient-to-tr from-yellow-400/45 via-amber-400/35 to-red-500/35'
            : backdropId === 'bamboo_courtyard'
            ? 'bg-gradient-to-tr from-emerald-300/45 via-teal-200/40 to-amber-200/35'
            : backdropId === 'sunset_river'
            ? 'bg-gradient-to-tr from-orange-400/45 via-rose-300/40 to-amber-200/40'
            : backdropId === 'cherry_mist'
            ? 'bg-gradient-to-tr from-pink-300/50 via-rose-200/45 to-sky-200/35'
            : backdropId === 'lantern_street'
            ? 'bg-gradient-to-tr from-orange-400/40 via-amber-300/35 to-rose-400/35'
            : 'bg-gradient-to-tr from-rose-300/45 via-amber-200/40 to-pink-300/45'
        }`}
      />

      {/* Nút góc phải: Chụp ảnh cây & Toàn màn hình */}
      <div className="absolute top-2.5 right-2.5 z-30 flex items-center gap-1.5">
        {onCaptureSnapshot && (
          <button
            type="button"
            onClick={handleCapture}
            className="p-1.5 rounded-full bg-white/85 hover:bg-white text-rose-700 border border-rose-200 shadow-sm transition hover:scale-105 cursor-pointer"
            title="Chụp ảnh cây đào 3D"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setIsFullscreen((v) => !v)}
          className="p-1.5 rounded-full bg-white/85 hover:bg-white text-rose-700 border border-rose-200 shadow-sm transition hover:scale-105 cursor-pointer"
          title={isFullscreen ? 'Thu nhỏ' : 'Phóng to vườn đào 3D'}
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Nút bắt sâu & sương muối (có thể bấm trực tiếp vào sâu/sương 3D trên cây hoặc bấm nút này) */}
      {hasPest && (
        <button
          type="button"
          onClick={() => onCollectBonus('pest')}
          className={`absolute top-12 left-3 sm:left-6 z-30 border-2 border-b-4 shadow-lg rounded-full px-3 py-1.5 text-xs font-bold flex items-center gap-1 animate-bounce hover:scale-105 active:translate-y-0.5 transition cursor-pointer ${
            typeof pestSecondsLeft === 'number' && pestSecondsLeft <= 45
              ? 'bg-red-600 border-red-200 text-white'
              : 'bg-white/95 border-amber-300 text-amber-800'
          }`}
          title="Chạm sâu trực tiếp trên cây 3D hoặc bấm nút này!"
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
          title="Chạm giọt sương trực tiếp trên cây 3D hoặc bấm nút này!"
        >
          <span>
            ❄️ Lau sương!{typeof dewSecondsLeft === 'number' ? ` (${formatCountdown(dewSecondsLeft)})` : ''}
          </span>
        </button>
      )}

      {/* Khung Canvas WebGL Three.js 3D */}
      <div
        ref={mountRef}
        className={`w-full cursor-grab active:cursor-grabbing touch-pan-y ${
          isFullscreen ? 'flex-1 max-w-4xl max-h-[82vh]' : 'h-full'
        }`}
        aria-label="Mô hình cây đào 3D tương tác 360 độ"
      />

      {/* Gợi ý xoay & chạm 3D */}
      <div className="pointer-events-none absolute bottom-1.5 inset-x-0 flex justify-center">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/25 backdrop-blur-xs text-[10px] font-semibold text-white/90 shadow-xs">
          <RotateCw className="w-3 h-3" />
          <span>Xoay 360° • Chạm sâu, sương &amp; dải điều ước</span>
        </span>
      </div>
    </div>
  );
}
