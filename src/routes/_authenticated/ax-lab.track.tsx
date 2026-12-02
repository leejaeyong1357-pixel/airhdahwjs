import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { trackGetMine, trackSubmit, trackWithdraw } from "@/lib/ax-track.functions";
import { AX_SHARE, TRACKS, TRACK_KEYS, daysToDeadline, fmtKst, type TrackKey } from "@/lib/ax-track";
import { uploadFile } from "@/lib/upload";
import { AxSharePosterDialog } from "@/components/AxShare";
import { TrackThumb } from "@/components/AxTrackGallery";
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  Car, Lightbulb, Check, ImagePlus, Paperclip, X, Loader2, Send, Trash2, FileImage, IdCard, CalendarDays,
  CheckCircle2, ArrowLeft, Lock, Wand2, Link2,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/ax-lab/track")({
  validateSearch: (s: Record<string, unknown>): { track?: TrackKey } =>
    s.track === "ax" || s.track === "idea" ? { track: s.track } : {},
  component: TrackSubmitPage,
});

const ICON: Record<TrackKey, any> = { ax: Car, idea: Lightbulb };
type FileRef = { name: string; path: string };
const EMPTY = { title: "", features: "", description: "", techStack: "", expectedImpact: "", demoUrl: "" };

function TrackSubmitPage() {
  const search = Route.useSearch();
  const nav = useNavigate();
  const qc = useQueryClient();
  const mineFn = useServerFn(trackGetMine);
  const submitFn = useServerFn(trackSubmit);
  const withdrawFn = useServerFn(trackWithdraw);
  const { data, isLoading } = useQuery({ queryKey: ["track", "mine"], queryFn: () => mineFn() });

  const [track, setTrack] = useState<TrackKey | null>(search.track ?? null);
  const [form, setForm] = useState(EMPTY);
  const [thumb, setThumb] = useState<FileRef | null>(null);
  const [files, setFiles] = useState<FileRef[]>([]);
  const [uploading, setUploading] = useState(0);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);
  const thumbRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const loaded = useRef(false);

  const entry = data?.entry ?? null;
  const open = data?.open ?? true;
  const readOnly = !open;

  // 이미 낸 것이 있으면 그 내용으로 채운다 (한 번만)
  useEffect(() => {
    if (!data || loaded.current) return;
    loaded.current = true;
    if (data.entry) {
      const e = data.entry;
      setTrack(e.track);
      setForm({ title: e.title, features: e.features, description: e.description, techStack: e.techStack, expectedImpact: e.expectedImpact, demoUrl: e.demoUrl });
      setThumb(e.thumbnail ? { name: "대표 이미지", path: e.thumbnail } : null);
      setFiles(e.files);
    }
  }, [data]);

  const set = (k: keyof typeof EMPTY) => (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: ev.target.value }));
  const missing = {
    track: !track, title: !form.title.trim(), features: !form.features.trim(), description: !form.description.trim(),
    techStack: !form.techStack.trim(), expectedImpact: !form.expectedImpact.trim(),
    demoUrl: !!form.demoUrl.trim() && !/^https?:\/\//i.test(form.demoUrl.trim()),
  };
  const invalid = Object.values(missing).some(Boolean);

  async function onThumb(ev: React.ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0];
    ev.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) { toast.error("대표 이미지는 이미지 파일만 올릴 수 있습니다."); return; }
    setUploading((n) => n + 1);
    try { setThumb({ name: f.name, path: `/media/ax-track/${await uploadFile("ax-track", f)}` }); }
    catch (err: any) { toast.error(err?.message ?? "업로드에 실패했습니다."); }
    finally { setUploading((n) => n - 1); }
  }
  async function onFiles(ev: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(ev.target.files ?? []);
    ev.target.value = "";
    if (files.length + picked.length > 10) { toast.error("첨부는 10개까지 올릴 수 있습니다."); return; }
    for (const f of picked) {
      setUploading((n) => n + 1);
      try {
        const rel = await uploadFile("ax-track", f);
        setFiles((list) => [...list, { name: f.name, path: `/media/ax-track/${rel}` }]);
      } catch (err: any) { toast.error(`${f.name}: ${err?.message ?? "업로드에 실패했습니다."}`); }
      finally { setUploading((n) => n - 1); }
    }
  }
  function prefill(id: string) {
    const s = data?.sources.find((x) => x.id === id);
    if (!s) return;
    setForm((f) => ({ ...f, title: s.title, features: s.features, description: s.description, techStack: s.techStack, expectedImpact: s.expectedImpact }));
    toast.success("기존 작품의 글을 불러왔습니다. 대표 이미지와 첨부는 새로 올려주세요.");
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setTried(true);
    if (invalid) {
      toast.error(missing.track ? "먼저 트랙을 골라주세요." : missing.demoUrl ? "시연 주소는 http:// 또는 https:// 로 시작해야 합니다." : "빠진 항목이 있습니다. 빨갛게 표시된 칸을 채워주세요.");
      document.querySelector("[data-missing=true]")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy(true);
    try {
      const r = await submitFn({ data: { track: track!, ...form, thumbnail: thumb?.path, files } });
      toast.success(r.created ? "제출되었습니다. 갤러리에 바로 보입니다." : "수정 내용을 저장했습니다.");
      await qc.invalidateQueries({ queryKey: ["track"] });
      nav({ to: "/", hash: "track-gallery" });
    } catch (err: any) {
      toast.error(err?.message ?? "제출하지 못했습니다.");
    } finally { setBusy(false); }
  }
  async function withdraw() {
    if (!entry) return;
    setBusy(true);
    try {
      await withdrawFn({ data: { id: entry.id } });
      toast.success("제출을 철회했습니다.");
      setConfirm(false);
      loaded.current = true;
      setTrack(null); setForm(EMPTY); setThumb(null); setFiles([]); setTried(false);
      await qc.invalidateQueries({ queryKey: ["track"] });
    } catch (err: any) {
      toast.error(err?.message ?? "철회하지 못했습니다.");
    } finally { setBusy(false); }
  }

  if (isLoading || !data) return <div className="p-16 text-center text-sm text-slate-400">불러오는 중…</div>;

  const d = daysToDeadline();
  const err = (k: keyof typeof missing) => tried && missing[k];

  return (
    <div className="mx-auto max-w-[920px] pb-28">
      <Link to="/" className="inline-flex items-center gap-1 text-[13px] font-bold text-slate-400 hover:text-slate-700">
        <ArrowLeft className="h-4 w-4" /> 대시보드
      </Link>

      {/* 머리말 */}
      <div className="mt-3 overflow-hidden rounded-2xl bg-[linear-gradient(120deg,#061a3a_0%,#0b2f66_55%,#0c56b0_100%)] px-6 py-6 text-white sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[12px] font-bold text-sky-200">{AX_SHARE.title}</div>
            <h1 className="mt-1 text-[28px] font-black tracking-tight">Track 제출</h1>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/80">
              고도화 신청 · 보안 심사 · SaaS 등록 없이 <b className="text-white">이 화면 하나</b>로 끝납니다. 한 사람이 <b className="text-white">한 트랙만</b> 낼 수 있습니다.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-black ${open ? "bg-amber-400 text-[#3b2a00]" : "bg-white/15 text-white/80"}`}>
              <CalendarDays className="h-3.5 w-3.5" />
              {open ? `접수 마감 ${AX_SHARE.deadlineLabel}${d > 0 ? ` · D-${d}` : d === 0 ? " · 오늘 마감" : ""}` : "접수 마감"}
            </span>
            <button type="button" onClick={() => setPosterOpen(true)} className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-sky-200 hover:text-white">
              <FileImage className="h-3.5 w-3.5" /> 포스터 보기
            </button>
          </div>
        </div>
      </div>

      {/* 상태 알림 */}
      {entry && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <div className="min-w-0 flex-1 text-[13.5px] text-emerald-900">
            <b>{TRACKS[entry.track].name}</b>으로 제출했습니다. ({fmtKst(entry.createdAt)}{entry.updatedAt ? ` · 마지막 수정 ${fmtKst(entry.updatedAt)}` : ""})
            <span className="text-emerald-700"> {open ? "마감 전까지 내용과 트랙을 고칠 수 있습니다." : "접수가 마감되어 고칠 수 없습니다."}</span>
          </div>
        </div>
      )}
      {readOnly && !entry && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-[14px] text-slate-600">
          <Lock className="h-5 w-5 shrink-0 text-slate-400" /> 접수가 마감되었습니다. 문의: 미래성장팀 이재용 매니저 (055-280-1741)
        </div>
      )}

      {(!readOnly || entry) && (
        <form onSubmit={submit} className="mt-4 space-y-4">
          <fieldset disabled={readOnly || busy} className="space-y-4 disabled:opacity-90">
            {/* 제출자 */}
            <Section n={0} title="제출자" hint="로그인 정보로 자동 입력됩니다">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-[#f6f8fb] px-4 py-3 text-[14px]">
                <span className="font-black text-slate-900">{data.me.name} <span className="font-medium text-slate-500">{data.me.position}</span></span>
                <span className="text-slate-600">{data.me.team || "소속 미지정"}</span>
                <span className="inline-flex items-center gap-1.5 tabular-nums text-slate-600"><IdCard className="h-4 w-4 text-slate-400" /> 사번 {data.me.empNo}</span>
              </div>
            </Section>

            {/* 1. 트랙 */}
            <Section n={1} title="트랙 선택" hint="2개 Track 중복 지원 불가 · 택 1">
              <div data-missing={err("track")} className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="트랙 선택">
                {TRACK_KEYS.map((k) => {
                  const t = TRACKS[k], Icon = ICON[k], on = track === k;
                  return (
                    <button
                      key={k} type="button" role="radio" aria-checked={on} onClick={() => setTrack(k)}
                      className={`relative rounded-2xl border-2 p-4 text-left transition ${on ? `border-transparent ring-2 ${t.ring} ${t.soft}` : err("track") ? "border-rose-300 bg-white hover:border-rose-400" : "border-[#e6eaf1] bg-white hover:border-slate-300"}`}
                    >
                      <span className={`absolute right-4 top-4 grid h-6 w-6 place-items-center rounded-full border-2 ${on ? `border-transparent ${t.chip}` : "border-slate-300 bg-white"}`}>
                        {on && <Check className="h-3.5 w-3.5" strokeWidth={4} />}
                      </span>
                      <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[14px] font-black ${t.chip}`}><Icon className="h-4 w-4" /> {t.name}</span>
                      <span className="ml-2 text-[12px] font-bold text-slate-400">{t.picks}명 선발</span>
                      <p className="mt-3 break-keep pr-6 text-[13.5px] leading-relaxed text-slate-600">{t.summary}</p>
                      <p className="mt-2 text-[12px] font-bold text-slate-400">포상 · {t.prize}</p>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2.5 text-[12.5px] text-slate-500">모든 트랙은 <b className="text-slate-700">시연 가능한 수준</b>으로 나와야 합니다.</p>
            </Section>

            {/* 2. 내용 */}
            <Section n={2} title="사례 내용" hint="경진대회 제출 양식과 같은 항목입니다">
              {!readOnly && data.sources.length > 0 && (
                <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-blue-200 bg-blue-50/50 px-4 py-3">
                  <Wand2 className="h-4 w-4 text-blue-600" />
                  <span className="text-[13px] font-bold text-slate-700">내 기존 작품의 글 불러오기</span>
                  <select
                    defaultValue="" onChange={(ev) => { if (ev.target.value) prefill(ev.target.value); ev.target.value = ""; }}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-[#dbe3ef] bg-white px-2.5 text-[13px] text-slate-700 outline-none focus:border-blue-400"
                  >
                    <option value="">작품을 고르면 아래 칸이 채워집니다</option>
                    {data.sources.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </div>
              )}
              <div className="space-y-4">
                <Field label="제목" required error={err("title")} count={form.title.length} max={120}>
                  <input value={form.title} onChange={set("title")} maxLength={120} placeholder="예: 생산일보 자동 작성 AI 비서" className={inputCls(err("title"))} />
                </Field>
                <Field label="주요 기능" required error={err("features")} count={form.features.length} max={2000}>
                  <textarea value={form.features} onChange={set("features")} maxLength={2000} rows={3} placeholder="무엇을 할 수 있는지 핵심 기능을 적어주세요." className={inputCls(err("features"))} />
                </Field>
                <Field label="설명" required error={err("description")} count={form.description.length} max={5000}>
                  <textarea value={form.description} onChange={set("description")} maxLength={5000} rows={5} placeholder="어떤 업무의 어떤 문제를, 어떻게 바꿨는지 적어주세요." className={inputCls(err("description"))} />
                </Field>
                <Field label="사용 AI · 기술 · 스택" required error={err("techStack")} count={form.techStack.length} max={2000}>
                  <textarea value={form.techStack} onChange={set("techStack")} maxLength={2000} rows={2} placeholder="예: H Chat, Claude Code, 엑셀 VBA …" className={inputCls(err("techStack"))} />
                </Field>
                <Field label="기대 효과" required error={err("expectedImpact")} count={form.expectedImpact.length} max={2000}>
                  <textarea value={form.expectedImpact} onChange={set("expectedImpact")} maxLength={2000} rows={3} placeholder="줄어든 시간, 품질 · 안전 개선 등 정량 · 정성 효과" className={inputCls(err("expectedImpact"))} />
                </Field>
                <Field label="시연 주소" hint="있으면 적어주세요 (선택)" error={err("demoUrl")}>
                  <div className="relative">
                    <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input value={form.demoUrl} onChange={set("demoUrl")} maxLength={500} placeholder="https://…" className={`${inputCls(err("demoUrl"))} pl-9`} />
                  </div>
                </Field>
              </div>
            </Section>

            {/* 3. 그림 · 파일 */}
            <Section n={3} title="대표 이미지 · 첨부" hint="대표 이미지는 갤러리 카드에 그대로 보입니다">
              <div className="grid gap-5 sm:grid-cols-[280px_minmax(0,1fr)]">
                <div>
                  <div className="text-[13px] font-bold text-slate-700">대표 이미지 (썸네일)</div>
                  <div className="relative mt-2 aspect-video overflow-hidden rounded-xl border border-[#e6eaf1] bg-slate-100">
                    <TrackThumb track={track ?? "ax"} title={form.title || "제목이 여기에 보입니다"} src={thumb?.path} />
                    {thumb && !readOnly && (
                      <button type="button" onClick={() => setThumb(null)} aria-label="대표 이미지 빼기" className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80">
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <input ref={thumbRef} type="file" accept="image/*" className="hidden" onChange={onThumb} />
                  {!readOnly && (
                    <button type="button" onClick={() => thumbRef.current?.click()} className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#dbe3ef] bg-white px-3 py-2.5 text-[13.5px] font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600">
                      <ImagePlus className="h-4 w-4" /> {thumb ? "다른 이미지로 바꾸기" : "이미지 올리기"}
                    </button>
                  )}
                  <p className="mt-1.5 text-[12px] leading-relaxed text-slate-400">가로로 긴 화면 캡처(16:9)가 가장 잘 보입니다. 안 올리면 위처럼 기본 그림이 들어갑니다.</p>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <div className="text-[13px] font-bold text-slate-700">첨부 파일 <span className="font-medium text-slate-400">({files.length}/10)</span></div>
                    {uploading > 0 && <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-blue-600"><Loader2 className="h-3.5 w-3.5 animate-spin" /> 올리는 중…</span>}
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {files.length === 0 && <li className="rounded-xl border border-dashed border-[#dbe3ef] px-4 py-5 text-center text-[13px] text-slate-400">발표 자료, 시연 영상, 실행 파일 등을 올려주세요. (선택 · 파일당 300MB 이하)</li>}
                    {files.map((f) => (
                      <li key={f.path} className="flex items-center gap-2.5 rounded-lg border border-[#e6eaf1] bg-white px-3 py-2 text-[13.5px]">
                        <Paperclip className="h-4 w-4 shrink-0 text-slate-400" />
                        <a href={f.path} download={f.name} className="min-w-0 flex-1 truncate font-medium text-slate-700 hover:text-blue-600">{f.name}</a>
                        {!readOnly && (
                          <button type="button" onClick={() => setFiles((l) => l.filter((x) => x.path !== f.path))} aria-label={`${f.name} 빼기`} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                  <input ref={fileRef} type="file" multiple className="hidden" onChange={onFiles} />
                  {!readOnly && files.length < 10 && (
                    <button type="button" onClick={() => fileRef.current?.click()} className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-[#dbe3ef] bg-white px-3.5 py-2.5 text-[13.5px] font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600">
                      <Paperclip className="h-4 w-4" /> 파일 추가
                    </button>
                  )}
                </div>
              </div>
            </Section>
          </fieldset>

          {/* 아래 고정 막대 */}
          {!readOnly && (
            <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e3e8f0] bg-white/95 backdrop-blur lg:left-[228px]">
              <div className="mx-auto flex max-w-[920px] items-center gap-3 px-5 py-3 sm:px-8">
                <div className="min-w-0 flex-1 text-[13px] text-slate-500">
                  {track ? <><b className={TRACKS[track].text}>{TRACKS[track].name}</b>으로 {entry ? "수정합니다" : "제출합니다"}.</> : "트랙을 골라주세요."}
                  <span className="hidden sm:inline"> 제출 후에도 마감 전까지 고칠 수 있습니다.</span>
                </div>
                {entry && (
                  <button type="button" onClick={() => setConfirm(true)} disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-4 py-2.5 text-[13.5px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50">
                    <Trash2 className="h-4 w-4" /> 제출 철회
                  </button>
                )}
                <button type="submit" disabled={busy || uploading > 0} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-[14.5px] font-black text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {uploading > 0 ? "파일 올리는 중…" : entry ? "수정 내용 저장" : "제출하기"}
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      <AxSharePosterDialog open={posterOpen} onOpenChange={setPosterOpen} />
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>제출을 철회할까요?</AlertDialogTitle>
            <AlertDialogDescription>제출 내용과 올린 파일이 모두 지워지며 되돌릴 수 없습니다. 마감 전이라면 다시 제출할 수 있습니다.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction onClick={(ev) => { ev.preventDefault(); withdraw(); }} disabled={busy} className="bg-rose-600 text-white hover:bg-rose-700">
              {busy ? "처리 중…" : "철회"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const inputCls = (error?: boolean) =>
  `w-full rounded-xl border bg-white px-3.5 py-2.5 text-[14.5px] leading-relaxed text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2 disabled:bg-slate-50 ${error ? "border-rose-400 focus:border-rose-400 focus:ring-rose-100" : "border-[#dbe3ef] focus:border-blue-400 focus:ring-blue-100"}`;

function Section({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#e9ecf2] bg-white p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        {n > 0 && <span className="grid h-6 w-6 place-items-center rounded-full bg-[#12315c] text-[12px] font-black text-white">{n}</span>}
        <h2 className="text-[16px] font-black text-[#12315c]">{title}</h2>
        {hint && <span className="text-[12.5px] text-slate-400">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, required, hint, error, count, max, children }: {
  label: string; required?: boolean; hint?: string; error?: boolean; count?: number; max?: number; children: React.ReactNode;
}) {
  return (
    <label className="block" data-missing={!!error}>
      <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-slate-700">
        {label} {required && <span className="text-rose-500">*</span>}
        {hint && <span className="font-medium text-slate-400">{hint}</span>}
        {error && <span className="font-bold text-rose-500">{required ? "꼭 입력해주세요" : "http:// 또는 https:// 로 시작해야 합니다"}</span>}
        {max != null && <span className="ml-auto font-medium tabular-nums text-slate-300">{count}/{max}</span>}
      </span>
      {children}
    </label>
  );
}
