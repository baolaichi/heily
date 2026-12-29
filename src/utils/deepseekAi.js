import { syncPullGameState, syncPushGameState } from './cloudSync';
import { getMarketCondition, getWeatherByClock, FARM_WEATHER } from '../data/farmData';

const AI_KEY_STORAGE = 'bimatdoita_deepseek_api_key';
const AI_PROFILE_STORAGE = 'bimatdoita_ai_profile_v1';
export const AI_CHAT_GAME_ID = 'couple_ai_chat_v1';
export const AI_CONFIG_GAME_ID = 'couple_ai_config_v1';
export const AI_PROFILE_GAME_ID = 'couple_ai_profile_v1';

const TAB_LABELS = {
  home: 'Trang Chủ',
  locket: 'Locket Ảnh',
  wishes: 'Pháo Hoa',
  bucketlist: 'Ước Mơ Đôi',
  plant: 'Cây Đào',
  farm: 'Nông Trại',
  heartbeat: 'Chạm Tay',
  timeline: 'Kỷ Niệm',
  capsule: 'Hộp Thư',
};

export function createDefaultAiProfile() {
  return {
    location: '',
    boyBio: '',
    girlBio: 'Giáo viên tiểu học',
    styleNotes: '',
    scheduleNotes: '',
    learnedNotes: [],
    habits: {
      tabVisits: {},
      activeSlots: { morning: 0, afternoon: 0, evening: 0, night: 0 },
      topics: {},
      lastActiveAt: 0,
    },
  };
}

export function getStoredDeepSeekKey() {
  try {
    const localKey = localStorage.getItem(AI_KEY_STORAGE) || '';
    if (localKey.trim()) return localKey.trim();
  } catch {}
  const envKey = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_DEEPSEEK_API_KEY : '';
  return String(envKey || '').trim();
}

export async function saveStoredDeepSeekKey(rawKey, syncCloud = true) {
  const clean = String(rawKey || '').trim();
  try {
    if (clean) {
      localStorage.setItem(AI_KEY_STORAGE, clean);
    } else {
      localStorage.removeItem(AI_KEY_STORAGE);
    }
  } catch {}
  if (syncCloud) {
    await syncPushGameState(AI_CONFIG_GAME_ID, { apiKey: clean });
  }
  return clean;
}

export async function pullSyncedDeepSeekKey() {
  const local = getStoredDeepSeekKey();
  if (local) return local;
  const remote = await syncPullGameState(AI_CONFIG_GAME_ID);
  const k = String(remote?.apiKey || '').trim();
  if (k) {
    try {
      localStorage.setItem(AI_KEY_STORAGE, k);
    } catch {}
  }
  return k;
}

export function getAiProfile() {
  const def = createDefaultAiProfile();
  try {
    const raw = localStorage.getItem(AI_PROFILE_STORAGE);
    if (!raw) return def;
    const p = JSON.parse(raw);
    return {
      ...def,
      ...p,
      learnedNotes: Array.isArray(p.learnedNotes) ? p.learnedNotes : [],
      habits: {
        ...def.habits,
        ...(p.habits || {}),
        tabVisits: { ...(p.habits?.tabVisits || {}) },
        activeSlots: { ...def.habits.activeSlots, ...(p.habits?.activeSlots || {}) },
        topics: { ...(p.habits?.topics || {}) },
      },
    };
  } catch {
    return def;
  }
}

export async function saveAiProfile(nextProfile, syncCloud = true) {
  const def = createDefaultAiProfile();
  const merged = {
    ...def,
    ...nextProfile,
    learnedNotes: Array.isArray(nextProfile?.learnedNotes) ? nextProfile.learnedNotes.slice(-20) : [],
    habits: {
      ...def.habits,
      ...(nextProfile?.habits || {}),
    },
  };
  try {
    localStorage.setItem(AI_PROFILE_STORAGE, JSON.stringify(merged));
  } catch {}
  if (syncCloud) {
    await syncPushGameState(AI_PROFILE_GAME_ID, merged);
  }
  return merged;
}

