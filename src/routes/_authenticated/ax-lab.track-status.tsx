import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { trackAdminBoard, trackAdminSetMode } from "@/lib/ax-track.functions";
import { AX_SHARE, TRACKS, TRACK_KEYS, daysToDeadline, fmtKst, type TrackKey, type TrackMode } from "@/lib/ax-track";
import { getLocalUser } from "@/integrations/supabase/demo";
import { isAxLabAdminViewer } from "@/lib/ax-lab";
import { AxTrackDetailDialog, TrackChip, TrackThumb } from "@/components/AxTrackGallery";
import {
  AlertCircle, Inbox, Car, Lightbulb, Users, CalendarClock, Search, Download, ExternalLink, Paperclip,
  RefreshCw, ArrowUpDown, DoorOpen, DoorClosed, Timer,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/ax-lab/track-status")({ component: TrackStatusPage });

function TrackStatusPage() {
  // 로그인 정보는 브라우저에만 있다 — 마운트된 뒤에 권한을 확인한다 (서버도 한 번 더 막는다)
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    const u = getLocalUser();
    setAllowed(isAxLabAdminViewer(u?.empNo) || !!u?.roles?.includes("admin"));
  }, []);
  if (allowed === null) return <div className="p-16 text-center text-sm text-slate-400">불러오는 중…</div>;
  if (!allowed) {
    return (
      <div className="mx-auto max-w-2xl p-16 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-destructive" />
        <div className="mt-4 text-lg font-semibold">열람 권한이 없습니다.</div>
        <p className="mt-1.5 text-sm text-slate-500">AX협의체 인원과 관리자만 볼 수 있는 화면입니다.</p>
      </div>
    );
  }
  return <Board />;
}

type SortKey = "createdAt" | "sil" | "name" | "track";

