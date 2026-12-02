// 로컬 파일 저장소 — Supabase 대신 서버 컴퓨터의 data/db.json 에 저장한다.
// 업로드 파일(썸네일·작품 파일)은 public/media/ 아래에 저장되어 정적으로 서빙된다.
// 서버 함수에서만 import 할 것 (클라이언트 번들 금지).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { getRequest } from "@tanstack/react-start/server";

export type StoreUser = {
  name: string;
  empNo: string;
  position: string;
  team?: string;
  roles: ("participant" | "judge" | "admin")[];
  role: string;
};

export type Store = {
  submissions: any[];
  likes: any[];
  comments: any[];
  evaluations: any[];
  teams: any[];
  /** 사번 → 변경된 비밀번호(sha256). 없으면 아직 초기 비밀번호(주민번호 앞6자리) 상태 */
  passwords: Record<string, string>;
  /** 사번 → 개인정보 동의 시각(ISO) */
  consents: Record<string, string>;
  /** 팀장(평가자) 화면에서 숨길 사번 목록. 기본은 없음 — 관리자가 직접 밴/해제. */
  bannedFromJudges: string[];
  /** 과거 자동 밴 시드를 1회 비웠는지 (마이그레이션 표시) */
  banSeedCleared?: boolean;
  /** 본선 30명 선발 — 작품 id 목록 (본선/예비/제외) */
  selection?: { selected: string[]; reserve: string[]; excluded?: string[] };
  /** 추가 평가 담당 지정 — 평가자 사번 → 담당(추가) 작품 id 목록 (실 범위 밖도 평가 가능) */
  evalAssignments?: Record<string, string[]>;
  /** AI 협의체 혁신과제 선정 — 위원 사번 + 작품 + 선정 이유 */
  councilPicks?: { empNo: string; submissionId: string; reason: string; createdAt: string; updatedAt: string }[];
  /** AI 협의체 정체성 — 위원 사번 → 협의체명·미션·슬로건·바램 */
  councilIdentity?: Record<string, { councilName: string; mission: string; slogan: string; hope: string; updatedAt: string }>;
  /** AX LAB — AX 작품(경진대회 출품작 + 신규 등록작)의 1/2/3단계 분류. key = 작품 id */
  axStage?: Record<string, 1 | 2 | 3>;
  /** AX LAB — 실별 고도화 목표 건수. key = 실 이름(직속 포함) */
  axGoals?: Record<string, number>;
  /** AX LAB — 경진대회 이후 새로 등록한 아이디어(1인당 여러 개 가능) */
  axNewWorks?: {
    id: string; user_id: string; title: string; description: string; techStack: string; createdAt: string;
    /** 첨부 파일 — path 는 /media/ax-newworks/... */
    files?: { name: string; path: string }[];
    /** 경진대회 제출 양식과 같은 항목 */
    features?: string;
    expectedImpact?: string;
    /** 대표 이미지 — /media/ax-newworks/... */
    thumbnail?: string;
  }[];
  /** AX LAB — 안내 자료 (관리자가 직접 등록): 1차 보안검증 프롬프트·배너, SaaS 인증서 */
  axSecurityGuide?: {
    /** 개발 중인 과제에 넣어 쓰는 보안 점검 프롬프트 */
    prompt: string;
    /** 이미지 — /media/... 경로 */
    checklistImage?: string;
    openCriteriaImage?: string;
    saasCertImage?: string;
  };
  /**
   * 표준소스코드 — 관리자가 화면에서 추가 · 수정한 코드 목록.
   * 없으면 기본 코드(ax-code-defaults.ts)를 보여주고, 처음 수정하는 순간 기본 코드째로 저장된다.
   */
  axCodeLib?: {
    id: string; category: string; title: string; description: string; language: string; code: string;
    updatedAt?: string; updatedByName?: string;
  }[];
  /**
   * 2026 AX 혁신사례 공유회 — Track 제출. 한 사람이 한 건(AX Track 또는 Idea Track 중 하나)만 낸다.
   * 파일 경로는 /media/ax-track/...
   */
  axTrackEntries?: {
    id: string; user_id: string; track: "ax" | "idea";
    title: string; features: string; description: string; techStack: string; expectedImpact: string;
    /** 시연 주소 (선택) */
    demoUrl?: string;
    thumbnail?: string;
    files?: { name: string; path: string }[];
    createdAt: string; updatedAt?: string;
  }[];
  /** 공유회 접수 상태 — auto(마감일 기준) · open(계속 받기) · closed(마감) */
  axTrackSettings?: { mode: "auto" | "open" | "closed"; by?: string; at?: string };
  /** AX LAB — 취소되어 반납된 SaaS 번호. 같은 번호를 다시 발급하지 않기 위해 남겨 둔다. */
  axRetiredSaas?: {
    number: string; category: string; year: string; seq: number;
    issuedAt: string; issuedBy: string; issuedByName: string;
    retiredAt: string; reason: string;
  }[];
  /** AX LAB — 고도화 신청 (경진대회 작품 또는 신규 등록작 기준) */
  axRequests?: {
    id: string;
    workId: string;
    workSource: "contest" | "new";
    user_id: string;
    /**
     * 신청(requested) → [AX 담당자 승인] → 지원방안 수립(planning) → [이메일 통보]
     * → 고도화·재점검(developing) → [본인 SaaS 승인 신청] → 승인 협의(review)
     * → [AX협의체 승인] → SaaS 인증(issued, 번호 발급 → registeredAt 업무시스템 등록)
     * 반려는 rejected. 승인 협의에서 반려하면 developing 으로 되돌린다.
     */
    status: "requested" | "planning" | "developing" | "review" | "issued" | "rejected";
    /** AX협의체가 세운 고도화 지원방안 — 신청자에게 그대로 보인다 */
    plan?: { text: string; by: string; byName: string; at: string };
    /** 지원방안을 이메일로 통보한 시각 (= 고도화 시작) */
    notifiedAt?: string;
    /** 업무시스템 등록 완료 */
    registeredAt?: string;
    registeredBy?: string;
    registeredByName?: string;
    /** 서비스 접속 링크 — 관리자가 넣는다. 작품을 누르면 이 주소로 바로 열린다 */
    serviceUrl?: string;
    /**
     * 단계마다 올린 최신 결과물 — 마지막 것이 현재 버전.
     * request: 고도화 신청 때 / saas: SaaS 승인 신청 때
     */
    versions?: {
      kind: "request" | "saas";
      at: string;
      securityScore: number;
      note: string;
      link: string;
      filePath?: string;
      fileName?: string;
    }[];
    createdAt: string;
    updatedAt: string;
    /** 반려 사유 — 신청자에게 그대로 보여준다. */
    rejectReason?: string;
    /**
     * 어느 관문에서 되돌아왔는지 —
     * request: 1단계 신청 반려 / review: 3단계 승인 검토 반려 / saasCancel: SaaS 등록 취소
     */
    rejectedFrom?: "request" | "review" | "saasCancel";
    rejectedAt?: string;
    /** 발급된 SaaS 등록번호 */
    saas?: {
      number: string;      // TZAXHR26001
      category: string;    // HR
      year: string;        // 26
      seq: number;         // 1
      issuedAt: string;
      issuedBy: string;    // 발급한 협의체 인원 사번
      issuedByName: string;
    };
    /** 신청서 상세 내용 */
    form?: {
      painPoint: string;            // 1. 활용할 업무와 현재의 불편함
      improvementTypes: string[];   // 2. 고도화하고 싶은 내용(유형) — 기능보완/업무프로세스연결/사용성개선/보안검토
      improvementDetail: string;    // 2. 상세 설명
      neededSupport?: string;       // 3. 고도화에 필요한 지원 (본인이 고도화하며 필요한 것)
      expectedDone?: string;        // 4. 예상 개발 완료 기간
      expectedUsers: string;        // 4. 예상 사용자 수
      expectedImpact: string;       // 5. 기대 효과
      dataTypes: string[];          // 6. 사용 데이터 — 개인정보/회사내부정보/공개데이터/아직미정
      referenceLink: string;        // 7. 프로그램·문서 링크
      attachmentPath?: string;      // 8. 소개 자료 첨부 (선택)
      attachmentName?: string;
    };
  }[];
};

