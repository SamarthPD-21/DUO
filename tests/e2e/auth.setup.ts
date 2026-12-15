import { test as setup, expect } from "@playwright/test";
import { E2E } from "../../playwright.config";
import { storageStateFor, PEOPLE } from "./fixtures";

// Log each person in once through the real API and reuse the session cookie across specs.
for (const person of PEOPLE) {
  setup(`authenticate ${person}`, async ({ request }) => {
    const response = await request.post("/api/login", {
      headers: { "x-duo": "1", origin: E2E.baseURL },
      data: { password: E2E.passwords[person] },
    });
    expect(response.status()).toBe(200);
    await request.storageState({ path: storageStateFor(person) });
  });
}
