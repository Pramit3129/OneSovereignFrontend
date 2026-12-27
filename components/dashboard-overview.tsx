"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { errorMessage, getBrokerMe, listCases, listEmailChanges, listIntakes } from "@/lib/api";
import { OUTCOME_SHORT_LABELS, formatCad, formatUtcDate, readableLabel } from "@/lib/format";
import type { Case, EmailChange, Intake } from "@/lib/types";
import closingDoodle from "@/public/illustrations/doodles/closing.svg";
import emptyDoodle from "@/public/illustrations/doodles/empty-cases.svg";
import heroReader from "@/public/illustrations/doodles/hero-reader.svg";

import { ACCENTS, CaseRows, TableSkeleton } from "./case-list";
import { CountInt, EmptyState, ErrorNote, GlideList, PageHeader, greeting } from "./dashboard-ui";
import { ART, DOC_KINDS, DocArt, Doodle, INK, Sparkle } from "./landing-art";
import { Arrow, usePointerParallax } from "./motion";
import { borrowerNameOf } from "./request-list";

const DAY = 24 * 60 * 60 * 1000;

// The broker's home: what needs attention today, at a glance.
export function DashboardOverview() {
  const [cases, setCases] = useState<Case[] | null>(null);
  const [pending, setPending] = useState<Intake[] | null>(null);
  const [emailChanges, setEmailChanges] = useState<EmailChange[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [now] = useState(() => new Date());

  useEffect(() => {
    let alive = true;
    listCases()
      .then((rows) => alive && setCases(rows))
      .catch((error) => alive && setLoadError(errorMessage(error)));
    listIntakes("PENDING")
      .then((rows) => alive && setPending(rows))
      .catch(() => alive && setPending([]));
    listEmailChanges("PENDING")
      .then((rows) => alive && setEmailChanges(rows))
      .catch(() => alive && setEmailChanges([]));
    getBrokerMe()
      .then((me) => alive && setUsername(me.username))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const recent = (cases ?? []).slice(0, 6);

  // Everything waiting for a decision. Null until both lists have answered.
  const emailChangeCount = emailChanges?.length ?? 0;
  const waiting = pending === null || emailChanges === null ? null : pending.length + emailChangeCount;

  // Completions from today onward, soonest first. Dates are midnight UTC; compare by day.
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const upcoming = (cases ?? [])
    .filter((row) => row.completionDate && new Date(row.completionDate).getTime() >= today)
    .sort((a, b) => new Date(a.completionDate!).getTime() - new Date(b.completionDate!).getTime())
    .slice(0, 4);

  const dateLine = now.toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={dateLine}
        title={
          <>
            {greeting(now)}
            {username && <span className="text-[var(--color-muted)]">, {username}</span>}
          </>
        }
        description="Your cases and the borrower requests waiting for you."
        actions={
          <>
            <Link href="/requests" className="btn btn-secondary">
              Review requests
            </Link>
            <Link href="/cases/new" className="btn btn-primary group">
              New case <Arrow />
            </Link>
          </>
        }
      />

      <WelcomeStage pending={waiting ?? 0} />

      {loadError && <ErrorNote message={loadError} />}

      <AtAGlance cases={cases} waiting={waiting} next={upcoming[0] ?? null} today={today} />

      <div className="mt-6 grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="recent-title" className="min-w-0">
          <SectionHead id="recent-title" title="Recent cases" count={cases?.length} href="/cases" linkLabel="All cases" />
          {cases === null && !loadError && <TableSkeleton rows={4} />}
          {cases !== null && cases.length === 0 && (
            <EmptyState
              compact
              art={emptyDoodle}
              title="No cases yet"
              description="Create the first one and it will show up here."
              action={
                <Link href="/cases/new" className="btn btn-primary btn-sm group">
                  Create a case <Arrow />
                </Link>
              }
            />
          )}
          {recent.length > 0 && (
            <div className="-mx-5">
              <CaseRows rows={recent} compact />
            </div>
          )}
        </section>

        {/* One warm sheet for what is time-bound: decisions and closing dates. */}
        <aside className="aside-sheet flex flex-col gap-7 self-start rounded-[24px] bg-[var(--color-warm)] p-5 sm:p-6">
          <section aria-labelledby="waiting-title">
            <SectionHead small id="waiting-title" title="Waiting for you" count={waiting ?? undefined} href="/requests" linkLabel="Inbox" />
            {waiting === null && <TableSkeleton rows={2} />}
            {waiting === 0 && (
              <div className="flex items-center gap-4">
                <div className="doodle-hover w-[88px] shrink-0">
                  <Doodle src={closingDoodle} />
                </div>
                <div>
                  <p className="text-[14px] font-medium">All caught up</p>
                  <p className="mt-0.5 text-[13px] leading-5 text-[var(--color-muted)]">New borrower requests from the chatbot land here.</p>
                </div>
              </div>
            )}
            {waiting !== null && emailChangeCount > 0 && (
              <Link href="/requests" className="section-link mb-2 block text-[13px] leading-5 font-medium">
                {emailChangeCount} email change{emailChangeCount === 1 ? "" : "s"} to review <span aria-hidden="true">→</span>
              </Link>
            )}
            {waiting !== null && pending !== null && pending.length > 0 && (
              <GlideList className="-mx-3">
                <ul className="stagger">
                  {pending.slice(0, 4).map((row, index) => (
                    <li key={row.intakeId} style={{ "--i": index } as React.CSSProperties}>
                      <PendingRow row={row} accent={ACCENTS[index % ACCENTS.length]} />
                    </li>
                  ))}
                </ul>
              </GlideList>
            )}
          </section>

          <section aria-labelledby="coming-title">
            <SectionHead small id="coming-title" title="Coming up" count={upcoming.length || undefined} />
            {cases === null && <TableSkeleton rows={2} />}
            {cases !== null && upcoming.length === 0 && (
              <div className="flex items-center gap-4">
                <CalendarArt />
                <p className="text-[13px] leading-5 text-[var(--color-muted)]">No closing dates yet. Set one on a case page and it counts down here.</p>
              </div>
            )}
            {upcoming.length > 0 && (
              <GlideList className="-mx-3">
                <ul>
                  {upcoming.map((row) => {
                    const date = new Date(row.completionDate!);
                    const days = Math.round((date.getTime() - today) / DAY);
                    return (
                      <li key={row.caseId}>
                        <Link href={"/cases/" + row.caseId} className="data-row group flex items-center gap-3.5 px-3 py-2.5">
                          <span className="cal-tile" aria-hidden="true">
                            <span className="cal-month">{date.toLocaleDateString("en-CA", { month: "short", timeZone: "UTC" })}</span>
                            <span className="cal-day">{date.getUTCDate()}</span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] font-medium">{row.caseName}</span>
                            <span className="block text-[12px] text-[var(--color-muted)]">{countdown(days)}</span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </GlideList>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function countdown(days: number): string {
  if (days === 0) return "Closes today";
  if (days === 1) return "Closes tomorrow";
  return "Closes in " + days + " days";
}

// A section title on the page itself, as in a Notion document: no box, a count, and where to go next.
function SectionHead({
  id,
  title,
  count,
  href,
  linkLabel,
  small = false,
}: {
  id: string;
  title: string;
  count?: number;
  href?: string;
  linkLabel?: string;
  small?: boolean;
}) {
  return (
    <div className={"flex items-baseline justify-between gap-4 " + (small ? "mb-3" : "mb-3 border-b border-[var(--color-frame)] pb-3")}>
      <h2 id={id} className={(small ? "text-[15px]" : "text-[1.25rem] tracking-[-0.02em]") + " font-medium"}>
        {title}
        {count !== undefined && <span className="ml-2 font-normal text-[var(--color-faint)] tabular-nums">{count}</span>}
      </h2>
      {href && linkLabel && (
        <Link href={href} className="section-link group text-[13px] font-medium text-[var(--color-muted)]">
          {linkLabel}
          <span aria-hidden="true" className="ml-1 inline-block transition-transform duration-200 group-hover:translate-x-0.5">
            →
          </span>
        </Link>
      )}
    </div>
  );
}

// ---------- At a glance ----------
//
// Not KPI boxes: one sentence that says where things stand, the cases themselves as files on a
// shelf, and four quiet figures on the sheet itself, split only by air.

type Status = Case["status"];
const STATUS_ORDER: { status: Status; label: string; color: string }[] = [
  { status: "OPEN", label: "Open", color: ART.green },
  { status: "CLOSED", label: "Closed", color: "#cfccc6" },
];

function AtAGlance({
  cases,
  waiting,
  next,
  today,
}: {
  cases: Case[] | null;
  waiting: number | null;
  next: Case | null;
  today: number;
}) {
  const total = cases?.length ?? 0;
  const tally = (status: Status) => cases?.filter((row) => row.status === status).length ?? 0;
  const chatbot = cases?.filter((row) => row.borrowerId).length ?? 0;
  const nextDays = next ? Math.round((new Date(next.completionDate!).getTime() - today) / DAY) : null;
  // Only worth saying once some are closed; until then every case is open.
  const rest = tally("CLOSED") > 0 ? [tally("OPEN") + " open", tally("CLOSED") + " closed"] : [];

  return (
    <section
      aria-label="At a glance"
      className="rise-in grid items-center gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22rem]"
    >
      {/* What you have: the sentence and the files themselves. */}
      <div className="min-w-0">
        <div className="min-w-0">
          <p className="eyebrow">Your workspace</p>
          {cases === null ? (
            <span className="skeleton mt-3 block h-8 w-56" />
          ) : (
            <h2 className="mt-2 text-[1.75rem] leading-[1.15] font-medium tracking-[-0.025em]">
              <CountInt value={total} /> case{total === 1 ? "" : "s"}
              <span className="text-[var(--color-faint)]">{rest.length > 0 ? ", " + rest.join(", ") + "." : "."}</span>
            </h2>
          )}
        </div>

        {cases !== null && cases.length > 0 && (
          <div className="mt-7">
            <CaseShelf cases={cases} />
          </div>
        )}
      </div>

      {/* What needs you: four figures, split from the files by one hairline. Same columns as the row
          below, so the figures stand right above the warm aside and share its left edge. */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-[var(--color-frame)] pt-8 lg:border-t-0 lg:border-l lg:py-1 lg:pl-6">
        <Figure href="/cases?status=OPEN" label="Open cases" value={cases === null ? null : tally("OPEN")} note={total ? "Still being worked on" : "No cases yet"} />
        <Figure
          href="/requests"
          label="Waiting for you"
          value={waiting}
          note={waiting !== null ? <PendingNote waiting={waiting} /> : ""}
        />
        <Figure href="/cases?source=chatbot" label="From the chatbot" value={cases === null ? null : chatbot} note="Started by borrowers" />
        <Figure
          href={next ? "/cases/" + next.caseId : undefined}
          label="Next closing"
          value={null}
          text={cases === null ? undefined : next ? formatUtcDate(next.completionDate) : "None set"}
          note={next && nextDays !== null ? next.caseName + " · " + countdown(nextDays).toLowerCase() : "Add a date on a case"}
        />
      </div>
    </section>
  );
}

// Every case as a small sheet of paper on a shelf, grouped by status, the way the files sit on a
// desk. A sheet lifts toward the pointer and names its case; closed ones are drawn lighter.
// Each sheet opens its case. Slight, fixed tilts keep the stack hand-placed rather than gridded.
const TILTS = [-2.5, 1.5, -1, 2, -0.5, 1, -1.8, 0.6];
const SHELF_MAX = 14;

function CaseShelf({ cases }: { cases: Case[] }) {
  const groups = STATUS_ORDER.map((item) => ({ ...item, rows: cases.filter((row) => row.status === item.status) })).filter(
    (group) => group.rows.length > 0,
  );
  let order = 0;
  return (
    <div className="flex flex-wrap items-end gap-x-14 gap-y-7" aria-label="Cases by status">
      {groups.map((group) => (
        <div key={group.status} className="flex flex-col items-start">
          <ul className="flex items-end">
            {group.rows.slice(0, SHELF_MAX).map((row) => {
              const index = order++;
              return (
                <li key={row.caseId} className="shelf-slot">
                  <Link
                    href={"/cases/" + row.caseId}
                    aria-label={row.caseName + ", " + group.label.toLowerCase()}
                    className="sheet"
                    data-status={group.status}
                    style={{ "--tilt": TILTS[index % TILTS.length] + "deg", "--i": index, "--tab": group.color } as React.CSSProperties}
                  >
                    <svg viewBox="0 0 30 38" width="36" height="46" fill="none" aria-hidden="true">
                      <path d="M3 1.5h17.5L28.5 9.5V35a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 35V3A1.5 1.5 0 0 1 3 1.5Z" fill="#fff" stroke="var(--sheet-ink)" strokeWidth="1.3" strokeLinejoin="round" />
                      <path d="M20.5 1.5v6.5a1.5 1.5 0 0 0 1.5 1.5h6.5" stroke="var(--sheet-ink)" strokeWidth="1.3" strokeLinejoin="round" />
                      <rect x="5.5" y="7" width="9" height="3.2" rx="1.6" fill="var(--tab)" />
                      <path d="M5.5 16h19M5.5 21h19M5.5 26h12" stroke="var(--sheet-ink)" strokeOpacity=".28" strokeWidth="1.3" strokeLinecap="round" />
                    </svg>
                    <span className="sheet-tip" role="tooltip">
                      {row.caseName}
                    </span>
                  </Link>
                </li>
              );
            })}
            {group.rows.length > SHELF_MAX && (
              <li className="ml-2 self-center text-[12px] text-[var(--color-muted)] tabular-nums">+{group.rows.length - SHELF_MAX}</li>
            )}
          </ul>
          <p className="mt-3.5 flex items-center gap-1.5 text-[12px] text-[var(--color-muted)]">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: group.color }} aria-hidden="true" />
            {group.label}
            <span className="text-[var(--color-faint)] tabular-nums">{group.rows.length}</span>
          </p>
        </div>
      ))}
    </div>
  );
}

function Figure({
  href,
  label,
  value,
  text,
  note,
}: {
  // Where the figure leads. None: it is shown as plain text (e.g. no closing date to open).
  href?: string;
  label: string;
  value: number | null;
  text?: string;
  note: React.ReactNode;
}) {
  const body = (
    <>
      <span className="flex items-center gap-1 text-[13px] text-[var(--color-muted)] transition-colors duration-150 group-hover:text-[var(--color-ink)]">
        {label}
        {href && (
          <span aria-hidden="true" className="figure-arrow">
            →
          </span>
        )}
      </span>
      <span className="mt-1.5 block">
        {text !== undefined ? (
          <span className="block truncate text-[1.375rem] leading-8 font-medium tracking-[-0.02em]">{text}</span>
        ) : value === null && label !== "Next closing" ? (
          <span className="skeleton block h-8 w-10" />
        ) : value === null ? (
          <span className="skeleton block h-8 w-24" />
        ) : (
          <CountInt value={value} className="block text-[1.75rem] leading-8 font-medium tracking-[-0.03em]" />
        )}
        <span className="mt-1 block truncate text-[12px] text-[var(--color-faint)]">{note}</span>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className="figure group">
      {body}
    </Link>
  ) : (
    <div className="figure is-static">{body}</div>
  );
}

function PendingNote({ waiting }: { waiting: number }) {
  if (waiting === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[var(--color-muted)]">
        <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full text-white" style={{ background: ART.green }}>
          <svg viewBox="0 0 16 16" width="8" height="8" fill="none" aria-hidden="true">
            <path className="check-draw" d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        All caught up
      </span>
    );
  }
  return <>Need a decision</>;
}

// A hand-drawn calendar page with no date on it yet, for an empty "Coming up".
function CalendarArt() {
  return (
    <svg viewBox="0 0 48 48" width="52" height="52" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 overflow-visible" aria-hidden="true">
      <path d="M24.5 7.5c8.6.3 15.8 6.6 15.6 15.6-.2 9.4-7.1 17.7-16.6 17.4C14.4 40.2 7.6 33 7.9 24.2 8.2 14.6 15.4 7.2 24.5 7.5Z" fill={ART.yellow} stroke="none" transform="translate(14 -2) scale(.7)" />
      <path d="M9.5 12.5h27a2.5 2.5 0 0 1 2.5 2.5v21a2.5 2.5 0 0 1-2.5 2.5h-27A2.5 2.5 0 0 1 7 36V15a2.5 2.5 0 0 1 2.5-2.5Z" fill="#fff" />
      <path d="M7 19.5h32M15 9v6M31 9v6" />
      <path d="M17.5 29.5h11" strokeDasharray="2 3" />
    </svg>
  );
}

const WELCOME_KEY = "os.dashboard.welcome";

// The welcome banner: what the product does, with the six uploads and the reading doodle. The art
// drifts toward the pointer (critically damped, see usePointerParallax). A broker who knows the
// product can fold it away to a single line; the choice is remembered on this device.
function WelcomeStage({ pending }: { pending: number }) {
  const [open, setOpen] = useState(() => window.localStorage.getItem(WELCOME_KEY) !== "hidden");
  const stage = usePointerParallax<HTMLElement>();

  function toggle(next: boolean) {
    setOpen(next);
    window.localStorage.setItem(WELCOME_KEY, next ? "shown" : "hidden");
  }

  return (
    <div>
      <div className="fold-y" data-open={open}>
        <div className="min-h-0" inert={!open}>
          <section
            ref={stage}
            className="welcome-stage rise-in grid items-center gap-6 px-6 py-7 sm:px-9 sm:py-9 md:grid-cols-[minmax(0,1fr)_15rem] lg:grid-cols-[minmax(0,1fr)_19rem]"
          >
            <span className="depth pointer-events-none absolute top-7 right-[38%] hidden md:block" data-depth="18" aria-hidden="true">
              <span className="twinkle block">
                <Sparkle size={16} color={ART.coral} />
              </span>
            </span>
            <span className="depth pointer-events-none absolute bottom-8 left-[46%] hidden lg:block" data-depth="-10" aria-hidden="true">
              <span className="twinkle block" style={{ animationDelay: "1.2s" }}>
                <Sparkle size={11} color={ART.blue} />
              </span>
            </span>

            <button
              type="button"
              onClick={() => toggle(false)}
              aria-label="Hide the guide"
              className="welcome-close absolute top-3.5 right-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-muted)]"
            >
              <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
                <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>

            <div className="relative z-10 min-w-0">
              <p className="eyebrow">How it works</p>
              <h2 className="mt-2 max-w-[26ch] text-[1.625rem] leading-[1.1] font-medium tracking-[-0.025em] sm:text-[1.875rem]">
                Every file in the case, read for you.
              </h2>
              <p className="mt-2.5 max-w-md text-[14px] leading-[22px] text-[var(--color-muted)]">
                Drop in the six documents and get an executive summary ready to share.
                {pending > 0 && " " + pending + " borrower request" + (pending === 1 ? " is" : "s are") + " waiting too."}
              </p>
              <ol className="depth mt-5 flex flex-wrap gap-1.5" data-depth="3">
                {DOC_KINDS.map((doc, index) => (
                  <li key={doc.kind} className="doc-pill" style={{ "--i": index } as React.CSSProperties}>
                    <span className="doc-pill-step tabular-nums">{index + 1}</span>
                    <DocArt kind={doc.kind} size={20} weight={2.4} />
                    {doc.label}
                  </li>
                ))}
              </ol>
            </div>
            <div className="depth relative hidden w-full md:block" data-depth="9" aria-hidden="true">
              <div className="doodle-hover">
                <Doodle src={heroReader} preload sizes="304px" />
              </div>
            </div>
          </section>
        </div>
      </div>

      {!open && (
        <div className="rise-in flex h-12 items-center justify-between gap-4 rounded-[14px] bg-[var(--color-warm)] pr-2 pl-4">
          <p className="flex min-w-0 items-center gap-2.5 truncate text-[13px] text-[var(--color-ink-2)]">
            <Sparkle size={12} color={ART.coral} />
            <span className="truncate">Six documents in, one executive summary out.</span>
          </p>
          <button type="button" onClick={() => toggle(true)} className="btn btn-ghost h-8 shrink-0 text-[13px]">
            Show guide
          </button>
        </div>
      )}
    </div>
  );
}

function PendingRow({ row, accent }: { row: Intake; accent: string }) {
  const name = borrowerNameOf(row);
  const place = [row.propertyCity, row.propertyProvince].filter(Boolean).join(", ");
  return (
    <Link href={"/requests/" + row.intakeId} className="data-row group flex items-center gap-3 px-3 py-2.5">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold text-white uppercase"
        style={{ background: accent }}
        aria-hidden="true"
      >
        {name.charAt(0)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium">{name}</span>
        <span className="block truncate text-[12px] text-[var(--color-muted)]">
          {[row.transactionType ? readableLabel(row.transactionType) : "", place, row.propertyValue ? formatCad(row.propertyValue) : ""]
            .filter(Boolean)
            .join(" · ") || "Details still coming in"}
        </span>
      </span>
      {row.outcome && <span className="chip hidden shrink-0 sm:inline-flex">{OUTCOME_SHORT_LABELS[row.outcome]}</span>}
    </Link>
  );
}
