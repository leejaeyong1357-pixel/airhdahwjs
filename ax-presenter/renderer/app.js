// 발표 캐릭터 위젯 — 화면 흐름: 대기(작게) → [발표 시작] → 앞으로 나와 대본을 읽고 몸짓 → 인사 → 다시 대기
import { Avatar } from "./avatar.js";
import { Speaker } from "./speech.js";
import { Camera, cameraError } from "./camera.js";

// 본체(Electron)가 없을 때(브라우저로 열어 시험할 때)는 빈 기능으로 대신한다
const api = window.presenter || {
  getScript: async () => (await fetch("../script.json")).json(), getNarration: async () => { try { return await (await fetch("../voice/voice.json")).json(); } catch { return null; } },
  getModel: async name => new Uint8Array(await (await fetch("../models/" + name)).arrayBuffer()),
  pptGoto: () => {}, setMouseOver: () => {}, moveBy: () => {}, quit: () => {}, onCommand: () => {}, info: async () => ({ platform: "browser" }),
};
const $ = s => document.querySelector(s);
const stage = $("#stage"), caption = $("#caption"), menu = $("#menu");
const avatar = new Avatar(stage), speaker = new Speaker(avatar);
const state = { mode: "dock", auto: true, script: null, voice: null, run: 0 };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function showCaption(text) { if (!text) { caption.classList.remove("on"); return; } $("#capText").textContent = text; caption.classList.add("on"); }
function setMode(m) { // dock(작게 대기) | present(발표) | mirror(내 동작 따라하기)
  state.mode = m;
  stage.classList.toggle("dock", m === "dock"); stage.classList.toggle("present", m !== "dock");
  document.body.classList.toggle("presenting", m !== "dock"); document.body.classList.toggle("mirroring", m === "mirror");
  const ms = $("#mirrorState"); ms.textContent = m === "mirror" ? "켬" : "끔"; ms.classList.toggle("off", m !== "mirror");
  $("#mStart").innerHTML = m === "present" ? '<span class="ic">■</span> 발표 멈춤' : '<span class="ic">▶</span> 발표 시작';
}

async function start() {
  if (state.mode === "present") return;
  if (state.mode === "mirror") mirrorOff(false);
  const run = ++state.run, sc = state.script;
  menu.classList.add("hidden"); document.body.classList.remove("dock-hover");
  setMode("present");
  avatar.setPose("rest"); avatar.p.squash.vel += 3; // 앞으로 튀어나오며 출렁
  await sleep(650);
  speaker.rate = sc.rate || 1;
  for (const line of sc.lines) {
    if (run !== state.run) return;
    if (line.slide && state.auto) api.pptGoto(line.slide);
    const g = line.gesture || "talk";
    avatar.setPose(g);
    if (line.hold && g !== "bow") setTimeout(() => { if (run === state.run && state.mode === "present") avatar.setPose("talk"); }, line.hold * 1000);
    showCaption(line.text);
    if (g === "bow") await sleep(250);
    await speaker.speak(line.say || line.text);
    if (run !== state.run) return;
    await sleep(g === "bow" ? 900 : state.clips ? 380 : 260);
  }
  if (run !== state.run) return;
  await finish();
}
async function finish() {
  showCaption(""); speaker.stop(); avatar.setPose("rest");
  await sleep(250);
  setMode("dock");
}
function stop() { if (state.mode === "mirror") return mirrorOff(); state.run++; finish(); }

// ── 내 동작 따라하기: 카메라로 얼굴·팔을 읽어 캐릭터가 거울처럼 따라 한다 ──
const camera = new Camera({
  getModel: n => api.getModel(n),
  onFrame: v => {
    if (state.mode !== "mirror") return;
    avatar.setPuppet(v);
    // 얼굴을 한동안 못 찾으면 알려 준다
    const now = performance.now();
    if (v.face) { state.seen = now; if (state.lostMsg) { state.lostMsg = false; showCaption(""); } }
    else if (now - (state.seen || now) > 2000 && !state.lostMsg) { state.lostMsg = true; showCaption("얼굴이 안 보여요. 카메라 앞으로 와 주세요."); }
  },
});
async function mirrorOn() {
  if (state.mode === "mirror") return;
  if (state.mode === "present") { state.run++; speaker.stop(); }
  const run = ++state.run;
  menu.classList.add("hidden"); document.body.classList.remove("dock-hover");
  setMode("mirror"); avatar.setPose("rest"); avatar.p.squash.vel += 3;
  showCaption("카메라를 켜는 중… 화면을 바라봐 주세요.");
  try {
    await camera.start();
    if (run !== state.run || state.mode !== "mirror") { camera.stop(); return; }
    state.seen = performance.now(); state.lostMsg = false;
    showCaption("지금 자세를 정면으로 잡았어요. 움직여 보세요!");
    setTimeout(() => { if (run === state.run && !state.lostMsg) showCaption(""); }, 2600);
  } catch (e) {
    console.error(e);
    if (run !== state.run) return;
    showCaption(cameraError(e));
    setTimeout(() => { if (run === state.run) mirrorOff(); }, 6000);
  }
}
function mirrorOff(toDock = true) {
  state.run++; camera.stop(); avatar.setPuppet(null); showCaption("");
  if (toDock) setMode("dock");
}