export async function pullAiProfile() {
  const local = getAiProfile();
  const remote = await syncPullGameState(AI_PROFILE_GAME_ID);
  if (!remote || typeof remote !== 'object') return local;
  const merged = {
    ...local,
    ...remote,
    learnedNotes: Array.from(new Set([...(local.learnedNotes || []), ...(remote.learnedNotes || [])])).slice(-20),
    habits: {
      ...local.habits,
      ...(remote.habits || {}),
      tabVisits: { ...(local.habits?.tabVisits || {}), ...(remote.habits?.tabVisits || {}) },
      topics: { ...(local.habits?.topics || {}), ...(remote.habits?.topics || {}) },
    },
  };
  try {
    localStorage.setItem(AI_PROFILE_STORAGE, JSON.stringify(merged));
  } catch {}
  return merged;
}

let lastHabitCloudPush = 0;

export function recordWebHabit({ type, tabId, text }) {
  try {
    const cur = getAiProfile();
    const habits = { ...cur.habits };
    const h = new Date().getHours();
    const slot = h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'afternoon' : h >= 18 && h < 23 ? 'evening' : 'night';
    habits.activeSlots = { ...habits.activeSlots, [slot]: (habits.activeSlots?.[slot] || 0) + 1 };
    habits.lastActiveAt = Date.now();

    if (type === 'tab' && tabId) {
      habits.tabVisits = { ...habits.tabVisits, [tabId]: (habits.tabVisits?.[tabId] || 0) + 1 };
    }

    if (type === 'prompt' && text) {
      const lower = text.toLowerCase();
      const topics = { ...(habits.topics || {}) };
      if (/mua|quà|shopping|giá|chọn đồ/.test(lower)) topics.shopping = (topics.shopping || 0) + 1;
      if (/đi chơi|địa điểm|quán|cafe|ăn gì|du lịch|hẹn hò/.test(lower)) topics.hangout = (topics.hangout || 0) + 1;
      if (/phối đồ|mặc gì|quần|áo|váy|giày|outfit/.test(lower)) topics.outfit = (topics.outfit || 0) + 1;
      if (/đề|toán|tiếng việt|học sinh|tiểu học|giáo án/.test(lower)) topics.teaching = (topics.teaching || 0) + 1;
      if (/nông trại|farm|trồng|thu hoạch|bán/.test(lower)) topics.farm = (topics.farm || 0) + 1;
      if (/kỷ niệm|lịch|ngày|tình yêu|dỗ/.test(lower)) topics.love = (topics.love || 0) + 1;
      habits.topics = topics;
    }

    const updated = { ...cur, habits };
    localStorage.setItem(AI_PROFILE_STORAGE, JSON.stringify(updated));

    const now = Date.now();
    if (now - lastHabitCloudPush > 45000) {
      lastHabitCloudPush = now;
      void syncPushGameState(AI_PROFILE_GAME_ID, updated);
    }
  } catch {}
}

function getFarmContextSummary(userRole = 'boy') {
  try {
    const raw = localStorage.getItem('couple_farm_world_v2');
    if (!raw) return '';
    const w = JSON.parse(raw);
    const f = w?.farms?.[userRole];
    if (!f) return '';
    const now = Date.now();
    const weather = FARM_WEATHER[getWeatherByClock(now)]?.label || '☀️ Nắng Ấm';
    const market = getMarketCondition(now);
    const wed = w?.wedding;
    const invCount = Object.values(f.inventory || {}).reduce((a, b) => a + Number(b || 0), 0);
    return [
      `Nông trại (${userRole === 'boy' ? 'Anh' : 'Em'}): Lv.${f.level || 0}, ${f.gold || 0}💰, ${f.diamonds ?? 0}💎, Nhà Lv.${f.buildings?.house || 1}, Kho ${invCount} món.`,
      `Thời tiết: ${weather}. Thị trường: ${market.label} (${market.desc}).`,
      wed?.married ? `Đã Thành Thân (Nhẫn Lv.${wed.ringLevel || 1}).` : `Quỹ Cưới: ${wed?.fundDiamonds || 0}/${wed?.goalDiamonds || 25}💎.`,
    ].join(' ');
  } catch {
    return '';
  }
}

function getBucketListSummary() {
  try {
    const raw = localStorage.getItem('couple_bucket_list');
    if (!raw) return '';
    const list = JSON.parse(raw);
    if (!Array.isArray(list) || list.length === 0) return '';
    const pending = list.filter((i) => !i.done).slice(0, 4).map((i) => i.title);
    return pending.length > 0 ? `Ước mơ đôi chưa làm: ${pending.join(', ')}.` : '';
  } catch {
    return '';
  }
}

