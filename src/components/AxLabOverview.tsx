import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { axGetOverview, axGetOrgBoard, axGetMyWorks } from "@/lib/ax-lab.functions";
import { AxSecurityGuideDialog } from "@/components/AxSecurityGuideDialog";
import { AxSaasCertificate, type SaasCertInfo } from "@/components/AxSaasCertificate";
import { AxProcessFlow } from "@/components/AxProcessFlow";
import { AxMyProgress } from "@/components/AxMyProgress";
import { AxOrgBoard } from "@/components/AxOrgBoard";
import { AxVideoSpotlight } from "@/components/AxVideoSpotlight";
import { AxWorksListDialog, AX_STAT_PICKS, type AxWorksPick } from "@/components/AxWorkDetailDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileText, TrendingUp, Send, CheckCircle2, Award, Info } from "lucide-react";
import { ComingSoon } from "@/components/AxShare";
import { AX_SHARE } from "@/lib/ax-track";

/**
 * AX 플랫폼 대시보드(고도화) — 메인페이지(/)와 /ax-lab 이 함께 쓴다.
 * 공유회 기간에는 고도화를 잠시 쉬므로 흐리게 덮어 "2027년 1월 오픈 예정"으로 보여준다.
 * (AX협의체 · 관리자는 [관리자 미리 보기]로 평소처럼 쓸 수 있다)
 */
export function AxLabOverview() {
  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="text-2xl font-black tracking-tight md:text-3xl">AX <span className="text-blue-600">고도화</span></h2>
        <span className="rounded-full bg-slate-900 px-3 py-1 text-[12px] font-black text-white">{AX_SHARE.advancementOpenLabel}</span>
      </div>
      <ComingSoon
        title="AX 고도화 · SaaS 인증"
        when={AX_SHARE.advancementOpenLabel}
        note="공유회 기간에는 고도화 신청을 잠시 쉬어갑니다. 지금은 복잡한 절차 없이 Track만 제출하면 됩니다."
        clip={620}
      >
        <AxLabDashboard />
      </ComingSoon>
    </div>
  );
}

function AxLabDashboard() {
  const overviewFn = useServerFn(axGetOverview);
  const boardFn = useServerFn(axGetOrgBoard);
  const myWorksFn = useServerFn(axGetMyWorks);

  const { data: overview } = useQuery({ queryKey: ["ax", "overview"], queryFn: () => overviewFn() });
  const { data: board = [] } = useQuery({ queryKey: ["ax", "board"], queryFn: () => boardFn() });
  const { data: myWorks } = useQuery({ queryKey: ["ax", "myWorks"], queryFn: () => myWorksFn() });

  const [pick, setPick] = useState<AxWorksPick | null>(null);
  const [security, setSecurity] = useState(false);
  const [cert, setCert] = useState(false);

  const myWorkRows = [
    ...(myWorks?.contestWork ? [myWorks.contestWork] : []),
    ...(myWorks?.newWorks ?? []),
  ];
  const me = {
    name: myWorks?.authorName ?? "",
    team: myWorks?.authorTeam ?? "",
    position: myWorks?.authorPosition ?? "",
    empNo: myWorks?.authorEmpNo ?? "",
  };
  // 흐름도의 [SaaS 인증 부여] 칸 — 내 인증서가 있으면 그걸 연다 (예시 이미지는 보여주지 않는다)
  const certWork = myWorkRows.find((w: any) => w.request?.saas?.number);
  const myCert: SaasCertInfo | null = certWork
    ? {
        number: certWork.request.saas.number, category: certWork.request.saas.category,
        issuedAt: certWork.request.saas.issuedAt, title: certWork.title,
        authorName: me.name, authorTeam: me.team, authorPosition: me.position, authorEmpNo: me.empNo,
      }
    : null;

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      {/* 통계 — 숫자를 누르면 목록 */}
      <section className="rounded-2xl border border-[#e9ecf2] bg-white px-2 py-3">
        <div className="grid grid-cols-2 gap-y-2 lg:grid-cols-4">
          <Stat icon={FileText} tone="blue" label="AX 작품" value={overview?.totalWorks ?? 0} onClick={() => setPick(AX_STAT_PICKS.total)} />
          <Stat icon={TrendingUp} tone="rose" label="고도화 대상" value={overview?.advancementTargetCount ?? 0} divider onClick={() => setPick(AX_STAT_PICKS.target)} />
          <Stat icon={Send} tone="blue" label="고도화 신청" value={overview?.requestedCount ?? 0} divider onClick={() => setPick(AX_STAT_PICKS.requested)} />
          <Stat icon={CheckCircle2} tone="emerald" label="SaaS 승인" value={overview?.saasApprovedCount ?? 0} divider onClick={() => setPick(AX_STAT_PICKS.approved)} />
        </div>
      </section>

      {/* 현황 표 + 영상 */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <AxOrgBoard board={board} />

        <AxVideoSpotlight />
      </div>

      {/* 절차 + 내 신청 현황 */}
      <AxProcessFlow onSecurity={() => setSecurity(true)} onCert={() => setCert(true)} />
      <AxMyProgress works={myWorkRows} me={me} />

      <AxWorksListDialog pick={pick} onClose={() => setPick(null)} />
      <AxSecurityGuideDialog open={security} onOpenChange={setSecurity} />
      {myCert ? (
        <AxSaasCertificate info={myCert} open={cert} onOpenChange={setCert} />
      ) : (
        <Dialog open={cert} onOpenChange={setCert}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-blue-600" /> 테크젠 공식 SaaS 인증서
              </DialogTitle>
            </DialogHeader>
            <p className="flex items-start gap-2 rounded-lg bg-[#f4f8ff] p-4 text-[13.5px] leading-relaxed text-slate-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              SaaS 승인 협의를 통과해 인증번호를 받으면, 번호 · 작품명 · 소속 · 성명이
              자동으로 채워진 인증서가 여기에 나옵니다.
            </p>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function Stat({ icon: Icon, tone, label, value, divider, onClick }: {
  icon: any; tone: "blue" | "rose" | "emerald"; label: string; value: number; divider?: boolean; onClick?: () => void;
}) {
  const tones = {
    blue: "bg-[#eef4ff] text-blue-600",
    rose: "bg-[#fdeef0] text-rose-500",
    emerald: "bg-[#e9f8f0] text-emerald-500",
  }[tone];
  return (
    <div className={`px-2 ${divider ? "lg:border-l lg:border-[#eef1f6]" : ""}`}>
      <button
        type="button"
        onClick={onClick}
        title={`${label} 목록 보기`}
        className="flex w-full items-center gap-3.5 rounded-xl px-4 py-2 text-left transition hover:bg-[#f5f8fc]"
      >
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tones}`}>
          <Icon className="h-[20px] w-[20px]" />
        </span>
        <div>
          <div className="text-[13.5px] font-bold text-slate-500">{label}</div>
          <div className="mt-0.5 flex items-baseline gap-1">
            <span className="text-[30px] font-black leading-none tabular-nums text-slate-900">{value}</span>
            <span className="text-[13px] font-semibold text-slate-400">건</span>
          </div>
        </div>
      </button>
    </div>
  );
}