function Board() {
  const qc = useQueryClient();
  const boardFn = useServerFn(trackAdminBoard);
  const modeFn = useServerFn(trackAdminSetMode);
  const { data, isLoading, isFetching, refetch, error } = useQuery({ queryKey: ["track", "admin"], queryFn: () => boardFn(), refetchInterval: 60_000 });
  const [filter, setFilter] = useState<"all" | TrackKey>("all");
  const [sil, setSil] = useState("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: "createdAt", asc: false });
  const [openId, setOpenId] = useState<string | null>(null);

  const rows = data?.rows ?? [];
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    const list = rows.filter((r) =>
      (filter === "all" || r.track === filter) && (sil === "all" || r.sil === sil) &&
      (!k || `${r.title} ${r.name} ${r.team} ${r.sil} ${r.empNo}`.toLowerCase().includes(k)),
    );
    const val = (r: (typeof rows)[number]) => (sort.key === "sil" ? `${r.sil} ${r.team} ${r.name}` : String(r[sort.key]));
    return [...list].sort((a, b) => val(a).localeCompare(val(b), "ko") * (sort.asc ? 1 : -1));
  }, [rows, filter, sil, q, sort]);

  async function setMode(mode: TrackMode) {
    try {
      await modeFn({ data: { mode } });
      toast.success(mode === "auto" ? "마감일 기준으로 되돌렸습니다." : mode === "open" ? "마감일이 지나도 계속 받습니다." : "지금부터 접수를 마감합니다.");
      qc.invalidateQueries({ queryKey: ["track"] });
    } catch (e: any) { toast.error(e?.message ?? "바꾸지 못했습니다."); }
  }

  function downloadCsv() {
    const head = ["번호", "트랙", "제목", "실", "팀", "이름", "직급", "사번", "접수일시", "수정일시", "첨부 수", "시연 주소", "주요 기능", "설명", "사용 AI·기술", "기대 효과"];
    const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = shown.map((r, i) => [
      shown.length - i, TRACKS[r.track].name, r.title, r.sil, r.team, r.name, r.position, r.empNo,
      fmtKst(r.createdAt), fmtKst(r.updatedAt), r.fileCount, r.demoUrl, r.features, r.description, r.techStack, r.expectedImpact,
    ].map(cell).join(","));
    // 엑셀에서 한글이 깨지지 않게 BOM 을 붙인다
    const blob = new Blob(["﻿" + [head.map(cell).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `AX공유회_접수현황_${fmtKst(new Date().toISOString(), false).replace(".", "")}.csv`;
    document.body.appendChild(a); // 문서에 붙여야 파일 이름이 그대로 쓰이는 브라우저가 있다
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  if (isLoading) return <div className="p-16 text-center text-sm text-slate-400">불러오는 중…</div>;
  if (error || !data) return <div className="p-16 text-center text-sm text-slate-500">{(error as any)?.message ?? "현황을 불러오지 못했습니다."}</div>;

  const d = daysToDeadline();
  const maxDay = Math.max(1, ...data.days.map((x) => x.ax + x.idea));
  const sortBtn = (key: SortKey, label: string) => (
    <button type="button" onClick={() => setSort((s) => ({ key, asc: s.key === key ? !s.asc : key !== "createdAt" }))} className={`inline-flex items-center gap-1 ${sort.key === key ? "text-blue-600" : ""}`}>
      {label} <ArrowUpDown className="h-3 w-3" />
    </button>
  );

  return (
    <div className="mx-auto max-w-[1280px] space-y-5 pb-10">
      {/* 머리말 */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[12px] font-black uppercase tracking-[0.2em] text-blue-600">AX협의체 전용</div>
          <h1 className="mt-1 text-[28px] font-black tracking-tight text-[#12315c]">공유회 접수 현황</h1>
          <p className="mt-1 text-[13.5px] text-slate-500">{AX_SHARE.title} · 접수 마감 {AX_SHARE.deadlineLabel} · 발표 {AX_SHARE.presentLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => refetch()} className="inline-flex items-center gap-1.5 rounded-xl border border-[#dbe3ef] bg-white px-3.5 py-2.5 text-[13px] font-bold text-slate-600 hover:border-slate-300">
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /> 새로 고침
          </button>
          <button type="button" onClick={downloadCsv} disabled={shown.length === 0} className="inline-flex items-center gap-1.5 rounded-xl bg-[#12315c] px-4 py-2.5 text-[13px] font-bold text-white hover:bg-[#0d2547] disabled:opacity-40">
            <Download className="h-4 w-4" /> 엑셀(CSV) 받기
          </button>
        </div>
      </div>

      {/* 숫자 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi icon={Inbox} tone="bg-[#eef4ff] text-blue-600" label="전체 접수" value={data.counts.total} unit="건" active={filter === "all"} onClick={() => setFilter("all")} />
        <Kpi icon={Car} tone="bg-[#eef3fb] text-[#12315c]" label="AX Track" value={data.counts.ax} unit="건" sub={`${TRACKS.ax.picks}명 선발`} active={filter === "ax"} onClick={() => setFilter("ax")} />
        <Kpi icon={Lightbulb} tone="bg-sky-50 text-sky-600" label="Idea Track" value={data.counts.idea} unit="건" sub={`${TRACKS.idea.picks}명 선발`} active={filter === "idea"} onClick={() => setFilter("idea")} />
        <Kpi icon={Users} tone="bg-emerald-50 text-emerald-600" label="참여 팀" value={data.teamCount} unit="팀" />
        <Kpi icon={CalendarClock} tone={data.open ? "bg-amber-50 text-amber-600" : "bg-slate-100 text-slate-500"} label={data.open ? "마감까지" : "접수 상태"} value={data.open ? (d > 0 ? `D-${d}` : d === 0 ? "오늘" : "연장 중") : "마감"} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* 실 · 팀별 */}
        <section className="rounded-2xl border border-[#e9ecf2] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-black text-[#12315c]">실 · 팀별 접수</h2>
            <span className="text-[12px] text-slate-400">줄을 누르면 아래 목록이 그 실로 걸러집니다</span>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[460px] text-[13px]">
              <thead>
                <tr className="border-b border-[#eef1f6] text-left text-[12px] font-bold text-slate-400">
                  <th className="py-2 pr-2">실</th><th className="py-2 pr-2">팀</th>
                  <th className="w-16 py-2 text-right">AX</th><th className="w-16 py-2 text-right">Idea</th><th className="w-16 py-2 text-right">합계</th>
                </tr>
              </thead>
              <tbody>
                {data.sils.map((s) => s.teams.map((t, i) => (
                  <tr key={`${s.name}-${t.team}`} onClick={() => setSil((cur) => (cur === s.name ? "all" : s.name))} className={`cursor-pointer border-b border-[#f3f5f9] transition hover:bg-[#f7f9fc] ${sil === s.name ? "bg-blue-50/60" : ""}`}>
                    {i === 0 && (
                      <td rowSpan={s.teams.length} className="border-r border-[#f3f5f9] py-2 pr-2 align-top font-black text-slate-800">
                        {s.name}
                        <div className="mt-0.5 text-[11.5px] font-bold tabular-nums text-blue-600">{s.ax + s.idea}건</div>
                      </td>
                    )}
                    <td className="py-2 pl-3 pr-2 text-slate-600">{t.team}</td>
                    <Num v={t.ax} /><Num v={t.idea} /><Num v={t.ax + t.idea} strong />
                  </tr>
                )))}
                <tr className="text-[13px] font-black text-slate-900">
                  <td className="py-2.5" colSpan={2}>합계</td>
                  <Num v={data.counts.ax} strong /><Num v={data.counts.idea} strong /><Num v={data.counts.total} strong />
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-5">
          {/* 날짜별 */}
          <section className="rounded-2xl border border-[#e9ecf2] bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-black text-[#12315c]">날짜별 접수</h2>
              <div className="flex items-center gap-3 text-[11.5px] font-bold text-slate-500">
                <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-[#12315c]" /> AX</span>
                <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-sky-400" /> Idea</span>
              </div>
            </div>
            {data.days.length === 0 ? (
              <div className="mt-4 rounded-xl bg-[#f6f8fb] py-8 text-center text-[13px] text-slate-400">아직 접수가 없습니다.</div>
            ) : (
              <div className="mt-4 flex h-36 items-end gap-2 overflow-x-auto">
                {data.days.map((x) => (
                  <div key={x.day} className="flex min-w-[34px] flex-1 flex-col items-center gap-1" title={`${x.day} · AX ${x.ax}건, Idea ${x.idea}건`}>
                    <span className="text-[11.5px] font-black tabular-nums text-slate-700">{x.ax + x.idea}</span>
                    <div className="flex w-full max-w-[38px] flex-col justify-end overflow-hidden rounded-t-md" style={{ height: `${((x.ax + x.idea) / maxDay) * 96}px`, minHeight: 4 }}>
                      <div className="bg-sky-400" style={{ flexGrow: x.idea }} />
                      <div className="bg-[#12315c]" style={{ flexGrow: x.ax }} />
                    </div>
                    <span className="text-[11px] tabular-nums text-slate-400">{x.day}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 접수 상태 */}
          <section className="rounded-2xl border border-[#e9ecf2] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-black text-[#12315c]">접수 상태</h2>
              <span className={`rounded-full px-2.5 py-1 text-[12px] font-black ${data.open ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{data.open ? "지금 접수 중" : "지금 마감됨"}</span>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <ModeBtn icon={Timer} on={data.mode === "auto"} label="마감일 기준" sub={AX_SHARE.deadlineLabel} onClick={() => setMode("auto")} />
              <ModeBtn icon={DoorOpen} on={data.mode === "open"} label="계속 받기" sub="마감일이 지나도" onClick={() => setMode("open")} />
              <ModeBtn icon={DoorClosed} on={data.mode === "closed"} label="지금 마감" sub="제출 · 수정 막기" onClick={() => setMode("closed")} />
            </div>
            <p className="mt-2.5 text-[12px] leading-relaxed text-slate-400">마감되면 구성원은 제출 · 수정 · 철회를 할 수 없습니다. 협의체는 마감 뒤에도 제출작을 삭제할 수 있습니다.</p>
          </section>
        </div>
      </div>

      {/* 목록 */}
      <section className="rounded-2xl border border-[#e9ecf2] bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#eef1f6] px-5 py-3.5">
          <h2 className="mr-2 text-[15px] font-black text-[#12315c]">접수 목록 <span className="tabular-nums text-blue-600">{shown.length}</span><span className="text-slate-400">/{rows.length}</span></h2>
          {(["all", ...TRACK_KEYS] as const).map((k) => (
            <button key={k} type="button" onClick={() => setFilter(k)} className={`rounded-full px-3 py-1.5 text-[12.5px] font-bold transition ${filter === k ? (k === "all" ? "bg-slate-900 text-white" : TRACKS[k].chip) : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>
              {k === "all" ? "전체" : TRACKS[k].name}
            </button>
          ))}
          <select value={sil} onChange={(e) => setSil(e.target.value)} className="h-9 rounded-full border border-[#dbe3ef] bg-white px-3 text-[12.5px] font-bold text-slate-600 outline-none focus:border-blue-400">
            <option value="all">모든 실</option>
            {data.sils.map((s) => <option key={s.name} value={s.name}>{s.name} ({s.ax + s.idea})</option>)}
          </select>
          <label className="relative ml-auto block w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="제목 · 이름 · 팀 · 사번 검색" className="h-9 w-full rounded-full border border-[#dbe3ef] bg-white pl-9 pr-4 text-[13px] outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
          </label>
        </div>

        {rows.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Inbox className="mx-auto h-9 w-9 text-slate-300" />
            <div className="mt-3 text-[15px] font-black text-slate-700">아직 접수된 사례가 없습니다</div>
            <p className="mt-1 text-[13px] text-slate-400">구성원이 Track을 제출하면 여기에 바로 나타납니다. (1분마다 자동으로 새로 읽습니다)</p>
          </div>
        ) : shown.length === 0 ? (
          <div className="px-6 py-12 text-center text-[13.5px] text-slate-400">조건에 맞는 접수 건이 없습니다.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-[13px]">
              <thead>
                <tr className="border-b border-[#eef1f6] bg-[#fafbfd] text-left text-[12px] font-bold text-slate-400">
                  <th className="w-12 px-4 py-2.5 text-center">No</th>
                  <th className="w-[92px] py-2.5">대표 이미지</th>
                  <th className="py-2.5 pl-3">{sortBtn("track", "트랙")} · 제목</th>
                  <th className="w-[190px] py-2.5">{sortBtn("sil", "실 · 팀")}</th>
                  <th className="w-[150px] py-2.5">{sortBtn("name", "이름")} · 사번</th>
                  <th className="w-[120px] py-2.5">{sortBtn("createdAt", "접수")}</th>
                  <th className="w-[92px] py-2.5 pr-4 text-center">자료</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r, i) => (
                  <tr key={r.id} onClick={() => setOpenId(r.id)} className="cursor-pointer border-b border-[#f3f5f9] transition last:border-0 hover:bg-[#f7f9fc]">
                    <td className="px-4 py-2.5 text-center tabular-nums text-slate-400">{shown.length - i}</td>
                    <td className="py-2.5">
                      <div className="aspect-video w-[84px] overflow-hidden rounded-md bg-slate-100 text-[0px]"><TrackThumb track={r.track} title="" src={r.thumbnail} /></div>
                    </td>
                    <td className="py-2.5 pl-3 pr-3">
                      <TrackChip track={r.track} className="!px-2 !py-0.5 !text-[10.5px]" />
                      <div className="mt-1 line-clamp-1 text-[14px] font-bold text-slate-900">{r.title}</div>
                      <div className="line-clamp-1 text-[12px] text-slate-400">{r.features}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-slate-700">{r.team}</div>
                      <div className="text-[12px] text-slate-400">{r.sil}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-slate-800">{r.name} <span className="font-medium text-slate-400">{r.position}</span></div>
                      <div className="text-[12px] tabular-nums text-slate-400">{r.empNo}</div>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-slate-600">
                      {fmtKst(r.createdAt)}
                      {r.updatedAt && <div className="text-[11.5px] text-slate-400">수정 {fmtKst(r.updatedAt)}</div>}
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center justify-center gap-2 text-slate-400">
                        <span className={`inline-flex items-center gap-0.5 ${r.fileCount ? "font-bold text-slate-600" : ""}`} title={`첨부 ${r.fileCount}개`}><Paperclip className="h-3.5 w-3.5" />{r.fileCount}</span>
                        {r.demoUrl ? (
                          <a href={r.demoUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} title="시연 화면 열기" className="text-blue-600 hover:text-blue-800"><ExternalLink className="h-4 w-4" /></a>
                        ) : <ExternalLink className="h-4 w-4 opacity-25" />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-center text-[12.5px] text-slate-400">
        구성원이 보는 갤러리는 <Link to="/" hash="track-gallery" className="font-bold text-blue-600 hover:underline">대시보드 › 공유회 제출작</Link>에 있습니다.
      </p>

      <AxTrackDetailDialog id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function Kpi({ icon: Icon, tone, label, value, unit, sub, active, onClick }: {
  icon: any; tone: string; label: string; value: number | string; unit?: string; sub?: string; active?: boolean; onClick?: () => void;
}) {
  const Tag: any = onClick ? "button" : "div";
  return (
    <Tag {...(onClick ? { type: "button", onClick } : {})} className={`flex items-center gap-3.5 rounded-2xl border bg-white px-4 py-4 text-left transition ${active ? "border-blue-400 ring-2 ring-blue-100" : "border-[#e9ecf2]"} ${onClick ? "hover:border-blue-300" : ""}`}>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></span>
      <div className="min-w-0">
        <div className="text-[12.5px] font-bold text-slate-500">{label}{sub && <span className="ml-1.5 font-medium text-slate-400">{sub}</span>}</div>
        <div className="mt-0.5 flex items-baseline gap-1">
          <span className="text-[28px] font-black leading-none tabular-nums text-slate-900">{value}</span>
          {unit && <span className="text-[13px] font-semibold text-slate-400">{unit}</span>}
        </div>
      </div>
    </Tag>
  );
}
function Num({ v, strong }: { v: number; strong?: boolean }) {
  return <td className={`py-2 text-right tabular-nums ${v === 0 ? "text-slate-300" : strong ? "font-black text-slate-900" : "font-bold text-slate-700"}`}>{v}</td>;
}
function ModeBtn({ icon: Icon, on, label, sub, onClick }: { icon: any; on: boolean; label: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={`rounded-xl border px-3 py-2.5 text-left transition ${on ? "border-blue-500 bg-blue-50 ring-1 ring-blue-200" : "border-[#e6eaf1] hover:border-slate-300"}`}>
      <div className={`flex items-center gap-1.5 text-[13px] font-black ${on ? "text-blue-700" : "text-slate-700"}`}><Icon className="h-4 w-4" /> {label}</div>
      <div className="mt-0.5 text-[11.5px] text-slate-400">{sub}</div>
    </button>
  );
}
