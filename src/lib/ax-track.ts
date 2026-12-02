// 2026 테크젠 AX 혁신사례 공유회 — 일정 · 트랙 정보 (화면과 서버가 함께 쓴다. 외부 의존 없음)
//
// 포스터 기준:
//   접수 마감 12월 15일(화)까지 · 발표 12월 22일(화) 오전 10시 · 테크젠 본사 2층 대회의실
//   AX Track(5명 선발) / Idea Track(1명 선발) · 2개 트랙 중복 지원 불가(택 1)

export type TrackKey = "ax" | "idea";

export const AX_SHARE = {
  title: "2026 테크젠 AX 혁신사례 공유회",
  slogan: "AI로 바꾼 우리의 업무, 더 나은 테크젠의 내일",
  /** 접수 마감 — 12월 15일(화) 자정까지 (한국 시간) */
  deadline: "2026-12-15T23:59:59+09:00",
  deadlineLabel: "12월 15일(화)까지",
  presentAt: "2026-12-22T10:00:00+09:00",
  presentLabel: "12월 22일(화) 오전 10시",
  place: "테크젠 본사 2층 대회의실",
  /** 고도화 신청 다시 여는 때 */
  advancementOpenLabel: "2027년 1월 오픈 예정",
} as const;

export const TRACKS: Record<TrackKey, {
  key: TrackKey; name: string; short: string; picks: number; summary: string; prize: string;
  /** 화면 색 (Tailwind 클래스) */
  chip: string; solid: string; soft: string; ring: string; text: string;
}> = {
  ax: {
    key: "ax", name: "AX Track", short: "AX", picks: 5,
    summary: "실제 적용 가능성이 높고, 혁신적이며, 완성도 있는 전사 확산이 가능한 사례",
    prize: "AI Glass 각 1개 · 왕중왕 1명은 한화리조트 숙박권 2박 추가",
    chip: "bg-[#12315c] text-white", solid: "bg-[#12315c] hover:bg-[#0d2547]", soft: "bg-[#eef3fb]", ring: "ring-[#12315c]", text: "text-[#12315c]",
  },
  idea: {
    key: "idea", name: "Idea Track", short: "Idea", picks: 1,
    summary: "단순 아이디어 제안으로도 가능하며, 업무 개선 가능성 · 창의성 · 확장성 등을 평가하는 트랙",
    prize: "30만원",
    chip: "bg-sky-500 text-white", solid: "bg-sky-500 hover:bg-sky-600", soft: "bg-sky-50", ring: "ring-sky-500", text: "text-sky-600",
  },
};
export const TRACK_KEYS: TrackKey[] = ["ax", "idea"];

/** 접수 상태 설정 — auto: 마감일 기준 / open: 마감일이 지나도 받기 / closed: 지금 마감 */
export type TrackMode = "auto" | "open" | "closed";

/** 지금 접수를 받는가 */
export function isTrackOpen(mode: TrackMode | undefined, now: number = Date.now()): boolean {
  if (mode === "open") return true;
  if (mode === "closed") return false;
  return now <= new Date(AX_SHARE.deadline).getTime();
}

/** 마감까지 남은 날 (오늘이 마감일이면 0, 지났으면 음수). 한국 날짜 기준 */
export function daysToDeadline(now: number = Date.now()): number {
  const day = (ms: number) => Math.floor((ms + 9 * 3600_000) / 86_400_000);
  return day(new Date(AX_SHARE.deadline).getTime()) - day(now);
}

/** 한국 시간 "12.02 14:05" */
export function fmtKst(iso?: string, withTime = true): string {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 9 * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  const date = `${p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())}`;
  return withTime ? `${date} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` : date;
}
