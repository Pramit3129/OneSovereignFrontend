"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { errorMessage, listEmailChanges, listIntakes } from "@/lib/api";
import { DECISION_LABELS, OUTCOME_SHORT_LABELS, formatCad, formatUtcDate, readableLabel } from "@/lib/format";
import type { EmailChange, Intake, IntakeDecision } from "@/lib/types";
import closingDoodle from "@/public/illustrations/doodles/closing.svg";

import { ACCENTS, ColumnIcon, TableSkeleton } from "./case-list";
import { ErrorNote, GlideList, PageHeader, Segmented } from "./dashboard-ui";
import { consentEmailOf, formatSentWhen, timesSent } from "./email-borrower";
import { emailChangeNameOf, EmailChangeList } from "./email-change-list";
import { Doodle } from "./landing-art";
import { Arrow } from "./motion";
import { refreshPendingCount } from "./site-header";

type Tab = IntakeDecision | "ALL";

const TABS: { value: Tab; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "ALL", label: "All" },
];

function parseTab(value: string | null): Tab {
  return value === "APPROVED" || value === "REJECTED" || value === "ALL" ? value : "PENDING";
}

export function decisionChipClass(decision: IntakeDecision): string {
  if (decision === "APPROVED") return "chip chip-done";
  if (decision === "REJECTED") return "chip chip-muted";
  return "chip chip-ink";
}

