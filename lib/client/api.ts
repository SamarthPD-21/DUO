import type {
  Checkin,
  Cheer,
  ClassInput,
  ClassSlot,
  Dashboard,
  DayGoal,
  DayGoalInput,
  DayPlan,
  Deadline,
  FocusSession,
  DsaOverview,
  DsaSettingsInput,
  JudgeHandle,
  Goal,
  Me,
  Milestone,
  Note,
  NoteInput,
  ProblemEntry,
  ProblemInput,
  ProblemPatch,
  Task,
  SetHandlesInput,
  TimeBlock,
  TimeBlockInput,
  TimeBlockPatch,
  PlanDay,
  Track,
  UserId,
} from "@/lib/types";

export class ApiError extends Error {
  status: number;
  code: string;
  body: unknown;

  constructor(status: number, code: string, body?: unknown) {
    super(code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface RequestOptions {
  method?: Method;
  body?: unknown;
}

export interface TaskInput {
  date: string;
  title: string;
  trackId?: number | null;
  estMinutes?: number;
  priority?: 1 | 2 | 3;
}

export interface TaskPatch {
  title?: string;
  done?: boolean;
  trackId?: number | null;
  estMinutes?: number;
  priority?: 1 | 2 | 3;
  date?: string;
}

export interface FocusInput {
  date: string;
  minutes: number;
  trackId?: number | null;
  taskId?: number | null;
  note?: string;
}

export type CheckinInput = Omit<Checkin, "userId" | "date">;

export interface GoalInput {
  title: string;
  description?: string;
  trackId?: number | null;
  targetDate?: string | null;
}

export interface GoalPatch {
  title?: string;
  description?: string;
  trackId?: number | null;
  targetDate?: string | null;
  status?: "active" | "done";
}

export interface DeadlineInput {
  title: string;
  date: string;
  who: "samu" | "sansu" | "both";
  note?: string;
  isEstimate?: boolean;
}

export interface NotePatch { title?: string; body?: string; pinned?: boolean }

function lockedPayload(payload: unknown): boolean {
  return (
    typeof payload === "object" &&
    payload !== null &&
    (payload as { error?: unknown }).error === "locked"
  );
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    "x-duo": "1",
    Accept: "application/json",
  };

  const init: RequestInit = {
    method: options.method ?? "GET",
    headers,
    credentials: "same-origin",
    cache: "no-store",
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(options.body);
  }

  const response = await fetch(path, init);
  const text = await response.text();

  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = text;
    }
  }

  if (response.status === 401 && path !== "/api/login") {
    if (typeof window !== "undefined") {
      window.location.assign(new URL("/login", window.location.origin).href);
    }
    throw new ApiError(401, "unauthorized");
  }

  if (response.status === 403 && lockedPayload(payload)) {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
    throw new ApiError(403, "locked");
  }

  if (!response.ok) {
    const message =
      typeof payload === "object" && payload !== null && "error" in payload
        ? String((payload as { error: unknown }).error)
        : `Request failed (${response.status})`;
    throw new ApiError(response.status, message, payload);
  }

  return payload as T;
}

function query(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, value);
  }
  const rendered = search.toString();
  return rendered ? `?${rendered}` : "";
}

