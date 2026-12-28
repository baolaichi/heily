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

    const hasImage = messages.some(
      (m) =>
        Array.isArray(m?.content) &&
        m.content.some((part) => part?.type === 'image_url' || part?.type === 'file')
    );
    const model = hasImage
      ? 'deepseek-flash'
      : body.model === 'deepseek-flash'
        ? 'deepseek-flash'
        : 'deepseek-chat';

    const upstream = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.72,
        max_tokens: hasImage ? 1400 : 900,
      }),
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: data?.error?.message || `DeepSeek lỗi HTTP ${upstream.status}`,
      });
    }

    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'AI không trả về nội dung.' });
    }

    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Lỗi kết nối máy chủ AI.' });
  }
}
