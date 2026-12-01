// 발표 캐릭터 — SVG로 그린 클레이풍 인물과 움직임 엔진.
// 그림은 부위별(머리·눈·입·팔·손가락…)로 나뉘어 있고, 매 프레임 "목표 자세"를 향해 스프링으로 따라가게 해서 자연스럽게 움직인다.

const SVG = `
<svg id="av" viewBox="0 0 400 540" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="gSkin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6c097"/><stop offset=".55" stop-color="#e9a477"/><stop offset="1" stop-color="#cf845a"/></linearGradient>
    <linearGradient id="gSkinD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2996d"/><stop offset="1" stop-color="#bd744d"/></linearGradient>
    <linearGradient id="gHair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a443c"/><stop offset=".5" stop-color="#3d2c27"/><stop offset="1" stop-color="#2a1d1a"/></linearGradient>
    <linearGradient id="gShirt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b383b"/><stop offset=".6" stop-color="#342629"/><stop offset="1" stop-color="#231a1c"/></linearGradient>
    <linearGradient id="gSleeve" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4f3b3e"/><stop offset="1" stop-color="#2e2224"/></linearGradient>
    <linearGradient id="gFrame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a06a4b"/><stop offset="1" stop-color="#6f4530"/></linearGradient>
    <radialGradient id="gLens" cx=".3" cy=".25" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".5" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#3a2a22" stop-opacity=".1"/></radialGradient>
    <radialGradient id="gShadow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <filter id="fSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="fDrop" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#0a1020" flood-opacity=".38"/></filter>
    <clipPath id="cMouth"><path id="mouthClip" d=""/></clipPath>
    <clipPath id="cHead"><path d="M136 204 Q134 158 200 156 Q266 158 264 204 L262 264 Q259 302 228 318 Q200 328 172 318 Q141 302 138 264 Z"/></clipPath>
  </defs>

  <ellipse id="shadow" cx="200" cy="526" rx="128" ry="13" fill="url(#gShadow)"/>

  <g id="body" filter="url(#fDrop)">
    <!-- 몸통 -->
    <g id="torso">
      <path d="M106 392 Q106 352 150 344 L250 344 Q294 352 294 392 L304 540 L312 640 L88 640 L96 540 Z" fill="url(#gShirt)"/>
      <path d="M250 344 Q294 352 294 392 L304 540 L262 540 Q278 440 250 344 Z" fill="#000" opacity=".16"/>
      <path d="M178 344 L200 384 L222 344 Z" fill="url(#gSkinD)"/>
      <path d="M150 344 L178 342 L200 384 L184 398 Z" fill="#4f3b3e"/>
      <path d="M250 344 L222 342 L200 384 L216 398 Z" fill="#2c2022"/>
      <path d="M200 386 L200 640" stroke="#1d1517" stroke-width="2.5" opacity=".7"/>
      <circle cx="200" cy="420" r="3.2" fill="#1b1416"/><circle cx="200" cy="462" r="3.2" fill="#1b1416"/><circle cx="200" cy="504" r="3.2" fill="#1b1416"/>
    </g>

    <!-- 팔 (어깨 → 팔꿈치 → 손) -->
    <g id="armL"><g id="armL_u">
      <rect x="-18" y="-10" width="36" height="96" rx="18" fill="url(#gSleeve)"/>
      <g id="armL_f"><rect x="-16" y="-10" width="32" height="80" rx="16" fill="url(#gSleeve)"/><rect x="-17" y="56" width="34" height="14" rx="6" fill="#241a1c"/>
        <g id="handL" transform="translate(0,70)"></g></g>
    </g></g>
    <g id="armR"><g id="armR_u">
      <rect x="-18" y="-10" width="36" height="96" rx="18" fill="#2e2224"/>
      <g id="armR_f"><rect x="-16" y="-10" width="32" height="80" rx="16" fill="#2e2224"/><rect x="-17" y="56" width="34" height="14" rx="6" fill="#1e1618"/>
        <g id="handR" transform="translate(0,70)"></g></g>
    </g></g>

    <!-- 목 · 머리 -->
    <g id="headWrap">
      <path d="M180 300 L220 300 L224 350 Q200 366 176 350 Z" fill="url(#gSkinD)"/>
      <g id="head">
        <ellipse cx="135" cy="252" rx="10" ry="16" fill="url(#gSkinD)"/><ellipse cx="265" cy="252" rx="10" ry="16" fill="#b9714b"/>
        <path d="M136 204 Q134 158 200 156 Q266 158 264 204 L262 264 Q259 302 228 318 Q200 328 172 318 Q141 302 138 264 Z" fill="url(#gSkin)"/>
        <g clip-path="url(#cHead)">
          <path d="M232 150 L270 150 L270 330 L214 330 Q246 300 244 250 Z" fill="#b56e48" opacity=".34"/>
          <path d="M150 300 Q200 336 250 300 L250 334 L150 334 Z" fill="#a8623f" opacity=".3"/>
          <ellipse cx="158" cy="278" rx="18" ry="11" fill="#f28f6f" opacity=".22" filter="url(#fSoft)"/>
          <ellipse cx="242" cy="278" rx="18" ry="11" fill="#e07a5a" opacity=".2" filter="url(#fSoft)"/>
        </g>
        <g id="face">
          <path d="M198 256 Q194 276 200 282 Q208 284 210 278 Q206 268 204 256 Z" fill="#c67b53" opacity=".55"/>
          <g id="browL"><path d="M150 216 Q168 207 187 213" stroke="#33241f" stroke-width="7" stroke-linecap="round" fill="none"/></g>
          <g id="browR"><path d="M217 213 Q236 207 254 216" stroke="#33241f" stroke-width="7" stroke-linecap="round" fill="none"/></g>
          <g id="eyeL"><ellipse cx="169" cy="249" rx="5.6" ry="8.2" fill="#2a1c18"/><circle cx="170.8" cy="246" r="1.7" fill="#fff" opacity=".85"/></g>
          <g id="eyeR"><ellipse cx="235" cy="249" rx="5.6" ry="8.2" fill="#2a1c18"/><circle cx="236.8" cy="246" r="1.7" fill="#fff" opacity=".85"/></g>
          <g id="mouth">
            <path id="mouthIn" d="" fill="#4a1c1a"/>
            <g clip-path="url(#cMouth)"><rect id="teeth" x="186" y="288" width="32" height="6" rx="2" fill="#fff8f0"/><ellipse id="tongue" cx="202" cy="306" rx="11" ry="7" fill="#d9665f"/></g>
            <path id="mouthLine" d="" stroke="#5a2a22" stroke-width="3.4" stroke-linecap="round" fill="none"/>
          </g>
          <g id="glasses">
            <path d="M140 240 L130 246" stroke="url(#gFrame)" stroke-width="6" stroke-linecap="round"/><path d="M264 240 L272 246" stroke="#6f4530" stroke-width="6" stroke-linecap="round"/>
            <rect x="140" y="224" width="60" height="50" rx="15" fill="url(#gLens)"/><rect x="206" y="224" width="60" height="50" rx="15" fill="url(#gLens)"/>
            <rect x="140" y="224" width="60" height="50" rx="15" fill="none" stroke="url(#gFrame)" stroke-width="7"/>
            <rect x="206" y="224" width="60" height="50" rx="15" fill="none" stroke="url(#gFrame)" stroke-width="7"/>
            <path d="M199 242 Q203 237 207 242" stroke="url(#gFrame)" stroke-width="6" fill="none" stroke-linecap="round"/>
            <path d="M149 232 Q160 228 172 229" stroke="#fff" stroke-width="3" opacity=".35" stroke-linecap="round" fill="none"/>
            <path d="M215 232 Q226 228 238 229" stroke="#fff" stroke-width="3" opacity=".28" stroke-linecap="round" fill="none"/>
          </g>
        </g>
        <!-- 머리카락: 겹친 덩어리로 웨이브 느낌 -->
        <g id="hair">
          <path d="M131 176 Q127 204 136 236 Q142 222 141 196 Z" fill="#2e211d"/><path d="M270 178 Q274 206 264 236 Q259 222 260 198 Z" fill="#241815"/>
          <path d="M124 208 Q112 150 152 124 Q186 100 228 110 Q274 118 282 168 Q286 196 276 214 Q268 180 246 172 Q230 190 204 184 Q184 198 160 184 Q140 186 132 214 Z" fill="url(#gHair)"/>
          <ellipse cx="166" cy="150" rx="40" ry="30" fill="#463530" opacity=".9" transform="rotate(-18 166 150)"/>
          <ellipse cx="214" cy="140" rx="44" ry="28" fill="#4d3a34" opacity=".85" transform="rotate(8 214 140)"/>
          <ellipse cx="252" cy="162" rx="30" ry="24" fill="#33251f" transform="rotate(30 252 162)"/>
          <path d="M140 196 Q150 160 186 162 Q176 178 182 190 Q160 180 140 196 Z" fill="#3a2a25"/>
          <path d="M190 186 Q204 158 240 166 Q226 172 226 184 Q208 176 190 186 Z" fill="#2f221d"/>
          <path d="M150 136 Q178 116 212 122" stroke="#6a534a" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>
          <path d="M176 152 Q204 136 238 144" stroke="#6a534a" stroke-width="4" fill="none" stroke-linecap="round" opacity=".5"/>
          <path d="M142 170 Q152 150 172 146" stroke="#6a534a" stroke-width="4" fill="none" stroke-linecap="round" opacity=".5"/>
        </g>
      </g>
    </g>
  </g>
</svg>`;

