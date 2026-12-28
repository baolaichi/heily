import { syncPullGameState, syncPushGameState } from './cloudSync';
import { getMarketCondition, getWeatherByClock, FARM_WEATHER } from '../data/farmData';

const AI_KEY_STORAGE = 'bimatdoita_deepseek_api_key';
export const AI_CHAT_GAME_ID = 'couple_ai_chat_v1';
export const AI_CONFIG_GAME_ID = 'couple_ai_config_v1';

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
      `Nông trại của ${userRole === 'boy' ? 'Anh' : 'Em'}: Level ${f.level || 0}, Vàng ${f.gold || 0}💰, Kim cương ${f.diamonds ?? 0}💎, Nhà Lv.${f.buildings?.house || 1}.`,
      `Kho đang có ${invCount} món. Thời tiết: ${weather}. Thị trường hiện tại: ${market.label} (${market.desc}).`,
      wed?.married ? `Hai bạn đã Thành Thân (Nhẫn Lv.${wed.ringLevel || 1}).` : `Quỹ Cưới: ${wed?.fundDiamonds || 0}/${wed?.goalDiamonds || 25}💎.`,
    ].join(' ');
  } catch {
    return '';
  }
}

export function buildCoupleAiSystemPrompt({ coupleData, userRole = 'boy' }) {
  const boyName = coupleData?.boy?.nickname || coupleData?.boy?.name || 'Bug';
  const girlName = coupleData?.girl?.nickname || coupleData?.girl?.name || 'Heily';
  const speakerName = userRole === 'boy' ? boyName : girlName;
  const partnerName = userRole === 'boy' ? girlName : boyName;

  let loveDaysText = '';
  if (coupleData?.startDate) {
    const diff = Math.max(0, Math.floor((Date.now() - new Date(coupleData.startDate).getTime()) / 86400000));
    loveDaysText = `Hai bạn đã yêu nhau được ${diff} ngày.`;
  }

  const upcomingEvents = (coupleData?.events || [])
    .slice(0, 3)
    .map((e) => `${e.title} (${e.date?.slice(0, 10)})`)
    .join(', ');

  const farmSummary = getFarmContextSummary(userRole);

  return [
    `Bạn là "Trợ Lý Đôi Ta" — chatbot AI riêng thông minh, ấm áp, hóm hỉnh và tinh tế dành riêng cho cặp đôi ${boyName} và ${girlName} (hiện ${speakerName} đang nhắn với bạn, người yêu là ${partnerName}).`,
    loveDaysText,
    upcomingEvents ? `Sự kiện của hai bạn: ${upcomingEvents}.` : '',
    farmSummary ? `Ngữ cảnh Nông Trại trong app: ${farmSummary}` : '',
    `Bạn có thể giúp: (1) Tư vấn hẹn hò, gỡ rối tâm sự, viết lời chúc/thơ/lời dỗ người yêu thật tự nhiên không sến giả; (2) Hỗ trợ ${girlName} (giáo viên tiểu học) soạn ý tưởng bài giảng, câu đố vui, đề Toán/Tiếng Việt lớp 1-5, đọc đề/ảnh bài tập; (3) Tư vấn chiến thuật chơi Nông Trại Đôi Ta & Cây Đào tránh lỗ khi rớt giá/bão.`,
    `Nếu người dùng gửi ảnh: hãy xem kỹ chữ, đề bài, bảng, đồ vật, biểu cảm rồi trả lời cụ thể — đọc hết chữ trong ảnh nếu có.`,
    `Cách trình bày bắt buộc (dễ đọc trên điện thoại):`,
    `- Xuống dòng giữa các ý; không viết một khối dài một dòng.`,
    `- Liệt kê thì dùng gạch đầu dòng, mỗi ý một dòng.`,
    `- Tối đa 1–2 câu mỗi đoạn. Có thể dùng **in đậm** cho từ khóa.`,
    `Trả lời tiếng Việt ngắn gọn, ấm áp, rõ ràng.`,
  ]
    .filter(Boolean)
    .join('\n');
}

