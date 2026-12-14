import type { Dashboard, DayPlan, Me, Task, UserId } from "@/lib/types";

export interface Progress {
  done: number;
  total: number;
}

export interface Dsa {
  solved: number;
  target: number;
}

function bricks(dsa: Dsa | null): Progress {
  if (!dsa) return { done: 0, total: 0 };
  const total = Math.max(0, dsa.target);
  return { done: Math.min(Math.max(0, dsa.solved), total), total };
}

function dsaOf(members: Dashboard["members"] | undefined, id: UserId): Dsa | null {
  const today = members?.[id].today;
  return today ? { solved: today.dsaSolved, target: today.dsaTarget } : null;
}

/**
 * The day wall: one brick per DSA problem in the daily target, per day goal and per task.
 * Finishing every brick wins the day. Problems can only be solved up to today, so a future day
 * holds only what was planned for it.
 */
export function dayProgress({
  me,
  date,
  today,
  tasks,
  plans,
  dashboard,
}: {
  me: Me;
  date: string;
  today: string;
  tasks: Task[];
  plans: Record<UserId, DayPlan> | null;
  dashboard: Dashboard | null;
}) {
  const members = date <= today ? dashboard?.members : undefined;
  const ownDsa = dsaOf(members, me.id);
  const partnerDsa = dsaOf(members, me.partner.id);
  const ownGoals = plans?.[me.id].goals ?? [];
  const partnerGoals = plans?.[me.partner.id].goals ?? [];
  const partnerToday = members?.[me.partner.id].today;
  const own = bricks(ownDsa);
  const other = bricks(partnerDsa);

  const mine: Progress = {
    done: tasks.filter((task) => task.done).length + ownGoals.filter((goal) => goal.done).length + own.done,
    total: tasks.length + ownGoals.length + own.total,
  };
  const partner: Progress = {
    done: (partnerToday?.tasksDone ?? 0) + partnerGoals.filter((goal) => goal.done).length + other.done,
    total: (partnerToday?.tasksTotal ?? 0) + partnerGoals.length + other.total,
  };
  return { mine, partner, ownDsa, partnerDsa };
}
