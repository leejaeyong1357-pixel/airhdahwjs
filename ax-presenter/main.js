// AX 발표 캐릭터 — PPT 슬라이드쇼 위에 떠서 대본을 음성으로 발표하는 위젯 (Electron 본체)
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, globalShortcut, nativeImage } = require("electron");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const TEST = !!process.env.AXP_TEST; // 자동 시험용
if (!app.requestSingleInstanceLock()) app.quit();

const W = 560, H = 640;
let win = null, tray = null;

function createWindow() {
  // 슬라이드쇼는 화면 전체를 쓰므로 작업 영역이 아니라 화면 전체 기준으로 오른쪽 아래에 둔다
  const b = screen.getPrimaryDisplay().bounds;
  win = new BrowserWindow({
    width: W, height: H, x: b.x + b.width - W - 8, y: b.y + b.height - H,
    transparent: true, frame: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, hasShadow: false,
    skipTaskbar: true, alwaysOnTop: true, show: false,
    focusable: TEST, // 눌러도 PPT의 키보드 포커스를 뺏지 않는다 (슬라이드쇼가 계속 맨 앞 프로그램으로 남음)
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  keepOnTop();
  win.loadFile(path.join(__dirname, "renderer", "index.html"), TEST ? { query: { demo: "1", ...(process.env.AXP_CPU ? { cpu: "1" } : {}) } } : undefined);
  win.once("ready-to-show", () => { win.showInactive(); if (!TEST) win.setIgnoreMouseEvents(true, { forward: true }); });
  // 권한: 이 창의 카메라(영상)만 허용한다. 마이크·위치·알림 등은 모두 거절.
  win.webContents.session.setPermissionRequestHandler((wc, perm, cb, details) => {
    cb(wc === win.webContents && perm === "media" && (details.mediaTypes || []).every(t => t === "video"));
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", e => e.preventDefault());
}
// 전체 화면 슬라이드쇼보다 위에 있도록 가장 높은 단계로 올리고, 슬라이드쇼가 다시 앞으로 나오면 되찾는다
function keepOnTop() {
  if (!win || win.isDestroyed()) return;
  win.setAlwaysOnTop(true, "screen-saver", 1);
  if (process.platform !== "win32") win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  if (win.isVisible()) win.moveTop();
}

// ── PowerPoint 조종 (윈도우 전용): 켜져 있는 슬라이드쇼를 n번째 장으로 보낸다. 안 되면 조용히 넘어간다(사람이 직접 넘기면 됨).
let ps = null;
function pptGoto(n) {
  if (process.platform !== "win32" || !Number.isInteger(n) || n < 1 || n > 999) return;
  try {
    if (!ps || ps.killed || ps.exitCode !== null) {
      ps = spawn("powershell.exe", ["-NoProfile", "-NoLogo", "-NonInteractive", "-Command", "-"], { windowsHide: true, stdio: ["pipe", "ignore", "ignore"] });
      ps.on("error", () => { ps = null; });
    }
    ps.stdin.write(`try { $p = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application'); if ($p.SlideShowWindows.Count -gt 0) { $v = $p.SlideShowWindows.Item(1).View; if (${n} -le $p.SlideShowWindows.Item(1).Presentation.Slides.Count) { $v.GotoSlide(${n}) } } } catch {}\n`);
  } catch { ps = null; }
}

const send = cmd => { if (win && !win.isDestroyed()) win.webContents.send("cmd", cmd); };
function trayIcon() {
  const n = 32, buf = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, inR = x >= 3 && x < 29 && y >= 3 && y < 29, dot = x >= 21 && x < 27 && y >= 5 && y < 11, tri = x >= 11 && x <= 11 + (10 - Math.abs(y - 16)) && Math.abs(y - 16) <= 7;
    if (!inR) continue;
    const c = dot ? [0x24, 0x1c, 0xed] : tri ? [255, 255, 255] : [0x82, 0x42, 0x00]; // BGRA
    buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255;
  }
  return nativeImage.createFromBitmap(buf, { width: n, height: n });
}

app.whenReady().then(() => {
  ipcMain.handle("script:get", () => JSON.parse(fs.readFileSync(path.join(__dirname, "script.json"), "utf8")));
  // 미리 만들어 둔 음성 파일 목록 (voice/voice.json). 실제로 있는 파일만 알려 준다.
  ipcMain.handle("narration:get", () => {
    try {
      const dir = path.join(__dirname, "voice"), m = JSON.parse(fs.readFileSync(path.join(dir, "voice.json"), "utf8"));
      m.lines = (m.lines || []).filter(l => /^[\w.-]+$/.test(l.file || "") && fs.existsSync(path.join(dir, l.file)));
      return m;
    } catch { return null; }
  });
  // 동작 따라하기에 쓰는 모델 파일 (models/ 폴더, 정해진 이름만)
  ipcMain.handle("model:get", (_e, name) => {
    if (!["face_landmarker.task", "pose_landmarker_lite.task"].includes(name)) throw new Error("없는 모델");
    return fs.readFileSync(path.join(__dirname, "models", name));
  });
  ipcMain.handle("app:info", () => ({ platform: process.platform }));
  ipcMain.on("ppt:goto", (_e, n) => pptGoto(n));
  ipcMain.on("mouse:over", (_e, over) => { if (!TEST && win && !win.isDestroyed()) win.setIgnoreMouseEvents(!over, { forward: true }); });
  ipcMain.on("win:moveBy", (_e, dx, dy) => { if (!win || win.isDestroyed()) return; const [x, y] = win.getPosition(); win.setPosition(Math.round(x + dx), Math.round(y + dy)); });
  ipcMain.on("app:quit", () => app.quit());

  createWindow();
  setInterval(keepOnTop, 1200);
  try {
    tray = new Tray(trayIcon()); tray.setToolTip("AX 발표 캐릭터");
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: "발표 시작 / 멈춤  (Ctrl+Alt+S)", click: () => send("toggle") },
      { label: "내 동작 따라하기 켬 / 끔  (Ctrl+Alt+M)", click: () => send("mirror") },
      { label: "보이기 / 숨기기", click: () => (win.isVisible() ? win.hide() : win.showInactive()) },
      { type: "separator" }, { label: "끝내기", click: () => app.quit() },
    ]));
  } catch { /* 트레이가 없는 환경 */ }
  try { globalShortcut.register("Control+Alt+S", () => send("toggle")); globalShortcut.register("Control+Alt+M", () => send("mirror")); } catch { /* 단축키를 못 잡아도 메뉴로 시작할 수 있다 */ }
});
app.on("second-instance", () => { if (win) win.showInactive(); });
app.on("will-quit", () => { globalShortcut.unregisterAll(); try { ps?.stdin.end(); ps?.kill(); } catch { /* 무시 */ } });
app.on("window-all-closed", () => app.quit());
