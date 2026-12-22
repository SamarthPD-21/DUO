"use client";

import type { ProblemInput } from "@/shared/types";

/** The problem form as typed: topics stay a comma-separated string until saved. */
export type ProblemDraft = Omit<ProblemInput, "topics"> & { topics: string };

export function parseTopics(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/** The draft as the server expects it: trimmed title and link, topics split into a list. */
export function toProblemIn(d: ProblemDraft): ProblemInput {
  return {
    title: d.title.trim(),
    url: d.url.trim(),
    platform: d.platform,
    difficulty: d.difficulty,
    topics: parseTopics(d.topics),
    notes: d.notes,
    solvedOn: d.solvedOn,
  };
}

/** Title, link, platform, difficulty, topics, date and notes, shared by the log and edit sheets. */
export function ProblemFields({
  idPrefix,
  draft,
  onChange,
  urlPlaceholder,
}: {
  /** Prefix for field ids, so two forms on one page never share an id. */
  idPrefix: string;
  draft: ProblemDraft;
  onChange: (patch: Partial<ProblemDraft>) => void;
  urlPlaceholder?: string;
}) {
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <>
      <div>
        <label className="field-label" htmlFor={id("title")}>
          Title
        </label>
        <input
          id={id("title")}
          className="field"
          value={draft.title}
          onChange={(e) => onChange({ title: e.target.value })}
          required
          maxLength={160}
        />
      </div>
      <div>
        <label className="field-label" htmlFor={id("url")}>
          Link
        </label>
        <input
          id={id("url")}
          className="field"
          value={draft.url}
          onChange={(e) => onChange({ url: e.target.value })}
          placeholder={urlPlaceholder}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label" htmlFor={id("platform")}>
            Platform
          </label>
          <select
            id={id("platform")}
            className="field"
            value={draft.platform}
            onChange={(e) => onChange({ platform: e.target.value as ProblemInput["platform"] })}
          >
            <option value="leetcode">LeetCode</option>
            <option value="codeforces">Codeforces</option>
            <option value="codechef">CodeChef</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor={id("diff")}>
            Difficulty
          </label>
          <select
            id={id("diff")}
            className="field"
            value={draft.difficulty}
            onChange={(e) => onChange({ difficulty: e.target.value as ProblemInput["difficulty"] })}
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
            <option value="unknown">Unknown</option>
          </select>
        </div>
      </div>
      <div>
        <label className="field-label" htmlFor={id("topics")}>
          Topics (comma separated)
        </label>
        <input
          id={id("topics")}
          className="field"
          value={draft.topics}
          onChange={(e) => onChange({ topics: e.target.value })}
        />
      </div>
      <div>
        <label className="field-label" htmlFor={id("date")}>
          Solved on
        </label>
        <input
          id={id("date")}
          type="date"
          className="field"
          value={draft.solvedOn}
          onChange={(e) => onChange({ solvedOn: e.target.value })}
        />
      </div>
      <div>
        <label className="field-label" htmlFor={id("notes")}>
          Notes
        </label>
        <textarea
          id={id("notes")}
          className="field min-h-[88px]"
          value={draft.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          maxLength={4000}
        />
      </div>
    </>
  );
}
