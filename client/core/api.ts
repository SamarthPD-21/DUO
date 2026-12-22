import type {
  Block,
  BlockInput,
  Checkin,
  Cheer,
  ClassInput,
  Contest,
  Deadline,
  DeadlineInput,
  Day,
  Failure,
  FocusSession,
  FocusInput,
  Goal,
  GoalInput,
  Me,
  Note,
  NoteInput,
  Ok,
  Page,
  Practice,
  PracticeHistory,
  Problem,
  ProblemInput,
  ClassSlot,
  JudgeStats,
  Milestone,
  Task,
  TaskInput,
  TaskResult,
  Track,
  Week,
} from "@/shared/types";
import type { Judge } from "@/shared/types";
import { ownerSwitched, signedInOwner } from "./identity";

export class ApiError extends Error {
  status: number;
  code: Failure["error"];
  field?: string;
  note?: Note;
  focus?: FocusSession;
  retryAfter?: number;
  constructor(status: number, body: Failure | null) {
    super(body?.error ?? `error_${status}`);
    this.status = status;
    this.code = body?.error ?? "internal";
    this.field = body?.field;
    this.note = body?.note;
    this.focus = body?.focus;
    this.retryAfter = body?.retryAfter;
  }
}

export type SettingsPatch = Partial<Record<Judge, string>> & {
  target?: number;
  expectedHandles?: Partial<Record<Judge, string>>;
};

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type ReqOpts = { signal?: AbortSignal };

function isFailure(payload: unknown, code: Failure["error"]): boolean {
  return Boolean(payload) && typeof payload === "object" && (payload as { error?: string }).error === code;
}

async function request<T>(path: string, method: Method = "GET", body?: unknown, opts?: ReqOpts): Promise<T> {
  const headers: Record<string, string> = { "x-duo": "1", Accept: "application/json" };
  const owner = signedInOwner();
  if (owner) headers["x-duo-owner"] = owner;
  const init: RequestInit = {
    method,
    headers,
    credentials: "same-origin",
    cache: "no-store",
    signal: opts?.signal,
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  const res = await fetch(path, init);
  const text = await res.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }
  if (res.status === 401 && path !== "/api/login") {
    if (typeof window !== "undefined") window.location.replace(`${window.location.origin}/login`);
    throw new ApiError(401, { error: "unauthorized" });
  }
  if (res.status === 403 && isFailure(payload, "locked")) {
    if (typeof window !== "undefined") window.location.reload();
    throw new ApiError(403, { error: "locked" });
  }
  if (res.status === 409 && isFailure(payload, "switched")) {
    ownerSwitched();
    throw new ApiError(409, { error: "switched" });
  }
  if (!res.ok)
    throw new ApiError(res.status, payload && typeof payload === "object" ? (payload as Failure) : null);
  return payload as T;
}

export function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

const q = (params: Record<string, string | number | undefined>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") s.set(k, String(v));
  const t = s.toString();
  return t ? `?${t}` : "";
};

