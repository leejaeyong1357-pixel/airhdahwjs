import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { trackList } from "@/lib/ax-track.functions";
import { AX_SHARE, TRACKS, TRACK_KEYS, daysToDeadline, type TrackKey } from "@/lib/ax-track";
import { getLocalUser } from "@/integrations/supabase/demo";
import { isAxLabAdminViewer } from "@/lib/ax-lab";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { TrackChip } from "@/components/AxTrackGallery";
import poster from "@/assets/ax-share-poster.jpg";
import {
  CalendarDays, Presentation, MapPin, Car, Lightbulb, ArrowUpRight, Check, FileImage, Lock, Eye, EyeOff,
  Rocket, Settings2, Layers, TrendingUp, Trophy, Gift, Crown, Send, ChevronRight, ClipboardList,
} from "lucide-react";

const ICON: Record<TrackKey, any> = { ax: Car, idea: Lightbulb };

/** 마감까지 남은 날 이름표 */
function DDay({ open }: { open: boolean }) {
  const d = daysToDeadline();
  const label = !open ? "접수 마감" : d > 0 ? `D-${d}` : d === 0 ? "오늘 마감" : "접수 중";
  return (
    <span className={`rounded-full px-2.5 py-1 text-[12px] font-black tabular-nums ${open ? "bg-amber-400 text-[#3b2a00]" : "bg-white/15 text-white/80"}`}>
      {label}
    </span>
  );
}

/**
 * 대시보드 맨 위 — 2026 AX 혁신사례 공유회 안내와 Track 신청.
 * 들어오자마자 두 트랙 중 하나를 골라 제출할 수 있다 (1인 1트랙).
 */
