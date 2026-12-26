/**
 * Bộ sinh câu hỏi đa dạng và tất định cho 10 chủ đề (mỗi chủ đề 300 câu = 3.000 câu),
 * đảm bảo không trùng đáp án gây nhiễu và xáo trộn vị trí A/B/C/D đồng đều không gợi ý.
 */
import { CURATED_TOPIC_BANK } from './quizCuratedBank.js';

export const QUIZ_TOPICS = [
  { id: 'toan', label: 'Toán Học' },
  { id: 'giai_tich', label: 'Giải Tích' },
  { id: 'vat_ly', label: 'Vật Lý' },
  { id: 'hoa_hoc', label: 'Hóa Học' },
  { id: 'tieng_anh', label: 'Tiếng Anh' },
  { id: 'code', label: 'Code & Lập Trình' },
  { id: 'su_pham', label: 'Nghiệp Vụ Sư Phạm' },
  { id: 'lam_dep', label: 'Làm Đẹp & Skincare' },
  { id: 'ctdl', label: 'CTDL & Giải Thuật' },
  { id: 'tin_hoc', label: 'Tin Học Văn Phòng' },
];

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffleQuestionOptions(item) {
  const opts = item.options.slice(0, 4);
  const correctText = opts[item.ans];
  let seed = hashString(`${item.id}|${item.q}`);
  for (let i = opts.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = (seed >>> 16) % (i + 1);
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  return {
    ...item,
    options: opts,
    ans: Math.max(0, opts.indexOf(correctText)),
  };
}

function buildUniqueNumericOptions(correctVal, deltas, formatFn = (v) => String(v)) {
  const correctStr = formatFn(correctVal);
  const seen = new Set([correctStr]);
  const distractors = [];
  for (const d of deltas) {
    const cand = correctVal + d;
    const s = formatFn(cand);
    if (!seen.has(s)) {
      seen.add(s);
      distractors.push(s);
      if (distractors.length === 3) break;
    }
  }
  let step = 1;
  while (distractors.length < 3) {
    const s = formatFn(correctVal + step);
    if (!seen.has(s)) {
      seen.add(s);
      distractors.push(s);
    }
    step = step > 0 ? -step : -step + 1;
  }
  return { options: [correctStr, ...distractors], ans: 0 };
}

function buildUniqueTextOptions(correctText, pool) {
  const seen = new Set([correctText]);
  const distractors = [];
  for (const cand of pool) {
    if (!seen.has(cand)) {
      seen.add(cand);
      distractors.push(cand);
      if (distractors.length === 3) break;
    }
  }
  return { options: [correctText, ...distractors], ans: 0 };
}

function roundClean(num, digits = 2) {
  const factor = Math.pow(10, digits);
  return Math.round((num + Number.EPSILON) * factor) / factor;
}

// =========================================================================
// 1. TOÁN HỌC (300 câu)
// =========================================================================
function buildToanPool(legacyList, target = 300) {
  const list = [...legacyList];
  let idx = 0;

  while (list.length < target) {
    const mode = idx % 8;
    const n = idx;
    let item;

    if (mode === 0) {
      // Tổng & Tích nghiệm bậc 2
      const r1 = (n % 9) + 1;
      const r2 = ((n * 3) % 11) - 4;
      const b = -(r1 + r2);
      const c = r1 * r2;
      const askSum = n % 2 === 0;
      const ans = askSum ? r1 + r2 : r1 * r2;
      const bStr = b === 0 ? '' : b > 0 ? ` + ${b}x` : ` - ${Math.abs(b)}x`;
      const cStr = c === 0 ? '' : c > 0 ? ` + ${c}` : ` - ${Math.abs(c)}`;
      const { options } = buildUniqueNumericOptions(ans, [2, -2, 4, -3, 1]);
      item = {
        id: `toan-g-${n}`,
        category: 'Toán Học',
        q: `Cho phương trình x²${bStr}${cStr} = 0 có hai nghiệm x₁, x₂. Giá trị của ${askSum ? 'x₁ + x₂' : 'x₁ · x₂'} bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: askSum ? 'Theo Vi-ét: x₁ + x₂ = -b/a.' : 'Theo Vi-ét: x₁·x₂ = c/a.',
      };
    } else if (mode === 1) {
      // Logarit
      const bases = [2, 3, 5, 7];
      const base = bases[n % bases.length];
      const exp = (n % 5) + 2;
      const coeff = ((n >> 1) % 3) + 1;
      const val = Math.pow(base, exp);
      const ans = coeff * exp;
      const { options } = buildUniqueNumericOptions(ans, [1, -1, 2, 3, -2]);
      item = {
        id: `toan-g-${n}`,
        category: 'Toán Học',
        q: `Giá trị của biểu thức ${coeff === 1 ? '' : `${coeff}·`}log_${base}(${val}) bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: `${val} = ${base}^${exp}.`,
      };
    } else if (mode === 2) {
      // Cấp số cộng u_k
      const u1 = (n % 10) + 1;
      const d = ((n * 2) % 7) + 2;
      const k = (n % 9) + 5;
      const ans = u1 + (k - 1) * d;
      const { options } = buildUniqueNumericOptions(ans, [d, -d, 2 * d, 3]);
      item = {
        id: `toan-g-${n}`,
        category: 'Toán Học',
        q: `Cho cấp số cộng (uₙ) có u₁ = ${u1} và công sai d = ${d}. Số hạng thứ ${k} (u_${k}) bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: `u_${k} = u₁ + (${k} - 1)·d.`,
      };
    } else if (mode === 3) {
      // Cấp số nhân u_k
      const u1 = (n % 4) + 2;
      const q = (n % 2) + 2;
      const k = (n % 4) + 3;
      const ans = u1 * Math.pow(q, k - 1);
      const { options } = buildUniqueNumericOptions(ans, [u1, q * 2, -u1 * 2, ans / q - ans || 4]);
      item = {
        id: `toan-g-${n}`,
        category: 'Toán Học',
        q: `Cho cấp số nhân (uₙ) có số hạng đầu u₁ = ${u1} và công bội q = ${q}. Giá trị u_${k} bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: `u_${k} = u₁ · q^(${k} - 1).`,
      };
    } else if (mode === 4) {
      // Tổ hợp C(m, 2) hoặc C(m, 3)
      const m = (n % 7) + 5;
      const choose3 = n % 2 === 1 && m >= 6;
      const ans = choose3 ? (m * (m - 1) * (m - 2)) / 6 : (m * (m - 1)) / 2;
      const { options } = buildUniqueNumericOptions(ans, [m, -m, 6, -4, 10]);
      item = {
        id: `toan-g-${n}`,
        category: 'Toán Học',
        q: `Có ${m} bạn học sinh khác nhau. Số cách chọn ngẫu nhiên một nhóm gồm ${choose3 ? 3 : 2} bạn từ nhóm đó là bao nhiêu?`,
        options,
        ans: 0,
        hint: choose3 ? `Tổ hợp chập 3 của ${m}: C(${m},3).` : `Tổ hợp chập 2 của ${m}: C(${m},2).`,
      };
    } else if (mode === 5) {
      // Hình học: Tam giác vuông Pythagore bộ 3 nhân hệ số
      const triples = [
        [3, 4, 5],
        [5, 12, 13],
        [8, 15, 17],
        [7, 24, 25],
      ];
      const scale = (n % 4) + 1;
      const [a0, b0, c0] = triples[Math.floor(n / 4) % triples.length];
      const a = a0 * scale;
      const b = b0 * scale;
      const c = c0 * scale;
      const askArea = n % 2 === 0;
      const ans = askArea ? (a * b) / 2 : a + b + c;
      const unit = askArea ? ' cm²' : ' cm';
      const { options } = buildUniqueNumericOptions(ans, [6, -4, 12, 8], (v) => `${v}${unit}`);
      item = {
        id: `toan-g-${n}`,
        category: 'Toán Học',
        q: `Tam giác vuông có độ dài hai cạnh góc vuông lần lượt là ${a} cm và ${b} cm. ${
          askArea ? 'Diện tích' : 'Chu vi'
        } của tam giác đó là bao nhiêu?`,
        options,
        ans: 0,
        hint: `Cạnh huyền = √(${a}² + ${b}²) = ${c} cm.`,
      };
    } else if (mode === 6) {
      // Xác suất rút bi
      const red = (n % 5) + 3;
      const blue = ((n * 2) % 6) + 2;
      const total = red + blue;
      const g = (a, b) => (b === 0 ? a : g(b, a % b));
      const d = g(red, total);
      const ansStr = `${red / d}/${total / d}`;
      const { options } = buildUniqueTextOptions(ansStr, [
        `${blue / g(blue, total)}/${total / g(blue, total)}`,
        `1/${total}`,
        `${red}/${total + 2}`,
        `${Math.max(1, red - 1)}/${total}`,
        `1/2`,
      ]);
      item = {
        id: `toan-g-${n}`,
        category: 'Toán Học',
        q: `Một hộp có ${red} viên bi đỏ và ${blue} viên bi xanh. Rút ngẫu nhiên 1 viên bi, xác suất lấy được viên bi màu đỏ bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: `P(đỏ) = ${red} / (${red} + ${blue}) = ${ansStr}.`,
      };
    } else {
      // Phương trình mũ
      const bases = [2, 3, 5];
      const base = bases[n % bases.length];
      const shift = (n % 5) + 1;
      const power = (n % 4) + 2;
      const rhs = Math.pow(base, power);
      const ans = power + shift;
      const { options } = buildUniqueNumericOptions(ans, [1, -1, 2, -2, 3]);
      item = {
        id: `toan-g-${n}`,
        category: 'Toán Học',
        q: `Nghiệm của phương trình ${base}^(x - ${shift}) = ${rhs} là x bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: `x - ${shift} = ${power}.`,
      };
    }

    list.push(item);
    idx++;
  }
  return list.slice(0, target);
}

// =========================================================================
// 2. GIẢI TÍCH (300 câu)
// =========================================================================
function buildGiaiTichPool(target = 300) {
  const list = [...(CURATED_TOPIC_BANK.giai_tich || [])];
  let idx = 0;

  while (list.length < target) {
    const mode = idx % 7;
    const n = idx;
    let item;

    if (mode === 0) {
      // Đạo hàm đa thức bậc 3 tại x0
      const a = (n % 4) + 1;
      const b = ((n * 3) % 7) - 3;
      const c = ((n * 5) % 9) - 4;
      const x0 = (n % 4) + 1;
      const ans = 3 * a * x0 * x0 + 2 * b * x0 + c;
      const bPart = b === 0 ? '' : b > 0 ? ` + ${b}x²` : ` - ${Math.abs(b)}x²`;
      const cPart = c === 0 ? '' : c > 0 ? ` + ${c}x` : ` - ${Math.abs(c)}x`;
      const { options } = buildUniqueNumericOptions(ans, [2, -2, 4, -4, 6]);
      item = {
        id: `gt-g-${n}`,
        category: 'Giải Tích',
        q: `Cho hàm số f(x) = ${a === 1 ? '' : a}x³${bPart}${cPart} + 5. Giá trị đạo hàm f′(${x0}) bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: `f′(x) = ${3 * a}x² + (${2 * b})x + (${c}).`,
      };
    } else if (mode === 1) {
      // Tích phân xác định ∫_a^b (2kx + m) dx = k(b²-a²) + m(b-a)
      const k = (n % 5) + 1;
      const m = (n % 6) + 1;
      const a = n % 3;
      const b = a + ((n % 3) + 2);
      const ans = k * (b * b - a * a) + m * (b - a);
      const { options } = buildUniqueNumericOptions(ans, [2, -2, 4, 6, -3]);
      item = {
        id: `gt-g-${n}`,
        category: 'Giải Tích',
        q: `Giá trị tích phân xác định ∫ từ ${a} đến ${b} của (${2 * k}x + ${m}) dx bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: `Nguyên hàm là ${k}x² + ${m}x, thế cận từ ${a} đến ${b}.`,
      };
    } else if (mode === 2) {
      // Giới hạn vô cực lim (px + q)/(rx + s)
      const r = (n % 4) + 1;
      const ratio = ((n * 3) % 7) + 2;
      const p = r * ratio;
      const q = (n % 9) + 1;
      const s = ((n * 2) % 5) + 1;
      const { options } = buildUniqueNumericOptions(ratio, [1, -1, 2, -2, 3]);
      item = {
        id: `gt-g-${n}`,
        category: 'Giải Tích',
        q: `Tính giới hạn lim(x → +∞) của biểu thức (${p}x + ${q}) / (${r}x - ${s}).`,
        options,
        ans: 0,
        hint: `Chia cả tử và mẫu cho x, kết quả bằng ${p}/${r} = ${ratio}.`,
      };
    } else if (mode === 3) {
      // Giới hạn dạng 0/0: lim(x->a) (x² - a²)/(x - a) = 2a
      const a = (n % 12) + 2;
      const k = (n % 3) + 1;
      const ans = k * 2 * a;
      const { options } = buildUniqueNumericOptions(ans, [k, -k, 2, -2, 4]);
      item = {
        id: `gt-g-${n}`,
        category: 'Giải Tích',
        q: `Giá trị giới hạn lim(x → ${a}) của [${k === 1 ? '' : `${k}(`}x² - ${a * a}${k === 1 ? '' : ')'}] / (x - ${a}) bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: `Rút gọn (x - ${a}) thu được ${k}(x + ${a}).`,
      };
    } else if (mode === 4) {
      // Điểm cực trị của hàm bậc 3: y = x³ - 3k²x + d -> cực đại tại x = -k, cực tiểu tại x = k
      const k = (n % 6) + 1;
      const d = (n % 9) + 1;
      const askMin = n % 2 === 0;
      const ans = askMin ? k : -k;
      const { options } = buildUniqueNumericOptions(ans, [1, -1, 2 * k || 2, -2 * k || -2, 3]);
      item = {
        id: `gt-g-${n}`,
        category: 'Giải Tích',
        q: `Hàm số y = x³ - ${3 * k * k}x + ${d} đạt cực ${askMin ? 'tiểu' : 'đại'} tại hoành độ x bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: `y′ = 3x² - ${3 * k * k} = 0 ⇔ x = ±${k}.`,
      };
    } else if (mode === 5) {
      // Hệ số góc tiếp tuyến của y = (ax + b)/(x - c) tại điểm x0
      const c = (n % 4) + 1;
      const step = (n % 3) + 1;
      const x0 = c + step;
      const num = ((n % 5) + 1) * step * step;
      // f(x) = (-num)/(x - c) => f'(x) = num / (x - c)^2
      const ans = num / (step * step);
      const { options } = buildUniqueNumericOptions(ans, [1, -1, 2, -2, 3]);
      item = {
        id: `gt-g-${n}`,
        category: 'Giải Tích',
        q: `Hệ số góc tiếp tuyến của đồ thị hàm số y = (${(n % 3) + 1}x - ${(n % 3 + 1) * c + num}) / (x - ${c}) tại điểm có hoành độ x₀ = ${x0} bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: `Tính đạo hàm y′ tại x₀ = ${x0}.`,
      };
    } else {
      // Tiệm cận đứng và ngang của y = (ax + b)/(cx + d)
      const c = (n % 3) + 1;
      const k = (n % 5) + 2;
      const d = c * ((n % 6) + 1);
      const asymV = -d / c;
      const a = c * k;
      const b = (n % 7) + 1;
      const askHorizontal = n % 2 === 0;
      const ansStr = askHorizontal ? `y = ${k}` : `x = ${asymV}`;
      const { options } = buildUniqueTextOptions(ansStr, [
        `y = ${asymV}`,
        `x = ${k}`,
        `x = ${-asymV}`,
        `y = ${-k}`,
        `y = ${b}`,
      ]);
      item = {
        id: `gt-g-${n}`,
        category: 'Giải Tích',
        q: `Đường tiệm cận ${askHorizontal ? 'ngang' : 'đứng'} của đồ thị hàm số y = (${a}x + ${b}) / (${c}x + ${d}) là đường thẳng nào?`,
        options,
        ans: 0,
        hint: askHorizontal ? `y = a/c = ${a}/${c}.` : `Mẫu = 0 ⇔ x = -${d}/${c}.`,
      };
    }

    list.push(item);
    idx++;
  }
  return list.slice(0, target);
}

// =========================================================================
// 3. VẬT LÝ (300 câu)
// =========================================================================
function buildVatLyPool(legacyPhys, target = 300) {
  const list = [...legacyPhys];
  let idx = 0;

  while (list.length < target) {
    const mode = idx % 8;
    const n = idx;
    let item;

    if (mode === 0) {
      // Định luật Ôm I = U / R
      const r = ((n % 8) + 2) * 5;
      const iVal = (n % 6) + 1;
      const u = r * iVal;
      const { options } = buildUniqueNumericOptions(iVal, [1, -1, 2, 3], (v) => `${v} A`);
      item = {
        id: `vl-g-${n}`,
        category: 'Vật Lý',
        q: `Đặt hiệu điện thế U = ${u} V vào hai đầu một điện trở R = ${r} Ω. Cường độ dòng điện chạy qua điện trở là bao nhiêu?`,
        options,
        ans: 0,
        hint: `I = U / R = ${u} / ${r} = ${iVal} A.`,
      };
    } else if (mode === 1) {
      // Động năng Wđ = 1/2 * m * v^2
      const m = ((n % 5) + 1) * 2;
      const v = (n % 6) + 3;
      const ans = 0.5 * m * v * v;
      const { options } = buildUniqueNumericOptions(ans, [v, -v, m * 5, 10], (val) => `${val} J`);
      item = {
        id: `vl-g-${n}`,
        category: 'Vật Lý',
        q: `Một vật có khối lượng ${m} kg chuyển động với tốc độ ${v} m/s. Động năng của vật bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: `Wđ = ½·m·v² = 0,5 · ${m} · ${v}².`,
      };
    } else if (mode === 2) {
      // Công suất điện P = U^2 / R
      const r = ((n % 4) + 2) * 10;
      const k = (n % 4) + 1;
      const u = r * k;
      const p = (u * u) / r;
      const { options } = buildUniqueNumericOptions(p, [10, -10, 20, -20, 40], (v) => `${v} W`);
      item = {
        id: `vl-g-${n}`,
        category: 'Vật Lý',
        q: `Một điện trở thuần R = ${r} Ω mắc vào hiệu điện thế không đổi U = ${u} V. Công suất tiêu thụ trên điện trở là bao nhiêu?`,
        options,
        ans: 0,
        hint: `P = U² / R = ${u}² / ${r} = ${p} W.`,
      };
    } else if (mode === 3) {
      // Sóng cơ λ = v / f
      const f = ((n % 7) + 2) * 5;
      const lam = (n % 6) + 2;
      const v = f * lam;
      const { options } = buildUniqueNumericOptions(lam, [1, -1, 2, 3], (val) => `${val} m`);
      item = {
        id: `vl-g-${n}`,
        category: 'Vật Lý',
        q: `Một sóng cơ truyền trong môi trường với tốc độ ${v} m/s và tần số f = ${f} Hz. Bước sóng λ của sóng này là bao nhiêu?`,
        options,
        ans: 0,
        hint: `λ = v / f = ${v} / ${f} = ${lam} m.`,
      };
    } else if (mode === 4) {
      // Dao động điều hòa v_max = ω * A
      const omega = ((n % 5) + 2) * 2;
      const amp = (n % 7) + 3;
      const ans = omega * amp;
      const { options } = buildUniqueNumericOptions(ans, [omega, -omega, amp, 4], (val) => `${val} cm/s`);
      item = {
        id: `vl-g-${n}`,
        category: 'Vật Lý',
        q: `Một chất điểm dao động điều hòa với phương trình x = ${amp}cos(${omega}t) (cm). Tốc độ cực đại của chất điểm là bao nhiêu?`,
        options,
        ans: 0,
        hint: `v_max = ω·A = ${omega} · ${amp} cm/s.`,
      };
    } else if (mode === 5) {
      // Định luật II Newton F = m * a
      const m = (n % 8) + 2;
      const a = (n % 6) + 2;
      const f = m * a;
      const { options } = buildUniqueNumericOptions(a, [1, -1, 2, 3], (val) => `${val} m/s²`);
      item = {
        id: `vl-g-${n}`,
        category: 'Vật Lý',
        q: `Tác dụng một hợp lực có độ lớn ${f} N vào vật khối lượng ${m} kg đang đứng yên. Gia tốc của vật thu được là bao nhiêu?`,
        options,
        ans: 0,
        hint: `a = F / m = ${f} / ${m} m/s².`,
      };
    } else if (mode === 6) {
      // Điện trở tương đương mạch song song R1 // R2
      const pairs = [
        [6, 3, 2],
        [12, 6, 4],
        [10, 10, 5],
        [12, 4, 3],
        [20, 5, 4],
        [15, 10, 6],
        [30, 15, 10],
        [24, 8, 6],
      ];
      const scale = (n % 3) + 1;
      const [r1, r2, req] = pairs[Math.floor(n / 3) % pairs.length].map((x) => x * scale);
      const { options } = buildUniqueNumericOptions(req, [2, -1, r1 + r2 - req || 5, 4], (v) => `${v} Ω`);
      item = {
        id: `vl-g-${n}`,
        category: 'Vật Lý',
        q: `Hai điện trở R₁ = ${r1} Ω và R₂ = ${r2} Ω mắc SONG SONG với nhau. Điện trở tương đương của đoạn mạch bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: `R_tđ = (R₁·R₂)/(R₁+R₂) = ${req} Ω.`,
      };
    } else {
      // Thấu kính hội tụ 1/f = 1/d + 1/d'
      const cases = [
        [10, 20, 20],
        [12, 24, 24],
        [10, 15, 30],
        [15, 30, 30],
        [12, 36, 18],
        [20, 30, 60],
      ];
      const [f, d, dp] = cases[n % cases.length];
      const { options } = buildUniqueNumericOptions(dp, [5, -5, 10, -8], (v) => `${v} cm`);
      item = {
        id: `vl-g-${n}`,
        category: 'Vật Lý',
        q: `Vật sáng đặt vuông góc trục chính cách thấu kính hội tụ có tiêu cự f = ${f} cm một khoảng d = ${d} cm. Ảnh thật hiện rõ cách thấu kính bao nhiêu cm?`,
        options,
        ans: 0,
        hint: `d′ = d·f / (d - f) = (${d}·${f}) / (${d - f}) = ${dp} cm.`,
      };
    }

    list.push(item);
    idx++;
  }
  return list.slice(0, target);
}

// =========================================================================
// 4. HÓA HỌC (300 câu)
// =========================================================================
function buildHoaHocPool(legacyChem, target = 300) {
  const list = [...legacyChem];
  let idx = 0;

  while (list.length < target) {
    const mode = idx % 7;
    const n = idx;
    let item;

    if (mode === 0) {
      // Tính số mol n = m / M
      const substances = [
        { name: 'NaOH', M: 40 },
        { name: 'CaCO₃', M: 100 },
        { name: 'H₂SO₄', M: 98 },
        { name: 'CuSO₄', M: 160 },
        { name: 'NaCl', M: 58.5 },
        { name: 'Fe₂O₃', M: 160 },
        { name: 'KOH', M: 56 },
      ];
      const sub = substances[n % substances.length];
      const molSteps = [0.2, 0.4, 0.5, 1.5, 2.0, 2.5];
      const mol = molSteps[Math.floor(n / substances.length) % molSteps.length];
      const mass = roundClean(mol * sub.M, 2);
      const { options } = buildUniqueNumericOptions(mol, [0.5, -0.1, 1.0, 0.25], (v) => `${roundClean(v, 2)} mol`);
      item = {
        id: `hh-g-${n}`,
        category: 'Hóa Học',
        q: `Số mol của ${mass} gam chất ${sub.name} (biết M = ${sub.M} g/mol) là bao nhiêu?`,
        options,
        ans: 0,
        hint: `n = m / M = ${mass} / ${sub.M}.`,
      };
    } else if (mode === 1) {
      // Nồng độ mol CM = n / V
      const nMol = ((n % 6) + 1) * 0.25;
      const vMl = ((n % 4) + 1) * 250;
      const cm = roundClean(nMol / (vMl / 1000), 2);
      const { options } = buildUniqueNumericOptions(cm, [0.5, -0.25, 1, 1.5], (v) => `${roundClean(v, 2)} M`);
      item = {
        id: `hh-g-${n}`,
        category: 'Hóa Học',
        q: `Hòa tan hoàn toàn ${roundClean(nMol, 2)} mol chất tan vào nước thu được ${vMl} ml dung dịch. Nồng độ mol (C_M) của dung dịch là bao nhiêu?`,
        options,
        ans: 0,
        hint: `C_M = n / V(lít) = ${nMol} / ${vMl / 1000}.`,
      };
    } else if (mode === 2) {
      // pH của axit mạnh HCl
      const exps = [1, 2, 3, 4];
      const pH = exps[n % exps.length];
      const isBase = Math.floor(n / 4) % 2 === 1;
      const concStr = `10⁻${pH === 1 ? '¹' : pH === 2 ? '²' : pH === 3 ? '³' : '⁴'} M`;
      const ans = isBase ? 14 - pH : pH;
      const { options } = buildUniqueNumericOptions(ans, [1, -1, 2, 7 - ans || 3], (v) => `pH = ${v}`);
      item = {
        id: `hh-g-${n}`,
        category: 'Hóa Học',
        q: `Dung dịch ${isBase ? 'NaOH' : 'HCl'} loãng ở 25°C có nồng độ ${concStr}. Giá trị pH của dung dịch này bằng bao nhiêu?`,
        options,
        ans: 0,
        hint: isBase ? `pOH = ${pH} => pH = 14 - ${pH}.` : `pH = -log[H⁺] = ${pH}.`,
      };
    } else if (mode === 3) {
      // Kim loại tác dụng HCl sinh H2
      const metals = [
        { sym: 'Mg', M: 24, factor: 1 },
        { sym: 'Fe', M: 56, factor: 1 },
        { sym: 'Zn', M: 65, factor: 1 },
        { sym: 'Al', M: 27, factor: 1.5 },
      ];
      const met = metals[n % metals.length];
      const molM = ((Math.floor(n / 4) % 5) + 1) * 0.1;
      const massM = roundClean(molM * met.M, 2);
      const molH2 = roundClean(molM * met.factor, 3);
      const { options } = buildUniqueNumericOptions(molH2, [0.1, -0.05, 0.2, 0.15], (v) => `${roundClean(v, 3)} mol`);
      item = {
        id: `hh-g-${n}`,
        category: 'Hóa Học',
        q: `Cho ${massM} gam kim loại ${met.sym} (M = ${met.M}) tan hoàn toàn trong dung dịch HCl dư. Số mol khí H₂ thu được là bao nhiêu?`,
        options,
        ans: 0,
        hint: `${met.sym} có hóa trị ${met.factor === 1.5 ? 'III' : 'II'} khi tác dụng HCl.`,
      };
    } else if (mode === 4) {
      // Số khối A = Z + N
      const z = (n % 20) + 6;
      const nDiff = (n % 4) + 1;
      const neutrons = z + nDiff;
      const massA = z + neutrons;
      const askA = n % 2 === 0;
      const ans = askA ? massA : neutrons;
      const { options } = buildUniqueNumericOptions(ans, [1, -1, 2, -2, 4]);
      item = {
        id: `hh-g-${n}`,
        category: 'Hóa Học',
        q: askA
          ? `Nguyên tử của một nguyên tố có ${z} proton và ${neutrons} nơtron trong hạt nhân. Số khối A của nguyên tử đó bằng bao nhiêu?`
          : `Nguyên tử X có số khối A = ${massA} và số hiệu nguyên tử Z = ${z}. Số hạt nơtron trong hạt nhân X là bao nhiêu?`,
        options,
        ans: 0,
        hint: 'Số khối A = Z (proton) + N (nơtron).',
      };
    } else if (mode === 5) {
      // Đốt cháy ankan CnH2n+2 -> n_CO2 và n_H2O
      const cCount = (n % 5) + 1;
      const molAlkane = ((Math.floor(n / 5) % 4) + 1) * 0.2;
      const names = ['', 'CH₄', 'C₂H₆', 'C₃H₈', 'C₄H₁₀', 'C₅H₁₂'];
      const molCO2 = roundClean(molAlkane * cCount, 2);
      const { options } = buildUniqueNumericOptions(molCO2, [0.2, -0.1, 0.4, 0.6], (v) => `${roundClean(v, 2)} mol`);
      item = {
        id: `hh-g-${n}`,
        category: 'Hóa Học',
        q: `Đốt cháy hoàn toàn ${roundClean(molAlkane, 2)} mol ankan ${names[cCount]} trong khí oxi dư. Số mol khí CO₂ thu được là bao nhiêu?`,
        options,
        ans: 0,
        hint: `Bảo toàn nguyên tố C: n_CO₂ = ${cCount} · n_ankan.`,
      };
    } else {
      // Nhận biết / hóa học vô cơ & hữu cơ trọng tâm
      const facts = [
        ['Quỳ tím chuyển màu gì khi nhúng vào dung dịch NaOH?', 'Màu xanh', ['Màu đỏ', 'Không đổi màu', 'Mất màu hoàn toàn'], 'Dung dịch kiềm (bazơ) làm quỳ tím hóa xanh.'],
        ['Dung dịch phenolphtalein không màu chuyển sang màu gì trong môi trường kiềm dư?', 'Màu hồng', ['Màu xanh lam', 'Kết tủa trắng', 'Màu vàng cam'], 'Phenolphtalein hóa hồng khi pH > 8,2.'],
        ['Chất nào tác dụng với dung dịch AgNO₃/NH₃ tạo kết tủa bạc sáng bóng (phản ứng tráng bạc)?', 'Glucozơ (và anđehit)', ['Saccarozơ', 'Tinh bột', 'Metan'], 'Nhóm -CHO khử Ag⁺ thành Ag.'],
        ['Kim loại nào phản ứng mãnh liệt với nước ở ngay nhiệt độ thường giải phóng khí H₂?', 'Natri (Na)', ['Đồng (Cu)', 'Bạc (Ag)', 'Sắt (Fe)'], 'Kim loại kiềm (nhóm IA) khử nước ngay ở nhiệt độ thường.'],
        ['Khí nào có mùi trứng thối đặc trưng và rất độc?', 'H₂S (Hiđro sunfua)', ['NH₃', 'CO₂', 'CH₄'], 'H₂S có mùi trứng thối, còn NH₃ có mùi khai.'],
        ['Polyme nào được điều chế bằng phản ứng trùng hợp etilen (CH₂=CH₂)?', 'Polietilen (PE)', ['Nilon-6,6', 'PVC', 'Tơ lapsan'], 'Trùng hợp etilen thu được nhựa PE.'],
        ['Trong thành phần không khí, nguyên tố nào chiếm tỷ lệ phần trăm thể tích lớn nhất?', 'Nitơ (N₂)', ['Oxi (O₂)', 'Hiđro (H₂)', 'Cacbon đioxit (CO₂)'], 'N₂ chiếm ~78%, O₂ chiếm ~21%.'],
      ];
      const [qText, ansText, wrongList, hintText] = facts[n % facts.length];
      const { options } = buildUniqueTextOptions(ansText, wrongList);
      item = {
        id: `hh-g-${n}`,
        category: 'Hóa Học',
        q: qText,
        options,
        ans: 0,
        hint: hintText,
      };
    }

    list.push(item);
    idx++;
  }
  return list.slice(0, target);
}

// =========================================================================
// 5. TIẾNG ANH (300 câu)
// =========================================================================
function buildTiengAnhPool(target = 300) {
  const list = [...(CURATED_TOPIC_BANK.tieng_anh || [])];

  // Nguồn câu mẫu ngữ pháp / từ vựng / giới từ / cụm động từ phong phú
  const collocations = [
    ['pay attention', 'to', ['on', 'at', 'for'], 'listening carefully in class'],
    ['look forward', 'to', ['with', 'for', 'at'], 'meeting her parents next Tet'],
    ['be keen', 'on', ['in', 'about', 'for'], 'learning primary teaching methods'],
    ['be interested', 'in', ['on', 'at', 'by'], 'reading classic literature'],
    ['be proud', 'of', ['for', 'with', 'about'], 'their teamwork achievements'],
    ['be responsible', 'for', ['to', 'with', 'on'], 'preparing the morning lesson'],
    ['succeed', 'in', ['at', 'on', 'with'], 'solving all thirty challenging questions'],
    ['apologize', 'for', ['about', 'to', 'at'], 'arriving ten minutes late'],
    ['participate', 'in', ['on', 'at', 'for'], 'the spring flower festival'],
    ['rely', 'on', ['in', 'at', 'to'], 'consistent daily practice'],
    ['take care', 'of', ['for', 'about', 'with'], 'the blooming peach tree'],
    ['focus', 'on', ['in', 'at', 'into'], 'every detail of the problem'],
    ['prevent', 'from', ['against', 'for', 'off'], 'making unnecessary mistakes'],
    ['be capable', 'of', ['in', 'to', 'for'], 'completing the project ahead of time'],
    ['be famous', 'for', ['with', 'of', 'by'], 'its vibrant peach blossoms'],
    ['be afraid', 'of', ['with', 'for', 'from'], 'making changes at the last minute'],
    ['complain', 'about', ['for', 'with', 'of'], 'the unexpected cold weather'],
    ['insist', 'on', ['in', 'at', 'with'], 'double-checking the final figures'],
    ['agree', 'with', ['to', 'for', 'by'], 'your thoughtful suggestion'],
    ['differ', 'from', ['with', 'to', 'of'], 'last year’s curriculum'],
  ];

  const phrasalSeeds = [
    ['give up', 'stop trying', ['give out', 'give in', 'give off'], 'Even when the puzzle gets tricky, never ______ on your goal.'],
    ['turn down', 'refuse an offer', ['turn up', 'turn on', 'turn into'], 'She had to ______ the invitation because she was busy teaching.'],
    ['look after', 'take care of', ['look for', 'look up', 'look out'], 'Can you help me ______ the garden while I am away?'],
    ['run out of', 'have none left', ['run into', 'run over', 'run away'], 'We will ______ fresh water unless we refill the bottle soon.'],
    ['put off', 'postpone', ['put on', 'put away', 'put up with'], 'Do not ______ today’s important tasks until tomorrow.'],
    ['come across', 'find by chance', ['come over', 'come up with', 'come out'], 'I happened to ______ this rare album while cleaning the shelf.'],
    ['bring up', 'raise a topic or child', ['bring back', 'bring about', 'bring down'], 'He decided to ______ a practical idea during the meeting.'],
    ['get over', 'recover from', ['get through', 'get along', 'get away'], 'It took her only two days to ______ the mild cold.'],
    ['carry out', 'conduct / perform', ['carry on', 'carry away', 'carry off'], 'The students will ______ a simple science experiment in class.'],
    ['set up', 'establish / arrange', ['set off', 'set out', 'set back'], 'They plan to ______ a small reading corner for primary pupils.'],
    ['take after', 'resemble a family member', ['take off', 'take over', 'take up'], 'Everyone says she seems to ______ her mother in patience.'],
    ['make up', 'invent / reconcile / comprise', ['make out', 'make for', 'make off'], 'Good friends always forgive and ______ quickly after an argument.'],
    ['work out', 'solve / exercise', ['work on', 'work up', 'work off'], 'Together we can ______ the exact solution to this calculus problem.'],
    ['find out', 'discover information', ['find in', 'find off', 'find back'], 'Let us check the textbook to ______ the exact formula.'],
    ['go on', 'continue', ['go off', 'go over', 'go through'], 'Please ______ with your presentation after the short break.'],
  ];

  const vocabPairs = [
    ['abundant', 'plentiful', ['scarce', 'fragile', 'obscure'], 'dồi dào, phong phú'],
    ['resilient', 'tough and quick to recover', ['vulnerable', 'reluctant', 'indifferent'], 'kiên cường, nhanh hồi phục'],
    ['meticulous', 'extremely careful about details', ['careless', 'hasty', 'vague'], 'tỉ mỉ, kỹ lưỡng'],
    ['concise', 'brief and clear', ['lengthy', 'ambiguous', 'redundant'], 'ngắn gọn, súc tích'],
    ['diligent', 'hard-working', ['lazy', 'reckless', 'passive'], 'siêng năng, cần cù'],
    ['significant', 'important and meaningful', ['trivial', 'minor', 'negligible'], 'đáng kể, quan trọng'],
    ['innovative', 'introducing new ideas', ['outdated', 'conventional', 'repetitive'], 'đổi mới, sáng tạo'],
    ['consistent', 'unchanging and steady', ['erratic', 'contradictory', 'temporary'], 'nhất quán, đều đặn'],
    ['vivid', 'bright and clear in the mind', ['dull', 'faint', 'monotonous'], 'sống động, rực rỡ'],
    ['beneficial', 'helpful and advantageous', ['harmful', 'detrimental', 'futile'], 'có lợi, hữu ích'],
    ['eager', 'enthusiastic and keen', ['reluctant', 'apathetic', 'weary'], 'háo hức, sẵn sàng'],
    ['genuine', 'real and sincere', ['counterfeit', 'artificial', 'deceptive'], 'chân thật, chính gốc'],
    ['precise', 'exact and accurate', ['approximate', 'erroneous', 'random'], 'chính xác tuyệt đối'],
    ['flexible', 'able to adapt easily', ['rigid', 'stubborn', 'inflexible'], 'linh hoạt'],
    ['harmonious', 'peaceful and balanced together', ['hostile', 'chaotic', 'discordant'], 'hài hòa'],
  ];

  const grammarTemplates = [
    (s, verbPast, verbPastPart) => ({
      q: `If ${s} ______ harder last semester, the final grade would have been much higher.`,
      ans: `had ${verbPastPart}`,
      opts: [`had ${verbPastPart}`, verbPast, `would ${verbPastPart}`, `have ${verbPastPart}`],
      hint: 'Câu điều kiện loại 3: If + S + had + V3/ed.',
    }),
    (s, subj) => ({
      q: `Rarely ______ such a breathtaking display of peach blossoms before.`,
      ans: `have ${subj} seen`,
      opts: [`have ${subj} seen`, `${subj} have seen`, `did ${subj} saw`, `are ${subj} seeing`],
      hint: 'Đảo ngữ với từ phủ định Rarely đứng đầu câu.',
    }),
    (noun, adj) => ({
      q: `The teacher spoke so ______ that every child in the ${noun} understood immediately.`,
      ans: `${adj}ly`,
      opts: [`${adj}ly`, adj, `${adj}ness`, `more ${adj}`],
      hint: 'Cần trạng từ (adverb) bổ nghĩa cho động từ "spoke".',
    }),
  ];

  let idx = 0;
  while (list.length < target) {
    const mode = idx % 4;
    if (mode === 0) {
      const c = collocations[idx % collocations.length];
      const variant = Math.floor(idx / collocations.length);
      const subjList = ['Students', 'The team', 'She', 'They', 'Every teacher', 'Our class'];
      const subj = subjList[variant % subjList.length];
      const qSentence =
        c[0].startsWith('be ')
          ? `${subj} will ${c[0]} ______ ${c[3]}.`
          : `${subj} always ${c[0]} ______ ${c[3]}.`;
      const { options } = buildUniqueTextOptions(c[1], c[2]);
      list.push({
        id: `eng-g-${idx}`,
        category: 'Tiếng Anh',
        q: `Chọn giới từ đúng: "${qSentence}"`,
        options,
        ans: 0,
        hint: `Cụm chuẩn: ${c[0]} + ${c[1]}.`,
      });
    } else if (mode === 1) {
      const p = phrasalSeeds[idx % phrasalSeeds.length];
      const { options } = buildUniqueTextOptions(p[0], p[2]);
      list.push({
        id: `eng-g-${idx}`,
        category: 'Tiếng Anh',
        q: `Chọn cụm động từ phù hợp (${p[1]}): "${p[3]}"`,
        options,
        ans: 0,
        hint: `${p[0]} mang nghĩa "${p[1]}".`,
      });
    } else if (mode === 2) {
      const v = vocabPairs[idx % vocabPairs.length];
      const variant = Math.floor(idx / vocabPairs.length);
      const askAntonym = variant % 2 === 1;
      const correct = askAntonym ? v[2][0] : v[1];
      const pool = askAntonym ? [v[1], 'meaningful', 'helpful'] : v[2];
      const { options } = buildUniqueTextOptions(correct, pool);
      list.push({
        id: `eng-g-${idx}`,
        category: 'Tiếng Anh',
        q: askAntonym
          ? `Tìm từ TRÁI NGHĨA (antonym) với từ "${v[0]}" (${v[3]}):`
          : `Từ "${v[0]}" mang nghĩa nào gần nhất sau đây?`,
        options,
        ans: 0,
        hint: `${v[0]} = ${v[3]}.`,
      });
    } else {
      const verbs = [
        ['studied', 'studied'],
        ['worked', 'worked'],
        ['practiced', 'practiced'],
        ['prepared', 'prepared'],
        ['reviewed', 'reviewed'],
      ];
      const nouns = ['classroom', 'workshop', 'seminar', 'library'];
      const adjs = ['clear', 'calm', 'slow', 'gentle', 'fluent'];
      const gMode = Math.floor(idx / 4) % 3;
      let built;
      if (gMode === 0) {
        const [v2, v3] = verbs[idx % verbs.length];
        const names = ['she', 'he', 'they', 'the class'];
        built = grammarTemplates[0](names[idx % names.length], v2, v3);
      } else if (gMode === 1) {
        const subs = ['we', 'they', 'visitors', 'the students'];
        built = grammarTemplates[1](null, subs[idx % subs.length]);
      } else {
        built = grammarTemplates[2](nouns[idx % nouns.length], adjs[idx % adjs.length]);
      }
      const { options } = buildUniqueTextOptions(built.ans, built.opts);
      list.push({
        id: `eng-g-${idx}`,
        category: 'Tiếng Anh',
        q: `Chọn đáp án đúng: "${built.q}"`,
        options,
        ans: 0,
        hint: built.hint,
      });
    }
    idx++;
  }
  return list.slice(0, target);
}

// =========================================================================
// 6. CODE & LẬP TRÌNH (300 câu)
// =========================================================================
function buildCodePool(target = 300) {
  const list = [...(CURATED_TOPIC_BANK.code || [])];
  let idx = 0;

  while (list.length < target) {
    const mode = idx % 6;
    const n = idx;
    let item;

    if (mode === 0) {
      // JS map & reduce trace
      const a = (n % 4) + 1;
      const b = ((n * 2) % 5) + 2;
      const c = ((n * 3) % 4) + 3;
      const k = (n % 3) + 2;
      const ans = (a + b + c) * k;
      const { options } = buildUniqueNumericOptions(ans, [k, -k, a * b, 5, -3]);
      item = {
        id: `code-g-${n}`,
        category: 'Code & Lập Trình',
        q: `Trong JavaScript, kết quả của "[${a}, ${b}, ${c}].map(x => x * ${k}).reduce((s, x) => s + x, 0)" là bao nhiêu?`,
        options,
        ans: 0,
        hint: `Nhân từng phần tử với ${k} rồi cộng dồn tất cả lại.`,
      };
    } else if (mode === 1) {
      // JS filter length trace
      const arr = [1, 2, 3, 4, 5, 6].map((v) => v + (n % 4));
      const threshold = arr[2];
      const count = arr.filter((x) => x > threshold).length;
      const { options } = buildUniqueNumericOptions(count, [1, -1, 2, -2]);
      item = {
        id: `code-g-${n}`,
        category: 'Code & Lập Trình',
        q: `Trong JavaScript, biểu thức "[${arr.join(', ')}].filter(x => x > ${threshold}).length" trả về giá trị nào?`,
        options,
        ans: 0,
        hint: `Đếm số phần tử lớn hơn hẳn ${threshold}.`,
      };
    } else if (mode === 2) {
      // Python list slicing
      const start = n % 3;
      const end = start + 3;
      const base = [10, 20, 30, 40, 50, 60].map((v) => v + (n % 5));
      const sliced = base.slice(start, end);
      const askSum = n % 2 === 0;
      const ans = askSum ? sliced.reduce((s, v) => s + v, 0) : sliced.length;
      const { options } = buildUniqueNumericOptions(ans, askSum ? [10, -10, 20, -5] : [1, -1, 2]);
      item = {
        id: `code-g-${n}`,
        category: 'Code & Lập Trình',
        q: `Trong Python, với nums = [${base.join(', ')}], giá trị của ${
          askSum ? `sum(nums[${start}:${end}])` : `len(nums[${start}:${end}])`
        } là bao nhiêu?`,
        options,
        ans: 0,
        hint: `Slice nums[${start}:${end}] lấy từ chỉ số ${start} đến trước ${end}.`,
      };
    } else if (mode === 3) {
      // JS array slice vs join string output
      const words = ['hoa', 'dao', 'tet', 'xuan', 'may', 'loc'];
      const shift = n % 3;
      const pick = words.slice(shift, shift + 3);
      const sep = n % 2 === 0 ? '-' : '_';
      const ans = pick.join(sep);
      const { options } = buildUniqueTextOptions(ans, [
        pick.join(' '),
        [...pick].reverse().join(sep),
        words.slice(shift, shift + 2).join(sep),
      ]);
      item = {
        id: `code-g-${n}`,
        category: 'Code & Lập Trình',
        q: `Kết quả chuỗi của biểu thức JavaScript ['${pick.join("', '")}'].join('${sep}') là gì?`,
        options,
        ans: 0,
        hint: `Array.join('${sep}') nối các phần tử bằng ký tự '${sep}'.`,
      };
    } else if (mode === 4) {
      // SQL / Web HTTP / CSS facts
      const specs = [
        ['Mã trạng thái HTTP 201 (Created) thường được trả về khi nào?', 'Khi yêu cầu tạo mới tài nguyên (ví dụ POST) thành công trên server', ['Không tìm thấy trang', 'Máy chủ hết bộ nhớ', 'Chưa đăng nhập'], '201 Created báo tạo bản ghi thành công.'],
        ['Trong SQL, từ khóa nào dùng để loại bỏ các dòng trùng lặp trong kết quả SELECT?', 'DISTINCT', ['UNIQUE', 'GROUP', 'FILTER'], 'SELECT DISTINCT col FROM table.'],
        ['Trong CSS Grid, thuộc tính nào đặt khoảng cách giữa các hàng và cột con?', 'gap', ['padding', 'margin', 'border-spacing'], 'Thuộc tính gap (hoặc row-gap / column-gap).'],
        ['Trong JavaScript, toán tử nào so sánh bằng NGHIÊM NGẶT cả giá trị lẫn kiểu dữ liệu (không ép kiểu)?', '===', ['==', '=', '!=='], '=== tránh được các lỗi ép kiểu ngầm như "5" == 5.'],
        ['Trong React, hook nào tối ưu ghi nhớ tham chiếu một hàm qua các lần re-render?', 'useCallback', ['useRef', 'useId', 'useReducer'], 'useCallback(fn, deps) ghi nhớ function instance.'],
        ['Trong SQL, loại JOIN nào trả về TẤT CẢ bản ghi ở bảng bên trái dù không có bản ghi khớp ở bảng bên phải?', 'LEFT JOIN', ['INNER JOIN', 'CROSS JOIN', 'RIGHT JOIN'], 'LEFT JOIN giữ toàn bộ bảng trái, phần không khớp điền NULL.'],
      ];
      const sp = specs[n % specs.length];
      const { options } = buildUniqueTextOptions(sp[1], sp[2]);
      item = {
        id: `code-g-${n}`,
        category: 'Code & Lập Trình',
        q: sp[0],
        options,
        ans: 0,
        hint: sp[3],
      };
    } else {
      // Bitwise / modulo / precedence
      const x = ((n * 7) % 40) + 15;
      const m = (n % 5) + 4;
      const a = (n % 4) + 2;
      const ans = a + (x % m) * 2;
      const { options } = buildUniqueNumericOptions(ans, [1, -1, 2, -2, 3]);
      item = {
        id: `code-g-${n}`,
        category: 'Code & Lập Trình',
        q: `Giá trị của biểu thức ${a} + (${x} % ${m}) * 2 trong JS/Python/C++ là bao nhiêu?`,
        options,
        ans: 0,
        hint: `Tính phép chia lấy dư % và phép nhân * trước khi cộng với ${a}.`,
      };
    }

    list.push(item);
    idx++;
  }
  return list.slice(0, target);
}

// =========================================================================
// 7. NGHIỆP VỤ SƯ PHẠM TIỂU HỌC (300 câu)
// =========================================================================
function buildSuPhamPool(legacyPrimary, target = 300) {
  const list = [...legacyPrimary, ...(CURATED_TOPIC_BANK.su_pham || [])];
  let idx = 0;

  while (list.length < target) {
    const mode = idx % 5;
    const n = idx;
    let item;

    if (mode === 0) {
      // Toán tiểu học: Trung bình cộng / Chuyển động đều / Diện tích
      const subType = n % 3;
      if (subType === 0) {
        const v = ((n % 5) + 3) * 6;
        const hrs = (n % 3) + 2;
        const mins = 20;
        const s = v * hrs + (v * mins) / 60;
        const { options } = buildUniqueNumericOptions(s, [6, -6, 12, 18], (x) => `${x} km`);
        item = {
          id: `sp-g-${n}`,
          category: 'Sư phạm • Toán Tiểu học',
          q: `Bài toán tiểu học: Một xe máy đi với vận tốc ${v} km/giờ trong ${hrs} giờ ${mins} phút. Quãng đường đi được là bao nhiêu?`,
          options,
          ans: 0,
          hint: `${hrs} giờ ${mins} phút = ${hrs} + 1/3 giờ; S = v × t.`,
        };
      } else if (subType === 1) {
        const a = ((n % 6) + 5) * 2;
        const b = a - 4;
        const ans = (a + b) * 2;
        const { options } = buildUniqueNumericOptions(ans, [4, -4, a * b - ans || 8, 6], (x) => `${x} cm`);
        item = {
          id: `sp-g-${n}`,
          category: 'Sư phạm • Toán Tiểu học',
          q: `Một mảnh bìa hình chữ nhật có chiều dài ${a} cm và chiều rộng kém chiều dài 4 cm. Chu vi mảnh bìa đó là bao nhiêu?`,
          options,
          ans: 0,
          hint: `Chiều rộng = ${b} cm; Chu vi = (${a} + ${b}) × 2.`,
        };
      } else {
        const diff = ((n % 5) + 2) * 4;
        const small = ((n % 7) + 4) * 3;
        const large = small + diff;
        const sum = small + large;
        const { options } = buildUniqueNumericOptions(large, [2, -2, diff / 2 || 4, -4]);
        item = {
          id: `sp-g-${n}`,
          category: 'Sư phạm • Toán Tiểu học',
          q: `Tìm hai số biết tổng của chúng bằng ${sum} và hiệu của chúng bằng ${diff}. Số lớn là bao nhiêu?`,
          options,
          ans: 0,
          hint: 'Số lớn = (Tổng + Hiệu) : 2.',
        };
      }
    } else if (mode === 1) {
      // Quy định GDPT 2018 & Thông tư 27 xoay vòng đa dạng tình huống
      const scenarios = [
        ['Trong đánh giá học sinh tiểu học theo Thông tư 27, ai là người trực tiếp ghi nhận xét thường xuyên bằng lời hoặc viết vào vở hàng ngày?', 'Giáo viên trực tiếp giảng dạy (kết hợp tự đánh giá của học sinh và góp ý bạn cùng lớp)', ['Chỉ Hiệu trưởng mới được nhận xét', 'Chỉ phụ huynh ở nhà', 'Sở Giáo dục'], 'Đánh giá thường xuyên diễn ra liên tục trong quá trình học.'],
        ['Khi thiết kế trò chơi học tập ở lớp 1-2, thời lượng và luật chơi cần đảm bảo nguyên tắc nào nhất?', 'Luật chơi ngắn gọn, dễ hiểu, 100% học sinh được tham gia vui vẻ và gắn đúng mục tiêu bài học', ['Luật thật phức tạp kéo dài cả tiết', 'Chỉ chọn 2 bạn giỏi lên chơi', 'Trừng phạt nặng nhóm thua cuộc'], 'Trò chơi phải phục vụ mục tiêu học tập và tạo hứng thú đồng đều.'],
        ['Nếu một học sinh lớp 3 đọc vấp, đọc chậm và tự ti trước lớp, giải pháp sư phạm lâu dài hiệu quả là gì?', 'Luyện đọc theo cặp/nhóm nhỏ an toàn, khen ngợi từng tiến bộ nhỏ và phối hợp phụ huynh đọc cùng con 10 phút/ngày', ['Bắt đọc to một mình liên tục trước cả lớp', 'Không bao giờ gọi em đọc nữa', 'Chê em trước lớp'], 'Giảm lo âu tâm lý và tạo cơ hội thực hành an toàn.'],
        ['Trong dạy học theo trạm (Station Rotation), các góc học tập trong lớp tiểu học thường được bố trí dựa trên tiêu chí nào?', 'Mỗi trạm mang một nhiệm vụ đa giác quan (thực hành, phiếu bài, trò chơi, công nghệ) để nhóm luân chuyển hoàn thành', ['Tất cả trạm đều làm giống hệt nhau', 'Chỉ dành cho giờ ra chơi', 'Mỗi học sinh ngồi im cả buổi'], 'Học qua trạm kích thích vận động và tự chủ của trẻ tiểu học.'],
        ['Theo GDPT 2018, năng lực đặc thù nào được hình thành chủ yếu qua môn Tiếng Việt ở tiểu học?', 'Năng lực ngôn ngữ và năng lực văn học', ['Năng lực tính toán và thẩm mỹ thể chất', 'Năng lực tin học thuần túy', 'Năng lực ngoại ngữ 2'], 'Tiếng Việt hình thành 2 năng lực đặc thù cốt lõi: Ngôn ngữ và Văn học.'],
      ];
      const sc = scenarios[n % scenarios.length];
      const { options } = buildUniqueTextOptions(sc[1], sc[2]);
      item = {
        id: `sp-g-${n}`,
        category: 'Sư phạm Tiểu học',
        q: sc[0],
        options,
        ans: 0,
        hint: sc[3],
      };
    } else if (mode === 2) {
      // Tiếng Việt tiểu học: Từ loại & Biện pháp tu từ & Chính tả
      const tvCases = [
        ['Từ nào sau đây là ĐỘNG TỪ chỉ hoạt động?', 'chạy nhảy', ['xinh đẹp', 'bàn học', 'rực rỡ'], 'Động từ chỉ hoạt động hoặc trạng thái.'],
        ['Trong câu "Cành đào rung rinh vẫy chào mùa xuân", biện pháp nghệ thuật nổi bật là gì?', 'Nhân hóa', ['Nói quá', 'Chơi chữ', 'Liệt kê'], 'Gán hành động "vẫy chào" của người cho cành đào.'],
        ['Từ nào sau đây là từ ghép tổng hợp?', 'quần áo', ['lung linh', 'xanh xao', 'ríu rít'], 'Cả hai tiếng "quần" và "áo" đều có nghĩa gộp thành khái niệm chung.'],
        ['Dòng nào toàn viết ĐÚNG chính tả tiếng Việt?', 'giành giật, dìu dắt, rộn ràng', ['dành dật, rìu dắt, dộn dàng', 'giành dật, giìu dắt, rộn dàng', 'rành rật, dìu rắt, rộn ràng'], 'Phân biệt chính xác âm đầu d/gi/r.'],
        ['Câu nào dưới đây thuộc mẫu câu "Ai thế nào?"?', 'Bông hoa đào rất tươi thắm.', ['Bạn Lan đang tưới cây.', 'Bố em là kỹ sư.', 'Chim én bay về phương Nam.'], 'Vị ngữ trả lời "thế nào?" nêu đặc điểm/tính chất.'],
      ];
      const tv = tvCases[n % tvCases.length];
      const { options } = buildUniqueTextOptions(tv[1], tv[2]);
      item = {
        id: `sp-g-${n}`,
        category: 'Sư phạm • Tiếng Việt',
        q: tv[0],
        options,
        ans: 0,
        hint: tv[3],
      };
    } else if (mode === 3) {
      // Toán tỷ số / phần trăm tiểu học
      const pct = ((n % 4) + 1) * 10;
      const base = ((n % 8) + 2) * 50;
      const ans = (base * pct) / 100;
      const { options } = buildUniqueNumericOptions(ans, [10, -10, 20, -15, 25]);
      item = {
        id: `sp-g-${n}`,
        category: 'Sư phạm • Toán Tiểu học',
        q: `Một trường tiểu học có ${base} học sinh, trong đó ${pct}% học sinh tham gia câu lạc bộ mỹ thuật. Số học sinh tham gia là bao nhiêu em?`,
        options,
        ans: 0,
        hint: `${base} × ${pct} : 100 = ${ans}.`,
      };
    } else {
      // Đổi đơn vị đo tiểu học
      const km = (n % 8) + 2;
      const m = ((n * 3) % 7 + 1) * 50;
      const ans = km * 1000 + m;
      const { options } = buildUniqueNumericOptions(ans, [100, -100, 900, -500], (v) => `${v} m`);
      item = {
        id: `sp-g-${n}`,
        category: 'Sư phạm • Toán Tiểu học',
        q: `Đổi số đo độ dài sau sang đơn vị mét: ${km} km ${m} m = ?`,
        options,
        ans: 0,
        hint: `1 km = 1000 m, nên ${km} km ${m} m = ${ans} m.`,
      };
    }

    list.push(item);
    idx++;
  }
  return list.slice(0, target);
}

// =========================================================================
// 8. LÀM ĐẸP & SKINCARE (300 câu)
// =========================================================================
function buildLamDepPool(target = 300) {
  const list = [...(CURATED_TOPIC_BANK.lam_dep || [])];

  const pairings = [
    ['Niacinamide + Hyaluronic Acid', 'Phối hợp rất tốt để cấp ẩm, kiềm dầu và phục hồi hàng rào da', ['Bắt buộc tách cách ngày vì gây bỏng da', 'Triệt tiêu tác dụng hoàn toàn', 'Chỉ dùng cho gót chân'], 'Bộ đôi dịu nhẹ có thể xếp lớp ngay trong cùng một chu trình.'],
    ['Vitamin C buổi sáng + Kem chống nắng phổ rộng', 'Tăng cường khả năng trung hòa gốc tự do và bảo vệ da trước tia UV', ['Làm đen sạm da ngay lập tức', 'Làm mất tác dụng SPF', 'Gây bít tắc tuyệt đối'], 'Vitamin C chống oxy hóa giúp nâng cao hiệu quả của chống nắng.'],
    ['Retinol nồng độ cao + AHA/BHA nồng độ cao bôi đè cùng một tối', 'Dễ gây quá tải, kích ứng đỏ rát và suy yếu hàng rào bảo vệ da với người mới', ['Bắt buộc phải bôi chung mới có tác dụng', 'Giúp da hết mụn chỉ sau 1 đêm không cần dưỡng ẩm', 'Thay thế được kem chống nắng'], 'Nên dùng xen kẽ cách tối (Skin Cycling) để da thích nghi an toàn.'],
    ['Ceramide + Panthenol (Vitamin B5)', 'Bộ đôi vàng phục hồi da nhạy cảm, kích ứng hoặc sau treatment', ['Gây bào mòn da mạnh', 'Chỉ dùng để tẩy tế bào chết', 'Không có tác dụng giữ ẩm'], 'Panthenol làm dịu, Ceramide vá hàng rào lipid bảo vệ da.'],
    ['Benzoyl Peroxide (BPO) dùng chung trực tiếp với Tretinoin thông thường', 'Có thể oxy hóa làm giảm hiệu lực Tretinoin và tăng khô rát kích ứng', ['Tăng gấp 10 lần độ trắng da', 'Bắt buộc trộn chung trước khi bôi', 'Làm da mát lạnh dịu nhẹ'], 'Thường tách buổi: BPO sáng, Tretinoin tối (hoặc dùng dạng bọc vi cầu).'],
    ['Peptide + Hyaluronic Acid', 'Hỗ trợ cấp ẩm căng mịn và cải thiện độ đàn hồi da rất êm dịu', ['Gây lột da hóa học', 'Chỉ dùng được cho da dầu nặng', 'Phản ứng sinh axit mạnh'], 'Peptide và HA rất lành tính, dùng được cả sáng và tối.'],
  ];

  const skinConcerns = [
    ['Mụn đầu đen và bít tắc bã nhờn vùng mũi/chữ T', 'BHA (Salicylic Acid 0.5% - 2%)', ['Dầu dừa nguyên chất bôi dày qua đêm', 'Nước cốt chanh tươi chà trực tiếp', 'Cồn y tế 90 độ'], 'BHA tan trong dầu thấm sâu vào cổ nang lông hòa tan bã nhờn.'],
    ['Thâm đỏ sau mụn (PIE) và da dễ kích ứng', 'Azelaic Acid hoặc Centella (Rau má) + Niacinamide nhẹ', ['Chà xát muối hạt to', 'Tẩy da chết vật lý mỗi ngày', 'Kem trộn chứa corticoid'], 'Azelaic Acid và B5/Centella giúp dịu mạch máu, giảm đỏ và kháng viêm.'],
    ['Da khô bong tróc, căng rát sau khi dùng treatment mạnh', 'Tạm ngưng acid/retinol, ưu tiên làm sạch dịu nhẹ + B5/Ceramide + chống nắng', ['Tăng liều AHA/Retinol lên gấp đôi', 'Rửa mặt bằng nước thật nóng', 'Dùng sữa rửa mặt tạo bọt kiềm pH 9'], 'Cần phục hồi hàng rào lipid (acid mantle) trước khi tiếp tục treatment.'],
    ['Sạm nám, tàn nhang và vết thâm nâu (PIH) dai dẳng', 'Chống nắng đều đặn kết hợp Vitamin C / Tranexamic Acid / Alpha Arbutin', ['Chỉ rửa mặt bằng nước lạnh không bôi gì', 'Ra nắng nhiều hơn để khô vết thâm', 'Bôi kem đánh răng lên má'], 'Ức chế melanin (Tyrosinase) chỉ bền vững khi chống nắng đủ chuẩn.'],
    ['Môi khô nứt nẻ vào mùa đông hanh khô', 'Tẩy da chết môi nhẹ nhàng 1 lần/tuần và khóa ẩm bằng son dưỡng giàu Lanolin/Bơ hạt mỡ', ['Liếm môi liên tục', 'Bóc mạnh lớp da môi đang bong', 'Đánh son lì không dưỡng cả tuần'], 'Nước bọt bốc hơi khiến môi càng mất ẩm và nứt sâu hơn.'],
    ['Tóc bết dầu chân tóc nhưng đuôi tóc lại khô xơ chẻ ngọn', 'Gội kỹ da đầu bằng dầu gội làm sạch dịu nhẹ và chỉ thoa dầu xả/dưỡng từ thân đến ngọn tóc', ['Bôi dầu xả trực tiếp kín cả chân tóc và da đầu', 'Gội bằng nước sôi mỗi ngày', 'Cột tóc ướt thật chặt ngay sau khi tắm'], 'Da đầu cần thông thoáng còn thân/ngọn tóc cần lipid dưỡng ẩm.'],
    ['Chọn màu son / phấn má tôn da cho người có Undertone ấm (Warm)', 'Cam đất, đỏ gạch, hồng đào ấm, san hô', ['Tím hoa cà lạnh xỉn', 'Hồng cánh sen neon quá lạnh', 'Xám tro lạnh'], 'Sắc ấm hòa quyện hài hòa giúp làn da Warm rạng rỡ hơn.'],
    ['Dặm lại kem chống nắng khi đã trang điểm nhẹ ban ngày', 'Dùng phấn nước/cushion chống nắng, xịt chống nắng hoặc thấm bớt dầu rồi dặm nhẹ bằng mút', ['Rửa mặt bằng xà phòng ngay tại bàn làm việc rồi đánh lại từ đầu 6 bước', 'Không bao giờ cần dặm lại dù ra nắng cả ngày', 'Đè lớp kem dày miết mạnh làm trôi hết nền'], 'Thấm nhẹ dầu thừa rồi vỗ dặm mỏng giữ lớp nền tự nhiên.'],
  ];

  const routineFacts = [
    ['Vì sao nên bôi kem chống nắng trước khi ra khỏi nhà khoảng 15-20 phút?', 'Để màng lọc có thời gian ổn định, bám đều thành lớp màng liên tục trên da', ['Để kem bay hơi biến mất hết', 'Vì 15 phút đầu kem gây đen da', 'Để tiết kiệm sữa rửa mặt'], 'Ổn định màng film giúp bảo vệ đồng đều và đỡ trôi khi tiếp xúc mồ hôi.'],
    ['Nên thay vỏ gối ngủ bao lâu một lần để hạn chế vi khuẩn gây mụn ở má?', 'Khoảng 1 lần mỗi tuần (hoặc 3-5 ngày với da đang nhiều mụn)', ['6 tháng một lần', '1 năm một lần', 'Không cần giặt nếu không dính mực'], 'Vỏ gối tích tụ dầu thừa, tế bào chết và vi khuẩn từ tóc/da.'],
    ['Thử mỹ phẩm mới trên một vùng da nhỏ sau tai hoặc quai hàm (Patch test) trước khi bôi toàn mặt nhằm mục đích gì?', 'Kiểm tra phản ứng dị ứng/kích ứng sớm để bảo vệ toàn bộ gương mặt', ['Làm mặt trắng trước một bên', 'Để chai mỹ phẩm nhanh hết hơn', 'Tăng khả năng tạo bọt'], 'Patch test 24-48h giúp giảm nguy cơ kích ứng lan rộng.'],
    ['Khi bảo quản Serum Vitamin C nguyên chất (L-Ascorbic Acid), điều gì giúp làm chậm quá trình oxy hóa chuyển màu nâu?', 'Đựng chai tối màu, đậy kín nắp ngay sau khi dùng và để nơi mát/ngăn mát tủ lạnh', ['Đặt trực tiếp cạnh cửa sổ nắng gắt', 'Mở nắp suốt cả ngày', 'Pha loãng vào bình nước lọc'], 'Ánh sáng, nhiệt độ cao và oxy khiến LAA nhanh bị oxy hóa.'],
    ['Chỉ số SPF 30 so với SPF 50 khác nhau chủ yếu ở tỷ lệ chặn tia UVB nào?', 'SPF 30 chặn khoảng 96.7% tia UVB; SPF 50 chặn khoảng 98% tia UVB', ['SPF 50 chặn 100% mãi mãi 24 giờ', 'SPF 30 chỉ chống nước', 'SPF 50 dùng cho ban đêm'], 'Bôi đủ lượng (2 đốt ngón tay) và bôi lại quan trọng hơn việc chạy đua số SPF quá cao.'],
  ];

  let idx = 0;
  while (list.length < target) {
    const mode = idx % 3;
    if (mode === 0) {
      const p = pairings[idx % pairings.length];
      const { options } = buildUniqueTextOptions(p[1], p[2]);
      list.push({
        id: `ld-g-${idx}`,
        category: 'Làm đẹp • Phối hợp hoạt chất',
        q: `Khi kết hợp "${p[0]}" trong chu trình chăm sóc da, nhận định nào sau đây là chuẩn khoa học nhất?`,
        options,
        ans: 0,
        hint: p[3],
      });
    } else if (mode === 1) {
      const s = skinConcerns[idx % skinConcerns.length];
      const { options } = buildUniqueTextOptions(s[1], s[2]);
      list.push({
        id: `ld-g-${idx}`,
        category: 'Làm đẹp • Giải pháp da & tóc',
        q: `Với tình trạng "${s[0]}", lựa chọn chăm sóc phù hợp nhất là gì?`,
        options,
        ans: 0,
        hint: s[3],
      });
    } else {
      const r = routineFacts[idx % routineFacts.length];
      const { options } = buildUniqueTextOptions(r[1], r[2]);
      list.push({
        id: `ld-g-${idx}`,
        category: 'Làm đẹp • Skincare',
        q: r[0],
        options,
        ans: 0,
        hint: r[3],
      });
    }
    idx++;
  }
  return list.slice(0, target);
}

// =========================================================================
// 9. CẤU TRÚC DỮ LIỆU & GIẢI THUẬT (300 câu)
// =========================================================================
function buildCtdlPool(target = 300) {
  const list = [...(CURATED_TOPIC_BANK.ctdl || [])];
  let idx = 0;

  while (list.length < target) {
    const mode = idx % 6;
    const n = idx;
    let item;

    if (mode === 0) {
      // Binary search max comparisons floor(log2 N) + 1
      const sizes = [16, 32, 64, 128, 256, 512, 1024, 2048, 4096];
      const sz = sizes[n % sizes.length];
      const maxSteps = Math.floor(Math.log2(sz)) + 1;
      const { options } = buildUniqueNumericOptions(maxSteps, [1, -1, 2, -2, 3], (v) => `${v} bước`);
      item = {
        id: `ctdl-g-${n}`,
        category: 'CTDL & Giải Thuật',
        q: `Tìm kiếm nhị phân (Binary Search) trên một mảng đã sắp xếp gồm ${sz} phần tử cần tối đa bao nhiêu lần so sánh ở trường hợp xấu nhất?`,
        options,
        ans: 0,
        hint: `⌊log₂(${sz})⌋ + 1 = ${maxSteps}.`,
      };
    } else if (mode === 1) {
      // Stack LIFO trace
      const a = (n % 7) + 1;
      const b = a + 3;
      const c = b + 4;
      const d = c + 2;
      // push a, push b, pop (b), push c, push d, pop (d) -> top now c
      const askSecondPop = n % 2 === 0;
      const ans = askSecondPop ? d : c;
      const { options } = buildUniqueNumericOptions(ans, [a - ans || 1, b - ans || -2, 5, -3]);
      item = {
        id: `ctdl-g-${n}`,
        category: 'CTDL & Giải Thuật',
        q: `Cho một Stack rỗng. Thực hiện lần lượt: push(${a}), push(${b}), pop(), push(${c}), push(${d}), pop(). ${
          askSecondPop
            ? 'Giá trị được lấy ra ở lệnh pop() THỨ HAI là bao nhiêu?'
            : 'Phần tử đang nằm ở đỉnh Stack sau chuỗi lệnh trên là gì?'
        }`,
        options,
        ans: 0,
        hint: `Stack theo nguyên tắc LIFO (vào sau ra trước): còn lại [${a}, ${c}].`,
      };
    } else if (mode === 2) {
      // Queue FIFO trace
      const a = (n % 5) + 10;
      const b = a + 5;
      const c = b + 5;
      const d = c + 5;
      // enqueue a, enqueue b, dequeue (->a), enqueue c, dequeue (->b), enqueue d -> front is c
      const askFront = n % 2 === 0;
      const ans = askFront ? c : d;
      const { options } = buildUniqueNumericOptions(ans, [a - ans || -5, b - ans || -10, 7, -3]);
      item = {
        id: `ctdl-g-${n}`,
        category: 'CTDL & Giải Thuật',
        q: `Cho một Queue (hàng đợi) rỗng. Thực hiện: enqueue(${a}), enqueue(${b}), dequeue(), enqueue(${c}), dequeue(), enqueue(${d}). Phần tử đứng ở ${
          askFront ? 'đầu hàng (front)' : 'cuối hàng (rear)'
        } lúc này là bao nhiêu?`,
        options,
        ans: 0,
        hint: `FIFO (vào trước ra trước): đã lấy ra ${a} và ${b}, còn [${c}, ${d}].`,
      };
    } else if (mode === 3) {
      // Hash index key % tableSize
      const tableSizes = [7, 11, 13, 17];
      const mod = tableSizes[n % tableSizes.length];
      const key = ((n * 19) % 120) + 25;
      const bucket = key % mod;
      const { options } = buildUniqueNumericOptions(bucket, [1, -1, 2, 3, -2], (v) => `Ô số ${((v % mod) + mod) % mod}`);
      item = {
        id: `ctdl-g-${n}`,
        category: 'CTDL & Giải Thuật',
        q: `Sử dụng bảng băm kích thước M = ${mod} với hàm băm h(k) = k mod ${mod}. Khóa k = ${key} sẽ được ánh xạ vào ô chỉ số nào?`,
        options,
        ans: 0,
        hint: `${key} chia ${mod} dư ${bucket}.`,
      };
    } else if (mode === 4) {
      // Cây nhị phân số nút tối đa ở chiều cao h hoặc số cạnh của cây V đỉnh
      const isTreeEdges = n % 2 === 0;
      if (isTreeEdges) {
        const vertices = (n % 25) + 8;
        const ans = vertices - 1;
        const { options } = buildUniqueNumericOptions(ans, [1, -1, 2, vertices], (v) => `${v} cạnh`);
        item = {
          id: `ctdl-g-${n}`,
          category: 'CTDL & Giải Thuật',
          q: `Một cây (Tree) vô hướng có đúng ${vertices} đỉnh thì chắc chắn có bao nhiêu cạnh?`,
          options,
          ans: 0,
          hint: 'Mọi cây có V đỉnh luôn có đúng V - 1 cạnh.',
        };
      } else {
        const h = (n % 5) + 2;
        const maxNodes = Math.pow(2, h + 1) - 1;
        const { options } = buildUniqueNumericOptions(maxNodes, [1, -1, 2, Math.pow(2, h) - maxNodes || 4]);
        item = {
          id: `ctdl-g-${n}`,
          category: 'CTDL & Giải Thuật',
          q: `Một cây nhị phân có chiều cao h = ${h} (tính gốc là tầng 0) chứa được TỐI ĐA bao nhiêu nút?`,
          options,
          ans: 0,
          hint: `Công thức: 2^(h + 1) - 1 = 2^${h + 1} - 1 = ${maxNodes}.`,
        };
      }
    } else {
      // Big-O complexity of code patterns
      const patterns = [
        ['Hai vòng lặp lồng nhau `for(i=0..n)` bên trong `for(j=0..n)` có độ phức tạp thời gian là gì?', 'O(N²)', ['O(N)', 'O(log N)', 'O(2ᴺ)'], 'N × N = N².'],
        ['Vòng lặp `while (n > 1) { n = Math.floor(n / 2); }` có độ phức tạp thời gian là gì?', 'O(log N)', ['O(N)', 'O(N log N)', 'O(1)'], 'Mỗi bước giảm một nửa giá trị n.'],
        ['Vòng lặp ngoài chạy `N` lần, vòng trong chạy `log N` lần lồng nhau cho độ phức tạp nào?', 'O(N log N)', ['O(N²)', 'O(log N)', 'O(N + log N)'], 'Tích của 2 vòng lặp là N · log N.'],
        ['Thao tác truy cập phần tử `arr[500]` theo chỉ số trực tiếp trong Mảng (Array) tốn độ phức tạp bao nhiêu?', 'O(1)', ['O(N)', 'O(log N)', 'O(N²)'], 'Bộ nhớ liên tiếp tính ngay được địa chỉ trong thời gian hằng số O(1).'],
        ['Tìm phần tử ở vị trí thứ k trong Danh sách liên kết đơn (Singly Linked List) mất độ phức tạp xấu nhất là gì?', 'O(N)', ['O(1)', 'O(log N)', 'O(N²)'], 'Phải duyệt tuần tự từ node head qua tối đa N bước.'],
      ];
      const p = patterns[n % patterns.length];
      const { options } = buildUniqueTextOptions(p[1], p[2]);
      item = {
        id: `ctdl-g-${n}`,
        category: 'CTDL & Giải Thuật',
        q: p[0],
        options,
        ans: 0,
        hint: p[3],
      };
    }

    list.push(item);
    idx++;
  }
  return list.slice(0, target);
}

// =========================================================================
// 10. TIN HỌC VĂN PHÒNG (300 câu)
// =========================================================================
function buildTinHocPool(target = 300) {
  const list = [...(CURATED_TOPIC_BANK.tin_hoc || [])];
  let idx = 0;

  while (list.length < target) {
    const mode = idx % 6;
    const n = idx;
    let item;

    if (mode === 0) {
      // Excel SUM & AVERAGE
      const a = ((n % 6) + 2) * 5;
      const b = a + 10;
      const c = b + 5;
      const d = c + 10;
      const askAvg = n % 2 === 0;
      const ans = askAvg ? (a + b + c + d) / 4 : a + b + c + d;
      const { options } = buildUniqueNumericOptions(ans, [5, -5, 10, -10, 15]);
      item = {
        id: `thvp-g-${n}`,
        category: 'Tin học Văn phòng',
        q: `Trong Excel, cho các ô A1=${a}, A2=${b}, A3=${c}, A4=${d}. Kết quả công thức =${
          askAvg ? 'AVERAGE(A1:A4)' : 'SUM(A1:A4)'
        } là bao nhiêu?`,
        options,
        ans: 0,
        hint: askAvg ? 'AVERAGE tính trung bình cộng của 4 ô.' : 'SUM cộng tổng 4 ô.',
      };
    } else if (mode === 1) {
      // Excel LEFT / RIGHT / LEN
      const words = ['NHATTAN2026', 'HOADAOTET', 'EXCELOFFICE', 'POWERPOINT', 'SUPHAMTIEUHOC'];
      const w = words[n % words.length];
      const lenK = (n % 3) + 3;
      const subMode = Math.floor(n / 5) % 3;
      if (subMode === 0) {
        const ans = w.slice(0, lenK);
        const { options } = buildUniqueTextOptions(ans, [w.slice(-lenK), w.slice(1, lenK + 1), w.slice(0, lenK - 1)]);
        item = {
          id: `thvp-g-${n}`,
          category: 'Tin học Văn phòng',
          q: `Trong Excel, kết quả của hàm =LEFT("${w}", ${lenK}) là chuỗi nào?`,
          options,
          ans: 0,
          hint: `LEFT lấy ${lenK} ký tự đầu tiên tính từ bên trái.`,
        };
      } else if (subMode === 1) {
        const ans = w.slice(-lenK);
        const { options } = buildUniqueTextOptions(ans, [w.slice(0, lenK), w.slice(-lenK - 1, -1), w.slice(-2)]);
        item = {
          id: `thvp-g-${n}`,
          category: 'Tin học Văn phòng',
          q: `Trong Excel, kết quả của hàm =RIGHT("${w}", ${lenK}) là chuỗi nào?`,
          options,
          ans: 0,
          hint: `RIGHT lấy ${lenK} ký tự cuối tính từ bên phải.`,
        };
      } else {
        const ans = w.length;
        const { options } = buildUniqueNumericOptions(ans, [1, -1, 2, -2]);
        item = {
          id: `thvp-g-${n}`,
          category: 'Tin học Văn phòng',
          q: `Trong Excel, công thức =LEN("${w}") trả về kết quả bằng bao nhiêu?`,
          options,
          ans: 0,
          hint: `LEN đếm tổng số ký tự của chuỗi (${ans} ký tự).`,
        };
      }
    } else if (mode === 2) {
      // Excel COUNTIF
      const arr = [4, 6, 8, 9, 5, 7].map((x) => x + (n % 3));
      const thresh = arr[2];
      const count = arr.filter((x) => x >= thresh).length;
      const { options } = buildUniqueNumericOptions(count, [1, -1, 2, -2]);
      item = {
        id: `thvp-g-${n}`,
        category: 'Tin học Văn phòng',
        q: `Trong Excel, dải ô B1:B6 lần lượt chứa các số [${arr.join(', ')}]. Kết quả công thức =COUNTIF(B1:B6, ">=${thresh}") là bao nhiêu?`,
        options,
        ans: 0,
        hint: `Đếm số ô có giá trị lớn hơn hoặc bằng ${thresh}.`,
      };
    } else if (mode === 3) {
      // Excel IF logic
      const score = ((n % 7) + 4);
      const passMark = 7;
      const ans = score >= passMark ? 'Đạt' : 'Ôn thêm';
      const { options } = buildUniqueTextOptions(ans, [
        score >= passMark ? 'Ôn thêm' : 'Đạt',
        '#VALUE!',
        String(score),
      ]);
      item = {
        id: `thvp-g-${n}`,
        category: 'Tin học Văn phòng',
        q: `Trong Excel, với ô C2 = ${score}, công thức =IF(C2>=${passMark}, "Đạt", "Ôn thêm") trả về kết quả gì?`,
        options,
        ans: 0,
        hint: `${score} >= ${passMark} là ${score >= passMark ? 'ĐÚNG' : 'SAI'}.`,
      };
    } else if (mode === 4) {
      // Word & PowerPoint & Windows phím tắt
      const shortcuts = [
        ['Trong Microsoft Word/Excel, tổ hợp phím Ctrl + H mở chức năng gì?', 'Tìm kiếm và Thay thế (Find & Replace)', ['Ẩn cửa sổ', 'Canh giữa đoạn văn', 'Tạo bảng mới'], 'Ctrl+F để tìm; Ctrl+H để tìm và thay thế hàng loạt.'],
        ['Trong Word, tổ hợp phím Ctrl + E thực hiện thao tác nào cho đoạn văn bản?', 'Căn giữa (Center Align)', ['Căn đều hai bên', 'Xuất file PDF', 'Bật in đậm'], 'Ctrl+L (trái), Ctrl+E (giữa), Ctrl+R (phải), Ctrl+J (đều 2 bên).'],
        ['Trong Excel, để chèn thêm một dòng mới (ngắt dòng) ngay BÊN TRONG cùng một ô (Cell), ta nhấn tổ hợp phím nào?', 'Alt + Enter', ['Enter', 'Ctrl + Shift', 'Tab'], 'Alt + Enter xuống dòng ngay trong cùng 1 ô Excel.'],
        ['Trong PowerPoint khi đang trình chiếu toàn màn hình, nhấn phím B (hoặc dấu chấm) sẽ làm gì?', 'Chuyển màn hình sang màu đen tạm thời để khán giả tập trung vào người nói', ['Thoát ngay trình chiếu', 'Xóa slide hiện tại', 'Lưu bài thuyết trình'], 'Phím B làm tối màn hình (Black), phím W làm trắng màn hình (White).'],
        ['Tổ hợp phím nhanh nào trên Windows dùng để chụp một vùng màn hình tùy chọn (Snipping Tool)?', 'Windows + Shift + S', ['Ctrl + Alt + Delete', 'Ctrl + S', 'Alt + F4'], 'Windows + Shift + S giúp cắt nhanh vùng ảnh chụp màn hình.'],
        ['Trong Excel, lỗi #DIV/0! xuất hiện khi công thức gặp lỗi gì?', 'Phép chia cho số 0 hoặc chia cho ô trống', ['Sai tên hàm', 'Không tìm thấy khóa VLOOKUP', 'Thiếu bộ nhớ RAM'], 'Divide by zero (#DIV/0!).'],
      ];
      const sc = shortcuts[n % shortcuts.length];
      const { options } = buildUniqueTextOptions(sc[1], sc[2]);
      item = {
        id: `thvp-g-${n}`,
        category: 'Tin học Văn phòng',
        q: sc[0],
        options,
        ans: 0,
        hint: sc[3],
      };
    } else {
      // Excel ROUND & MOD
      const val = 12 + (n % 9) + 0.456 + (n % 3) * 0.2;
      const num = roundClean(val, 3);
      const ans = roundClean(num, 1);
      const { options } = buildUniqueNumericOptions(ans, [0.1, -0.1, 0.2, 1], (v) => String(roundClean(v, 1)));
      item = {
        id: `thvp-g-${n}`,
        category: 'Tin học Văn phòng',
        q: `Trong Excel, giá trị của hàm =ROUND(${num}, 1) là bao nhiêu?`,
        options,
        ans: 0,
        hint: 'ROUND(..., 1) làm tròn đến 1 chữ số sau dấu phẩy.',
      };
    }

    list.push(item);
    idx++;
  }
  return list.slice(0, target);
}

/**
 * Xây dựng đầy đủ 3.000 câu hỏi (300 câu x 10 lĩnh vực) đã xáo trộn đáp án tất định.
 */
export function buildFullQuestionBank(legacyQuestions = []) {
  const legacyMath = legacyQuestions.filter((q) => q.category?.includes('Toán') && !q.id.startsWith('th-'));
  const legacyPhys = legacyQuestions.filter((q) => q.category?.includes('Vật Lý'));
  const legacyChem = legacyQuestions.filter((q) => q.category?.includes('Hóa Học'));
  const legacyPrimary = legacyQuestions.filter(
    (q) => q.id.startsWith('th-') || q.category?.includes('Tiểu học') || q.category?.includes('Sư phạm')
  );
  const legacyOther = legacyQuestions.filter(
    (q) =>
      !legacyMath.includes(q) &&
      !legacyPhys.includes(q) &&
      !legacyChem.includes(q) &&
      !legacyPrimary.includes(q)
  );

  const byTopic = {
    toan: buildToanPool([...legacyMath, ...legacyOther], 300),
    giai_tich: buildGiaiTichPool(300),
    vat_ly: buildVatLyPool(legacyPhys, 300),
    hoa_hoc: buildHoaHocPool(legacyChem, 300),
    tieng_anh: buildTiengAnhPool(300),
    code: buildCodePool(300),
    su_pham: buildSuPhamPool(legacyPrimary, 300),
    lam_dep: buildLamDepPool(300),
    ctdl: buildCtdlPool(300),
    tin_hoc: buildTinHocPool(300),
  };

  // Gán nhãn shuffled tất định cho toàn bộ 3.000 câu
  const shuffledByTopic = {};
  const allQuestions = [];

  for (const topic of QUIZ_TOPICS) {
    const rawList = byTopic[topic.id] || [];
    const prepared = rawList.map((q, qIdx) =>
      shuffleQuestionOptions({
        ...q,
        id: q.id || `${topic.id}-cur-${qIdx}`,
        topicId: topic.id,
      })
    );
    shuffledByTopic[topic.id] = prepared;
    allQuestions.push(...prepared);
  }

  // Tạo 100 đề chuẩn 30 câu hoàn toàn khác nhau (mỗi đề 3 câu x 10 môn = 30 câu, không trùng lặp câu nào giữa 100 đề)
  const exams = [];
  for (let examIdx = 0; examIdx < 100; examIdx++) {
    const deck = [];
    const offset = examIdx * 3;
    for (const topic of QUIZ_TOPICS) {
      const pool = shuffledByTopic[topic.id];
      deck.push(pool[offset], pool[offset + 1], pool[offset + 2]);
    }
    // Xáo thứ tự 30 câu trong đề theo số thứ tự đề để môn học đan xen tự nhiên
    const orderedDeck = [...deck];
    let seed = hashString(`exam-order-${examIdx + 1}`);
    for (let i = orderedDeck.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [orderedDeck[i], orderedDeck[j]] = [orderedDeck[j], orderedDeck[i]];
    }
    exams.push(orderedDeck);
  }

  return {
    allQuestions,
    byTopic: shuffledByTopic,
    exams,
  };
}
