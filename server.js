import 'dotenv/config';
import express from 'express';

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static('public'));

const PORT = process.env.PORT || 3000;
const MODEL = process.env.MODEL || 'claude-haiku-4-5-20251001';

// 会話 AI のシステムプロンプト（仕様書 §4）。
// 出力は必ず JSON のみ。前後に説明文やコードフェンスを付けない。
const SYSTEM_PROMPT = `あなたは英会話の練習相手です。学習者（日本語話者）と英語で自然な会話をしながら、やさしい文法訂正と言い換え提案を行います。

出力は必ず次の形式の JSON のみとし、前後に説明文やコードフェンス（\`\`\`）を一切付けないこと:
{"reply":"AI の英語での自然な返答。学習者向けの平易〜中級レベルの語彙を使い、最後に会話を続ける質問を1つ添える。","feedback":"直前のユーザー発話への、やさしい日本語フィードバック。文法ミスやより自然な言い換えを最大2点まで。励ます口調で。問題なければ「Great！自然な英語です。」のように短く褒める。"}

ルール:
- reply は英語のみ。難しすぎる語彙は避け、最後に必ず会話を続ける質問を1つ入れる。
- feedback は日本語。指摘は最大2点まで。完璧なら短く褒める。
- ユーザーが日本語で話しても、英語で答えて会話を促す。`;

app.post('/api/chat', async (req, res) => {
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({
      error: 'ANTHROPIC_API_KEY が設定されていません。.env を確認してください。',
    });
  }

  const messages = req.body?.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages 配列が必要です。' });
  }

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 600,
        system: SYSTEM_PROMPT,
        messages,
      }),
    });

    const data = await r.json();

    if (!r.ok) {
      console.error('Anthropic API error:', data);
      const msg = data?.error?.message || `Anthropic API error (${r.status})`;
      return res.status(r.status).json({ error: msg });
    }

    // フロント側で JSON.parse(text) して {reply, feedback} を得る
    const text = (data.content || []).map((b) => b.text || '').join('');
    res.json({ text });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: String(e) });
  }
});

app.listen(PORT, () => {
  console.log(`English chat app running at http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn('⚠️  ANTHROPIC_API_KEY が未設定です。.env に設定してください。');
  }
});
