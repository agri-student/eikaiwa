// ===== 英会話練習アプリ フロントエンド =====
// 音声入力: Web Speech API SpeechRecognition (en-US)
// 音声出力: Web Speech API SpeechSynthesis (英語の reply のみ読み上げ)
// 会話履歴: メモリ上に保持し、毎回まとめて /api/chat へ送る（Claude はステートレス）

const chatEl = document.getElementById('chat');
const statusEl = document.getElementById('status');
const composer = document.getElementById('composer');
const textInput = document.getElementById('textInput');
const sendBtn = document.getElementById('sendBtn');
const micBtn = document.getElementById('micBtn');

// 会話履歴（Claude API に渡す形式）: [{ role: 'user'|'assistant', content: '...' }]
const messages = [];

let isSending = false;

// ---------- 表示ヘルパー ----------

function setStatus(text, isError = false) {
  statusEl.textContent = text || '';
  statusEl.classList.toggle('error', !!isError);
}

function scrollToBottom() {
  chatEl.scrollTop = chatEl.scrollHeight;
}

function addUserBubble(text) {
  const row = document.createElement('div');
  row.className = 'row user';
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = text;
  row.appendChild(bubble);
  chatEl.appendChild(row);
  scrollToBottom();
}

// AI の reply バブルと（あれば）feedback 枠を表示する
function addAiBubble(reply, feedback) {
  const row = document.createElement('div');
  row.className = 'row ai';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = reply;
  row.appendChild(bubble);
  chatEl.appendChild(row);

  if (feedback) {
    const fb = document.createElement('div');
    fb.className = 'feedback';
    const label = document.createElement('span');
    label.className = 'label';
    label.textContent = '💡ヒント';
    fb.appendChild(label);
    fb.appendChild(document.createTextNode(feedback));
    chatEl.appendChild(fb);
  }
  scrollToBottom();
}

// 「考え中…」のプレースホルダを追加し、削除用の要素を返す
function addTyping() {
  const row = document.createElement('div');
  row.className = 'row ai';
  const bubble = document.createElement('div');
  bubble.className = 'bubble typing';
  bubble.textContent = '考え中…';
  row.appendChild(bubble);
  chatEl.appendChild(row);
  scrollToBottom();
  return row;
}

// ---------- 音声読み上げ (SpeechSynthesis) ----------

let englishVoice = null;

function pickEnglishVoice() {
  const voices = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  if (!voices.length) return;
  // en-US を優先、なければ任意の英語ボイス
  englishVoice =
    voices.find((v) => v.lang === 'en-US') ||
    voices.find((v) => v.lang && v.lang.startsWith('en')) ||
    null;
}

if (window.speechSynthesis) {
  pickEnglishVoice();
  // ボイス一覧は非同期に読み込まれることがある
  speechSynthesis.onvoiceschanged = pickEnglishVoice;
}

function speak(text) {
  if (!window.speechSynthesis || !text) return;
  try {
    speechSynthesis.cancel(); // 前の読み上げを止める
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    if (englishVoice) u.voice = englishVoice;
    u.rate = 0.95;
    speechSynthesis.speak(u);
  } catch (e) {
    console.warn('SpeechSynthesis error:', e);
  }
}

// ---------- サーバー通信 ----------

async function sendMessage(userText) {
  const text = (userText || '').trim();
  if (!text || isSending) return;

  isSending = true;
  sendBtn.disabled = true;
  textInput.value = '';

  addUserBubble(text);
  messages.push({ role: 'user', content: text });

  const typingRow = addTyping();
  setStatus('送信中…');

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages }),
    });

    const data = await res.json();
    typingRow.remove();

    if (!res.ok) {
      throw new Error(data.error || `サーバーエラー (${res.status})`);
    }

    // サーバーは { text } を返す。text は {reply, feedback} の JSON 文字列。
    const { reply, feedback } = parseModelText(data.text);

    addAiBubble(reply, feedback);
    // 会話履歴には AI の生テキスト（JSON）を入れて文脈を保つ
    messages.push({ role: 'assistant', content: data.text });

    speak(reply);
    setStatus('');
  } catch (err) {
    typingRow.remove();
    console.error(err);
    setStatus('エラー: ' + err.message, true);
    // 失敗した user メッセージは履歴から戻す（再送できるように）
    messages.pop();
  } finally {
    isSending = false;
    sendBtn.disabled = false;
    textInput.focus();
  }
}

// モデル出力（JSON 文字列）を {reply, feedback} に変換。
// 万一コードフェンスや余分なテキストが付いても可能な限り救済する。
function parseModelText(text) {
  if (!text) return { reply: '(返答がありませんでした)', feedback: '' };

  let cleaned = text.trim();
  // ```json ... ``` を剥がす
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');

  try {
    const obj = JSON.parse(cleaned);
    return {
      reply: obj.reply || '',
      feedback: obj.feedback || '',
    };
  } catch (_) {
    // JSON として読めない場合: 最初の { ... } を抜き出して再挑戦
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        const obj = JSON.parse(m[0]);
        return { reply: obj.reply || '', feedback: obj.feedback || '' };
      } catch (_) {
        /* fall through */
      }
    }
    // それでもダメなら生テキストを reply として表示
    return { reply: cleaned, feedback: '' };
  }
}

// ---------- テキスト入力（フォールバック） ----------

composer.addEventListener('submit', (e) => {
  e.preventDefault();
  sendMessage(textInput.value);
});

// ---------- 音声入力 (SpeechRecognition) ----------

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isRecording = false;

if (!SR) {
  micBtn.disabled = true;
  micBtn.title = 'このブラウザは音声認識に未対応です（Chrome/Edge 推奨）';
  setStatus('音声認識に未対応のブラウザです。テキスト入力をご利用ください。');
} else {
  recognition = new SR();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    isRecording = true;
    micBtn.classList.add('recording');
    setStatus('🎙️ 聞き取り中… 英語で話してください');
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    sendMessage(transcript);
  };

  recognition.onerror = (event) => {
    if (event.error === 'no-speech') {
      setStatus('音声が聞き取れませんでした。もう一度お試しください。', true);
    } else if (event.error === 'not-allowed') {
      setStatus('マイクの使用が許可されていません。ブラウザの許可設定を確認してください。', true);
    } else {
      setStatus('音声認識エラー: ' + event.error, true);
    }
  };

  recognition.onend = () => {
    isRecording = false;
    micBtn.classList.remove('recording');
  };

  micBtn.addEventListener('click', () => {
    if (isRecording) {
      recognition.stop();
      return;
    }
    // 読み上げ中なら止めてから録音（ハウリング防止）
    if (window.speechSynthesis) speechSynthesis.cancel();
    try {
      recognition.start();
    } catch (e) {
      console.warn(e);
    }
  });
}

textInput.focus();