// ── 메뉴 · 마우스 ──
function toggleMenu(force) { const show = force ?? menu.classList.contains("hidden"); menu.classList.toggle("hidden", !show); }
$("#mStart").addEventListener("click", () => (state.mode === "present" ? (toggleMenu(false), stop()) : start()));
$("#mMirror").addEventListener("click", () => (state.mode === "mirror" ? (toggleMenu(false), mirrorOff()) : mirrorOn()));
$("#mAuto").addEventListener("click", () => { state.auto = !state.auto; const b = $("#autoState"); b.textContent = state.auto ? "켬" : "끔"; b.classList.toggle("off", !state.auto); });
$("#mQuit").addEventListener("click", () => api.quit());
stage.addEventListener("contextmenu", e => { e.preventDefault(); toggleMenu(); });

// 끌어서 옮기기 (살짝만 움직였으면 클릭으로 보고 메뉴를 연다)
let drag = null;
stage.addEventListener("mousedown", e => { if (e.button === 0) drag = { x: e.screenX, y: e.screenY, moved: false }; });
window.addEventListener("mousemove", e => {
  if (drag) {
    const dx = e.screenX - drag.x, dy = e.screenY - drag.y;
    if (drag.moved || Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; api.moveBy(dx, dy); drag.x = e.screenX; drag.y = e.screenY; }
  }
  // 캐릭터·메뉴 위에 있을 때만 마우스를 받고, 나머지 투명한 곳은 아래 창(PPT)으로 그대로 통과시킨다
  const el = document.elementFromPoint(e.clientX, e.clientY);
  const over = !!drag || !!(el && el.closest("#stage, #menu"));
  if (over !== state.over) { state.over = over; api.setMouseOver(over); }
  document.body.classList.toggle("dock-hover", state.mode === "dock" && !!(el && el.closest("#stage")) && menu.classList.contains("hidden"));
});
window.addEventListener("mouseup", () => { if (drag && !drag.moved && state.mode !== "present") toggleMenu(); drag = null; });
window.addEventListener("mouseleave", () => { if (!drag && state.over) { state.over = false; api.setMouseOver(false); } document.body.classList.remove("dock-hover"); });
window.addEventListener("keydown", e => { if (e.key === "Escape") toggleMenu(false); });

// 본체에서 오는 명령 (단축키 · 트레이 메뉴)
api.onCommand(cmd => {
  if (cmd === "toggle") (state.mode === "present" ? stop() : start()); else if (cmd === "start") start(); else if (cmd === "stop") stop();
  else if (cmd === "mirror") (state.mode === "mirror" ? mirrorOff() : mirrorOn());
});

(async () => {
  state.script = await api.getScript();
  state.voice = await speaker.init();
  // 미리 만들어 둔 음성 파일(voice/). 대본의 읽을 글이 그대로인 줄만 쓴다.
  const nar = await api.getNarration().catch(() => null);
  if (nar && Array.isArray(nar.lines)) state.clips = speaker.setClips(nar.lines.filter(l => /^[\w.-]+$/.test(l.file || "")).map(l => ({ ...l, url: "../voice/" + l.file })), nar.step || 0.02);
  const says = state.script.lines.map(l => l.say || l.text), missing = says.filter(s => !speaker.hasClip(s)).length;
  const info = await api.info();
  let voiceInfo;
  if (state.clips && !missing) voiceInfo = "음성: 내장 음성 파일";
  else if (state.clips) voiceInfo = `음성: 내장 음성 파일 (대본을 고친 ${missing}줄은 ${state.voice ? "PC 음성" : "소리 없음"} · 음성_만들기.cmd 로 다시 만들 수 있어요)`;
  else voiceInfo = state.voice ? `음성: ${state.voice}` : "음성 파일도, 이 PC의 한국어 음성도 없어 자막과 입 모양만 나옵니다.";
  $("#mInfo").textContent = voiceInfo + (info.platform === "win32" ? " · 단축키 Ctrl+Alt+S" : "");
  if (new URLSearchParams(location.search).has("demo")) document.body.classList.add("demo-bg");
  window.__ax = { state, avatar, speaker, camera, start, stop, mirrorOn, mirrorOff };
})();