export function AxShareHero() {
  const listFn = useServerFn(trackList);
  const { data } = useQuery({ queryKey: ["track", "list"], queryFn: () => listFn() });
  const [posterOpen, setPosterOpen] = useState(false);
  const open = data?.open ?? true;
  const my = data?.myEntry ?? null;
  const counts = data?.counts ?? { total: 0, ax: 0, idea: 0 };

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <section className="relative overflow-hidden rounded-3xl bg-[linear-gradient(120deg,#061a3a_0%,#0b2f66_48%,#0c56b0_100%)] text-white shadow-[0_20px_60px_-30px_rgba(8,40,96,.7)]">
        {/* 배경: 빛줄기와 격자 */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -right-24 -top-40 h-[420px] w-[420px] rounded-full bg-sky-400/25 blur-3xl" />
          <div className="absolute -bottom-40 left-1/3 h-[360px] w-[360px] rounded-full bg-blue-500/25 blur-3xl" />
          <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:44px_44px]" />
          <div className="absolute right-0 top-0 h-px w-2/3 bg-gradient-to-l from-sky-300/70 to-transparent" />
        </div>

        <div className="relative grid gap-8 px-6 py-8 sm:px-10 sm:py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:items-center">
          {/* 왼쪽: 제목 · 일정 */}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/10 px-3 py-1 text-[12px] font-bold tracking-wide text-sky-100 ring-1 ring-white/15">{AX_SHARE.slogan}</span>
              <DDay open={open} />
            </div>
            <h1 className="mt-4 text-[34px] font-black leading-[1.15] tracking-tight sm:text-[44px]">
              2026 테크젠
              <br />
              <span className="bg-gradient-to-r from-sky-300 to-white bg-clip-text text-transparent">AX 혁신사례 공유회</span>
            </h1>
            <p className="mt-2 text-[15px] font-bold text-sky-200">Powered by AI, Driven by Innovation</p>
            <p className="mt-4 border-l-2 border-sky-300/70 pl-3 text-[15px] leading-relaxed text-white/85">
              작은 아이디어가 만드는 큰 변화,
              <br />
              여러분의 AX 사례를 기다립니다.
            </p>

            <dl className="mt-6 grid gap-2.5 sm:grid-cols-3">
              <Info icon={CalendarDays} label="접수 마감" value={AX_SHARE.deadlineLabel} />
              <Info icon={Presentation} label="발표일" value={AX_SHARE.presentLabel} />
              <Info icon={MapPin} label="장소" value={AX_SHARE.place} />
            </dl>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              {my ? (
                <Link to="/ax-lab/track" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-[15px] font-black text-[#0b2f66] transition hover:bg-sky-50">
                  {open ? "내 제출 확인 · 수정" : "내 제출 확인"} <ArrowUpRight className="h-4 w-4" />
                </Link>
              ) : open ? (
                <Link to="/ax-lab/track" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-[15px] font-black text-[#0b2f66] transition hover:bg-sky-50">
                  <Send className="h-4 w-4" /> Track 제출하기
                </Link>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-[15px] font-bold text-white/80 ring-1 ring-white/15">접수가 마감되었습니다</span>
              )}
              <button type="button" onClick={() => setPosterOpen(true)} className="inline-flex items-center gap-2 rounded-xl px-4 py-3 text-[14px] font-bold text-white/90 ring-1 ring-white/25 transition hover:bg-white/10">
                <FileImage className="h-4 w-4" /> 포스터 보기
              </button>
              {data?.canManage && (
                <Link to="/ax-lab/track-status" className="inline-flex items-center gap-2 rounded-xl px-4 py-3 text-[14px] font-bold text-amber-200 ring-1 ring-amber-200/40 transition hover:bg-amber-200/10">
                  <ClipboardList className="h-4 w-4" /> 접수 현황 (협의체)
                </Link>
              )}
            </div>
          </div>

          {/* 오른쪽: 트랙 두 개 */}
          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[14px] font-black">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-sky-400 text-[#06203f]"><Check className="h-3 w-3" strokeWidth={4} /></span>
                참여 트랙 <span className="font-bold text-sky-200">· 택 1 (중복 지원 불가)</span>
              </div>
              <div className="text-[12.5px] font-bold text-white/70">현재 접수 <b className="text-[15px] tabular-nums text-white">{counts.total}</b>건</div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {TRACK_KEYS.map((k) => (
                <TrackCard key={k} track={k} count={counts[k]} open={open} my={my} />
              ))}
            </div>
            <p className="mt-3 text-[12.5px] leading-relaxed text-white/70">
              모든 트랙은 <b className="text-white">시연 가능한 수준</b>으로 나와야 합니다. 고도화 신청 · 보안 심사 · SaaS 등록 없이 <b className="text-white">Track만 제출</b>하면 됩니다.
            </p>
          </div>
        </div>
      </section>

      <AxShareGuide />
      <AxSharePosterDialog open={posterOpen} onOpenChange={setPosterOpen} />
    </div>
  );
}

function Info({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.08] px-3.5 py-2.5 ring-1 ring-white/10 backdrop-blur">
      <Icon className="h-[18px] w-[18px] shrink-0 text-sky-300" />
      <div className="min-w-0">
        <dt className="text-[11px] font-bold text-white/60">{label}</dt>
        <dd className="break-keep text-[13.5px] font-black leading-tight text-white">{value}</dd>
      </div>
    </div>
  );
}

function TrackCard({ track, count, open, my }: { track: TrackKey; count: number; open: boolean; my: { id: string; track: TrackKey; title: string } | null }) {
  const t = TRACKS[track], Icon = ICON[track];
  const mine = my?.track === track;
  return (
    <div className={`flex flex-col rounded-2xl bg-white p-4 text-slate-900 shadow-lg ${mine ? "ring-2 ring-amber-400" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[14px] font-black ${t.chip}`}>
          <Icon className="h-4 w-4" /> {t.name}
        </span>
        <span className="text-[12px] font-bold text-slate-400">{t.picks}명 선발</span>
      </div>
      <p className="mt-3 flex-1 break-keep text-[13.5px] leading-relaxed text-slate-600">{t.summary}</p>
      <div className="mt-3 flex items-center justify-between text-[12px]">
        <span className="font-bold text-slate-400">접수 <b className={`text-[15px] tabular-nums ${t.text}`}>{count}</b>건</span>
        {mine && <span className="rounded-full bg-amber-100 px-2 py-0.5 font-black text-amber-700">내가 제출한 트랙</span>}
      </div>
      {mine ? (
        <Link to="/ax-lab/track" className={`mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-[14px] font-bold text-white transition ${t.solid}`}>
          {open ? "제출 내용 수정" : "제출 내용 보기"} <ChevronRight className="h-4 w-4" />
        </Link>
      ) : my ? (
        <div className="mt-3 rounded-xl bg-slate-100 px-4 py-2.5 text-center text-[13px] font-bold text-slate-400">1인 1트랙 · 이미 제출함</div>
      ) : open ? (
        <Link to="/ax-lab/track" search={{ track }} className={`mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-[14px] font-bold text-white transition ${t.solid}`}>
          이 트랙으로 제출 <ChevronRight className="h-4 w-4" />
        </Link>
      ) : (
        <div className="mt-3 rounded-xl bg-slate-100 px-4 py-2.5 text-center text-[13px] font-bold text-slate-400">접수 마감</div>
      )}
    </div>
  );
}

