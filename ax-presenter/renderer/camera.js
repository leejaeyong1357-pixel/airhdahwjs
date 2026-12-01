// 카메라 → 얼굴·몸 점 찾기 (MediaPipe, 이 PC 안에서만 돈다. 카메라 그림은 저장하지도 보내지도 않는다)
import { Tracker } from "./mocap.js";

const LIB = new URL("../node_modules/@mediapipe/tasks-vision/", location.href).href;
const MODELS = { face: "face_landmarker.task", pose: "pose_landmarker_lite.task" };

/** 카메라를 못 켰을 때 사람이 읽을 수 있는 까닭 */
export function cameraError(e) {
  const n = e?.name || "";
  if (n === "NotAllowedError" || n === "SecurityError") return "카메라 사용이 막혀 있어요. 윈도우 설정 → 개인 정보 → 카메라에서 '데스크톱 앱이 카메라에 액세스하도록 허용'을 켜 주세요.";
  if (n === "NotFoundError" || n === "OverconstrainedError") return "카메라를 찾지 못했어요. 카메라가 연결돼 있는지 확인해 주세요.";
  if (n === "NotReadableError" || n === "AbortError") return "다른 프로그램(Teams 등)이 카메라를 쓰고 있어요. 그쪽 카메라를 끄고 다시 켜 주세요.";
  return "동작 따라하기를 시작하지 못했어요. (" + (e?.message || n || "알 수 없는 오류") + ")";
}

export class Camera {
  /** getModel(name) → 모델 파일 내용(Uint8Array). onFrame(값) = 프레임마다 캐릭터에 줄 값 */
  constructor({ getModel, onFrame }) {
    this.getModel = getModel; this.onFrame = onFrame;
    this.tracker = new Tracker(); this.running = false; this.fps = 0; this.delegate = "";
    this.video = document.createElement("video"); this.video.muted = true; this.video.playsInline = true;
  }

  async _load() {
    if (this.face) return;
    const vision = await import(LIB + "vision_bundle.mjs");
    const files = await vision.FilesetResolver.forVisionTasks(LIB + "wasm");
    const [faceBuf, poseBuf] = await Promise.all([this.getModel(MODELS.face), this.getModel(MODELS.pose)]);
    const make = async delegate => {
      const face = await vision.FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: faceBuf, delegate }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true });
      const pose = await vision.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: poseBuf, delegate }, runningMode: "VIDEO", numPoses: 1 });
      return { face, pose };
    };
    // 그래픽 장치로 먼저 해 보고, 안 되면 일반 연산으로
    let made;
    const forceCpu = new URLSearchParams(location.search).has("cpu");
    try { made = await make(forceCpu ? "CPU" : "GPU"); this.delegate = forceCpu ? "CPU" : "GPU"; }
    catch (e) { if (forceCpu) throw e; made = await make("CPU"); this.delegate = "CPU"; }
    this.face = made.face; this.pose = made.pose;
  }

  async start() {
    if (this.running) return;
    this.running = true;
    try {
      const [, stream] = await Promise.all([this._load(), navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } })]);
      if (!this.running) { stream.getTracks().forEach(t => t.stop()); return; }
      this.stream = stream; this.video.srcObject = stream;
      await this.video.play();
    } catch (e) { this.stop(); throw e; }
    this.tracker.reset();
    let last = -1, n = 0, body = null, t0 = performance.now(), frames = 0;
    const step = () => {
      if (!this.running) return;
      const v = this.video;
      if (v.readyState >= 2 && v.videoWidth && v.currentTime !== last) {
        last = v.currentTime;
        const now = performance.now();
        try {
          const f = this.face.detectForVideo(v, now);
          if (n++ % 2 === 0) { const p = this.pose.detectForVideo(v, now); body = p.landmarks?.[0] || null; } // 몸은 한 프레임 걸러 (가볍게)
          const lm = f.faceLandmarks?.[0] || null;
          const bs = lm && f.faceBlendshapes?.[0] ? Object.fromEntries(f.faceBlendshapes[0].categories.map(c => [c.categoryName, c.score])) : null;
          this.onFrame(this.tracker.update({ face: lm, bs, body, aspect: v.videoWidth / v.videoHeight, t: now / 1000 }));
        } catch (e) { console.error("동작 읽기 실패", e); }
        frames++;
        if (now - t0 > 1000) { this.fps = Math.round(frames * 1000 / (now - t0)); frames = 0; t0 = now; }
      }
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  stop() {
    this.running = false; cancelAnimationFrame(this.raf);
    try { this.stream?.getTracks().forEach(t => t.stop()); } catch { /* 무시 */ }
    this.stream = null; this.video.srcObject = null;
  }
}
