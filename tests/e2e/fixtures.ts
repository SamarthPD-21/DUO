import { test as base, type APIRequestContext, type Page } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { UserId } from "../../lib/types";

export const PEOPLE: readonly UserId[] = ["samu", "sansu"];
const dir = path.dirname(fileURLToPath(import.meta.url));

export function storageStateFor(person: UserId): string {
  return path.join(dir, ".auth", `${person}.json`);
}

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

/** Pages and API clients already signed in as each person. */
export const test = base.extend<DuoFixtures>({
  samuPage: async ({ browser }, provide) => {
    const context = await browser.newContext({ storageState: storageStateFor("samu") });
    await provide(await context.newPage());
    await context.close();
  },
  sansuPage: async ({ browser }, provide) => {
    const context = await browser.newContext({ storageState: storageStateFor("sansu") });
    await provide(await context.newPage());
    await context.close();
  },
  samuApi: async ({ playwright, baseURL }, provide) => {
    const api = await playwright.request.newContext({
      baseURL,
      storageState: storageStateFor("samu"),
      extraHTTPHeaders: { "x-duo": "1" },
    });
    await provide(api);
    await api.dispose();
  },
  sansuApi: async ({ playwright, baseURL }, provide) => {
    const api = await playwright.request.newContext({
      baseURL,
      storageState: storageStateFor("sansu"),
      extraHTTPHeaders: { "x-duo": "1" },
    });
    await provide(api);
    await api.dispose();
  },
});

export { expect } from "@playwright/test";
