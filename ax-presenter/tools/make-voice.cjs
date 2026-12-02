// 대본(script.json)의 각 줄을 음성 파일로 만들어 voice/ 폴더에 넣는다.
// 이렇게 만들어 둔 파일은 한국어 음성이 설치되지 않은 PC에서도 그대로 재생된다.
//
//   node tools/make-voice.cjs            (목소리 번호 기본 6)
//   node tools/make-voice.cjs --sid 0    (다른 목소리, 0~9)
//
// 필요한 것 (음성_만들기.cmd 가 자동으로 준비한다)
//   - sherpa-onnx-node  : 음성 합성 실행기
//   - Supertonic 3 모델 : tools/model/ 아래 (또는 환경 변수 AXP_TTS_MODEL 로 폴더 지정)
// 선택: AXP_ASR_DIR 에 한국어 받아쓰기 모델 폴더를 주면, 여러 번 만들어 대본과 가장 잘 맞는 것을 고른다.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "voice");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SID = Number(arg("--sid", "6")), SPEED = Number(arg("--speed", "0.92")), TRIES = Number(arg("--tries", process.env.AXP_ASR_DIR ? "6" : "1"));
const STEP = 0.02; // 소리 크기를 재는 간격(초)

function findModel() {
  const dirs = [process.env.AXP_TTS_MODEL, path.join(__dirname, "model")].filter(Boolean);
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    if (fs.existsSync(path.join(d, "tts.json"))) return d;
    for (const s of fs.readdirSync(d)) if (fs.existsSync(path.join(d, s, "tts.json"))) return path.join(d, s);
  }
  throw new Error("음성 모델이 없습니다. 음성_만들기.cmd 로 실행하세요.");
}
const pick = (dir, re) => { const f = fs.readdirSync(dir).find(n => re.test(n)); if (!f) throw new Error("모델 파일이 빠졌습니다: " + re); return path.join(dir, f); };

// 대본과 받아쓴 글을 견줄 때: 띄어쓰기·문장부호를 빼고, 숫자·영문 표기를 소리 나는 대로 맞춘다
const norm = s => s.replace(/30/g, "삼십").replace(/ai/gi, "에이아이").replace(/의/g, "에").replace(/[^가-힣]/g, "");
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/** 앞뒤의 조용한 부분을 잘라 내고 크기를 맞춘다 */
function tidy(x, sr) {
  let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  const th = peak * 0.02, pad = Math.round(sr * 0.04);
  let a = 0, b = x.length - 1;
  while (a < b && Math.abs(x[a]) < th) a++;
  while (b > a && Math.abs(x[b]) < th) b--;
  a = Math.max(0, a - pad); b = Math.min(x.length - 1, b + pad * 2);
  const y = x.slice(a, b + 1), g = peak > 0 ? 0.89 / peak : 1, fade = Math.round(sr * 0.008);
  for (let i = 0; i < y.length; i++) y[i] *= g * Math.min(1, i / fade, (y.length - 1 - i) / fade);
  return y;
}
/** 일정 간격의 소리 크기(0~9) — 화면에서 입을 여닫는 데 쓴다 */
function envelope(x, sr) {
  const n = Math.round(sr * STEP), rms = [];
  for (let o = 0; o < x.length; o += n) { let e = 0, c = 0; for (let i = o; i < Math.min(x.length, o + n); i++) { e += x[i] * x[i]; c++; } rms.push(Math.sqrt(e / c)); }
  const top = [...rms].sort((p, q) => p - q)[Math.floor(rms.length * 0.95)] || 1;
  return rms.map(v => Math.min(9, Math.round(Math.sqrt(v / top) * 9))).join("");
}
function wav(x, sr) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
  return b;
}

function main() {
  const sherpa = require("sherpa-onnx-node");
  const M = findModel();
  const tts = new sherpa.OfflineTts({
    model: {
      supertonic: {
        durationPredictor: pick(M, /^duration_predictor.*\.onnx$/), textEncoder: pick(M, /^text_encoder.*\.onnx$/),
        vectorEstimator: pick(M, /^vector_estimator.*\.onnx$/), vocoder: pick(M, /^vocoder.*\.onnx$/),
        ttsJson: path.join(M, "tts.json"), unicodeIndexer: path.join(M, "unicode_indexer.bin"), voiceStyle: path.join(M, "voice.bin"),
      }, numThreads: 2, provider: "cpu",
    }, maxNumSentences: 1,
  });
  let hear = null;
  if (process.env.AXP_ASR_DIR) {
    const A = process.env.AXP_ASR_DIR;
    const rec = new sherpa.OfflineRecognizer({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { transducer: { encoder: pick(A, /^encoder.*int8\.onnx$/), decoder: pick(A, /^decoder.*int8\.onnx$/), joiner: pick(A, /^joiner.*int8\.onnx$/) }, tokens: path.join(A, "tokens.txt"), numThreads: 2, provider: "cpu" } });
    hear = (samples, sampleRate) => { const s = rec.createStream(); s.acceptWaveform({ samples, sampleRate }); rec.decode(s); return rec.getResult(s).text; };
  }
  const script = JSON.parse(fs.readFileSync(path.join(ROOT, "script.json"), "utf8"));
  const mp3 = spawnSync("ffmpeg", ["-version"]).status === 0; // ffmpeg 이 있으면 용량이 작은 mp3, 없으면 wav
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const lines = []; let total = 0;
  script.lines.forEach((line, i) => {
    const say = line.say || line.text;
    let best = null;
    for (let k = 0; k < TRIES; k++) {
      const a = tts.generate({ text: say, generationConfig: { sid: SID, speed: SPEED, numSteps: 12, extra: { lang: "ko" } } });
      const heard = hear ? hear(a.samples, a.sampleRate) : "", miss = hear ? distance(norm(say), norm(heard)) : 0;
      if (!best || miss < best.miss) best = { samples: Float32Array.from(a.samples), sr: a.sampleRate, heard, miss };
      if (miss === 0) break;
    }
    const x = tidy(best.samples, best.sr), dur = x.length / best.sr, base = String(i + 1).padStart(2, "0");
    const wavFile = path.join(OUT, base + ".wav"); fs.writeFileSync(wavFile, wav(x, best.sr));
    let file = base + ".wav";
    if (mp3 && spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wavFile, "-ac", "1", "-codec:a", "libmp3lame", "-b:a", "96k", path.join(OUT, base + ".mp3")]).status === 0) { fs.rmSync(wavFile); file = base + ".mp3"; }
    lines.push({ say, file, dur: +dur.toFixed(3), env: envelope(x, best.sr) });
    total += dur;
    console.log(`${base}  ${dur.toFixed(2)}초  ${say}` + (hear ? `\n    들린 대로: ${best.heard}${best.miss ? `  (글자 ${best.miss}개 다름)` : ""}` : ""));
  });
  fs.writeFileSync(path.join(OUT, "voice.json"), JSON.stringify({ voice: `Supertonic 3 · 목소리 ${SID}`, step: STEP, lines }, null, 1));
  console.log(`\n${lines.length}줄, 소리 길이 합계 ${total.toFixed(1)}초 → ${OUT}`);
}
if (require.main === module) main();
module.exports = { norm, distance, tidy, envelope };
