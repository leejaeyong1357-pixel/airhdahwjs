import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// 2026 테크젠 AX 혁신사례 공유회 — Track 제출 · 조회 · 현황
//  - 구성원: AX Track / Idea Track 중 하나만 제출 (1인 1건). 접수 중에는 고치거나 철회할 수 있다.
//  - 모두: 제출작 갤러리(대표 이미지 · 팀 · 이름 · 사번)와 건수를 본다.
//  - AX협의체 · 관리자: 전체 현황(실 · 팀별, 날짜별, 목록)을 보고, 접수 상태를 바꾸고, 제출작을 정리한다.
// 저장은 data/db.json (local-store.server.ts), 파일은 /media/ax-track/ 아래.

const TRACK = z.enum(["ax", "idea"]);
const MEDIA_PATH = /^\/media\/ax-track\/[^/]+$/;

const EntryInput = z.object({
  track: TRACK,
  title: z.string().trim().min(1, "제목을 입력해주세요.").max(120),
  features: z.string().trim().min(1, "주요 기능을 입력해주세요.").max(2000),
  description: z.string().trim().min(1, "설명을 입력해주세요.").max(5000),
  techStack: z.string().trim().min(1, "사용한 AI · 기술을 입력해주세요.").max(2000),
  expectedImpact: z.string().trim().min(1, "기대 효과를 입력해주세요.").max(2000),
  demoUrl: z.string().trim().max(500).refine((v) => !v || /^https?:\/\//i.test(v), "시연 주소는 http:// 또는 https:// 로 시작해야 합니다.").optional().default(""),
  thumbnail: z.string().max(500).regex(MEDIA_PATH).optional(),
  files: z.array(z.object({ name: z.string().min(1).max(200), path: z.string().max(500).regex(MEDIA_PATH) })).max(10).optional().default([]),
});

/** AX협의체 인원 또는 정식 관리자인가 */
async function isManager(empNo: string): Promise<boolean> {
  const { loadRoster } = await import("@/lib/local-store.server");
  const { isAxLabAdminViewer } = await import("@/lib/ax-lab");
  if (isAxLabAdminViewer(empNo)) return true;
  return !!(await loadRoster()).get(empNo)?.roles.includes("admin");
}

/** 더 이상 쓰지 않는 파일을 디스크에서 지운다 (다른 제출작이 쓰고 있으면 남긴다. 실패해도 무시) */
async function removeUnused(store: any, paths: (string | undefined)[]) {
  const inUse = new Set<string>();
  for (const e of store.axTrackEntries ?? []) {
    if (e.thumbnail) inUse.add(e.thumbnail);
    for (const f of e.files ?? []) inUse.add(f.path);
  }
  try {
    const { rmSync } = await import("node:fs");
    const { join } = await import("node:path");
    for (const p of paths) {
      if (!p || !MEDIA_PATH.test(p) || p.includes("..") || inUse.has(p)) continue;
      rmSync(join(process.cwd(), "public", p), { force: true });
    }
  } catch { /* ignore */ }
}

function orgOf(team: string, silOfTeam: (t?: string) => string | null, normalizeTeam: (t?: string) => string) {
  const t = normalizeTeam(team) || "미지정";
  return { team: t, sil: silOfTeam(team) ?? "기타" };
}

/** 갤러리 — 제출작 카드 목록과 건수. 로그인한 누구나. */
export const trackList = createServerFn({ method: "GET" }).handler(async () => {
  const { readStore, requireUser, loadRoster, liveProfile } = await import("@/lib/local-store.server");
  const { isTrackOpen } = await import("@/lib/ax-track");
  const user = requireUser();
  const store = readStore();
  const roster = await loadRoster();
  const entries = [...(store.axTrackEntries ?? [])]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((e) => {
      const p = liveProfile(roster, e.user_id, undefined);
      return {
        id: e.id, track: e.track, title: e.title, thumbnail: e.thumbnail ?? "", createdAt: e.createdAt,
        author: { name: p.name, team: p.team, position: p.position, empNo: e.user_id },
        mine: e.user_id === user.empNo,
      };
    });
  const mine = entries.find((e) => e.mine);
  return {
    entries,
    counts: { total: entries.length, ax: entries.filter((e) => e.track === "ax").length, idea: entries.filter((e) => e.track === "idea").length },
    open: isTrackOpen(store.axTrackSettings?.mode),
    myEntry: mine ? { id: mine.id, track: mine.track, title: mine.title } : null,
    canManage: await isManager(user.empNo),
  };
});

/** 제출작 상세 */
export const trackGet = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().min(1).max(80) }).parse(d))
  .handler(async ({ data }) => {
    const { readStore, requireUser, loadRoster, liveProfile } = await import("@/lib/local-store.server");
    const { isTrackOpen } = await import("@/lib/ax-track");
    const { silOfTeam, normalizeTeam } = await import("@/lib/org");
    const user = requireUser();
    const store = readStore();
    const e = (store.axTrackEntries ?? []).find((x) => x.id === data.id);
    if (!e) throw new Error("제출작을 찾을 수 없습니다. 철회되었을 수 있습니다.");
    const p = liveProfile(await loadRoster(), e.user_id, undefined);
    const open = isTrackOpen(store.axTrackSettings?.mode);
    const mine = e.user_id === user.empNo;
    const manager = await isManager(user.empNo);
    return {
      entry: {
        id: e.id, track: e.track, title: e.title, features: e.features, description: e.description,
        techStack: e.techStack, expectedImpact: e.expectedImpact, demoUrl: e.demoUrl ?? "",
        thumbnail: e.thumbnail ?? "", files: e.files ?? [], createdAt: e.createdAt, updatedAt: e.updatedAt ?? "",
        author: { name: p.name, position: p.position, empNo: e.user_id, ...orgOf(p.team, silOfTeam, normalizeTeam) },
      },
      mine,
      // 본인은 접수 중일 때만, 협의체 · 관리자는 언제나 정리할 수 있다
      canEdit: mine && open,
      canDelete: (mine && open) || manager,
    };
  });

