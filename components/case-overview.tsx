"use client";

import type { CSSProperties } from "react";

import { sectionClick } from "./case-sections";
import type { DocState } from "./document-block";
import { LockIcon } from "./document-block";
import { ART, DocArt, type DocKind } from "./landing-art";
import { CountUp, jumpTo, useInView } from "./motion";

export type OverviewRow = {
  id: string;
  kind: DocKind;
  label: string;
  // The label on phones, where the row is narrow ("Net worth").
  short: string;
  state: DocState;
  // What was read, in a few words ("$2,700,000", "714–788"). Shown once the document is done.
  value?: string;
  // Why it cannot be uploaded yet, or that it has not been.
  note: string;
  // The first document still to upload: its row invites the upload.
  next?: boolean;
  // Not needed for the case (the net worth statement): left out of the "read" count.
  optional?: boolean;
};

// The case at a glance: one line per document with what was read from it, like the hero mockup.
// A row opens its document: in place through onOpen when the page has sections, else by scrolling.
export function DocumentsOverview({
  rows,
  onOpen,
  className = "",
}: {
  rows: OverviewRow[];
  onOpen?: (id: string) => void;
  className?: string;
}) {
  const required = rows.filter((row) => !row.optional);
  const read = required.filter((row) => row.state === "done").length;

  return (
    <section aria-labelledby="overview-title" className={className}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="overview-title" className="text-[15px] font-semibold">
          Documents
        </h2>
        <span className="text-sm text-[var(--color-muted)] tabular-nums">
          {read} of {required.length} read
        </span>
      </div>
      <div className="mt-3 h-[3px] overflow-hidden rounded-full bg-[#efeeec]" aria-hidden="true">
        <div className="meter meter-in h-full rounded-full bg-[var(--color-ink)]" style={{ transform: `scaleX(${read / required.length})` }} />
      </div>

      <ul className="stagger mt-2">
        {rows.map((row, index) => (
          <li key={row.id} style={{ "--i": index } as CSSProperties}>
            <a href={"#" + row.id} onClick={onOpen ? sectionClick(row.id, onOpen) : jumpTo(row.id)} data-state={row.state} className="overview-row group -mx-3 flex h-12 items-center gap-3.5 rounded-[10px] px-3">
              <span className="overview-icon flex w-7 shrink-0 justify-center">
                <DocArt kind={row.kind} size={26} weight={2.2} />
              </span>
              <span className="shrink-0 text-[15px] text-[var(--color-ink)]">
                <span className="sm:hidden">{row.short}</span>
                <span className="hidden sm:inline">{row.label}</span>
              </span>
              <span className="flex min-w-0 flex-1 justify-end">
                <RowValue row={row} />
              </span>
              <RowStatus state={row.state} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RowValue({ row }: { row: OverviewRow }) {
  if (row.state === "busy") {
    return (
      <span className="flex items-center gap-2.5 text-sm text-[var(--color-muted)]">
        <span className="hidden sm:inline">Reading</span>
        <span className="scan h-2 w-16 sm:w-20" aria-hidden="true" />
      </span>
    );
  }
  if (row.next) {
    return (
      <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-ink)] pr-2.5 pl-3 text-[13px] font-medium text-white transition-transform duration-200 group-hover:-translate-y-px group-active:translate-y-0">
        Upload
        <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5">
          →
        </span>
      </span>
    );
  }
  if (row.state === "done" && row.value) {
    return (
      <span className="truncate text-right text-sm text-[var(--color-ink-2)] tabular-nums transition-colors duration-150 group-hover:text-[var(--color-ink)] sm:text-[15px]">
        {row.value}
      </span>
    );
  }
  return (
    <span className="truncate text-right text-sm text-[var(--color-faint)]">
      <span className="transition-colors duration-150 group-hover:text-[var(--color-muted)]">{row.note}</span>
    </span>
  );
}

function RowStatus({ state }: { state: DocState }) {
  if (state === "done") {
    return (
      <span className="pop-in flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white" style={{ background: ART.green }}>
        <svg viewBox="0 0 16 16" width="11" height="11" fill="none" aria-label="Read">
          <path className="check-draw" d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  if (state === "busy") {
    return <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-black/10 border-t-[var(--color-ink)]" aria-label="Reading" />;
  }
  if (state === "locked") {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[var(--color-faint)]" aria-label="Waiting">
        <LockIcon size={14} />
      </span>
    );
  }
  return (
    <span
      className="h-5 w-5 shrink-0 rounded-full border-[1.5px] border-dashed border-[#c9c7c2] transition-colors duration-150 group-hover:border-[var(--color-ink-2)]"
      aria-label="Not uploaded"
    />
  );
}

export type KeyFigure = {
  label: string;
  value: number | null;
  note: string;
};

// The numbers a broker asks for first (four for a purchase, three for a refinance). Each counts up the first time it scrolls into view.
export function KeyFigures({ figures, className = "" }: { figures: KeyFigure[]; className?: string }) {
  const [ref, inView] = useInView<HTMLDListElement>();

  return (
    <dl
      ref={ref}
      className={
        "grid grid-cols-2 gap-x-6 gap-y-6 rounded-[16px] bg-[var(--color-warm-2)] p-5 sm:p-6 " +
        (figures.length === 3 ? "sm:grid-cols-3 " : "sm:grid-cols-4 ") +
        className
      }
    >
      {figures.map((figure, index) => (
        <div key={figure.label} className="min-w-0">
          <dt className="truncate text-[13px] text-[var(--color-muted)]">{figure.label}</dt>
          <dd className="mt-1 truncate text-[20px] leading-tight font-semibold tracking-[-0.02em] tabular-nums sm:text-[22px] xl:text-[24px]">
            {figure.value === null ? (
              <span className="text-[#d3d1cd]">—</span>
            ) : (
              <CountUp key={figure.value} to={figure.value} active={inView} delay={index * 120} />
            )}
          </dd>
          <dd className="mt-1 text-xs leading-4 text-[var(--color-faint)]">{figure.note}</dd>
        </div>
      ))}
    </dl>
  );
}

// Ready, in progress, reading or new: the case's state in one word, beside its title.
// `yourTurn`: the borrower's documents are in and the broker's part (credit bureau, appraisal) is not.
// toRead: the borrower's files are in but not read yet. yourTurn: they are read, and the credit
// bureau and the appraisal are the broker's to add. With onOpen, either one is a button to that
// next step (All files, or the broker's window), so it can be reached again from any section.
export function CaseStatus({
  read,
  total,
  busy,
  toRead = false,
  yourTurn = false,
  onOpen,
}: {
  read: number;
  total: number;
  busy: boolean;
  toRead?: boolean;
  yourTurn?: boolean;
  onOpen?: () => void;
}) {
  const ready = read === total && !busy;
  const label = busy ? "Reading" : ready ? "Ready" : toRead ? "Files to read" : yourTurn ? "Your turn" : read === 0 ? "Waiting for files" : "In progress";
  const color = ready ? ART.green : read === 0 && !busy && !yourTurn && !toRead ? "#b4b3b0" : ART.orange;
  const hint = label === "Files to read" ? "Go to All files to read them" : label === "Your turn" ? "Open your next steps" : null;

  const dot = (
    <span className="relative flex h-2 w-2">
      {busy && <span className="absolute inset-0 animate-ping rounded-full opacity-60" style={{ background: color }} />}
      <span className="relative h-2 w-2 rounded-full" style={{ background: color }} />
    </span>
  );
  const look = "pop-in inline-flex h-7 shrink-0 items-center gap-2 rounded-[8px] bg-[#f1f0ee] px-2.5 text-[13px] font-medium text-[var(--color-ink-2)]";

  if (onOpen && hint) {
    return (
      <button key={label} type="button" onClick={onOpen} title={hint} aria-label={label + ": " + hint} className={look + " status-action"}>
        {dot}
        {label}
        <svg viewBox="0 0 16 16" width="11" height="11" fill="none" aria-hidden="true" className="status-action-arrow -mr-0.5">
          <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    );
  }

  return (
    <span key={label} className={look}>
      {dot}
      {label}
    </span>
  );
}
