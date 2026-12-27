"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";

import type { DocState } from "./document-block";

/*
 * The case page is split into sections, one on screen at a time, like the sub-pages of a Notion page.
 * The open section lives in the URL hash ("#documents"), so it survives a reload, can be linked to,
 * and the browser's back button steps between sections. "#doc-credit" opens the documents with that
 * block unfolded.
 */
export type CaseSectionId = "overview" | "documents" | "files" | "borrower" | "deal";

// A row of the section nav. "summary" is its own page, linked from the same list.
export type SectionLink = {
  id: CaseSectionId | "summary";
  label: string;
  // A short progress hint at the end of the row: "2/5", "3".
  hint?: string;
  // Replaces the hint with a check once this part of the case is complete.
  complete?: boolean;
  // A quiet dot: something here waits for the broker. The text is read out to screen readers.
  attention?: string;
  // Greyed out and not clickable (the summary before there are applicants).
  disabled?: boolean;
  // Rows nested under this one: the documents of the case under "Documents".
  children?: SubLink[];
};

// A row under "Documents" in the sidebar. Its id is the block it opens ("doc-credit"). A row without a
// state is not a document to read (the property photos).
export type SubLink = { id: string; label: string; state?: DocState; optional?: boolean };

export const SECTION_LABELS: Record<CaseSectionId | "summary", string> = {
  overview: "Overview",
  documents: "Documents",
  files: "All files",
  borrower: "Borrower",
  deal: "Deal details",
  summary: "Summary",
};

/*
 * The order of the sections in the sidebar (and the phone strip). The broker can drag them into their
 * own order; it is kept in this browser for every case, and other open tabs follow it. By default the
 * borrower comes right after the overview: on a chatbot case, who is asking comes first.
 */
type SectionKey = SectionLink["id"];
export const DEFAULT_SECTION_ORDER: SectionKey[] = ["overview", "borrower", "documents", "files", "deal", "summary"];
const ORDER_KEY = "os.broker.sectionOrder";
const ORDER_EVENT = "case:section-order";

function subscribeOrder(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(ORDER_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(ORDER_EVENT, onChange);
  };
}

function readOrder(): string | null {
  try {
    return window.localStorage.getItem(ORDER_KEY);
  } catch {
    return null;
  }
}

// Every known section once: the saved ones in their saved order, any the save lacks after them.
function parseOrder(raw: string | null): SectionKey[] {
  let saved: unknown = null;
  try {
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    saved = null;
  }
  const order: SectionKey[] = [];
  if (Array.isArray(saved)) {
    for (const id of saved) {
      if (DEFAULT_SECTION_ORDER.includes(id) && !order.includes(id)) order.push(id);
    }
  }
  for (const id of DEFAULT_SECTION_ORDER) if (!order.includes(id)) order.push(id);
  return order;
}

// The full order of the sections. The default on the server, so the first client render matches it.
export function useSectionOrder(): SectionKey[] {
  const raw = useSyncExternalStore(subscribeOrder, readOrder, () => null);
  return useMemo(() => parseOrder(raw), [raw]);
}

