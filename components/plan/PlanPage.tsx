"use client";

import { LayoutGroup } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { DeadlinesPanel } from "@/components/deadlines/DeadlinesPanel";
import GoalsPage from "@/components/goals/GoalsPage";
import { panelId, TabList, tabId } from "@/components/ui/Tabs";
import { DESKTOP_QUERY, useMediaQuery } from "@/lib/client/hooks/useMediaQuery";
import { WeekPlanner } from "./WeekPlanner";

const TABS = [
  { key: "week", label: "Week" },
  { key: "goals", label: "Goals" },
  { key: "deadlines", label: "Deadlines" },
] as const;
type Tab = (typeof TABS)[number]["key"];

function isTab(value: string): value is Tab {
  return TABS.some((tab) => tab.key === value);
}

function hashTab(): Tab | null {
  const hash = window.location.hash.slice(1);
  return isTab(hash) ? hash : null;
}

function DeadlinesSection() {
  return (
    <section aria-labelledby="plan-deadlines-title" className="min-w-0 space-y-4">
      <h2
        id="plan-deadlines-title"
        className="font-display text-2xl font-extrabold text-chalk"
        style={{ fontVariationSettings: '"wdth" 80' }}
      >
        Deadlines
      </h2>
      <DeadlinesPanel />
    </section>
  );
}

function sectionFor(tab: Tab): ReactNode {
  if (tab === "week") return <WeekPlanner />;
  if (tab === "goals") return <GoalsPage embedded />;
  return <DeadlinesSection />;
}

export default function PlanPage() {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [tab, setTab] = useState<Tab>("week");

  // The hash picks the tab on phones (old /goals and /deadlines links land here) and scrolls on desktop.
  useEffect(() => {
    function sync() {
      const next = hashTab();
      if (!next) return;
      setTab(next);
      if (desktop) {
        window.requestAnimationFrame(() =>
          document.getElementById(`plan-${next}`)?.scrollIntoView({ block: "start" }),
        );
      }
    }
    const frame = window.requestAnimationFrame(sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", sync);
    };
  }, [desktop]);

  function choose(next: Tab) {
    setTab(next);
    window.history.replaceState(null, "", `#${next}`);
  }

  return (
    <div className="min-w-0 space-y-6">
      <header>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">Plan</h1>
        <p className="mt-1.5 max-w-xl text-sm text-muted">
          One week for both of you: GSoC, LFX, DSA and classes side by side, with the long game underneath.
        </p>
      </header>

      {desktop ? (
        <div className="space-y-14">
          <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-10">
            <div id="plan-week" className="scroll-mt-20">
              <WeekPlanner />
            </div>
            <div id="plan-deadlines" className="scroll-mt-20 border-l border-line pl-10">
              <DeadlinesSection />
            </div>
          </div>
          <div id="plan-goals" className="scroll-mt-20 border-t border-line pt-10">
            <GoalsPage embedded />
          </div>
        </div>
      ) : (
        <>
          <LayoutGroup id="plan-tabs">
            <TabList
              label="Plan sections"
              prefix="plan"
              items={TABS}
              value={tab}
              onChange={choose}
              className="sticky top-14 z-30 -mx-4 bg-night/95 px-4 backdrop-blur-md"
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
            >
              {item.key === tab ? sectionFor(item.key) : null}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