// 손: 손바닥 + 손가락 4개 + 엄지. 손가락 길이를 바꿔 주먹·편 손·가리키기·하나둘셋을 만든다.
const handSvg = (dark) => `
  <rect class="fg" data-i="0" x="-15" y="16" width="7.5" height="10" rx="3.7" fill="${dark ? "#c98058" : "#e9a477"}"/>
  <rect class="fg" data-i="1" x="-6.5" y="18" width="7.5" height="10" rx="3.7" fill="${dark ? "#cf845a" : "#eeab80"}"/>
  <rect class="fg" data-i="2" x="2" y="18" width="7.5" height="10" rx="3.7" fill="${dark ? "#c98058" : "#e9a477"}"/>
  <rect class="fg" data-i="3" x="10" y="15" width="7" height="9" rx="3.5" fill="${dark ? "#bd744d" : "#e09a6d"}"/>
  <rect x="-17" y="-4" width="35" height="30" rx="13" fill="${dark ? "#cf845a" : "url(#gSkin)"}"/>
  <rect class="thumb" x="${dark ? 13 : -24}" y="2" width="11" height="20" rx="5.5" fill="${dark ? "#c27a52" : "#e9a477"}" transform="rotate(${dark ? -24 : 24} ${dark ? 18 : -18} 6)"/>`;

