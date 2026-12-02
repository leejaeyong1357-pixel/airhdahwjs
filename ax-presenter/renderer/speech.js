// 말하기: 대본 한 줄을 음성으로 읽고, 한글 음절에서 입 모양을 뽑아 캐릭터 입을 맞춘다.
//  - 음성: ① voice/ 폴더에 미리 만들어 둔 음성 파일(어느 PC에서나 나옴) → ② 이 PC에 설치된 한국어 음성(Web Speech) → ③ 둘 다 없으면 소리 없이 자막과 입 모양만.
//  - 입 모양: 모음으로 벌림/오므림을, ㅁㅂㅍ 으로 입술 닫힘을 정한다. 음성 파일은 소리 크기 곡선에, PC 음성은 낱말 위치 신호에 박자를 맞춘다.

// 중성(모음) 21개 → [벌림 0~1, 옆으로 0~1(0=오므림)]
const VOWEL = [
  [0.95, 0.6], [0.7, 0.85], [0.95, 0.6], [0.7, 0.85], [0.75, 0.5], [0.55, 0.85], [0.75, 0.5], [0.55, 0.85], // ㅏㅐㅑㅒㅓㅔㅕㅖ
  [0.5, 0.1], [0.8, 0.4], [0.55, 0.6], [0.55, 0.6], [0.5, 0.1],                                             // ㅗㅘㅙㅚㅛ
  [0.36, 0.05], [0.6, 0.3], [0.42, 0.6], [0.42, 0.6], [0.36, 0.05],                                         // ㅜㅝㅞㅟㅠ
  [0.22, 0.8], [0.26, 0.9], [0.3, 1],                                                                       // ㅡㅢㅣ
];
const LIP_CHO = new Set([6, 7, 8, 17]);   // ㅁㅂㅃㅍ
const LIP_JONG = new Set([16, 17, 26]);   // 받침 ㅁㅂㅍ

/** 글자 하나 → 입 모양. 한글이 아니면 null(쉼) 또는 일반 모양 */
export function viseme(ch) {
  const c = ch.charCodeAt(0) - 0xac00;
  if (c >= 0 && c <= 11171) {
    const cho = Math.floor(c / 588), jung = Math.floor((c % 588) / 28), jong = c % 28;
    return { open: VOWEL[jung][0], wide: VOWEL[jung][1], closeStart: LIP_CHO.has(cho), closeEnd: LIP_JONG.has(jong), jong: jong > 0 };
  }
  if (/[A-Za-z0-9]/.test(ch)) return { open: 0.55, wide: 0.6, closeStart: false, closeEnd: false, jong: false };
  return null;
}

/** 읽을 글 → 시간표 [{ t0, dur, v(입 모양|null), ci(글자 위치), first(낱말 첫 음절) }], 전체 길이(초) */
export function timeline(text, syl = 0.2) {
  const units = []; let t = 0, first = true;
  [...text].forEach((ch, ci) => {
    const v = viseme(ch);
    let dur;
    if (v) dur = syl * (v.jong ? 1.08 : 0.96);
    else if (/[,，、]/.test(ch)) dur = syl * 1.5;
    else if (/[.!?。…]/.test(ch)) dur = syl * 2;
    else if (/\s/.test(ch)) dur = syl * 0.3;
    else dur = 0;
    if (dur > 0) units.push({ t0: t, dur, v, ci, first: !!v && first });
    first = !v;
    t += dur;
  });
  return { units, total: t };
}

/** 시간표의 τ초 지점 입 모양 [open, wide] */
export function mouthAt(units, tau) {
  // (줄이 짧아 선형 탐색으로 충분)
  let u = null; for (const x of units) { if (tau >= x.t0 && tau < x.t0 + x.dur) { u = x; break; } }
  if (!u || !u.v) return [0, 0.5];
  const k = (tau - u.t0) / u.dur, v = u.v;
  let open = v.open;
  if (v.closeStart && k < 0.26) open = 0;
  else if (k < 0.3) open = v.open * (0.45 + k * 1.8);
  else if (k > 0.72) open = v.closeEnd ? v.open * (1 - (k - 0.72) / 0.2) : v.open * (1 - (k - 0.72) * (v.jong ? 2.2 : 1.4));
  return [Math.max(0, open), v.wide];
}

