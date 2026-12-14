"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { todayISO } from "@/lib/client/date";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { cn } from "@/lib/client/theme";
import { ErrorNote } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";
import { XIcon } from "@/components/icons";
import type { ProblemEntry, ProblemInput } from "@/lib/types";
import { JUDGE_NAME } from "./format";

const PLATFORMS: ProblemInput["platform"][] = ["leetcode", "codeforces", "codechef", "other"];
const DIFFICULTIES: ProblemInput["difficulty"][] = ["easy", "medium", "hard", "unknown"];
const SUGGESTED = ["arrays", "strings", "two pointers", "binary search", "dp", "graphs", "trees", "greedy", "math"];

function guessPlatform(url: string): ProblemInput["platform"] | null {
  if (url.includes("leetcode.com")) return "leetcode";
  if (url.includes("codeforces.com")) return "codeforces";
  if (url.includes("codechef.com")) return "codechef";
  return null;
}

function Choice<T extends string>({ label, value, options, render, onChange }: {
  label: string; value: T; options: T[]; render: (option: T) => string; onChange: (next: T) => void;
}) {
  return (
    <fieldset>
      <legend className="field-label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button key={option} type="button" className={cn("chip min-h-11", value === option && "chip-active")}
            aria-pressed={value === option} onClick={() => onChange(option)}>
            {render(option)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function LogForm({ onCreated }: { onCreated: (entry: ProblemEntry) => void }) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [platform, setPlatform] = useState<ProblemInput["platform"]>("leetcode");
  const [difficulty, setDifficulty] = useState<ProblemInput["difficulty"]>("medium");
  const [topics, setTopics] = useState<string[]>([]);
  const [topicDraft, setTopicDraft] = useState("");
  const [notes, setNotes] = useState("");
  const [solvedOn, setSolvedOn] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addTopic(raw: string) {
    const topic = raw.trim().toLowerCase().replace(/,/g, "");
    if (topic && !topics.includes(topic)) setTopics([...topics, topic]);
    setTopicDraft("");
  }

  async function submit() {
    if (!title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const pending = topicDraft.trim() ? [...topics, topicDraft.trim().toLowerCase()] : topics;
      const entry = await api.createProblem({
        title: title.trim(), url: url.trim(), platform, difficulty, topics: pending, notes: notes.trim(), solvedOn,
      });
      onCreated(entry);
    } catch (caught) {
      setError(`Couldn't log it: ${errorMessage(caught)}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <div>
        <label htmlFor="problem-title" className="field-label">Title</label>
        <input id="problem-title" className="field" required maxLength={160} value={title}
          onChange={(event) => setTitle(event.target.value)} placeholder="Two Sum" data-testid="problem-title" />
      </div>
      <div>
        <label htmlFor="problem-url" className="field-label">Link</label>
        <input id="problem-url" className="field" type="url" maxLength={400} value={url} placeholder="https://"
          onChange={(event) => {
            setUrl(event.target.value);
            const guess = guessPlatform(event.target.value);
            if (guess) setPlatform(guess);
          }} />
      </div>
      <Choice label="Platform" value={platform} options={PLATFORMS} render={(p) => JUDGE_NAME[p]} onChange={setPlatform} />
      <Choice label="Difficulty" value={difficulty} options={DIFFICULTIES}
        render={(d) => (d === "unknown" ? "Not sure" : d[0].toUpperCase() + d.slice(1))} onChange={setDifficulty} />
      <div>
        <label htmlFor="problem-topic" className="field-label">Topics</label>
        {topics.length ? (
          <ul className="mb-2 flex flex-wrap gap-2">
            {topics.map((topic) => (
              <li key={topic}>
                <button type="button" className="chip chip-active" onClick={() => setTopics(topics.filter((t) => t !== topic))}>
                  {topic}
                  <XIcon size={12} />
                  <span className="sr-only">Remove {topic}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <input id="problem-topic" className="field" value={topicDraft} placeholder="Type and press enter"
          onChange={(event) => setTopicDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              addTopic(topicDraft);
            }
          }} />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SUGGESTED.filter((topic) => !topics.includes(topic)).map((topic) => (
            <button key={topic} type="button" className="chip" onClick={() => addTopic(topic)}>+ {topic}</button>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="problem-notes" className="field-label">Notes</label>
        <textarea id="problem-notes" className="field min-h-20" maxLength={4000} value={notes}
          onChange={(event) => setNotes(event.target.value)} placeholder="The trick, the bug, the aha" />
      </div>
      <div>
        <label htmlFor="problem-date" className="field-label">Solved on</label>
        <input id="problem-date" className="field" type="date" value={solvedOn} max={todayISO()}
          onChange={(event) => setSolvedOn(event.target.value)} />
      </div>
      {error ? <ErrorNote message={error} /> : null}
      <button type="submit" className="btn-primary w-full" disabled={saving || !title.trim()} data-testid="problem-save">
        {saving ? "Logging" : "Log problem"}
      </button>
    </form>
  );
}

export function LogProblemSheet({ open, onClose, onCreated }: {
  open: boolean; onClose: () => void; onCreated: (entry: ProblemEntry) => void;
}) {
  return (
    <Sheet open={open} title="Log a problem" onClose={onClose}>
      {open ? <LogForm onCreated={onCreated} /> : null}
    </Sheet>
  );
}
