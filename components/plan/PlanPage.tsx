"use client";

import { LayoutGroup } from "motion/react";
import { useEffect, useState } from "react";
import { DeadlinesPanel } from "@/components/deadlines/DeadlinesPanel";
import GoalsPage from "@/components/goals/GoalsPage";
import { PlusIcon } from "@/components/icons";
import { ClassesPanel } from "@/components/shared/classes/ClassesPanel";
import { NotesPanel } from "@/components/shared/notes/NotesPanel";
import { panelId, TabList, tabId } from "@/components/ui/Tabs";
import { WeekPlanner } from "./WeekPlanner";

const TABS = [
  { key: "week", label: "Week" },
  { key: "classes", label: "Classes" },
  { key: "deadlines", label: "Deadlines" },
  { key: "goals", label: "Goals" },
] as const;
type Tab = (typeof TABS)[number]["key"];

function isTab(value: string): value is Tab {
  return TABS.some((tab) => tab.key === value);
}

/** Old links land here by hash: #classes and #notes from the shared space, #goals and #deadlines. */
function hashTab(): Tab | null {
  const hash = window.location.hash.slice(1);
  if (hash === "notes") return "goals";
  return isTab(hash) ? hash : null;
}

export default function PlanPage() {
  const [tab, setTab] = useState<Tab>("week");
  const [adding, setAdding] = useState(false);
  const addLabel = `Add ${tab === "week" ? "block" : tab === "classes" ? "class" : tab === "deadlines" ? "deadline" : "goal"}`;

  useEffect(() => {
    function sync() {
      const notes = window.location.hash === "#notes";
      const next = hashTab();
      if (!next) return;
      setTab(next);
      setAdding(false);
      if (notes) {
        window.requestAnimationFrame(() =>
          document.getElementById("plan-notes")?.scrollIntoView({ block: "start" }),
        );
      }
    }
    const frame = window.requestAnimationFrame(sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  function choose(next: Tab) {
    setTab(next);
    setAdding(false);
    window.history.replaceState(null, "", `#${next}`);
  }

  function addToSelectedSection() {
    setAdding(true);
  }

  return (
    <div className="min-w-0 space-y-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">Plan</h1>
        <button
          type="button"
          className="btn-primary min-h-11 shrink-0"
          aria-label={addLabel}
          onClick={addToSelectedSection}
          data-testid="block-add"
        >
          <PlusIcon size={18} />
          {addLabel}
        </button>
      </header>

      <LayoutGroup id="plan-tabs">
        <TabList
          label="Plan sections"
          prefix="plan"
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
          id={panelId("plan", item.key)}
          role="tabpanel"
          aria-labelledby={tabId("plan", item.key)}
          hidden={item.key !== tab}
          className="pt-2"
        >
          {item.key !== tab ? null : item.key === "week" ? (
            <WeekPlanner adding={adding} onAddingChange={setAdding} onOpenDeadlines={() => choose("deadlines")} />
          ) : item.key === "classes" ? (
            <ClassesPanel adding={adding} onAddingChange={setAdding} />
          ) : item.key === "deadlines" ? (
            <DeadlinesPanel adding={adding} onAddingChange={setAdding} />
          ) : (
            <div className="space-y-10">
              <GoalsPage adding={adding} onAddingChange={setAdding} />
              <section id="plan-notes" aria-labelledby="plan-notes-title" className="scroll-mt-28 space-y-3">
                <h2 id="plan-notes-title" className="font-display text-lg font-semibold">Notes</h2>
                <NotesPanel />
              </section>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
