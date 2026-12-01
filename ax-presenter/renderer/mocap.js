// 동작 따라하기 — 카메라가 찾은 얼굴·몸의 점을 캐릭터를 움직일 값으로 바꾼다. (계산만 한다. 카메라·화면은 camera.js / avatar.js)
//
// 좌표: 카메라 그림을 "거울처럼" 좌우로 뒤집어서 쓴다. 내가 왼손을 들면 화면 왼쪽 팔이 올라간다.
//  - 얼굴 점 번호는 MediaPipe 얼굴 그물(478점), 몸 점 번호는 MediaPipe 자세(33점) 기준.
//  - 얼굴 표정 값(blendshape)은 이름 → 0~1.

const deg = r => r * 180 / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const norm180 = a => ((a + 180) % 360 + 360) % 360 - 180;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// 얼굴 점: 코끝, 눈 바깥 끝(내 오른쪽/왼쪽), 얼굴 옆(내 오른쪽/왼쪽)
const NOSE = 1, EYE_R = 33, EYE_L = 263, SIDE_R = 234, SIDE_L = 454;
// 몸 점: 어깨·팔꿈치·손목 (내 왼쪽 / 내 오른쪽)
const BODY = { L: [11, 13, 15], R: [12, 14, 16] };

export const REST_ARM = [8, 12];

/** 거울 좌표로: x를 뒤집고 가로세로 비율을 곱해, 각도를 재도 찌그러지지 않게 한다 */
export const mirror = (p, aspect) => ({ x: (1 - p.x) * aspect, y: p.y });

/**
 * 팔 하나의 각도. sh·el·wr = 거울 좌표의 어깨·팔꿈치·손목, side = 화면 기준 "L"(왼쪽) | "R"(오른쪽)
 * → [어깨 든 각도, 팔꿈치 굽힌 각도] (도). 캐릭터 자세 사전(POSES)과 같은 뜻: 0,0 = 차렷, 바깥으로 들면 +
 */
export function armAngles(sh, el, wr, side) {
  // 아래로 늘어뜨린 팔을 화면에서 시계 방향으로 몇 도 돌리면 그 방향이 되는가
  const rot = (a, b) => deg(Math.atan2(-(b.x - a.x), b.y - a.y));
  const sgn = side === "L" ? 1 : -1, up = rot(sh, el), fore = rot(el, wr);
  let s = norm180(sgn * up);
  if (s < -100) s += 360; // 머리 위로 넘겨도 값이 갑자기 뒤집히지 않게 (-100 ~ 260)
  return [s, norm180(sgn * (fore - up))];
}

/** 얼굴 점 → 고개 [기울임(도, 시계 방향 +), 좌우 돌림(-1~1쯤, 화면 오른쪽 +), 끄덕임(아래 +)] */
export function headPose(face, aspect) {
  const L = mirror(face[EYE_L], aspect), R = mirror(face[EYE_R], aspect);   // 화면 왼쪽 눈 / 오른쪽 눈
  const a = mirror(face[SIDE_L], aspect), b = mirror(face[SIDE_R], aspect), n = mirror(face[NOSE], aspect);
  const roll = deg(Math.atan2(R.y - L.y, R.x - L.x));
  const w = dist(a, b) || 1, ux = (b.x - a.x) / w, uy = (b.y - a.y) / w;   // 얼굴 가로 방향
  const dx = n.x - (a.x + b.x) / 2, dy = n.y - (a.y + b.y) / 2;
  return { roll, yaw: (dx * ux + dy * uy) / w, pitch: (-dx * uy + dy * ux) / w, cx: (a.x + b.x) / 2, w };
}

/** 표정 값 → 입·눈·눈썹 */
export function expression(bs) {
  const g = k => bs[k] || 0, avg = (a, b) => (g(a) + g(b)) / 2;
  const smile = avg("mouthSmileLeft", "mouthSmileRight");
  return {
    open: clamp((g("jawOpen") - 0.03) * 1.9, 0, 1),
    wide: clamp(0.5 + 0.6 * smile + 0.3 * avg("mouthStretchLeft", "mouthStretchRight") - 0.9 * g("mouthPucker") - 0.4 * g("mouthFunnel"), 0, 1),
    smile: clamp(0.25 + smile * 1.1, 0, 1),
    eyeL: 1 - clamp((g("eyeBlinkLeft") - 0.15) / 0.5, 0, 1),
    eyeR: 1 - clamp((g("eyeBlinkRight") - 0.15) / 0.5, 0, 1),
    brow: clamp((g("browInnerUp") + avg("browOuterUpLeft", "browOuterUpRight")) * 0.9 - avg("browDownLeft", "browDownRight") * 0.8, -0.6, 1.2),
    // 눈동자: 내 왼쪽을 보면 화면 왼쪽(−)
    lookX: -clamp((g("eyeLookOutLeft") + g("eyeLookInRight") - g("eyeLookInLeft") - g("eyeLookOutRight")) / 2, -1, 1),
    lookY: clamp(avg("eyeLookDownLeft", "eyeLookDownRight") - avg("eyeLookUpLeft", "eyeLookUpRight"), -1, 1),
  };
}