export const api = {
  login(password: string) {
    return request<{ user: Me }>("/api/login", {
      method: "POST",
      body: { password },
    });
  },

  logout() {
    return request<{ ok: true }>("/api/logout", { method: "POST" });
  },

  changePassword(current: string, next: string) {
    return request<{ ok: true }>("/api/password", { method: "PUT", body: { current, next } });
  },

  getMe() {
    return request<Me>("/api/me");
  },

  getTracks() {
    return request<Track[]>("/api/tracks");
  },

  getTasks(date: string) {
    return request<Task[]>(`/api/tasks${query({ date })}`);
  },

  getDay(date: string) {
    return request<Record<UserId, DayPlan>>(`/api/day${query({ date })}`);
  },

  setMission(date: string, mission: string) {
    return request<{ userId: UserId; date: string; mission: string }>("/api/day/mission", {
      method: "PUT",
      body: { date, mission },
    });
  },

  createDayGoal(input: DayGoalInput) {
    return request<DayGoal>("/api/day-goals", { method: "POST", body: input });
  },

  updateDayGoal(id: number, patch: { title?: string; done?: boolean; trackId?: number | null; sort?: number }) {
    return request<DayGoal>(`/api/day-goals/${id}`, { method: "PATCH", body: patch });
  },

  deleteDayGoal(id: number) {
    return request<{ ok: true }>(`/api/day-goals/${id}`, { method: "DELETE" });
  },

  listClasses() {
    return request<ClassSlot[]>("/api/classes");
  },

  createClass(input: ClassInput) {
    return request<ClassSlot>("/api/classes", { method: "POST", body: input });
  },

  updateClass(id: number, patch: Partial<ClassInput>) {
    return request<ClassSlot>(`/api/classes/${id}`, { method: "PATCH", body: patch });
  },

  deleteClass(id: number) {
    return request<{ ok: true }>(`/api/classes/${id}`, { method: "DELETE" });
  },

  listNotes() {
    return request<Note[]>("/api/notes");
  },

  createNote(input: NoteInput) {
    return request<Note>("/api/notes", { method: "POST", body: input });
  },

  updateNote(id: number, version: number, patch: NotePatch) {
    return request<Note>(`/api/notes/${id}`, {
      method: "PATCH",
      body: { ...patch, version },
    });
  },

  deleteNote(id: number) {
    return request<{ ok: true }>(`/api/notes/${id}`, { method: "DELETE" });
  },

  createTask(input: TaskInput) {
    return request<Task>("/api/tasks", { method: "POST", body: input });
  },

  updateTask(id: number, patch: TaskPatch) {
    return request<Task>(`/api/tasks/${id}`, { method: "PATCH", body: patch });
  },

  deleteTask(id: number) {
    return request<{ ok: true }>(`/api/tasks/${id}`, { method: "DELETE" });
  },

  carryOver(from: string, to: string) {
    return request<{ moved: number }>("/api/tasks/carry-over", {
      method: "POST",
      body: { from, to },
    });
  },

  getFocus(date: string) {
    return request<FocusSession[]>(`/api/focus${query({ date })}`);
  },

  createFocus(input: FocusInput) {
    return request<FocusSession>("/api/focus", { method: "POST", body: input });
  },

  getCheckin(date: string) {
    return request<Checkin | null>(`/api/checkins/${encodeURIComponent(date)}`);
  },

  putCheckin(date: string, input: CheckinInput) {
    return request<Checkin>(`/api/checkins/${encodeURIComponent(date)}`, {
      method: "PUT",
      body: input,
    });
  },

  getGoals(user?: "partner") {
    return request<Goal[]>(`/api/goals${query({ user })}`);
  },

  createGoal(input: GoalInput) {
    return request<Goal>("/api/goals", { method: "POST", body: input });
  },

  updateGoal(id: number, patch: GoalPatch) {
    return request<Goal>(`/api/goals/${id}`, { method: "PATCH", body: patch });
  },

  deleteGoal(id: number) {
    return request<{ ok: true }>(`/api/goals/${id}`, { method: "DELETE" });
  },

  createMilestone(goalId: number, title: string) {
    return request<Milestone>(`/api/goals/${goalId}/milestones`, {
      method: "POST",
      body: { title },
    });
  },

  updateMilestone(id: number, patch: { title?: string; done?: boolean }) {
    return request<Milestone>(`/api/milestones/${id}`, {
      method: "PATCH",
      body: patch,
    });
  },

  deleteMilestone(id: number) {
    return request<{ ok: true }>(`/api/milestones/${id}`, { method: "DELETE" });
  },

  getDeadlines() {
    return request<Deadline[]>("/api/deadlines");
  },

  createDeadline(input: DeadlineInput) {
    return request<Deadline>("/api/deadlines", { method: "POST", body: input });
  },

  updateDeadline(id: number, patch: Partial<DeadlineInput>) {
    return request<Deadline>(`/api/deadlines/${id}`, {
      method: "PATCH",
      body: patch,
    });
  },

  deleteDeadline(id: number) {
    return request<{ ok: true }>(`/api/deadlines/${id}`, { method: "DELETE" });
  },

  getCheers() {
    return request<Cheer[]>("/api/cheers");
  },

  sendCheer(message: string) {
    return request<Cheer>("/api/cheers", {
      method: "POST",
      body: { message },
    });
  },

  markCheerSeen(id: number) {
    return request<{ ok: true }>(`/api/cheers/${id}/seen`, { method: "POST" });
  },

  getDashboard(date: string) {
    return request<Dashboard>(`/api/dashboard${query({ date })}`);
  },

  getDsa(date?: string) {
    return request<DsaOverview>(`/api/dsa${query({ date })}`);
  },

  refreshDsa() {
    return request<DsaOverview>("/api/dsa/refresh", { method: "POST" });
  },

  setHandles(input: SetHandlesInput) {
    return request<JudgeHandle[]>("/api/dsa/handles", { method: "PUT", body: input });
  },

  setDsaSettings(input: DsaSettingsInput) {
    return request<{ dailyTarget: number }>("/api/dsa/settings", { method: "PUT", body: input });
  },

  listProblems(options: { due?: boolean; user?: "partner" } = {}) {
    return request<ProblemEntry[]>(`/api/problems${query({
      due: options.due ? "1" : undefined,
      user: options.user,
    })}`);
  },

  createProblem(input: ProblemInput) {
    return request<ProblemEntry>("/api/problems", { method: "POST", body: input });
  },

  updateProblem(id: number, patch: Omit<ProblemPatch, "revise">) {
    return request<ProblemEntry>(`/api/problems/${id}`, { method: "PATCH", body: patch });
  },

  reviseProblem(id: number, revise: "done" | "again") {
    return request<ProblemEntry>(`/api/problems/${id}`, {
      method: "PATCH",
      body: { revise },
    });
  },

  deleteProblem(id: number) {
    return request<{ ok: true }>(`/api/problems/${id}`, { method: "DELETE" });
  },

  setContestPlan(id: string, going: boolean) {
    return request<{ id: string; going: boolean }>(
      `/api/contests/${encodeURIComponent(id)}/plan`,
      { method: "PUT", body: { going } },
    );
  },

  getPlan(from?: string, days?: number) {
    return request<{ days: PlanDay[] }>(`/api/plan${query({
      from,
      days: days?.toString(),
    })}`);
  },

  createBlock(input: TimeBlockInput) {
    return request<TimeBlock>("/api/blocks", { method: "POST", body: input });
  },

  updateBlock(id: number, patch: TimeBlockPatch) {
    return request<TimeBlock>(`/api/blocks/${id}`, { method: "PATCH", body: patch });
  },

  deleteBlock(id: number) {
    return request<{ ok: true }>(`/api/blocks/${id}`, { method: "DELETE" });
  },
};