const PAUSE = /[,，、.!?。…]/;
/**
 * 미리 만들어 둔 음성 파일에 박자표를 맞춘다.
 * env: 일정 간격(step초)의 소리 크기를 0~9 숫자로 이어 붙인 글. 소리가 나는 구간에만 음절을 놓고,
 * 쉼표·마침표 자리는 소리가 실제로 끊긴 곳에 맞춘다(끊긴 곳을 못 찾으면 전체를 고르게 늘인다).
 */
export function alignClip(say, env, step) {
  const e = [...env].map(Number), ON = 2;
  let s0 = e.findIndex(v => v >= ON), s1 = e.length;
  while (s1 > 0 && e[s1 - 1] < ON) s1--;
  if (s0 < 0 || s1 <= s0) return timeline(say);
  // 글을 쉬는 자리에서 나눈다
  const chars = [...say], chunks = []; let cur = null;
  chars.forEach((ch, ci) => {
    if (PAUSE.test(ch)) { cur = null; return; }
    if (!cur) { if (!viseme(ch)) return; cur = { ci, text: "" }; chunks.push(cur); }
    cur.text += ch;
  });
  if (!chunks.length) return timeline(say);
  // 소리가 끊긴 곳(0.12초 이상) 가운데 긴 것부터 필요한 만큼 고른다
  const gaps = []; let g = -1;
  for (let i = s0; i < s1; i++) {
    if (e[i] < ON) { if (g < 0) g = i; } else if (g >= 0) { if ((i - g) * step >= 0.12) gaps.push([g, i]); g = -1; }
  }
  const need = chunks.length - 1;
  let segs;
  if (need > 0 && gaps.length >= need) {
    const cut = gaps.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, need).sort((a, b) => a[0] - b[0]);
    segs = chunks.map((_, i) => [i ? cut[i - 1][1] : s0, i < need ? cut[i][0] : s1]);
  } else {
    segs = [[s0, s1]]; chunks.splice(0, chunks.length, { ci: 0, text: say });
  }
  const units = [];
  chunks.forEach((c, i) => {
    const t = timeline(c.text.replace(/\s+$/, "")), a = segs[i][0] * step, k = t.total > 0 ? (segs[i][1] - segs[i][0]) * step / t.total : 1;
    for (const u of t.units) units.push({ ...u, t0: a + u.t0 * k, dur: u.dur * k, ci: c.ci + u.ci });
  });
  return { units, total: e.length * step };
}
/** 소리 크기 곡선에서 τ초 지점의 크기(0~1) */
export const loudAt = (env, step, tau) => { const i = Math.floor(tau / step); return i >= 0 && i < env.length ? Number(env[i]) / 9 : 0; };

export class Speaker {
  constructor(avatar) { this.avatar = avatar; this.voice = null; this.syl = 0.2; this.rate = 1; this.cancelled = false; this.raf = 0; this.clips = new Map(); this.playing = null; }

  /** 미리 만들어 둔 음성 파일 등록: [{ say, url, dur, env }], step = 크기 곡선 간격(초) */
  setClips(lines, step) {
    this.clips.clear();
    for (const l of lines || []) {
      if (!l || typeof l.say !== "string" || !l.url || typeof l.env !== "string") continue;
      const audio = new Audio(l.url); audio.preload = "auto";
      this.clips.set(l.say, { audio, env: l.env, step, ...alignClip(l.say, l.env, step) });
    }
    return this.clips.size;
  }
  hasClip(say) { return this.clips.has(say); }

  /** 한국어 음성 고르기 (자연스러운 음성 > 남성 음성 > 아무 한국어 음성) */
  async init() {
    const synth = window.speechSynthesis;
    if (!synth) return null;
    let voices = synth.getVoices();
    if (!voices.length) await new Promise(r => { const t = setTimeout(r, 1500); synth.onvoiceschanged = () => { clearTimeout(t); r(); }; });
    voices = synth.getVoices().filter(v => /^ko/i.test(v.lang));
    const score = v => (/natural|online|neural/i.test(v.name) ? 4 : 0) + (/injoon|hyunsu|bongjin|gookmin|male/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0);
    this.voice = voices.sort((a, b) => score(b) - score(a))[0] || null;
    return this.voice ? this.voice.name : null;
  }

  stop() {
    this.cancelled = true;
    try { window.speechSynthesis?.cancel(); } catch { /* 무시 */ }
    if (this.playing) { try { this.playing.pause(); } catch { /* 무시 */ } }
    cancelAnimationFrame(this.raf); this.avatar.setTalking(false);
    this._done?.();
  }

