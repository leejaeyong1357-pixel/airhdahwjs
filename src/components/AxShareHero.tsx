// 대시보드 맨 위 — 2026 AX 혁신사례 공유회 (정밀 설계 + 유리 질감 디자인)
// 움직임: 배경 물결이 천천히 흐르고, 유리 블록 · 전구가 떠다니고, 게이지가 차오르고, 마감 시계가 1초마다 줄어든다.
// 마우스를 움직이면 물결과 유리 오브젝트가 살짝 따라온다. "동작 줄이기"를 켠 PC에서는 움직이지 않는다.
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { trackList } from "@/lib/ax-track.functions";
import { AX_SHARE, TRACKS, type TrackKey } from "@/lib/ax-track";
import { AxSharePosterDialog } from "@/components/AxShare";
import { CalendarDays, CirclePlay, MapPin, ArrowRight, FileImage, ClipboardList } from "lucide-react";

const FONT = { fontFamily: '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif' } as const;
const p2 = (n: number) => String(n).padStart(2, "0");
const RECEIPT_START = "2026-12-01T00:00:00+09:00"; // 게이지 시작점 (접수 시작일)

function useCountdown() {
  const end = new Date(AX_SHARE.deadline).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((end - now) / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60, now };
}
function useCountUp(target: number, ms = 1200) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0; const t0 = performance.now(), from = 0;
    const step = (t: number) => { const k = Math.min(1, (t - t0) / ms); setV(Math.round(from + (target - from) * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}
/** 마우스 위치(-1~1)를 CSS 변수 --mx --my 로 내려 준다 (부드럽게 따라옴) */
function useParallax(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia("(pointer: coarse)").matches) return;
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const onMove = (e: PointerEvent) => { const r = el.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width) * 2 - 1; ty = ((e.clientY - r.top) / r.height) * 2 - 1; };
    const onLeave = () => { tx = 0; ty = 0; };
    const tick = () => { x += (tx - x) * 0.06; y += (ty - y) * 0.06; el.style.setProperty("--mx", x.toFixed(3)); el.style.setProperty("--my", y.toFixed(3)); raf = requestAnimationFrame(tick); };
    el.addEventListener("pointermove", onMove); el.addEventListener("pointerleave", onLeave); raf = requestAnimationFrame(tick);
    return () => { el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerleave", onLeave); cancelAnimationFrame(raf); };
  }, [ref]);
}