/** 제출 화면 — 내 제출작(있으면)과 접수 상태, 불러올 수 있는 내 기존 작품 */
export const trackGetMine = createServerFn({ method: "GET" }).handler(async () => {
  const { readStore, requireUser, loadRoster, liveProfile } = await import("@/lib/local-store.server");
  const { isTrackOpen } = await import("@/lib/ax-track");
  const user = requireUser();
  const store = readStore();
  const p = liveProfile(await loadRoster(), user.empNo, undefined);
  const e = (store.axTrackEntries ?? []).find((x) => x.user_id === user.empNo) ?? null;
  // 경진대회 출품작 · 새로 등록한 AX 작품의 글을 그대로 가져와 쓸 수 있게 한다 (그림 · 파일은 새로 올린다)
  const sources = [
    ...store.submissions.filter((s: any) => s.user_id === user.empNo).map((s: any) => ({
      id: s.id as string, label: `경진대회 · ${s.title}`, title: s.title as string, features: s.features ?? "",
      description: s.description ?? "", techStack: s.tech_stack ?? "", expectedImpact: s.expected_impact ?? "",
    })),
    ...(store.axNewWorks ?? []).filter((w) => w.user_id === user.empNo).map((w) => ({
      id: w.id, label: `AX 신규 · ${w.title}`, title: w.title, features: w.features ?? "",
      description: w.description ?? "", techStack: w.techStack ?? "", expectedImpact: w.expectedImpact ?? "",
    })),
  ];
  return {
    me: { name: p.name, team: p.team, position: p.position, empNo: user.empNo },
    entry: e ? { ...e, demoUrl: e.demoUrl ?? "", thumbnail: e.thumbnail ?? "", files: e.files ?? [] } : null,
    open: isTrackOpen(store.axTrackSettings?.mode),
    sources,
  };
});

/** 제출 · 수정 — 한 사람이 한 건만. 이미 냈으면 그 건을 고친다(트랙도 바꿀 수 있다). */
export const trackSubmit = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const r = EntryInput.safeParse(d);
    if (!r.success) throw new Error(r.error.issues[0]?.message ?? "입력 내용을 확인해주세요.");
    return r.data;
  })
  .handler(async ({ data }) => {
    const { readStore, writeStore, requireUser, loadRoster } = await import("@/lib/local-store.server");
    const { isTrackOpen } = await import("@/lib/ax-track");
    const user = requireUser();
    // 명단에 없는 사번(위조된 요청)은 받지 않는다
    if (!(await loadRoster()).has(user.empNo)) throw new Error("명단에서 사용자를 찾을 수 없습니다.");
    const store = readStore();
    if (!isTrackOpen(store.axTrackSettings?.mode)) throw new Error("접수가 마감되었습니다.");
    store.axTrackEntries ??= [];
    const now = new Date().toISOString();
    const fields = {
      track: data.track, title: data.title, features: data.features, description: data.description,
      techStack: data.techStack, expectedImpact: data.expectedImpact, demoUrl: data.demoUrl || undefined,
      thumbnail: data.thumbnail, files: data.files,
    };
    const mine = store.axTrackEntries.find((x) => x.user_id === user.empNo);
    if (mine) {
      const before = [mine.thumbnail, ...(mine.files ?? []).map((f) => f.path)];
      Object.assign(mine, fields, { updatedAt: now });
      writeStore(store);
      await removeUnused(store, before);
      return { ok: true, id: mine.id, created: false };
    }
    const id = crypto.randomUUID();
    store.axTrackEntries.push({ id, user_id: user.empNo, ...fields, createdAt: now });
    writeStore(store);
    return { ok: true, id, created: true };
  });

