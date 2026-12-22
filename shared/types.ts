export type UserId = "samu" | "sansu";
export type Who = UserId | "both";
export type Judge = "leetcode" | "codeforces" | "codechef";
export type IsoDate = string;
export type ClockTime = string;
export type Pair<A> = Record<UserId, A>;
type Maybe = number | null;
type Ref = { id: number };
type Owned = Ref & { userId: UserId };
type Created = { createdAt: number };
type Linked = { trackId: Maybe };
type Tick = { done: boolean };
type Span = { start: ClockTime; end: ClockTime };
export type Ok = { ok: true };
export type Me = {
  id: UserId;
  name: string;
  nickname: string;
  partner: { id: UserId; name: string; nickname: string };
  today: IsoDate;
  now: number;
  timeZone: string;
};
export type Track = Owned & { name: string; sort: number };
export type TaskInput = Linked & {
  date: IsoDate;
  title: string;
  estMinutes: number;
  priority: 1 | 2 | 3;
  pinned: boolean;
};
export type Task = Owned & Created & TaskInput & Tick & { sort: number; doneAt: Maybe };
export type TaskResult = { task: Task; drawMark: boolean };
export type FocusInput = Linked & {
  date: IsoDate;
  taskId: Maybe;
  minutes: number;
  note: string;
  requestId: string;
};
export type FocusSession = Owned & Created & Omit<FocusInput, "requestId">;
export type Checkin = {
  energy: number;
  mood: number;
  hours: number;
  wins: string;
  blockers: string;
  tomorrow: string;
};
export type Cheer = Ref & Created & { fromUser: UserId; toUser: UserId; message: string; seen: boolean };
export type GoalInput = Linked & {
  title: string;
  description: string;
  targetDate: IsoDate | null;
  status: "active" | "done";
};
export type Milestone = Ref & Tick & { goalId: number; title: string; sort: number };
export type Goal = Owned & Created & GoalInput & { milestones: Milestone[] };
export type DeadlineInput = { title: string; date: IsoDate; who: Who; note: string; isEstimate: boolean };
export type Deadline = Ref & DeadlineInput;
export type ClassInput = Span & {
  weekday: number;
  title: string;
  location: string;
  who: Who;
  note: string;
};
export type ClassSlot = Ref & Created & ClassInput & { createdBy: UserId };
export type BlockInput = Linked &
  Span & { date: IsoDate; title: string; kind: "focus" | "dsa" | "class" | "other" };
export type Block = Owned & Created & BlockInput & Tick;
export type NoteInput = { title: string; body: string; pinned: boolean };
export type Note = Ref &
  Created &
  NoteInput & { createdBy: UserId; updatedBy: UserId; updatedAt: number; version: number };
export type ProblemInput = {
  title: string;
  url: string;
  platform: Judge | "other";
  difficulty: "easy" | "medium" | "hard" | "unknown";
  topics: string[];
  notes: string;
  solvedOn: IsoDate;
};
export type Problem = Owned & Created & ProblemInput & { revisitStage: number; revisitOn: IsoDate | null };
export type Contest = {
  id: string;
  platform: Judge;
  name: string;
  url: string;
  startsAt: number;
  durationS: number;
  going: UserId[];
};
export type JudgeStats = {
  platform: Judge;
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
  platform: Judge | "other";
  title: string;
  url: string | null;
  difficulty: string | null;
  source: "accepted" | "estimated" | "logged";
  solvedAt: Maybe;
};
export type SolveCount = { target: number; solved: number; estimated: number; logged: number };
export type MemberDay = SolveCount & {
  mission: string;
  tasks: Task[];
  focusMinutes: number;
  checkedIn: boolean;
};
export type Agenda = {
  date: IsoDate;
  blocks: Block[];
  classes: ClassSlot[];
  deadlines: Deadline[];
  contests: Contest[];
  goals: Goal[];
};
export type WorkCount = { tasks: number; focusMinutes: number; solved: number };
export type WorkDay = { date: IsoDate; members: Pair<WorkCount> };
export type Day = {
  me: Me;
  date: IsoDate;
  members: Pair<MemberDay>;
  focus: FocusSession[];
  checkin: Checkin | null;
  unread: number;
  /** The newest message between the two, whoever sent it. */
  lastCheer: Cheer | null;
  tracks: Track[];
  agenda: Agenda;
  connected: Judge[];
  marked: boolean;
  yesterdayOpen: Task[];
  work: WorkDay[];
};
export type Week = { me: Me; days: Agenda[]; tracks: Track[] };
type Feed = { platform: Judge; goodAt: Maybe; error: string | null };
export type Practice = {
  me: Me;
  date: IsoDate;
  members: Pair<SolveCount & { solves: Solve[] }>;
  judges: JudgeStats[];
  contests: Contest[];
  feeds: Feed[];
  due: Problem[];
};
/** One person's counted solves on one date, with nothing that identifies a problem. */
export type DayCount = { solved: number; estimated: number; logged: number };
/** The last 28 dates through the planner's today, oldest first. */
export type PracticeHistory = { through: IsoDate; days: { date: IsoDate; members: Pair<DayCount> }[] };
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
  focus?: FocusSession;
  retryAfter?: number;
};
