// Vercel Serverless Proxy cho DeepSeek AI (đọc key an toàn từ Environment Variables DEEPSEEK_API_KEY)
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return res.status(501).json({ error: 'NO_SERVER_KEY' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const messages = Array.isArray(body.messages) ? body.messages.slice(-16) : [];
    if (messages.length === 0) {
      return res.status(400).json({ error: 'Thiếu nội dung hội thoại.' });
    }

    const hasImages = messages.some(
      (m) => Array.isArray(m?.content) && m.content.some((part) => part?.type === 'image_url')
    );
    const model = hasImages || body.model === 'deepseek-flash' ? 'deepseek-flash' : 'deepseek-chat';

    const temperature =
      typeof body.temperature === 'number' ? Math.min(1.2, Math.max(0, body.temperature)) : 0.72;
    const maxTokens =
      typeof body.max_tokens === 'number' ? Math.min(4000, Math.max(256, Math.round(body.max_tokens))) : 1200;
    const wantStream = Boolean(body.stream);

    const upstream = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: wantStream,
      }),
    });

    if (!upstream.ok) {
      const data = await upstream.json().catch(() => ({}));
      return res.status(upstream.status).json({
        error: data?.error?.message || `DeepSeek lỗi HTTP ${upstream.status}`,
      });
    }

    if (wantStream && upstream.body) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      const reader = upstream.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          res.write(Buffer.from(value));
        }
      } finally {
        reader.releaseLock();
      }
      return res.end();
    }

    const data = await upstream.json().catch(() => ({}));
    const msg = data?.choices?.[0]?.message;
    const reply = (msg?.content || msg?.reasoning_content || '').trim();
    if (!reply) {
      return res.status(502).json({ error: 'AI không trả về nội dung.' });
    }

    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Lỗi kết nối máy chủ AI.' });
  }
}
