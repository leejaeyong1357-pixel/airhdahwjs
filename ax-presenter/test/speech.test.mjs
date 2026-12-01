import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { viseme, timeline, mouthAt } from "../renderer/speech.js";

test("한글 음절 → 입 모양", () => {
  assert.ok(viseme("아").open > 0.9, "ㅏ 는 크게 벌린다");
  assert.ok(viseme("우").open < 0.45 && viseme("우").wide < 0.2, "ㅜ 는 작게 오므린다");
  assert.ok(viseme("이").wide > 0.9 && viseme("이").open < 0.4, "ㅣ 는 옆으로");
  assert.equal(viseme("마").closeStart, true, "ㅁ 으로 시작하면 입술을 닫았다 연다");
  assert.equal(viseme("가").closeStart, false);
  assert.equal(viseme("밥").closeEnd, true, "받침 ㅂ 은 입술을 닫으며 끝난다");
  assert.equal(viseme("간").closeEnd, false);
  assert.equal(viseme(" "), null); assert.equal(viseme(","), null);
  assert.ok(viseme("A"));
});

test("대본 한 줄의 박자표와 입 모양", () => {
  const { units, total } = timeline("안녕하세요, 반갑습니다.", 0.2);
  assert.equal(units.filter(u => u.v).length, 10);
  assert.ok(total > 2 && total < 3);
  assert.equal(units.filter(u => u.first).length, 2, "낱말 첫 음절 표시");
  assert.ok(units.every((u, i) => i === 0 || Math.abs(u.t0 - (units[i - 1].t0 + units[i - 1].dur)) < 1e-9), "빈틈 없이 이어진다");
  const ma = timeline("마", 0.2).units;
  assert.equal(mouthAt(ma, 0.01)[0], 0, "ㅁ: 처음엔 닫힘");
  assert.ok(mouthAt(ma, 0.1)[0] > 0.8, "ㅏ: 가운데서 크게 벌림");
  assert.deepEqual(mouthAt(ma, 5), [0, 0.5], "끝나면 다문다");
  const comma = timeline("가, 나", 0.2).units.find(u => !u.v);
  assert.ok(comma.dur > 0.25, "쉼표에서 쉰다");
});

test("시연 대본이 약 30초", () => {
  const sc = JSON.parse(fs.readFileSync(new URL("../script.json", import.meta.url), "utf8"));
  const sec = sc.lines.reduce((s, l) => s + timeline(l.say || l.text, 0.2 / sc.rate).total + 0.3, 0);
  assert.ok(sec > 26 && sec < 38, `예상 ${sec.toFixed(1)}초`);
  for (const l of sc.lines) assert.ok(!l.gesture || ["wave", "open", "point", "count1", "count2", "count3", "chest", "nod", "bow", "talk"].includes(l.gesture), l.gesture);
  assert.deepEqual(sc.lines.filter(l => l.slide).map(l => l.slide), [1, 2, 3, 4, 5]);
});
