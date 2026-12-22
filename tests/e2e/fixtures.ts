import {
  test as base,
  type APIRequestContext,
  type Browser,
  type Page,
  type PlaywrightWorkerArgs,
} from "@playwright/test";
import type { UserId } from "../../shared/types";
import { E2E, startServer, storageStateFor } from "./server";

export { E2E, storageStateFor };

export const PEOPLE: readonly UserId[] = ["samu", "sansu"];

/** Today's date in the app's timezone, the same way the server computes it. */
export function todayInAppTz(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

/** The ISO date a number of days away from another ISO date. */
export function plusDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A title no other spec will produce, so assertions never match leftovers. */
export function uniqueTitle(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}`;
}

interface DuoFixtures {
  samuPage: Page;
  sansuPage: Page;
  samuApi: APIRequestContext;
  sansuApi: APIRequestContext;
}

type Fixture<T> = (value: T) => Promise<void>;

async function pageFor(person: UserId, browser: Browser, provide: Fixture<Page>) {
  const context = await browser.newContext({ storageState: storageStateFor(person) });
  await provide(await context.newPage());
  await context.close();
}

async function apiFor(
  person: UserId,
  playwright: PlaywrightWorkerArgs["playwright"],
  provide: Fixture<APIRequestContext>,
) {
  const api = await playwright.request.newContext({
    baseURL: E2E.baseURL,
    storageState: storageStateFor(person),
    extraHTTPHeaders: { "x-duo": "1" },
  });
  await provide(api);
  await api.dispose();
}

/** Pages and API clients already signed in as each person. Plain `page` is Samu. */
export const test = base.extend<DuoFixtures, { server: void }>({
  server: [
    async ({ playwright }, provide) => {
      const stop = await startServer();
      for (const person of PEOPLE) {
        const api = await playwright.request.newContext({ baseURL: E2E.baseURL });
        const response = await api.post("/api/login", {
          headers: { "x-duo": "1", origin: E2E.baseURL },
          data: { password: E2E.passwords[person] },
        });
        if (!response.ok()) throw new Error(`Could not sign in as ${person}: ${response.status()}`);
        await api.storageState({ path: storageStateFor(person) });
        await api.dispose();
      }
      await provide();
      await stop();
    },
    { scope: "worker", auto: true, timeout: 60_000 },
  ],
  baseURL: async ({}, provide) => provide(E2E.baseURL),
  storageState: async ({}, provide) => provide(storageStateFor("samu")),
  samuPage: ({ browser }, provide) => pageFor("samu", browser, provide),
  sansuPage: ({ browser }, provide) => pageFor("sansu", browser, provide),
  samuApi: ({ playwright }, provide) => apiFor("samu", playwright, provide),
  sansuApi: ({ playwright }, provide) => apiFor("sansu", playwright, provide),
});

export { expect } from "@playwright/test";
