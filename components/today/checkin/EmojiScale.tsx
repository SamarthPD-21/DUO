"use client";

import { useId } from "react";

export interface ScaleOption {
  value: number;
  emoji: string;
  caption: string;
}

export function EmojiScale({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  options: ScaleOption[];
}) {
  const name = useId();
  const selected = options.find((option) => option.value === value);

  return (
    <fieldset>
      <legend className="field-label">{label}</legend>
      <div className="flex gap-1.5">
        {options.map((option) => (
          <label key={option.value} className="flex-1">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span
              className="grid h-11 cursor-pointer place-items-center rounded-xl border border-white/12 bg-white/[0.04] text-xl transition hover:border-white/25 hover:bg-white/[0.07] peer-checked:border-violet-400/60 peer-checked:bg-violet-500/15 peer-checked:shadow-[0_0_24px_-8px_rgba(139,92,246,0.8)] peer-focus-visible:ring-2 peer-focus-visible:ring-violet-300 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-ink-900"
            >
              <span aria-hidden="true">{option.emoji}</span>
              <span className="sr-only">
                {label}: {option.value} of 5 — {option.caption}
              </span>
            </span>
          </label>
        ))}
      </div>
      <p className="mt-1.5 text-2xs text-faint">
        {selected ? selected.caption : "Pick one"}
      </p>
    </fieldset>
  );
}