// The tab lives in the URL (?status=APPROVED), so a link can open a given tab. Pending by default.
// Needs a Suspense boundary above it (useSearchParams).
export function RequestList() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = parseTab(params.get("status"));
  const [intakes, setIntakes] = useState<Intake[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Every request, only to count each tab.
  const [all, setAll] = useState<Intake[] | null>(null);
  const [query, setQuery] = useState("");
  // Every email change, filtered by tab here. Loaded on its own so a failure does not hide the requests.
  const [emailChanges, setEmailChanges] = useState<EmailChange[] | null>(null);
  const [emailChangeError, setEmailChangeError] = useState<string | null>(null);
  // Goes up after a decision, so every list is read again.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    listIntakes()
      .then((list) => alive && setAll(list))
      .catch(() => alive && setAll(null));
    return () => {
      alive = false;
    };
  }, [version]);

  useEffect(() => {
    let alive = true;
    listEmailChanges()
      .then((list) => {
        if (!alive) return;
        setEmailChanges(list);
        setEmailChangeError(null);
      })
      .catch((error) => alive && setEmailChangeError(errorMessage(error)));
    return () => {
      alive = false;
    };
  }, [version]);

  useEffect(() => {
    let cancelled = false;
    listIntakes(tab === "ALL" ? undefined : tab)
      .then((list) => {
        if (cancelled) return;
        setIntakes(list);
        setLoadError(null);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(errorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [tab, version]);

  function chooseTab(next: Tab) {
    if (next === tab) return;
    setIntakes(null);
    setLoadError(null);
    router.replace(next === "PENDING" ? "/requests" : "/requests?status=" + next, { scroll: false });
  }

  function handleDecided(updated: EmailChange | null) {
    // Swap the row in at once, so its buttons are gone before the lists are read again.
    if (updated) {
      setEmailChanges((current) => current && current.map((change) => (change.emailChangeId === updated.emailChangeId ? updated : change)));
    }
    setVersion((current) => current + 1);
    refreshPendingCount();
  }

  const changes = emailChanges ?? [];
  const tabChanges = changes.filter((change) => tab === "ALL" || change.decision === tab);

  const counts = (value: Tab) => {
    if (all === null) return null;
    if (value === "ALL") return all.length + changes.length;
    const requests = all.filter((row) => row.decision === value).length;
    return requests + changes.filter((change) => change.decision === value).length;
  };

  const needle = query.trim().toLowerCase();
  const shown = (intakes ?? []).filter(
    (row) =>
      needle === "" ||
      [borrowerNameOf(row), row.caseName, row.propertyCity ?? "", row.propertyProvince ?? ""].some((text) => text.toLowerCase().includes(needle)),
  );
  const shownChanges = tabChanges.filter(
    (change) =>
      needle === "" || [emailChangeNameOf(change), change.oldEmail, change.newEmail].some((text) => text.toLowerCase().includes(needle)),
  );
  const shownCount = shown.length + shownChanges.length;
  const tabCount = (intakes?.length ?? 0) + tabChanges.length;
  // Until both lists have answered, "nothing here" would be a guess.
  const loaded = intakes !== null && (emailChanges !== null || emailChangeError !== null);
  // When the inbox is empty, the last few decisions keep the page useful: what you just handled.
  const recent =
    tab === "PENDING" && loaded && tabCount === 0 && all !== null
      ? all
          .filter((row) => row.decision !== "PENDING")
          .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
          .slice(0, 5)
      : [];
  const decided = all === null ? 0 : all.filter((row) => row.decision !== "PENDING").length;

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        eyebrow="Inbox"
        title="Borrower requests"
        description="Review what the chatbot collected, then approve or reject each request."
      />

      <div className="rise-in">
        {/* The view bar, as on Cases: views on the left, search on the right, one hairline under both. */}
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-b border-[var(--color-frame)]">
          <Segmented
            variant="tabs"
            label="Request status"
            value={tab}
            onChange={chooseTab}
            options={TABS.map((item) => ({ ...item, count: counts(item.value) }))}
          />
          <label className="relative mb-2 w-full sm:w-60">
            <span className="sr-only">Search requests</span>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--color-faint)]">
              <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
              <path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search borrowers or places"
              className="search-input"
            />
          </label>
        </div>

        {loadError && (
          <div className="mt-6">
            <ErrorNote message={loadError} />
          </div>
        )}

        {emailChangeError && (
          <div className="mt-6">
            <ErrorNote message={"Could not load email change requests. " + emailChangeError} />
          </div>
        )}

        {!loadError && intakes === null && <TableSkeleton rows={3} />}

        {(loadError !== null || intakes !== null) && shownChanges.length > 0 && (
          <EmailChangeList changes={shownChanges} onDecided={handleDecided} />
        )}

        {!loadError && loaded && shownCount === 0 && (
          needle !== "" && tabCount > 0 ? (
            <QuietNote
              title={"Nothing matches “" + query.trim() + "”"}
              description="Try a borrower's name, a case name, a city or an email address."
              action={
                <button type="button" onClick={() => setQuery("")} className="quiet-link">
                  Clear search
                </button>
              }
            />
          ) : tab === "PENDING" ? (
            <QuietNote
              art
              // Without the email changes we cannot say nothing is waiting.
              title={emailChangeError ? "No chatbot requests waiting" : "You're all caught up"}
              description={
                all !== null && all.length === 0 && changes.length === 0
                  ? "When a borrower finishes the chatbot, their request lands here for you to review."
                  : "Nothing is waiting for a decision. New chatbot requests land here."
              }
            />
          ) : (
            <QuietNote
              title={tab === "ALL" ? "No requests yet" : "No " + TABS.find((item) => item.value === tab)!.label.toLowerCase() + " requests"}
              description={tab === "ALL" ? "When a borrower finishes the chatbot, their request lands here." : "Requests you decide on move here."}
            />
          )
        )}

        {!loadError && intakes !== null && shownCount > 0 && (
          <>
            {shown.length > 0 && <RequestTable rows={shown} />}
            <div className="db-foot flex items-center justify-between gap-4 pb-1">
              <p className="hidden py-1.5 text-[12px] text-[var(--color-faint)] sm:block">New requests arrive from the borrower chatbot.</p>
              <p className="ml-auto shrink-0 py-1.5 text-[12px] whitespace-nowrap text-[var(--color-faint)]">
                {needle ? "Showing " : ""}
                <span className="tabular-nums text-[var(--color-muted)]">{shownCount}</span>
                {needle ? " of " + tabCount : ""} request{(needle ? tabCount : shownCount) === 1 ? "" : "s"}
              </p>
            </div>
          </>
        )}

        {!loadError && recent.length > 0 && needle === "" && (
          <section aria-labelledby="recent-decisions" className="mt-6">
            <div className="flex items-baseline justify-between gap-4 pb-3">
              <h2 id="recent-decisions" className="text-[16px] font-medium">
                Recently decided <span className="ml-1 font-normal text-[var(--color-faint)] tabular-nums">{decided}</span>
              </h2>
              <button type="button" onClick={() => chooseTab("ALL")} className="section-link group inline-flex items-center gap-1 text-[13px] font-medium text-[var(--color-muted)]">
                See all <Arrow />
              </button>
            </div>
            <RequestTable rows={recent} muted />
          </section>
        )}
      </div>
    </div>
  );
}