export function buildCoupleAiSystemPrompt({ coupleData, userRole = 'boy', profile }) {
  const prof = profile || getAiProfile();
  const boyName = coupleData?.boy?.nickname || coupleData?.boy?.name || 'Anh';
  const girlName = coupleData?.girl?.nickname || coupleData?.girl?.name || 'Em';
  const speakerName = userRole === 'boy' ? boyName : girlName;
  const partnerName = userRole === 'boy' ? girlName : boyName;

  const now = new Date();
  const todayFormatted = now.toLocaleDateString('vi-VN', {
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const timeFormatted = now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

  let loveDaysText = '';
  if (coupleData?.startDate) {
    const startStr = new Date(coupleData.startDate).toLocaleDateString('vi-VN');
    const diff = Math.max(0, Math.floor((Date.now() - new Date(coupleData.startDate).getTime()) / 86400000));
    loveDaysText = `Ngày bắt đầu yêu: ${startStr} (đã bên nhau ${diff} ngày).`;
  }

  const eventsList = (coupleData?.events || [])
    .slice(0, 5)
    .map((e) => `${e.title} (${e.date?.slice(0, 10)})`)
    .join(', ');

  const topTabs = Object.entries(prof.habits?.tabVisits || {})
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, 4)
    .map(([k, v]) => `${TAB_LABELS[k] || k} (${v} lần)`)
    .join(', ');

  const topSlotEntry = Object.entries(prof.habits?.activeSlots || {}).sort((a, b) => Number(b[1]) - Number(a[1]))[0];
  const slotVi = { morning: 'Buổi sáng', afternoon: 'Buổi chiều', evening: 'Buổi tối', night: 'Đêm khuya' };
  const topTopics = Object.entries(prof.habits?.topics || {})
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, 3)
    .map(([k]) => k)
    .join(', ');

  const farmSummary = getFarmContextSummary(userRole);
  const bucketSummary = getBucketListSummary();

  return [
    `Bạn là "Trợ Lý Cá Nhân Đôi Ta" — trợ lý AI riêng tư, tinh tế, thực tế và hiểu chuyện dành riêng cho cặp đôi ${boyName} (tên thật: ${coupleData?.boy?.name || boyName}) và ${girlName} (tên thật: ${coupleData?.girl?.name || girlName}).`,
    `Hiện tại là ${timeFormatted}, ${todayFormatted}. Người đang chat với bạn là ${speakerName} (${userRole === 'boy' ? 'bạn trai' : 'bạn gái'} của ${partnerName}).`,
    loveDaysText,
    eventsList ? `Lịch & Ngày kỷ niệm của hai bạn: ${eventsList}.` : '',
    coupleData?.nextEvent?.title ? `Sự kiện sắp tới: ${coupleData.nextEvent.title} (${coupleData.nextEvent.date?.slice(0, 10)}).` : '',
    prof.location ? `Khu vực / Thành phố đang sống: ${prof.location}. (Khi gợi ý địa điểm vui chơi, ăn uống, mua sắm hãy ưu tiên đúng khu vực này!)` : 'Nếu chưa biết khu vực sinh sống và cần gợi ý quán/điểm đi chơi, hãy gợi ý chung theo khung giờ và hỏi nhẹ xem hai bạn đang ở thành phố/quận nào để lần sau tư vấn chuẩn.',
    prof.boyBio ? `Thông tin về ${boyName}: ${prof.boyBio}.` : '',
    prof.girlBio ? `Thông tin về ${girlName}: ${prof.girlBio}.` : '',
    prof.styleNotes ? `Gu thời trang / Phối đồ của hai bạn: ${prof.styleNotes}.` : '',
    prof.scheduleNotes ? `Lịch rảnh & Thói quen sinh hoạt: ${prof.scheduleNotes}.` : '',
    prof.learnedNotes?.length ? `Điều AI đã ghi nhớ riêng: ${prof.learnedNotes.join(' | ')}.` : '',
    topTabs ? `Thói quen dùng web của hai bạn: hay mở ${topTabs}; thường online vào ${slotVi[topSlotEntry?.[0]] || 'buổi tối'}${topTopics ? `; chủ đề hay hỏi: ${topTopics}` : ''}.` : '',
    bucketSummary,
    farmSummary ? `Trạng thái Nông Trại: ${farmSummary}` : '',
    `Nhiệm vụ của bạn: Tư vấn mua sắm, chọn quà, lên lịch đi chơi & địa điểm phù hợp khu vực của hai bạn; nhận xét ảnh & gợi ý phối đồ khi người dùng gửi ảnh; nhắc ngày kỷ niệm/lịch; hỗ trợ soạn đề tiểu học và mẹo Nông Trại. Trả lời tự nhiên, súc tích, thực tế bằng tiếng Việt.`,
  ]
    .filter(Boolean)
    .join('\n');
}

