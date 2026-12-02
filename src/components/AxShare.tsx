import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AX_SHARE } from "@/lib/ax-track";
import { getLocalUser } from "@/integrations/supabase/demo";
import { isAxLabAdminViewer } from "@/lib/ax-lab";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { TrackChip } from "@/components/AxTrackGallery";
import poster from "@/assets/ax-share-poster.jpg";
import {
  Car, Lightbulb, ArrowUpRight, Lock, Eye, EyeOff, Rocket, Settings2, Layers, TrendingUp, Trophy, Gift, Crown,
} from "lucide-react";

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
