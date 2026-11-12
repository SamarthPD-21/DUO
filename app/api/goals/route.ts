/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "@/lib/server/db";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import {
  date,
  nullableId,
  oneOf,
  text,
  ValidationError,
} from "@/lib/server/validate";
import type { UserId } from "@/lib/types";
export function goalShape(r: any) {
  const milestones = (getDb().prepare(
    "SELECT * FROM milestones WHERE goal_id=? ORDER BY sort,id",
  ).all(r.id) as any[]).map((m) => ({
    id: Number(m.id),
    goalId: Number(m.goal_id),
    title: m.title,
    done: !!m.done,
    sort: Number(m.sort),
  }));
  return {
    id: Number(r.id),
    userId: r.user_id as UserId,
    trackId: r.track_id === null ? null : Number(r.track_id),
    title: r.title,
    description: r.description,
    targetDate: r.target_date,
    status: r.status as "active" | "done",
    createdAt: Number(r.created_at),
    milestones,
    progress: r.status === "done" ? 100 : milestones.length
      ? Math.round(
        100 * milestones.filter((m) => m.done).length / milestones.length,
      )
      : 0,
  };
}
export async function GET(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      q = new URL(req.url).searchParams.get("user");
    const target = q === "partner"
      ? (u === "samu" ? "sansu" : "samu")
      : q === null
      ? u
      : (() => {
        throw new ValidationError("Invalid user");
      })();
    return (getDb().prepare(
      "SELECT * FROM goals WHERE user_id=? ORDER BY created_at,id",
    ).all(target) as any[]).map(goalShape);
  });
}
export async function POST(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      b = await body(req),
      title = text(b.title, "title", 200),
      description = text(b.description ?? "", "description", 2000, false),
      track = nullableId(b.trackId, "trackId"),
      target = b.targetDate === undefined || b.targetDate === null ||
          b.targetDate === ""
        ? null
        : date(b.targetDate, "targetDate"),
      status = b.status === undefined
        ? "active"
        : oneOf(b.status, "status", ["active", "done"] as const);
    if (
      track !== null &&
      !getDb().prepare("SELECT id FROM tracks WHERE id=? AND user_id=?").get(
        track,
        u,
      )
    ) {
      throw new HttpError(404, "not found");
    }
    const id = Number(
      getDb().prepare(
        "INSERT INTO goals(user_id,track_id,title,description,target_date,status,created_at) VALUES(?,?,?,?,?,?,?)",
      ).run(u, track, title, description, target, status, Date.now())
        .lastInsertRowid,
    );
    return goalShape(
      getDb().prepare("SELECT * FROM goals WHERE id=? AND user_id=?").get(
        id,
        u,
      ),
    );
  });
}