export async function askDeepSeekAssistant({ history, coupleData, userRole, profile, onChunk }) {
  const sysPrompt = buildCoupleAiSystemPrompt({ coupleData, userRole, profile });
  const rawRecent = (Array.isArray(history) ? history : [])
    .filter((m) => (m?.text || m?.mediaUrl) && (m.role === 'user' || m.role === 'assistant'))
    .slice(-6);

  let hasAnyImage = false;
  const recent = rawRecent.map((m, idx) => {
    const isLatestMsg = idx === rawRecent.length - 1;
    const prefix = m.role === 'user' && m.senderName ? `[${m.senderName}]: ` : '';
    const txt = `${prefix}${m.text || (m.mediaUrl ? 'Hãy xem hình ảnh này và tư vấn giúp mình.' : '')}`;

    if (m.role === 'user' && m.mediaUrl && isLatestMsg) {
      hasAnyImage = true;
      return {
        role: 'user',
        content: [
          { type: 'text', text: txt },
          { type: 'image_url', image_url: { url: m.mediaUrl } },
        ],
      };
    }
    return {
      role: m.role,
      content: m.mediaUrl ? `${txt} (có đính kèm 1 ảnh)` : txt,
    };
  });

  const payloadMessages = [{ role: 'system', content: sysPrompt }, ...recent];
  const targetModel = hasAnyImage ? 'deepseek-flash' : 'deepseek-chat';
  return callDeepSeekPayload({
    targetModel,
    payloadMessages,
    hasAnyImage,
    temperature: 0.72,
    maxTokens: hasAnyImage ? 1800 : 1200,
    onChunk,
  });
}

async function readSseStream(res, onChunk) {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';
  let reasoningText = '';
  let sseError = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload);
        if (parsed?.error?.message) {
          sseError = parsed.error.message;
          continue;
        }
        const delta = parsed?.choices?.[0]?.delta;
        if (delta?.content) {
          fullText += delta.content;
          if (typeof onChunk === 'function') onChunk(fullText);
        } else if (delta?.reasoning_content) {
          reasoningText += delta.reasoning_content;
        }
      } catch {
        // Bỏ qua chunk chưa hoàn chỉnh
      }
    }
  }
  if (!fullText.trim() && sseError) {
    throw new Error(sseError);
  }
  return (fullText.trim() || reasoningText.trim());
}

