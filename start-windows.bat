@echo off
chcp 65001 >nul
rem ============================================
rem  英会話練習アプリ かんたん起動 (Windows)
rem  このファイルをダブルクリックするだけでOK
rem ============================================

rem このバッチファイルがある場所へ移動する
cd /d "%~dp0"

rem --- .env が無ければ .env.example から自動で作る ---
if not exist ".env" (
  if exist ".env.example" (
    copy ".env.example" ".env" >nul
    echo .env を新しく作りました。あとで .env を開いて APIキー を貼ってください。
  )
)

rem --- 初回だけ必要な部品を自動インストール ---
if not exist "node_modules" (
  echo 初回セットアップ中です。少しお待ちください...
  call npm install
)

rem --- サーバーを別ウィンドウで起動 ---
echo 英会話アプリを起動しています...
start "英会話アプリ サーバー (閉じると停止します)" cmd /k node server.js

rem --- サーバーが立ち上がるのを少し待ってからブラウザを開く ---
timeout /t 3 >nul
start "" http://localhost:3000

rem この起動用ウィンドウは自動で閉じます
exit /b