export const api = {
  login: (password: string) => request<Me>("/api/login", "POST", { password }),
  logout: () => request<Ok>("/api/logout", "POST", {}),
  changePassword: (current: string, next: string) => request<Ok>("/api/password", "PUT", { current, next }),
  me: (signal?: AbortSignal) => request<Me>("/api/me", "GET", undefined, { signal }),
  day: (date: string, signal?: AbortSignal) =>
    request<Day>(`/api/day${q({ date })}`, "GET", undefined, { signal }),
  week: (from: string, signal?: AbortSignal) =>
    request<Week>(`/api/week${q({ from })}`, "GET", undefined, { signal }),
  practice: (date: string, signal?: AbortSignal) =>
    request<Practice>(`/api/practice${q({ date })}`, "GET", undefined, { signal }),
  practiceHistory: (signal?: AbortSignal) =>
    request<PracticeHistory>("/api/practice/history", "GET", undefined, { signal }),
  tracks: (signal?: AbortSignal) => request<Track[]>("/api/tracks", "GET", undefined, { signal }),
  createTrack: (name: string) => request<Track>("/api/tracks", "POST", { name }),
  renameTrack: (id: number, name: string) => request<Track>(`/api/tracks/${id}`, "PATCH", { name }),
  deleteTrack: (id: number) => request<Ok>(`/api/tracks/${id}`, "DELETE"),
  setIntention: (date: string, mission: string) =>
    request<Ok>(`/api/intentions/${encodeURIComponent(date)}`, "PUT", { mission }),
  createTask: (input: TaskInput) => request<Task>("/api/tasks", "POST", input),
  updateTask: (id: number, patch: Partial<TaskInput & { done: boolean }>) =>
    request<TaskResult>(`/api/tasks/${id}`, "PATCH", patch),
  deleteTask: (id: number) => request<Ok>(`/api/tasks/${id}`, "DELETE"),
  createFocus: (input: FocusInput) => request<FocusSession>("/api/focus", "POST", input),
  deleteFocus: (id: number) => request<Ok>(`/api/focus/${id}`, "DELETE"),
  patchCheckin: (date: string, patch: Partial<Checkin>) =>
    request<Checkin>(`/api/checkins/${encodeURIComponent(date)}`, "PATCH", patch),
  cheers: (before?: number, signal?: AbortSignal) =>
    request<Page<Cheer>>(`/api/cheers${q({ before })}`, "GET", undefined, { signal }),
  sendCheer: (message: string) => request<Cheer>("/api/cheers", "POST", { message }),
  markCheerSeen: (id: number) => request<Ok>(`/api/cheers/${id}/seen`, "PUT", {}),
  goals: (signal?: AbortSignal) => request<Goal[]>("/api/goals", "GET", undefined, { signal }),
  createGoal: (input: GoalInput) => request<Goal>("/api/goals", "POST", input),
  updateGoal: (id: number, patch: Partial<GoalInput>) => request<Goal>(`/api/goals/${id}`, "PATCH", patch),
  deleteGoal: (id: number) => request<Ok>(`/api/goals/${id}`, "DELETE"),
  createMilestone: (goalId: number, title: string) =>
    request<Milestone>(`/api/goals/${goalId}/milestones`, "POST", { title }),
  updateMilestone: (id: number, patch: { title?: string; done?: boolean }) =>
    request<Milestone>(`/api/milestones/${id}`, "PATCH", patch),
  deleteMilestone: (id: number) => request<Ok>(`/api/milestones/${id}`, "DELETE"),
  deadlines: (signal?: AbortSignal) => request<Deadline[]>("/api/deadlines", "GET", undefined, { signal }),
  createDeadline: (input: DeadlineInput) => request<Deadline>("/api/deadlines", "POST", input),
  updateDeadline: (id: number, patch: Partial<DeadlineInput>) =>
    request<Deadline>(`/api/deadlines/${id}`, "PATCH", patch),
  deleteDeadline: (id: number) => request<Ok>(`/api/deadlines/${id}`, "DELETE"),
  classes: (signal?: AbortSignal) => request<ClassSlot[]>("/api/classes", "GET", undefined, { signal }),
  createClass: (input: ClassInput) => request<ClassSlot>("/api/classes", "POST", input),
  updateClass: (id: number, patch: Partial<ClassInput>) =>
    request<ClassSlot>(`/api/classes/${id}`, "PATCH", patch),
  deleteClass: (id: number) => request<Ok>(`/api/classes/${id}`, "DELETE"),
  createBlock: (input: BlockInput) => request<Block>("/api/blocks", "POST", input),
  updateBlock: (id: number, patch: Partial<BlockInput & { done: boolean }>) =>
    request<Block>(`/api/blocks/${id}`, "PATCH", patch),
  deleteBlock: (id: number) => request<Ok>(`/api/blocks/${id}`, "DELETE"),
  notes: (signal?: AbortSignal) => request<Note[]>("/api/notes", "GET", undefined, { signal }),
  createNote: (input: NoteInput) => request<Note>("/api/notes", "POST", input),
  updateNote: (id: number, version: number, patch: Partial<NoteInput>) =>
    request<Note>(`/api/notes/${id}`, "PATCH", { version, ...patch }),
  deleteNote: (id: number, version: number) => request<Ok>(`/api/notes/${id}${q({ version })}`, "DELETE"),
  /**
   * Saves changed handles and the daily target in one request. The server validates every field
   * before writing, so either all of it is saved or none of it is.
   */
  saveSettings: (patch: SettingsPatch) => request<JudgeStats[]>("/api/handles", "PUT", patch),
  sync: (force: boolean) => request<Ok>("/api/sync", "POST", { force }),
  problems: (before?: number, signal?: AbortSignal) =>
    request<Page<Problem>>(`/api/problems${q({ before })}`, "GET", undefined, { signal }),
  createProblem: (input: ProblemInput) => request<Problem>("/api/problems", "POST", input),
  updateProblem: (id: number, patch: Partial<ProblemInput>) =>
    request<Problem>(`/api/problems/${id}`, "PATCH", patch),
  reviewProblem: (id: number, action: "done" | "again", stage: number) =>
    request<Problem>(`/api/problems/${id}/review`, "POST", { action, stage }),
  deleteProblem: (id: number) => request<Ok>(`/api/problems/${id}`, "DELETE"),
  setContestPlan: (id: string, going: boolean) =>
    request<Contest>(`/api/contests/${encodeURIComponent(id)}/plan`, "PUT", { going }),
};