  /** 음성 파일 한 줄 재생. 재생을 시작하지 못하면 false (다른 방법으로 넘어간다) */
  _playClip(clip) {
    const av = this.avatar, a = clip.audio;
    return new Promise(resolve => {
      let ended = false, lastUnit = null, started = false, guard = 0;
      const finish = ok => {
        if (ended) return; ended = true; clearTimeout(guard); cancelAnimationFrame(this.raf);
        a.onended = a.onerror = null; this.playing = null; this._done = null; av.setMouth(0, 0.5); resolve(ok);
      };
      const drive = () => {
        if (ended) return;
        if (this.cancelled) return finish(true);
        const tau = a.currentTime, loud = loudAt(clip.env, clip.step, tau);
        const [o, w] = mouthAt(clip.units, tau);
        // 소리가 없는 순간에는 입을 다물고, 소리가 클수록 조금 더 벌린다
        av.setMouth(o * Math.min(1, loud * 3) * (0.7 + 0.3 * loud), w);
        const u = clip.units.find(x => tau >= x.t0 && tau < x.t0 + x.dur);
        if (u && u !== lastUnit) { lastUnit = u; if (u.first && Math.random() < 0.55) av.emphasize(0.45 + Math.random() * 0.4); }
        this.raf = requestAnimationFrame(drive);
      };
      a.onended = () => finish(true);
      a.onerror = () => finish(started);
      this._done = () => finish(true);
      this.playing = a;
      try { a.currentTime = 0; } catch { /* 아직 못 읽었으면 처음부터 재생된다 */ }
      av.setTalking(true);
      Promise.resolve(a.play()).then(() => { started = true; drive(); guard = setTimeout(() => finish(true), (clip.total + 3) * 1000); }, () => finish(false));
    });
  }

  /** 한 줄 읽기. 끝나면 resolve */
  async speak(say) {
    this.cancelled = false;
    const clip = this.clips.get(say);
    if (clip && await this._playClip(clip)) return;
    if (this.cancelled) return;
    const { units, total } = timeline(say, this.syl / this.rate);
    const av = this.avatar;
    return new Promise(resolve => {
      let t0 = performance.now(), shift = 0, ended = false, lastUnit = null;
      const drive = () => {
        if (ended || this.cancelled) return;
        let tau = (performance.now() - t0) / 1000 + shift;
        if (tau > total) tau = total - ((tau - total) % 0.4); // 음성이 예상보다 길면 끝부분을 되풀이해 입이 멈추지 않게
        const [o, w] = mouthAt(units, Math.max(0, tau));
        av.setMouth(o, w);
        const u = units.find(x => tau >= x.t0 && tau < x.t0 + x.dur);
        if (u && u !== lastUnit) { lastUnit = u; if (u.first && Math.random() < 0.55) av.emphasize(0.45 + Math.random() * 0.4); }
        this.raf = requestAnimationFrame(drive);
      };
      const finish = () => {
        if (ended) return; ended = true; cancelAnimationFrame(this.raf); av.setMouth(0, 0.5);
        if (this.voice && !this.cancelled) { // 실제로 걸린 시간으로 다음 줄의 박자를 맞춘다
          const real = (performance.now() - t0) / 1000;
          if (real > 0.6 && total > 0.6) this.syl = Math.min(0.3, Math.max(0.13, this.syl * (0.5 + 0.5 * real / total)));
        }
        resolve();
      };
      av.setTalking(true);
      if (!this.voice) { drive(); setTimeout(finish, total * 1000 + 120); return; }
      const u = new SpeechSynthesisUtterance(say);
      u.voice = this.voice; u.lang = this.voice.lang; u.rate = this.rate; u.pitch = 1; u.volume = 1;
      u.onstart = () => { t0 = performance.now(); shift = 0; };
      u.onboundary = e => { // 음성이 지금 읽는 낱말 위치 → 시간표를 그 자리로 당기거나 민다
        if (e.name && e.name !== "word") return;
        const unit = units.find(x => x.ci >= e.charIndex && x.v);
        if (unit) shift = unit.t0 - (performance.now() - t0) / 1000;
      };
      u.onend = finish; u.onerror = finish;
      drive();
      window.speechSynthesis.speak(u);
      setTimeout(finish, total * 1000 * 2.2 + 4000); // 음성이 끝 신호를 안 줄 때의 안전장치
    });
  }
}
