import { test, expect, storageStateFor, todayInAppTz, uniqueTitle } from "./fixtures";
import type { Goal, Task, Track } from "../../lib/types";

// Each person may read the partner's dashboard and goals, but never change their data.
test.describe("cross-user isolation", () => {
  test("a partner cannot edit or delete someone else's task", async ({ samuApi, sansuApi }) => {
    const created = await samuApi.post("/api/tasks", {
      data: { date: todayInAppTz(), title: uniqueTitle("Samu only"), estMinutes: 25, priority: 2 },
    });
    expect(created.status()).toBe(200);
    const task = (await created.json()) as Task;

    expect((await sansuApi.patch(`/api/tasks/${task.id}`, { data: { done: true } })).status()).toBe(404);
    expect((await sansuApi.delete(`/api/tasks/${task.id}`)).status()).toBe(404);

    const sansuTasks = (await (await sansuApi.get(`/api/tasks?date=${task.date}`)).json()) as Task[];
    expect(sansuTasks.map((t) => t.id)).not.toContain(task.id);

    const samuTasks = (await (await samuApi.get(`/api/tasks?date=${task.date}`)).json()) as Task[];
    expect(samuTasks.find((t) => t.id === task.id)?.done).toBe(false);
  });

  test("a partner cannot attach their task to someone else's track", async ({ samuApi, sansuApi }) => {
    const samuTracks = (await (await samuApi.get("/api/tracks")).json()) as Track[];
    const response = await sansuApi.post("/api/tasks", {
      data: { date: todayInAppTz(), title: uniqueTitle("Borrowed track"), trackId: samuTracks[0].id },
    });
    expect([400, 404]).toContain(response.status());
  });

  test("partner goals are readable but not writable", async ({ samuApi, sansuApi }) => {
    const created = await samuApi.post("/api/goals", { data: { title: uniqueTitle("Kaggle Master") } });
    expect(created.status()).toBe(200);
    const goal = (await created.json()) as Goal;

    const partnerGoals = (await (await sansuApi.get("/api/goals?user=partner")).json()) as Goal[];
    expect(partnerGoals.map((g) => g.id)).toContain(goal.id);

    expect((await sansuApi.patch(`/api/goals/${goal.id}`, { data: { status: "done" } })).status()).toBe(404);
    expect((await sansuApi.post(`/api/goals/${goal.id}/milestones`, { data: { title: "sneaky" } })).status()).toBe(404);
  });

  test("mutations without the CSRF header are refused", async ({ playwright, baseURL }) => {
    const api = await playwright.request.newContext({
      baseURL,
      storageState: storageStateFor("samu"),
    });
    const response = await api.post("/api/tasks", { data: { date: todayInAppTz(), title: "no header" } });
    expect(response.status()).toBe(403);
    await api.dispose();
  });
});

test.describe("security headers", () => {
  test("pages forbid framing and sniffing and hide the framework", async ({ request }) => {
    const response = await request.get("/login");
    const headers = response.headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-powered-by"]).toBeUndefined();
  });
});