export function AxShareHero() {
  const listFn = useServerFn(trackList);
  const { data } = useQuery({ queryKey: ["track", "list"], queryFn: () => listFn() });
  const counts = data?.counts ?? { total: 0, ax: 0, idea: 0 };
  const my = data?.myEntry ?? null, open = data?.open ?? true;
  const c = useCountdown();
  const total = useCountUp(counts.total);
  const [posterOpen, setPosterOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useParallax(ref);

  const start = new Date(RECEIPT_START).getTime(), end = new Date(AX_SHARE.deadline).getTime();
  const pct = Math.min(1, Math.max(0, (c.now - start) / (end - start)));

  return (
    <section ref={ref} style={FONT} className="axh relative mx-auto max-w-[1180px] overflow-hidden rounded-[28px] border border-[#e3e9f3] bg-white text-[#0b1d3a] shadow-[0_30px_80px_-50px_rgba(18,49,110,.45)]">
      <Ribbons />

      <div className="relative grid gap-8 px-6 pb-8 pt-9 sm:px-12 sm:pb-10 sm:pt-11 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-6">
        {/* 왼쪽 */}
        <div className="min-w-0">
          <div className="axh-in flex items-center gap-3 font-mono text-[12px] tracking-wide text-slate-500" style={{ animationDelay: "0ms" }}>
            <span className="h-2.5 w-2.5 bg-[#ed1c24]" /> TZ-AX-2026 <span className="h-px w-10 bg-slate-300" /> REV.12
          </div>
          <h1 className="axh-in mt-5 text-[40px] font-extrabold leading-[1.1] tracking-[-0.045em] sm:text-[60px]" style={{ animationDelay: "80ms" }}>
            2026 테크젠
            <br />
            <span className="text-[#0a3fa6]">AX 혁신사례</span> 공유회
          </h1>
          <div className="axh-bar mt-5 h-[3px] w-12 rounded-full bg-[#0a3fa6]" />
          <p className="axh-in mt-5 max-w-[470px] break-keep text-[15.5px] leading-[1.7] text-slate-600" style={{ animationDelay: "200ms" }}>
            AI로 바꾼 우리의 업무를 시연 가능한 사례로 보여주세요.
            <br className="hidden sm:block" /> 고도화 · 보안 심사 없이 Track만 제출하면 됩니다.
          </p>

          <dl className="axh-in mt-7 grid max-w-[640px] grid-cols-3 border-y border-[#d9e0ea] py-4" style={{ animationDelay: "280ms" }}>
            <Spec icon={CalendarDays} label="DEADLINE" value="12.15" sub="TUE" />
            <Spec icon={CirclePlay} label="PRESENT" value="12.22" sub="TUE 10:00" divider />
            <Spec icon={MapPin} label="VENUE" value="2F" sub="대회의실" divider />
          </dl>

          <div className="axh-in mt-7 grid max-w-[640px] gap-4 sm:grid-cols-2" style={{ animationDelay: "360ms" }}>
            <TrackCard k="ax" n={1} dark count={counts.ax} my={my} open={open} />
            <TrackCard k="idea" n={2} count={counts.idea} my={my} open={open} />
          </div>
        </div>

        {/* 오른쪽: 게이지 */}
        <div className="axh-in flex flex-col items-center justify-center lg:pb-16" style={{ animationDelay: "240ms" }}>
          <Gauge pct={pct} total={total} ax={counts.ax} idea={counts.idea} />
          <div className="mt-3 text-[13px] font-medium text-slate-500">접수 기간 {Math.round(pct * 100)}% 경과</div>
          <div className="mt-2.5 flex items-center gap-2 tabular-nums">
            <span className="rounded-md bg-[#0b1d3a] px-2.5 py-1 font-mono text-[15px] font-bold text-white">D-{c.d}</span>
            <span className="font-mono text-[19px] font-bold tracking-tight">{p2(c.h)}:{p2(c.m)}:<span key={c.s} className="axh-tick inline-block">{p2(c.s)}</span></span>
            <span className="text-[13px] text-slate-500">마감까지</span>
          </div>
          <div className="mt-5 flex items-center gap-3 text-[12.5px] font-semibold text-slate-500">
            <button type="button" onClick={() => setPosterOpen(true)} className="inline-flex items-center gap-1 hover:text-[#0a3fa6]"><FileImage className="h-3.5 w-3.5" /> 포스터 보기</button>
            {data?.canManage && (
              <Link to="/ax-lab/track-status" className="inline-flex items-center gap-1 hover:text-[#0a3fa6]"><ClipboardList className="h-3.5 w-3.5" /> 접수 현황</Link>
            )}
          </div>
        </div>
      </div>

      <AxSharePosterDialog open={posterOpen} onOpenChange={setPosterOpen} />
      <style>{CSS}</style>
    </section>
  );
}

function Spec({ icon: Icon, label, value, sub, divider }: { icon: any; label: string; value: string; sub: string; divider?: boolean }) {
  return (
    <div className={`flex min-w-0 items-start gap-2.5 sm:gap-3.5 ${divider ? "border-l border-[#e3e8f0] pl-3 sm:pl-6" : ""}`}>
      <span className="mt-0.5 hidden h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#eef3fc] text-[#0a3fa6] sm:grid"><Icon className="h-[18px] w-[18px]" /></span>
      <div className="min-w-0">
        <dt className="font-mono text-[10.5px] tracking-[0.14em] text-slate-400">{label}</dt>
        <dd className="text-[22px] font-extrabold leading-tight tracking-[-0.02em] tabular-nums sm:text-[26px]">{value}</dd>
        <dd className="text-[12px] text-slate-500">{sub}</dd>
      </div>
    </div>
  );
}

function TrackCard({ k, n, dark, count, my, open }: {
  k: TrackKey; n: number; dark?: boolean; count: number; open: boolean; my: { track: TrackKey } | null;
}) {
  const t = TRACKS[k], mine = my?.track === k, locked = !!my && !mine;
  const label = mine ? (open ? "내 제출 수정" : "내 제출 보기") : locked ? "이미 다른 트랙 제출" : open ? "제출하기" : "접수 마감";
  return (
    <Link
      to="/ax-lab/track" search={locked ? {} : { track: k }}
      className={`axh-card group relative block h-[136px] overflow-hidden rounded-2xl p-5 transition duration-300 hover:-translate-y-1 ${
        dark ? "bg-[linear-gradient(135deg,#0d2a5c_0%,#143a7a_60%,#1d4fa0_100%)] text-white shadow-[0_18px_40px_-20px_rgba(13,42,92,.8)]"
             : "border border-[#dfe6f1] bg-white/80 text-[#0b1d3a] shadow-[0_18px_40px_-28px_rgba(13,42,92,.5)] backdrop-blur"
      } ${mine ? "ring-2 ring-[#ed1c24] ring-offset-2" : ""}`}
    >
      {/* 카드 속 흐르는 곡선 */}
      <svg aria-hidden viewBox="0 0 300 140" preserveAspectRatio="none" className="axh-wave pointer-events-none absolute inset-0 h-full w-full">
        <path d="M120 140 C 190 120, 230 70, 300 30 L300 140 Z" fill={dark ? "rgba(255,255,255,.07)" : "rgba(10,63,166,.06)"} />
        <path d="M160 140 C 220 115, 255 85, 300 70" fill="none" stroke={dark ? "rgba(140,190,255,.45)" : "rgba(10,63,166,.18)"} strokeWidth="1.2" />
      </svg>
      <div className="relative flex items-start justify-between font-mono text-[11.5px] tracking-[0.12em]">
        <span className={dark ? "text-white/70" : "text-slate-500"}>TRACK 0{n}</span>
        <span className={dark ? "text-white/70" : "text-slate-500"} title={`지금 ${count}건 접수`}>{t.picks} SELECT</span>
      </div>
      <div className="relative mt-1 text-[24px] font-extrabold tracking-[-0.02em]">{t.name}</div>
      <div className={`relative mt-3 inline-flex items-center gap-1.5 text-[14.5px] font-bold ${dark ? "text-white" : locked ? "text-slate-400" : "text-[#0a3fa6]"}`}>
        {label} {!locked && <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />}
      </div>
      <div className="axh-obj pointer-events-none absolute -bottom-1 right-3 h-[104px] w-[118px]">
        {k === "ax" ? <GlassStack /> : <GlassBulb />}
      </div>
    </Link>
  );
}

/** 유리 블록 세 장이 겹쳐 떠 있는 모양 (AX Track) */
function GlassStack() {
  const layer = (y: number, i: number) => (
    // 위치(transform 속성)와 떠다니는 움직임(CSS)을 서로 다른 g 에 둬야 둘 다 먹는다
    <g key={i} transform={`translate(0 ${y})`}><g className="axh-layer" style={{ animationDelay: `${i * -0.9}s` }}>
      <path d="M59 8 L104 30 L59 52 L14 30 Z" fill="url(#gsTop)" stroke="rgba(255,255,255,.85)" strokeWidth="1" />
      <path d="M14 30 L59 52 L59 60 L14 38 Z" fill="url(#gsL)" />
      <path d="M104 30 L59 52 L59 60 L104 38 Z" fill="url(#gsR)" />
      <path d="M34 22 L59 10 L84 22" fill="none" stroke="rgba(255,255,255,.9)" strokeWidth="1.4" strokeLinecap="round" opacity=".7" />
    </g></g>
  );
  return (
    <svg viewBox="0 0 118 104" className="h-full w-full overflow-visible drop-shadow-[0_10px_18px_rgba(80,150,255,.45)]">
      <defs>
        <linearGradient id="gsTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e9f3ff" stopOpacity=".95" /><stop offset="1" stopColor="#7fb2ff" stopOpacity=".7" /></linearGradient>
        <linearGradient id="gsL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9cc4ff" stopOpacity=".85" /><stop offset="1" stopColor="#3f7fe6" stopOpacity=".75" /></linearGradient>
        <linearGradient id="gsR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6aa2ff" stopOpacity=".85" /><stop offset="1" stopColor="#2b62c9" stopOpacity=".8" /></linearGradient>
      </defs>
      <ellipse cx="59" cy="98" rx="40" ry="5" fill="rgba(60,130,255,.35)" className="axh-shadow" />
      {[40, 22, 4].map(layer)}
    </svg>
  );
}

/** 유리 전구 (Idea Track) — 안쪽 불빛이 천천히 숨 쉰다 */
function GlassBulb() {
  return (
    <svg viewBox="0 0 118 104" className="axh-bulb h-full w-full overflow-visible drop-shadow-[0_10px_16px_rgba(80,150,255,.35)]">
      <defs>
        <radialGradient id="gbGlass" cx=".38" cy=".32" r=".75"><stop offset="0" stopColor="#ffffff" stopOpacity=".98" /><stop offset=".55" stopColor="#d6e8ff" stopOpacity=".8" /><stop offset="1" stopColor="#8fbaf5" stopOpacity=".7" /></radialGradient>
        <radialGradient id="gbGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#bfe0ff" stopOpacity=".95" /><stop offset="1" stopColor="#bfe0ff" stopOpacity="0" /></radialGradient>
        <linearGradient id="gbBase" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c9d6ea" /><stop offset=".5" stopColor="#f4f8ff" /><stop offset="1" stopColor="#9fb3d1" /></linearGradient>
      </defs>
      <ellipse cx="59" cy="99" rx="26" ry="4" fill="rgba(60,130,255,.25)" className="axh-shadow" />
      <circle cx="59" cy="38" r="40" fill="url(#gbGlow)" className="axh-glow" />
      <path d="M59 6 C 37 6, 24 22, 24 39 C 24 52, 32 59, 38 66 C 42 71, 43 74, 43 79 L 75 79 C 75 74, 76 71, 80 66 C 86 59, 94 52, 94 39 C 94 22, 81 6, 59 6 Z" fill="url(#gbGlass)" stroke="rgba(255,255,255,.95)" strokeWidth="1.2" />
      <path d="M50 76 L50 54 C50 46, 54 44, 56 49 L59 56 L62 49 C64 44, 68 46, 68 54 L68 76" fill="none" stroke="rgba(70,130,230,.55)" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M36 30 C 39 20, 47 14, 56 13" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".85" />
      <rect x="43" y="79" width="32" height="6" rx="2" fill="url(#gbBase)" />
      <rect x="44" y="85" width="30" height="5" rx="2" fill="url(#gbBase)" />
      <rect x="46" y="90" width="26" height="4" rx="2" fill="url(#gbBase)" />
    </svg>
  );
}

/** 계기판 게이지 — 접수 기간이 지난 만큼 채워지고, 가운데에 접수 건수 */
function Gauge({ pct, total, ax, idea }: { pct: number; total: number; ax: number; idea: number }) {
  const R = 118, SWEEP = 270, L = 2 * Math.PI * R * (SWEEP / 360);
  const [drawn, setDrawn] = useState(0);
  useEffect(() => { const t = setTimeout(() => setDrawn(pct), 250); return () => clearTimeout(t); }, [pct]);
  const ang = (k: number) => ((135 + SWEEP * k) * Math.PI) / 180; // 왼쪽 아래(135°)에서 시계 방향
  const dot = { x: 150 + R * Math.cos(ang(drawn)), y: 150 + R * Math.sin(ang(drawn)) };
  return (
    <div className="relative h-[270px] w-[270px] sm:h-[300px] sm:w-[300px]">
      <svg viewBox="0 0 300 300" className="h-full w-full overflow-visible">
        <defs>
          <linearGradient id="ggArc" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#0a3fa6" /><stop offset="1" stopColor="#3b82f6" /></linearGradient>
        </defs>
        {Array.from({ length: 61 }).map((_, i) => {
          const k = i / 60, a = ang(k), major = i % 5 === 0, r1 = 146, r2 = major ? 136 : 141;
          return <line key={i} x1={150 + r1 * Math.cos(a)} y1={150 + r1 * Math.sin(a)} x2={150 + r2 * Math.cos(a)} y2={150 + r2 * Math.sin(a)}
            stroke={k <= drawn ? "#0b1d3a" : "#c9d3e1"} strokeWidth={major ? 2 : 1} style={{ transition: `stroke .3s ${k * 1.2}s` }} />;
        })}
        <circle cx="150" cy="150" r={R} fill="none" stroke="#edf1f7" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={`${L} 9999`} transform="rotate(135 150 150)" />
        <circle cx="150" cy="150" r={R} fill="none" stroke="url(#ggArc)" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={`${Math.max(0.001, L * drawn)} 9999`} transform="rotate(135 150 150)"
          style={{ transition: "stroke-dasharray 1.6s cubic-bezier(.2,.8,.2,1)" }} />
        <circle cx={dot.x} cy={dot.y} r="13" fill="#ed1c24" opacity=".18" className="axh-pulse" style={{ transformOrigin: `${dot.x}px ${dot.y}px`, transition: "cx 1.6s cubic-bezier(.2,.8,.2,1), cy 1.6s cubic-bezier(.2,.8,.2,1)" }} />
        <circle cx={dot.x} cy={dot.y} r="7.5" fill="#ed1c24" stroke="#fff" strokeWidth="2.5" style={{ transition: "cx 1.6s cubic-bezier(.2,.8,.2,1), cy 1.6s cubic-bezier(.2,.8,.2,1)" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="font-mono text-[11.5px] tracking-[0.2em] text-slate-500">SUBMITTED</div>
        <div className="text-[76px] font-extrabold leading-none tracking-[-0.05em] tabular-nums">{total}</div>
        <div className="mt-1.5 text-[14px] text-slate-500">AX {ax} · Idea {idea}</div>
      </div>
    </div>
  );
}

/** 배경의 유리 같은 파란 물결 — 천천히 흐르고 마우스를 살짝 따라온다 */
function Ribbons() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {/* 아주 옅은 설계도 격자 */}
      <div className="absolute inset-0 opacity-60 [background-image:linear-gradient(#f1f4f9_1px,transparent_1px),linear-gradient(90deg,#f1f4f9_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(ellipse_at_30%_20%,#000_0%,transparent_70%)]" />
      <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className="axh-rib absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="rbA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e3edff" stopOpacity=".2" /><stop offset=".4" stopColor="#a8c6ff" stopOpacity=".95" /><stop offset=".75" stopColor="#cfe0ff" stopOpacity=".6" /><stop offset="1" stopColor="#eef4ff" stopOpacity="0" /></linearGradient>
          <linearGradient id="rbD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity="0" /><stop offset=".5" stopColor="#dbe8ff" stopOpacity=".9" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" /></linearGradient>
          <linearGradient id="rbB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffffff" stopOpacity="0" /><stop offset=".5" stopColor="#ffffff" stopOpacity=".95" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" /></linearGradient>
          <linearGradient id="rbC" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#cfe0ff" stopOpacity="0" /><stop offset=".6" stopColor="#a9c6ff" stopOpacity=".55" /><stop offset="1" stopColor="#dce9ff" stopOpacity="0" /></linearGradient>
          <filter id="rbBlur" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="6" /></filter>
        </defs>
        {/* 오른쪽 위에서 흘러내리는 큰 물결 */}
        <g className="axh-rib1">
          <path d="M640 -40 C 820 30, 930 210, 1240 300 L 1240 140 C 1010 110, 900 0, 800 -40 Z" fill="url(#rbA)" filter="url(#rbBlur)" />
          <path d="M760 -40 C 900 40, 990 170, 1240 210 L 1240 170 C 1030 140, 940 30, 850 -40 Z" fill="url(#rbD)" opacity=".9" />
          <path d="M700 -40 C 860 40, 960 200, 1240 270" fill="none" stroke="url(#rbB)" strokeWidth="2.4" />
          <path d="M820 -40 C 950 50, 1030 150, 1240 180" fill="none" stroke="url(#rbB)" strokeWidth="1.4" />
        </g>
        {/* 오른쪽 아래 물결 */}
        <g className="axh-rib2">
          <path d="M560 760 C 800 630, 1000 590, 1240 440 L 1240 640 C 1040 700, 860 730, 680 760 Z" fill="url(#rbC)" filter="url(#rbBlur)" />
          <path d="M640 760 C 860 650, 1030 610, 1240 500" fill="none" stroke="url(#rbB)" strokeWidth="1.6" />
        </g>
        {/* 왼쪽 아래 옅은 물결 */}
        <g className="axh-rib3">
          <path d="M-40 640 C 120 600, 240 560, 360 470 L 360 520 C 250 600, 120 650, -40 700 Z" fill="url(#rbC)" opacity=".7" filter="url(#rbBlur)" />
        </g>
      </svg>
      {/* 물결 위를 지나가는 빛 */}
      <div className="axh-sheen absolute -inset-y-10 -left-1/3 w-1/3 rotate-12 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent)]" />
    </div>
  );
}

const CSS = `
.axh { --mx: 0; --my: 0; }
@keyframes axhIn { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes axhBar { from { width: 0; } to { width: 3rem; } }
@keyframes axhFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
@keyframes axhLayer { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3.5px); } }
@keyframes axhShadow { 0%,100% { transform: scaleX(1); opacity: 1; } 50% { transform: scaleX(.88); opacity: .7; } }
@keyframes axhGlow { 0%,100% { opacity: .55; } 50% { opacity: 1; } }
@keyframes axhPulse { 0% { transform: scale(.6); opacity: .35; } 100% { transform: scale(2.1); opacity: 0; } }
@keyframes axhRib1 { 0%,100% { transform: translate(0,0) rotate(0deg); } 50% { transform: translate(-26px,14px) rotate(-1.5deg); } }
@keyframes axhRib2 { 0%,100% { transform: translate(0,0); } 50% { transform: translate(30px,-16px); } }
@keyframes axhRib3 { 0%,100% { transform: translate(0,0); } 50% { transform: translate(18px,-10px); } }
@keyframes axhSheen { 0% { transform: translateX(0) rotate(12deg); } 100% { transform: translateX(520%) rotate(12deg); } }
@keyframes axhWave { 0%,100% { transform: translateX(0); } 50% { transform: translateX(-10px); } }
@keyframes axhTick { from { opacity: .25; } to { opacity: 1; } }
.axh-in { animation: axhIn .8s cubic-bezier(.2,.8,.2,1) both; }
.axh-bar { animation: axhBar .9s .35s cubic-bezier(.2,.8,.2,1) both; }
.axh-rib { transform: translate(calc(var(--mx) * -14px), calc(var(--my) * -10px)); }
.axh-rib1 { animation: axhRib1 14s ease-in-out infinite; transform-box: fill-box; }
.axh-rib2 { animation: axhRib2 17s ease-in-out infinite; }
.axh-rib3 { animation: axhRib3 19s ease-in-out infinite; }
.axh-sheen { animation: axhSheen 9s 1.5s ease-in-out infinite; }
.axh-obj { transform: translate(calc(var(--mx) * 6px), calc(var(--my) * 4px)); transition: transform .4s; }
.axh-card:hover .axh-obj { transform: translate(calc(var(--mx) * 6px), calc(var(--my) * 4px - 4px)) scale(1.05); }
.axh-layer { animation: axhLayer 3.6s ease-in-out infinite; transform-box: fill-box; }
.axh-bulb { animation: axhFloat 4.2s ease-in-out infinite; }
.axh-shadow { animation: axhShadow 4.2s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.axh-glow { animation: axhGlow 3s ease-in-out infinite; }
.axh-pulse { animation: axhPulse 2.2s ease-out infinite; }
.axh-wave { animation: axhWave 8s ease-in-out infinite; }
.axh-tick { animation: axhTick .35s ease-out; }
@media (prefers-reduced-motion: reduce) {
  .axh *, .axh { animation: none !important; transition: none !important; }
}
`;