// 기본 밴 없음 — 숨김은 관리자 화면에서 직접 지정한다.
const EMPTY: Store = {
  submissions: [], likes: [], comments: [], evaluations: [], teams: [],
  passwords: {}, consents: {}, bannedFromJudges: [], selection: { selected: [], reserve: [], excluded: [] },
  evalAssignments: {}, councilPicks: [], councilIdentity: {},
  axStage: {}, axGoals: {}, axNewWorks: [], axRequests: [],
};

/** 작품 상세에 보여줄 첨부 한 건 */
export type WorkFile = { id: string; file_name: string; signedUrl: string; label?: string };

/**
 * 작품에 딸린 첨부를 모두 모은다 — 등록할 때 올린 파일 + 고도화 · SaaS 승인 신청 때 올린 결과물 파일.
 * 신규 등록작은 파일을 신청 단계에서만 올리는 경우가 많아, 등록 첨부만 보여 주면 "첨부 없음"으로 보인다.
 * 반려된 신청은 구성원 화면에서 없는 것으로 취급하므로(includeRejected=false) 그 파일도 뺀다. 관리자는 모두 본다.
 */
export function workAttachments(store: Store, workId: string, base: any[], includeRejected = false): WorkFile[] {
  const out: WorkFile[] = [];
  const seen = new Set<string>();
  const push = (name: string | undefined, url: string | undefined, label?: string) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    out.push({ id: `${workId}-${out.length}`, file_name: name || "첨부파일", signedUrl: url, ...(label ? { label } : {}) });
  };
  // 신청 첨부 경로 → 내려받기 주소 (예전 건은 앞부분 없이 저장돼 있다)
  const url = (path?: string) => (!path ? "" : path.startsWith("/") ? path : `/media/ax-attachments/${path}`);
  for (const f of base ?? []) push(f.file_name ?? f.name, f.signedUrl ?? f.path, f.label);
  const KIND: Record<string, string> = { request: "고도화 신청", saas: "SaaS 승인 신청" };
  for (const r of store.axRequests ?? []) {
    if (r.workId !== workId) continue;
    if (!includeRejected && r.status === "rejected") continue;
    for (const v of r.versions ?? []) push(v.fileName, url(v.filePath), KIND[v.kind] ?? "신청");
    push(r.form?.attachmentName, url(r.form?.attachmentPath), "고도화 신청"); // 버전 기록이 생기기 전의 옛 신청
  }
  return out;
}

