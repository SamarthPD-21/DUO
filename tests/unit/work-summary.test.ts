import test from "node:test";
import assert from "node:assert/strict";
import {
  axisStep,
  jointRun,
  pairsKey,
  personalBest,
  totalLine,
  valuesFor,
  weekMessage,
} from "../../client/today/weekSummary";
import type { WorkDay } from "../../shared/types";

function day(date: string, samu: number[], sansu: number[]): WorkDay {
  return {
    date,
    members: {
      samu: { tasks: samu[0], focusMinutes: samu[1], solved: samu[2] },
      sansu: { tasks: sansu[0], focusMinutes: sansu[1], solved: sansu[2] },
    },
  };
}

const fixture: WorkDay[] = [
  day("2026-12-10", [2, 30, 1], [1, 10, 0]),
  day("2026-12-11", [0, 0, 0], [2, 20, 1]),
  day("2026-12-12", [1, 15, 0], [0, 0, 0]),
  day("2026-12-13", [3, 45, 2], [1, 25, 1]),
  day("2026-12-14", [0, 0, 0], [0, 0, 0]),
  day("2026-12-15", [2, 20, 1], [2, 15, 1]),
  day("2026-12-16", [2, 10, 0], [1, 5, 1]),
];

test("sums tasks and exposes personal bests over the previous six days", () => {
  const values = valuesFor(fixture, "tasks");
  assert.equal(totalLine("tasks", values), "17 tasks done together");
  assert.equal(personalBest(values, 0), 3);
  assert.equal(personalBest(values, 1), 2);
});

test("counts a joint run ending today and respects yesterday grace", () => {
  const values = valuesFor(fixture, "tasks");
  assert.equal(jointRun(values), 2);

  const endedYesterday = valuesFor(
    fixture.map((item, index) =>
      index === 6
        ? { ...item, members: { ...item.members, samu: { ...item.members.samu, tasks: 0 } } }
        : item,
    ),
    "tasks",
  );
  // Grace: today is still open, so the run counts back from yesterday (one joint day before a gap).
  assert.equal(jointRun(endedYesterday), 1);
  assert.equal(weekMessage("tasks", endedYesterday), "You both finished tasks on 3 of the last 7 days.");
});

test("breaks a run on a gap silently", () => {
  const gapped = valuesFor(
    fixture.map((item, index) =>
      index === 5
        ? { ...item, members: { ...item.members, sansu: { ...item.members.sansu, tasks: 0 } } }
        : item,
    ),
    "tasks",
  );
  assert.equal(jointRun(gapped), 1);
  assert.equal(weekMessage("tasks", gapped), "You both finished tasks today.");
});

test("uses solved and focus phrasing and handles empty/solo states", () => {
  const solved = valuesFor(fixture, "solved");
  // Samu has not solved today, so the message must not claim you both practised today.
  assert.equal(weekMessage("solved", solved), "You both solved problems on 2 of the last 7 days.");
  const bothSolvedToday = valuesFor(
    fixture.map((item, index) =>
      index === 6
        ? { ...item, members: { ...item.members, samu: { ...item.members.samu, solved: 1 } } }
        : item,
    ),
    "solved",
  );
  assert.equal(weekMessage("solved", bothSolvedToday), "You both solved problems 2 days running.");

  const focus = valuesFor(fixture, "focusMinutes");
  assert.equal(totalLine("focusMinutes", focus), "195 focus minutes together");

  const solo = valuesFor(
    fixture.map((item) => ({
      ...item,
      members: { ...item.members, sansu: { tasks: 0, focusMinutes: 0, solved: 0 } },
    })),
    "tasks",
  );
  assert.equal(weekMessage("tasks", solo), "Every task counts.");

  const empty = valuesFor(
    fixture.map((item) => ({
      ...item,
      members: {
        samu: { tasks: 0, focusMinutes: 0, solved: 0 },
        sansu: { tasks: 0, focusMinutes: 0, solved: 0 },
      },
    })),
    "tasks",
  );
  assert.equal(weekMessage("tasks", empty), "There’s room for a fresh start.");
  assert.equal(personalBest(empty, 0), null);
});

test("picks a readable axis step and a stable key", () => {
  assert.equal(axisStep(8), 5);
  assert.equal(axisStep(0), 1);
  assert.equal(
    pairsKey("tasks", [
      [1, 2],
      [0, 0],
    ]),
    "1-2|0-0|tasks",
  );
});
