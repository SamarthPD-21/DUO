"use client";

import { Field, FieldPair, Select, TextArea } from "@/client/ui/fields";
import type { ProblemInput } from "@/shared/types";

/** The problem form as typed: topics stay a comma-separated string until saved. */
export type ProblemDraft = Omit<ProblemInput, "topics"> & { topics: string };

const PLATFORMS: [ProblemInput["platform"], string][] = [
  ["leetcode", "LeetCode"],
  ["codeforces", "Codeforces"],
  ["codechef", "CodeChef"],
  ["other", "Other"],
];

const DIFFICULTIES: [ProblemInput["difficulty"], string][] = [
  ["easy", "Easy"],
  ["medium", "Medium"],
  ["hard", "Hard"],
  ["unknown", "Unknown"],
];

/** The draft as the server expects it: trimmed title and link, topics split into a list. */
export function toProblemInput(draft: ProblemDraft): ProblemInput {
  return {
    ...draft,
    title: draft.title.trim(),
    url: draft.url.trim(),
    topics: draft.topics
      .split(",")
      .map((topic) => topic.trim().toLowerCase())
      .filter(Boolean),
  };
}

export function ProblemFields({
  draft,
  onChange,
}: {
  draft: ProblemDraft;
  onChange: (patch: Partial<ProblemDraft>) => void;
}) {
  return (
    <>
      <Field
        label="Title"
        value={draft.title}
        onChange={(title) => onChange({ title })}
        required
        maxLength={160}
      />
      <Field
        label="Link"
        value={draft.url}
        onChange={(url) => onChange({ url })}
        inputMode="url"
        placeholder="https://…"
      />
      <FieldPair>
        <Select
          label="Platform"
          value={draft.platform}
          options={PLATFORMS}
          onChange={(platform) => onChange({ platform })}
        />
        <Select
          label="Difficulty"
          value={draft.difficulty}
          options={DIFFICULTIES}
          onChange={(difficulty) => onChange({ difficulty })}
        />
      </FieldPair>
      <Field
        label="Topics (comma separated)"
        value={draft.topics}
        onChange={(topics) => onChange({ topics })}
      />
      <Field
        label="Solved on"
        type="date"
        value={draft.solvedOn}
        onChange={(solvedOn) => onChange({ solvedOn })}
        required
      />
      <TextArea
        label="Notes"
        className="min-h-[88px]"
        value={draft.notes}
        onChange={(notes) => onChange({ notes })}
        maxLength={4000}
      />
    </>
  );
}
