import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { cn } from "../../utils/cn";

export interface SearchSelectOption {
  id: string;
  label: string;
  sublabel?: string;
}

interface SearchSelectProps {
  label?: string;
  placeholder?: string;
  error?: string;
  options: SearchSelectOption[];
  value: string | null;
  onChange: (id: string | null) => void;
  emptyMessage?: string;
}

export function SearchSelect({
  label,
  placeholder = "Search…",
  error,
  options,
  value,
  onChange,
  emptyMessage = "No results found.",
}: SearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const selected = options.find((o) => o.id === value) ?? null;

  const filtered = options.filter((o) => {
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return o.label.toLowerCase().includes(term) || o.sublabel?.toLowerCase().includes(term);
  });

  useEffect(() => {
    function onOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onOutsideClick);
    return () => document.removeEventListener("mousedown", onOutsideClick);
  }, []);

  return (
    <div className="flex flex-col gap-1.5" ref={containerRef}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-[var(--color-ink-700)]">
          {label}
        </label>
      )}
      <div className="relative">
        {open ? (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--color-ink-400)]" />
            <input
              id={id}
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              className="h-11 w-full rounded-[var(--radius-control)] border border-[var(--color-brand-500)] bg-white pl-10 pr-3.5 text-sm outline-none ring-2 ring-[var(--color-brand-500)]/30"
            />
          </div>
        ) : (
          <button
            type="button"
            id={id}
            onClick={() => setOpen(true)}
            className={cn(
              "flex h-11 w-full items-center justify-between rounded-[var(--radius-control)] border bg-white px-3.5 text-sm transition-colors",
              "border-[var(--color-border-strong)] hover:border-[var(--color-ink-400)]",
              error && "border-[var(--color-danger-500)]"
            )}
          >
            {selected ? (
              <span className="flex flex-col items-start text-left">
                <span className="text-[var(--color-ink-900)]">{selected.label}</span>
                {selected.sublabel && (
                  <span className="font-mono text-xs text-[var(--color-ink-500)]">{selected.sublabel}</span>
                )}
              </span>
            ) : (
              <span className="text-[var(--color-ink-400)]">{placeholder}</span>
            )}
            <ChevronDown className="size-4 shrink-0 text-[var(--color-ink-400)]" />
          </button>
        )}

        {selected && !open && (
          <button
            type="button"
            aria-label="Clear selection"
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
            }}
            className="absolute right-9 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--color-ink-400)] hover:bg-[var(--color-canvas)] hover:text-[var(--color-ink-700)]"
          >
            <X className="size-3.5" />
          </button>
        )}

        {open && (
          <div className="absolute z-30 mt-1.5 max-h-64 w-full overflow-y-auto rounded-[var(--radius-control)] border border-[var(--color-border)] bg-white py-1 shadow-lg">
            {filtered.length === 0 ? (
              <p className="px-3.5 py-3 text-sm text-[var(--color-ink-400)]">{emptyMessage}</p>
            ) : (
              filtered.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    onChange(o.id);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={cn(
                    "flex w-full flex-col items-start px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-[var(--color-canvas)]",
                    o.id === value && "bg-[var(--color-brand-50)]"
                  )}
                >
                  <span className="text-[var(--color-ink-900)]">{o.label}</span>
                  {o.sublabel && <span className="font-mono text-xs text-[var(--color-ink-500)]">{o.sublabel}</span>}
                </button>
              ))
            )}
          </div>
        )}
      </div>
      {error && <p className="text-xs font-medium text-[var(--color-danger-500)]">{error}</p>}
    </div>
  );
}
