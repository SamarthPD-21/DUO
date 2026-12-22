"use client";

import { useId } from "react";
import { cn } from "@/client/core/cn";

type FieldProps = { label: string; value: string; onChange: (value: string) => void };
type InputProps = Omit<React.ComponentProps<"input">, "onChange" | "value" | "id">;
type AreaProps = Omit<React.ComponentProps<"textarea">, "onChange" | "value" | "id">;

export function Field({ label, value, onChange, className, ...input }: FieldProps & InputProps) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={cn("field", className)}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        {...input}
      />
    </div>
  );
}

export function TextArea({ label, value, onChange, className, ...area }: FieldProps & AreaProps) {
  const id = useId();
  return (
    <div>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        className={cn("field", className ?? "min-h-[72px]")}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        {...area}
      />
    </div>
  );
}

export function Select<V extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: V;
  options: readonly (readonly [value: V, label: string])[];
  onChange: (value: V) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="field"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(options[event.target.selectedIndex][0])}
      >
        {options.map(([optionValue, text]) => (
          <option key={optionValue} value={optionValue}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Picks one of a person's tracks, or none. */
export function TrackSelect({
  tracks,
  value,
  onChange,
  disabled,
}: {
  tracks: { id: number; name: string }[];
  value: number | null;
  onChange: (trackId: number | null) => void;
  disabled?: boolean;
}) {
  const options = [[0, "No track"] as const, ...tracks.map(({ id, name }) => [id, name] as const)];
  return (
    <Select
      label="Track"
      value={value ?? 0}
      options={options}
      onChange={(id) => onChange(id || null)}
      disabled={disabled}
    />
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex min-h-[44px] items-center gap-3">
      <input
        type="checkbox"
        className="tick"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="text-ink">{label}</span>
    </label>
  );
}

/** Two fields side by side. */
export function FieldPair({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3">{children}</div>;
}