function historyHasImage(history) {
  return (Array.isArray(history) ? history : []).some(
    (m) => typeof m?.mediaUrl === 'string' && m.mediaUrl.startsWith('data:image')
  );
}

function toApiContent(m, includeImage) {
  const prefix = m.role === 'user' && m.senderName ? `[${m.senderName}]: ` : '';
  const text =
    `${prefix}${m.text || ''}`.trim() ||
    (m.mediaUrl ? `${prefix}Hãy xem và phân tích bức ảnh này giúp mình.`.trim() : '');

  if (m.role !== 'user') return m.text || '';

  if (includeImage && m.mediaUrl?.startsWith('data:image')) {
    return [
      { type: 'text', text: text || 'Hãy xem và phân tích bức ảnh này giúp mình.' },
      {
        type: 'image_url',
        image_url: { url: m.mediaUrl, detail: 'high' },
      },
    ];
  }

  if (m.mediaUrl) {
    return `${text}\n[Tin nhắn có đính kèm ảnh]`.trim();
  }
  return text;
}

export function historyToApiMessages(history) {
  const recent = (Array.isArray(history) ? history : [])
    .filter((m) => (m?.text || m?.mediaUrl) && (m.role === 'user' || m.role === 'assistant'))
    .slice(-12);

  let lastUserWithImage = -1;
  for (let i = recent.length - 1; i >= 0; i--) {
    if (recent[i].role === 'user' && recent[i].mediaUrl?.startsWith('data:image')) {
      lastUserWithImage = i;
      break;
    }
  }

  return recent.map((m, idx) => ({
    role: m.role,
    content: toApiContent(m, idx === lastUserWithImage),
  }));
}

export async function askDeepSeekAssistant({ history, coupleData, userRole }) {
  const sysPrompt = buildCoupleAiSystemPrompt({ coupleData, userRole });
  const recent = historyToApiMessages(history);
  const payloadMessages = [{ role: 'system', content: sysPrompt }, ...recent];
  const useVision = historyHasImage(history) || recent.some((m) => Array.isArray(m.content));
  const model = useVision ? 'deepseek-flash' : 'deepseek-chat';

  // 1. Ưu tiên gọi Serverless Proxy (/api/ai) nếu đang chạy trên Vercel có cấu hình DEEPSEEK_API_KEY
  try {
    const proxyRes = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: payloadMessages, model }),
    });
    if (proxyRes.ok) {
      const data = await proxyRes.json();
      if (data?.reply) return data.reply;
    } else if (proxyRes.status !== 404 && proxyRes.status !== 501 && proxyRes.status !== 405) {
      const errData = await proxyRes.json().catch(() => ({}));
      if (errData?.error) throw new Error(errData.error);
    }
  } catch (proxyErr) {
    if (proxyErr?.message && !String(proxyErr.message).includes('JSON')) {
      // Thử tiếp fallback gọi trực tiếp nếu đã lưu key trong máy
    }
  }

  // 2. Fallback: dùng key đã lưu cục bộ / đồng bộ trong trình duyệt
  const apiKey = await pullSyncedDeepSeekKey();
  if (!apiKey) {
    const err = new Error('NO_API_KEY');
    err.code = 'NO_API_KEY';
    throw err;
  }

  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: payloadMessages,
      temperature: 0.72,
      max_tokens: useVision ? 1400 : 900,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) throw new Error('API Key không hợp lệ hoặc đã hết hạn. Vui lòng kiểm tra lại key.');
    if (res.status === 402) throw new Error('Tài khoản DeepSeek đã hết số dư (Insufficient Balance).');
    if (res.status === 429) throw new Error('Đang gửi quá nhanh, đợi vài giây rồi thử lại nhé!');
    throw new Error(data?.error?.message || `Lỗi DeepSeek (${res.status})`);
  }

  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('AI không trả về câu trả lời.');
  return reply;
}
