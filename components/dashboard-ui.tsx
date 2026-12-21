"use client";

import type { StaticImageData } from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Doodle } from "./landing-art";

// The building blocks of the dashboard pages. Notion's rules hold here too: colour stays in the art,
// the chrome is black, white and warm grey, and surfaces are separated by hairlines, not shadows.

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="rise-in flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="page-title mt-2">{title}</h1>
        {description && <p className="mt-2.5 max-w-xl text-[15px] leading-6 text-[var(--color-muted)]">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

// A whole number that counts up from zero on first show (ease-out, like a scroll settling).
export function CountInt({ value, className = "" }: { value: number; className?: string }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    const begin = from.current;
    const duration = reduce ? 1 : 900;
    let frame = requestAnimationFrame(function tick(now) {
      const progress = Math.min(1, (now - start) / duration);
      const next = Math.round(begin + (value - begin) * (1 - Math.pow(1 - progress, 4)));
      setShown(next);
      from.current = next;
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <span className={"tabular-nums " + className}>{shown}</span>;
}

// A soft warm light that follows the pointer across a surface. Writes --mx/--my on the element;
// the .spotlight rule in globals.css paints it. Fine pointers only.
export function useSpotlight<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !window.matchMedia("(pointer: fine)").matches) return;
    function onMove(event: PointerEvent) {
      const rect = element!.getBoundingClientRect();
      element!.style.setProperty("--mx", event.clientX - rect.left + "px");
      element!.style.setProperty("--my", event.clientY - rect.top + "px");
    }
    element.addEventListener("pointermove", onMove);
    return () => element.removeEventListener("pointermove", onMove);
  }, []);
  return ref;
}

/*
 * A list whose hover highlight glides from row to row instead of blinking on and off: one warm pill
 * behind the rows that follows the pointer (and keyboard focus). Entering from outside places it
 * without sliding; it darkens on press. `table` makes it a full-width band, for lists with hairlines.
 */
export function GlideList({
  children,
  variant = "inset",
  className = "",
}: {
  children: React.ReactNode;
  variant?: "inset" | "table";
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = box.current;
    const glide = pill.current;
    if (!root || !glide) return;

    function moveTo(row: HTMLElement) {
      const top = row.getBoundingClientRect().top - root!.getBoundingClientRect().top;
      const height = row.offsetHeight;
      if (glide!.dataset.on !== "true") {
        // Arriving: appear in place, no slide from wherever it last was.
        glide!.style.transition = "none";
        glide!.style.transform = `translateY(${top}px)`;
        glide!.style.height = height + "px";
        void glide!.offsetWidth;
        glide!.style.transition = "";
        glide!.dataset.on = "true";
        return;
      }
      glide!.style.transform = `translateY(${top}px)`;
      glide!.style.height = height + "px";
    }
    function rowOf(target: EventTarget | null) {
      const row = (target as HTMLElement | null)?.closest?.<HTMLElement>(".data-row");
      return row && root!.contains(row) ? row : null;
    }
    function onOver(event: Event) {
      const row = rowOf(event.target);
      if (row) moveTo(row);
    }
    function onLeave() {
      glide!.dataset.on = "false";
      glide!.dataset.press = "false";
    }
    function onDown() {
      glide!.dataset.press = "true";
    }
    function onUp() {
      glide!.dataset.press = "false";
    }
    root.addEventListener("pointerover", onOver);
    root.addEventListener("focusin", onOver);
    root.addEventListener("pointerleave", onLeave);
    function onFocusOut(event: FocusEvent) {
      if (!root!.contains(event.relatedTarget as Node)) onLeave();
    }
    root.addEventListener("focusout", onFocusOut);
    root.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      root.removeEventListener("pointerover", onOver);
      root.removeEventListener("focusin", onOver);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("focusout", onFocusOut);
      root.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <div ref={box} data-variant={variant} className={"glide-list relative " + className}>
      <span ref={pill} aria-hidden="true" data-on="false" className="glide" />
      {children}
    </div>
  );
}