// An empty state that reads like a line in a document, not a poster: left-aligned, on the page,
// one small drawing at most.
function QuietNote({
  title,
  description,
  action,
  art = false,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  art?: boolean;
}) {
  return (
    <div className="rise-in flex items-center gap-6 px-3 py-10">
      {art && (
        <div aria-hidden="true" className="doodle-hover w-[84px] shrink-0">
          <Doodle src={closingDoodle} />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-[16px] font-medium">{title}</p>
        <p className="mt-1 max-w-md text-[14px] leading-5 text-[var(--color-muted)]">{description}</p>
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

function RequestTable({ rows, muted = false }: { rows: Intake[]; muted?: boolean }) {
  return (
    <div role="table" aria-label="Requests" className={muted ? "db-muted" : ""}>
      <div role="row" className={"db-head hidden px-3 " + REQUEST_COLUMNS}>
        <span role="columnheader"><ColumnIcon kind="people" />Borrower</span>
        <span role="columnheader"><ColumnIcon kind="tag" />Deal</span>
        <span role="columnheader"><ColumnIcon kind="money" />Value</span>
        <span role="columnheader"><ColumnIcon kind="spark" />Suggestion</span>
        <span role="columnheader"><ColumnIcon kind="date" />Updated</span>
        <span role="columnheader"><ColumnIcon kind="status" />Status</span>
        <span />
      </div>
      <GlideList variant="table" className="db-body">
        <div role="rowgroup" className="stagger">
          {rows.map((row, index) => (
            <RequestRow key={row.intakeId} row={row} index={index} />
          ))}
        </div>
      </GlideList>
      {muted && <div className="border-t border-[var(--color-frame)]" />}
    </div>
  );
}

const REQUEST_COLUMNS =
  "md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.9fr)_5.5rem_1rem] md:items-center md:gap-4";

export function borrowerNameOf(row: Intake): string {
  return [row.borrower.firstName, row.borrower.lastName].filter(Boolean).join(" ") || row.fullName || row.borrower.username;
}

function RequestRow({ row, index }: { row: Intake; index: number }) {
  const borrowerName = borrowerNameOf(row);
  const place = [row.propertyCity, row.propertyProvince].filter(Boolean).join(", ");
  const status = (
    <span className="status-pill" data-status={row.decision}>
      <span aria-hidden="true" className="status-pill-dot" />
      {DECISION_LABELS[row.decision]}
    </span>
  );
  // Only an approved request has a case, so only it has a consent link to email.
  const emailMark = row.caseId ? <ConsentEmailMark row={row} /> : null;

  return (
    <Link
      role="row"
      href={"/requests/" + row.intakeId}
      style={{ "--i": index } as React.CSSProperties}
      className={"data-row group flex flex-col gap-2 px-3 py-3 " + REQUEST_COLUMNS}
    >
      <span role="cell" className="flex min-w-0 items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-3">
          {/* Same tile as a case row: warm, with colour only in the small dot. */}
          <span
            aria-hidden="true"
            className="case-avatar relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-warm)] text-[13px] font-semibold uppercase transition-transform duration-500 ease-[var(--ease-spring)] group-hover:-rotate-6"
          >
            {borrowerName.charAt(0)}
            <span className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full ring-2 ring-white" style={{ background: ACCENTS[index % ACCENTS.length] }} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-medium">{borrowerName}</span>
            <span className="block truncate text-[12px] text-[var(--color-muted)]">{row.caseName}</span>
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1 md:hidden">
          {status}
          {emailMark}
        </span>
      </span>
      <span role="cell" className="flex min-w-0 items-center gap-2 pl-11 md:pl-0">
        {row.transactionType && <span className="tag shrink-0">{readableLabel(row.transactionType)}</span>}
        {place && <span className="truncate text-[13px] text-[var(--color-muted)]">{place}</span>}
        {!row.transactionType && !place && <span className="text-[13px] text-[var(--color-faint)]">—</span>}
      </span>
      <span role="cell" className="pl-11 text-[13px] text-[var(--color-ink-2)] tabular-nums md:pl-0">
        {formatCad(row.propertyValue)}
      </span>
      <span role="cell" className="hidden md:block">
        {row.outcome ? <span className="tag">{OUTCOME_SHORT_LABELS[row.outcome]}</span> : <span className="text-[13px] text-[var(--color-faint)]">None yet</span>}
      </span>
      <span role="cell" className="hidden text-[13px] text-[var(--color-ink-2)] tabular-nums md:block">
        {formatUtcDate(row.updatedAt)}
      </span>
      <span role="cell" className="hidden md:flex md:flex-col md:items-start md:gap-1">
        {status}
        {emailMark}
      </span>
      <span className="hidden justify-end md:flex">
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true" className="row-arrow text-[var(--color-muted)]">
          <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </Link>
  );
}

// Whether the borrower was emailed the consent link, so the broker can tell at a glance who still needs it.
function ConsentEmailMark({ row }: { row: Intake }) {
  const sent = consentEmailOf(row);
  if (!sent) {
    return <span className="pl-0.5 text-[11px] leading-4 text-[var(--color-faint)]">Not emailed</span>;
  }
  return (
    <span
      className="flex items-center gap-1 pl-0.5 text-[11px] leading-4 text-[var(--color-ink-2)]"
      title={"Consent link emailed " + (sent.count === 1 ? "" : timesSent(sent.count) + ", last ") + formatSentWhen(sent.sentAt)}
    >
      <svg viewBox="0 0 16 16" width="11" height="11" fill="none" aria-hidden="true" className="shrink-0">
        <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Emailed
    </span>
  );
}
