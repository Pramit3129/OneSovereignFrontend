"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { listCases } from "@/lib/api";
import type { Case } from "@/lib/types";

import {
  DEFAULT_SECTION_ORDER,
  orderLinks,
  saveSectionOrder,
  SECTION_LABELS,
  sectionClick,
  SectionIcon,
  type SectionLink,
  type SubLink,
  useSectionOrder,
} from "./case-sections";
import type { DocState } from "./document-block";
import { ART } from "./landing-art";
import { NotificationBell } from "./notifications";

// The sections every case has; the borrower's only when the case came from the chatbot.
function defaultLinks(hasBorrower: boolean): SectionLink[] {
  const ids = DEFAULT_SECTION_ORDER.filter((id) => hasBorrower || id !== "borrower");
  return ids.map((id) => ({ id, label: SECTION_LABELS[id] }));
}

// Desktop: the workspace sidebar, as in the hero mockup. A warm column of its own, the logo on top
// and the cases below it, all on one left edge. The open case unfolds into its sections, like a
// Notion page into its sub-pages; the open one is highlighted and each says how far along it is.
// On the case page a section opens in place (onNavigate); elsewhere (the summary) the rows are links.
export function CaseSidebar({
  caseId,
  caseName,
  links,
  active,
  activeDocument,
  progress,
  onNavigate,
}: {
  caseId: string;
  caseName?: string;
  links?: SectionLink[];
  active?: SectionLink["id"];
  // The document block the page has open ("doc-credit"), marked under "Documents".
  activeDocument?: string | null;
  // Required documents read, for the ring beside the case name.
  progress?: { done: number; total: number };
  // Opens a section ("documents") or a document block ("doc-credit") in place.
  onNavigate?: (target: string) => void;
}) {
  const [cases, setCases] = useState<Case[] | null>(null);
  const order = useSectionOrder();

  useEffect(() => {
    let alive = true;
    listCases()
      .then((rows) => alive && setCases(rows))
      .catch(() => alive && setCases([]));
    return () => {
      alive = false;
    };
  }, []);

  // Until the list arrives (or if it fails), the open case stands alone.
  // Each case is listed once, even if a response repeats one: the rows are keyed by caseId.
  const list: { caseId: string; caseName: string }[] = [];
  for (const row of cases ?? []) {
    if (!list.some((item) => item.caseId === row.caseId)) list.push(row);
  }
  // While Next.js navigates away, the page renders once more with the next route's params, so
  // caseId can be undefined: only add the open case when there is one.
  if (caseId && caseName && !list.some((row) => row.caseId === caseId)) list.unshift({ caseId, caseName });

  const openCase = cases?.find((row) => row.caseId === caseId);
  // Without links from the page (the summary), the case list says whether there is a borrower.
  const sections = orderLinks(links ?? (caseName ? defaultLinks(!!openCase?.borrowerId) : []), order);
  const base = "/cases/" + caseId;

  // A section's address, or a document block's ("doc-credit").
  function hrefFor(id: string) {
    if (id === "summary") return base + "/summary";
    return id === "overview" ? base : base + "#" + id;
  }

  return (
    <aside className="sticky top-0 z-30 hidden h-screen flex-col self-start border-r border-[var(--color-frame)] bg-[var(--color-warm-2)] lg:flex print:hidden">
      <div className="flex h-16 shrink-0 items-center justify-between px-3">
        <Link href="/" className="group flex items-center gap-2.5 rounded-[8px] px-2 py-1.5 text-[15px] font-semibold tracking-[-0.01em]">
          <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-black text-[13px] font-semibold text-white transition-transform duration-300 ease-[var(--ease-spring)] group-hover:-rotate-6 group-active:scale-90">
            O
          </span>
          OneSovereign
        </Link>
        <NotificationBell align="left" />
      </div>

      <nav aria-label="Cases" className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pt-3 pb-6">
        <p className="px-2 pb-1.5 text-[11px] font-medium text-[var(--color-faint)]">Cases</p>
        <ul className="flex flex-col gap-px">
          {cases === null && list.length === 0 && (
            <li className="flex h-8 items-center px-2">
              <span className="skeleton h-3 w-28" />
            </li>
          )}
          {list.map((row) =>
            row.caseId === caseId ? (
              <li key={row.caseId}>
                <Link
                  href={base}
                  onClick={onNavigate ? sectionClick("overview", () => onNavigate("overview")) : undefined}
                  className="outline-link outline-case"
                >
                  {progress && progress.total > 0 ? <ProgressRing value={progress.done} total={progress.total} /> : <PageIcon />}
                  <span className="min-w-0 flex-1 truncate">{caseName ?? row.caseName}</span>
                </Link>
                {sections.length > 0 && (
                  <SortableSections
                    links={sections}
                    order={order}
                    active={active}
                    activeDocument={activeDocument}
                    hrefFor={hrefFor}
                    onNavigate={onNavigate}
                  />
                )}
              </li>
            ) : (
              <li key={row.caseId}>
                <Link href={"/cases/" + row.caseId} className="outline-link text-[var(--color-muted)]">
                  <PageIcon />
                  <span className="truncate">{row.caseName}</span>
                </Link>
              </li>
            ),
          )}
          <li>
            <Link href="/cases/new" className="outline-link text-[var(--color-faint)] hover:text-[var(--color-ink-2)]">
              <span className="flex w-4 justify-center text-base leading-none" aria-hidden="true">
                +
              </span>
              New case
            </Link>
          </li>
        </ul>
      </nav>
    </aside>
  );
}