/** 한눈에 보는 공유회 — 평가 절차 · 평가 기준 · 포상 */
export function AxShareGuide() {
  return (
    <section className="grid gap-4 lg:grid-cols-3">
      <Card icon={Settings2} title="평가 절차">
        <ol className="space-y-2.5">
          <Step n="1차" title="전 과제 접수 및 요건 검토" sub="AX 협의체 전체 선발" />
          <Step n="2차" title="임원 평가 발표" sub="최종 1명 왕중왕 선정" />
        </ol>
        <p className="mt-3 rounded-lg bg-[#f6f8fb] px-3 py-2 text-[12.5px] leading-relaxed text-slate-500">
          제출 방법: AutoWay › 나의 메뉴 › AX Hub › <b className="text-blue-600">Track 제출</b>
        </p>
      </Card>

      <Card icon={TrendingUp} title="평가 기준">
        <div className="grid grid-cols-2 gap-2">
          <Crit icon={Rocket} name="혁신성" sub="새로운 시도와 차별화된 접근" />
          <Crit icon={Settings2} name="활용성" sub="실무 적용 가능성 및 확산 용이성" />
          <Crit icon={Layers} name="완성도" sub="구현 수준, 기술적 완성도" />
          <Crit icon={TrendingUp} name="효과성" sub="업무 개선, 생산성, 품질 등 정량 · 정성 효과" />
        </div>
      </Card>

      <Card icon={Trophy} title="선정 및 포상">
        <ul className="space-y-2">
          <Prize icon={Car} tone="bg-[#eef3fb] text-[#12315c]" name="AX Track · 5명" prize="AI Glass 각 1개" />
          <Prize icon={Crown} tone="bg-amber-50 text-amber-600" name="왕중왕 · 1명" prize="AI Glass 1개 + 한화리조트 숙박권 2박" sub="AX Track 5명 중 최종 발표 평가로 선정" />
          <Prize icon={Lightbulb} tone="bg-sky-50 text-sky-600" name="Idea Track · 1명" prize="30만원" />
        </ul>
        <p className="mt-3 flex items-center gap-2 rounded-lg bg-[#f6f8fb] px-3 py-2 text-[12.5px] font-bold text-slate-600">
          <Gift className="h-4 w-4 text-blue-600" /> 모든 참가자에게는 소정의 상품이 있습니다.
        </p>
      </Card>
    </section>
  );
}

