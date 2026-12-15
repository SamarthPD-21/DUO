import type { PersonResult } from "./types";

/** Plain-text lines describing one person's activity for the date. */
export function formatPerson(person: PersonResult, date: string): string[] {
  const lines = [`${person.name.padEnd(5)} ${date}  submitted: ${person.submitted ? "yes" : "no"}`];
  const cf = person.codeforces;
  if (!cf.handle) {
    lines.push("  Codeforces: no handle");
  } else if (cf.error) {
    lines.push(`  Codeforces (${cf.handle}): error: ${cf.error}`);
  } else {
    lines.push(
      `  Codeforces (${cf.handle}): ${cf.submissions ?? 0} submissions, ${cf.accepted ?? 0} accepted`,
    );
  }

  const lc = person.leetcode;
  if (!lc.handle) {
    lines.push("  LeetCode: no handle");
  } else if (lc.error) {
    lines.push(`  LeetCode (${lc.handle}): error: ${lc.error}`);
  } else {
    lines.push(
      `  LeetCode (${lc.handle}): ${lc.submissions ?? 0} submissions (UTC day), ${lc.accepted ?? 0} accepted`,
    );
  }

  const cc = person.codechef;
  if (!cc.handle) {
    lines.push(
      cc.solves > 0
        ? `  CodeChef: no handle; ${cc.solves} solves from the app's last sync`
        : "  CodeChef: no handle",
    );
  } else {
    lines.push(`  CodeChef (${cc.handle}): ${cc.solves} solves from the app's last sync`);
  }
  return lines;
}
