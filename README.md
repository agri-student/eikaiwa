# 英会話練習アプリ

個人学習用の英会話 Web アプリ。ブラウザで AI（Claude）と英語で音声会話し、発話のたびに
やさしい文法訂正・言い換え提案を日本語で受け取れます。自分の PC のローカル環境でのみ動かします。

## 構成

- **フロントエンド**: 静的 HTML / CSS / JS（`public/`）
- **バックエンド**: Node + Express の薄い proxy（`server.js`）。Claude API キーをサーバー側だけに保持
- **音声入力**: Web Speech API `SpeechRecognition`（`en-US`）
- **音声出力**: Web Speech API `SpeechSynthesis`（英語の返答のみ読み上げ）
- **会話履歴**: ブラウザのメモリ上で保持（リロードで消えます）

## セットアップ

1. Node.js を用意（未導入なら https://nodejs.org ）
2. 依存をインストール
   ```bash
   npm install
   ```
3. `.env` を作成して API キーを設定（`console.anthropic.com` で発行）
   ```bash
   cp .env.example .env
   # .env を編集して ANTHROPIC_API_KEY=sk-ant-... を設定
   ```
4. 起動
   ```bash
   npm start
   ```
5. **Chrome / Edge** で http://localhost:3000 を開く → マイク許可を「許可」
6. マイクボタンを押して英語で話しかける（音声が使えない時は下部のテキスト入力でも会話可能）

## かんたん起動（Windows・ターミナル不要）

毎回ターミナルで `npm start` を打つのが面倒な場合は、`start-windows.bat` を
**ダブルクリック**するだけで起動できます。

- サーバーが別ウィンドウで立ち上がり、ブラウザが自動で開きます
- 初回だけ `npm install` も自動で実行されます（`.env` のキー設定は事前に必要）
- **止めるとき**: 「英会話アプリ サーバー」というウィンドウを閉じる（または Ctrl + C）

> よく使うなら、`start-windows.bat` を右クリック →「ショートカットの作成」で
> デスクトップにアイコンを置いておくと便利です。

## 既知の制約

- ブラウザは Chrome または Edge を使用（`SpeechRecognition` は Chromium 系 / Safari のみ安定）
- 必ず `server.js` 経由（`http://localhost:PORT`）で開く。`file://` では音声認識が動きません
- 音声認識はクラウド処理のためネット接続が必須（読み上げはオフライン可）
- API 利用は従量課金です

## 設定（任意）

`.env` で以下を変更できます。

| 変数 | 既定値 | 説明 |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | （必須） | Claude API キー |
| `PORT` | `3000` | サーバーのポート |
| `MODEL` | `claude-haiku-4-5-20251001` | 使用モデル。訂正の質を上げたいときは `claude-sonnet-4-6` |

## 注意

- API キーは絶対にフロントへ渡しません。`.env` は `.gitignore` で除外済みです。
- このアプリはインターネット公開を想定していません。
