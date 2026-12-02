@echo off
chcp 65001 >nul
cd /d "%~dp0"
title AX 발표 캐릭터 - 음성 만들기
rem 대본(script.json)을 고친 뒤 실행하면 voice 폴더의 음성 파일을 다시 만듭니다.
rem 목소리를 바꾸려면:  음성_만들기.cmd --sid 0   (0~4 여성 느낌, 5~9 남성 느낌, 기본 6)
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 가 없습니다. https://nodejs.org 에서 LTS 버전을 설치한 뒤 다시 실행하세요.
  pause
  exit /b 1
)
if not exist node_modules\sherpa-onnx-node (
  echo [1/3] 음성 합성 프로그램을 내려받습니다...
  call npm install --no-save --no-audit --no-fund sherpa-onnx-node@2.0.3
  if errorlevel 1 goto fail
)
if not exist tools\model\sherpa-onnx-supertonic-3-tts-int8-2026-05-11\tts.json (
  echo [2/3] 음성 모델을 내려받습니다. 약 130MB, 몇 분 걸릴 수 있습니다...
  if not exist tools\model mkdir tools\model
  curl -L --fail -o tools\model\model.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2
  if errorlevel 1 goto fail
  tar -xf tools\model\model.tar.bz2 -C tools\model
  if errorlevel 1 goto fail
  del tools\model\model.tar.bz2
)
echo [3/3] 대본을 음성으로 만드는 중...
node tools\make-voice.cjs %*
if errorlevel 1 goto fail
echo.
echo 끝났습니다. start.cmd 로 다시 실행하면 새 음성으로 발표합니다.
pause
exit /b 0
:fail
echo.
echo 실패했습니다. 인터넷 연결을 확인하거나, 위에 나온 글을 그대로 알려 주세요.
pause
exit /b 1
