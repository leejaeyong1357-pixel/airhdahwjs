import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { viseme, timeline, mouthAt, alignClip, loudAt } from "../renderer/speech.js";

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

test("음성 파일의 소리 크기 곡선에 박자표를 맞춘다", () => {
  // 0.2초 조용 → 0.6초 소리 → 0.3초 끊김 → 0.8초 소리 → 0.1초 조용 (간격 0.02초)
  const env = "0".repeat(10) + "7".repeat(30) + "0".repeat(15) + "8".repeat(40) + "0".repeat(5);
  const { units, total } = alignClip("가나다, 라마바사.", env, 0.02);
  assert.ok(Math.abs(total - 2) < 1e-9);
  const syl = units.filter(u => u.v);
  assert.equal(syl.length, 7);
  assert.ok(Math.abs(syl[0].t0 - 0.2) < 0.01, "첫 음절은 소리가 시작되는 곳에서");
  assert.ok(syl[2].t0 + syl[2].dur <= 0.8 + 1e-6, "쉼표 앞 토막은 끊기기 전에 끝난다");
  assert.ok(Math.abs(syl[3].t0 - 1.1) < 0.01, "쉼표 뒤 토막은 소리가 다시 나는 곳에서");
  assert.ok(syl[6].t0 + syl[6].dur <= 1.9 + 1e-6);
  assert.equal(syl[3].ci, 5, "글자 위치는 원래 글 기준");
  assert.deepEqual(mouthAt(units, 0.95), [0, 0.5], "끊긴 동안에는 입을 다문다");
  assert.equal(loudAt(env, 0.02, 0.05), 0); assert.ok(loudAt(env, 0.02, 0.5) > 0.7); assert.equal(loudAt(env, 0.02, 99), 0);
  // 끊긴 곳을 못 찾으면 소리 나는 구간 전체에 고르게
  const flat = alignClip("가나다, 라마바사.", "0".repeat(5) + "7".repeat(90) + "0".repeat(5), 0.02).units.filter(u => u.v);
  assert.equal(flat.length, 7); assert.ok(flat[0].t0 >= 0.1 - 1e-9 && flat[6].t0 + flat[6].dur <= 1.9 + 1e-6);
});

test("내장 음성 파일이 대본과 맞는다", () => {
  const sc = JSON.parse(fs.readFileSync(new URL("../script.json", import.meta.url), "utf8"));
  const v = JSON.parse(fs.readFileSync(new URL("../voice/voice.json", import.meta.url), "utf8"));
  const by = new Map(v.lines.map(l => [l.say, l]));
  let sum = 0;
  for (const line of sc.lines) {
    const c = by.get(line.say || line.text);
    assert.ok(c, "음성이 없는 줄: " + line.text);
    assert.ok(fs.statSync(new URL("../voice/" + c.file, import.meta.url)).size > 3000, c.file);
    assert.ok(Math.abs(c.env.length * v.step - c.dur) < 0.05, "크기 곡선 길이 = 소리 길이");
    const syl = alignClip(c.say, c.env, v.step).units.filter(u => u.v);
    assert.ok(syl.length && syl.at(-1).t0 + syl.at(-1).dur <= c.dur + 0.02, "입 모양이 소리 안에 들어온다");
    sum += c.dur;
  }
  assert.ok(sum > 22 && sum < 29, `소리 길이 합계 ${sum.toFixed(1)}초`);
});