export function orderLinks(links: SectionLink[], order: SectionKey[]): SectionLink[] {
  return [...links].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

// Saves a new order of the visible rows. A case without a borrower does not list that section, so the
// visible rows take the slots they held in the full order and the hidden ones keep theirs.
export function saveSectionOrder(visible: SectionKey[], order: SectionKey[]) {
  const next = [...order];
  const slots = order.flatMap((id, index) => (visible.includes(id) ? [index] : []));
  slots.forEach((slot, position) => {
    next[slot] = visible[position];
  });
  try {
    window.localStorage.setItem(ORDER_KEY, JSON.stringify(next));
  } catch {
    // Storage is blocked: the order stays as it was.
  }
  window.dispatchEvent(new Event(ORDER_EVENT));
}

const CHANGE_EVENT = "case:section";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener("hashchange", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

// The URL hash without "#". Empty on the server, so the first client render matches it.
export function useLocationHash() {
  return useSyncExternalStore(
    subscribe,
    () => decodeURIComponent(window.location.hash.slice(1)),
    () => "",
  );
}

// Which section a hash opens, and the block to bring into view inside it, if any.
export function sectionOf(hash: string, available: CaseSectionId[]): { section: CaseSectionId; target: string | null } {
  if (hash.startsWith("doc-")) return { section: "documents", target: hash };
  // The old in-page anchor for the deal details.
  if (hash === "deal-details") return { section: "deal", target: null };
  // A part of the deal details, such as "deal-applicants": the section, then a glide to it.
  if (hash.startsWith("deal-")) return { section: "deal", target: hash };
  const found = available.find((id) => id === hash);
  return { section: found ?? "overview", target: null };
}

// Opens a section (or a document block, "doc-credit") as a new history entry.
export function goToSection(hash: string) {
  const current = decodeURIComponent(window.location.hash.slice(1));
  if (current !== hash && !(hash === "overview" && current === "")) {
    const url = hash === "overview" ? window.location.pathname + window.location.search : "#" + hash;
    window.history.pushState(null, "", url);
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

// Opens a section in place of the current one, without a new history entry: going back skips the
// page it left. For a move the page makes by itself, not one the broker clicked.
export function replaceSection(hash: string) {
  const path = window.location.pathname + window.location.search;
  window.history.replaceState(null, "", hash === "overview" ? path : path + "#" + hash);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

// Drops a hash that is not a section ("#finish", which only opens a window) without a new history
// entry, so going back does not open it again.
export function clearHash() {
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

// Click handler for a link to a section: plain clicks stay on the page, modified ones (new tab) keep
// the browser's behaviour.
export function sectionClick(hash: string, onNavigate: (hash: string) => void) {
  return (event: React.MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onNavigate(hash);
  };
}

// The title of a section: one large line, a quiet sentence under it, the section's own actions on
// the right. Two tiers of type, as on notion.com: the heading speaks, everything else whispers.
export function SectionHeader({
  title,
  description,
  actions,
  id,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  id?: string;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
      <div className="min-w-0 flex-1">
        <h1 id={id} className="case-section-title">
          {title}
        </h1>
        {description && <p className="mt-2 max-w-xl text-[15px] leading-6 text-[var(--color-muted)]">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

// A titled group inside a section: a small heading, never a box of its own.
export function SubSection({
  title,
  aside,
  description,
  children,
  className = "",
  labelId,
}: {
  title: string;
  aside?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  labelId: string;
}) {
  return (
    <section aria-labelledby={labelId} className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={labelId} className="text-[15px] font-semibold">
          {title}
        </h2>
        {aside}
      </div>
      {description && <p className="mt-1 text-sm text-[var(--color-muted)]">{description}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

// Small screens have no sidebar: the sections become a sticky strip of pills under the header.
export function SectionStrip({
  links,
  active,
  hrefFor,
  onNavigate,
}: {
  links: SectionLink[];
  active: string;
  hrefFor: (id: SectionLink["id"]) => string;
  onNavigate: (id: CaseSectionId) => void;
}) {
  const strip = useRef<HTMLUListElement>(null);

  // Keeps the open section's pill in view.
  useEffect(() => {
    const list = strip.current;
    const pill = list?.querySelector<HTMLElement>(`[data-id="${active}"]`);
    if (!list || !pill) return;
    list.scrollTo({ left: pill.offsetLeft - 24, behavior: "smooth" });
  }, [active]);

  return (
    // Pinned under the site header: 96px below md, where it adds a row of links; 56px above.
    <nav aria-label="Sections of this case" className="strip-bar sticky top-24 z-30 border-b border-[var(--color-line)] py-2 md:top-14 lg:hidden print:hidden">
      <ul ref={strip} className="no-scrollbar flex gap-1.5 overflow-x-auto px-6">
        {links.map((link) => (
          <li key={link.id} data-id={link.id}>
            {link.id === "summary" ? (
              <Link
                href={hrefFor(link.id)}
                aria-disabled={link.disabled || undefined}
                tabIndex={link.disabled ? -1 : undefined}
                className={"strip-link " + (link.disabled ? "pointer-events-none opacity-40" : "")}
              >
                {link.label}
              </Link>
            ) : (
              <a
                href={hrefFor(link.id)}
                onClick={sectionClick(link.id, () => onNavigate(link.id as CaseSectionId))}
                aria-current={active === link.id ? "true" : undefined}
                className="strip-link"
              >
                {link.label}
                {link.hint && <span className="text-[11px] tabular-nums opacity-60">{link.hint}</span>}
              </a>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

// One quiet line icon per section, at the sidebar's 14px.
export function SectionIcon({ id }: { id: SectionLink["id"] }) {
  const common = {
    viewBox: "0 0 16 16",
    width: 14,
    height: 14,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className: "shrink-0",
  };
  switch (id) {
    case "overview":
      return (
        <svg {...common}>
          <rect x="2.2" y="2.2" width="11.6" height="11.6" rx="2.2" />
          <path d="M5 6h6M5 8.5h6M5 11h3.5" />
        </svg>
      );
    case "documents":
      return (
        <svg {...common}>
          <path d="M4 1.8h5.5L12.5 5v9.2H4z" />
          <path d="m6.2 9.4 1.4 1.4 2.6-2.8" />
        </svg>
      );
    case "files":
      return (
        <svg {...common}>
          <path d="M2 4.3c0-.5.4-.9.9-.9h3.3l1.4 1.5h5.5c.5 0 .9.4.9.9v6.9c0 .5-.4.9-.9.9H2.9a.9.9 0 0 1-.9-.9z" />
        </svg>
      );
    case "borrower":
      return (
        <svg {...common}>
          <circle cx="8" cy="5.5" r="2.6" />
          <path d="M3 13.6c.7-2.6 2.6-4 5-4s4.3 1.4 5 4" />
        </svg>
      );
    case "deal":
      return (
        <svg {...common}>
          <path d="M2.5 7.2 8 2.5l5.5 4.7V13a.8.8 0 0 1-.8.8H3.3a.8.8 0 0 1-.8-.8z" />
          <path d="M6.3 13.8V9.6h3.4v4.2" />
        </svg>
      );
    case "summary":
      return (
        <svg {...common}>
          <path d="M4 1.8h5.5L12.5 5v9.2H4z" />
          <path d="M6.5 8.5h3.5M6.5 11h3.5" />
        </svg>
      );
  }
}
