import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { AX_SHARE, TRACKS, TRACK_KEYS, daysToDeadline, isTrackOpen } from "@/lib/ax-track";
import { ArrowRight, CalendarDays, Presentation, MapPin, Car, Lightbulb, Gift } from "lucide-react";

// 공유회 안내로 바뀌었으므로, 예전 안내를 "오늘 하루 열지 않기" 해 둔 사람에게도 한 번은 뜨게 열쇠를 새로 쓴다
const HIDE_KEY = "teczen-ax-share-intro-hide-until";
const ICON = { ax: Car, idea: Lightbulb } as const;

/** 처음 들어온 사람에게 2026 AX 혁신사례 공유회를 알리는 안내 팝업. 접수가 끝나면 뜨지 않는다. */
export function AxIntroPopup() {
  const [open, setOpen] = useState(false);
  const [dontShow, setDontShow] = useState(false);

  useEffect(() => {
    if (!isTrackOpen("auto")) return;
    let hidden = false;
    try {
      const until = Number(localStorage.getItem(HIDE_KEY) ?? 0);
      hidden = Date.now() < until;
    } catch { /* 저장소를 못 써도 안내는 띄운다 */ }
    if (hidden) return;
    const t = setTimeout(() => setOpen(true), 500);
    return () => clearTimeout(t);
  }, []);

  function close() {
    if (dontShow) {
      const next = new Date();
      next.setHours(24, 0, 0, 0);
      try { localStorage.setItem(HIDE_KEY, String(next.getTime())); } catch { /* ignore */ }
    }
    setOpen(false);
  }

  const d = daysToDeadline();

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto p-0">
        <div className="relative overflow-hidden bg-[linear-gradient(120deg,#061a3a_0%,#0b2f66_55%,#0c56b0_100%)] px-8 pb-7 pt-9 text-white">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-sky-400/25 blur-3xl" />
          <div className="relative">
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-bold text-sky-200">{AX_SHARE.slogan}</span>
              {d >= 0 && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-black text-[#3b2a00]">{d === 0 ? "오늘 마감" : `D-${d}`}</span>}
            </div>
            <DialogTitle className="mt-2.5 text-[28px] font-black leading-tight tracking-tight">
              2026 테크젠
              <br /><span className="bg-gradient-to-r from-sky-300 to-white bg-clip-text text-transparent">AX 혁신사례 공유회</span>
            </DialogTitle>
            <p className="mt-2 text-[14px] text-white/80">작은 아이디어가 만드는 큰 변화, 여러분의 AX 사례를 기다립니다.</p>
          </div>
        </div>

        <div className="space-y-4 px-8 py-6">
          <ul className="grid gap-2 sm:grid-cols-3">
            {[
              { icon: CalendarDays, label: "접수 마감", value: AX_SHARE.deadlineLabel },
              { icon: Presentation, label: "발표일", value: AX_SHARE.presentLabel },
              { icon: MapPin, label: "장소", value: AX_SHARE.place },
            ].map((x) => (
              <li key={x.label} className="rounded-xl bg-[#f3f7fd] px-3.5 py-3">
                <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-slate-400"><x.icon className="h-3.5 w-3.5 text-blue-600" /> {x.label}</div>
                <div className="mt-1 break-keep text-[13.5px] font-black leading-snug text-[#12315c]">{x.value}</div>
              </li>
            ))}
          </ul>

          <div className="space-y-2">
            {TRACK_KEYS.map((k) => {
              const t = TRACKS[k], Icon = ICON[k];
              return (
                <div key={k} className="flex items-start gap-3 rounded-xl border border-[#e6eaf1] px-4 py-3">
                  <span className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-black ${t.chip}`}><Icon className="h-3.5 w-3.5" /> {t.name}</span>
                  <div className="min-w-0">
                    <div className="break-keep text-[13.5px] leading-relaxed text-slate-700">{t.summary}</div>
                    <div className="mt-0.5 text-[12px] font-bold text-slate-400">{t.picks}명 선발 · 포상 {t.prize}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="break-keep rounded-xl bg-[#f7f9fc] px-4 py-3 text-[13px] leading-relaxed text-slate-600">
            <b className="text-slate-900">한 사람이 한 트랙만</b> 낼 수 있습니다(택 1). 고도화 신청 · 보안 심사 · SaaS 등록 없이
            <b className="text-slate-900"> Track만 제출</b>하면 되고, 모든 트랙은 시연 가능한 수준으로 나와야 합니다.
            <span className="mt-1 flex items-center gap-1.5 font-bold text-blue-700"><Gift className="h-3.5 w-3.5" /> 모든 참가자에게는 소정의 상품이 있습니다.</span>
          </p>

          <Link
            to="/ax-lab/track"
            onClick={close}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-[15px] font-bold text-white transition hover:bg-blue-700"
          >
            Track 제출하러 가기 <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="flex items-center justify-between border-t border-[#eef1f6] bg-[#fbfcfe] px-8 py-3.5">
          <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-slate-500">
            <Checkbox checked={dontShow} onCheckedChange={(v) => setDontShow(!!v)} />
            오늘 하루 열지 않기
          </label>
          <button onClick={close} className="rounded-lg px-4 py-2 text-[13px] font-bold text-slate-500 hover:bg-slate-100">
            닫기
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
