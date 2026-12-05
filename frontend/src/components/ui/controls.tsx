import { useEffect, useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from "lucide-react";
import { dayLabel, isoDay } from "../../lib";
import { Button } from "./button";

export function Select({
  value,
  onChange,
  options,
  label,
  searchable = false,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  label: string;
  searchable?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    function close(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  useEffect(() => {
    if (open && !searchable) {
      (
        ref.current?.querySelector<HTMLButtonElement>(
          "[role=option][aria-selected=true]",
        ) || ref.current?.querySelector<HTMLButtonElement>("[role=option]")
      )?.focus();
    }
  }, [open, searchable]);
  const filtered = options.filter((o) =>
    o.label.toLowerCase().includes(query.toLowerCase()),
  );
  function choose(v: string) {
    onChange(v);
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <div className="select-root" ref={ref}>
      <button
        ref={trigger}
        type="button"
        className="kit-select"
        aria-label={`${label}: ${options.find((o) => o.value === value)?.label || value || "Choose"}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          setQuery("");
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setQuery("");
            setOpen(true);
          }
        }}
      >
        <span>
          {options.find((o) => o.value === value)?.label || value || "Choose"}
        </span>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div
          className="kit-popover"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              trigger.current?.focus();
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const items = Array.from(
                ref.current?.querySelectorAll<HTMLButtonElement>(
                  "[role=option]",
                ) || [],
              );
              const current = items.indexOf(
                document.activeElement as HTMLButtonElement,
              );
              items[
                (current + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
                  items.length
              ]?.focus();
            }
          }}
        >
          <div className="popover-caption">{label}</div>
          {searchable && (
            <label className="kit-airport-search">
              <Search size={16} />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search city or airport"
                aria-label="Search airports"
              />
            </label>
          )}
          <div role="listbox" aria-label={label}>
            {filtered.map((o) => (
              <button
                key={o.value}
                role="option"
                aria-selected={value === o.value}
                className="kit-option"
                type="button"
                onClick={() => choose(o.value)}
              >
                {o.label}
                {value === o.value && <Check size={16} />}
              </button>
            ))}
            {!filtered.length && (
              <p className="small muted pad">No matching options</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function DatePicker({
  value,
  onChange,
  label,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [month, setMonth] = useState(
      () => new Date((value || isoDay()) + "T12:00:00"),
    );
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const year = month.getFullYear(),
    m = month.getMonth(),
    offset = (new Date(year, m, 1).getDay() + 6) % 7,
    count = new Date(year, m + 1, 0).getDate();
  return (
    <div className="date-picker" ref={ref}>
      <button
        className="date-tile"
        disabled={disabled}
        type="button"
        aria-label={`${label}: ${value || "not selected"}`}
        onClick={() => {
          setMonth(new Date((value || isoDay()) + "T12:00:00"));
          setOpen(!open);
        }}
      >
        <span className="month">
          {value ? dayLabel(value, { month: "long" }) : label}
        </span>
        <strong>{value ? dayLabel(value, { day: "numeric" }) : "—"}</strong>
        <span className="day">
          {value ? dayLabel(value, { weekday: "long" }) : "Optional"}
        </span>
      </button>
      {open && !disabled && (
        <div
          className="kit-popover calendar-popover"
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <div className="popover-caption">{label}</div>
          <div className="calendar-header">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Previous month"
              onClick={() => setMonth(new Date(year, m - 1, 1))}
            >
              <ChevronLeft size={16} />
            </Button>
            <strong>
              {month.toLocaleDateString("en-GB", {
                month: "long",
                year: "numeric",
              })}
            </strong>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Next month"
              onClick={() => setMonth(new Date(year, m + 1, 1))}
            >
              <ChevronRight size={16} />
            </Button>
          </div>
          <div className="calendar-grid">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <span className="weekday" key={i}>
                {d}
              </span>
            ))}
            {Array.from({ length: offset }, (_, i) => (
              <span key={"blank" + i} />
            ))}
            {Array.from({ length: count }, (_, i) => {
              const day = `${year}-${String(m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
              return (
                <button
                  key={day}
                  type="button"
                  className={`calendar-day ${day === value ? "selected" : ""}`}
                  disabled={day < isoDay() || day > isoDay(180)}
                  aria-label={dayLabel(day, {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                  onClick={() => {
                    onChange(day);
                    setOpen(false);
                  }}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          className={`dialog-content ${wide ? "dialog-wide" : ""}`}
          aria-describedby={description ? "dialog-description" : undefined}
        >
          <div className="row spread">
            <Dialog.Title asChild>
              <h2>{title}</h2>
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close dialog">
                <X size={20} />
              </Button>
            </Dialog.Close>
          </div>
          {description && (
            <Dialog.Description id="dialog-description" className="muted small">
              {description}
            </Dialog.Description>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <label className="toggle-row">
      <span>
        <strong>{label}</strong>
        <p>{description}</p>
      </span>
      <input
        className="switch"
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}
