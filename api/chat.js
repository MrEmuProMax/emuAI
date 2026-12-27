export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: '只接受 POST' });
  }

  const gatewayUrl = (process.env.OPENCLAW_GATEWAY_URL || '').replace(/\/$/, '');
  const gatewayToken = process.env.OPENCLAW_GATEWAY_TOKEN || '';

  if (!gatewayUrl || !gatewayToken) {
    return res.status(500).json({
      error: 'Vercel 還沒設定 OPENCLAW_GATEWAY_URL 或 OPENCLAW_GATEWAY_TOKEN'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const message = String(body.message || '').trim();
    const sessionId = String(body.sessionId || 'test-default');

    if (!message) {
      return res.status(400).json({ error: '訊息不能是空的' });
    }

    const upstream = await fetch(`${gatewayUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${gatewayToken}`
      },
      body: JSON.stringify({
        model: 'openclaw',
        user: sessionId,
        messages: [{ role: 'user', content: message }]
      })
    });

    const raw = await upstream.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return res.status(502).json({
        error: `Tunnel 或 OpenClaw 回傳非 JSON（HTTP ${upstream.status}）：${raw.slice(0, 120)}`
      });
    }

    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: data.error?.message || data.error || `OpenClaw HTTP ${upstream.status}`
      });
    }

    const reply = data.choices?.[0]?.message?.content || '';
    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: '轉發失敗：' + err.message });
  }
}