function storePath() {
  return join(process.cwd(), "data", "db.json");
}

let migratedOnce = false;

export function readStore(): Store {
  let store: Store;
  try {
    const raw = readFileSync(storePath(), "utf8");
    store = { ...EMPTY, ...JSON.parse(raw) };
  } catch {
    return { ...EMPTY };
  }
  if (!migratedOnce) {
    migratedOnce = true;
    let dirty = false;
    // 예전에 자동으로 넣었던 밴 시드를 1회만 비운다. 이후 관리자 밴은 그대로 유지.
    if (!store.banSeedCleared) {
      store.bannedFromJudges = [];
      store.banSeedCleared = true;
      dirty = true;
    }
    // 새로 등록한 작품은 분류를 거치지 않고 바로 3단계(고도화)로 둔다.
    for (const w of store.axNewWorks ?? []) {
      store.axStage ??= {};
      if (store.axStage[w.id] === undefined) {
        store.axStage[w.id] = 3;
        dirty = true;
      }
    }
    // 4단계(적용완료)를 없앴다 — 남아 있던 4단계 작품은 3단계(고도화)로 옮긴다.
    for (const [id, v] of Object.entries(store.axStage ?? {})) {
      if ((v as number) === 4) {
        store.axStage![id] = 3;
        dirty = true;
      }
    }
    if (dirty) writeStore(store);
  }
  return store;
}

export function writeStore(store: Store) {
  const path = storePath();
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, JSON.stringify(store, null, 2));
  renameSync(tmp, path);
}

/** 클라이언트(auth-attacher)가 붙여주는 x-teczen-user 헤더에서 로그인 사용자 읽기 */
export function getRequestUser(): StoreUser | null {
  const request = getRequest();
  const header = request?.headers?.get("x-teczen-user");
  if (!header) return null;
  try {
    return JSON.parse(Buffer.from(header, "base64").toString("utf8"));
  } catch {
    return null;
  }
}

export function requireUser(): StoreUser {
  const user = getRequestUser();
  if (!user?.empNo) throw new Error("로그인이 필요합니다.");
  return user;
}

export function hashPassword(pw: string): string {
  return createHash("sha256").update(pw).digest("hex");
}

// 고아 작품(소속 실에 평가할 사람이 본인뿐인 작품 — 예: 직속 부서 팀장 본인 작품)을
// 자동으로 담당하는 평가자. 관리자가 개별 지정하지 않아도 이 사람 목록에 뜬다.
//   82211489 이재용
export const FALLBACK_EVALUATOR_EMP_NOS = ["82211489"];