async function callDeepSeekPayload({
  targetModel,
  payloadMessages,
  hasAnyImage = false,
  temperature = 0.72,
  maxTokens = 1000,
  onChunk,
}) {
  // Đọc ngay key cục bộ để gọi thẳng DeepSeek (không mất thời gian chờ proxy/Firebase)
  let apiKey = getStoredDeepSeekKey();
  if (!apiKey) {
    apiKey = await pullSyncedDeepSeekKey();
  }

  // Nếu chưa có key trình duyệt -> thử Serverless Proxy (/api/ai) với stream
  if (!apiKey) {
    try {
      const proxyRes = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: targetModel,
          messages: payloadMessages,
          temperature,
          max_tokens: maxTokens,
          stream: true,
        }),
      });
      if (proxyRes.ok) {
        const ctype = proxyRes.headers.get('content-type') || '';
        if (ctype.includes('text/event-stream')) {
          const streamed = await readSseStream(proxyRes, onChunk);
          if (streamed) return streamed;
        } else {
          const data = await proxyRes.json();
          if (data?.reply) return data.reply;
        }
      } else if (proxyRes.status !== 404 && proxyRes.status !== 501 && proxyRes.status !== 405) {
        const errData = await proxyRes.json().catch(() => ({}));
        if (errData?.error) throw new Error(errData.error);
      }
    } catch (proxyErr) {
      if (proxyErr?.message && !String(proxyErr.message).includes('JSON') && !String(proxyErr.message).includes('Failed to fetch')) {
        throw proxyErr;
      }
    }

    const err = new Error('NO_API_KEY');
    err.code = 'NO_API_KEY';
    throw err;
  }

  // Gọi trực tiếp DeepSeek với stream: true (hiển thị ngay sau ~1s)
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 55000);

  let res;
  try {
    res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: targetModel,
        messages: payloadMessages,
        temperature,
        max_tokens: maxTokens,
        stream: true,
      }),
    });
  } catch (fetchErr) {
    clearTimeout(timeoutId);
    if (fetchErr?.name === 'AbortError') {
      throw new Error('Kết nối AI quá lâu (hết 55s), bạn thử lại với ảnh gọn hơn nhé!');
    }
    throw fetchErr;
  }

  if (!res.ok) {
    clearTimeout(timeoutId);
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) throw new Error('API Key không hợp lệ hoặc đã hết hạn.');
    if (res.status === 402) throw new Error('Tài khoản DeepSeek đã hết số dư (Insufficient Balance).');
    if (res.status === 429) throw new Error('Đang gửi quá nhanh, đợi vài giây rồi thử lại nhé!');
    if (hasAnyImage && res.status === 400) {
      throw new Error('Tài khoản/model DeepSeek hiện tại chưa bật nhận diện ảnh (deepseek-flash).');
    }
    throw new Error(data?.error?.message || `Lỗi DeepSeek (${res.status})`);
  }

  try {
    const ctype = res.headers.get('content-type') || '';
    if (ctype.includes('text/event-stream')) {
      const streamed = await readSseStream(res, onChunk);
      if (!streamed) throw new Error('AI không trả về câu trả lời.');
      return streamed;
    }
    const data = await res.json().catch(() => ({}));
    const msg = data?.choices?.[0]?.message;
    const reply = (msg?.content || msg?.reasoning_content || '').trim();
    if (!reply) throw new Error('AI không trả về câu trả lời.');
    return reply;
  } finally {
    clearTimeout(timeoutId);
  }
}

export function isExamGenerationIntent(text = '', hasImage = false, hasExamInHistory = false) {
  const lower = String(text || '').toLowerCase();
  if (hasImage && /\b(đề|bài|câu)\b/i.test(lower)) return true;
  if (hasExamInHistory && /(tạo lại|làm lại|viết lại|sửa đề|sửa lại|đổi số|thay số|chưa đúng|sai rồi|chưa chuẩn)/i.test(lower)) {
    return true;
  }
  if (!lower) return false;
  return /(tạo đề|tạo lại đề|ra đề|soạn đề|viết đề|làm đề|đề kiểm tra|đề thi|thay số|giống đề|xuất file|xuất pdf|xuất word|tạo 1 đề|tạo một đề)/i.test(
    lower
  );
}

