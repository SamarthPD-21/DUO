"use client";

import { useEffect, useRef, type RefObject } from "react";

const TEXT_ENTRY = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

/**
 * Space toggles the timer while the dialog holding `anchor` is the one in use
 * and focus is not in a field. Key presses in a dialog opened above it, or in a
 * field, are left alone. `onToggle` null means there is nothing to toggle.
 */
export function useSpaceToggle(anchor: RefObject<HTMLElement | null>, onToggle: (() => void) | null) {
  const latest = useRef(onToggle);
  useEffect(() => {
    latest.current = onToggle;
  });

  useEffect(() => {
    function owned(e: KeyboardEvent): boolean {
      if ((e.key !== " " && e.code !== "Space") || e.altKey || e.ctrlKey || e.metaKey || !latest.current)
        return false;
      const dialog = anchor.current?.closest("dialog");
      const target = e.target;
      if (!dialog || !dialog.open || !(target instanceof Element)) return false;
      // Focus lost to the page (its button was removed) still counts while no dialog sits above.
      const lost = target === document.body && !dialog.querySelector("dialog[open]");
      if (target.closest("dialog") !== dialog && !lost) return false;
      return !target.closest(TEXT_ENTRY);
    }
    function down(e: KeyboardEvent) {
      if (!owned(e)) return;
      e.preventDefault();
      if (!e.repeat) latest.current?.();
    }
    function up(e: KeyboardEvent) {
      if (owned(e)) e.preventDefault();
    }
    document.addEventListener("keydown", down, true);
    document.addEventListener("keyup", up, true);
    return () => {
      document.removeEventListener("keydown", down, true);
      document.removeEventListener("keyup", up, true);
    };
  }, [anchor]);
}

/** Shows `text · DUO` as the tab title while `text` is set, then puts the page's own title back. */
export function useTitleClock(text: string | null) {
  useEffect(() => {
    if (text === null) return;
    const base = document.title;
    const next = `${text} · DUO`;
    document.title = next;
    return () => {
      // A navigation may have set a new page title meanwhile; keep that one.
      if (document.title === next) document.title = base;
    };
  }, [text]);
}
