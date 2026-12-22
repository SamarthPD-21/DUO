"use client";

/** The first rows of a list, with a button for the rest. Give it list items as children. */
export function FirstFew({
  children,
  limit = 3,
  noun,
  expanded,
  onExpand,
  className,
}: {
  children: React.ReactNode[];
  limit?: number;
  /** Plural, as in "All 5 reviews". */
  noun: string;
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
  className?: string;
}) {
  return (
    <div>
      <ul className={className}>{expanded ? children : children.slice(0, limit)}</ul>
      {children.length > limit ? (
        <button
          type="button"
          className="btn-link text-[0.9375rem]!"
          aria-expanded={expanded}
          onClick={() => onExpand(!expanded)}
        >
          {expanded ? `Fewer ${noun}` : `All ${children.length} ${noun}`}
        </button>
      ) : null}
    </div>
  );
}
