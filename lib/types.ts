export type U = "samu" | "sansu";
export type UserId = U;
export type Who = U | "both";
export type J = "leetcode" | "codeforces" | "codechef";
export type Judge = J;
export type D = string;
export type T = string;
export type Pair<A> = Record<U, A>;
export type Maybe = number | null;
export type Ref = { id: number };
export type Owned = Ref & { userId: U };
export type Created = { createdAt: number };
export type Linked = { trackId: Maybe };
export type Tick = { done: boolean };
export type Span = { start: T; end: T };
export type Ok = { ok: true };
export type Me = {
  id: U;
  name: string;
  nickname: string;
  partner: { id: U; name: string; nickname: string };
  today: D;
  now: number;
  timeZone: string;
};
export type Track = Owned & { name: string; sort: number };
export type TaskIn = Linked & {
  date: D;
  title: string;
  estMinutes: number;
  priority: 1 | 2 | 3;
  pinned: boolean;
};
export type Task = Owned & Created & TaskIn & Tick & { sort: number; doneAt: Maybe };
export type TaskResult = { task: Task; drawMark: boolean };
export type FocusIn = Linked & {
  date: D;
  taskId: Maybe;
  minutes: number;
  note: string;
  requestId: string;
};
export type Focus = Owned & Created & Omit<FocusIn, "requestId">;
export type Checkin = {
  energy: number;
  mood: number;
  hours: number;
  wins: string;
  blockers: string;
  tomorrow: string;
};
export type Cheer = Ref & Created & { fromUser: U; toUser: U; message: string; seen: boolean };
export type GoalIn = Linked & {
  title: string;
  description: string;
  targetDate: D | null;
  status: "active" | "done";
};
export type Step = Ref & Tick & { goalId: number; title: string; sort: number };
export type Goal = Owned & Created & GoalIn & { milestones: Step[] };
export type DeadlineIn = { title: string; date: D; who: Who; note: string; isEstimate: boolean };
export type Deadline = Ref & DeadlineIn;
export type ClassIn = Span & {
  weekday: number;
  title: string;
  location: string;
  who: Who;
  note: string;
};
export type Slot = Ref & Created & ClassIn & { createdBy: U };
export type BlockIn = Linked &
  Span & { date: D; title: string; kind: "focus" | "dsa" | "class" | "other" };
export type Block = Owned & Created & BlockIn & Tick;
export type NoteIn = { title: string; body: string; pinned: boolean };
export type Note = Ref &
  Created &
  NoteIn & { createdBy: U; updatedBy: U; updatedAt: number; version: number };
export type ProblemIn = {
  title: string;
  url: string;
  platform: J | "other";
  difficulty: "easy" | "medium" | "hard" | "unknown";
  topics: string[];
  notes: string;
  solvedOn: D;
};
export type Problem = Owned & Created & ProblemIn & { revisitStage: number; revisitOn: D | null };
export type Contest = {
  id: string;
  platform: J;
  name: string;
  url: string;
  startsAt: number;
  durationS: number;
  going: U[];
};
export type Stats = {
  platform: J;
  handle: string;
  ok: boolean | null;
  error: string | null;
  fetchedAt: Maybe;
  lastGoodAt: Maybe;
  solved: Maybe;
  easy: Maybe;
  medium: Maybe;
  hard: Maybe;
  rating: Maybe;
  maxRating: Maybe;
  rankLabel: string | null;
  contests: Maybe;
};
export type Solve = {
  platform: J | "other";
  title: string;
  url: string | null;
  difficulty: string | null;
  source: "accepted" | "estimated" | "logged";
  solvedAt: Maybe;
};
export type Count = { target: number; solved: number; estimated: number; logged: number };
export type Member = Count & {
  mission: string;
  tasks: Task[];
  focusMinutes: number;
  checkedIn: boolean;
};
export type Agenda = {
  date: D;
  blocks: Block[];
  classes: Slot[];
  deadlines: Deadline[];
  contests: Contest[];
  goals: Goal[];
};
export type Day = {
  me: Me;
  date: D;
  members: Pair<Member>;
  focus: Focus[];
  checkin: Checkin | null;
  unread: number;
  tracks: Track[];
  agenda: Agenda;
  connected: J[];
  marked: boolean;
  yesterdayOpen: Task[];
};
export type Week = { me: Me; days: Agenda[]; tracks: Track[] };
export type Feed = { platform: J; goodAt: Maybe; error: string | null };
export type Practice = {
  me: Me;
  date: D;
  members: Pair<Count & { solves: Solve[] }>;
  judges: Stats[];
  contests: Contest[];
  feeds: Feed[];
  due: Problem[];
};
export type Page<A> = { items: A[]; next: Maybe };
export type Failure = {
  error:
    | "invalid"
    | "unauthorized"
    | "forbidden"
    | "locked"
    | "missing"
    | "conflict"
    | "limited"
    | "too_large"
    | "media"
    | "unavailable"
    | "switched"
    | "internal";
  field?: string;
  note?: Note;
  /** On a focus replay conflict: the record already stored under that request id. */
  focus?: Focus;
  retryAfter?: number;
};

// Compatibility aliases for older route and test imports.
export type TaskInput = TaskIn;
export type FocusInput = FocusIn;
export type CheckinInput = Checkin;
export type GoalInput = GoalIn;
export type DeadlineInput = DeadlineIn;
export type ClassInput = ClassIn;
export type BlockInLegacy = BlockIn;
export type ProblemInput = ProblemIn;
export type ContestPlanInput = { going: boolean };
