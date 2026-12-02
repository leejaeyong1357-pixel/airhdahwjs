import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { axSetMyServiceUrl } from "@/lib/ax-lab.functions";
import { Award, ExternalLink, Pencil, Check, X, Loader2, AlertTriangle } from "lucide-react";

export type ServiceInfo = { saasNumber: string; url: string; canEdit: boolean } | null | undefined;

const VALID = (u: string) => !u || /^https?:\/\/\S+$/i.test(u);
// 사내 서버가 아닌 개인 PC 주소일 수 있는 것 — 안내만 한다 (막지는 않는다)
const LOCAL = (u: string) => /^https?:\/\/(localhost|127\.|\[::1\])/i.test(u);

/**
 * SaaS 인증 작품의 서비스 접속 주소. 누구나 눌러서 열 수 있고, 만든 사람은 바로 고칠 수 있다.
 * compact: 마이페이지 목록처럼 좁은 곳에 한 줄로.
 */
export function ServiceUrlEditor({ workId, service, compact = false }: { workId: string; service: ServiceInfo; compact?: boolean }) {
  const qc = useQueryClient();
  const saveFn = useServerFn(axSetMyServiceUrl);
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState(service?.url ?? "");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!editing) setUrl(service?.url ?? ""); }, [service?.url, editing]);
  if (!service) return null;

  const v = url.trim(), ok = VALID(v);
  async function save() {
    if (!ok) return;
    setBusy(true);
    try {
      await saveFn({ data: { workId, url: v } });
      toast.success(v ? "접속 주소를 바꿨습니다. 작품을 누르면 이 주소로 열립니다." : "접속 주소를 지웠습니다.");
      setEditing(false);
      qc.invalidateQueries({ queryKey: ["submission", workId] });
      qc.invalidateQueries({ queryKey: ["submissions"] });
      qc.invalidateQueries({ queryKey: ["ax"] });
      qc.invalidateQueries({ queryKey: ["admin", "ax"] });
    } catch (e: any) {
      toast.error(e?.message?.includes("http") ? "http:// 또는 https:// 로 시작하는 주소를 넣어주세요." : e?.message ?? "저장하지 못했습니다.");
    } finally { setBusy(false); }
  }

  const editor = (
    <div className="mt-2 space-y-1.5">
      <div className="flex gap-2">
        <input
          value={url} onChange={(e) => setUrl(e.target.value)} autoFocus placeholder="http://사내서버주소:포트"
          onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") setEditing(false); }}
          className={`h-9 min-w-0 flex-1 rounded-lg border bg-white px-3 text-[13.5px] outline-none focus:ring-2 ${ok ? "border-slate-300 focus:border-blue-400 focus:ring-blue-100" : "border-rose-400 focus:ring-rose-100"}`}
        />
        <button type="button" onClick={save} disabled={busy || !ok} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 text-[13px] font-bold text-white hover:bg-blue-700 disabled:opacity-50">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} 저장
        </button>
        <button type="button" onClick={() => setEditing(false)} disabled={busy} aria-label="취소" className="grid w-9 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50">
          <X className="h-4 w-4" />
        </button>
      </div>
      {!ok && <p className="text-[12px] font-semibold text-rose-600">http:// 또는 https:// 로 시작하는 주소를 넣어주세요.</p>}
      {ok && LOCAL(v) && (
        <p className="flex items-center gap-1 text-[12px] font-semibold text-amber-700">
          <AlertTriangle className="h-3.5 w-3.5" /> 이 주소는 내 PC에서만 열립니다. 다른 사람이 쓰려면 사내 서버 주소를 넣어주세요.
        </p>
      )}
      <p className="text-[12px] text-slate-500">비워서 저장하면 링크가 지워집니다. 주소를 바꾸면 AX LAB에서 작품을 눌렀을 때 새 주소로 열립니다.</p>
    </div>
  );

  if (compact) {
    return (
      <div className="mt-1.5" onClick={(e) => e.stopPropagation()}>
        <div className="flex min-w-0 items-center gap-1.5 text-[12px]">
          <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 font-black tabular-nums text-emerald-700">{service.saasNumber}</span>
          {service.url ? (
            <a href={service.url} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate text-blue-600 hover:underline" title={service.url}>{service.url}</a>
          ) : <span className="text-slate-400">접속 주소 없음</span>}
          {service.canEdit && !editing && (
            <button type="button" onClick={() => setEditing(true)} className="inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 font-bold text-slate-500 hover:bg-slate-100 hover:text-blue-600">
              <Pencil className="h-3 w-3" /> 주소 수정
            </button>
          )}
        </div>
        {editing && editor}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <Award className="h-4 w-4 text-emerald-600" />
        <span className="text-[13px] font-black text-emerald-800">SaaS 인증</span>
        <span className="rounded-full bg-white px-2 py-0.5 text-[12px] font-black tabular-nums text-emerald-700 ring-1 ring-emerald-200">{service.saasNumber}</span>
        {service.canEdit && !editing && (
          <button type="button" onClick={() => setEditing(true)} className="ml-auto inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[12.5px] font-bold text-slate-600 ring-1 ring-slate-200 hover:text-blue-600 hover:ring-blue-300">
            <Pencil className="h-3.5 w-3.5" /> 접속 주소 수정
          </button>
        )}
      </div>
      {!editing && (
        <div className="mt-2 text-[13.5px]">
          {service.url ? (
            <a href={service.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 font-bold text-blue-700 hover:underline">
              <ExternalLink className="h-4 w-4 shrink-0" /> <span className="truncate">{service.url}</span>
            </a>
          ) : (
            <span className="text-slate-500">{service.canEdit ? "아직 접속 주소가 없습니다. [접속 주소 수정]을 눌러 넣어주세요." : "접속 주소가 아직 없습니다."}</span>
          )}
        </div>
      )}
      {editing && editor}
    </div>
  );
}
