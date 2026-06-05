@echo off
chcp 65001 >nul
rem ============================================
rem  英会話練習アプリ かんたん起動 (Windows)
rem  このファイルをダブルクリックするだけでOK
rem ============================================

rem このバッチファイルがある場所へ移動する
cd /d "%~dp0"

rem --- API キーの設定ファイルがあるか確認 ---
if not exist ".env" (
  echo.
  echo [!] .env ファイルが見つかりません。
  echo     先に .env.example をコピーして .env を作り、
  echo     ANTHROPIC_API_KEY に自分のカギを設定してください。
  echo.
  pause
  exit /b
)

rem --- 初回だけ必要な部品を自動インストール ---
if not exist "node_modules" (
  echo 初回セットアップ中です。少しお待ちください...
  call npm install
)

rem --- サーバーを別ウィンドウで起動 ---
echo 英会話アプリを起動しています...
start "英会話アプリ サーバー (閉じると停止します)" node server.js

rem --- サーバーが立ち上がるのを少し待ってからブラウザを開く ---
timeout /t 2 >nul
start "" http://localhost:3000

rem この起動用ウィンドウは閉じてOK
exit /b
