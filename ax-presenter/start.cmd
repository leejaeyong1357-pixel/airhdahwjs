@echo off
chcp 65001 >nul
cd /d "%~dp0"
title AX 발표 캐릭터
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 가 없습니다. https://nodejs.org 에서 LTS 버전을 설치한 뒤 다시 실행하세요.
  pause
  exit /b 1
)
set NEED=0
if not exist node_modules\electron set NEED=1
if not exist node_modules\@mediapipe\tasks-vision set NEED=1
if "%NEED%"=="1" (
  echo 필요한 파일을 내려받습니다. 몇 분 걸릴 수 있습니다...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo 내려받기에 실패했습니다. 인터넷 연결을 확인하세요.
    pause
    exit /b 1
  )
)
echo 화면 오른쪽 아래에 캐릭터가 나타납니다. 끝내려면 캐릭터를 우클릭해 [끝내기]를 누르세요.
call npm start
