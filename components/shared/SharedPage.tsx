"use client";

import { LayoutGroup } from "motion/react";
import { useEffect, useState } from "react";
import { panelId, TabList, tabId } from "@/components/ui/Tabs";
import { DeadlinesPanel } from "@/components/deadlines/DeadlinesPanel";
import { ClassesPanel } from "./classes/ClassesPanel";
import { NotesPanel } from "./notes/NotesPanel";

const TABS = [
  { key: "classes", label: "Classes" },
  { key: "notes", label: "Notes" },
  { key: "deadlines", label: "Deadlines" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const STORAGE_KEY = "duo:shared-tab";

function isTab(value: string | null): value is Tab {
  return TABS.some((tab) => tab.key === value);
}

/** The tab named in the URL hash wins (old /deadlines links land there), then the last one used. */
function initialTab(): Tab | null {
  const hash = window.location.hash.slice(1);
  if (isTab(hash)) return hash;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isTab(stored)) return stored;
  } catch {
    // Storage blocked: fall back to the first tab.
  }
  return null;
}

export default function SharedPage() {
  const [tab, setTab] = useState<Tab>("classes");

  useEffect(() => {
    const restored = initialTab();
    if (!restored) return;
    const frame = window.requestAnimationFrame(() => setTab(restored));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function choose(next: Tab) {
    setTab(next);
    window.history.replaceState(null, "", `#${next}`);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not remembering the tab is fine.
    }
  }

  return (
    <div className="min-w-0 space-y-6">
      <header>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">Shared space</h1>
        <p className="mt-1.5 max-w-xl text-sm text-muted">
          Things that belong to both of you: timetables, notes and the dates you are both racing.
        </p>
      </header>

      <LayoutGroup id="shared-tabs">
        <TabList
          label="Shared space sections"
          prefix="shared"
          items={TABS}
          value={tab}
          onChange={choose}
          className="sticky top-14 z-30 -mx-4 bg-night/95 px-4 backdrop-blur-md lg:mx-0 lg:px-0"
        />
      </LayoutGroup>

      {/* Every panel id exists so each tab's aria-controls resolves; only the selected one has content. */}
      {TABS.map((item) => (
        <div
          key={item.key}
          id={panelId("shared", item.key)}
          role="tabpanel"
          aria-labelledby={tabId("shared", item.key)}
          hidden={item.key !== tab}
        >
          {item.key !== tab ? null : tab === "classes" ? (
            <ClassesPanel />
          ) : tab === "notes" ? (
            <NotesPanel />
          ) : (
            <DeadlinesPanel />
          )}
        </div>
      ))}
    </div>
  );
}
