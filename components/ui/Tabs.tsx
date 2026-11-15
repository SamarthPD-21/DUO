"use client";

import { motion } from "motion/react";
import { useRef } from "react";
import { springs } from "@/lib/client/motion";
import { cn } from "@/lib/client/theme";

export interface TabItem<K extends string> {
  key: K;
  label: string;
}

export function tabId(prefix: string, key: string) {
  return `${prefix}-tab-${key}`;
}

export function panelId(prefix: string, key: string) {
  return `${prefix}-panel-${key}`;
}

/**
 * The tab pattern: one Tab stop, arrow keys / Home / End move between tabs and select them,
 * and a sliding underline marks the selected one.
 */
export function TabList<K extends string>({
  label,
  prefix,
  items,
  value,
  onChange,
  className,
}: {
  label: string;
  prefix: string;
  items: readonly TabItem<K>[];
  value: K;
  onChange: (next: K) => void;
  className?: string;
}) {
  const refs = useRef(new Map<K, HTMLButtonElement>());

  function select(index: number) {
    const item = items[(index + items.length) % items.length];
    onChange(item.key);
    refs.current.get(item.key)?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn("flex gap-1 border-b border-line", className)}
      onKeyDown={(event) => {
        const index = items.findIndex((item) => item.key === value);
        const moves: Record<string, number> = {
          ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: items.length - 1,
        };
        const target = moves[event.key];
        if (target === undefined) return;
        event.preventDefault();
        select(target);
      }}
    >
      {items.map((item) => {
        const selected = item.key === value;
        return (
          <button
            key={item.key}
            ref={(node) => {
              if (node) refs.current.set(item.key, node);
              else refs.current.delete(item.key);
            }}
            type="button"
            role="tab"
            id={tabId(prefix, item.key)}
            aria-selected={selected}
            aria-controls={panelId(prefix, item.key)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.key)}
            className={cn(
              "relative min-h-12 flex-1 text-sm font-medium transition-colors duration-150",
              selected ? "text-chalk" : "text-faint hover:text-soft",
            )}
          >
            {item.label}
            {selected ? (
              <motion.span
                layoutId={`${prefix}-underline`}
                className="absolute inset-x-4 -bottom-px h-0.5 rounded-full bg-chalk"
                transition={springs.snappy}
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