/** 헤더의 역할 주장을 믿지 않고, DB 명단(서버 원본)에서 실제 역할을 재확인한다. */
async function requireRosterRole(roles: DbRole[], message: string): Promise<StoreUser> {
  const user = requireUser();
  const roster = await loadRoster();
  const person = roster.get(user.empNo);
  if (!person || !roles.some((r) => person.roles.includes(r))) throw new Error(message);
  return user;
}

export async function requireAdmin(): Promise<StoreUser> {
  return requireRosterRole(["admin"], "관리자 권한이 필요합니다.");
}

export async function requireJudgeOrAdmin(): Promise<StoreUser> {
  return requireRosterRole(["judge", "admin"], "심사위원 또는 관리자만 볼 수 있습니다.");
}

export function profileOf(user: StoreUser) {
  return { name: user.name, team: user.team ?? "", position: user.position, employee_no: user.empNo };
}

/**
 * 사번(user_id)의 최신 프로필을 DB 명단에서 조회한다.
 * 명단에 있으면 DB 기준(팀·직급·이름 최신)으로, 없으면 저장된 스냅샷으로 대체.
 * → 제출 이후 DB에서 팀을 채워 넣어도 갤러리/상세에 바로 반영된다.
 */
export function liveProfile(
  roster: Map<string, DbPerson>,
  empNo: string,
  fallback?: { name?: string; team?: string; position?: string },
) {
  const p = roster.get(empNo);
  if (p) return { name: p.name, team: p.team ?? "", position: p.position, employee_no: empNo };
  return {
    name: fallback?.name ?? "",
    team: fallback?.team ?? "",
    position: fallback?.position ?? "",
    employee_no: empNo,
  };
}

export function mediaUrl(bucket: string, path: string) {
  return path ? `/media/${bucket}/${path}` : "";
}

// ---------- DB 파일(사용자 명단) 파서 ----------

export type DbRole = "participant" | "judge" | "admin";
export type DbPerson = {
  name: string;
  position: string;
  team: string;
  empNo: string;
  password: string; // 주민번호 앞 6자리
  roles: DbRole[];
};

const SECTION_ROLES: Record<string, DbRole> = {
  참여자: "participant",
  평가자: "judge",
  관리자: "admin",
};

export function parseRosterText(text: string): Map<string, DbPerson> {
  const people = new Map<string, DbPerson>();
  let currentRole: DbRole | null = null;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const compact = line.replace(/\s+/g, "");
    if (SECTION_ROLES[compact]) {
      currentRole = SECTION_ROLES[compact];
      continue;
    }
    if (!currentRole) continue;
    if (compact.includes("이름") && compact.includes("사번")) continue; // 헤더 행

    const tokens = line.split(/\s+/).filter(Boolean);
    const empNo = tokens.find((t) => /^\d{7,}$/.test(t));
    if (!empNo) continue;

    const afterEmpNo = tokens.slice(tokens.indexOf(empNo) + 1);
    const password =
      afterEmpNo.find((t) => /^\d{6}$/.test(t)) ??
      tokens.filter((t) => /^\d{6}$/.test(t) && t !== empNo).pop();
    if (!password) continue;

    const words = tokens.filter((t) => !/^\d+$/.test(t));
    const name = words[0];
    const position = words[1] ?? "";
    const team = words[2] ?? ""; // DB 파일에 직급 뒤 팀명을 추가하면 표시된다
    if (!name) continue;

    const existing = people.get(empNo);
    if (existing) {
      if (!existing.roles.includes(currentRole)) existing.roles.push(currentRole);
      if (team && !existing.team) existing.team = team;
    } else {
      people.set(empNo, { name, position, team, empNo, password, roles: [currentRole] });
    }
  }
  return people;
}

export async function loadRoster(): Promise<Map<string, DbPerson>> {
  const candidates = [
    process.env.DB_FILE,
    join(process.cwd(), "DB"),
    join(process.cwd(), "DB.txt"),
    join(process.cwd(), "db"),
    join(process.cwd(), "db.txt"),
  ].filter(Boolean) as string[];

  for (const path of candidates) {
    if (existsSync(path)) return parseRosterText(readFileSync(path, "utf8"));
  }
  throw new Error("DB 파일을 찾을 수 없습니다. 프로젝트 폴더에 'DB' 파일을 두세요.");
}