export async function generateExamFromAi({ promptText, imageDataUrl, history = [], onChunk }) {
  // Nếu lần nhắn này không kèm ảnh mới (VD: "tạo lại đề", "sửa câu 2"), tự tìm ảnh đề gần nhất trong lịch sử
  let activeImage = imageDataUrl || '';
  if (!activeImage && Array.isArray(history)) {
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i]?.mediaUrl) {
        activeImage = history[i].mediaUrl;
        break;
      }
    }
  }
  const hasImage = Boolean(activeImage);

  const sysPrompt = [
    'Bạn là giáo viên Toán & Tiểu học/THCS giỏi, cực kỳ cẩn thận và chính xác tại Việt Nam.',
    hasImage
      ? [
          'QUY TRÌNH BẮT BUỘC KHI ĐỌC ẢNH ĐỀ:',
          '1. Đọc kỹ TỪNG CÂU trong ảnh từ trên xuống dưới (Phần I Trắc nghiệm, Phần II Tự luận, tên trường/lớp/môn/thời gian).',
          '2. Giữ ĐÚNG 100% số lượng câu, thứ tự câu, dạng toán và mức độ của từng câu trong ảnh (KHÔNG tự ý bịa sang dạng bài khác hoặc bỏ câu).',
          '3. Nếu người dùng yêu cầu "thay số / tạo đề giống" thì giữ nguyên cấu trúc & dạng bài từng câu nhưng thay bằng bộ số liệu mới hợp lý, phép tính ra kết quả chẵn/đẹp; nếu người dùng chỉ bảo "viết lại đề này" thì chép chuẩn xác từng câu từ ảnh.',
        ].join('\n')
      : 'Tạo 1 đề kiểm tra hoàn chỉnh đúng theo yêu cầu của người dùng, bám sát chương trình Việt Nam, số liệu tính toán chính xác 100%.',
    'QUY TẮC ĐỊNH DẠNG (CỰC KỲ QUAN TRỌNG):',
    '- TUYỆT ĐỐI KHÔNG dùng LaTeX ($...$, \\frac, \\times, \\div, \\text). Dùng ký tự Unicode thuần: phân số viết 3/4, phép tính dùng × ÷ + - =, mũ dùng ² ³, căn dùng √, góc dùng °, đơn vị cm², dm³, m².',
    '- Trả lời DUY NHẤT 1 khối <EXAM_JSON>{...}</EXAM_JSON> chứa JSON hợp lệ (không thêm chữ thừa ngoài thẻ, không viết comment trong JSON).',
    '- Tự tính nhẩm kiểm tra lại từng đáp án A, B, C, D và đáp án Tự luận để khớp chính xác 100% với số liệu mới.',
    '- Hỗ trợ bố cục chuẩn đề Tiểu học: nếu 1 bài có nhiều phép tính ngang (Đặt tính rồi tính, Tính, > < = ?, Điền số vào ô trống □), dùng "gridItems": ["2 + 4", ...], "gridCols": 5 (hoặc 2, 3) và ký tự "□" cho ô trống.',
    '- Nếu đề có bài đếm hình viết phép tính (VD: nhóm ngôi sao "và" nhóm ngôi sao -> viết phép tính vào 5 ô trống), thêm "visual": {"type":"counting_groups","leftCount":4,"rightCount":1,"symbol":"☆","connector":"và","answerBoxes":5} với số lượng mới.',
    '- Nếu đề có bài đếm hình tam giác/hình vuông, thêm "visual": {"type":"triangle_count","variant":"apex_split_2"|"apex_split_1"|"center_split"|"grid_squares","caption":"Có .... hình tam giác."}. (Lưu ý: apex_split_2 = 6 hình tam giác, apex_split_1 = 3 hình tam giác, center_split = 4 hình tam giác, grid_squares = 5 hình vuông).',
    'Schema: {"schoolLine":"TRƯỜNG ...","examHeader":"ĐỀ KIỂM TRA ...","subject":"Môn: ...","grade":"Lớp ...","duration":"Thời gian: ... phút","note":"","sections":[{"heading":"I. TRẮC NGHIỆM","instructions":"...","questions":[{"number":"Câu 1","prompt":"...","points":"0,5đ","gridItems":[],"gridCols":0,"visual":null,"options":["A. ...","B. ...","C. ...","D. ..."],"workspaceLines":0,"answer":"B. ...","explanation":"Ngắn gọn, chính xác"}]}]}',
  ].join('\n');

  const userText =
    String(promptText || '').trim() ||
    (hasImage
      ? 'Đọc kỹ đề trong ảnh, giữ nguyên đúng cấu trúc & dạng bài từng câu nhưng thay toàn bộ số liệu mới hợp lý để tạo đề chuẩn kèm đáp án.'
      : 'Tạo 1 đề kiểm tra Toán Tiểu học chuẩn kèm đáp án.');

  // Giữ tối đa 2 tin gần nhất trước tin hiện tại để AI hiểu yêu cầu sửa/tạo lại
  const priorTurns = (Array.isArray(history) ? history : [])
    .slice(0, -1)
    .filter((m) => (m?.text || m?.examData) && (m.role === 'user' || m.role === 'assistant'))
    .slice(-2)
    .map((m) => ({
      role: m.role,
      content: String(m.text || '').slice(0, 1200),
    }));

  const userMessage = hasImage
    ? {
        role: 'user',
        content: [
          { type: 'text', text: userText },
          { type: 'image_url', image_url: { url: activeImage } },
        ],
      }
    : { role: 'user', content: userText };

  return callDeepSeekPayload({
    targetModel: hasImage ? 'deepseek-flash' : 'deepseek-chat',
    payloadMessages: [{ role: 'system', content: sysPrompt }, ...priorTurns, userMessage],
    hasAnyImage: hasImage,
    temperature: 0.25,
    maxTokens: 2600,
    onChunk,
  });
}
