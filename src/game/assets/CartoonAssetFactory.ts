import Phaser from 'phaser';
import { ISO_TILE_H, ISO_TILE_W } from '../isoMath';

function createTex(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, w, h);
  draw(ctx, w, h);
  tex.refresh();
}

function drawIsoDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

function drawRoundedShadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(22, 46, 20, 0.24)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Tạo toàn bộ bộ Texture Phong Cách Hay Day Hoạt Hình 2D Isometric cho Phaser 3 WebGL
 */
export function registerHayDayTextures(scene: Phaser.Scene): void {
  const tw = ISO_TILE_W;
  const th = ISO_TILE_H;

  // 1. Ô ĐẤT CỎ XANH MƯỢT (2 biến thể nhẹ cho nền tự nhiên)
  ['tile_grass_0', 'tile_grass_1'].forEach((key, variant) => {
    createTex(scene, key, tw + 4, th + 16, (ctx) => {
      const cx = (tw + 4) / 2;
      const cy = th / 2 + 2;
      // Viền đất dày bên dưới tạo hiệu ứng khối 2.5D
      ctx.beginPath();
      ctx.moveTo(cx - tw / 2, cy);
      ctx.lineTo(cx, cy + th / 2);
      ctx.lineTo(cx + tw / 2, cy);
      ctx.lineTo(cx + tw / 2, cy + 9);
      ctx.lineTo(cx, cy + th / 2 + 9);
      ctx.lineTo(cx - tw / 2, cy + 9);
      ctx.closePath();
      ctx.fillStyle = '#7c532c';
      ctx.fill();

      // Mặt cỏ chuyển sắc tươi sáng
      drawIsoDiamond(ctx, cx, cy, tw, th);
      const grad = ctx.createLinearGradient(cx, cy - th / 2, cx, cy + th / 2);
      grad.addColorStop(0, variant === 0 ? '#8ce95c' : '#80e052');
      grad.addColorStop(1, variant === 0 ? '#65c93d' : '#5bbf36');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(71, 152, 42, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Vài cụm cỏ nhỏ hoạt hình
      ctx.strokeStyle = '#a7f375';
      ctx.lineWidth = 1.5;
      const tufts = variant === 0 ? [[-14, -4], [18, 6]] : [[-20, 4], [12, -7]];
      tufts.forEach(([ox, oy]) => {
        ctx.beginPath();
        ctx.moveTo(cx + ox, cy + oy);
        ctx.lineTo(cx + ox - 3, cy + oy - 5);
        ctx.moveTo(cx + ox, cy + oy);
        ctx.lineTo(cx + ox + 3, cy + oy - 4);
        ctx.stroke();
      });
    });
  });

  // 2. Ô ĐƯỜNG ĐẤT ĐÁ CUỘI ẤM ÁP
  createTex(scene, 'tile_road', tw + 4, th + 16, (ctx) => {
    const cx = (tw + 4) / 2;
    const cy = th / 2 + 2;
    drawIsoDiamond(ctx, cx, cy, tw, th);
    const grad = ctx.createLinearGradient(cx - 25, cy - 15, cx + 25, cy + 15);
    grad.addColorStop(0, '#f6d58e');
    grad.addColorStop(1, '#e6b86a');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#c59247';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Đá cuội vẽ tròn
    [
      [-12, -3, 7, 3.5, '#f8e6b8'],
      [14, 2, 8, 4, '#efd397'],
      [-2, 7, 6, 3, '#e2be79'],
      [5, -8, 5, 2.8, '#fae8bd'],
    ].forEach(([ox, oy, rx, ry, col]) => {
      ctx.fillStyle = String(col);
      ctx.beginPath();
      ctx.ellipse(cx + Number(ox), cy + Number(oy), Number(rx), Number(ry), 0, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  // 3. Ô SUỐI NƯỚC XANH LẤP LÁNH
  createTex(scene, 'tile_water', tw + 4, th + 16, (ctx) => {
    const cx = (tw + 4) / 2;
    const cy = th / 2 + 2;
    drawIsoDiamond(ctx, cx, cy, tw, th);
    const grad = ctx.createLinearGradient(cx, cy - th / 2, cx, cy + th / 2);
    grad.addColorStop(0, '#5eead4');
    grad.addColorStop(1, '#0ea5e9');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx - 10, cy, 8, 0.2, 2.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 12, cy + 4, 6, 0.4, 2.4);
    ctx.stroke();
  });

  // 4. LUỐNG ĐẤT TRỒNG CÂY (Mở khóa / Đã khóa)
  ['plot_open', 'plot_locked'].forEach((key, isLocked) => {
    createTex(scene, key, tw + 8, th + 24, (ctx) => {
      const cx = (tw + 8) / 2;
      const cy = th / 2 + 6;
      drawRoundedShadow(ctx, cx, cy + 5, tw * 0.42, th * 0.42);
      drawIsoDiamond(ctx, cx, cy, tw - 10, th - 6);
      ctx.fillStyle = isLocked ? '#94a3b8' : '#a86434';
      ctx.fill();
      ctx.strokeStyle = isLocked ? '#64748b' : '#5e3114';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Rãnh cày luống
      if (!isLocked) {
        drawIsoDiamond(ctx, cx, cy - 2, tw - 22, th - 14);
        ctx.fillStyle = '#7c431e';
        ctx.fill();
        ctx.strokeStyle = '#5c2d11';
        ctx.lineWidth = 1.6;
        for (let r = -12; r <= 12; r += 8) {
          ctx.beginPath();
          ctx.moveTo(cx - 18 + r * 0.5, cy + r * 0.25 - 6);
          ctx.lineTo(cx + 14 + r * 0.5, cy + r * 0.25 + 6);
          ctx.stroke();
        }
      } else {
        // Ổ khóa hoạt hình
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 7, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(cx - 9, cy - 8, 18, 14);
        ctx.strokeRect(cx - 9, cy - 8, 18, 14);
      }
    });
  });

  // 5. CHUỒNG GỖ CHĂN NUÔI (Mở / Khóa)
  ['barn_pad_open', 'barn_pad_locked'].forEach((key, isLocked) => {
    createTex(scene, key, tw + 12, th + 32, (ctx) => {
      const cx = (tw + 12) / 2;
      const cy = th / 2 + 12;
      drawIsoDiamond(ctx, cx, cy, tw - 6, th - 4);
      ctx.fillStyle = isLocked ? '#cbd5e1' : '#f7dc92';
      ctx.fill();
      ctx.strokeStyle = isLocked ? '#64748b' : '#b45309';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Cọc rào gỗ 4 góc
      if (!isLocked) {
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 3;
        drawIsoDiamond(ctx, cx, cy - 6, tw - 12, th - 8);
        ctx.stroke();
        [[-tw / 2 + 8, 0], [tw / 2 - 8, 0], [0, -th / 2 + 4], [0, th / 2 - 4]].forEach(([px, py]) => {
          ctx.fillStyle = '#b45309';
          ctx.fillRect(cx + px - 3, cy + py - 12, 6, 13);
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(cx + px - 3, cy + py - 12, 6, 13);
        });
      }
    });
  });

  // 6. CÁC GIAI ĐOẠN CÂY TRỒNG (mầm non -> đang lớn -> chín rực theo từng loại)
  createTex(scene, 'crop_sprout', 72, 72, (ctx) => {
    drawRoundedShadow(ctx, 36, 56, 14, 6);
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(36, 54);
    ctx.quadraticCurveTo(36, 40, 36, 36);
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#166534';
    ctx.lineWidth = 1.6;
    [-1, 1].forEach((dir) => {
      ctx.beginPath();
      ctx.ellipse(36 + dir * 10, 37, 9, 5, dir * -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  });

  const cropConfigs = [
    { id: 'wheat', c1: '#fde047', c2: '#ca8a04' },
    { id: 'carrot', c1: '#fb923c', c2: '#c2410c' },
    { id: 'strawberry', c1: '#fb7185', c2: '#be123c' },
    { id: 'golden_peach', c1: '#fda4af', c2: '#e11d48' },
    { id: 'diamond_melon', c1: '#34d399', c2: '#059669' },
  ];

  cropConfigs.forEach((c) => {
    createTex(scene, `crop_${c.id}_ripe`, 88, 92, (ctx) => {
      drawRoundedShadow(ctx, 44, 76, 22, 9);
      if (c.id === 'wheat') {
        [-12, 0, 12].forEach((ox, idx) => {
          ctx.strokeStyle = '#a16207';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(44 + ox * 0.6, 74);
          ctx.quadraticCurveTo(44 + ox, 52, 44 + ox * 1.1, 32 + (idx % 2) * 5);
          ctx.stroke();
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#854d0e';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(44 + ox * 1.1, 30 + (idx % 2) * 5, 6, 12, ox * 0.02, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      } else if (c.id === 'golden_peach') {
        // Cây đào mini đầy quả đào hồng
        ctx.fillStyle = '#78350f';
        ctx.fillRect(39, 44, 10, 32);
        ctx.fillStyle = '#22c55e';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(44, 34, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        [[-10, 30], [10, 28], [0, 42]].forEach(([px, py]) => {
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.arc(44 + px, py, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      } else {
        // Bụi lá + quả mọng hoạt hình (cà rốt / dâu / dưa)
        ctx.fillStyle = '#16a34a';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(44, 58, 24, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        [[-11, 56], [11, 56], [0, 44]].forEach(([fx, fy]) => {
          ctx.fillStyle = c.c1;
          ctx.strokeStyle = c.c2;
          ctx.beginPath();
          ctx.arc(44 + fx, fy, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.beginPath();
          ctx.arc(44 + fx - 3, fy - 3, 2.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    });
  });

  // 7. VẬT NUÔI HOẠT HÌNH CUTE (Chicken, Pig, Cow, Golden Goose, Guard Dog)
  createTex(scene, 'animal_chicken', 76, 76, (ctx) => {
    drawRoundedShadow(ctx, 38, 62, 16, 7);
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(38, 46, 17, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Mào đỏ
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(38, 28, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Mỏ cam & mắt tròn
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(52, 42);
    ctx.lineTo(62, 45);
    ctx.lineTo(52, 49);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(46, 40, 2.6, 0, Math.PI * 2);
    ctx.fill();
  });

  createTex(scene, 'animal_pig', 88, 84, (ctx) => {
    drawRoundedShadow(ctx, 44, 68, 22, 9);
    ctx.fillStyle = '#fbcfe8';
    ctx.strokeStyle = '#9d174d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(42, 48, 23, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tai hồng
    ctx.beginPath();
    ctx.ellipse(54, 32, 6, 9, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Mũi heo tròn
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.ellipse(63, 50, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(52, 42, 2.6, 0, Math.PI * 2);
    ctx.fill();
  });

  createTex(scene, 'animal_cow', 96, 92, (ctx) => {
    drawRoundedShadow(ctx, 48, 76, 26, 10);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(44, 52, 26, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Đốm bò sữa
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(34, 48, 8, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // Đầu bò + mõm hồng + sừng
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(64, 42, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.ellipse(68, 48, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(58, 30);
    ctx.lineTo(54, 21);
    ctx.lineTo(63, 28);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(66, 39, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  createTex(scene, 'animal_golden_goose', 92, 92, (ctx) => {
    drawRoundedShadow(ctx, 46, 76, 22, 9);
    ctx.fillStyle = '#fef9c3';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(40, 56, 22, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cổ cong ngỗng + vương miện vàng
    ctx.beginPath();
    ctx.ellipse(58, 38, 8, 18, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(52, 20);
    ctx.lineTo(58, 11);
    ctx.lineTo(64, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  createTex(scene, 'guard_dog', 72, 72, (ctx) => {
    drawRoundedShadow(ctx, 36, 58, 16, 7);
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(34, 46, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(46, 33, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Khăn cổ đỏ
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(36, 38, 14, 5);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(50, 31, 2.3, 0, Math.PI * 2);
    ctx.fill();
  });

  // 8. 4 CÔNG TRÌNH CHÍNH PHONG CÁCH HAY DAY (Lv.1..Lv.4 có màu & vương miện nâng cấp!)
  for (let lv = 1; lv <= 4; lv++) {
    // Nhà Ở Chính
    createTex(scene, `bld_house_${lv}`, 168, 168, (ctx) => {
      drawRoundedShadow(ctx, 84, 142, 62, 24);
      const wallCol = ['#fef3c7', '#fde68a', '#ffe4e6', '#fef9c3'][lv - 1];
      const roofCol = ['#d97706', '#dc2626', '#be123c', '#eab308'][lv - 1];
      // Tường trái & phải 2.5D
      ctx.strokeStyle = '#432818';
      ctx.lineWidth = 3;
      ctx.fillStyle = wallCol;
      ctx.beginPath();
      ctx.moveTo(30, 88);
      ctx.lineTo(84, 114);
      ctx.lineTo(84, 144);
      ctx.lineTo(30, 118);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.moveTo(84, 114);
      ctx.lineTo(138, 88);
      ctx.lineTo(138, 118);
      ctx.lineTo(84, 144);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Mái ngói nhọn phong cách trang trại châu Âu
      ctx.fillStyle = roofCol;
      ctx.beginPath();
      ctx.moveTo(20, 90);
      ctx.lineTo(84, 34 - lv * 4);
      ctx.lineTo(148, 90);
      ctx.lineTo(84, 116);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Ống khói + Cửa gỗ + Cửa sổ sáng
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(106, 40, 14, 24);
      ctx.strokeRect(106, 40, 14, 24);

      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(48, 108, 18, 25, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.fillRect(100, 104, 18, 16);
      ctx.strokeRect(100, 104, 18, 16);
    });

    // Khu Vườn Trồng (Nhà Kính / Cổng Vòm)
    createTex(scene, `bld_garden_${lv}`, 156, 150, (ctx) => {
      drawRoundedShadow(ctx, 78, 128, 56, 22);
      const archCol = ['#86efac', '#fda4af', '#6ee7b7', '#fde047'][lv - 1];
      ctx.strokeStyle = '#166534';
      ctx.lineWidth = 3;
      ctx.fillStyle = archCol;
      ctx.beginPath();
      ctx.roundRect(36, 56, 84, 62, 22);
      ctx.fill();
      ctx.stroke();
      // Cửa kính mái vòm xanh tươi
      ctx.fillStyle = '#dcfce7';
      ctx.beginPath();
      ctx.roundRect(48, 68, 60, 44, 14);
      ctx.fill();
      ctx.stroke();
      // Biểu tượng mầm hoa
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(78, 86, 12, 0, Math.PI * 2);
      ctx.fill();
    });

    // Chuồng Chăn Nuôi Đỏ (Hay Day Iconic Red Barn!)
    createTex(scene, `bld_barn_${lv}`, 168, 168, (ctx) => {
      drawRoundedShadow(ctx, 84, 142, 62, 24);
      const mainRed = lv === 4 ? '#f59e0b' : '#dc2626';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 3;
      ctx.fillStyle = mainRed;
      ctx.beginPath();
      ctx.roundRect(32, 64, 104, 72, 10);
      ctx.fill();
      ctx.stroke();

      // Mái vòm đôi Hay Day đặc trưng
      ctx.fillStyle = lv === 4 ? '#fef08a' : '#7f1d1d';
      ctx.beginPath();
      ctx.moveTo(22, 68);
      ctx.lineTo(54, 34);
      ctx.lineTo(84, 24);
      ctx.lineTo(114, 34);
      ctx.lineTo(146, 68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cửa chữ X trắng truyền thống của kho thóc Hay Day
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(62, 92, 44, 44);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(62, 92, 44, 44);
      ctx.beginPath();
      ctx.moveTo(62, 92);
      ctx.lineTo(106, 136);
      ctx.moveTo(106, 92);
      ctx.lineTo(62, 136);
      ctx.stroke();
    });

    // Lò Mổ & Bếp Chế Biến (Tháp Lò + Thớt Gỗ)
    createTex(scene, `bld_slaughterhouse_${lv}`, 168, 168, (ctx) => {
      drawRoundedShadow(ctx, 84, 142, 58, 22);
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 3;
      ctx.fillStyle = lv >= 3 ? '#fecaca' : '#fed7aa';
      ctx.beginPath();
      ctx.roundRect(34, 68, 100, 68, 12);
      ctx.fill();
      ctx.stroke();

      // Mái lò gạch + Ống khói to
      ctx.fillStyle = lv === 4 ? '#eab308' : '#b91c1c';
      ctx.beginPath();
      ctx.moveTo(26, 72);
      ctx.lineTo(84, 36);
      ctx.lineTo(142, 72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(102, 26, 18, 36);
      ctx.strokeRect(102, 26, 18, 36);

      // Ngọn lửa bếp ấm trước cửa
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(84, 114, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  // 9. TRANG TRÍ & CÔNG TRÌNH COUPLE HUB LANDMARK
  const decos: Array<{ id: string; draw: (ctx: CanvasRenderingContext2D) => void }> = [
    {
      id: 'deco_flower_bed',
      draw: (ctx) => {
        drawRoundedShadow(ctx, 42, 62, 24, 9);
        ctx.fillStyle = '#854d0e';
        ctx.strokeStyle = '#422006';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(18, 46, 48, 20, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(22, 40, 40, 12);
        ['#f43f5e', '#fbbf24', '#ec4899'].forEach((c, i) => {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(28 + i * 14, 42, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      },
    },
    {
      id: 'deco_wooden_fence',
      draw: (ctx) => {
        drawRoundedShadow(ctx, 42, 62, 22, 8);
        ctx.fillStyle = '#b45309';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2;
        ctx.fillRect(20, 32, 10, 32);
        ctx.strokeRect(20, 32, 10, 32);
        ctx.fillRect(54, 32, 10, 32);
        ctx.strokeRect(54, 32, 10, 32);
        ctx.fillRect(16, 40, 52, 7);
        ctx.strokeRect(16, 40, 52, 7);
      },
    },
    {
      id: 'deco_peach_blossom_tree',
      draw: (ctx) => {
        drawRoundedShadow(ctx, 48, 92, 24, 9);
        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2.4;
        ctx.fillRect(42, 54, 12, 40);
        ctx.strokeRect(42, 54, 12, 40);
        ctx.fillStyle = '#fbcfe8';
        ctx.beginPath();
        ctx.arc(48, 42, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        [[-10, -8], [12, 4], [2, 10]].forEach(([ox, oy]) => {
          ctx.beginPath();
          ctx.arc(48 + ox, 42 + oy, 5, 0, Math.PI * 2);
          ctx.fill();
        });
      },
    },
    {
      id: 'deco_lantern_post',
      draw: (ctx) => {
        drawRoundedShadow(ctx, 42, 86, 16, 6);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(39, 34, 6, 52);
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(42, 30, 12, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      },
    },
    {
      id: 'deco_windmill',
      draw: (ctx) => {
        drawRoundedShadow(ctx, 48, 96, 24, 10);
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(32, 94);
        ctx.lineTo(42, 36);
        ctx.lineTo(54, 36);
        ctx.lineTo(64, 94);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Cánh quạt
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(22, 22);
        ctx.lineTo(74, 58);
        ctx.moveTo(74, 22);
        ctx.lineTo(22, 58);
        ctx.stroke();
      },
    },
    {
      id: 'deco_love_bench',
      draw: (ctx) => {
        drawRoundedShadow(ctx, 44, 68, 26, 9);
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#881337';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(18, 34, 52, 22, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(16, 52, 56, 10);
        ctx.strokeRect(16, 52, 56, 10);
      },
    },
  ];

  decos.forEach((d) => {
    createTex(scene, d.id, 96, 108, d.draw);
  });

  // Texture chuẩn cho 8 Công Trình Couple Hub trên rìa thị trấn
  createTex(scene, 'landmark_pavilion', 120, 128, (ctx) => {
    drawRoundedShadow(ctx, 60, 108, 42, 16);
    ctx.fillStyle = '#fff1f2';
    ctx.strokeStyle = '#9f1239';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(24, 54, 72, 50, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(14, 58);
    ctx.lineTo(60, 22);
    ctx.lineTo(106, 58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(60, 78, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
}
