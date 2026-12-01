// 말하기: 대본 한 줄을 음성으로 읽고, 한글 음절에서 입 모양을 뽑아 캐릭터 입을 맞춘다.
//  - 음성: 이 PC에 설치된 한국어 음성(Web Speech). 없으면 소리 없이 자막과 입 모양만 움직인다.
//  - 입 모양: 모음으로 벌림/오므림을, ㅁㅂㅍ 으로 입술 닫힘을 정한다. 음성이 알려 주는 낱말 위치로 박자를 다시 맞춘다.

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

export class Speaker {
  constructor(avatar) { this.avatar = avatar; this.voice = null; this.syl = 0.2; this.rate = 1; this.cancelled = false; this.raf = 0; }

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

  stop() { this.cancelled = true; try { window.speechSynthesis?.cancel(); } catch { /* 무시 */ } cancelAnimationFrame(this.raf); this.avatar.setTalking(false); }

  /** 한 줄 읽기. 끝나면 resolve */
  speak(say) {
    this.cancelled = false;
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