function Card({ icon: Icon, title, children }: { icon: any; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#e9ecf2] bg-white p-5">
      <div className="mb-3.5 flex items-center gap-2 text-[15px] font-black text-[#12315c]">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#eef4ff] text-blue-600"><Icon className="h-4 w-4" /></span>
        {title}
      </div>
      {children}
    </div>
  );
}
function Step({ n, title, sub }: { n: string; title: string; sub: string }) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-[#f3f7fd] px-3 py-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-600 text-[12px] font-black text-white">{n}</span>
      <div>
        <div className="text-[13.5px] font-black text-slate-900">{title}</div>
        <div className="text-[12px] text-slate-500">({sub})</div>
      </div>
    </li>
  );
}
function Crit({ icon: Icon, name, sub }: { icon: any; name: string; sub: string }) {
  return (
    <div className="rounded-xl border border-[#eef1f6] px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[13.5px] font-black text-[#12315c]"><Icon className="h-4 w-4 text-blue-600" /> {name}</div>
      <div className="mt-1 break-keep text-[11.5px] leading-snug text-slate-500">{sub}</div>
    </div>
  );
}
function Prize({ icon: Icon, tone, name, prize, sub }: { icon: any; tone: string; name: string; prize: string; sub?: string }) {
  return (
    <li className="flex items-center gap-3">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tone}`}><Icon className="h-[18px] w-[18px]" /></span>
      <div className="min-w-0">
        <div className="text-[12px] font-bold text-slate-400">{name}</div>
        <div className="break-keep text-[13.5px] font-black leading-snug text-slate-900">{prize}</div>
        {sub && <div className="text-[11.5px] text-slate-400">{sub}</div>}
      </div>
    </li>
  );
}

/** 포스터 원본 보기 */
export function AxSharePosterDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto p-0">
        <DialogTitle className="sr-only">{AX_SHARE.title} 포스터</DialogTitle>
        <img src={poster} alt={`${AX_SHARE.title} 포스터`} className="block h-auto w-full" />
      </DialogContent>
    </Dialog>
  );
}

/**
 * 잠시 닫아 둔 영역 — 내용은 살짝 흐리게 보이고 누를 수 없다. 가운데에 "오픈 예정" 안내가 뜬다.
 * AX협의체 · 관리자는 [미리 보기]로 흐림을 걷고 평소처럼 쓸 수 있다.
 */
export function ComingSoon({ title, when, note, clip, children }: {
  title: string; when: string; note?: string;
  /** 흐리게 보여줄 높이(px). 넘치는 부분은 아래로 사라지듯 잘린다. 없으면 전부 보여준다 */
  clip?: number;
  children: React.ReactNode;
}) {
  const [canManage, setCanManage] = useState(false);
  const [revealed, setRevealed] = useState(false);
  // 로그인 정보는 브라우저에만 있으므로 마운트 뒤에 읽는다
  useEffect(() => {
    const u = getLocalUser();
    setCanManage(isAxLabAdminViewer(u?.empNo) || !!u?.roles?.includes("admin"));
  }, []);

  if (revealed) {
    return (
      <div>
        <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] font-bold text-amber-800">
          <span className="flex items-center gap-2"><Eye className="h-4 w-4" /> 관리자 미리 보기 중 — 구성원에게는 "{title} · {when}"으로 흐리게 보입니다.</span>
          <button type="button" onClick={() => setRevealed(false)} className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[12px] font-bold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100">
            <EyeOff className="h-3.5 w-3.5" /> 다시 가리기
          </button>
        </div>
        {children}
      </div>
    );
  }
  return (
    <div className="relative isolate overflow-hidden rounded-2xl" style={clip ? { maxHeight: clip } : undefined}>
      <div inert aria-hidden className="pointer-events-none select-none opacity-70 blur-[3px] saturate-[.6]">
        {children}
      </div>
      <div className="absolute inset-0 z-10 bg-white/35" />
      {clip && <div className="absolute inset-x-0 bottom-0 z-10 h-40 bg-gradient-to-b from-transparent to-[#f6f7f9]" />}
      <div className="absolute inset-x-0 top-0 z-20 flex justify-center px-4 pt-14">
        <div className="w-full max-w-md rounded-2xl border border-[#dfe6f1] bg-white/95 px-7 py-6 text-center shadow-[0_18px_50px_-20px_rgba(18,49,92,.45)] backdrop-blur">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-[#eef4ff] text-blue-600"><Lock className="h-5 w-5" /></div>
          <div className="mt-3 text-[13px] font-black tracking-wide text-blue-600">{title}</div>
          <div className="mt-1 text-[24px] font-black tracking-tight text-[#12315c]">{when}</div>
          {note && <p className="mt-2 break-keep text-[13.5px] leading-relaxed text-slate-500">{note}</p>}
          <Link to="/ax-lab/track" className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-[13.5px] font-bold text-white transition hover:bg-blue-700">
            지금은 Track 제출 <ArrowUpRight className="h-4 w-4" />
          </Link>
          {canManage && (
            <button type="button" onClick={() => setRevealed(true)} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12.5px] font-bold text-slate-400 hover:text-slate-700">
              <Eye className="h-3.5 w-3.5" /> 관리자 미리 보기
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export { TrackChip };