/** 철회 · 삭제 — 본인은 접수 중일 때만, 협의체 · 관리자는 언제나. */
export const trackWithdraw = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => z.object({ id: z.string().min(1).max(80) }).parse(d))
  .handler(async ({ data }) => {
    const { readStore, writeStore, requireUser } = await import("@/lib/local-store.server");
    const { isTrackOpen } = await import("@/lib/ax-track");
    const user = requireUser();
    const store = readStore();
    const e = (store.axTrackEntries ?? []).find((x) => x.id === data.id);
    if (!e) throw new Error("제출작을 찾을 수 없습니다.");
    const manager = await isManager(user.empNo);
    if (e.user_id !== user.empNo && !manager) throw new Error("본인이 제출한 것만 철회할 수 있습니다.");
    if (!manager && !isTrackOpen(store.axTrackSettings?.mode)) throw new Error("접수가 마감되어 철회할 수 없습니다. AX 담당자에게 문의해주세요.");
    store.axTrackEntries = (store.axTrackEntries ?? []).filter((x) => x.id !== data.id);
    writeStore(store);
    await removeUnused(store, [e.thumbnail, ...(e.files ?? []).map((f) => f.path)]);
    return { ok: true };
  });

/** 협의체 · 관리자용 현황 — 전체 목록(모든 항목) + 실 · 팀별, 날짜별 집계 */
export const trackAdminBoard = createServerFn({ method: "GET" }).handler(async () => {
  const { readStore, requireUser, loadRoster, liveProfile } = await import("@/lib/local-store.server");
  const { isTrackOpen, fmtKst } = await import("@/lib/ax-track");
  const { silOfTeam, normalizeTeam, ORG } = await import("@/lib/org");
  const user = requireUser();
  if (!(await isManager(user.empNo))) throw new Error("AX협의체 인원과 관리자만 볼 수 있습니다.");
  const store = readStore();
  const roster = await loadRoster();
  const rows = [...(store.axTrackEntries ?? [])]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((e) => {
      const p = liveProfile(roster, e.user_id, undefined);
      return {
        id: e.id, track: e.track, title: e.title, features: e.features, description: e.description,
        techStack: e.techStack, expectedImpact: e.expectedImpact, demoUrl: e.demoUrl ?? "",
        thumbnail: e.thumbnail ?? "", fileCount: (e.files ?? []).length,
        createdAt: e.createdAt, updatedAt: e.updatedAt ?? "",
        name: p.name, position: p.position, empNo: e.user_id, ...orgOf(p.team, silOfTeam, normalizeTeam),
      };
    });

  // 실 · 팀별: 조직도 순서대로 모든 팀을 깔고(0건도 보이게), 조직도에 없는 소속은 '기타'로
  const tally = () => ({ ax: 0, idea: 0 });
  const byTeam = new Map<string, { sil: string; team: string; ax: number; idea: number }>();
  for (const g of ORG) for (const t of g.teams) byTeam.set(`${g.name}|${t}`, { sil: g.name, team: t, ...tally() });
  for (const r of rows) {
    const key = `${r.sil}|${r.team}`;
    if (!byTeam.has(key)) byTeam.set(key, { sil: r.sil, team: r.team, ...tally() });
    byTeam.get(key)![r.track]++;
  }
  const teams = [...byTeam.values()];
  const silOrder = [...ORG.map((g) => g.name), "기타"];
  const sils = silOrder
    .map((name) => {
      const list = teams.filter((t) => t.sil === name);
      return { name, ax: list.reduce((s, t) => s + t.ax, 0), idea: list.reduce((s, t) => s + t.idea, 0), teams: list };
    })
    .filter((s) => s.teams.length > 0);

  // 날짜별(한국 날짜) 접수 건수
  const byDay = new Map<string, { ax: number; idea: number }>();
  for (const r of [...rows].reverse()) {
    const day = fmtKst(r.createdAt, false);
    if (!byDay.has(day)) byDay.set(day, tally());
    byDay.get(day)![r.track]++;
  }

  return {
    rows,
    counts: { total: rows.length, ax: rows.filter((r) => r.track === "ax").length, idea: rows.filter((r) => r.track === "idea").length },
    teamCount: new Set(rows.map((r) => r.team)).size,
    sils,
    days: [...byDay.entries()].map(([day, v]) => ({ day, ...v })),
    mode: store.axTrackSettings?.mode ?? "auto",
    open: isTrackOpen(store.axTrackSettings?.mode),
  };
});

/** 협의체 · 관리자: 접수 상태 바꾸기 */
export const trackAdminSetMode = createServerFn({ method: "POST" })
  .inputValidator((d: { mode: "auto" | "open" | "closed" }) => z.object({ mode: z.enum(["auto", "open", "closed"]) }).parse(d))
  .handler(async ({ data }) => {
    const { readStore, writeStore, requireUser } = await import("@/lib/local-store.server");
    const user = requireUser();
    if (!(await isManager(user.empNo))) throw new Error("AX협의체 인원과 관리자만 바꿀 수 있습니다.");
    const store = readStore();
    store.axTrackSettings = { mode: data.mode, by: user.empNo, at: new Date().toISOString() };
    writeStore(store);
    return { ok: true };
  });