// A titled white panel, the dashboard's "card": a header strip, then its content.
export function Panel({
  title,
  description,
  action,
  icon,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={"panel flex flex-col overflow-hidden rounded-[18px] border border-[var(--color-frame)] bg-white " + className}>
      <div className="flex items-center justify-between gap-4 px-5 pt-4 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          {icon && (
            <span className="panel-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--color-warm)]" aria-hidden="true">
              {icon}
            </span>
          )}
          <div className="min-w-0">
          <h2 className="text-[15px] font-medium tracking-[-0.01em]">{title}</h2>
          {description && <p className="mt-0.5 truncate text-[13px] text-[var(--color-muted)]">{description}</p>}
          </div>
        </div>
        {action}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

export function PanelLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="btn btn-ghost group h-7 shrink-0 px-2.5 text-[13px]">
      {children}
      <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5">
        →
      </span>
    </Link>
  );
}

// An empty list: a doodle, a sentence, and what to do next.
export function EmptyState({
  art,
  title,
  description,
  action,
  compact = false,
}: {
  art: StaticImageData;
  title: string;
  description: string;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={"flex flex-col items-center text-center " + (compact ? "px-6 py-8" : "px-6 py-14")}>
      <div className={"doodle-hover " + (compact ? "w-[120px]" : "w-[180px] sm:w-[200px]")}>
        <div className="rise-in">
          <Doodle src={art} />
        </div>
      </div>
      <p className={(compact ? "mt-4 text-[15px]" : "mt-6 text-lg") + " font-medium"}>{title}</p>
      <p className="mt-1 max-w-xs text-sm text-[var(--color-muted)]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="card flex items-center gap-3 px-4 py-3 text-sm text-[#b3261e]">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#b3261e]" aria-hidden="true" />
      {message}
    </p>
  );
}

// A segmented control: a warm track, and a white thumb that slides to the chosen segment.
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  variant = "pill",
}: {
  label: string;
  options: { value: T; label: string; count?: number | null }[];
  value: T;
  onChange: (next: T) => void;
  // "pill": a sliding white thumb on a warm track. "tabs": database view tabs with a sliding underline.
  variant?: "pill" | "tabs";
}) {
  const tabs = variant === "tabs";
  const track = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);
  const layoutKey = options.map((option) => option.label + ":" + (option.count ?? "")).join("|");

  useLayoutEffect(() => {
    const element = track.current?.querySelector<HTMLElement>(`[data-value="${value}"]`);
    if (!element) return;
    function measure() {
      const x = element!.offsetLeft;
      const w = element!.offsetWidth;
      // Only a real change re-renders, so measuring never loops.
      setThumb((last) => (last && last.x === x && last.w === w ? last : { x, w }));
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
    // The labels and counts change the segment widths; a new options array alone does not.
  }, [value, layoutKey]);

  function onKey(event: React.KeyboardEvent) {
    const index = options.findIndex((option) => option.value === value);
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = options[(index + step + options.length) % options.length];
    onChange(next.value);
    track.current?.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus();
  }

  return (
    <div
      ref={track}
      role="tablist"
      aria-label={label}
      onKeyDown={onKey}
      className={
        "segmented no-scrollbar relative inline-flex max-w-full overflow-x-auto " +
        (tabs ? "view-tabs gap-1" : "rounded-[10px] bg-[var(--color-warm)] p-[3px]")
      }
    >
      {thumb && (
        <span
          aria-hidden="true"
          className={tabs ? "view-tabs-bar absolute bottom-0 left-0 h-[2px] rounded-full bg-[var(--color-ink)]" : "segmented-thumb absolute top-[3px] bottom-[3px] left-0 rounded-[8px] bg-white"}
          style={{ width: thumb.w, transform: `translateX(${thumb.x}px)` }}
        />
      )}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            data-value={option.value}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={
              "relative z-10 inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors duration-150 " +
              (tabs ? "view-tab h-10 px-2.5 " : "h-8 rounded-[8px] px-3 ") +
              (selected ? "text-[var(--color-ink)]" : "text-[var(--color-muted)] hover:text-[var(--color-ink-2)]")
            }
          >
            {option.label}
            {option.count !== undefined && option.count !== null && (
              <span className={"tabular-nums text-[12px] " + (selected ? "text-[var(--color-muted)]" : "text-[var(--color-faint)]")}>{option.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// "Good morning" by the broker's own clock.
export function greeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 5) return "Working late";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
