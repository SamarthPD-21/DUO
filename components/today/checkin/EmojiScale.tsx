"use client";

import { useId } from "react";

export interface ScaleOption {
  value: number;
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
      <div className="flex gap-1">
        {options.map((option) => (
          <label key={option.value} className="flex flex-1 items-end">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span
              className="flex h-12 w-full cursor-pointer items-end rounded-lg p-1 peer-focus-visible:outline-2 peer-focus-visible:outline-team"
            >
              <span
                className={`w-full rounded-[5px] transition-[background-color,transform] duration-200 ease-out ${
                  option.value <= value ? "bg-team" : "border border-line-control bg-transparent hover:bg-ink-700"
                } ${option.value === value ? "scale-y-105" : ""}`}
                style={{ height: `${28 + option.value * 14}%`, transformOrigin: "bottom" }}
              />
              <span className="sr-only">
                {label}: {option.value} of 5, {option.caption}
              </span>
            </span>
          </label>
        ))}
      </div>
      <p className="mt-1 text-sm text-soft" aria-hidden="true">
        {selected ? selected.caption : "Pick one"}
      </p>
    </fieldset>
  );
}
