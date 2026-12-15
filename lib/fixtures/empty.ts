import type { Day, Practice, Week } from "../types";

export const emptyDay: Day = {
  me: {
    id: "samu",
    name: "Samarth",
    nickname: "Samu",
    partner: { id: "sansu", name: "Sanskriti", nickname: "Sansu" },
    today: "2026-12-15",
    now: 1765768350000,
    timeZone: "Asia/Kolkata",
  },
  date: "2026-12-15",
  members: {
    samu: {
      target: 3,
      solved: 0,
      estimated: 0,
      logged: 0,
      mission: "",
      tasks: [],
      focusMinutes: 0,
      checkedIn: false,
    },
    sansu: {
      target: 3,
      solved: 0,
      estimated: 0,
      logged: 0,
      mission: "",
      tasks: [],
      focusMinutes: 0,
      checkedIn: false,
    },
  },
  focus: [],
  checkin: null,
  unread: 0,
  tracks: [],
  marked: false,
  yesterdayOpen: [],
  agenda: { date: "2026-12-15", blocks: [], classes: [], deadlines: [], contests: [], goals: [] },
  connected: [],
};
export const emptyWeek: Week = { me: emptyDay.me, tracks: [], days: [] };
export const emptyPractice: Practice = {
  me: emptyDay.me,
  date: "2026-12-15",
  members: {
    samu: { target: 3, solved: 0, estimated: 0, logged: 0, solves: [] },
    sansu: { target: 3, solved: 0, estimated: 0, logged: 0, solves: [] },
  },
  judges: [],
  contests: [],
  feeds: [
    { platform: "leetcode", goodAt: null, error: null },
    { platform: "codeforces", goodAt: null, error: null },
    { platform: "codechef", goodAt: null, error: null },
  ],
  due: [],
};