// Gives back the first `dimension` of an overshoot and less and less after it: past the ends of the
// list the row slows before it stops, instead of hitting a wall.
function rubberband(overshoot: number, dimension: number) {
  const constant = 0.55;
  return (overshoot * dimension * constant) / (dimension + constant * overshoot);
}

// A drag in progress: the row's offset from its slot, the slot it would drop into, and how far the
// rows it passes move aside (its own height, as "Documents" is taller with its documents under it).
type Drag = { id: string; from: number; to: number; y: number; shift: number };

/*
 * The open case's sections, which the broker can put in their own order. A section is picked up
 * once the pointer has moved a few pixels with the button held (so a click still opens it), then
 * follows the pointer 1:1 while the other sections slide aside to make room. Released, it glides
 * from where it is into its slot. Escape puts it back. From the keyboard, Alt with an arrow key
 * moves the focused section. The order is saved in this browser for every case.
 * While "Documents" is open its documents unfold under it and move with it; they are links, not
 * handles. Any other section hides them. With "Documents" open, a click on its row folds them away
 * or back instead (its icon turns into a chevron on hover, as in Notion); opening the section
 * again always starts with them unfolded.
 */
function SortableSections({
  links,
  order,
  active,
  activeDocument,
  hrefFor,
  onNavigate,
}: {
  links: SectionLink[];
  order: SectionLink["id"][];
  active?: SectionLink["id"];
  activeDocument?: string | null;
  hrefFor: (id: string) => string;
  onNavigate?: (target: string) => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  // The section just dropped, and where on screen it was let go.
  const [landing, setLanding] = useState<{ id: string; top: number } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  // Folded away by a click on the open section's row. Opening a section starts it unfolded.
  const [folded, setFolded] = useState(false);
  const [foldedIn, setFoldedIn] = useState(active);
  if (foldedIn !== active) {
    setFoldedIn(active);
    setFolded(false);
  }
  // A drag ends with a click on the row under the pointer; it must not open that section.
  const swallowClick = useRef(false);
  const refocus = useRef<string | null>(null);

  function move(from: number, to: number) {
    const ids = links.map((link) => link.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    saveSectionOrder(ids, order);
    setAnnouncement(`${links[from].label} moved to position ${to + 1} of ${links.length}.`);
  }

  function handlePointerDown(event: React.PointerEvent, index: number) {
    swallowClick.current = false;
    if (event.button !== 0 || event.pointerType === "touch" || !list.current) return;
    // The documents under "Documents" are links to follow, not handles to drag the section by.
    if ((event.target as HTMLElement).closest(".outline-docs")) return;
    const rows = Array.from(list.current.children) as HTMLElement[];
    const rects = rows.map((row) => row.getBoundingClientRect());
    const last = rects.length - 1;
    const gap = rects.length > 1 ? rects[1].top - rects[0].bottom : 0;
    const own = rects[index];
    const shift = own.height + gap;
    const startY = event.clientY;
    const id = links[index].id;
    let current: Drag | null = null;

    function onMove(moveEvent: PointerEvent) {
      const dy = moveEvent.clientY - startY;
      if (!current && Math.abs(dy) < 5) return;
      if (!current) document.documentElement.classList.add("is-sorting");
      const min = rects[0].top - own.top;
      const max = rects[last].bottom - own.bottom;
      const y = dy < min ? min - rubberband(min - dy, 32) : dy > max ? max + rubberband(dy - max, 32) : dy;
      // A section takes another's slot once its leading edge passes the middle of that one.
      let to = index;
      for (let i = index + 1; i <= last; i++) {
        if (own.bottom + y > rects[i].top + rects[i].height / 2) to = i;
      }
      for (let i = index - 1; i >= 0; i--) {
        if (own.top + y < rects[i].top + rects[i].height / 2) to = i;
      }
      current = { id, from: index, to, y, shift };
      setDrag(current);
    }
    function finish(cancelled: boolean) {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("is-sorting");
      if (!current) return;
      swallowClick.current = true;
      setLanding({ id, top: own.top + current.y });
      setDrag(null);
      if (!cancelled && current.to !== current.from) move(current.from, current.to);
      current = null;
    }
    function onUp() {
      finish(false);
    }
    function onCancel() {
      finish(true);
    }
    function onKey(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape") finish(true);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
  }

  function handleKeyDown(event: React.KeyboardEvent, index: number) {
    swallowClick.current = false;
    if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    event.preventDefault();
    const to = index + (event.key === "ArrowUp" ? -1 : 1);
    if (to < 0 || to >= links.length) return;
    refocus.current = links[index].id;
    move(index, to);
  }

  // The dropped section starts where it was let go and glides into its slot, measured once the new
  // order is laid out. The sections around it are already where they belong, so they snap there.
  useLayoutEffect(() => {
    if (!landing) return;
    const row = list.current?.querySelector<HTMLElement>(`:scope > [data-id="${landing.id}"]`);
    const offset = row ? landing.top - row.getBoundingClientRect().top : 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!row || reduce || Math.abs(offset) < 0.5) {
      setLanding(null);
      return;
    }
    row.style.transform = `translate3d(0, ${offset}px, 0)`;
    void row.offsetHeight;
    row.style.transition = "transform 280ms var(--ease-spring)";
    row.style.transform = "";
    const timer = setTimeout(() => {
      row.style.transition = "";
      setLanding(null);
    }, 300);
    return () => {
      clearTimeout(timer);
      row.style.transition = "";
      row.style.transform = "";
    };
  }, [landing]);

  // A section moved from the keyboard keeps the focus in its new place.
  useLayoutEffect(() => {
    if (!refocus.current) return;
    list.current?.querySelector<HTMLElement>(`:scope > [data-id="${refocus.current}"] .sortable-head a`)?.focus();
    refocus.current = null;
  });

  return (
    <>
      <ul
        ref={list}
        aria-label="Sections of this case"
        aria-describedby="section-order-hint"
        onClickCapture={(event) => {
          if (!swallowClick.current) return;
          swallowClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
        className="relative my-1 ml-[15px] flex flex-col gap-px border-l border-[var(--color-line)] pl-2 select-none"
      >
        {links.map((link, index) => {
          const dragged = drag?.id === link.id;
          let y = 0;
          if (drag && dragged) y = drag.y;
          else if (drag && drag.from < drag.to && index > drag.from && index <= drag.to) y = -drag.shift;
          else if (drag && drag.from > drag.to && index >= drag.to && index < drag.from) y = drag.shift;
          // The documents under the open "Documents"; none under any other section.
          const children = active === link.id && link.children && link.children.length > 0 ? link.children : null;
          const childrenId = "section-children-" + link.id;
          return (
            <li
              key={link.id}
              data-id={link.id}
              onPointerDown={(event) => handlePointerDown(event, index)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              style={y ? { transform: `translate3d(0, ${y}px, 0)` } : undefined}
              className={"sortable-row" + (dragged ? " is-dragging" : "") + (dragged || landing ? " no-transition" : "")}
            >
              <div className="sortable-head">
                <span className="sort-grip" title="Drag to reorder" aria-hidden="true">
                  <svg viewBox="0 0 8 12" width="8" height="12" fill="currentColor">
                    <circle cx="2" cy="2" r="1" />
                    <circle cx="6" cy="2" r="1" />
                    <circle cx="2" cy="6" r="1" />
                    <circle cx="6" cy="6" r="1" />
                    <circle cx="2" cy="10" r="1" />
                    <circle cx="6" cy="10" r="1" />
                  </svg>
                </span>
                <SectionRow
                  link={link}
                  active={active === link.id}
                  href={hrefFor(link.id)}
                  onNavigate={onNavigate}
                  fold={children ? { expanded: !folded, controls: childrenId, onToggle: () => setFolded(!folded) } : undefined}
                />
              </div>
              {children && (
                // Folded, the list closes to no height and leaves the tab order.
                <div className="outline-fold" data-folded={folded || undefined}>
                  <ul id={childrenId} inert={folded} aria-label={link.label + " of this case"} className="outline-docs">
                    {children.map((child) => (
                      <li key={child.id}>
                        <DocumentRow doc={child} active={activeDocument === child.id} href={hrefFor(child.id)} onNavigate={onNavigate} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <span id="section-order-hint" className="sr-only">
        Drag a section, or press Alt with the up or down arrow, to change the order.
      </span>
      <span aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </>
  );
}

// A document under "Documents": whether it is read, and its name. Opens its block on the page.
function DocumentRow({
  doc,
  active,
  href,
  onNavigate,
}: {
  doc: SubLink;
  active: boolean;
  href: string;
  onNavigate?: (target: string) => void;
}) {
  const content = (
    <>
      {doc.state ? <DocStateIcon state={doc.state} /> : <span aria-hidden="true" className="h-3 w-3 shrink-0" />}
      <span className="min-w-0 flex-1 truncate">{doc.label}</span>
      {!doc.state && doc.optional && <span className="shrink-0 text-[11px] text-[var(--color-faint)]">Optional</span>}
    </>
  );
  if (!onNavigate) {
    return (
      <Link href={href} draggable={false} className="outline-link outline-doc">
        {content}
      </Link>
    );
  }
  return (
    <a
      href={href}
      onClick={sectionClick(doc.id, onNavigate)}
      aria-current={active ? "true" : undefined}
      draggable={false}
      className="outline-link outline-doc"
    >
      {content}
    </a>
  );
}

const STATE_LABELS: Record<DocState, string> = {
  done: "Read",
  busy: "Reading",
  locked: "Waiting for an earlier document",
  todo: "Not uploaded",
};

// Read: a green check. Reading: a turning arc. Waiting on an earlier step: a dotted ring. To upload: a ring.
function DocStateIcon({ state }: { state: DocState }) {
  if (state === "done") {
    return (
      <span
        role="img"
        aria-label={STATE_LABELS.done}
        className="flex h-3 w-3 shrink-0 items-center justify-center rounded-full text-white"
        style={{ background: ART.green }}
      >
        <svg viewBox="0 0 16 16" width="7" height="7" fill="none" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  return (
    <span role="img" aria-label={STATE_LABELS[state]} className={"doc-state doc-state-" + state}>
      {state === "busy" && (
        <svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden="true">
          <circle cx="6" cy="6" r="4.75" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.5" />
          <path d="M6 1.25a4.75 4.75 0 0 1 4.75 4.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
    </span>
  );
}

// One section under the open case: icon, name and, at the end, how far along it is. With `fold`
// (the open section, with rows under it) a click folds those rows away or back instead of opening
// it, and a chevron takes the icon's place on hover.
function SectionRow({
  link,
  active,
  href,
  onNavigate,
  fold,
}: {
  link: SectionLink;
  active: boolean;
  href: string;
  onNavigate?: (target: string) => void;
  fold?: { expanded: boolean; controls: string; onToggle: () => void };
}) {
  const content = (
    <>
      <span className="outline-icon-slot">
        <span className={"outline-icon " + (active ? "text-[var(--color-ink)]" : "text-[var(--color-faint)]")}>
          <SectionIcon id={link.id} />
        </span>
        {fold && (
          <span className="outline-chevron" aria-hidden="true">
            <svg viewBox="0 0 12 12" width="12" height="12" fill="none">
              <path d="M4.5 2.75L7.75 6 4.5 9.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1 truncate">{link.label}</span>
      <SectionHint link={link} />
    </>
  );
  const className = "outline-link outline-sub " + (link.disabled ? "pointer-events-none opacity-40" : "");

  // The summary is a page of its own; the rest open in place when the page handles them.
  if (link.id === "summary" || !onNavigate) {
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        aria-disabled={link.disabled || undefined}
        tabIndex={link.disabled ? -1 : undefined}
        draggable={false}
        className={className}
      >
        {content}
      </Link>
    );
  }
  const id = link.id;
  return (
    <a
      href={href}
      onClick={sectionClick(id, () => (fold ? fold.onToggle() : onNavigate(id)))}
      aria-current={active ? "true" : undefined}
      aria-expanded={fold?.expanded}
      aria-controls={fold?.controls}
      title={fold ? (fold.expanded ? "Hide " : "Show ") + link.label.toLowerCase() : undefined}
      draggable={false}
      className={className}
    >
      {content}
    </a>
  );
}

function SectionHint({ link }: { link: SectionLink }) {
  if (link.complete) {
    return (
      <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-white" style={{ background: ART.green }} aria-label="Complete">
        <svg viewBox="0 0 16 16" width="8" height="8" fill="none" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  return (
    <>
      {link.attention && (
        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: ART.orange }} role="img" aria-label={link.attention} />
      )}
      {link.hint && <span className="shrink-0 text-[11px] font-normal text-[var(--color-faint)] tabular-nums">{link.hint}</span>}
    </>
  );
}

function PageIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" className="shrink-0 opacity-70">
      <path d="M4 1.8h5.5L12.5 5v9.2H4z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M9.5 1.8V5h3" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

// The open case's icon: a small ring that fills as its documents are read.
function ProgressRing({ value, total }: { value: number; total: number }) {
  const radius = 6.5;
  const circumference = 2 * Math.PI * radius;
  const complete = value === total;
  return (
    <span className="relative flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
      <svg viewBox="0 0 16 16" width="16" height="16" className="-rotate-90">
        <circle cx="8" cy="8" r={radius} fill="none" stroke="#e3e2e0" strokeWidth="2" />
        <circle
          className="ring-meter"
          cx="8"
          cy="8"
          r={radius}
          fill="none"
          stroke={complete ? ART.green : "#1f1e1d"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - value / total)}
        />
      </svg>
    </span>
  );
}