const FINGERS = {            // 손가락 4개가 펴진 정도 (0=접음, 1=폄)
  relax: [0.35, 0.4, 0.4, 0.3], fist: [0, 0, 0, 0], open: [1, 1, 1, 0.9], point: [1, 0, 0, 0],
  one: [1, 0, 0, 0], two: [1, 1, 0, 0], three: [1, 1, 1, 0],
};

// 자세 사전. 팔은 [어깨 든 각도, 팔꿈치 굽힌 각도] (도). 0,0 = 차렷.
export const POSES = {
  rest:   { L: [6, 10], R: [6, 10], fL: "relax", fR: "relax" },
  // 말할 때 기본: 두 손을 배 앞에 가볍게 모은 자세 (팔꿈치를 안쪽으로 접는다 = 굽힌 각도 음수)
  talk:   { L: [22, -96], R: [22, -96], fL: "relax", fR: "relax" },
  wave:   { L: [22, -96], R: [112, 58], fL: "relax", fR: "open", head: [-5, 0], smile: 0.9 },
  open:   { L: [34, 92], R: [34, 92], fL: "open", fR: "open", brow: 0.7, smile: 0.5 },
  point:  { L: [118, 14], R: [22, -96], fL: "point", fR: "relax", head: [-7, -7], look: [-1, -0.5] },
  count1: { L: [22, -96], R: [52, 118], fL: "relax", fR: "one", brow: 0.5 },
  count2: { L: [22, -96], R: [52, 118], fL: "relax", fR: "two", brow: 0.5 },
  count3: { L: [22, -96], R: [52, 118], fL: "relax", fR: "three", brow: 0.5 },
  chest:  { L: [22, -96], R: [26, 128], fL: "relax", fR: "open", head: [3, 0], smile: 0.6 },
  nod:    { L: [22, -96], R: [22, -96], fL: "relax", fR: "relax" },
  bow:    { L: [4, 6], R: [4, 6], fL: "relax", fR: "relax", bow: 1 },
};

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Avatar {
  constructor(host) {
    host.innerHTML = SVG;
    this.svg = host.querySelector("#av");
    const $ = id => this.svg.querySelector("#" + id);
    this.el = Object.fromEntries(["body", "torso", "headWrap", "head", "face", "hair", "browL", "browR", "eyeL", "eyeR", "mouthIn", "mouthLine", "mouthClip", "teeth", "tongue", "armL", "armL_u", "armL_f", "armR", "armR_u", "armR_f", "handL", "handR", "shadow", "glasses"].map(k => [k, $(k)]));
    this.el.handL.innerHTML = handSvg(false); this.el.handR.innerHTML = handSvg(true);
    this.fg = { L: [...this.el.handL.querySelectorAll(".fg")], R: [...this.el.handR.querySelectorAll(".fg")] };
    // 스프링으로 움직이는 값들: [현재값, 속도, 목표, 빠르기, 감쇠]
    const S = (v, k = 90, d = 14) => ({ v, vel: 0, to: v, k, d });
    this.p = {
      Ls: S(6), Le: S(10), Rs: S(6), Re: S(10),
      headRot: S(0, 120, 16), headY: S(0, 140, 16), faceX: S(0, 110, 15), faceY: S(0, 110, 15),
      brow: S(0, 160, 18), smile: S(0.25, 80, 14), bow: S(0, 60, 13), squash: S(0, 220, 14),
      lookX: S(0, 200, 22), lookY: S(0, 200, 22),
      mOpen: S(0, 520, 34), mWide: S(0.5, 420, 32),
      lean: S(0, 150, 18), shiftX: S(0, 130, 18),
    };
    this.puppet = null; // 동작 따라하기 중일 때 카메라에서 온 값
    this.fingers = { L: FINGERS.relax.slice(), R: FINGERS.relax.slice() };
    this.fingerTo = { L: FINGERS.relax, R: FINGERS.relax };
    this.pose = "rest"; this.talking = false; this.t = 0;
    this.blink = { next: 1.5, t: -1 }; this.gaze = { next: 2, x: 0, y: 0 };
    this.beat = { next: 0, side: 1 }; this.waveT = 0; this.nodT = -1;
    this.last = performance.now();
    this._tick = this._tick.bind(this);
    requestAnimationFrame(this._tick);
  }

  /** 자세 바꾸기 */
  setPose(name) {
    const P = POSES[name] || POSES.rest; this.pose = POSES[name] ? name : "rest";
    const p = this.p;
    p.Ls.to = P.L[0]; p.Le.to = P.L[1]; p.Rs.to = P.R[0]; p.Re.to = P.R[1];
    this.fingerTo = { L: FINGERS[P.fL], R: FINGERS[P.fR] };
    p.headRot.to = P.head ? P.head[0] : 0; p.faceX.to = P.head ? P.head[1] : 0;
    p.brow.to = P.brow || 0; p.smile.to = P.smile ?? 0.3; p.bow.to = P.bow || 0;
    this.lookBase = P.look || [0, 0];
    if (name === "nod") this.nodT = 0;
    if (name === "wave") this.waveT = 0;
    p.squash.vel += 0.9; // 자세가 바뀔 때 살짝 출렁
  }
  /** 입 모양: open 0~1 (벌림), wide 0~1 (0=오므림 ㅗㅜ, 1=옆으로 ㅣㅡ) */
  setMouth(open, wide) { this.p.mOpen.to = clamp(open, 0, 1); this.p.mWide.to = clamp(wide, 0, 1); }
  setTalking(on) { this.talking = on; if (!on) this.setMouth(0, 0.5); }
  /**
   * 동작 따라하기: 카메라에서 읽은 값(mocap.js 의 Tracker 결과)을 넣으면 그대로 따라 한다. null 을 넣으면 끝.
   * 따라 하는 동안에는 팔·고개 스프링을 빠르게 해서 굼뜨지 않게 한다.
   */
  setPuppet(v) {
    const was = !!this.puppet; this.puppet = v || null;
    if (!!v === was) return;
    const p = this.p, fast = !!v;
    for (const k of ["Ls", "Le", "Rs", "Re"]) { p[k].k = fast ? 260 : 90; p[k].d = fast ? 25 : 14; }
    for (const k of ["headRot", "faceX", "faceY"]) { p[k].k = fast ? 240 : k === "headRot" ? 120 : 110; p[k].d = fast ? 24 : k === "headRot" ? 16 : 15; }
    if (!v) { p.lean.to = 0; p.shiftX.to = 0; p.faceY.to = 0; this.lookBase = [0, 0]; this.setPose("rest"); this.setMouth(0, 0.5); }
  }
  /** 말에 힘이 실리는 순간 (머리 끄덕 · 눈썹) */
  emphasize(a = 1) { this.p.headY.vel += 46 * a; this.p.brow.vel += 3.2 * a; }

  _tick(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.t += dt;
    const t = this.t, p = this.p, P = POSES[this.pose];

    // 깜빡임
    if (t > this.blink.next) { this.blink.t = 0; this.blink.next = t + 2.4 + Math.random() * 3.2; }
    let eye = 1;
    if (this.blink.t >= 0) { this.blink.t += dt; const b = this.blink.t / 0.16; eye = b < 0.5 ? 1 - b * 2 : (b - 0.5) * 2; if (b >= 1) { this.blink.t = -1; eye = 1; } }
    if (p.bow.v > 0.5) eye = Math.min(eye, 0.12);
    let eyeL = eye, eyeR = eye;
    // 시선: 가끔 살짝 옮김
    if (t > this.gaze.next) { this.gaze.next = t + 1.2 + Math.random() * 2.4; this.gaze.x = (Math.random() - 0.5) * 1.2; this.gaze.y = (Math.random() - 0.5) * 0.6; }
    const lb = this.lookBase || [0, 0];
    p.lookX.to = lb[0] * 3 + this.gaze.x * (this.talking ? 0.6 : 1); p.lookY.to = lb[1] * 2.4 + this.gaze.y;

    // 동작 따라하기: 카메라에서 온 값으로 목표를 덮어쓴다 (얼굴을 놓쳤으면 위의 자동 깜빡임·시선을 그대로 둔다)
    const pu = this.puppet;
    if (pu) {
      const arm = (side, a) => { const [s, e] = a || [8, 12]; p[side + "s"].to = s; p[side + "e"].to = e; };
      arm("L", pu.arms?.L); arm("R", pu.arms?.R);
      this.fingerTo = { L: FINGERS[pu.hand?.L] || FINGERS.relax, R: FINGERS[pu.hand?.R] || FINGERS.relax };
      p.lean.to = pu.lean ?? 0; p.shiftX.to = pu.shift ?? 0;
      if (pu.face) {
        p.headRot.to = pu.headRot; p.faceX.to = pu.faceX; p.faceY.to = pu.faceY;
        p.brow.to = pu.brow; p.smile.to = pu.smile; p.mOpen.to = pu.open; p.mWide.to = pu.wide;
        p.lookX.to = pu.lookX * 4; p.lookY.to = pu.lookY * 3;
        eyeL = pu.eyeL; eyeR = pu.eyeR;
      } else { p.headRot.to = 0; p.faceX.to = 0; p.faceY.to = 0; p.mOpen.to = 0; }
    }

    // 말하는 동안: 박자에 맞춰 손을 살짝 들었다 놓는다 (기본 '말하기' 자세일 때만)
    let beatL = 0, beatR = 0;
    if (this.talking && (this.pose === "talk" || this.pose === "nod")) {
      if (t > this.beat.next) { this.beat.next = t + 0.9 + Math.random() * 0.9; this.beat.side *= Math.random() < 0.7 ? -1 : 1; this.beat.t0 = t; }
      const k = Math.exp(-(t - (this.beat.t0 ?? -9)) * 3.2) * 62;
      if (this.beat.side > 0) beatR = k; else beatL = k;
    }
    // 손 흔들기 · 끄덕임
    let wave = 0, nod = 0;
    if (this.pose === "wave") { this.waveT += dt; wave = Math.sin(this.waveT * 11) * 20 * Math.min(1, this.waveT * 3); }
    if (this.nodT >= 0) { this.nodT += dt; nod = Math.sin(this.nodT * 9) * 7 * Math.exp(-this.nodT * 1.6); if (this.nodT > 2.2) this.nodT = -1; }

    // 스프링 적분
    for (const k in p) { const s = p[k]; s.vel += ((s.to - s.v) * s.k - s.vel * s.d) * dt; s.v += s.vel * dt; }
    for (const side of ["L", "R"]) for (let i = 0; i < 4; i++) this.fingers[side][i] = lerp(this.fingers[side][i], this.fingerTo[side][i], 1 - Math.exp(-dt * 16));

    // 숨쉬기 · 미세한 흔들림 (가만히 있어도 살아 있게)
    const breath = Math.sin(t * 1.7), sway = Math.sin(t * 0.6) * 0.9 + Math.sin(t * 1.3 + 1) * 0.4;
    const bow = p.bow.v, sq = p.squash.v;
    const bodyRot = sway * 0.5 + bow * 2 + p.lean.v;
    this.el.body.setAttribute("transform", `translate(${p.shiftX.v.toFixed(2)} 0) translate(200 540) rotate(${bodyRot.toFixed(2)}) scale(${(1 + sq * 0.012).toFixed(4)} ${(1 - sq * 0.02 + breath * 0.006 - bow * 0.045).toFixed(4)}) translate(-200 -540)`);

    const hy = p.headY.v * 0.12 + breath * 1.2 + bow * 34 + nod;
    const hr = p.headRot.v + sway * 0.7 + bow * 3 + (this.talking ? Math.sin(t * 3.1) * 0.8 : 0);
    this.el.headWrap.setAttribute("transform", `translate(0 ${(hy * 0.35).toFixed(2)})`);
    this.el.head.setAttribute("transform", `translate(0 ${hy.toFixed(2)}) rotate(${hr.toFixed(2)} 200 322)`);
    // 얼굴을 머리 위에서 살짝 밀어 고개 돌린 느낌을 낸다 (머리카락은 반대로 조금)
    const fx = p.faceX.v + p.lookX.v * 0.5, fy = p.faceY.v + bow * 9 + nod * 0.25;
    this.el.face.setAttribute("transform", `translate(${fx.toFixed(2)} ${fy.toFixed(2)})`);
    this.el.hair.setAttribute("transform", `translate(${(-fx * 0.22).toFixed(2)} ${(fy * 0.3).toFixed(2)})`);

    const br = clamp(p.brow.v, -0.6, 1.4);
    this.el.browL.setAttribute("transform", `translate(0 ${(-br * 5).toFixed(2)}) rotate(${(-br * 3).toFixed(2)} 168 212)`);
    this.el.browR.setAttribute("transform", `translate(0 ${(-br * 5).toFixed(2)}) rotate(${(br * 3).toFixed(2)} 236 212)`);
    const sm = clamp(p.smile.v, 0, 1);
    for (const [id, cx, open] of [["eyeL", 169, eyeL], ["eyeR", 235, eyeR]])
      this.el[id].setAttribute("transform", `translate(${p.lookX.v.toFixed(2)} ${p.lookY.v.toFixed(2)}) translate(${cx} 249) scale(1 ${Math.max(0.08, open * (1 - sm * 0.12)).toFixed(3)}) translate(${-cx} -249)`);

    // 입
    const o = clamp(p.mOpen.v, 0, 1), wd = clamp(p.mWide.v, 0, 1);
    const mx = 202, my = 297, w = lerp(8.5, 19, wd) * (1 - o * 0.12), up = sm * 4 * (1 - o * 0.5);
    if (o < 0.06) {
      this.el.mouthIn.setAttribute("d", ""); this.el.mouthClip.setAttribute("d", "");
      this.el.mouthLine.setAttribute("d", `M${mx - w} ${my - up} Q${mx} ${my + 3 + sm * 5} ${mx + w} ${my - up}`);
      this.el.teeth.setAttribute("opacity", 0); this.el.tongue.setAttribute("opacity", 0);
    } else {
      const top = my - 2 - o * 3, bot = my + 3 + o * lerp(17, 13, wd);
      const d = `M${mx - w} ${my - up * 0.6} Q${mx} ${top - lerp(5, 2, wd)} ${mx + w} ${my - up * 0.6} Q${mx + w * 0.7} ${bot} ${mx} ${bot} Q${mx - w * 0.7} ${bot} ${mx - w} ${my - up * 0.6} Z`;
      this.el.mouthIn.setAttribute("d", d); this.el.mouthClip.setAttribute("d", d); this.el.mouthLine.setAttribute("d", "");
      this.el.teeth.setAttribute("opacity", clamp((o - 0.25) * 2.5, 0, 1) * lerp(0.35, 1, wd)); this.el.teeth.setAttribute("y", top + 1);
      this.el.tongue.setAttribute("opacity", clamp((o - 0.35) * 2, 0, 0.95)); this.el.tongue.setAttribute("cy", bot - 2);
    }

    // 팔: 화면 왼쪽 팔(L)은 바깥이 +, 오른쪽 팔(R)은 바깥이 −
    const idleArm = Math.sin(t * 1.1) * 1.2;
    const armT = (side, sgn, sx) => {
      const bt = side === "L" ? beatL : beatR;
      const s = p[side + "s"].v + idleArm + bt * 0.12, e = p[side + "e"].v + bt + (side === "R" ? wave : 0);
      this.el["arm" + side].setAttribute("transform", `translate(${sx} 372)`);
      this.el["arm" + side + "_u"].setAttribute("transform", `rotate(${(sgn * s).toFixed(2)})`);
      this.el["arm" + side + "_f"].setAttribute("transform", `translate(0 80) rotate(${(sgn * e).toFixed(2)})`);
      this.fg[side].forEach((f, i) => { const len = lerp(9, 25, Math.min(1, this.fingers[side][i] + bt / 90)); f.setAttribute("height", len.toFixed(1)); });
    };
    armT("L", 1, 124); armT("R", -1, 276);
    this.el.shadow.setAttribute("rx", (128 - bow * 8 + sq * 3).toFixed(1));
    requestAnimationFrame(this._tick);
  }
}
