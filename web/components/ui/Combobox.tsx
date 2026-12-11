"use client";
import { Search } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { controlClass } from "./Field";
import { RemovableChip } from "./Chip";

/**
 * ARIA 1.2 combobox with a listbox popup. Multi-select: chosen items render as removable
 * chips below. Single mode (max=1, replace) is used by the Explore major filter.
 */
export function Combobox({
  label,
  options,
  value,
  onChange,
  max = Infinity,
  placeholder = "Search",
  single = false,
  hideLabel = false,
  emptyText = "No matches",
}: {
  label: string;
  options: string[];
  value: string[];
  onChange: (v: string[]) => void;
  max?: number;
  placeholder?: string;
  single?: boolean;
  hideLabel?: boolean;
  emptyText?: string;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return options.filter((o) => !value.includes(o) && (!q || o.toLowerCase().includes(q))).slice(0, 50);
  }, [options, query, value]);

  const atMax = !single && value.length >= max;

  const choose = (opt: string) => {
    if (single) onChange([opt]);
    else if (value.length < max) onChange([...value, opt]);
    setQuery("");
    setActive(0);
    if (single) setOpen(false);
  };

  return (
    <div className="relative">
      <label htmlFor={id} className={cn("label mb-1.5 block text-ink-2", hideLabel && "sr-only")}>
        {label}
      </label>
      <div className="relative">
        <Search size={16} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden="true" />
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={open && filtered.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && filtered[active] ? `${id}-opt-${active}` : undefined}
          disabled={atMax}
          value={query}
          placeholder={atMax ? `Up to ${max}` : placeholder}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((a) => Math.min(a + 1, filtered.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter") {
              if (open && filtered[active]) {
                e.preventDefault();
                choose(filtered[active]);
              }
            } else if (e.key === "Escape") {
              if (open) {
                e.stopPropagation();
                setOpen(false);
              }
            } else if (e.key === "Backspace" && !query && value.length && !single) {
              onChange(value.slice(0, -1));
            }
          }}
          className={cn(controlClass(), "h-10 pl-9")}
        />
      </div>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute z-40 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-rule bg-surface p-1 shadow-pop"
        >
          {filtered.length === 0 ? (
            <li className="px-2.5 py-2 text-[14px] text-ink-3" role="presentation">
              {emptyText}
            </li>
          ) : (
            filtered.map((opt, i) => (
              <li
                key={opt}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(opt);
                }}
                onMouseEnter={() => setActive(i)}
                className={cn("flex h-[34px] cursor-pointer items-center rounded-sm px-2.5 text-[14px] text-ink-2", i === active && "bg-blue-100 text-ink")}
              >
                {opt}
              </li>
            ))
          )}
        </ul>
      )}
      {!single && value.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {value.map((v) => (
            <RemovableChip key={v} label={v} onRemove={() => onChange(value.filter((x) => x !== v))}>
              {v}
            </RemovableChip>
          ))}
        </div>
      )}
    </div>
  );
}
