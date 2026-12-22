import { redirect } from "next/navigation";
import { currentMe } from "@/server/auth/identity";
import { date } from "@/server/http/fields";
import type { IsoDate, Me } from "@/shared/types";

export type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** The person looking at a planner page; anyone else goes to the sign-in page. */
export async function requireMe(): Promise<Me> {
  return (await currentMe()) ?? redirect("/login");
}

/** The `?date=` in the address, or null without one. An impossible date returns to the plain page. */
export async function dateParam(
  searchParams: PageProps["searchParams"],
  page: string,
): Promise<IsoDate | null> {
  const value = (await searchParams).date;
  if (value === undefined) return null;
  try {
    return date(value, "date");
  } catch {
    return redirect(page);
  }
}
