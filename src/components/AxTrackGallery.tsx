import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { trackList, trackGet, trackWithdraw } from "@/lib/ax-track.functions";
import { TRACKS, TRACK_KEYS, fmtKst, type TrackKey } from "@/lib/ax-track";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Search, Download, Paperclip, ExternalLink, Pencil, Trash2, Car, Lightbulb, ArrowUpRight, IdCard } from "lucide-react";

const ICON: Record<TrackKey, any> = { ax: Car, idea: Lightbulb };

/** 트랙 이름표 */
export function TrackChip({ track, className = "" }: { track: TrackKey; className?: string }) {
  const t = TRACKS[track], Icon = ICON[track];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black shadow-sm ${t.chip} ${className}`}>
      <Icon className="h-3 w-3" /> {t.name}
    </span>
  );
}

/** 대표 이미지 — 없으면 트랙 색의 자리 그림 */
export function TrackThumb({ track, title, src, contain }: { track: TrackKey; title: string; src?: string; contain?: boolean }) {
  if (src) return <img src={src} alt={title} loading="lazy" className={`h-full w-full ${contain ? "object-contain" : "object-cover"}`} />;
  const Icon = ICON[track];
  return (
    <div className={`relative grid h-full w-full place-items-center overflow-hidden ${track === "ax" ? "bg-[linear-gradient(135deg,#0d2547,#1d4f91)]" : "bg-[linear-gradient(135deg,#0284c7,#38bdf8)]"}`}>
      <div className="absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/10" />
      <div className="absolute -bottom-10 -left-6 h-32 w-32 rounded-full bg-white/5" />
      <div className="relative px-4 text-center">
        <Icon className="mx-auto h-7 w-7 text-white/85" />
        <div className="mt-1.5 line-clamp-2 text-[12.5px] font-bold leading-snug text-white/90">{title}</div>
      </div>
    </div>
  );
}

/** 대시보드의 공유회 제출작 갤러리 — 트랙 버튼으로 걸러 보고, 누가 냈는지(팀 · 이름 · 사번) 확인한다 */
export function AxTrackGallery() {
  const listFn = useServerFn(trackList);
  const { data, isLoading } = useQuery({ queryKey: ["track", "list"], queryFn: () => listFn() });
  const [filter, setFilter] = useState<"all" | TrackKey>("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const entries = data?.entries ?? [];
  const counts = data?.counts ?? { total: 0, ax: 0, idea: 0 };
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return entries.filter((e) =>
      (filter === "all" || e.track === filter) &&
      (!k || `${e.title} ${e.author.name} ${e.author.team} ${e.author.empNo}`.toLowerCase().includes(k)),
    );
  }, [entries, filter, q]);

  const pill = (key: "all" | TrackKey, label: string, n: number) => {
    const on = filter === key;
    const color = key === "all" ? "bg-slate-900 text-white" : TRACKS[key].chip;
    return (
      <button
        key={key} type="button" onClick={() => setFilter(key)} aria-pressed={on}
        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[13.5px] font-bold transition ${on ? `${color} border-transparent shadow-sm` : "border-[#e2e7ef] bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"}`}
      >
        {label}
        <span className={`rounded-full px-1.5 text-[12px] font-black tabular-nums ${on ? "bg-white/20" : "bg-slate-100 text-slate-500"}`}>{n}</span>
      </button>
    );
  };

  return (
    <section id="track-gallery" className="mx-auto max-w-[1180px] scroll-mt-24 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black tracking-tight md:text-3xl">
            공유회 <span className="text-blue-600">제출작</span>
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">트랙 버튼을 눌러 누가 어떤 사례를 냈는지 확인하세요. 카드를 누르면 자세한 내용이 열립니다.</p>
        </div>
        <div className="text-right">
          <div className="text-[12px] font-bold text-slate-400">현재 접수</div>
          <div className="flex items-center justify-end gap-3">
            <span className="h-[2px] w-14 rounded-full bg-blue-600" />
            <span className="text-[34px] font-black leading-none tabular-nums text-slate-900">{counts.total}</span>
            <span className="text-sm font-bold text-slate-400">건</span>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {pill("all", "전체", counts.total)}
        {TRACK_KEYS.map((k) => pill(k, TRACKS[k].name, counts[k]))}
        <label className="relative ml-auto block w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="제목 · 이름 · 팀 · 사번 검색"
            className="h-10 w-full rounded-full border border-[#e2e7ef] bg-white pl-9 pr-4 text-[13.5px] outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </label>
      </div>

      {isLoading ? (
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="aspect-video animate-pulse rounded-xl bg-slate-200/70" />)}
        </div>
      ) : entries.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-2xl border-2 border-dashed border-[#d9e1ee] bg-white px-6 py-14 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#eef4ff] text-blue-600"><Car className="h-6 w-6" /></div>
          <div className="mt-4 text-lg font-black text-slate-900">아직 제출된 사례가 없어요</div>
          <div className="mt-1.5 text-sm text-slate-500">첫 번째 제출자가 되어보세요. 제출하면 여기에 바로 보입니다.</div>
          {data?.open && (
            <Link to="/ax-lab/track" className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700">
              Track 제출하기 <ArrowUpRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      ) : shown.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-[#e9ecf2] bg-white px-6 py-12 text-center text-sm text-slate-500">
          조건에 맞는 제출작이 없습니다.
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {shown.map((e) => (
            <button key={e.id} type="button" onClick={() => setOpenId(e.id)} className="group block text-left transition hover:-translate-y-1">
              <div className={`relative aspect-video w-full overflow-hidden rounded-xl bg-muted ${e.mine ? "ring-2 ring-blue-500 ring-offset-2" : ""}`}>
                <div className="h-full w-full transition-transform duration-500 group-hover:scale-105">
                  <TrackThumb track={e.track} title={e.title} src={e.thumbnail} />
                </div>
                <TrackChip track={e.track} className="absolute left-2 top-2" />
                {e.mine && <span className="absolute right-2 top-2 rounded-full bg-blue-600 px-2 py-1 text-[11px] font-black text-white shadow">내 제출</span>}
              </div>
              <div className="px-1 pt-3">
                <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-foreground transition-colors group-hover:text-blue-600">{e.title}</h3>
                <div className="mt-2 text-xs text-muted-foreground">{e.author.team || "—"}</div>
                <div className="mt-0.5 text-xs font-semibold text-foreground/80">
                  {e.author.name} <span className="font-normal text-muted-foreground">{e.author.position}</span>
                </div>
                <div className="mt-1 flex items-center gap-1 text-[11.5px] tabular-nums text-slate-400">
                  <IdCard className="h-3 w-3" /> {e.author.empNo}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      <AxTrackDetailDialog id={openId} onClose={() => setOpenId(null)} />
    </section>
  );
}

/** 제출작 상세 — 본인은 수정 · 철회(접수 중), 협의체 · 관리자는 삭제 */
export function AxTrackDetailDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const getFn = useServerFn(trackGet);
  const withdrawFn = useServerFn(trackWithdraw);
  const qc = useQueryClient();
  const nav = useNavigate();
  const { data, isLoading, error } = useQuery({
    queryKey: ["track", "detail", id], queryFn: () => getFn({ data: { id: id! } }), enabled: !!id, retry: false,
  });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const e = data?.entry;

  async function withdraw() {
    if (!e) return;
    setBusy(true);
    try {
      await withdrawFn({ data: { id: e.id } });
      toast.success(data?.mine ? "제출을 철회했습니다." : "제출작을 삭제했습니다.");
      setConfirm(false); onClose();
      qc.invalidateQueries({ queryKey: ["track"] });
    } catch (err: any) {
      toast.error(err?.message ?? "처리하지 못했습니다.");
    } finally { setBusy(false); }
  }

  return (
    <>
      <Dialog open={!!id} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto p-0">
          {isLoading && <div className="p-16 text-center text-sm text-slate-400">불러오는 중…</div>}
          {error && <div className="p-16 text-center text-sm text-slate-500">{(error as any).message}</div>}
          {e && (
            <div>
              <div className="relative aspect-video w-full overflow-hidden rounded-t-lg bg-[#0b1a33]">
                <TrackThumb track={e.track} title={e.title} src={e.thumbnail} contain />
              </div>
              <div className="p-6 sm:p-7">
                <div className="flex flex-wrap items-center gap-2">
                  <TrackChip track={e.track} />
                  {data?.mine && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-black text-blue-600">내 제출</span>}
                  <span className="text-[12px] text-slate-400">
                    접수 {fmtKst(e.createdAt)}{e.updatedAt ? ` · 수정 ${fmtKst(e.updatedAt)}` : ""}
                  </span>
                </div>
                <DialogTitle className="mt-2.5 text-[24px] font-black leading-snug tracking-tight text-slate-900">{e.title}</DialogTitle>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-[#f6f8fb] px-4 py-3 text-[13.5px]">
                  <span className="font-bold text-slate-900">{e.author.name} <span className="font-medium text-slate-500">{e.author.position}</span></span>
                  <span className="text-slate-500">{e.author.sil !== e.author.team && e.author.sil !== "기타" ? `${e.author.sil} · ` : ""}{e.author.team}</span>
                  <span className="inline-flex items-center gap-1 tabular-nums text-slate-500"><IdCard className="h-3.5 w-3.5" /> 사번 {e.author.empNo}</span>
                </div>

                <div className="mt-5 space-y-4">
                  <Block label="주요 기능">{e.features}</Block>
                  <Block label="설명">{e.description}</Block>
                  <Block label="사용 AI · 기술 · 스택">{e.techStack}</Block>
                  <Block label="기대 효과">{e.expectedImpact}</Block>
                </div>

                {e.demoUrl && (
                  <a href={e.demoUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-[13.5px] font-bold text-blue-700 transition hover:bg-blue-100">
                    <ExternalLink className="h-4 w-4" /> 시연 화면 열기
                  </a>
                )}

                {e.files.length > 0 && (
                  <div className="mt-5">
                    <div className="text-[12px] font-black uppercase tracking-wider text-slate-400">첨부 파일 {e.files.length}개</div>
                    <ul className="mt-2 space-y-1.5">
                      {e.files.map((f: any) => (
                        <li key={f.path}>
                          <a href={f.path} download={f.name} className="flex items-center gap-2.5 rounded-lg border border-[#e9ecf2] px-3 py-2.5 text-[13.5px] transition hover:border-blue-300 hover:bg-blue-50/50">
                            <Paperclip className="h-4 w-4 shrink-0 text-slate-400" />
                            <span className="min-w-0 flex-1 truncate font-medium text-slate-700">{f.name}</span>
                            <Download className="h-4 w-4 shrink-0 text-blue-600" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {(data?.canEdit || data?.canDelete) && (
                  <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-[#eef1f6] pt-4">
                    {data?.canDelete && (
                      <button type="button" onClick={() => setConfirm(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3.5 py-2 text-[13px] font-bold text-rose-600 transition hover:bg-rose-50">
                        <Trash2 className="h-3.5 w-3.5" /> {data?.mine ? "제출 철회" : "삭제"}
                      </button>
                    )}
                    {data?.canEdit && (
                      <button type="button" onClick={() => { onClose(); nav({ to: "/ax-lab/track" }); }} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-[13px] font-bold text-white transition hover:bg-blue-700">
                        <Pencil className="h-3.5 w-3.5" /> 수정하기
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{data?.mine ? "제출을 철회할까요?" : "이 제출작을 삭제할까요?"}</AlertDialogTitle>
            <AlertDialogDescription>
              제출 내용과 올린 파일이 모두 지워지며 되돌릴 수 없습니다.
              {data?.mine ? " 접수 마감 전이라면 다시 제출할 수 있습니다." : ` (${e?.author.name} ${e?.author.position} · ${e?.title})`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction onClick={(ev) => { ev.preventDefault(); withdraw(); }} disabled={busy} className="bg-rose-600 text-white hover:bg-rose-700">
              {busy ? "처리 중…" : data?.mine ? "철회" : "삭제"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[12px] font-black uppercase tracking-wider text-slate-400">{label}</div>
      <p className="mt-1.5 whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-slate-700">{children}</p>
    </div>
  );
}
