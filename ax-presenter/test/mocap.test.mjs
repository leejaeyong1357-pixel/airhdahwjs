import test from "node:test";
import assert from "node:assert/strict";
import { armAngles, headPose, expression, mirror, Tracker } from "../renderer/mocap.js";

const near = (a, b, tol = 0.5) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`);
const P = (x, y, visibility = 1) => ({ x, y, visibility });

test("팔 각도: 화면 좌표 → [어깨 든 각도, 팔꿈치 굽힌 각도]", () => {
  const sh = { x: 0.5, y: 0.5 };
  let a = armAngles(sh, { x: 0.5, y: 0.7 }, { x: 0.5, y: 0.9 }, "L"); near(a[0], 0); near(a[1], 0);          // 차렷
  a = armAngles(sh, { x: 0.3, y: 0.5 }, { x: 0.1, y: 0.5 }, "L"); near(a[0], 90); near(a[1], 0);             // 왼팔을 바깥(화면 왼쪽)으로 쭉
  a = armAngles(sh, { x: 0.7, y: 0.5 }, { x: 0.9, y: 0.5 }, "R"); near(a[0], 90); near(a[1], 0);             // 오른팔을 바깥(화면 오른쪽)으로 쭉
  a = armAngles(sh, { x: 0.3, y: 0.5 }, { x: 0.3, y: 0.3 }, "L"); near(a[0], 90); near(a[1], 90);            // 팔꿈치를 굽혀 손을 위로
  a = armAngles(sh, { x: 0.7, y: 0.5 }, { x: 0.7, y: 0.3 }, "R"); near(a[0], 90); near(a[1], 90);
  a = armAngles(sh, { x: 0.5, y: 0.3 }, { x: 0.5, y: 0.1 }, "L"); near(a[0], 180);                           // 만세
  a = armAngles(sh, { x: 0.52, y: 0.3 }, { x: 0.54, y: 0.1 }, "L"); assert.ok(a[0] > 180 && a[0] < 200, "머리 위로 조금 넘어가도 값이 뒤집히지 않는다");
  a = armAngles(sh, { x: 0.6, y: 0.68 }, { x: 0.75, y: 0.6 }, "L"); assert.ok(a[0] < 0 && a[0] > -45, "몸 앞으로 가로지르면 −");
});

// 시험용 얼굴: 카메라 그림 좌표(뒤집기 전). 카메라에는 내 오른쪽이 그림 왼쪽에 찍힌다.
function face({ cx = 0.5, cy = 0.4, w = 0.2, roll = 0, nose = 0 } = {}) {
  const f = Array.from({ length: 478 }, () => P(cx, cy));
  const r = roll * Math.PI / 180, at = (dx, dy) => P(cx + dx * Math.cos(r) - dy * Math.sin(r) * 0.75, cy + (dx * Math.sin(r)) / 0.75 + dy * Math.cos(r));
  f[234] = at(-w / 2, 0); f[454] = at(w / 2, 0);        // 얼굴 옆: 내 오른쪽(그림 왼쪽) / 내 왼쪽
  f[33] = at(-w * 0.3, -0.02); f[263] = at(w * 0.3, -0.02);
  f[1] = at(nose * w, 0.03);
  return f;
}
const body = ({ lw = [0.75, 0.9, 0.2], rw = [0.25, 0.9, 0.2] } = {}) => {
  const b = Array.from({ length: 33 }, () => P(0.5, 0.5, 0));
  b[11] = P(0.65, 0.6); b[12] = P(0.35, 0.6);           // 내 왼쪽 어깨는 그림 오른쪽
  b[13] = P(0.72, 0.8, 0.9); b[14] = P(0.28, 0.8, 0.9);
  b[15] = P(...lw); b[16] = P(...rw);
  return b;
};

test("고개: 기울임·돌림 방향 (거울 기준)", () => {
  const A = 4 / 3;
  near(headPose(face(), A).roll, 0);
  // 카메라 그림에서 시계 방향으로 기운 얼굴 = 거울로 보면 반시계(−)
  assert.ok(headPose(face({ roll: 15 }), A).roll < -10);
  // 코가 카메라 그림 왼쪽으로 = 거울로는 화면 오른쪽(+)
  assert.ok(headPose(face({ nose: -0.15 }), A).yaw > 0.1);
  assert.equal(mirror({ x: 0.2, y: 0.3 }, 2).x, 1.6);
});

test("표정 값 → 입·눈", () => {
  const e = expression({ jawOpen: 0.5, eyeBlinkLeft: 0.9, mouthSmileLeft: 0.8, mouthSmileRight: 0.8 });
  assert.ok(e.open > 0.8); assert.equal(e.eyeL, 0); assert.equal(e.eyeR, 1); assert.ok(e.smile > 0.9 && e.wide > 0.9);
  const o = expression({ mouthPucker: 0.8 }); assert.ok(o.wide < 0.1 && o.open === 0);
  const n = expression({}); assert.equal(n.open, 0); assert.equal(n.eyeL, 1); near(n.wide, 0.5, 0.01);
});

test("추적기: 처음 자세를 정면으로 잡고, 이후 움직임을 따라간다", () => {
  const tr = new Tracker(); let t = 0, out;
  const feed = (f, b, n = 30) => { for (let i = 0; i < n; i++) out = tr.update({ face: f, bs: {}, body: b, aspect: 4 / 3, t: (t += 1 / 30) }); return out; };
  // 카메라가 옆에 있어 코가 한쪽으로 치우쳐 보여도, 켠 직후의 자세가 정면(0)이 된다
  feed(face({ nose: 0.1 }), body());
  near(out.faceX, 0, 0.3); near(out.shift, 0, 0.5); assert.equal(out.arms.L, null); assert.equal(out.arms.R, null);
  // 고개를 내 왼쪽으로 돌림(카메라 그림에서는 코가 더 오른쪽) → 캐릭터 얼굴은 화면 왼쪽(−)
  feed(face({ nose: 0.25 }), body());
  assert.ok(out.faceX < -5, "faceX " + out.faceX);
  // 몸을 내 왼쪽으로 옮김(카메라 그림에서는 오른쪽) → 캐릭터도 화면 왼쪽(−)
  const moved = body(); for (const p of moved) p.x += 0.1;
  feed(face({ cx: 0.6, nose: 0.1 }), moved);
  assert.ok(out.shift < -10, "shift " + out.shift);
});

test("추적기: 손목이 보이는 팔만 따라 하고, 안 보이면 내려놓는다", () => {
  const tr = new Tracker(); let t = 0, out;
  const feed = (b, n = 30) => { for (let i = 0; i < n; i++) out = tr.update({ face: face(), bs: {}, body: b, aspect: 4 / 3, t: (t += 1 / 30) }); return out; };
  // 내 왼손을 들어 올림: 손목이 팔꿈치보다 위, 잘 보임
  feed(body({ lw: [0.8, 0.55, 0.95] }));
  assert.ok(out.arms.L, "화면 왼쪽 팔이 따라 한다"); assert.equal(out.arms.R, null, "오른손은 안 보이므로 그대로");
  assert.ok(out.arms.L[1] > 60, "팔꿈치를 굽혀 손을 위로: " + out.arms.L); assert.equal(out.hand.L, "open");
  // 손을 내려 카메라 밖으로 → 잠시 뒤 내려놓는다
  feed(body(), 20);
  assert.equal(out.arms.L, null);
  // 얼굴도 몸도 못 찾은 프레임에서도 오류 없이 값이 나온다
  out = tr.update({ face: null, bs: null, body: null, aspect: 4 / 3, t: t + 0.03 });
  assert.equal(out.face, false); assert.equal(out.arms.L, null);
});