/**
 * 프레임마다 점을 받아 캐릭터 값을 내는 추적기.
 *  - 켠 뒤 처음 1초의 얼굴 방향·몸 위치를 "정면"으로 삼는다(카메라가 옆에 있어도 캐릭터는 앞을 본다). 이후에도 아주 천천히 따라간다.
 *  - 떨림을 줄이려고 값을 살짝 뭉갠다(캐릭터 쪽 스프링이 한 번 더 부드럽게 한다).
 */
export class Tracker {
  constructor() { this.reset(); }
  reset() { this.base = null; this.n = 0; this.out = null; this.lastT = null; this.arm = { L: 0, R: 0 }; }

  /** face: 얼굴 점 배열|null, bs: 표정 값|null, body: 몸 점 배열|null, aspect: 가로/세로, t: 초 */
  update({ face, bs, body, aspect = 4 / 3, t }) {
    const dt = this.lastT == null ? 1 / 30 : clamp(t - this.lastT, 0.001, 0.2); this.lastT = t;
    const raw = { face: !!face, body: !!body };
    let hp = null;
    if (face) hp = headPose(face, aspect);

    // 어깨: 화면 왼쪽(= 내 왼쪽) / 화면 오른쪽
    let sh = null;
    if (body) {
      const sl = body[BODY.L[0]], sr = body[BODY.R[0]];
      if ((sl.visibility ?? 1) > 0.5 && (sr.visibility ?? 1) > 0.5) sh = { L: mirror(sl, aspect), R: mirror(sr, aspect) };
    }
    const cx = sh ? (sh.L.x + sh.R.x) / 2 : hp ? hp.cx : null, width = sh ? dist(sh.L, sh.R) : hp ? hp.w * 2.6 : null;

    // 정면 기준 잡기
    if (hp || cx != null) {
      if (!this.base) this.base = { yaw: hp ? hp.yaw : 0, pitch: hp ? hp.pitch : 0, cx: cx ?? 0, hasHead: !!hp };
      else {
        const k = this.n < 30 ? 1 / (this.n + 1) : 1 - Math.exp(-dt / 60); // 처음엔 평균, 그 뒤엔 1분에 걸쳐 천천히
        if (hp) {
          if (!this.base.hasHead) { this.base.yaw = hp.yaw; this.base.pitch = hp.pitch; this.base.hasHead = true; }
          this.base.yaw += (hp.yaw - this.base.yaw) * k; this.base.pitch += (hp.pitch - this.base.pitch) * k;
        }
        if (cx != null) this.base.cx += (cx - this.base.cx) * k;
      }
      this.n++;
    }

    if (hp) {
      raw.headRot = clamp(hp.roll, -32, 32);
      raw.faceX = clamp((hp.yaw - this.base.yaw) * 70, -17, 17);
      raw.faceY = clamp((hp.pitch - this.base.pitch) * 60, -10, 11);
      Object.assign(raw, expression(bs || {}));
    }
    if (sh) raw.lean = clamp(deg(Math.atan2(sh.R.y - sh.L.y, sh.R.x - sh.L.x)) * 0.7, -9, 9);
    if (cx != null && width) raw.shift = clamp((cx - this.base.cx) / width * 90, -46, 46);

    // 팔: 손목이 보일 때만 따라 하고, 안 보이면 내려놓는다 (살짝 보였다 말았다 해도 덜컥거리지 않게 확신도를 누적)
    raw.arms = { L: null, R: null }; raw.hand = { L: "relax", R: "relax" };
    for (const side of ["L", "R"]) {
      let seen = false;
      if (body && sh) {
        const [, ei, wi] = BODY[side], e = body[ei], w = body[wi];
        seen = (w.visibility ?? 1) > 0.55 && (e.visibility ?? 1) > 0.3 && w.y < 1.08 && w.y > -0.3 && w.x > -0.15 && w.x < 1.15;
        if (seen) {
          const em = mirror(e, aspect), wm = mirror(w, aspect);
          this.lastArm ??= {}; this.lastArm[side] = armAngles(sh[side], em, wm, side);
          this.lastHand ??= {}; this.lastHand[side] = wm.y < em.y - 0.02 ? "open" : "relax"; // 손을 팔꿈치보다 높이 들면 손을 편다
        }
      }
      this.arm[side] = clamp(this.arm[side] + (seen ? dt / 0.12 : -dt / 0.3), 0, 1);
      if (this.arm[side] > 0.5 && this.lastArm?.[side]) { raw.arms[side] = this.lastArm[side]; raw.hand[side] = this.lastHand[side]; }
    }

    // 뭉개기
    const o = this.out, sm = (key, tau) => { if (raw[key] == null) return; raw[key] = o && o[key] != null ? o[key] + (raw[key] - o[key]) * (1 - Math.exp(-dt / tau)) : raw[key]; };
    sm("headRot", 0.07); sm("faceX", 0.08); sm("faceY", 0.08); sm("lean", 0.12); sm("shift", 0.12); sm("brow", 0.06); sm("smile", 0.1); sm("lookX", 0.05); sm("lookY", 0.05);
    for (const side of ["L", "R"]) {
      const a = raw.arms[side], b = o?.arms?.[side];
      if (a && b) { const k = 1 - Math.exp(-dt / 0.06); raw.arms[side] = [b[0] + (a[0] - b[0]) * k, b[1] + norm180(a[1] - b[1]) * k]; }
    }
    this.out = raw;
    return raw;
  }
}
