import { link, oneOf, optionalText, pastDate, text, topics } from "@/server/http/fields";

export const PROBLEM_FIELDS = {
  title: text(160),
  url: link,
  platform: oneOf("leetcode", "codeforces", "codechef", "other"),
  difficulty: oneOf("easy", "medium", "hard", "unknown"),
  topics,
  notes: optionalText(4000),
  solvedOn: pastDate,
};
